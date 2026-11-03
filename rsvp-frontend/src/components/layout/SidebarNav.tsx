import { NavLink } from 'react-router-dom';
import { Lock, type LucideIcon } from 'lucide-react';
import type { PermissionName } from '@/types/enums';
import { cn } from '@/components/ui/cn';
import { Badge } from '@/components/ui/Badge';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Match the path exactly instead of as a prefix. */
  end?: boolean;
  disabled?: boolean;
  /** Tooltip shown on a disabled item, e.g. "RSVP closed". */
  disabledReason?: string;
  badge?: string | number;
  /** Hidden unless the session holds this permission. */
  permission?: PermissionName;
}

function BadgeBubble({ value }: { value: string | number }) {
  return (
    <span className="ml-auto rounded-full bg-mark px-1.5 py-px text-[11px] font-bold text-mark-ink">
      {value}
    </span>
  );
}

export function SidebarNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Features" className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = item.icon;

        if (item.disabled) {
          /*
           * A disabled feature is never removed from the sidebar — it stays
           * visible with a lock so the count is always the same (§4.3).
           */
          return (
            <button
              key={item.to}
              type="button"
              disabled
              title={item.disabledReason}
              aria-disabled="true"
              className="rsvp-nav-item"
            >
              <Icon size={17} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{item.label}</span>
              <Lock size={13} aria-hidden="true" className="ml-auto shrink-0" />
              {item.disabledReason && <span className="sr-only"> — {item.disabledReason}</span>}
            </button>
          );
        }

        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className="rsvp-nav-item"
          >
            {({ isActive }) => (
              <>
                {/* Active state = background + left bar + weight, not colour alone. */}
                <Icon size={17} aria-hidden="true" className={cn('shrink-0', isActive && 'text-primary-strong')} />
                <span className="truncate">{item.label}</span>
                {item.badge !== undefined ? (
                  <BadgeBubble value={item.badge} />
                ) : (
                  isActive && (
                    <Badge tone="success" className="ml-auto">
                      Now
                    </Badge>
                  )
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
