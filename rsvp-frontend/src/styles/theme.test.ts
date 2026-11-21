import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseTokens } from '../../scripts/contrast-lib.mjs';
import { THEME_STORAGE_KEY } from '@/lib/constants';

const PROJECT_ROOT = process.cwd();
const read = (projectRelative: string) => readFileSync(resolve(PROJECT_ROOT, projectRelative), 'utf8');

const tokensCss = read('src/styles/tokens.css');
const html = read('index.html');

const light = parseTokens(tokensCss, ':root {');
const dark = parseTokens(tokensCss, '[data-theme="dark"]');

/** A token that paints something: a colour literal or a shadow containing one. */
const isPainted = (value: string) => /#|rgba?\(/.test(value);

/*
 * Requirement #14 — a single toggle restyles every surface. If a colour token
 * only exists in :root, that surface keeps its light value in dark mode.
 */
describe('dark theme token coverage', () => {
  const painted = Object.entries(light).filter(([, value]) => isPainted(value));

  it('finds the painted tokens to check', () => {
    expect(painted.length).toBeGreaterThan(20);
  });

  it.each(painted)('%s is redefined for dark mode', (token) => {
    expect(Object.keys(dark)).toContain(token);
  });

  it('overrides the surfaces that drive the page background and text', () => {
    for (const token of ['--bg', '--bg-alt', '--ink', '--muted', '--line', '--panel-dark']) {
      expect(dark[token]).not.toBe(light[token]);
    }
  });

  it('defines nothing in dark mode that light mode does not have, except deliberate extras', () => {
    const extras = Object.keys(dark).filter((token) => !(token in light));
    expect(extras.sort()).toEqual(['--diff-bg', '--diff-line']);
  });
});

/*
 * §3.2 rule: "no component may hardcode a hex value". Chrome colours must come
 * from a token. The exceptions below are colour *authoring* surfaces, where the
 * value is user data being picked or previewed rather than app styling.
 */
describe('palette discipline', () => {
  const COLOUR_AUTHORING_FILES = [
    'features/admin/CategoriesPage.tsx',
    // Invitation presets are design data: the organizer picks one of these
    // palettes and every value is editable, so they author colour on purpose.
    'features/invitation/presets.ts',
    // The invitation catalog is the same kind of design data.
    'features/invitation/catalog.ts',
    'features/admin/ReportsPage.tsx',
    'features/admin/ThemesPage.tsx',
    'features/organizer/EventDesignPage.tsx',
    // Banner defaults are design data the organizer picks and recolours.
    'features/organizer/BannerEditor.tsx',
    'features/organizer/ThemesPage.tsx',
  ];

  const palette = Array.from(
    new Set(
      [...Object.values(light), ...Object.values(dark)]
        .flatMap((value) => value.match(/#[0-9a-f]{6}/gi) ?? [])
        .map((hex) => hex.toLowerCase()),
    ),
  );

  const srcRoot = resolve(PROJECT_ROOT, 'src');

  /** Every app source file, as a path relative to src/, excluding the tests. */
  const componentFiles = readdirSync(srcRoot, { recursive: true })
    .map(String)
    .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file));

  it('knows the design-system palette', () => {
    expect(palette).toContain('#0e7b54');
    expect(palette.length).toBeGreaterThan(15);
  });

  it('scans the components and pages', () => {
    expect(componentFiles.length).toBeGreaterThan(40);
  });

  it('keeps the palette out of every component outside the colour-authoring surfaces', () => {
    const offenders: string[] = [];

    for (const file of componentFiles) {
      const path = file.split('\\').join('/');
      if (COLOUR_AUTHORING_FILES.includes(path)) continue;

      const contents = readFileSync(join(srcRoot, file), 'utf8').toLowerCase();
      for (const hex of palette) {
        if (contents.includes(hex)) offenders.push(`${path} → ${hex}`);
      }
    }

    expect(offenders).toEqual([]);
  });
});

/*
 * Native controls (the date picker glyph in particular) paint their own
 * colours, so the theme must be declared to the browser as well as to our CSS.
 */
describe('native control theming', () => {
  const blockFor = (selector: string) => {
    const start = tokensCss.indexOf(selector);
    return tokensCss.slice(start, tokensCss.indexOf('}', start));
  };

  it('tells the browser light controls in light mode', () => {
    expect(blockFor(':root {')).toContain('color-scheme: light;');
  });

  it('tells the browser dark controls in dark mode', () => {
    expect(blockFor('[data-theme="dark"]')).toContain('color-scheme: dark;');
  });
});

/*
 * §3.4 — the theme is applied before first paint so there is no flash of the
 * wrong theme on reload.
 */
describe('no-FOUC guard in index.html', () => {
  it('runs an inline script in <head>, before the app bundle', () => {
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
    const inline = head.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/);

    expect(inline).not.toBeNull();
    expect(head).toContain('data-theme');
    expect(html.indexOf(inline![0])).toBeLessThan(html.indexOf('type="module"'));
  });

  it('reads the same storage key the theme store writes', () => {
    expect(html).toContain(`'${THEME_STORAGE_KEY}'`);
  });

  it('falls back to the OS preference and defaults to light', () => {
    expect(html).toContain('prefers-color-scheme: dark');
    expect(html).toMatch(/t === 'dark'[\s\S]*setAttribute\('data-theme', 'dark'\)/);
  });

  it('cannot throw when storage is blocked', () => {
    expect(html).toMatch(/catch\s*\(/);
  });
});
