import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AudioLines,
  Maximize2,
  MessageSquareText,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  RotateCcw,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  LiveTranscriptEntry,
  LiveVoiceConnectionPhase,
  LiveVoiceState,
} from '../../types/chat';
import { BHAVASPANDANA_IDENTITY } from '../../utils/poemContextAdapter';

interface LiveVoiceOverlayProps {
  isOpen: boolean;
  isMinimized: boolean;
  voiceState: LiveVoiceState;
  connectionPhase: LiveVoiceConnectionPhase;
  isActive: boolean;
  isConnecting: boolean;
  isReconnecting: boolean;
  isMuted: boolean;
  volume: number;
  audioLevel: number;
  errorMessage: string | null;
  connectedModel: string;
  activePoemTitle?: string;
  transcripts: LiveTranscriptEntry[];
  onStart: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onVolumeChange: (nextVolume: number) => void;
  onInterrupt: () => void;
  onClearTranscripts: () => void;
  onMinimize: () => void;
  onExpand: () => void;
  onCloseToTextChat: () => void;
}

const STATE_COPY: Record<
  LiveVoiceState,
  { kannada: string; english: string; hint: string }
> = {
  idle: {
    kannada: 'ಸಿದ್ಧವಾಗಿದೆ',
    english: 'Idle',
    hint: 'Tap Start to speak naturally in Kannada or English.',
  },
  listening: {
    kannada: 'ಆಲಿಸುತ್ತಿದೆ...',
    english: 'Connected · Listening',
    hint: 'Speak naturally in Kannada, English, or both — no need to press Send.',
  },
  processing: {
    kannada: 'ಆಲೋಚಿಸುತ್ತಿದೆ...',
    english: 'Processing',
    hint: 'BhavaSpandana is reflecting on your words...',
  },
  speaking: {
    kannada: 'ಭಾವಸ್ಪಂದನ ಮಾತನಾಡುತ್ತಿದೆ',
    english: 'Speaking',
    hint: 'Start speaking anytime or tap the orb to interrupt.',
  },
  interrupted: {
    kannada: 'ನಿಲ್ಲಿಸಲಾಗಿದೆ',
    english: 'Interrupted',
    hint: 'Listening to you now...',
  },
  error: {
    kannada: 'ಸಂಪರ್ಕ ದೋಷ',
    english: 'Error',
    hint: 'Check your microphone or network connection and reconnect.',
  },
};

export function LiveVoiceOverlay({
  isOpen,
  isMinimized,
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
  activePoemTitle,
  transcripts,
  onStart,
  onEnd,
  onToggleMute,
  onVolumeChange,
  onInterrupt,
  onClearTranscripts,
  onMinimize,
  onExpand,
  onCloseToTextChat,
}: LiveVoiceOverlayProps) {
  const [showTranscript, setShowTranscript] = useState(true);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const previousVolumeRef = useRef(0.9);

  useEffect(() => {
    if (!isOpen || isMinimized || !showTranscript) return;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcripts, isOpen, isMinimized, showTranscript]);

  // Escape minimizes active session or exits idle voice overlay
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isActive) {
          onMinimize();
        } else {
          onCloseToTextChat();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, isMinimized, isOpen, onCloseToTextChat, onMinimize]);

  const handleToggleSpeakerMute = () => {
    if (volume > 0.01) {
      previousVolumeRef.current = volume;
      onVolumeChange(0);
    } else {
      onVolumeChange(previousVolumeRef.current > 0.05 ? previousVolumeRef.current : 0.85);
    }
  };

  const stateMeta = STATE_COPY[voiceState];
  const displayStatusKannada =
    connectionPhase === 'requesting-mic'
      ? 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ...'
      : connectionPhase === 'connecting'
      ? 'ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...'
      : connectionPhase === 'initializing'
      ? 'ಧ್ವನಿ ಸಿದ್ಧಗೊಳಿಸಲಾಗುತ್ತಿದೆ...'
      : isReconnecting || connectionPhase === 'reconnecting'
      ? 'ಮರುಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...'
      : isMuted && voiceState === 'listening'
      ? 'ಮೈಕ್ರೊಫೋನ್ ಮ್ಯೂಟ್ ಆಗಿದೆ'
      : stateMeta.kannada;

  const displayStatusEnglish =
    connectionPhase === 'requesting-mic'
      ? 'Requesting Microphone'
      : connectionPhase === 'connecting'
      ? 'Connecting'
      : connectionPhase === 'initializing'
      ? 'Initializing Voice'
      : isReconnecting || connectionPhase === 'reconnecting'
      ? 'Reconnecting'
      : isMuted && voiceState === 'listening'
      ? 'Connected · Muted'
      : stateMeta.english;

  const dynamicScale =
    voiceState === 'speaking'
      ? 1 + Math.min(0.24, audioLevel * 0.34)
      : voiceState === 'listening' && !isMuted
      ? 1 + Math.min(0.18, audioLevel * 0.28)
      : voiceState === 'interrupted'
      ? 0.94
      : 1;

  const outerRingScale =
    voiceState === 'speaking'
      ? 1.16 + Math.min(0.32, audioLevel * 0.45)
      : voiceState === 'listening' && !isMuted
      ? 1.08 + Math.min(0.28, audioLevel * 0.38)
      : 1.04;

  const orbCoreClasses =
    voiceState === 'error'
      ? 'from-[#6E2D24] via-[#4A1E19] to-[#2B1310] border-[#C97B6E]/70 shadow-[0_0_48px_rgba(163,84,73,0.35)]'
      : voiceState === 'interrupted'
      ? 'from-[#A56A3B] via-[#6F4424] to-[#342014] border-[#E5B883] shadow-[0_0_52px_rgba(201,132,76,0.42)]'
      : voiceState === 'speaking'
      ? 'from-[#E5C690] via-[#B18A51] to-[#6D4D26] border-[#F8E7C8] shadow-[0_0_72px_rgba(177,138,81,0.58)]'
      : voiceState === 'listening' && !isMuted
      ? 'from-[#D9C096] via-[#8F6B3B] to-[#3A281E] border-[#E5C896] shadow-[0_0_60px_rgba(217,200,174,0.36)]'
      : voiceState === 'processing'
      ? 'from-[#9A7A4D] via-[#59412C] to-[#2A1E18] border-[#D9C8AE]/80 shadow-[0_0_44px_rgba(177,138,81,0.28)]'
      : 'from-[#4D372B] via-[#31221B] to-[#201612] border-[#B18A51]/60 shadow-[0_0_36px_rgba(177,138,81,0.18)]';

  const handleOrbClick = () => {
    if (voiceState === 'idle' || voiceState === 'error') {
      onStart();
    } else if (voiceState === 'speaking') {
      onInterrupt();
    }
  };

  return (
    <>
      {/* Compact Floating Dock when Voice Mode is Minimized while Active */}
      <AnimatePresence>
        {isOpen && isMinimized && (
          <motion.aside
            key="bhavaspandana-voice-dock"
            aria-label="Active BhavaSpandana voice conversation controls"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-22 right-5 z-40 w-[310px] max-w-[calc(100vw-2.5rem)] bg-[#241A16] text-[#F8F3E9] border border-[#B18A51] rounded-2xl shadow-[0_18px_48px_rgba(24,16,13,0.45)] px-3.5 py-3"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  style={{ transform: `scale(${Math.min(1.15, dynamicScale)})` }}
                  className={`w-9 h-9 rounded-full bg-gradient-to-br border flex items-center justify-center shrink-0 transition-transform duration-100 ${orbCoreClasses}`}
                >
                  <AudioLines className="w-4 h-4 text-[#F8F3E9]" />
                </div>
                <div className="min-w-0">
                  <p className="font-kannada text-xs font-semibold text-[#F8F3E9] truncate">
                    {BHAVASPANDANA_IDENTITY.nameKannada}
                  </p>
                  <p className="text-[11px] text-[#D9C8AE] truncate">
                    {displayStatusEnglish} · {isMuted ? 'Mic Muted' : 'Live'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMute}
                  disabled={!isActive}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  title={isMuted ? 'Unmute' : 'Mute'}
                  className={`w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                    isMuted
                      ? 'bg-[#6E2D24] border-[#C97B6E] text-[#F8F3E9]'
                      : 'bg-[#38271F] border-[#B18A51]/45 text-[#E5C896] hover:border-[#B18A51]'
                  }`}
                >
                  {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onExpand}
                  aria-label="Expand Voice Mode"
                  title="Expand Voice Mode"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#38271F] border border-[#B18A51]/45 text-[#D9C8AE] hover:text-[#F8F3E9] hover:border-[#B18A51] transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEnd();
                    onCloseToTextChat();
                  }}
                  aria-label="End voice conversation"
                  title="End conversation"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#7A2A22] hover:bg-[#913229] text-[#F8F3E9] transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Full-Screen / Expanded Literary Voice Mode */}
      <AnimatePresence>
        {isOpen && !isMinimized && (
          <motion.section
            key="bhavaspandana-voice-fullscreen"
            role="dialog"
            aria-modal="true"
            aria-label="BhavaSpandana Live Voice Conversation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 bg-[#1B1310]/97 parchment-dark text-[#F8F3E9] flex flex-col"
          >
            {/* Subtle Archival Hairline Frame */}
            <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 min-h-0">
              {/* Top Header */}
              <header className="flex items-center justify-between gap-3 pb-4 border-b border-[#B18A51]/30 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-kannada text-lg sm:text-xl font-semibold text-[#F8F3E9] leading-tight">
                      {BHAVASPANDANA_IDENTITY.nameKannada}
                    </h2>
                    <span aria-hidden="true" className="text-[#B18A51]/60">
                      ·
                    </span>
                    <span className="font-editorial italic text-sm text-[#D9C8AE]">
                      Live Voice Mode
                    </span>
                  </div>
                  <p className="font-kannada text-xs text-[#C7B398] mt-0.5 truncate">
                    {BHAVASPANDANA_IDENTITY.taglineKannada}
                    {activePoemTitle ? ` · ${activePoemTitle}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowTranscript((prev) => !prev)}
                    aria-pressed={showTranscript}
                    title={showTranscript ? 'Hide live transcript' : 'Show live transcript'}
                    className="px-3 h-9 inline-flex items-center gap-1.5 rounded-lg border border-[#B18A51]/40 bg-[#2A1E19] text-[#D9C8AE] hover:text-[#F8F3E9] hover:border-[#B18A51] text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquareText className="w-3.5 h-3.5 text-[#E5C896]" />
                    <span className="hidden sm:inline">
                      {showTranscript ? 'Hide Transcript' : 'Transcript'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onMinimize}
                    aria-label="Minimize Voice Mode"
                    title="Minimize Voice Mode"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#B18A51]/35 bg-[#2A1E19] text-[#D9C8AE] hover:text-[#F8F3E9] hover:border-[#B18A51] transition-colors cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onEnd();
                      onCloseToTextChat();
                    }}
                    aria-label="End and return to text chat"
                    title="Close Voice Mode"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#B18A51]/35 bg-[#2A1E19] text-[#D9C8AE] hover:text-[#F8F3E9] hover:border-[#B18A51] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </header>

              {/* Main Stage: Central Orb + Optional Live Transcript */}
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 py-5 min-h-0 items-center">
                {/* Central Audio-Reactive Orb Column */}
                <div
                  className={`flex flex-col items-center justify-center text-center px-2 ${
                    showTranscript ? 'lg:col-span-6' : 'lg:col-span-12'
                  }`}
                >
                  {/* Visual State Indicator Label */}
                  <div className="mb-6 space-y-1">
                    <p className="font-kannada text-lg sm:text-xl font-medium text-[#F8F3E9]">
                      {displayStatusKannada}
                    </p>
                    <div className="flex items-center justify-center gap-2 text-xs text-[#C7B398]">
                      <span>{displayStatusEnglish}</span>
                      <span aria-hidden="true">·</span>
                      <span>{isActive ? connectedModel : 'Kannada & English'}</span>
                    </div>
                  </div>

                  {/* Interactive Multi-Ring Audio-Reactive Orb */}
                  <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
                    {/* Outer Acoustic Halo Ring */}
                    <div
                      aria-hidden="true"
                      style={{ transform: `scale(${outerRingScale})` }}
                      className={`absolute inset-2 rounded-full border transition-transform duration-100 ease-out ${
                        voiceState === 'speaking'
                          ? 'border-[#E5C896]/55 bg-[#B18A51]/10'
                          : voiceState === 'listening' && !isMuted
                          ? 'border-[#D9C8AE]/45 bg-[#D9C8AE]/5'
                          : voiceState === 'interrupted'
                          ? 'border-[#E5B883]/70 bg-[#A56A3B]/15'
                          : voiceState === 'error'
                          ? 'border-[#C97B6E]/55 bg-[#6E2D24]/15'
                          : 'border-[#B18A51]/25'
                      }`}
                    />

                    {/* Rotating Celestial Ring during Processing / Connecting */}
                    {(voiceState === 'processing' || isConnecting || isReconnecting) && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-4 rounded-full border-t-2 border-r border-[#E5C896]/85 animate-spin [animation-duration:2.6s]"
                      />
                    )}

                    {/* Middle Filigree Ring */}
                    <div
                      aria-hidden="true"
                      style={{ transform: `scale(${1 + (dynamicScale - 1) * 0.65})` }}
                      className="absolute inset-6 rounded-full border border-[#B18A51]/40 transition-transform duration-100 ease-out"
                    />

                    {/* Core Clickable Orb */}
                    <button
                      type="button"
                      onClick={handleOrbClick}
                      disabled={isConnecting}
                      aria-label={
                        voiceState === 'idle' || voiceState === 'error'
                          ? 'Start real-time voice conversation with BhavaSpandana'
                          : voiceState === 'speaking'
                          ? 'Tap to interrupt BhavaSpandana'
                          : `BhavaSpandana is ${displayStatusEnglish}`
                      }
                      style={{ transform: `scale(${dynamicScale})` }}
                      className={`relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-gradient-to-br border-2 flex flex-col items-center justify-center gap-2 transition-transform duration-100 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5C896] ${orbCoreClasses}`}
                    >
                      {voiceState === 'listening' && isMuted ? (
                        <MicOff className="w-8 h-8 text-[#F8F3E9]/85" />
                      ) : voiceState === 'speaking' ? (
                        <AudioLines className="w-9 h-9 text-[#FFF8EC]" />
                      ) : voiceState === 'error' ? (
                        <RotateCcw className="w-8 h-8 text-[#F5D3CD]" />
                      ) : (
                        <Mic className="w-8 h-8 text-[#F8F3E9]" />
                      )}
                      <span className="font-kannada text-xs tracking-wide text-[#F8F3E9]/90">
                        {voiceState === 'idle'
                          ? 'ಮಾತನಾಡಿ'
                          : voiceState === 'speaking'
                          ? 'ನಿಲ್ಲಿಸಲು ಒತ್ತಿ'
                          : voiceState === 'error'
                          ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ'
                          : 'ಭಾವಸ್ಪಂದನ'}
                      </span>
                    </button>
                  </div>

                  {/* Contextual Hint or Error Box */}
                  <div className="mt-6 max-w-md min-h-[54px] flex flex-col items-center justify-center">
                    {voiceState === 'error' && errorMessage ? (
                      <div
                        role="alert"
                        className="px-4 py-3 bg-[#3A1B17] border border-[#C97B6E]/60 rounded-xl text-xs text-[#F8E2DE] leading-relaxed space-y-2.5"
                      >
                        <p>{errorMessage}</p>
                        <button
                          type="button"
                          onClick={onStart}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] bg-[#B18A51] text-[#1C1411] font-medium rounded-lg hover:bg-[#C69F64] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reconnect Voice</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-[13px] text-[#D9C8AE] leading-relaxed">
                        {connectionPhase === 'requesting-mic'
                          ? 'Allow microphone access when prompted by your browser...'
                          : connectionPhase === 'connecting'
                          ? 'Connecting to BhavaSpandana Live Voice...'
                          : connectionPhase === 'initializing'
                          ? 'Starting BhavaSpandana voice session...'
                          : isConnecting
                          ? 'Connecting to BhavaSpandana Live Voice...'
                          : isReconnecting
                          ? 'Connection paused — attempting to reconnect automatically...'
                          : isMuted && voiceState === 'listening'
                          ? 'Your microphone is muted. Unmute to continue speaking.'
                          : stateMeta.hint}
                      </p>
                    )}
                  </div>
                </div>

                {/* Live Transcript Column */}
                {showTranscript && (
                  <div className="lg:col-span-6 h-full min-h-[180px] max-h-[34vh] lg:max-h-[460px] flex flex-col bg-[#241A16]/90 border border-[#B18A51]/35 rounded-2xl overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#B18A51]/25 flex items-center justify-between gap-2 shrink-0">
                      <span className="text-xs font-medium tracking-wide text-[#E5C896]">
                        Live Transcript
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#A9957E] tabular-nums">
                          {transcripts.length} {transcripts.length === 1 ? 'turn' : 'turns'}
                        </span>
                        {transcripts.length > 0 && (
                          <button
                            type="button"
                            onClick={onClearTranscripts}
                            aria-label="Clear voice transcript"
                            title="Clear transcript"
                            className="p-1 text-[#C7B398] hover:text-[#F8F3E9] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                      {transcripts.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center py-6 px-3 space-y-2">
                          <p className="font-kannada text-sm text-[#D9C8AE] leading-relaxed">
                            “ನಮಸ್ಕಾರ! ನಾನು ಭಾವಸ್ಪಂದನ. ನಿಮ್ಮ ಭಾವನೆಗಳನ್ನು ನೇರವಾಗಿ ಹಂಚಿಕೊಳ್ಳಿ...”
                          </p>
                          <p className="text-xs text-[#9E8B76]">
                            Live Kannada &amp; English speech transcripts will appear here as you
                            converse.
                          </p>
                        </div>
                      ) : (
                        transcripts.map((entry) => (
                          <div
                            key={entry.id}
                            className={`flex flex-col ${
                              entry.role === 'user' ? 'items-end' : 'items-start'
                            }`}
                          >
                            <div
                              className={`max-w-[90%] px-3.5 py-2.5 rounded-xl text-[13.5px] leading-[1.7] font-kannada ${
                                entry.role === 'user'
                                  ? 'bg-[#38271F] text-[#F8F3E9] border border-[#B18A51]/35 rounded-br-sm'
                                  : 'bg-[#F8F3E9] text-[#241A16] border border-[#D9C8AE] rounded-bl-sm'
                              }`}
                            >
                              <p
                                className={`text-[10.5px] font-ui font-medium mb-1 ${
                                  entry.role === 'user' ? 'text-[#D9C8AE]' : 'text-[#846232]'
                                }`}
                              >
                                {entry.role === 'user' ? 'You' : 'ಭಾವಸ್ಪಂದನ'}
                              </p>
                              <p className="whitespace-pre-wrap break-words">{entry.text}</p>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={transcriptEndRef} />
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Control Bar */}
              <footer className="pt-4 border-t border-[#B18A51]/30 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0">
                {/* Speaker Volume Slider */}
                <div className="flex items-center gap-2.5 w-full sm:w-48 justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={handleToggleSpeakerMute}
                    aria-label={volume <= 0.01 ? 'Unmute speaker' : 'Mute speaker'}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-[#2A1E19] border border-[#B18A51]/35 text-[#E5C896] hover:border-[#B18A51] transition-colors cursor-pointer shrink-0"
                  >
                    {volume <= 0.01 ? (
                      <VolumeX className="w-4 h-4 text-[#C97B6E]" />
                    ) : volume < 0.5 ? (
                      <Volume1 className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <label htmlFor="live-voice-volume" className="sr-only">
                    Speaker volume
                  </label>
                  <input
                    id="live-voice-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(volume * 100)}
                    onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
                    className="w-28 sm:w-24 accent-[#B18A51] cursor-pointer"
                  />
                  <span className="text-[11px] text-[#C7B398] tabular-nums w-8 text-right">
                    {Math.round(volume * 100)}%
                  </span>
                </div>

                {/* Primary Center Call Controls */}
                <div className="flex items-center justify-center gap-3">
                  {/* Mic Mute / Unmute */}
                  <button
                    type="button"
                    onClick={onToggleMute}
                    disabled={!isActive}
                    aria-pressed={isMuted}
                    aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`h-12 px-4 inline-flex items-center gap-2 rounded-full border text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
                      isMuted
                        ? 'bg-[#6E2D24] border-[#C97B6E] text-[#F8F3E9]'
                        : 'bg-[#2E211C] border-[#B18A51]/55 text-[#F8F3E9] hover:border-[#E5C896]'
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>Muted</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-[#E5C896]" />
                        <span>Mic On</span>
                      </>
                    )}
                  </button>

                  {/* Start / End Conversation Button */}
                  {isActive ? (
                    <button
                      type="button"
                      onClick={onEnd}
                      aria-label="End voice conversation"
                      className="h-12 px-6 inline-flex items-center gap-2 rounded-full bg-[#8A2E24] hover:bg-[#A0372B] text-[#F8F3E9] border border-[#D48A7F]/60 text-xs font-medium shadow-[0_8px_24px_rgba(138,46,36,0.4)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <PhoneOff className="w-4 h-4" />
                      <span>End Voice</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onStart}
                      disabled={isConnecting}
                      aria-label="Start real-time voice conversation"
                      className="h-12 px-6 inline-flex items-center gap-2 rounded-full bg-[#B18A51] hover:bg-[#C69F64] text-[#1C1411] text-xs font-semibold shadow-[0_8px_28px_rgba(177,138,81,0.38)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Start Voice</span>
                    </button>
                  )}
                </div>

                {/* Right-side Text Chat Switch */}
                <div className="w-full sm:w-48 flex justify-center sm:justify-end">
                  <button
                    type="button"
                    onClick={isActive ? onMinimize : onCloseToTextChat}
                    className="px-3.5 py-2 min-h-[38px] text-xs text-[#D9C8AE] hover:text-[#F8F3E9] border border-[#B18A51]/35 hover:border-[#B18A51] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isActive ? 'Minimize & Browse' : 'Back to Text Chat'}
                  </button>
                </div>
              </footer>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
