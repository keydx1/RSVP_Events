import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BackLink } from '@/components/ui/BackLink';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, CameraOff, CheckCircle2, Keyboard, RotateCcw, TriangleAlert } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { ErrorState, TableSkeleton } from '@/components/ui/States';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { checkIn, fetchCheckInCounter, undoCheckIn, type CheckInResponse } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { CHECK_IN_RESULT_LABELS, type CheckInResult } from '@/types/enums';

type ScanTone = 'success' | 'duplicate' | 'invalid';

export function CheckInPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [manualCode, setManualCode] = useState('');
  const [lastResult, setLastResult] = useState<{ tone: ScanTone; message: string } | null>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const counterQuery = useQuery({
    queryKey: QUERY_KEYS.organizerCheckIn(eventId),
    queryFn: () => fetchCheckInCounter(eventId),
    enabled: Boolean(eventId),
    refetchInterval: 15_000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });

  const scanMutation = useMutation({
    mutationFn: (code: string) => checkIn(eventId, code, navigator.userAgent.slice(0, 180)),
    onSuccess: (response: CheckInResponse) => {
      const result: CheckInResult = response.check_in.result;
      const tone: ScanTone = result === 'success' ? 'success' : result === 'duplicate' ? 'duplicate' : 'invalid';
      setLastResult({
        tone,
        message:
          result === 'success'
            ? `${response.guest ?? 'Guest'} checked in.`
            : CHECK_IN_RESULT_LABELS[result],
      });
      void invalidate();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setLastResult({ tone: 'invalid', message: apiError.errors.capacity?.[0] ?? apiError.message });
    },
  });

  const undoMutation = useMutation({
    mutationFn: (checkInId: number) => undoCheckIn(eventId, checkInId),
    onSuccess: () => {
      toast.success('Check-in undone.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function submitCode(raw: string, source: 'camera' | 'manual' = 'manual') {
    const trimmed = raw.trim();
    if (!trimmed) return;

    /*
     * The camera decodes the same frame many times a second, so re-reads of the
     * code we just submitted are ignored. A typed code is deliberate — the
     * organizer may legitimately check the same ticket again — so it always runs.
     */
    if (source === 'camera') {
      const now = Date.now();
      if (lastScanRef.current.code === trimmed && now - lastScanRef.current.at < 4000) return;
    }
    lastScanRef.current = { code: trimmed, at: Date.now() };

    setManualCode('');
    scanMutation.mutate(trimmed);

    // Keep the caret in the field so the next ticket can be typed straight away.
    if (source === 'manual') manualInputRef.current?.focus();
  }

  async function startScanner() {
    setScannerError(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode('rsvp-qr-region');
      scannerRef.current = scanner as unknown as { stop: () => Promise<void>; clear: () => void };
      setScanning(true);

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText: string) => submitCode(decodedText, 'camera'),
        () => {
          /* per-frame decode misses are expected; ignore */
        },
      );
    } catch (error) {
      setScanning(false);
      setScannerError(
        error instanceof Error
          ? `${error.message} — you can still type the ticket code below.`
          : 'Camera unavailable — type the ticket code below.',
      );
    }
  }

  async function stopScanner() {
    const scanner = scannerRef.current;
    if (scanner) {
      try {
        await scanner.stop();
        scanner.clear();
      } catch {
        /* already stopped */
      }
    }
    scannerRef.current = null;
    setScanning(false);
  }

  // Always release the camera when leaving the page.
  useEffect(() => {
    return () => {
      void stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const attendance = counterQuery.data?.attendance;

  return (
    <>
      <PageHeader
        title="Attendance check-in"
        description="Scan a ticket QR code, or type the code if the camera is unavailable."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Checked in" value={attendance?.checked_in ?? 0} tone="success" />
        <StatCard label="Expected" value={attendance?.expected ?? 0} tone="info" />
        <StatCard label="Duplicate scans" value={attendance?.duplicates ?? 0} tone="mark" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Scanner"
            description="Point the camera at the guest's e-ticket QR code."
            actions={
              scanning ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void stopScanner()}
                  icon={<CameraOff size={15} aria-hidden="true" />}
                >
                  Stop camera
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => void startScanner()}
                  icon={<Camera size={15} aria-hidden="true" />}
                >
                  Start camera
                </Button>
              )
            }
          />

          <div
            ref={regionRef}
            id="rsvp-qr-region"
            className="grid min-h-[240px] place-items-center rounded-[var(--radius-sm)] border border-line bg-bg text-sm text-muted"
          >
            {!scanning && 'Camera preview appears here.'}
          </div>

          {scannerError && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {scannerError}
            </p>
          )}

          <div className="mt-4">
            <Field label="Ticket code" hint="Case-insensitive.">
              {(ids) => (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                  <Input
                    {...ids}
                    ref={manualInputRef}
                    className="min-w-0 flex-1"
                    value={manualCode}
                    placeholder="ABCD-1234EFGH"
                    autoComplete="off"
                    onChange={(event) => setManualCode(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        submitCode(manualCode);
                      }
                    }}
                  />
                  <Button
                    onClick={() => submitCode(manualCode)}
                    loading={scanMutation.isPending}
                    disabled={!manualCode.trim()}
                    className="w-full shrink-0 whitespace-nowrap sm:w-auto"
                    icon={<Keyboard size={15} aria-hidden="true" />}
                  >
                    Check in
                  </Button>
                </div>
              )}
            </Field>
          </div>

          {lastResult && (
            <div
              role={lastResult.tone === 'success' ? 'status' : 'alert'}
              className={`mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] p-3 text-sm ${
                lastResult.tone === 'success'
                  ? 'bg-primary-tint text-primary-strong'
                  : lastResult.tone === 'duplicate'
                    ? 'bg-info-bg text-info'
                    : 'bg-danger-bg text-danger'
              }`}
            >
              {lastResult.tone === 'success' ? (
                <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              ) : (
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              )}
              <span>{lastResult.message}</span>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent scans" description="The latest 20 scans for this event." />
          {counterQuery.isLoading ? (
            <TableSkeleton columns={3} rows={4} />
          ) : counterQuery.isError ? (
            <ErrorState onRetry={() => void counterQuery.refetch()} />
          ) : !counterQuery.data?.recent.length ? (
            <p className="rsvp-hint">No scans yet.</p>
          ) : (
            <Table>
              <THead>
                <TH>Guest</TH>
                <TH>Result</TH>
                <TH>When</TH>
                <TH className="text-right">Undo</TH>
              </THead>
              <TBody>
                {counterQuery.data.recent.map((entry) => (
                  <TR key={entry.id}>
                    <TD className="text-sm">{entry.guest_name ?? '—'}</TD>
                    <TD>
                      <Badge
                        tone={
                          entry.result === 'success' ? 'success' : entry.result === 'duplicate' ? 'info' : 'danger'
                        }
                      >
                        {CHECK_IN_RESULT_LABELS[entry.result]}
                      </Badge>
                    </TD>
                    <TD className="text-xs text-muted">{formatDateTime(entry.scanned_at)}</TD>
                    <TD>
                      <div className="flex justify-end">
                        {entry.result === 'success' && (
                          <button
                            type="button"
                            onClick={() => undoMutation.mutate(entry.id)}
                            aria-label="Undo this check-in"
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                          >
                            <RotateCcw size={15} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
