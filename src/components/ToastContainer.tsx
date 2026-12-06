import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useLibrary();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 text-sm border shadow-lg ${
              toast.tone === 'error'
                ? 'bg-[#3A1E1B] text-[#F8F3E9] border-[#A35449]'
                : toast.tone === 'success'
                ? 'bg-[#241A16] text-[#F8F3E9] border-[#B18A51]'
                : 'bg-[#38271F] text-[#F8F3E9] border-[#D9C8AE]/40'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#D9C8AE] hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
