import { useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { submitContactMessage } from '../services/poetryService';
import { useLibrary } from '../context/LibraryContext';
import { AUTHOR_FULL_NAME, TAGLINE_KANNADA } from '../data/seedData';
import { usePageSeo } from '../utils/seo';

export function ContactPage() {
  usePageSeo({
    title: 'Contact BNS · ಸಂಪರ್ಕಿಸಿ',
    description:
      'Write to BNS (Bharath N S) with your reflections on a Kannada poem, literary collaborations, or reader appreciation.',
  });

  const { notify } = useLibrary();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await submitContactMessage({ senderName, senderEmail, subject, message });
      setSent(true);
      setSenderName('');
      setSenderEmail('');
      setSubject('');
      setMessage('');
      notify('Your letter has been delivered to BNS.', 'success');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        rawMsg.toLowerCase().includes('missing or insufficient permissions') ||
        rawMsg.toLowerCase().includes('permission-denied')
          ? 'The reader inbox is temporarily unavailable while Firestore permissions are being updated. Please try again later.'
          : rawMsg || 'Unable to send your message right now.';
      setErrorMsg(friendlyMsg);
      notify(friendlyMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#F8F3E9] text-[#38271F] parchment-grain">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <header className="pb-10 mb-12 border-b border-[#D9C8AE] max-w-2xl">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
            Correspondence
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#241A16] mb-3">
            Contact BNS · ಸಂಪರ್ಕಿಸಿ
          </h1>
          <p className="text-base text-[#5C463B] leading-relaxed">
            Share your reflections on a poem, literary collaborations, or words of appreciation.
            Every note is delivered privately to the author&apos;s inbox inside the Author Desk.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-7">
              <p className="text-xs tracking-[0.14em] uppercase text-[#846232] mb-2">Author</p>
              <h2 className="font-editorial text-2xl font-semibold text-[#241A16] mb-2">
                {AUTHOR_FULL_NAME}
              </h2>
              <p className="font-kannada text-sm text-[#5C463B] leading-relaxed mb-5">
                “{TAGLINE_KANNADA}”
              </p>
              <p className="text-xs text-[#6B5447] leading-relaxed">
                Reader messages are stored securely in Cloud Firestore and can only be read by the
                authenticated author. Your email address is never displayed publicly.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {sent ? (
              <div className="border border-[#B18A51] bg-[#FBF8F2] p-10 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#846232] mx-auto mb-4" />
                <h2 className="font-editorial text-3xl text-[#241A16] mb-2">
                  Thank you for writing
                </h2>
                <p className="font-kannada text-base text-[#5C463B] mb-6">
                  ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಬರಹಗಾರರಿಗೆ ಸುರಕ್ಷಿತವಾಗಿ ತಲುಪಿಸಲಾಗಿದೆ.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="min-h-[44px] px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] cursor-pointer"
                >
                  Send Another Note
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="border border-[#D9C8AE] bg-[#FBF8F2] p-7 sm:p-9 space-y-5"
              >
                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 text-sm bg-[#F8E7E5] border border-[#C2786D] text-[#5B221B]"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-[#4B382E] mb-1.5"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={120}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Your name"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-medium text-[#4B382E] mb-1.5"
                    >
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={200}
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    maxLength={200}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Thoughts on a poem or literary inquiry"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Message (Kannada or English)
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={6}
                    maxLength={3000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="ನಿಮ್ಮ ಭಾವನೆಗಳನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ..."
                    className="w-full px-3.5 py-3 bg-[#F8F3E9] border border-[#D9C8AE] text-sm font-kannada text-[#241A16] leading-relaxed focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#B18A51]" />
                  <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
