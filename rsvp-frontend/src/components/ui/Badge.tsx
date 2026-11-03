import type { ReactNode } from 'react';
import { cn } from './cn';

export type BadgeTone = 'success' | 'danger' | 'info' | 'neutral' | 'mark' | 'highlight';

const TONES: Record<BadgeTone, string> = {
  success: 'bg-primary-tint text-primary-strong dark:text-primary-strong',
  danger: 'bg-danger-bg text-danger',
  info: 'bg-info-bg text-info',
  neutral: 'bg-bg text-muted border border-line',
  mark: 'bg-mark text-mark-ink',
  highlight: 'bg-highlight-bg text-highlight',
};

export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
