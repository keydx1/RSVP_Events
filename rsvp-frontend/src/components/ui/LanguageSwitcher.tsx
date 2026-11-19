import { useMemo, useState } from 'react';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/components/ui/cn';
import { useAuthCopy } from '@/features/auth/authCopy';
import { LANGUAGES, QUICK_LANGUAGES, findLanguage } from '@/lib/languages';
import { useLanguageStore } from '@/stores/languageStore';

/**
 * The footer language control, modelled on the reference page: a row of the
 * most common languages, then "See more languages" which opens a searchable
 * list of every supported language. The choice is remembered and the document
 * `lang`/`dir` follow it, so right-to-left scripts render correctly.
 */
export function LanguageSwitcher() {
  const copy = useAuthCopy();
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return LANGUAGES;

    return LANGUAGES.filter(
      (entry) =>
        entry.name.toLowerCase().includes(needle) ||
        entry.native.toLowerCase().includes(needle) ||
        entry.code.toLowerCase().includes(needle),
    );
  }, [query]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
        {QUICK_LANGUAGES.map((code) => {
          const entry = findLanguage(code);
          const active = language === code;

          return (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'rounded-[4px] px-1 py-0.5 transition hover:underline',
                active ? 'font-semibold text-ink' : 'text-muted',
              )}
            >
              {entry.native}
            </button>
          );
        })}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="language-list"
          icon={<Languages size={14} aria-hidden="true" />}
          className="text-xs text-muted"
        >
          {open ? copy.seeFewerLanguages : copy.seeMoreLanguages}
        </Button>
      </div>

      {open && (
        <div
          id="language-list"
          className="w-full max-w-[396px] rounded-[var(--radius-sm)] border border-line bg-surface p-3"
        >
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted">
            <Languages size={14} aria-hidden="true" />
            {copy.translateLabel} · {findLanguage(language).native}
          </p>

          <label htmlFor="language-search" className="sr-only">
            {copy.searchLanguages}
          </label>
          <Input
            id="language-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.searchLanguages}
            autoComplete="off"
            autoFocus
          />

          <ul
            aria-label={copy.languageLabel}
            className="mt-2 max-h-60 overflow-y-auto overscroll-contain"
          >
            {matches.map((entry) => {
              const active = language === entry.code;

              return (
                <li key={entry.code}>
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage(entry.code);
                      setOpen(false);
                      setQuery('');
                    }}
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-baseline justify-between gap-3 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-sm transition hover:bg-bg',
                      active && 'bg-primary-tint font-semibold text-ink',
                    )}
                  >
                    <span>{entry.native}</span>
                    <span className="text-xs text-muted">{entry.name}</span>
                  </button>
                </li>
              );
            })}

            {!matches.length && <li className="px-2 py-2 text-sm text-muted">{copy.noLanguageMatch}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
