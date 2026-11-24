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
      {/*
       * Phone: title, then a full-width action row pinned to the right so every
       * "Back to event" control sits on the right edge instead of falling to
       * the left when the header wraps. Tablet/desktop: the familiar single
       * row with the title on the left and the controls on the right.
       */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold break-words sm:text-2xl">{title}</h2>
          {description && <p className="rsvp-hint mt-1 break-words">{description}</p>}
        </div>
        {(breadcrumb || actions) && (
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:ml-auto sm:w-auto">
            {breadcrumb}
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
