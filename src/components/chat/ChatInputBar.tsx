import React, { useEffect, useRef } from 'react';
import { Mic, Send, Square, Trash2, X } from 'lucide-react';
import { MAX_CHAT_INPUT_CHARS } from '../../utils/poemContextAdapter';
import type { VoiceRecognitionLang } from '../../hooks/useVoiceAssistant';

interface ChatInputBarProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onClear: () => void;
  disabled: boolean;
  hasMessages: boolean;

  isRecognitionSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  recognitionLang: VoiceRecognitionLang;
  onRecognitionLangChange: (lang: VoiceRecognitionLang) => void;
  onToggleListening: () => void;
  onStopListening: () => void;
  voiceError: string | null;
  onClearVoiceError: () => void;
}

export function ChatInputBar({
  value,
  onChange,
  onSend,
  onClear,
  disabled,
  hasMessages,
  isRecognitionSupported,
  isListening,
  interimTranscript,
  recognitionLang,
  onRecognitionLangChange,
  onToggleListening,
  onStopListening,
  voiceError,
  onClearVoiceError,
}: ChatInputBarProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const trimmedLength = value.trim().length;
  const charCount = value.length;
  const isNearLimit = charCount >= MAX_CHAT_INPUT_CHARS - 120;
  const canSend = !disabled && trimmedLength > 0 && charCount <= MAX_CHAT_INPUT_CHARS;

  // Auto-resize multiline textarea smoothly up to ~4 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  return (
    <div className="border-t border-[#D9C8AE] bg-[#EEE4D3]/90 px-3.5 py-3 shrink-0 space-y-2">
      {/* Live Voice Recording Banner */}
      {isListening && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2.5 px-3 py-2 bg-[#241A16] text-[#F8F3E9] border border-[#B18A51]/70 rounded-lg text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
              <span className="w-0.5 h-2 bg-[#E5C896] animate-bounce [animation-delay:0ms]" />
              <span className="w-0.5 h-3.5 bg-[#B18A51] animate-bounce [animation-delay:120ms]" />
              <span className="w-0.5 h-2.5 bg-[#E5C896] animate-bounce [animation-delay:240ms]" />
            </span>
            <span className="font-kannada truncate">
              {recognitionLang === 'kn-IN'
                ? 'ಆಲಿಸುತ್ತಿದೆ (ಕನ್ನಡ)...'
                : 'Listening (English)...'}
              {interimTranscript ? ` "${interimTranscript}"` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onStopListening}
            aria-label="Stop voice recording"
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] bg-[#38271F] hover:bg-[#4B3429] text-[#F8F3E9] border border-[#B18A51]/60 rounded text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Square className="w-2.5 h-2.5 fill-current text-[#E5C896]" />
            <span>Stop</span>
          </button>
        </div>
      )}

      {/* Voice Permission / Unsupported Browser Notice */}
      {voiceError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 px-3 py-2 bg-[#F6EBE8] text-[#5B221B] border border-[#C78F87] rounded-lg text-[11.5px] leading-relaxed"
        >
          <span>{voiceError}</span>
          <button
            type="button"
            onClick={onClearVoiceError}
            aria-label="Dismiss voice notice"
            className="text-[#5B221B]/80 hover:text-[#5B221B] p-0.5 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        className={`bg-[#FAF6EE] border transition-colors rounded-xl px-3 py-2 ${
          isListening
            ? 'border-[#B18A51] shadow-[0_0_0_2px_rgba(177,138,81,0.2)]'
            : 'border-[#D9C8AE] focus-within:border-[#846232]'
        }`}
      >
        <label htmlFor="bhavaspandana-input" className="sr-only">
          Write or speak your message to BhavaSpandana in Kannada or English
        </label>
        <textarea
          ref={textareaRef}
          id="bhavaspandana-input"
          rows={1}
          value={value}
          onChange={(e) => {
            if (e.target.value.length <= MAX_CHAT_INPUT_CHARS) {
              onChange(e.target.value);
            }
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={
            isListening
              ? 'Speak clearly — your words will appear here to review before sending...'
              : 'ನಿಮ್ಮ ಭಾವನೆ ಅಥವಾ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ... / Type or speak'
          }
          className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-[#241A16] placeholder:text-[#8A7364] font-kannada focus:outline-none max-h-[120px] disabled:opacity-60"
        />

        <div className="mt-2 pt-2 border-t border-[#D9C8AE]/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {hasMessages && (
              <button
                type="button"
                onClick={onClear}
                disabled={disabled}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="inline-flex items-center gap-1 px-1.5 py-1 min-h-[32px] text-[11.5px] text-[#6B5447] hover:text-[#5B221B] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xs:inline sm:inline">Clear</span>
              </button>
            )}

            {/* Speech Recognition Language Selector (Kannada / English) */}
            {isRecognitionSupported && (
              <div
                className="inline-flex items-center p-0.5 bg-[#EEE4D3] border border-[#D9C8AE] rounded-md shrink-0"
                role="group"
                aria-label="Voice input language"
              >
                <button
                  type="button"
                  onClick={() => onRecognitionLangChange('kn-IN')}
                  disabled={disabled || isListening}
                  aria-pressed={recognitionLang === 'kn-IN'}
                  title="Speak in Kannada (supports Kannada-English mixed)"
                  className={`px-2 py-0.5 text-[10.5px] font-kannada rounded transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    recognitionLang === 'kn-IN'
                      ? 'bg-[#241A16] text-[#F8F3E9]'
                      : 'text-[#6B5447] hover:text-[#241A16]'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
                <button
                  type="button"
                  onClick={() => onRecognitionLangChange('en-IN')}
                  disabled={disabled || isListening}
                  aria-pressed={recognitionLang === 'en-IN'}
                  title="Speak in English"
                  className={`px-2 py-0.5 text-[10.5px] rounded transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    recognitionLang === 'en-IN'
                      ? 'bg-[#241A16] text-[#F8F3E9]'
                      : 'text-[#6B5447] hover:text-[#241A16]'
                  }`}
                >
                  EN
                </button>
              </div>
            )}

            <span
              className={`text-[11px] tabular-nums whitespace-nowrap ${
                isNearLimit ? 'text-[#8C3B2B] font-medium' : 'text-[#8A7364]'
              }`}
              aria-live="polite"
            >
              {charCount}/{MAX_CHAT_INPUT_CHARS}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Microphone Button */}
            <button
              type="button"
              onClick={onToggleListening}
              disabled={disabled}
              aria-pressed={isListening}
              aria-label={
                isListening
                  ? 'Stop listening'
                  : isRecognitionSupported
                  ? `Speak to BhavaSpandana (${recognitionLang === 'kn-IN' ? 'Kannada' : 'English'})`
                  : 'Voice input not supported in this browser'
              }
              title={
                isListening
                  ? 'Stop recording'
                  : isRecognitionSupported
                  ? `Voice input (${recognitionLang === 'kn-IN' ? 'Kannada' : 'English'})`
                  : 'Voice input is not supported in this browser'
              }
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${
                isListening
                  ? 'bg-[#8C3B2B] text-[#F8F3E9] border-[#B18A51] shadow-[0_0_12px_rgba(140,59,43,0.35)]'
                  : isRecognitionSupported
                  ? 'bg-[#EEE4D3] text-[#38271F] border-[#D9C8AE] hover:border-[#B18A51] hover:bg-[#E7D8BF]'
                  : 'bg-[#F3ECE0] text-[#8A7364] border-[#D9C8AE]/70'
              }`}
            >
              {isListening ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Mic className="w-4 h-4 text-[#846232]" />
              )}
            </button>

            {/* Send Button */}
            <button
              type="button"
              onClick={onSend}
              disabled={!canSend}
              aria-label="Send message to BhavaSpandana"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] bg-[#241A16] text-[#F8F3E9] text-xs font-medium rounded-lg hover:bg-[#38271F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5 text-[#D9C8AE]" />
            </button>
          </div>
        </div>
      </div>

      <p className="px-1 text-[10.5px] text-[#7D6657] flex items-center justify-between gap-2">
        <span>Enter to send · Shift + Enter for new line</span>
        <span className="font-editorial italic">Voice &amp; Literary Companion</span>
      </p>
    </div>
  );
}
