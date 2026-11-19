import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
}) {
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold sm:text-2xl">{title}</h2>
          {description && <p className="rsvp-hint mt-1">{description}</p>}
        </div>
        {(breadcrumb || actions) && (
          <div className="flex flex-wrap items-center gap-2">
            {breadcrumb}
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
