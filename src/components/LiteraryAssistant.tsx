
import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLibrary } from '../context/LibraryContext';

type Message = {
  role: 'user' | 'model';
  text: string;
};

const WELCOME_MESSAGE =
  'ನಮಸ್ಕಾರ! 🙏 ನಾನು BNS ಸಾಹಿತ್ಯ ಸಹಾಯಕ. ನಿಮ್ಮ ಮನದ ಭಾವನೆಗಳಿಗೆ ತಕ್ಕ ಕವನಗಳನ್ನು ಹುಡುಕಲು, ಕವನಗಳ ಅರ್ಥವನ್ನು ತಿಳಿಯಲು ಅಥವಾ ಸಾಹಿತ್ಯದ ಕುರಿತು ಮಾತನಾಡಲು ನಾನು ಇಲ್ಲಿದ್ದೇನೆ.';

export function LiteraryAssistant() {
  const { publishedPoems, categories, loadingData } = useLibrary();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: WELCOME_MESSAGE },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  async function sendMessage() {
    const message = input.trim();

    if (!message || isLoading) return;

    if (message.length > 2000) {
      setError('Please keep your message under 2,000 characters.');
      return;
    }

    if (loadingData) {
      setError('Please wait while the poetry library loads.');
      return;
    }

    const previousMessages = messages.filter(
      (item, index) => !(index === 0 && item.text === WELCOME_MESSAGE)
    );

    const userMessage: Message = {
      role: 'user',
      text: message,
    };

    setMessages((current) => [...current, userMessage]);
    setInput('');
    setError('');
    setIsLoading(true);

    try {
      const poemContext = publishedPoems.slice(0, 15).map((poem) => {
        const category = categories.find(
          (item) => item.id === poem.categoryId
        );

        return {
          title: poem.title,
          englishTitle: poem.englishTitle || '',
          content: poem.content,
          englishTranslation: poem.englishTranslation || '',
          category: category
            ? `${category.nameKannada} (${category.nameEnglish})`
            : 'Other',
        };
      });

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          history: previousMessages.slice(-10),
          poems: poemContext,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to get a response. Please try again.'
        );
      }

      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an empty response.');
      }

      setMessages((current) => [
        ...current,
        { role: 'model', text: data.reply },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label={isOpen ? 'Close literary assistant' : 'Open literary assistant'}
        aria-expanded={isOpen}
        className="fixed bottom-6 right-6 z-[90] flex h-16 w-16 items-center justify-center rounded-full border border-[#D9C8AE] bg-[#38271F] text-[#F8F3E9] shadow-2xl transition-transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-[#B18A51]/40"
      >
        <span className="font-editorial text-xl">
          {isOpen ? '×' : 'BNS'}
        </span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 25, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 25, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            aria-label="BNS Literary Assistant"
            className="fixed bottom-24 right-4 z-[90] flex h-[min(620px,75vh)] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#D9C8AE] bg-[#F8F3E9] shadow-2xl sm:right-6"
          >
            <header className="flex items-center gap-3 border-b border-[#D9C8AE] bg-[#38271F] px-4 py-4 text-[#F8F3E9]">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B18A51] font-editorial text-sm text-[#D9BC88]">
                BNS
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="font-editorial text-base font-semibold">
                  ಸಾಹಿತ್ಯ ಸಹಾಯಕ
                </h2>
                <p className="text-xs text-[#D9C8AE]">
                  BNS Literary Assistant
                </p>
              </div>

              <span className="h-2 w-2 rounded-full bg-green-400" />
            </header>

            <div
              className="flex-1 space-y-4 overflow-y-auto p-4"
              aria-live="polite"
              aria-label="Chat messages"
            >
              {messages.map((item, index) => (
                <div
                  key={index}
                  className={`flex ${
                    item.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      item.role === 'user'
                        ? 'rounded-br-sm bg-[#38271F] text-[#F8F3E9]'
                        : 'rounded-bl-sm border border-[#E5D8C5] bg-white/70 text-[#38271F]'
                    }`}
                  >
                    {item.text}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm border border-[#E5D8C5] bg-white/70 px-4 py-3 text-sm text-[#846232]">
                    ಸಾಹಿತ್ಯದ ಪುಟಗಳನ್ನು ತಿರುಗಿಸುತ್ತಿದ್ದೇನೆ...
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {error && (
              <p
                role="alert"
                className="px-4 pb-2 text-xs text-red-700"
              >
                {error}
              </p>
            )}

            <footer className="border-t border-[#D9C8AE] bg-[#EEE4D3] p-3">
              <div className="flex items-end gap-2 rounded-xl border border-[#D9C8AE] bg-white p-2 focus-within:border-[#B18A51]">
                <textarea
                  value={input}
                  onChange={(event) => {
                    setInput(event.target.value);
                    setError('');
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="ನಿಮ್ಮ ಮನದ ಮಾತುಗಳನ್ನು ಬರೆಯಿರಿ..."
                  rows={2}
                  maxLength={2000}
                  disabled={isLoading}
                  className="max-h-24 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[#38271F] outline-none placeholder:text-[#9B8977] disabled:opacity-60"
                />

                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={!input.trim() || isLoading}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#38271F] text-lg text-[#F8F3E9] transition-colors hover:bg-[#594132] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
              </div>

              <p className="mt-2 text-center text-[10px] text-[#846F5B]">
                Crafted with words, emotions and AI · BNS
              </p>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
