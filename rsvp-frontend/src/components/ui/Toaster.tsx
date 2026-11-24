import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore, type ToastTone } from '@/stores/toastStore';
import { cn } from './cn';

const TONES: Record<ToastTone, { icon: typeof Info; className: string; role: 'status' | 'alert' }> = {
  success: { icon: CheckCircle2, className: 'border-primary-strong text-ink', role: 'status' },
  error: { icon: AlertTriangle, className: 'border-danger text-ink', role: 'alert' },
  info: { icon: Info, className: 'border-info text-ink', role: 'status' },
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      className="pointer-events-none fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-[70] flex w-[min(92vw,22rem)] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const tone = TONES[toast.tone];
        const Icon = tone.icon;

        return (
          <div
            key={toast.id}
            role={tone.role}
            className={cn(
              'rsvp-card pointer-events-auto flex items-start gap-2.5 border-l-4 p-3 shadow-[var(--shadow-lg)]',
              tone.className,
            )}
          >
            <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
            <p className="flex-1 text-sm">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-muted hover:text-ink"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
