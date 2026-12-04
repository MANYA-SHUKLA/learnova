'use client';

import { AlertCircle } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

type AuthPageFeedbackContextValue = {
  errorMessage: string | null;
  showError: (message: string) => void;
  clear: () => void;
};

const AuthPageFeedbackContext = createContext<AuthPageFeedbackContextValue | null>(null);

const ERROR_DISMISS_MS = 8000;

export function AuthPageFeedbackProvider({ children }: { children: ReactNode }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clear = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const showError = useCallback((message: string) => {
    setErrorMessage(message);
  }, []);

  useEffect(() => {
    if (!errorMessage) return;
    const timer = window.setTimeout(clear, ERROR_DISMISS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [errorMessage, clear]);

  const value = useMemo(
    () => ({ errorMessage, showError, clear }),
    [errorMessage, showError, clear],
  );

  return (
    <AuthPageFeedbackContext.Provider value={value}>
      {children}
      <AuthPageFeedbackToastHost message={errorMessage} onDismiss={clear} />
    </AuthPageFeedbackContext.Provider>
  );
}

/** Renders the toast only on the client after mount — avoids hydration mismatches. */
function AuthPageFeedbackToastHost({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !message) return null;

  return createPortal(
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'border-danger/40 fixed z-[200] flex w-[min(calc(100vw-1.5rem),22rem)] items-start gap-2.5 rounded-xl border',
        'bg-background shadow-soft-lg ring-danger/15 px-3.5 py-3 ring-1',
        'right-3 top-3 sm:right-6 sm:top-5',
      )}
    >
      <AlertCircle className="text-danger mt-0.5 size-5 shrink-0" aria-hidden />
      <p className="text-danger min-w-0 flex-1 text-sm font-semibold leading-snug">{message}</p>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground shrink-0 text-xs font-medium underline-offset-2 hover:underline"
        onClick={onDismiss}
      >
        Dismiss
      </button>
    </div>,
    document.body,
  );
}

export function useAuthPageFeedback(): Pick<AuthPageFeedbackContextValue, 'showError' | 'clear'> {
  const ctx = useContext(AuthPageFeedbackContext);
  if (!ctx) {
    throw new Error('useAuthPageFeedback must be used within AuthPageFeedbackProvider');
  }
  return { showError: ctx.showError, clear: ctx.clear };
}
