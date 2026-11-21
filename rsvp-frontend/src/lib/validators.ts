import { z } from 'zod';

/**
 * Requirement #11 — only @gmail.com.
 * Byte-identical intent to App\Rules\GmailEmail on the backend, so the two can
 * never disagree about what is accepted.
 */
export const GMAIL_RE = /@gmail\.com$/i;

/**
 * Requirement #12 — the strong password policy.
 * This regex is character-for-character the same as App\Rules\StrongPassword::RE.
 */
export const STRONG_PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{10,}$/;

export const PASSWORD_BLOCKLIST = [
  'password',
  'password1',
  'qwerty123',
  '123456789',
  '1234567890',
  'iloveyou',
  'admin12345',
  'welcome123',
  'letmein123',
];

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .regex(BASIC_EMAIL_RE, 'Enter a valid email address.')
  .regex(GMAIL_RE, 'Use a @gmail.com email address only.');

export const passwordSchema = z
  .string()
  .min(10, 'Minimum 10 characters.')
  .regex(
    STRONG_PASSWORD_RE,
    'Must include an uppercase letter, a lowercase letter, a number and a symbol.',
  )
  .refine((value) => !PASSWORD_BLOCKLIST.includes(value.toLowerCase()), {
    message: 'That password is too common. Choose a stronger one.',
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.'),
  remember: z.boolean().optional(),
});

export const signUpSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your full name.'),
    email: emailSchema,
    password: passwordSchema,
    password_confirmation: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    message: 'Passwords do not match.',
    path: ['password_confirmation'],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    password_confirmation: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    message: 'Passwords do not match.',
    path: ['password_confirmation'],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

/** The five live checks behind the strength meter (§8.3). */
export interface PasswordCheck {
  id: 'length' | 'uppercase' | 'lowercase' | 'number' | 'symbol' | 'no-spaces' | 'not-common';
  label: string;
  met: boolean;
}

export function passwordChecks(value: string): PasswordCheck[] {
  return [
    { id: 'length', label: 'At least 10 characters', met: value.length >= 10 },
    { id: 'uppercase', label: 'One uppercase letter', met: /[A-Z]/.test(value) },
    { id: 'lowercase', label: 'One lowercase letter', met: /[a-z]/.test(value) },
    { id: 'number', label: 'One number', met: /\d/.test(value) },
    { id: 'symbol', label: 'One symbol', met: /[^A-Za-z0-9\s]/.test(value) },
    { id: 'no-spaces', label: 'No spaces', met: value.length > 0 && !/\s/.test(value) },
    {
      id: 'not-common',
      label: 'Not a common password',
      met: value.length > 0 && !PASSWORD_BLOCKLIST.includes(value.toLowerCase()),
    },
  ];
}

export function isStrongPassword(value: string): boolean {
  return passwordChecks(value).every((check) => check.met);
}

/**
 * Name words used to compare the account name with the name on the valid ID.
 * Mirrors App\Rules\MatchesFullName: case, word order, punctuation and accents
 * are ignored, but every name word must be present on both sides.
 */
export function nameTokens(value: string): string[] {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .sort();
}

export function namesMatch(fullName: string, idName: string): boolean {
  const left = nameTokens(fullName);
  const right = nameTokens(idName);

  return (
    left.length > 0 &&
    left.length === right.length &&
    left.every((token, index) => token === right[index])
  );
}
