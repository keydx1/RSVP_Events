import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field } from './Field';
import { Input } from './Input';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  /** When set, the user must type this exact string to enable the action. */
  typedConfirmation?: string;
  /** Centre the dialog on every screen size. */
  centered?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  typedConfirmation,
  centered = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  const blockSubmit = Boolean(typedConfirmation) && typed !== typedConfirmation;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      centered={centered}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            loading={loading}
            disabled={blockSubmit}
            icon={<AlertTriangle size={16} aria-hidden="true" />}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">{message}</p>

      {typedConfirmation && (
        <div className="mt-4">
          <Field
            label={`Type "${typedConfirmation}" to continue`}
            hint="Exactly as shown, including capital letters."
            error={typed.length > 0 && blockSubmit ? 'Text does not match.' : null}
          >
            {(ids) => (
              <Input
                {...ids}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={typedConfirmation}
              />
            )}
          </Field>
        </div>
      )}
    </Modal>
  );
}
