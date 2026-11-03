import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Modal } from './Modal';

/**
 * Regression guard for the "text field loses focus after one character" bug.
 *
 * Pages pass an inline `onClose`, so the dialog's focus effect must not depend
 * on that callback's identity — otherwise every keystroke re-runs it, and the
 * field the user is typing into stops being the focused element.
 */
function Harness() {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(true);

  return (
    <>
      <button type="button">Open</button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New category"
        footer={<button type="button">Save</button>}
      >
        <label htmlFor="name">Name</label>
        <input id="name" value={value} onChange={(event) => setValue(event.target.value)} />
      </Modal>
    </>
  );
}

describe('Modal focus handling', () => {
  it('puts initial focus on the first field', () => {
    render(<Harness />);
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('keeps focus in the field across the re-renders each keystroke causes', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Name') as HTMLInputElement;

    // Each iteration is one keystroke: the state changes, the page re-renders,
    // and the parent hands the dialog a brand-new `onClose` function.
    for (const value of ['O', 'Ou', 'Our']) {
      fireEvent.change(input, { target: { value } });
      expect(input).toHaveValue(value);
      expect(input).toHaveFocus();
    }
  });
});
