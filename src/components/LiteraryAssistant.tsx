import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AudioLines, BookOpen, Minus, Square, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import type { ChatHealthStatus, ChatMessage } from '../types/chat';
import {
  BHAVASPANDANA_IDENTITY,
  ENGLISH_SUGGESTIONS,
  KANNADA_SUGGESTIONS,
  MAX_CHAT_INPUT_CHARS,
  buildPublicCategoryContext,
  buildPublicPoemContext,
} from '../utils/poemContextAdapter';
import { ChatApiError, fetchChatHealth, sendBhavaSpandanaMessage } from '../services/chatService';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { useLiveVoiceSession } from '../hooks/useLiveVoiceSession';
import { ChatMessageItem } from './chat/ChatMessageItem';
import { ChatInputBar } from './chat/ChatInputBar';
import { LiveVoiceOverlay } from './chat/LiveVoiceOverlay';

const SESSION_HISTORY_KEY = 'bns_bhavaspandana_history_v1';

/**
 * Custom literary feather-quill & resonance emblem for BhavaSpandana.
 */
function BhavaSpandanaEmblem({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 3.5C9.096 3.5 3.5 9.096 3.5 16C3.5 22.904 9.096 28.5 16 28.5C22.904 28.5 28.5 22.904 28.5 16"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M24.2 6.8C19.6 7.4 14.9 10.6 12.2 15.3C10.9 17.5 10.2 19.9 10.1 22.2L14.9 20.6C18.8 19.3 22.4 15.7 24.4 10.6C24.8 9.4 24.9 8.1 24.2 6.8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 24.2L17.4 14.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="21.5" r="1.4" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

function loadSessionMessages(): ChatMessage[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatMessage =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        typeof item.timestamp === 'string'
    );
  } catch {
    return [];
  }
}

export function LiteraryAssistant() {
  const { publishedPoems, categories, notify, isOnline } = useLibrary();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [isVoiceModeOpen, setIsVoiceModeOpen] = useState(false);
  const [isVoiceMinimized, setIsVoiceMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSessionMessages());
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [suggestionLang, setSuggestionLang] = useState<'kn' | 'en'>('kn');
  const [health, setHealth] = useState<ChatHealthStatus | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);

  // Detect if the visitor is currently reading a specific published poem at /kavana/:slug
  const activePoem = useMemo(() => {
    const match = location.pathname.match(/^\/kavana\/([^/]+)$/);
    if (!match) return null;
    const slug = decodeURIComponent(match[1]);
    return publishedPoems.find((p) => p.slug === slug && p.isPublished) ?? null;
  }, [location.pathname, publishedPoems]);

  // Public-only context payloads (strictly excludes drafts, unpublished poems, and admin data)
  const publicPoemsPayload = useMemo(
    () => buildPublicPoemContext(publishedPoems, categories),
    [publishedPoems, categories]
  );
  const publicCategoriesPayload = useMemo(
    () => buildPublicCategoryContext(categories),
    [categories]
  );

  // Text-chat voice helpers (dictation + speaker playback on text replies)
  const {
    isRecognitionSupported,
    isListening,
    interimTranscript,
    recognitionLang,
    setRecognitionLang,
    voiceError,
    clearVoiceError,
    stopListening,
    toggleListening,
    isSpeechSupported,
    speakingMessageId,
    speakMessage,
    stopSpeaking,
  } = useVoiceAssistant({
    currentInput: inputValue,
    onTranscriptChange: setInputValue,
    maxInputChars: MAX_CHAT_INPUT_CHARS,
    onNotice: notify,
  });

  // Real-Time Gemini Live API bidirectional Voice Mode
  const liveVoice = useLiveVoiceSession({
    activePoemSlug: activePoem?.slug,
    publishedPoems: publicPoemsPayload,
    categories: publicCategoriesPayload,
    onNotice: notify,
  });

  // Persist session chat history while navigating across public pages
  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_HISTORY_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage restrictions
    }
  }, [messages]);

  // Stop text-chat speech playback & dictation whenever text chat closes
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      stopListening();
    }
  }, [isOpen, stopListening, stopSpeaking]);

  // Check real backend health when chat or voice mode opens
  useEffect(() => {
    if (!isOpen && !isVoiceModeOpen) return;
    let active = true;
    fetchChatHealth().then((status) => {
      if (active) setHealth(status);
    });
    return () => {
      active = false;
    };
  }, [isOpen, isVoiceModeOpen]);

  // Smooth auto-scroll to latest message or typing indicator
  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending, isOpen]);

  // Close text chat with Escape key (when Voice Mode overlay is not open)
  useEffect(() => {
    if (!isOpen || (isVoiceModeOpen && !isVoiceMinimized)) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isVoiceMinimized, isVoiceModeOpen]);

  const handleCloseChat = useCallback(() => {
    stopSpeaking();
    stopListening();
    setIsOpen(false);
  }, [stopListening, stopSpeaking]);

  // One-tap launcher for real-time Voice Mode
  const handleLaunchVoiceMode = useCallback(() => {
    stopSpeaking();
    stopListening();
    setIsOpen(false);
    setIsVoiceModeOpen(true);
    setIsVoiceMinimized(false);
    if (!liveVoice.isActive) {
      void liveVoice.startConversation();
    }
  }, [liveVoice, stopListening, stopSpeaking]);

  const handleCloseVoiceToText = useCallback(() => {
    setIsVoiceModeOpen(false);
    setIsVoiceMinimized(false);
    setIsOpen(true);
  }, []);

  const submitPrompt = useCallback(
    async (rawText: string, options?: { skipUserAppend?: boolean; baseHistory?: ChatMessage[] }) => {
      const trimmed = rawText.trim();
      if (!trimmed || inFlightRef.current) return;

      stopListening();
      stopSpeaking();
      clearVoiceError();

      inFlightRef.current = true;
      setIsSending(true);

      const historySource = options?.baseHistory ?? messages;
      const cleanHistory = historySource
        .filter((m) => !m.isError)
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.text }));

      if (!options?.skipUserAppend) {
        const userMessage: ChatMessage = {
          id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          text: trimmed,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMessage]);
        setInputValue('');
      }

      try {
        const result = await sendBhavaSpandanaMessage({
          message: trimmed,
          history: cleanHistory,
          activePoemSlug: activePoem?.slug,
          publishedPoems: publicPoemsPayload,
          categories: publicCategoriesPayload,
        });

        const assistantMessage: ChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: result.reply,
          timestamp: new Date().toISOString(),
          recommendedPoems: result.recommendedPoems,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        const friendlyError =
          err instanceof ChatApiError
            ? err.message
            : 'BhavaSpandana could not respond right now. Please try again.';

        const errorMessage: ChatMessage = {
          id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: friendlyError,
          timestamp: new Date().toISOString(),
          isError: true,
          failedPrompt: trimmed,
        };
        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        inFlightRef.current = false;
        setIsSending(false);
      }
    },
    [
      activePoem?.slug,
      clearVoiceError,
      messages,
      publicCategoriesPayload,
      publicPoemsPayload,
      stopListening,
      stopSpeaking,
    ]
  );

  const handleSendInput = useCallback(() => {
    if (!inputValue.trim() || isSending) return;
    void submitPrompt(inputValue);
  }, [inputValue, isSending, submitPrompt]);

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      if (isSending) return;
      void submitPrompt(suggestion);
    },
    [isSending, submitPrompt]
  );

  const handleRegenerateLatest = useCallback(() => {
    if (isSending || messages.length === 0) return;

    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const promptToRegenerate = messages[lastUserIndex].text;
    const historyBeforeUser = messages.slice(0, lastUserIndex);
    const trimmedConversation = messages.slice(0, lastUserIndex + 1);
    setMessages(trimmedConversation);

    void submitPrompt(promptToRegenerate, {
      skipUserAppend: true,
      baseHistory: historyBeforeUser,
    });
  }, [isSending, messages, submitPrompt]);

  const handleRetryFailed = useCallback(
    (failedPrompt: string) => {
      if (isSending) return;
      const withoutTrailingError =
        messages.length > 0 && messages[messages.length - 1].isError
          ? messages.slice(0, -1)
          : messages;

      const lastMsg = withoutTrailingError[withoutTrailingError.length - 1];
      const alreadyHasUserTurn = lastMsg?.role === 'user' && lastMsg.text === failedPrompt;

      setMessages(withoutTrailingError);
      void submitPrompt(failedPrompt, {
        skipUserAppend: alreadyHasUserTurn,
        baseHistory: alreadyHasUserTurn
          ? withoutTrailingError.slice(0, -1)
          : withoutTrailingError,
      });
    },
    [isSending, messages, submitPrompt]
  );

  const handleCopyResponse = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify('Response copied to clipboard.', 'success');
      } catch {
        notify('Unable to copy automatically in this browser.', 'error');
      }
    },
    [notify]
  );

  const handleClearConversation = useCallback(() => {
    if (isSending) return;
    stopSpeaking();
    stopListening();
    setMessages([]);
    try {
      window.sessionStorage.removeItem(SESSION_HISTORY_KEY);
    } catch {
      // ignore
    }
    notify('Conversation cleared.', 'info');
  }, [isSending, notify, stopListening, stopSpeaking]);

  const handlePoemLinkClick = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      handleCloseChat();
    }
  }, [handleCloseChat]);

  const latestAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant' && !messages[i].isError) {
        return messages[i].id;
      }
    }
    return null;
  }, [messages]);

  const statusLabel = !isOnline
    ? 'Offline'
    : health === null
    ? 'Ready'
    : health.configured
    ? 'Online'
    : 'Setup Needed';

  const activeSuggestions =
    suggestionLang === 'kn' ? KANNADA_SUGGESTIONS : ENGLISH_SUGGESTIONS;

  return (
    <>
      {/* Full-Screen / Minimized Real-Time Gemini Live Voice Mode */}
      <LiveVoiceOverlay
        isOpen={isVoiceModeOpen}
        isMinimized={isVoiceMinimized}
        voiceState={liveVoice.voiceState}
        connectionPhase={liveVoice.connectionPhase}
        isActive={liveVoice.isActive}
        isConnecting={liveVoice.isConnecting}
        isReconnecting={liveVoice.isReconnecting}
        isMuted={liveVoice.isMuted}
        volume={liveVoice.volume}
        audioLevel={liveVoice.audioLevel}
        errorMessage={liveVoice.errorMessage}
        connectedModel={liveVoice.connectedModel}
        activePoemTitle={activePoem?.title}
        transcripts={liveVoice.transcripts}
        onStart={() => void liveVoice.startConversation()}
        onEnd={liveVoice.endConversation}
        onToggleMute={liveVoice.toggleMute}
        onVolumeChange={liveVoice.setVolume}
        onInterrupt={liveVoice.interruptAssistant}
        onClearTranscripts={liveVoice.clearTranscripts}
        onMinimize={() => setIsVoiceMinimized(true)}
        onExpand={() => {
          setIsOpen(false);
          setIsVoiceMinimized(false);
        }}
        onCloseToTextChat={handleCloseVoiceToText}
      />

      {/* Floating Text Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="bhavaspandana-window"
            role="dialog"
            aria-label="BhavaSpandana AI Literary Companion"
            aria-modal="false"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-40 inset-x-3 bottom-3 top-14 sm:inset-auto sm:bottom-22 sm:right-5 sm:w-[420px] sm:max-w-[calc(100vw-2.5rem)] sm:h-[min(650px,calc(100vh-7.5rem))] flex flex-col bg-[#F8F3E9] border border-[#B18A51]/65 rounded-2xl shadow-[0_24px_64px_rgba(36,26,22,0.32)] overflow-hidden"
          >
            {/* Header */}
            <header className="bg-[#241A16] parchment-dark text-[#F8F3E9] px-4 py-3.5 border-b border-[#B18A51]/45 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full border border-[#B18A51] bg-[#38271F] flex items-center justify-center text-[#D9C8AE] shrink-0 shadow-[0_0_16px_rgba(177,138,81,0.22)]">
                  <BhavaSpandanaEmblem className="w-5 h-5 text-[#E5C896]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-kannada text-base font-semibold text-[#F8F3E9] leading-tight truncate">
                      {BHAVASPANDANA_IDENTITY.nameKannada}
                    </h2>
                    <span aria-hidden="true" className="text-[#B18A51]/60 text-xs">
                      ·
                    </span>
                    <span className="text-[11px] font-medium text-[#D9C8AE] whitespace-nowrap">
                      {statusLabel}
                    </span>
                  </div>
                  <p className="font-kannada text-[11.5px] text-[#D9C8AE] truncate mt-0.5">
                    {BHAVASPANDANA_IDENTITY.taglineKannada}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {speakingMessageId && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    aria-label="Stop voice playback"
                    title="Stop speaking"
                    className="px-2 h-8 inline-flex items-center gap-1 rounded-lg bg-[#38271F] border border-[#B18A51]/60 text-[#E5C896] hover:bg-[#4B3429] text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Stop</span>
                  </button>
                )}

                {/* One-Tap Real-Time Live Voice Mode Button */}
                <button
                  type="button"
                  onClick={handleLaunchVoiceMode}
                  aria-label="Start real-time Voice Mode conversation"
                  title="Real-Time Voice Mode (Live Audio)"
                  className="px-2.5 h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#B18A51]/20 border border-[#B18A51]/75 text-[#F8E7C8] hover:bg-[#B18A51]/35 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <AudioLines className="w-3.5 h-3.5 text-[#E5C896]" />
                  <span>Voice</span>
                </button>

                <button
                  type="button"
                  onClick={handleCloseChat}
                  aria-label="Minimize BhavaSpandana"
                  title="Minimize"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#D9C8AE] hover:text-[#F8F3E9] hover:bg-[#38271F] transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCloseChat}
                  aria-label="Close BhavaSpandana"
                  title="Close"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#D9C8AE] hover:text-[#F8F3E9] hover:bg-[#38271F] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Conversation Area */}
            <div className="flex-1 overflow-y-auto parchment-grain px-4 py-4 space-y-4">
              {/* Official Welcome Card */}
              <div className="bg-[#FAF6EE] border border-[#D9C8AE] rounded-2xl p-4 shadow-[0_2px_12px_rgba(36,26,22,0.04)]">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#D9C8AE]/50">
                  <span className="font-editorial text-sm font-semibold tracking-wide text-[#846232]">
                    {BHAVASPANDANA_IDENTITY.nameEnglish}
                  </span>
                  <span className="text-[11px] text-[#7D6657] font-editorial italic">
                    {BHAVASPANDANA_IDENTITY.taglineEnglish}
                  </span>
                </div>
                <p className="font-kannada text-[14.5px] leading-[1.85] text-[#241A16]">
                  {BHAVASPANDANA_IDENTITY.welcomeMessage}
                </p>

                {/* Prominent One-Tap Live Voice Invitation */}
                <div className="mt-3 pt-3 border-t border-[#D9C8AE]/55">
                  <button
                    type="button"
                    onClick={handleLaunchVoiceMode}
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#241A16] hover:bg-[#38271F] text-[#F8F3E9] border border-[#B18A51]/75 rounded-xl transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0 text-left">
                      <span className="w-8 h-8 rounded-full bg-[#38271F] border border-[#B18A51]/70 flex items-center justify-center shrink-0">
                        <AudioLines className="w-4 h-4 text-[#E5C896]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-kannada text-xs font-medium text-[#F8F3E9] leading-snug">
                          ನೇರ ಧ್ವನಿ ಸಂವಾದ ಪ್ರಾರಂಭಿಸಿ
                        </span>
                        <span className="block text-[11px] text-[#D9C8AE]">
                          Start Live Voice Mode · Kannada &amp; English
                        </span>
                      </span>
                    </span>
                    <span className="text-[11px] font-medium text-[#E5C896] shrink-0 whitespace-nowrap">
                      Live
                    </span>
                  </button>
                </div>

                {/* Context-aware current poem shortcut if reading /kavana/:slug */}
                {activePoem && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleSuggestionClick(
                          `ಈಗ ನಾನು ಓದುತ್ತಿರುವ "${activePoem.title}" ಕವನದ ಅರ್ಥ ಮತ್ತು ಭಾವನೆಯನ್ನು ವಿವರಿಸು.`
                        )
                      }
                      disabled={isSending}
                      className="w-full text-left px-3 py-2.5 min-h-[42px] bg-[#EEE4D3]/80 hover:bg-[#E7D8BF] border border-[#C9B390] rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                    >
                      <BookOpen className="w-4 h-4 text-[#846232] shrink-0" />
                      <span className="font-kannada text-xs text-[#241A16] leading-snug">
                        ಈ ಕವನದ ಅರ್ಥ ವಿವರಿಸು:{' '}
                        <strong className="font-semibold">{activePoem.title}</strong>
                      </span>
                    </button>
                  </div>
                )}

                {/* Empty State Quick Suggestions */}
                {messages.length === 0 && (
                  <div className="mt-4 pt-3.5 border-t border-[#D9C8AE]/55">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[11px] font-medium tracking-wide text-[#6B5447]">
                        Suggested conversations
                      </span>
                      <div
                        className="inline-flex items-center p-0.5 bg-[#EEE4D3] border border-[#D9C8AE] rounded-md"
                        role="tablist"
                        aria-label="Suggestion language"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={suggestionLang === 'kn'}
                          onClick={() => setSuggestionLang('kn')}
                          className={`px-2.5 py-1 text-[11px] font-kannada rounded transition-colors cursor-pointer whitespace-nowrap ${
                            suggestionLang === 'kn'
                              ? 'bg-[#241A16] text-[#F8F3E9]'
                              : 'text-[#6B5447] hover:text-[#241A16]'
                          }`}
                        >
                          ಕನ್ನಡ
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={suggestionLang === 'en'}
                          onClick={() => setSuggestionLang('en')}
                          className={`px-2.5 py-1 text-[11px] rounded transition-colors cursor-pointer whitespace-nowrap ${
                            suggestionLang === 'en'
                              ? 'bg-[#241A16] text-[#F8F3E9]'
                              : 'text-[#6B5447] hover:text-[#241A16]'
                          }`}
                        >
                          English
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {activeSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => handleSuggestionClick(suggestion)}
                          disabled={isSending}
                          className="text-left px-3 py-2 min-h-[36px] text-[12.5px] font-kannada bg-[#F8F3E9] hover:bg-[#EEE4D3] text-[#38271F] border border-[#D9C8AE] hover:border-[#B18A51] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>

                    {publishedPoems.length === 0 && (
                      <p className="mt-3 text-[11.5px] text-[#7D6657] leading-relaxed">
                        The published poetry library is currently empty. You can still discuss
                        Kannada poetry, emotions, and literature with BhavaSpandana.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Conversation Thread */}
              {messages.map((msg) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  isLatestAssistant={msg.id === latestAssistantId}
                  isSending={isSending}
                  isSpeechSupported={isSpeechSupported}
                  isSpeaking={speakingMessageId === msg.id}
                  onSpeak={speakMessage}
                  onStopSpeaking={stopSpeaking}
                  onCopy={handleCopyResponse}
                  onRegenerate={msg.id === latestAssistantId ? handleRegenerateLatest : undefined}
                  onRetry={msg.isError ? handleRetryFailed : undefined}
                  onPoemNavigate={handlePoemLinkClick}
                />
              ))}

              {/* Typing Indicator */}
              {isSending && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  role="status"
                  aria-live="polite"
                  className="flex items-start"
                >
                  <div className="bg-[#FAF6EE] border border-[#D9C8AE] rounded-2xl rounded-bl-sm px-4 py-3 inline-flex items-center gap-3 shadow-[0_2px_10px_rgba(36,26,22,0.04)]">
                    <span className="font-kannada text-xs text-[#6B5447]">
                      ಭಾವಸ್ಪಂದನ ಆಲೋಚಿಸುತ್ತಿದೆ
                    </span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B18A51] animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B18A51] animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B18A51] animate-bounce [animation-delay:300ms]" />
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Multiline Input Bar with Voice Dictation */}
            <ChatInputBar
              value={inputValue}
              onChange={setInputValue}
              onSend={handleSendInput}
              onClear={handleClearConversation}
              disabled={isSending}
              hasMessages={messages.length > 0}
              isRecognitionSupported={isRecognitionSupported}
              isListening={isListening}
              interimTranscript={interimTranscript}
              recognitionLang={recognitionLang}
              onRecognitionLangChange={setRecognitionLang}
              onToggleListening={toggleListening}
              onStopListening={stopListening}
              voiceError={voiceError}
              onClearVoiceError={clearVoiceError}
            />
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Bottom-Right Trigger Cluster */}
      {!(isVoiceModeOpen && !isVoiceMinimized) && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2">
          {/* Quick One-Tap Voice Mode Orb Button */}
          <button
            type="button"
            onClick={handleLaunchVoiceMode}
            aria-label="Start real-time Voice Mode with BhavaSpandana"
            title="Start Live Voice Conversation with BhavaSpandana"
            className="w-13 h-13 rounded-full bg-[#38271F] hover:bg-[#4A3328] text-[#E5C896] border border-[#B18A51] shadow-[0_10px_28px_rgba(36,26,22,0.32)] hover:-translate-y-0.5 transition-all duration-200 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18A51]"
          >
            <AudioLines className="w-5 h-5" />
          </button>

          {/* Main BhavaSpandana Chat Button */}
          <button
            type="button"
            onClick={() => {
              if (isOpen) {
                handleCloseChat();
              } else {
                setIsOpen(true);
              }
            }}
            aria-expanded={isOpen}
            aria-label={
              isOpen
                ? 'Close BhavaSpandana AI Literary Companion'
                : 'Open BhavaSpandana AI Literary Companion'
            }
            title="ಭಾವಸ್ಪಂದನ — BhavaSpandana AI Literary Companion"
            className="group inline-flex items-center gap-2.5 pl-4 pr-2.5 py-2 min-h-[54px] rounded-full bg-[#241A16] text-[#F8F3E9] border border-[#B18A51] shadow-[0_12px_34px_rgba(36,26,22,0.35),0_0_20px_rgba(177,138,81,0.22)] hover:shadow-[0_16px_40px_rgba(36,26,22,0.42),0_0_26px_rgba(177,138,81,0.34)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18A51] animate-companion-float"
          >
            <span className="font-kannada text-sm font-medium tracking-wide text-[#F8F3E9] whitespace-nowrap">
              {BHAVASPANDANA_IDENTITY.nameKannada}
            </span>
            <span className="w-10 h-10 rounded-full bg-[#38271F] border border-[#B18A51]/80 flex items-center justify-center text-[#E5C896] group-hover:border-[#E5C896] transition-colors shrink-0">
              {isOpen ? <X className="w-4 h-4" /> : <BhavaSpandanaEmblem className="w-5 h-5" />}
            </span>
          </button>
        </div>
      )}
    </>
  );
}
