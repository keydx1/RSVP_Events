import type { ReactNode } from 'react';
import { cn } from './cn';

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside';
}) {
  return <Tag className={cn('rsvp-card p-5', className)}>{children}</Tag>;
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div>
        <h3 className="font-display text-lg font-bold">{title}</h3>
        {description && <p className="rsvp-hint mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'success' | 'info' | 'danger' | 'mark';
}) {
  const tones = {
    default: 'text-ink',
    success: 'text-primary-strong',
    info: 'text-info',
    danger: 'text-danger',
    mark: 'text-gold',
  } as const;

  return (
    <div className="rsvp-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
        {icon && <span className={tones[tone]}>{icon}</span>}
      </div>
      <p className={cn('mt-2 font-display text-2xl font-bold', tones[tone])}>{value}</p>
      {hint && <p className="rsvp-hint mt-0.5">{hint}</p>}
    </div>
  );
}
