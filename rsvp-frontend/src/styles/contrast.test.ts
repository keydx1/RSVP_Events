import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AA_THRESHOLD, PAIRS, audit, contrastRatio } from '../../scripts/contrast-lib.mjs';

/*
 * Requirement #13 — the §3.2 contrast audit, enforced rather than documented.
 * The same logic backs `npm run audit:contrast`; if a token is retuned and a
 * pair drops below AA, this test fails with the measured ratio.
 */
// Tokens are read from disk rather than imported: Vitest replaces `?raw` CSS
// imports with an empty module.
const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
const rows = audit(css);
const measured = rows.filter((row) => row.ratio !== null);

describe('§3.2 contrast audit', () => {
  it('audits every pair in both themes', () => {
    expect(rows).toHaveLength(PAIRS.length * 2);
    expect(measured).toHaveLength(rows.length);
  });

  it('resolves every audited token to a plain hex colour', () => {
    const unresolved = rows.filter((row) => row.ratio === null).map((row) => `${row.theme} ${row.pair}`);
    expect(unresolved).toEqual([]);
  });

  it.each(rows)('$theme $pair meets AA ($label)', (row) => {
    expect(row.ratio).not.toBeNull();
    expect(row.ratio!).toBeGreaterThanOrEqual(AA_THRESHOLD);
  });

  it('keeps the documented pair count stable', () => {
    // Guards against someone deleting a pair to make the audit pass.
    expect(PAIRS.length).toBeGreaterThanOrEqual(14);
  });
});

describe('contrast maths', () => {
  it('matches the WCAG reference ratios', () => {
    // Black on white is the maximum 21:1, and a colour against itself is 1:1.
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#0e7b54', '#0e7b54')).toBeCloseTo(1, 5);
  });

  it('is symmetric and returns null for non-hex values', () => {
    const ratio = contrastRatio('#191e1a', '#f6f5ef');
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeCloseTo(contrastRatio('#f6f5ef', '#191e1a')!, 10);
    expect(contrastRatio('rgba(0,0,0,0.5)', '#ffffff')).toBeNull();
  });
});
