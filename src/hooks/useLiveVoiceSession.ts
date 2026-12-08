import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LiveTranscriptEntry,
  LiveVoiceConnectionPhase,
  LiveVoiceState,
  PublicCategoryPayload,
  PublicPoemPayload,
} from '../types/chat';

const TARGET_INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const MAX_RECONNECT_ATTEMPTS = 2;
const HANDSHAKE_TIMEOUT_MS = 22_000;
const INIT_RETRY_DELAY_MS = 2_500;
const AUDIO_RESUME_GUARD_MS = 1_200;

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext ||
    null
  );
}

/**
 * Safely creates an AudioContext on mobile browsers (especially Android Chrome),
 * falling back to the device's native hardware sample rate if the OS audio HAL
 * rejects a forced custom sampleRate option.
 */
function createSafeAudioContext(preferredSampleRate: number): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    return new Ctor({ sampleRate: preferredSampleRate });
  } catch {
    try {
      return new Ctor();
    } catch {
      return null;
    }
  }
}

/**
 * Resumes a suspended AudioContext without allowing mobile autoplay restrictions
 * to hang initialization indefinitely.
 */
async function resumeAudioContextSafely(ctx: AudioContext | null): Promise<void> {
  if (!ctx || ctx.state !== 'suspended') return;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, AUDIO_RESUME_GUARD_MS);
      }),
    ]);
  } catch {
    // Will retry resuming on next audio chunk or user tap
  }
}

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
  const needsSpace =
    !/[\s\u0C80-\u0CFF-]$/.test(existing) &&
    !/^[\s.,!?;:)'"’”]/.test(incoming) &&
    /[A-Za-z0-9]$/.test(existing) &&
    /^[A-Za-z0-9]/.test(incoming);
  return needsSpace ? `${existing} ${incoming}` : `${existing}${incoming}`;
}

/**
 * Builds a compact init message so mobile cellular handshakes stay tiny and fast.
 * Server already fetches published poems directly from Cloud Firestore; client poem
 * fallback is strictly capped so a WebSocket frame never approaches payload limits.
 */
function buildCompactInitPayload(
  activePoemSlug: string | undefined,
  publishedPoems: PublicPoemPayload[],
  categories: PublicCategoryPayload[]
): Record<string, unknown> {
  const payload: Record<string, unknown> = { type: 'init' };
  if (activePoemSlug) {
    payload.activePoemSlug = activePoemSlug;
  }

  // Only include compact fallback metadata (capped under ~12 KB) in case server Firestore is empty
  if (publishedPoems.length > 0 && publishedPoems.length <= 12) {
    const compactPoems = publishedPoems.slice(0, 8).map((p) => ({
      slug: p.slug,
      title: p.title.slice(0, 120),
      englishTitle: p.englishTitle.slice(0, 120),
      content: p.content.slice(0, 600),
      englishTranslation: p.englishTranslation.slice(0, 400),
      categoryId: p.categoryId,
      categoryNameKannada: p.categoryNameKannada,
      categoryNameEnglish: p.categoryNameEnglish,
      author: p.author,
      isFeatured: p.isFeatured,
      publishedDate: p.publishedDate,
      isPublished: true,
    }));
    const serialized = JSON.stringify(compactPoems);
    if (serialized.length <= 12_000) {
      payload.publishedPoems = compactPoems;
      payload.categories = categories.slice(0, 10);
    }
  }

  return payload;
}

async function requestMicrophoneStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const err = new Error('UNSUPPORTED_BROWSER');
    err.name = 'UnsupportedBrowserError';
    throw err;
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: { ideal: 1 },
      },
    });
  } catch (err) {
    const errName = err instanceof DOMException ? err.name : '';
    // Some Android devices reject specific audio constraints; retry with basic `{ audio: true }`
    if (errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError') {
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
    throw err;
  }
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
  const [connectionPhase, setConnectionPhase] = useState<LiveVoiceConnectionPhase>('idle');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.9);
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectedModel, setConnectedModel] = useState<string>('gemini-4-live');
  const [transcripts, setTranscripts] = useState<LiveTranscriptEntry[]>([]);

  // Refs prevent stale closures and race conditions across mobile audio & WebSocket callbacks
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
  const isConnectingLockRef = useRef<boolean>(false);
  const sessionGenerationRef = useRef<number>(0);
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const handshakeTimerRef = useRef<number | null>(null);
  const initRetryTimerRef = useRef<number | null>(null);
  const interruptTimerRef = useRef<number | null>(null);
  const speechPauseTimerRef = useRef<number | null>(null);
  const turnCompletePendingRef = useRef<boolean>(false);
  const userSpokeRecentlyRef = useRef<boolean>(false);
  const serverAckReceivedRef = useRef<boolean>(false);
  const socketOpenedRef = useRef<boolean>(false);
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

  const clearHandshakeTimers = useCallback(() => {
    if (handshakeTimerRef.current) {
      window.clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
    }
    if (initRetryTimerRef.current) {
      window.clearTimeout(initRetryTimerRef.current);
      initRetryTimerRef.current = null;
    }
  }, []);

  /**
   * Initializes & unlocks input/output AudioContexts synchronously inside the user's
   * tap gesture so Android Chrome permits audio playback without autoplay blocking.
   */
  const ensureAudioContextsUnlocked = useCallback((): boolean => {
    if (!inputAudioCtxRef.current || inputAudioCtxRef.current.state === 'closed') {
      inputAudioCtxRef.current = createSafeAudioContext(TARGET_INPUT_SAMPLE_RATE);
    }

    if (!outputAudioCtxRef.current || outputAudioCtxRef.current.state === 'closed') {
      const outCtx = createSafeAudioContext(OUTPUT_SAMPLE_RATE);
      if (outCtx) {
        const gainNode = outCtx.createGain();
        gainNode.gain.value = volumeRef.current;

        const outputAnalyser = outCtx.createAnalyser();
        outputAnalyser.fftSize = 256;
        gainNode.connect(outputAnalyser);
        outputAnalyser.connect(outCtx.destination);

        outputAudioCtxRef.current = outCtx;
        gainNodeRef.current = gainNode;
        outputAnalyserRef.current = outputAnalyser;
      }
    }

    const inputCtx = inputAudioCtxRef.current;
    const outputCtx = outputAudioCtxRef.current;
    if (!inputCtx || !outputCtx) {
      return false;
    }

    // Trigger resume() synchronously inside user gesture (non-blocking)
    if (inputCtx.state === 'suspended') {
      void inputCtx.resume().catch(() => {});
    }
    if (outputCtx.state === 'suspended') {
      void outputCtx.resume().catch(() => {});
    }

    return true;
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (gainNodeRef.current && outputAudioCtxRef.current) {
      if (outputAudioCtxRef.current.state === 'suspended') {
        void outputAudioCtxRef.current.resume().catch(() => {});
      }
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
    (preserveStreamAndAudio = false) => {
      clearHandshakeTimers();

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

      if (!preserveStreamAndAudio) {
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

        if (mediaStreamRef.current) {
          for (const track of mediaStreamRef.current.getTracks()) {
            track.stop();
          }
          mediaStreamRef.current = null;
        }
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

      serverAckReceivedRef.current = false;
      socketOpenedRef.current = false;
      setAudioLevel(0);
    },
    [clearHandshakeTimers, flushAudioPlayback, stopOutputMeter]
  );

  const scheduleAudioChunk = useCallback(
    (base64Pcm24k: string) => {
      const ctx = outputAudioCtxRef.current;
      const gainNode = gainNodeRef.current;
      if (!ctx || !gainNode) return;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const samples = pcm16Base64ToFloat32(base64Pcm24k);
      if (samples.length === 0) return;

      // Web Audio API automatically resamples this 24 kHz AudioBuffer to the device's native output rate
      const audioBuffer = ctx.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE);
      audioBuffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(gainNode);

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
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

  const failSession = useCallback(
    (message: string) => {
      isSessionIntendedActiveRef.current = false;
      isConnectingLockRef.current = false;
      setIsConnecting(false);
      setIsReconnecting(false);
      setConnectionPhase('idle');
      setErrorMessage(message);
      teardownMediaAndSocket(false);
      setStateSynced('error');
    },
    [setStateSynced, teardownMediaAndSocket]
  );

  const connectSession = useCallback(
    async (isRetry = false) => {
      const myGeneration = sessionGenerationRef.current;
      const isStale = () =>
        !isSessionIntendedActiveRef.current || sessionGenerationRef.current !== myGeneration;

      // Ensure no duplicate WebSocket exists before starting
      if (wsRef.current) {
        teardownMediaAndSocket(true);
      }

      setErrorMessage(null);
      setIsConnecting(!isRetry);
      setIsReconnecting(isRetry);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        failSession('You appear to be offline. Please check your internet connection and try again.');
        return;
      }

      // 1. Acquire or reuse microphone stream
      let stream = mediaStreamRef.current;
      if (!stream || stream.getAudioTracks().every((t) => t.readyState !== 'live')) {
        setConnectionPhase('requesting-mic');
        try {
          stream = await requestMicrophoneStream();
          if (isStale()) {
            for (const track of stream.getTracks()) track.stop();
            return;
          }
          mediaStreamRef.current = stream;
        } catch (err) {
          if (isStale()) return;
          const name = err instanceof Error ? err.name : '';
          if (name === 'UnsupportedBrowserError') {
            failSession(
              'Your browser does not support real-time microphone audio capture. Please use Chrome, Edge, or Safari, or continue in text chat.'
            );
          } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            failSession(
              'Microphone permission was denied. Tap the lock icon in your browser address bar, allow Microphone access, and try again.'
            );
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            failSession(
              'No microphone was detected on this device. Connect a microphone or continue in text chat.'
            );
          } else if (name === 'NotReadableError' || name === 'TrackStartError') {
            failSession(
              'Your microphone is currently in use by another app or call. Close the other audio app and try again.'
            );
          } else {
            failSession(
              'Unable to access your microphone right now. Please check browser audio permissions and try again.'
            );
          }
          return;
        }
      }

      if (isStale()) return;

      // 2. Verify AudioContexts exist & attempt bounded resume
      if (!ensureAudioContextsUnlocked()) {
        failSession('Web Audio API is unavailable in this browser.');
        return;
      }

      const inputCtx = inputAudioCtxRef.current!;
      const outputCtx = outputAudioCtxRef.current!;

      await Promise.all([
        resumeAudioContextSafely(inputCtx),
        resumeAudioContextSafely(outputCtx),
      ]);

      if (isStale()) return;

      // 3. Resolve Live Voice WebSocket URL (same-origin /api/live-voice by default; optional env override)
      setConnectionPhase(isRetry ? 'reconnecting' : 'connecting');

      const configuredWsUrl = (import.meta.env.VITE_LIVE_VOICE_WS_URL || '').trim();
      let wsUrl = '';

      if (configuredWsUrl) {
        try {
          const parsed = new URL(configuredWsUrl);
          if (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') {
            wsUrl = parsed.toString();
          }
        } catch {
          // Invalid override; fall back to same-origin /api/live-voice
        }
      }

      if (!wsUrl) {
        // Quick bounded preflight check verifies server readiness before opening WebSocket
        const preflightController = new AbortController();
        const preflightTimer = window.setTimeout(() => preflightController.abort(), 4_000);
        try {
          const healthRes = await fetch('/api/live-voice/health', {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: preflightController.signal,
          });
          const contentType = healthRes.headers.get('content-type') || '';
          if (healthRes.ok && contentType.includes('application/json')) {
            const healthData = (await healthRes.json()) as {
              available?: boolean;
              reason?: string;
            };
            if (healthData.available === false) {
              failSession(
                healthData.reason ||
                  'Live Voice Mode is temporarily unavailable right now. Please try again shortly or continue in text chat.'
              );
              return;
            }
          }
        } catch {
          // Non-fatal: proceed directly to WebSocket connection attempt
        } finally {
          window.clearTimeout(preflightTimer);
        }

        if (isStale()) return;

        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        wsUrl = `${wsProtocol}//${window.location.host}/api/live-voice`;
      }

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        failSession('Could not open a WebSocket connection to the voice server. Please try again.');
        return;
      }

      wsRef.current = ws;
      serverAckReceivedRef.current = false;
      socketOpenedRef.current = false;

      const sendInitFrame = () => {
        if (isStale() || ws.readyState !== WebSocket.OPEN) return;
        try {
          const initPayload = buildCompactInitPayload(
            activePoemSlugRef.current,
            publishedPoemsRef.current,
            categoriesRef.current
          );
          ws.send(JSON.stringify(initPayload));
        } catch {
          // Ignore send race; server auto-init fallback or retry will handle it
        }
      };

      // Guard against silent mobile network hangs with accurate cause differentiation
      clearHandshakeTimers();
      handshakeTimerRef.current = window.setTimeout(() => {
        if (isStale()) return;
        if (!socketOpenedRef.current) {
          failSession(
            'Could not reach the Live Voice WebSocket server. Check your mobile network or Wi-Fi connection and try again.'
          );
        } else {
          failSession(
            'The voice server took too long to finish starting BhavaSpandana Live Voice. Please tap Reconnect to try again.'
          );
        }
      }, HANDSHAKE_TIMEOUT_MS);

      ws.onopen = () => {
        if (isStale()) {
          ws.close(1000, 'Cancelled');
          return;
        }
        socketOpenedRef.current = true;
        setConnectionPhase('initializing');
        sendInitFrame();

        // If mobile proxy dropped the initial frame on upgrade, re-send once after 2.5s
        initRetryTimerRef.current = window.setTimeout(() => {
          if (!isStale() && !serverAckReceivedRef.current && ws.readyState === WebSocket.OPEN) {
            sendInitFrame();
          }
        }, INIT_RETRY_DELAY_MS);
      };

      ws.onmessage = (event) => {
        if (isStale()) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';

        if (msgType === 'connected') {
          socketOpenedRef.current = true;
          setConnectionPhase('initializing');
          // Re-send lightweight init once server confirms listener is awake (server is idempotent)
          if (!serverAckReceivedRef.current) {
            sendInitFrame();
          }
          return;
        }

        if (msgType === 'initializing') {
          serverAckReceivedRef.current = true;
          if (initRetryTimerRef.current) {
            window.clearTimeout(initRetryTimerRef.current);
            initRetryTimerRef.current = null;
          }
          setConnectionPhase('initializing');
          return;
        }

        if (msgType === 'pong') {
          return;
        }

        if (msgType === 'ready') {
          serverAckReceivedRef.current = true;
          clearHandshakeTimers();
          isConnectingLockRef.current = false;
          reconnectAttemptsRef.current = 0;
          setIsConnecting(false);
          setIsReconnecting(false);
          setConnectionPhase('connected');
          setErrorMessage(null);
          if (typeof msg.model === 'string') {
            setConnectedModel(msg.model);
          }
          setStateSynced('listening');

          // Disconnect any prior processor before wiring microphone audio stream
          if (processorNodeRef.current) {
            try {
              processorNodeRef.current.onaudioprocess = null;
              processorNodeRef.current.disconnect();
            } catch {
              // ignore
            }
          }
          if (sourceNodeRef.current) {
            try {
              sourceNodeRef.current.disconnect();
            } catch {
              // ignore
            }
          }

          if (inputCtx.state === 'suspended') {
            void inputCtx.resume().catch(() => {});
          }
          if (outputCtx.state === 'suspended') {
            void outputCtx.resume().catch(() => {});
          }

          const source = inputCtx.createMediaStreamSource(stream!);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          const silentGain = inputCtx.createGain();
          silentGain.gain.value = 0;

          processor.onaudioprocess = (audioEvent) => {
            if (isStale()) return;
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
              : 'Live voice session encountered a server error. Please try reconnecting.';
          failSession(message);
          return;
        }

        if (msgType === 'closed') {
          if (isStale()) return;
          const reason = typeof msg.reason === 'string' ? msg.reason : 'Voice session ended.';
          isSessionIntendedActiveRef.current = false;
          isConnectingLockRef.current = false;
          setIsConnecting(false);
          setIsReconnecting(false);
          setConnectionPhase('idle');
          teardownMediaAndSocket(false);
          setStateSynced('idle');
          onNotice?.(reason, 'info');
        }
      };

      ws.onerror = () => {
        // Handled cleanly in onclose with reconnect / specific error message
      };

      ws.onclose = (closeEvent) => {
        if (isStale()) return;
        clearHandshakeTimers();

        // Unexpected disconnect (including Vercel Hobby 300s cap or brief mobile network drop):
        // attempt automatic reconnection while preserving active microphone & AudioContexts
        if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttemptsRef.current += 1;
          const delayMs = reconnectAttemptsRef.current * 1_100;
          teardownMediaAndSocket(true);
          setIsConnecting(false);
          setIsReconnecting(true);
          setConnectionPhase('reconnecting');
          setStateSynced('processing');
          reconnectTimerRef.current = window.setTimeout(() => {
            if (!isStale()) {
              void connectSession(true);
            }
          }, delayMs);
        } else {
          const reasonMsg = !socketOpenedRef.current
            ? 'Could not establish a WebSocket connection to BhavaSpandana Live Voice. Check your network and tap Reconnect.'
            : closeEvent.code === 1006
            ? 'Live voice connection dropped on your network. Tap Reconnect to continue talking with BhavaSpandana.'
            : 'Live voice connection ended unexpectedly. Tap Reconnect to continue talking with BhavaSpandana.';
          failSession(reasonMsg);
        }
      };
    },
    [
      clearHandshakeTimers,
      ensureAudioContextsUnlocked,
      failSession,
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
    if (isConnectingLockRef.current || isSessionIntendedActiveRef.current) return;
    isConnectingLockRef.current = true;
    isSessionIntendedActiveRef.current = true;
    sessionGenerationRef.current += 1;
    reconnectAttemptsRef.current = 0;
    isMutedRef.current = false;
    setIsMuted(false);

    // Unlock AudioContexts SYNCHRONOUSLY inside the user's tap gesture before any await
    ensureAudioContextsUnlocked();

    await connectSession(false);
    isConnectingLockRef.current = false;
  }, [connectSession, ensureAudioContextsUnlocked]);

  const endConversation = useCallback(() => {
    isSessionIntendedActiveRef.current = false;
    isConnectingLockRef.current = false;
    sessionGenerationRef.current += 1;
    reconnectAttemptsRef.current = 0;
    setIsConnecting(false);
    setIsReconnecting(false);
    setConnectionPhase('idle');
    setErrorMessage(null);
    isMutedRef.current = false;
    setIsMuted(false);
    teardownMediaAndSocket(false);
    setStateSynced('idle');
  }, [setStateSynced, teardownMediaAndSocket]);

  const interruptAssistant = useCallback(() => {
    if (!isSessionIntendedActiveRef.current) return;
    if (outputAudioCtxRef.current?.state === 'suspended') {
      void outputAudioCtxRef.current.resume().catch(() => {});
    }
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
      isConnectingLockRef.current = false;
      sessionGenerationRef.current += 1;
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
    connectionPhase,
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
