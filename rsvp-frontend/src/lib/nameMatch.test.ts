import { describe, expect, it } from 'vitest';
import { namesMatch } from './validators';

describe('namesMatch for the valid ID name', () => {
  it('accepts the same name regardless of case, order and punctuation', () => {
    expect(namesMatch('Maria Dela Cruz', 'DELA CRUZ, MARÍA')).toBe(true);
    expect(namesMatch('Juan D. Dela Cruz', 'juan d dela cruz')).toBe(true);
  });

  it('rejects a different name or a missing name word', () => {
    expect(namesMatch('Maria Dela Cruz', 'Maria Cruz')).toBe(false);
    expect(namesMatch('Maria Dela Cruz', 'Someone Else')).toBe(false);
    expect(namesMatch('Maria Dela Cruz', '')).toBe(false);
  });
});
