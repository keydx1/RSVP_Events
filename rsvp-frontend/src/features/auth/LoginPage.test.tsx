import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { LoginPage } from './LoginPage';
import { useAuthStore } from '@/stores/authStore';

beforeEach(() => {
  useAuthStore.setState({ user: null, role: null, status: 'guest' });
});

function renderLogin() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );
}

/*
 * Requirement #6 — the login page exposes exactly one form (email + password).
 * There is deliberately NO admin/organizer/guest button, tab, or segmented
 * control: the role comes from the account, resolved server-side. Offering a
 * choice would be a privilege-escalation path.
 */
describe('login page role selector', () => {
  it('renders exactly one form', () => {
    const { container } = renderLogin();
    expect(container.querySelectorAll('form')).toHaveLength(1);
  });

  it('has no button that names a role', () => {
    renderLogin();
    const buttons = screen.getAllByRole('button');

    for (const button of buttons) {
      expect(button).not.toHaveTextContent(/admin|organizer|guest|role/i);
      expect(button).not.toHaveAttribute('aria-label', /admin|organizer|guest|role/i);
      expect(button).not.toHaveAttribute('value', /admin|organizer|guest/i);
    }
  });

  it('has no radio, tab or select that could pick a role', () => {
    renderLogin();

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('combobox')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
  });

  it('contains no hidden role input', () => {
    const { container } = renderLogin();
    const roles = Array.from(container.querySelectorAll('input')).map((input) => input.name);

    expect(roles).toEqual(['email', 'password', 'remember']);
  });

  it('collects only email and password, plus remember me', () => {
    renderLogin();
    const form = screen.getByRole('button', { name: 'Sign in' }).closest('form')!;

    // Anchored names: the labels append a "required" hint for screen readers,
    // and the password field's show/hide button also mentions "password".
    expect(within(form).getByLabelText(/^Email/)).toHaveAttribute('type', 'email');
    expect(within(form).getByLabelText(/^Password/)).toHaveAttribute('type', 'password');
    expect(within(form).getByLabelText(/^Remember me/)).toBeInTheDocument();
  });

  it('never asks the user to pick a role', () => {
    renderLogin();
    // The login screen carries no role-selection copy: the account decides it.
    expect(screen.queryByText(/role is detected automatically/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\b(pick|choose|select)\b[^.]{0,24}\brole\b/i)).not.toBeInTheDocument();
  });

  it('does not show required errors when a link takes focus from the empty form', () => {
    renderLogin();

    // The email field is auto-focused; clicking the organizer link blurs it.
    // That must not surface "Email is required." before anything is submitted.
    const email = screen.getByLabelText(/^Email/);
    email.focus();
    fireEvent.blur(email);

    expect(screen.queryByText('Email is required.')).not.toBeInTheDocument();
    expect(screen.queryByText('Password is required.')).not.toBeInTheDocument();
  });

  it('links to organizer registration from the login card', () => {
    renderLogin();

    const link = screen.getByRole('link', { name: /register as an organizer/i });
    expect(link).toHaveAttribute('href', '/sign-up/organizer');
    expect(screen.getByText(/\u20b1200\/month via GCash/i)).toBeInTheDocument();
  });

  it('offers a single submit button', () => {
    renderLogin();
    const submits = screen
      .getAllByRole('button')
      .filter((button) => button.getAttribute('type') === 'submit');

    expect(submits).toHaveLength(1);
    expect(submits[0]).toHaveTextContent('Sign in');
  });
});
