import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { ChatMessage } from '../../types/chat';
import { formatChatTimestamp } from '../../utils/poemContextAdapter';

interface ChatMessageItemProps {
  message: ChatMessage;
  isLatestAssistant: boolean;
  isSending: boolean;
  isSpeechSupported: boolean;
  isSpeaking: boolean;
  onSpeak?: (messageId: string, text: string) => void;
  onStopSpeaking?: () => void;
  onCopy: (text: string) => Promise<void> | void;
  onRegenerate?: () => void;
  onRetry?: (prompt: string) => void;
  onPoemNavigate?: () => void;
}

/**
 * Safely renders inline **bold** segments without raw HTML injection.
 */
function renderInlineText(line: string, keyPrefix: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((segment, idx) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[#241A16]">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{segment}</React.Fragment>;
  });
}

/**
 * Renders structured Kannada/English literary prose cleanly while preserving
 * original line breaks, paragraphs, numbered interpretation points, and bullet lists.
 */
function FormattedLiteraryText({
  text,
  isUser,
}: {
  text: string;
  isUser: boolean;
}) {
  const blocks = text.split(/\n{2,}/);

  return (
    <div
      className={`space-y-2.5 text-[14.5px] leading-[1.8] ${
        isUser ? 'text-[#F8F3E9]' : 'text-[#38271F]'
      }`}
    >
      {blocks.map((block, blockIdx) => {
        const lines = block.split('\n');
        return (
          <div key={`blk-${blockIdx}`} className="space-y-1">
            {lines.map((rawLine, lineIdx) => {
              const trimmed = rawLine.trim();
              if (!trimmed) return null;

              const cleanBullet = trimmed.replace(/^[-•*]\s+/, '');
              const isBullet = /^[-•*]\s+/.test(trimmed);

              if (isBullet && !isUser) {
                return (
                  <p key={`ln-${blockIdx}-${lineIdx}`} className="pl-3.5 relative font-kannada">
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 text-[#846232]"
                    >
                      ·
                    </span>
                    {renderInlineText(cleanBullet, `${blockIdx}-${lineIdx}`)}
                  </p>
                );
              }

              return (
                <p
                  key={`ln-${blockIdx}-${lineIdx}`}
                  className="font-kannada whitespace-pre-wrap break-words"
                >
                  {isUser ? trimmed : renderInlineText(trimmed, `${blockIdx}-${lineIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function ChatMessageItem({
  message,
  isLatestAssistant,
  isSending,
  isSpeechSupported,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
  onCopy,
  onRegenerate,
  onRetry,
  onPoemNavigate,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const timeLabel = formatChatTimestamp(message.timestamp);

  const handleCopyClick = async () => {
    await onCopy(message.text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSpeakerClick = () => {
    if (isSpeaking) {
      onStopSpeaking?.();
    } else {
      onSpeak?.(message.id, message.text);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
    >
      <div
        className={`max-w-[90%] px-4 py-3.5 ${
          isUser
            ? 'bg-[#241A16] text-[#F8F3E9] border border-[#38271F] rounded-2xl rounded-br-sm'
            : message.isError
            ? 'bg-[#F6EBE8] text-[#5B221B] border border-[#C78F87] rounded-2xl rounded-bl-sm'
            : isSpeaking
            ? 'bg-[#FAF6EE] text-[#38271F] border border-[#B18A51] rounded-2xl rounded-bl-sm shadow-[0_4px_16px_rgba(177,138,81,0.16)]'
            : 'bg-[#FAF6EE] text-[#38271F] border border-[#D9C8AE] rounded-2xl rounded-bl-sm shadow-[0_2px_10px_rgba(36,26,22,0.04)]'
        }`}
      >
        {!isUser && (
          <div className="flex items-center justify-between gap-3 mb-2 pb-1.5 border-b border-[#D9C8AE]/50">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-kannada text-xs font-medium text-[#846232]">
                ಭಾವಸ್ಪಂದನ
              </span>
              {isSpeaking && (
                <span className="inline-flex items-center gap-0.5 text-[10.5px] text-[#846232]">
                  <span aria-hidden="true">·</span>
                  <span>Reading aloud</span>
                </span>
              )}
            </div>
            {timeLabel && (
              <span className="text-[11px] text-[#7D6657] tabular-nums shrink-0">
                {timeLabel}
              </span>
            )}
          </div>
        )}

        <FormattedLiteraryText text={message.text} isUser={isUser} />

        {/* Verified Published Poem Recommendation Cards */}
        {!isUser && message.recommendedPoems && message.recommendedPoems.length > 0 && (
          <div className="mt-3.5 pt-3 border-t border-[#D9C8AE]/60 space-y-2.5">
            <p className="text-[11px] tracking-[0.14em] text-[#846232] font-medium">
              Recommended from BNS Kannada Kavanagalu
            </p>
            {message.recommendedPoems.map((poem) => (
              <div
                key={poem.slug}
                className="bg-[#F8F3E9] border border-[#D9C8AE] p-3 rounded-lg transition-colors hover:border-[#B18A51]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-kannada text-[15px] font-semibold text-[#241A16] leading-snug">
                      {poem.title}
                    </h4>
                    {poem.englishTitle && (
                      <p className="font-editorial italic text-xs text-[#6B5447] mt-0.5">
                        {poem.englishTitle}
                      </p>
                    )}
                  </div>
                  <Link
                    to={poem.url}
                    onClick={onPoemNavigate}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs font-medium bg-[#241A16] text-[#F8F3E9] hover:bg-[#38271F] transition-colors whitespace-nowrap rounded"
                  >
                    <span className="font-kannada">ಓದಿ</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#D9C8AE]" />
                  </Link>
                </div>

                {/* Clean unboxed metadata with typographic separators */}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#7D6657]">
                  <span className="font-kannada text-[#846232]">{poem.categoryNameKannada}</span>
                  <span aria-hidden="true">·</span>
                  <span>{poem.categoryNameEnglish}</span>
                  <span aria-hidden="true">·</span>
                  <span>{poem.author}</span>
                </div>

                {poem.excerpt && (
                  <p className="mt-2 font-kannada text-xs text-[#594438] leading-relaxed line-clamp-2">
                    “{poem.excerpt}”
                  </p>
                )}

                {poem.reason && (
                  <p className="mt-2 pt-2 border-t border-[#D9C8AE]/50 font-kannada text-xs text-[#4A362C] leading-relaxed">
                    {poem.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Retry Action on Error */}
        {!isUser && message.isError && message.failedPrompt && onRetry && (
          <div className="mt-3 pt-2.5 border-t border-[#C78F87]/50">
            <button
              type="button"
              onClick={() => onRetry(message.failedPrompt!)}
              disabled={isSending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium bg-[#5B221B] text-[#F8F3E9] hover:bg-[#461914] disabled:opacity-50 transition-colors cursor-pointer rounded"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}
      </div>

      {/* Footer Actions Row — Speaker + Copy (+ Regenerate on latest) for valid AI replies */}
      <div
        className={`mt-1.5 px-1 flex flex-wrap items-center gap-2.5 text-[11px] text-[#7D6657] ${
          isUser ? 'justify-end' : 'justify-start'
        }`}
      >
        {isUser && timeLabel && <span className="tabular-nums">{timeLabel}</span>}

        {!isUser && !message.isError && (
          <>
            <button
              type="button"
              onClick={handleSpeakerClick}
              disabled={!isSpeechSupported}
              aria-pressed={isSpeaking}
              aria-label={
                !isSpeechSupported
                  ? 'Voice playback unavailable in this browser'
                  : isSpeaking
                  ? 'Stop reading BhavaSpandana response aloud'
                  : 'Listen to BhavaSpandana response'
              }
              title={
                !isSpeechSupported
                  ? 'Voice playback is not supported in this browser'
                  : isSpeaking
                  ? 'Stop speaking'
                  : 'Listen to response'
              }
              className={`inline-flex items-center gap-1.5 py-1 px-2 min-h-[30px] rounded transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isSpeaking
                  ? 'bg-[#241A16] text-[#F8F3E9] hover:bg-[#38271F]'
                  : 'text-[#6B5447] hover:text-[#241A16] hover:bg-[#EEE4D3]/80'
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="w-3 h-3 fill-current text-[#E5C896]" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#846232]" />
                  <span>Listen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyClick}
              aria-label="Copy BhavaSpandana response"
              className="inline-flex items-center gap-1 py-1 px-1.5 min-h-[30px] text-[#6B5447] hover:text-[#241A16] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5E6E46]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {isLatestAssistant && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={isSending}
                aria-label="Regenerate response"
                className="inline-flex items-center gap-1 py-1 px-1.5 min-h-[30px] text-[#6B5447] hover:text-[#241A16] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}
