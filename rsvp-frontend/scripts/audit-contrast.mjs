/**
 * §3.2 contrast audit CLI — prints the WCAG ratio for every token pair the
 * design system renders as text on a background, in both themes, and exits
 * non-zero when a pair drops below AA.
 *
 * Run with `npm run audit:contrast`. The same logic is asserted by
 * `src/styles/contrast.test.ts` so it is enforced by the test suite too.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { AA_THRESHOLD, audit } from './contrast-lib.mjs';

const CSS = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

const rows = audit(CSS);
const measured = rows.filter((row) => row.ratio !== null);
const failed = measured.filter((row) => row.ratio < AA_THRESHOLD);
const unmeasured = rows.filter((row) => row.ratio === null);

for (const row of rows) {
  const verdict = row.ratio === null ? 'n/a ' : row.ratio >= AA_THRESHOLD ? 'PASS' : 'FAIL';
  const value = row.ratio === null ? '' : row.ratio.toFixed(2).padStart(6);
  console.log(`${verdict} ${value}  ${row.theme.padEnd(5)} ${row.pair.padEnd(28)} ${row.label}`);
}

for (const row of unmeasured) {
  console.warn(`warning: could not resolve a hex value for ${row.theme} ${row.pair}`);
}

console.log(`\n${measured.length - failed.length}/${measured.length} pairs meet AA (${AA_THRESHOLD}:1).`);

if (failed.length > 0) {
  console.error(`\n${failed.length} pair(s) below ${AA_THRESHOLD}:1:`);
  for (const row of failed) {
    console.error(`  ${row.theme} ${row.pair} = ${row.ratio.toFixed(2)}:1`);
  }
  process.exit(1);
}
