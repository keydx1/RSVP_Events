/*
 * Runtime translation for the auth screens.
 *
 * The app ships English copy. When someone picks another language we translate
 * each string once through Google's public translate endpoint and cache the
 * result in localStorage, so switching back is instant and works offline.
 *
 * Doing it here — instead of letting a widget rewrite the DOM — keeps React in
 * charge of the text: there are no injected <font> wrappers, no layout shifts
 * from a third-party banner, and no risk of React removing nodes that another
 * script moved. If the request fails (offline, blocked, rate limited) the
 * English string is returned, so the screen always stays complete.
 */

const CACHE_KEY = 'rsvp.translations.v1';
const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';

type Cache = Record<string, Record<string, string>>;

function readCache(): Cache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Cache) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Cache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* quota or blocked storage — translations still work for this session */
  }
}

/** One request per string; repeats while a request is in flight share it. */
const inFlight = new Map<string, Promise<string>>();

export async function translateText(text: string, target: string): Promise<string> {
  const source = text.trim();
  if (!source || target === 'en') return text;

  const cached = readCache()[target]?.[text];
  if (cached) return cached;

  const cacheKey = `${target}\u0000${text}`;
  const existing = inFlight.get(cacheKey);
  if (existing) return existing;

  const request = (async () => {
    try {
      const query = new URLSearchParams({
        client: 'gtx',
        sl: 'en',
        tl: target,
        dt: 't',
        q: text,
      });

      const response = await fetch(`${ENDPOINT}?${query.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return text;

      const payload: unknown = await response.json();
      const segments = Array.isArray(payload) && Array.isArray(payload[0]) ? payload[0] : [];
      const translated = segments
        .map((segment) => (Array.isArray(segment) ? String(segment[0] ?? '') : ''))
        .join('')
        .trim();

      if (!translated) return text;

      const cache = readCache();
      cache[target] = { ...(cache[target] ?? {}), [text]: translated };
      writeCache(cache);

      return translated;
    } catch {
      return text;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, request);
  return request;
}
