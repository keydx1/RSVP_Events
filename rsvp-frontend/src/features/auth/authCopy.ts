import { useEffect, useState } from 'react';
import { translateText } from '@/lib/translate';
import { useLanguageStore } from '@/stores/languageStore';

/**
 * English source copy for the sign-in screen. Every visible string lives here
 * so the translate control has one place to work from and no label is ever
 * only half-localised.
 */
export const AUTH_COPY_EN = {
  signInTitle: 'Welcome back',
  signInSubtitle: 'Sign in with your Gmail account.',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  rememberMe: 'Remember me',
  forgotPassword: 'Forgot password?',
  signInButton: 'Sign in',
  pleaseWait: 'Please wait',
  gmailHint: 'Please use a @gmail.com address.',
  emailPlaceholder: 'you@gmail.com',
  newHere: 'New here?',
  createAccount: 'Create an account',
  organizerCta: 'Want to host events?',
  organizerCtaLink: 'Register as an organizer',
  organizerPrice: '₱200/month via GCash',
  taglineTitle: 'Connect with your guests, wherever they are.',
  taglineBody:
    'One link for the invitation, the replies and the door list — nothing for your guests to install.',
  translateLabel: 'Translate',
  languageLabel: 'Language',
  searchLanguages: 'Search languages',
  seeMoreLanguages: 'See more languages',
  seeFewerLanguages: 'See fewer languages',
  noLanguageMatch: 'No language matches that search.',
} as const;

export type AuthCopyKey = keyof typeof AUTH_COPY_EN;
export type AuthCopy = Record<AuthCopyKey, string>;

const KEYS = Object.keys(AUTH_COPY_EN) as AuthCopyKey[];
const ENGLISH: AuthCopy = AUTH_COPY_EN;

/**
 * Returns the auth copy in the chosen language. English renders immediately;
 * other languages swap in once the cached or fetched strings arrive, so the
 * first paint is never empty.
 */
export function useAuthCopy(): AuthCopy {
  const language = useLanguageStore((state) => state.language);
  const [copy, setCopy] = useState<AuthCopy>(ENGLISH);

  useEffect(() => {
    if (language === 'en') {
      setCopy(ENGLISH);
      return;
    }

    let cancelled = false;

    void Promise.all(
      KEYS.map(async (key) => [key, await translateText(ENGLISH[key], language)] as const),
    ).then((entries) => {
      if (!cancelled) setCopy(Object.fromEntries(entries) as AuthCopy);
    });

    return () => {
      cancelled = true;
    };
  }, [language]);

  return copy;
}
