import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LiveTranscriptEntry,
  LiveVoiceState,
  PublicCategoryPayload,
  PublicPoemPayload,
} from '../types/chat';

const TARGET_INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const MAX_RECONNECT_ATTEMPTS = 2;

function downsampleBuffer(
  input: Float32Array,
  inputRate: number,
  targetRate: number
): Float32Array {
  if (inputRate === targetRate || inputRate <= 0) return input;
  const ratio = inputRate / targetRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(low + 1, input.length - 1);
    const frac = srcIndex - low;
    result[i] = input[low] * (1 - frac) + input[high] * frac;
  }
  return result;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return window.btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = window.atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function computeRmsLevel(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return Math.min(1, rms * 4.5);
}

function appendTranscriptChunk(existing: string, incoming: string): string {
  if (!existing) return incoming.trimStart();
  if (!incoming) return existing;
  // Preserve natural spacing when incremental chunks arrive without leading spaces
  const needsSpace =
    !/[\s\u0C80-\u0CFF-]$/.test(existing) &&
    !/^[\s.,!?;:)'"’”]/.test(incoming) &&
    /[A-Za-z0-9]$/.test(existing) &&
    /^[A-Za-z0-9]/.test(incoming);
  return needsSpace ? `${existing} ${incoming}` : `${existing}${incoming}`;
}

interface UseLiveVoiceSessionOptions {
  activePoemSlug?: string;
  publishedPoems: PublicPoemPayload[];
  categories: PublicCategoryPayload[];
  onNotice?: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

export function useLiveVoiceSession({
  activePoemSlug,
  publishedPoems,
  categories,
  onNotice,
}: UseLiveVoiceSessionOptions) {
  const [voiceState, setVoiceState] = useState<LiveVoiceState>('idle');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.9);
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectedModel, setConnectedModel] = useState<string>('gemini-4-live');
  const [transcripts, setTranscripts] = useState<LiveTranscriptEntry[]>([]);

  // Refs prevent stale closures inside audio callbacks and WebSocket handlers
  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const voiceStateRef = useRef<LiveVoiceState>('idle');
  const isMutedRef = useRef<boolean>(false);
  const volumeRef = useRef<number>(0.9);
  const isSessionIntendedActiveRef = useRef<boolean>(false);
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const interruptTimerRef = useRef<number | null>(null);
  const speechPauseTimerRef = useRef<number | null>(null);
  const turnCompletePendingRef = useRef<boolean>(false);
  const userSpokeRecentlyRef = useRef<boolean>(false);
  const rafLevelRef = useRef<number | null>(null);

  const publishedPoemsRef = useRef(publishedPoems);
  const categoriesRef = useRef(categories);
  const activePoemSlugRef = useRef(activePoemSlug);

  useEffect(() => {
    publishedPoemsRef.current = publishedPoems;
  }, [publishedPoems]);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  useEffect(() => {
    activePoemSlugRef.current = activePoemSlug;
  }, [activePoemSlug]);

  const setStateSynced = useCallback((next: LiveVoiceState) => {
    voiceStateRef.current = next;
    setVoiceState(next);
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (gainNodeRef.current && outputAudioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(clamped, outputAudioCtxRef.current.currentTime, 0.02);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (next) {
        setAudioLevel(0);
      }
      return next;
    });
  }, []);

  const flushAudioPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // ignore already stopped sources
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    turnCompletePendingRef.current = false;
  }, []);

  const triggerInterruptedState = useCallback(() => {
    flushAudioPlayback();
    if (interruptTimerRef.current) {
      window.clearTimeout(interruptTimerRef.current);
    }
    setStateSynced('interrupted');
    interruptTimerRef.current = window.setTimeout(() => {
      if (isSessionIntendedActiveRef.current && voiceStateRef.current === 'interrupted') {
        setStateSynced('listening');
      }
    }, 650);
  }, [flushAudioPlayback, setStateSynced]);

  const stopOutputMeter = useCallback(() => {
    if (rafLevelRef.current !== null) {
      window.cancelAnimationFrame(rafLevelRef.current);
      rafLevelRef.current = null;
    }
  }, []);

  const startOutputMeter = useCallback(() => {
    stopOutputMeter();
    const tick = () => {
      if (!isSessionIntendedActiveRef.current) return;
      const analyser = outputAnalyserRef.current;
      if (analyser && voiceStateRef.current === 'speaking') {
        const buffer = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(buffer);
        const level = computeRmsLevel(buffer);
        setAudioLevel(level);
      }
      rafLevelRef.current = window.requestAnimationFrame(tick);
    };
    rafLevelRef.current = window.requestAnimationFrame(tick);
  }, [stopOutputMeter]);

  const teardownMediaAndSocket = useCallback(
    (preserveStream = false) => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (interruptTimerRef.current) {
        window.clearTimeout(interruptTimerRef.current);
        interruptTimerRef.current = null;
      }
      if (speechPauseTimerRef.current) {
        window.clearTimeout(speechPauseTimerRef.current);
        speechPauseTimerRef.current = null;
      }

      stopOutputMeter();
      flushAudioPlayback();

      if (processorNodeRef.current) {
        try {
          processorNodeRef.current.onaudioprocess = null;
          processorNodeRef.current.disconnect();
        } catch {
          // ignore
        }
        processorNodeRef.current = null;
      }

      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {
          // ignore
        }
        sourceNodeRef.current = null;
      }

      if (inputAudioCtxRef.current) {
        inputAudioCtxRef.current.close().catch(() => {});
        inputAudioCtxRef.current = null;
      }

      if (outputAudioCtxRef.current) {
        outputAudioCtxRef.current.close().catch(() => {});
        outputAudioCtxRef.current = null;
        gainNodeRef.current = null;
        outputAnalyserRef.current = null;
      }

      if (!preserveStream && mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
      }

      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: 'end' }));
          } catch {
            // ignore
          }
        }
        try {
          ws.close(1000, 'Client ended session');
        } catch {
          // ignore
        }
      }

      setAudioLevel(0);
    },
    [flushAudioPlayback, stopOutputMeter]
  );

  const scheduleAudioChunk = useCallback(
    (base64Pcm24k: string) => {
      const ctx = outputAudioCtxRef.current;
      const gainNode = gainNodeRef.current;
      if (!ctx || !gainNode) return;

      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const samples = pcm16Base64ToFloat32(base64Pcm24k);
      if (samples.length === 0) return;

      const audioBuffer = ctx.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE);
      audioBuffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(gainNode);

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      if (voiceStateRef.current !== 'speaking') {
        setStateSynced('speaking');
      }

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          nextStartTimeRef.current = 0;
          if (
            isSessionIntendedActiveRef.current &&
            (turnCompletePendingRef.current || voiceStateRef.current === 'speaking')
          ) {
            turnCompletePendingRef.current = false;
            setAudioLevel(0);
            setStateSynced('listening');
          }
        }
      };

      source.start(startAt);
    },
    [setStateSynced]
  );

  const upsertTranscript = useCallback((role: 'user' | 'assistant', chunkText: string) => {
    const cleaned = chunkText;
    if (!cleaned.trim()) return;

    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const updated: LiveTranscriptEntry = {
          ...last,
          text: appendTranscriptChunk(last.text, cleaned),
        };
        return [...prev.slice(0, -1), updated];
      }
      const next: LiveTranscriptEntry = {
        id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role,
        text: cleaned.trimStart(),
        timestamp: new Date().toISOString(),
      };
      return [...prev.slice(-30), next];
    });
  }, []);

  const connectSession = useCallback(
    async (isRetry = false) => {
      setErrorMessage(null);
      setIsConnecting(!isRetry);
      setIsReconnecting(isRetry);

      // 1. Obtain microphone permission & stream (or reuse existing active stream on reconnect)
      let stream = mediaStreamRef.current;
      if (!stream || stream.getAudioTracks().every((t) => t.readyState !== 'live')) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          isSessionIntendedActiveRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          setErrorMessage(
            'Your browser does not support real-time microphone audio capture. Please use Chrome, Edge, or Safari, or continue in text chat.'
          );
          setStateSynced('error');
          return;
        }

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
            },
          });
          mediaStreamRef.current = stream;
        } catch (err) {
          isSessionIntendedActiveRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setErrorMessage(
              'Microphone access was denied. Please allow microphone permissions in your browser address bar and try again.'
            );
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setErrorMessage(
              'No microphone was detected on this device. Connect a microphone or continue using text chat.'
            );
          } else {
            setErrorMessage(
              'Unable to access your microphone right now. Please check browser audio permissions and try again.'
            );
          }
          setStateSynced('error');
          return;
        }
      }

      // 2. Initialize separate 16kHz input and 24kHz output AudioContexts
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (!AudioCtxCtor) {
        isSessionIntendedActiveRef.current = false;
        setIsConnecting(false);
        setIsReconnecting(false);
        setErrorMessage('Web Audio API is unavailable in this browser.');
        setStateSynced('error');
        return;
      }

      const inputCtx = new AudioCtxCtor({ sampleRate: TARGET_INPUT_SAMPLE_RATE });
      const outputCtx = new AudioCtxCtor({ sampleRate: OUTPUT_SAMPLE_RATE });
      const gainNode = outputCtx.createGain();
      gainNode.gain.value = volumeRef.current;

      const outputAnalyser = outputCtx.createAnalyser();
      outputAnalyser.fftSize = 256;
      gainNode.connect(outputAnalyser);
      outputAnalyser.connect(outputCtx.destination);

      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      gainNodeRef.current = gainNode;
      outputAnalyserRef.current = outputAnalyser;

      await Promise.all([
        inputCtx.state === 'suspended' ? inputCtx.resume() : Promise.resolve(),
        outputCtx.state === 'suspended' ? outputCtx.resume() : Promise.resolve(),
      ]);

      // 3. Resolve Live Voice WebSocket URL (supports external Node WS relay for Vercel deployments)
      const configuredWsUrl = (import.meta.env.VITE_LIVE_VOICE_WS_URL || '').trim();
      let wsUrl = '';

      if (configuredWsUrl) {
        try {
          const parsed = new URL(configuredWsUrl);
          if (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') {
            wsUrl = parsed.toString();
          }
        } catch {
          // Invalid override; fall back to same-origin check below
        }
      }

      if (!wsUrl) {
        // Check same-origin Live Voice capability (Vercel Serverless Functions do not support WebSockets)
        try {
          const healthRes = await fetch('/api/live-voice/health', {
            method: 'GET',
            headers: { Accept: 'application/json' },
          });
          const contentType = healthRes.headers.get('content-type') || '';
          if (healthRes.ok && contentType.includes('application/json')) {
            const healthData = (await healthRes.json()) as {
              available?: boolean;
              reason?: string;
            };
            if (healthData.available === false) {
              isSessionIntendedActiveRef.current = false;
              setIsConnecting(false);
              setIsReconnecting(false);
              teardownMediaAndSocket(false);
              setErrorMessage(
                healthData.reason ||
                  'Real-time Live Voice requires a WebSocket-enabled Node.js server. You can continue chatting with BhavaSpandana in text chat or voice dictation.'
              );
              setStateSynced('error');
              return;
            }
          }
        } catch {
          // Proceed to WebSocket attempt if health endpoint check is momentarily unreachable
        }

        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        wsUrl = `${wsProtocol}//${window.location.host}/api/live-voice`;
      }

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isSessionIntendedActiveRef.current) {
          ws.close();
          return;
        }
        ws.send(
          JSON.stringify({
            type: 'init',
            activePoemSlug: activePoemSlugRef.current,
            publishedPoems: publishedPoemsRef.current,
            categories: categoriesRef.current,
          })
        );
      };

      ws.onmessage = (event) => {
        if (!isSessionIntendedActiveRef.current) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';

        if (msgType === 'ready') {
          reconnectAttemptsRef.current = 0;
          setIsConnecting(false);
          setIsReconnecting(false);
          setErrorMessage(null);
          if (typeof msg.model === 'string') {
            setConnectedModel(msg.model);
          }
          setStateSynced('listening');

          // Begin streaming microphone audio (16kHz PCM16 LE) once Gemini Live session is ready
          const source = inputCtx.createMediaStreamSource(stream!);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          const silentGain = inputCtx.createGain();
          silentGain.gain.value = 0;

          processor.onaudioprocess = (audioEvent) => {
            if (!isSessionIntendedActiveRef.current) return;
            const activeSocket = wsRef.current;
            if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) return;
            if (isMutedRef.current) return;

            const rawChannel = audioEvent.inputBuffer.getChannelData(0);
            const level = computeRmsLevel(rawChannel);

            if (voiceStateRef.current === 'listening' || voiceStateRef.current === 'processing') {
              setAudioLevel(level);
            }

            // Detect user speech activity to provide smooth Listening -> Processing feedback
            if (level > 0.14 && voiceStateRef.current === 'listening') {
              userSpokeRecentlyRef.current = true;
              if (speechPauseTimerRef.current) {
                window.clearTimeout(speechPauseTimerRef.current);
              }
              speechPauseTimerRef.current = window.setTimeout(() => {
                if (
                  isSessionIntendedActiveRef.current &&
                  userSpokeRecentlyRef.current &&
                  voiceStateRef.current === 'listening'
                ) {
                  userSpokeRecentlyRef.current = false;
                  setStateSynced('processing');
                }
              }, 750);
            }

            const resampled = downsampleBuffer(
              rawChannel,
              inputCtx.sampleRate,
              TARGET_INPUT_SAMPLE_RATE
            );
            const base64Audio = float32ToPcm16Base64(resampled);
            try {
              activeSocket.send(JSON.stringify({ type: 'audio', data: base64Audio }));
            } catch {
              // ignore transient close race
            }
          };

          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(inputCtx.destination);

          sourceNodeRef.current = source;
          processorNodeRef.current = processor;
          startOutputMeter();
          return;
        }

        if (msgType === 'audio' && typeof msg.data === 'string') {
          userSpokeRecentlyRef.current = false;
          turnCompletePendingRef.current = false;
          if (speechPauseTimerRef.current) {
            window.clearTimeout(speechPauseTimerRef.current);
            speechPauseTimerRef.current = null;
          }
          scheduleAudioChunk(msg.data);
          return;
        }

        if (msgType === 'inputTranscript' && typeof msg.text === 'string') {
          upsertTranscript('user', msg.text);
          if (voiceStateRef.current === 'listening') {
            userSpokeRecentlyRef.current = true;
          }
          return;
        }

        if (msgType === 'outputTranscript' && typeof msg.text === 'string') {
          upsertTranscript('assistant', msg.text);
          return;
        }

        if (msgType === 'interrupted') {
          triggerInterruptedState();
          return;
        }

        if (msgType === 'turnComplete') {
          turnCompletePendingRef.current = true;
          if (activeSourcesRef.current.size === 0 && isSessionIntendedActiveRef.current) {
            turnCompletePendingRef.current = false;
            setAudioLevel(0);
            setStateSynced('listening');
          }
          return;
        }

        if (msgType === 'error') {
          const message =
            typeof msg.message === 'string' && msg.message.trim()
              ? msg.message.trim()
              : 'Live voice session encountered an error. Please try reconnecting.';
          isSessionIntendedActiveRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          setErrorMessage(message);
          teardownMediaAndSocket(false);
          setStateSynced('error');
          return;
        }

        if (msgType === 'closed') {
          if (!isSessionIntendedActiveRef.current) return;
          const reason = typeof msg.reason === 'string' ? msg.reason : 'Voice session ended.';
          isSessionIntendedActiveRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          teardownMediaAndSocket(false);
          setStateSynced('idle');
          onNotice?.(reason, 'info');
        }
      };

      ws.onerror = () => {
        // Handled cleanly in onclose below
      };

      ws.onclose = () => {
        if (!isSessionIntendedActiveRef.current) return;

        // Unexpected disconnect: attempt automatic reconnection before showing Error state
        if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttemptsRef.current += 1;
          const delayMs = reconnectAttemptsRef.current * 1100;
          teardownMediaAndSocket(true);
          setIsReconnecting(true);
          setStateSynced('processing');
          reconnectTimerRef.current = window.setTimeout(() => {
            if (isSessionIntendedActiveRef.current) {
              void connectSession(true);
            }
          }, delayMs);
        } else {
          isSessionIntendedActiveRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          teardownMediaAndSocket(false);
          setErrorMessage(
            'Live voice connection was interrupted. Please tap Reconnect to continue talking with BhavaSpandana.'
          );
          setStateSynced('error');
        }
      };
    },
    [
      onNotice,
      scheduleAudioChunk,
      setStateSynced,
      startOutputMeter,
      teardownMediaAndSocket,
      triggerInterruptedState,
      upsertTranscript,
    ]
  );

  const startConversation = useCallback(async () => {
    if (isSessionIntendedActiveRef.current || isConnecting) return;
    isSessionIntendedActiveRef.current = true;
    reconnectAttemptsRef.current = 0;
    isMutedRef.current = false;
    setIsMuted(false);
    await connectSession(false);
  }, [connectSession, isConnecting]);

  const endConversation = useCallback(() => {
    isSessionIntendedActiveRef.current = false;
    reconnectAttemptsRef.current = 0;
    setIsConnecting(false);
    setIsReconnecting(false);
    setErrorMessage(null);
    isMutedRef.current = false;
    setIsMuted(false);
    teardownMediaAndSocket(false);
    setStateSynced('idle');
  }, [setStateSynced, teardownMediaAndSocket]);

  const interruptAssistant = useCallback(() => {
    if (!isSessionIntendedActiveRef.current) return;
    if (voiceStateRef.current === 'speaking') {
      triggerInterruptedState();
    }
  }, [triggerInterruptedState]);

  const clearTranscripts = useCallback(() => {
    setTranscripts([]);
  }, []);

  // Ensure complete microphone & WebSocket cleanup on unmount
  useEffect(() => {
    return () => {
      isSessionIntendedActiveRef.current = false;
      teardownMediaAndSocket(false);
    };
  }, [teardownMediaAndSocket]);

  const isActive =
    voiceState === 'listening' ||
    voiceState === 'processing' ||
    voiceState === 'speaking' ||
    voiceState === 'interrupted' ||
    isConnecting ||
    isReconnecting;

  return {
    voiceState,
    isActive,
    isConnecting,
    isReconnecting,
    isMuted,
    volume,
    audioLevel,
    errorMessage,
    connectedModel,
    transcripts,
    startConversation,
    endConversation,
    toggleMute,
    setVolume,
    interruptAssistant,
    clearTranscripts,
  };
}
