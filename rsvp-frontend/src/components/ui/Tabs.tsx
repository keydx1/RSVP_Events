import { cn } from './cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: ReadonlyArray<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn(
      'flex gap-1 overflow-x-auto border-b border-line pb-px [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden',
      className,
    )}>
      {items.map((item) => {
        const active = item.id === value;

        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'shrink-0 rounded-t-[var(--radius-sm)] px-3 py-2 text-sm font-semibold whitespace-nowrap transition',
              active
                ? 'bg-surface text-ink shadow-[inset_0_-2px_0_0_var(--green)]'
                : 'text-muted hover:bg-surface hover:text-ink',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="ml-1.5 rounded-full bg-bg px-1.5 text-xs text-muted">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
