import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BackLink } from '@/components/ui/BackLink';
import { useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { ErrorState } from '@/components/ui/States';
import { importGuests, type ImportPreview, type ImportResult } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toast } from '@/stores/toastStore';
import { formatBytes } from '@/lib/formatters';

type Step = 'upload' | 'map' | 'preview' | 'confirm';

const STEPS: Array<{ id: Step; label: string }> = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Map columns' },
  { id: 'preview', label: 'Preview' },
  { id: 'confirm', label: 'Confirm' },
];

export function GuestImportPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectFile(selected: File | null) {
    setFile(selected);
    setPreview(null);
    setResult(null);
    setError(null);
    if (selected) setStep('map');
  }

  async function runPreview() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const data = await importGuests(eventId, file, { dryRun: true });
      setPreview(data as ImportPreview);
      setStep('preview');
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setStep('confirm');
    try {
      const data = (await importGuests(eventId, file)) as ImportResult;
      setResult(data);
      toast.success(`${data.imported} guest(s) imported.`);
      void queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Import guests from CSV"
        description="Four steps: upload, map, preview, confirm."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}/guests`}>Back to guests</BackLink>}
      />

      {/* Step indicator */}
      <ol className="mb-5 flex flex-wrap gap-2">
        {STEPS.map((entry, index) => {
          const active = entry.id === step;
          const done = STEPS.findIndex((s) => s.id === step) > index;

          return (
            <li key={entry.id} className="flex items-center gap-2">
              <span
                className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                  active
                    ? 'border-primary-strong bg-primary-tint text-primary-strong'
                    : done
                      ? 'border-primary-strong text-primary-strong'
                      : 'border-line text-muted'
                }`}
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-bg text-[11px]">
                  {index + 1}
                </span>
                {entry.label}
              </span>
              {index < STEPS.length - 1 && (
                <span aria-hidden="true" className="h-px w-4 bg-line" />
              )}
            </li>
          );
        })}
      </ol>

      <Card>
        <CardHeader
          title="Choose a CSV file"
          description="A header row is used to map columns. Recognised headers: name, email, phone, group, plus ones."
        />

        <div className="rounded-[var(--radius-lg)] border-2 border-dashed border-line p-6 text-center">
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
            aria-label="CSV file"
          />
          <FileSpreadsheet size={28} aria-hidden="true" className="mx-auto text-muted" />
          <p className="mt-2 text-sm">
            {file ? (
              <>
                <strong>{file.name}</strong> · {formatBytes(file.size)}
              </>
            ) : (
              'No file selected yet.'
            )}
          </p>
          <Button
            className="mt-3"
            variant="secondary"
            onClick={() => inputRef.current?.click()}
            icon={<Upload size={15} aria-hidden="true" />}
          >
            {file ? 'Choose a different file' : 'Select CSV'}
          </Button>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorState title="Import failed" message={error} />
          </div>
        )}

        {step === 'map' && file && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => void runPreview()} loading={busy}>
              Preview rows
            </Button>
            <Badge tone="info">Step 2 of 4</Badge>
          </div>
        )}

        {preview && (
          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold">
                Preview · {preview.total_rows} row{preview.total_rows === 1 ? '' : 's'} detected
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {preview.headers.map((header) => (
                  <Badge key={header} tone="neutral">
                    {header}
                  </Badge>
                ))}
              </div>
            </div>

            <Table>
              <THead>
                <TH>Name</TH>
                <TH>Email</TH>
                <TH>Phone</TH>
                <TH>Group</TH>
                <TH>Plus ones</TH>
              </THead>
              <TBody>
                {preview.preview.map((row, index) => (
                  <TR key={index}>
                    <TD>{String(row.name ?? '—')}</TD>
                    <TD className="text-xs">{String(row.email ?? '—')}</TD>
                    <TD className="text-xs">{String(row.phone ?? '—')}</TD>
                    <TD className="text-xs">{String(row.group_name ?? '—')}</TD>
                    <TD>{String(row.plus_ones_allowed ?? 0)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>

            <p className="rsvp-hint mt-2">
              Showing the first {preview.preview.length} of {preview.total_rows} rows.
            </p>

            {!result && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => void runImport()} loading={busy}>
                  Import {preview.total_rows} guest(s)
                </Button>
                <Button variant="secondary" onClick={() => selectFile(null)}>
                  Start over
                </Button>
              </div>
            )}
          </div>
        )}

        {result && (
          <div className="mt-6 rounded-[var(--radius-sm)] bg-primary-tint p-4">
            <p className="font-semibold">
              {result.imported} imported · {result.skipped} skipped (duplicate email)
            </p>
            <p className="rsvp-hint mt-1">
              Batch <code>{result.batch_id}</code> is now on the guest list.
            </p>
            <Link
              to={`/organizer/events/${eventId}/guests`}
              className="rsvp-link mt-3 inline-block text-sm font-semibold"
            >
              Go to the guest list →
            </Link>
          </div>
        )}
      </Card>
    </>
  );
}
