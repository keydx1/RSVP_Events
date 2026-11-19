import { forwardRef, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from './cn';

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  /** Tighter control for table rows and inline toolbars. */
  compact?: boolean;
};

/**
 * Native `<select>` with the platform arrow swapped for a themed chevron.
 * The wrapper owns layout classes so a caller's max-width keeps the chevron
 * pinned inside the field, and the ref still points at the real form control.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, children, compact = false, ...rest },
  ref,
) {
  return (
    <div className={cn('rsvp-select', compact && 'rsvp-select--compact', className)}>
      <select ref={ref} className="rsvp-input rsvp-select__control" {...rest}>
        {children}
      </select>
      <ChevronDown className="rsvp-select__chevron" strokeWidth={2.25} aria-hidden="true" />
    </div>
  );
});
