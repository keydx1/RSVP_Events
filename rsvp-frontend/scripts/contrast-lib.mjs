/**
 * Shared contrast-audit logic (§3.2). Pure — no file or console side effects,
 * so both the CLI (`scripts/audit-contrast.mjs`) and the Vitest suite can use it.
 */

/** Pull the custom properties out of the block that follows `selector`. */
export function parseTokens(css, selector) {
  const start = css.indexOf(selector);
  if (start === -1) return {};
  const open = css.indexOf('{', start);
  const end = css.indexOf('}', open);
  const block = css.slice(open, end);
  const out = {};
  for (const match of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    out[match[1]] = match[2].trim();
  }
  return out;
}

const hexToRgb = (value) => {
  const match = /^#([0-9a-f]{6})$/i.exec(String(value).trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const channel = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

/** WCAG 2.1 relative-luminance ratio, or null when a value is not a plain hex. */
export function contrastRatio(fg, bg) {
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  if (!a || !b) return null;
  const [hi, lo] = luminance(a) > luminance(b) ? [a, b] : [b, a];
  return (luminance(hi) + 0.05) / (luminance(lo) + 0.05);
}

/** [foreground token, background token, what it renders as] */
export const PAIRS = [
  ['--ink', '--bg', 'body text'],
  ['--ink', '--bg-alt', 'body text on raised surfaces'],
  ['--muted', '--bg', 'secondary text'],
  ['--muted', '--bg-alt', 'secondary text on raised surfaces'],
  ['--placeholder', '--bg', 'input placeholder'],
  ['--placeholder', '--bg-alt', 'input placeholder on raised surfaces'],
  ['--green', '--bg', 'accent text'],
  ['--green', '--bg-alt', 'accent text / icons on raised surfaces'],
  ['--on-accent', '--green-deep', 'primary button label'],
  ['--on-accent', '--green', 'dark-mode primary button label'],
  ['--ink', '--green-tint', 'text on the accent tint'],
  ['--blue-ink', '--bg', 'link / info text'],
  ['--pink-ink', '--bg', 'pink accent text'],
  ['--danger', '--bg', 'error text'],
  ['--mark-ink', '--mark', 'highlighted text'],
  ['--ann-fg', '--ann-bg1', 'announcement banner text'],
  ['--auth-panel-ink', '--auth-panel-2', 'auth hero headline'],
  ['--auth-panel-soft', '--auth-panel-2', 'auth hero secondary text'],
];

/**
 * Resolve every pair for both themes. A dark theme may inherit a token it does
 * not override, so the light block is the fallback.
 */
export function audit(css) {
  const light = parseTokens(css, ':root {');
  const dark = parseTokens(css, '[data-theme="dark"]');

  const rows = [];
  for (const [theme, tokens] of [
    ['light', light],
    ['dark', dark],
  ]) {
    for (const [fg, bg, label] of PAIRS) {
      const fgValue = tokens[fg] ?? light[fg];
      const bgValue = tokens[bg] ?? light[bg];
      rows.push({
        theme,
        label,
        pair: `${fg} on ${bg}`,
        fg: fgValue,
        bg: bgValue,
        ratio: contrastRatio(fgValue, bgValue),
      });
    }
  }
  return rows;
}

/** AA for normal text. */
export const AA_THRESHOLD = 4.5;
