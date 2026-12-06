import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceRecognitionLang = 'kn-IN' | 'en-IN';

// Minimal ambient typing for browser Web Speech Recognition (standard + webkit prefixed)
interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Detects whether a response is predominantly Kannada or English based on Unicode script counts.
 */
export function detectResponseSpeechLanguage(text: string): 'kn-IN' | 'en-IN' {
  const kannadaMatches = text.match(/[\u0C80-\u0CFF]/g);
  const latinMatches = text.match(/[A-Za-z]/g);
  const knCount = kannadaMatches ? kannadaMatches.length : 0;
  const enCount = latinMatches ? latinMatches.length : 0;

  if (knCount > 0 && knCount >= enCount * 0.25) {
    return 'kn-IN';
  }
  return 'en-IN';
}

/**
 * Cleans literary response text for pleasant spoken playback without reading markdown formatting
 * or technical symbols aloud.
 */
function prepareTextForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/[`#_~]/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: 'kn-IN' | 'en-IN'
): { voice: SpeechSynthesisVoice | null; exactLanguageMatch: boolean } {
  if (voices.length === 0) {
    return { voice: null, exactLanguageMatch: false };
  }

  if (targetLang === 'kn-IN') {
    const exactKannada =
      voices.find((v) => v.lang.toLowerCase() === 'kn-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('kn')) ||
      voices.find((v) => v.name.toLowerCase().includes('kannada'));

    if (exactKannada) {
      return { voice: exactKannada, exactLanguageMatch: true };
    }

    // Graceful fallback to Indian English or default browser voice when OS lacks Kannada TTS voice
    const indianFallback =
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.default) ||
      voices[0] ||
      null;
    return { voice: indianFallback, exactLanguageMatch: false };
  }

  const englishVoice =
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices.find((v) => v.default) ||
    voices[0] ||
    null;

  return {
    voice: englishVoice,
    exactLanguageMatch: Boolean(englishVoice && englishVoice.lang.toLowerCase().startsWith('en')),
  };
}

interface UseVoiceAssistantOptions {
  currentInput: string;
  onTranscriptChange: (nextValue: string) => void;
  maxInputChars: number;
  onNotice?: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

export function useVoiceAssistant({
  currentInput,
  onTranscriptChange,
  maxInputChars,
  onNotice,
}: UseVoiceAssistantOptions) {
  const isRecognitionSupported = Boolean(getSpeechRecognitionConstructor());
  const isSpeechSupported = isSpeechSynthesisAvailable();

  const [recognitionLang, setRecognitionLang] = useState<VoiceRecognitionLang>('kn-IN');
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const baseTextBeforeVoiceRef = useRef('');
  const committedTranscriptRef = useRef('');
  const currentInputRef = useRef(currentInput);

  useEffect(() => {
    currentInputRef.current = currentInput;
  }, [currentInput]);

  // Load installed browser voices asynchronously (required by Chrome/Edge/Safari)
  useEffect(() => {
    if (!isSpeechSupported) return;

    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list.length > 0) {
          setAvailableVoices(list);
        }
      } catch {
        // Ignore browser voice access errors
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [isSpeechSupported]);

  const stopSpeaking = useCallback(() => {
    if (!isSpeechSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setSpeakingMessageId(null);
  }, [isSpeechSupported]);

  const stopListening = useCallback(() => {
    const active = recognitionRef.current;
    if (active) {
      try {
        active.stop();
      } catch {
        try {
          active.abort();
        } catch {
          // ignore
        }
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  // Stop both microphone and speech synthesis cleanly on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (isSpeechSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [isSpeechSupported]);

  const startListening = useCallback(() => {
    setVoiceError(null);

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      const msg =
        'Voice input is not supported in this browser. Please type your message or use Chrome or Edge.';
      setVoiceError(msg);
      onNotice?.(msg, 'info');
      return;
    }

    // Stop any AI playback so the microphone never records BhavaSpandana's own voice
    stopSpeaking();

    // Stop any lingering session before starting fresh
    if (recognitionRef.current) {
      stopListening();
    }

    const recognition = new RecognitionCtor();
    recognition.lang = recognitionLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    baseTextBeforeVoiceRef.current = currentInputRef.current.trim();
    committedTranscriptRef.current = '';

    recognition.onstart = () => {
      setIsListening(true);
      setInterimTranscript('');
      setVoiceError(null);
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalSegment = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript || '';
        if (result.isFinal) {
          finalSegment += `${transcript.trim()} `;
        } else {
          interim += transcript;
        }
      }

      if (finalSegment.trim()) {
        committedTranscriptRef.current = `${committedTranscriptRef.current} ${finalSegment.trim()}`.trim();
      }

      setInterimTranscript(interim.trim());

      const combinedParts = [
        baseTextBeforeVoiceRef.current,
        committedTranscriptRef.current,
        interim.trim(),
      ].filter(Boolean);

      const merged = combinedParts.join(' ').slice(0, maxInputChars);
      onTranscriptChange(merged);
    };

    recognition.onerror = (event) => {
      const code = event?.error || 'unknown';
      if (code === 'aborted') {
        setIsListening(false);
        setInterimTranscript('');
        return;
      }

      let message = 'Could not capture voice right now. Please try again or type your message.';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        message =
          'Microphone permission was denied. Allow microphone access in your browser settings to speak to BhavaSpandana.';
      } else if (code === 'no-speech') {
        message = 'No speech was detected. Please speak clearly near your microphone and try again.';
      } else if (code === 'audio-capture') {
        message = 'No microphone was found on this device. Please connect a microphone or type instead.';
      } else if (code === 'network') {
        message = 'Speech recognition requires an active internet connection in this browser.';
      }

      setVoiceError(message);
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError('Unable to start microphone listening. Please try clicking the microphone again.');
    }
  }, [maxInputChars, onNotice, onTranscriptChange, recognitionLang, stopListening, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const speakMessage = useCallback(
    (messageId: string, rawText: string) => {
      if (!isSpeechSupported) {
        onNotice?.('Voice playback is not supported in this browser.', 'info');
        return;
      }

      // Clicking the active speaking message toggles playback off cleanly
      if (speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }

      const cleaned = prepareTextForSpeech(rawText);
      if (!cleaned) return;

      // Cancel any other active utterance before starting the new one
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }

      const targetLang = detectResponseSpeechLanguage(cleaned);
      const voices =
        availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices();
      const { voice, exactLanguageMatch } = pickBestVoice(voices, targetLang);

      const utterance = new window.SpeechSynthesisUtterance(cleaned);
      utterance.lang = targetLang;
      utterance.rate = targetLang === 'kn-IN' ? 0.94 : 0.98;
      utterance.pitch = 1.0;

      if (voice) {
        utterance.voice = voice;
      }

      utterance.onstart = () => {
        setSpeakingMessageId(messageId);
      };

      utterance.onend = () => {
        setSpeakingMessageId((current) => (current === messageId ? null : current));
      };

      utterance.onerror = () => {
        setSpeakingMessageId((current) => (current === messageId ? null : current));
      };

      if (targetLang === 'kn-IN' && !exactLanguageMatch) {
        onNotice?.(
          'No dedicated Kannada voice is installed on this browser; using the best available fallback voice.',
          'info'
        );
      }

      setSpeakingMessageId(messageId);
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingMessageId(null);
        onNotice?.('Unable to play voice output in this browser.', 'error');
      }
    },
    [availableVoices, isSpeechSupported, onNotice, speakingMessageId, stopSpeaking]
  );

  const clearVoiceError = useCallback(() => setVoiceError(null), []);

  return {
    // Voice Input (SpeechRecognition)
    isRecognitionSupported,
    isListening,
    interimTranscript,
    recognitionLang,
    setRecognitionLang,
    voiceError,
    clearVoiceError,
    startListening,
    stopListening,
    toggleListening,

    // Voice Output (SpeechSynthesis)
    isSpeechSupported,
    speakingMessageId,
    speakMessage,
    stopSpeaking,
  };
}
