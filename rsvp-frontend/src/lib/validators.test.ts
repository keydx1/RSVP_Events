import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The sibling Laravel project holds the authoritative rules. */
const backend = (path: string) =>
  readFileSync(resolve(process.cwd(), '../rsvp-backend/', path), 'utf8');
import {
  emailSchema,
  isStrongPassword,
  passwordChecks,
  passwordSchema,
  signUpSchema,
  GMAIL_RE,
  PASSWORD_BLOCKLIST,
  STRONG_PASSWORD_RE,
} from './validators';

/*
 * Requirement #11/#12 — the frontend rules must agree with the backend's
 * App\Rules\GmailEmail and App\Rules\StrongPassword, so these cases mirror the
 * PHPUnit ones in tests/Feature/AuthTest.php.
 */
describe('gmail-only email rule', () => {
  it('accepts a @gmail.com address', () => {
    expect(emailSchema.safeParse('carlalcantara22sh@gmail.com').success).toBe(true);
  });

  it('is case-insensitive about the domain', () => {
    expect(emailSchema.safeParse('carl@GMAIL.com').success).toBe(true);
  });

  it.each(['carl@yahoo.com', 'carl@gmail.co', 'carl@notgmail.com', 'carl@gmail.com.evil.com'])(
    'rejects %s',
    (email) => {
      const result = emailSchema.safeParse(email);
      expect(result.success).toBe(false);
      expect(GMAIL_RE.test(email)).toBe(false);
    },
  );

  it('still rejects something that is not an email at all', () => {
    expect(emailSchema.safeParse('nope').success).toBe(false);
    expect(emailSchema.safeParse('').success).toBe(false);
  });

  it('trims surrounding whitespace before validating', () => {
    expect(emailSchema.parse('  carl@gmail.com  ')).toBe('carl@gmail.com');
  });
});

describe('strong password rule', () => {
  it('accepts the seeded demo passwords', () => {
    // The seeded admin/organizer accounts must satisfy the live policy.
    expect(isStrongPassword('Carl@12345')).toBe(true);
    expect(isStrongPassword('Ayban@12345')).toBe(true);
  });

  it('rejects "weakpass" with the composition message', () => {
    const result = passwordSchema.safeParse('weakpass');
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map((issue) => issue.message);
    expect(messages).toContain('Minimum 10 characters.');
    expect(messages).toContain(
      'Must include an uppercase letter, a lowercase letter, a number and a symbol.',
    );
  });

  it.each([
    ['short', 'Ab@1', 'Minimum 10 characters.'],
    ['no uppercase', 'abcdef@1234', 'uppercase'],
    ['no lowercase', 'ABCDEF@1234', 'lowercase'],
    ['no number', 'Abcdef@xyz', 'number'],
    ['no symbol', 'Abcdef12345', 'symbol'],
  ])('rejects a password with %s', (_label, value, expected) => {
    const result = passwordSchema.safeParse(value);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.message).join(' ')).toContain(expected);
  });

  it('rejects passwords containing spaces', () => {
    expect(STRONG_PASSWORD_RE.test('Abcdef@1 2345')).toBe(false);
  });

  it('flags every blocklisted value in the live checklist', () => {
    for (const blocked of PASSWORD_BLOCKLIST) {
      const check = passwordChecks(blocked).find((c) => c.id === 'not-common');
      expect(check?.met, blocked).toBe(false);
      expect(isStrongPassword(blocked)).toBe(false);
    }
  });

  it('ignores the blocklist when deciding composition', () => {
    // The two layers are independent: the regex only looks at composition.
    expect(STRONG_PASSWORD_RE.test('password1')).toBe(false);
    expect(STRONG_PASSWORD_RE.test('Carl@12345')).toBe(true);
  });
});

describe('sign-up schema', () => {
  const valid = {
    name: 'Carl Alcantara',
    email: 'test@gmail.com',
    password: 'Strong@12345',
    password_confirmation: 'Strong@12345',
  };

  it('accepts a valid payload', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it('reports mismatched passwords on the confirmation field', () => {
    const result = signUpSchema.safeParse({ ...valid, password_confirmation: 'Other@12345' });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.path).toEqual(['password_confirmation']);
    expect(result.error!.issues[0]!.message).toBe('Passwords do not match.');
  });

  it('requires a full name', () => {
    expect(signUpSchema.safeParse({ ...valid, name: 'C' }).success).toBe(false);
  });

  it('applies the gmail rule to sign-up too', () => {
    expect(signUpSchema.safeParse({ ...valid, email: 'test@yahoo.com' }).success).toBe(false);
  });
});

/*
 * §8.3 — the regex and the blocklist are shared with the backend and must stay
 * byte-identical, otherwise a password the form accepts can be rejected by the
 * API (or worse, the reverse). This reads App\Rules\StrongPassword directly.
 */
describe('backend parity', () => {
  const php = backend('app/Rules/StrongPassword.php');

  it('uses the same regex as App\\Rules\\StrongPassword', () => {
    const match = /public const RE = '([^']+)'/.exec(php);
    expect(match, 'RE constant not found in StrongPassword.php').not.toBeNull();
    // PHP stores the pattern with its / delimiters; JS RegExp#source omits them.
    const phpPattern = match![1].replace(/^\//, '').replace(/\/$/, '');
    expect(STRONG_PASSWORD_RE.source).toBe(phpPattern);
  });

  it('uses the same blocklist as App\\Rules\\StrongPassword', () => {
    const block = /public const BLOCKLIST = \[([\s\S]*?)\];/.exec(php);
    expect(block, 'BLOCKLIST constant not found in StrongPassword.php').not.toBeNull();

    const phpList = (block![1].match(/'([^']+)'/g) ?? []).map((entry) => entry.slice(1, -1));
    expect(phpList).toEqual(PASSWORD_BLOCKLIST);
  });

  it('enforces the same @gmail.com domain as App\\Rules\\GmailEmail', () => {
    expect(backend('app/Rules/GmailEmail.php')).toContain('@gmail.com');
    expect(GMAIL_RE.test('user@gmail.com')).toBe(true);
  });
});

describe('passwordChecks', () => {
  it('exposes one entry per live check', () => {
    expect(passwordChecks('').map((check) => check.id)).toEqual([
      'length',
      'uppercase',
      'lowercase',
      'number',
      'symbol',
      'no-spaces',
      'not-common',
    ]);
  });

  it('marks only the satisfied checks', () => {
    const met = Object.fromEntries(passwordChecks('Strong@12345').map((c) => [c.id, c.met]));
    expect(met).toEqual({
      length: true,
      uppercase: true,
      lowercase: true,
      number: true,
      symbol: true,
      'no-spaces': true,
      'not-common': true,
    });
  });

  it('agrees with isStrongPassword', () => {
    for (const value of ['Carl@12345', 'weakpass', 'Password1!', '', 'Ab@1']) {
      expect(isStrongPassword(value)).toBe(passwordChecks(value).every((check) => check.met));
    }
  });
});
