import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { createAnnouncement, deleteAnnouncement, listAnnouncements } from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { ANNOUNCEMENT_AUDIENCES, type AnnouncementAudience } from '@/types/enums';
import type { Announcement } from '@/types/models';

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'Everyone',
  admin: 'Admins',
  organizer: 'Organizers',
  guest: 'Guests',
};

export function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [expiresAt, setExpiresAt] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminAnnouncements(),
    queryFn: () => listAnnouncements({ per_page: 50 }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminDashboard });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createAnnouncement({
        title,
        body,
        audience,
        channels: ['in_app'],
        expires_at: expiresAt || null,
      }),
    onSuccess: () => {
      toast.success('Announcement published.');
      close();
      void invalidate();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setFieldError(apiError.errors.title?.[0] ?? apiError.errors.body?.[0] ?? apiError.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAnnouncement(id),
    onSuccess: () => {
      toast.success('Announcement removed.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function close() {
    setOpen(false);
    setTitle('');
    setBody('');
    setAudience('all');
    setExpiresAt('');
    setFieldError(null);
  }

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Broadcast a message to the whole platform or one audience."
        actions={
          <Button onClick={() => setOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            New announcement
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.items.length ? (
        <Card>
          <EmptyState
            title="No announcements yet"
            description="Broadcast maintenance windows, feature launches or reminders."
            action={<Button onClick={() => setOpen(true)}>New announcement</Button>}
            icon={<Megaphone size={22} aria-hidden="true" />}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.items.map((announcement) => (
            <li key={announcement.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 font-display font-bold">
                      <Megaphone size={16} aria-hidden="true" className="text-primary-strong" />
                      {announcement.title}
                    </h3>
                    <p className="mt-1 text-sm whitespace-pre-line text-muted">{announcement.body}</p>
                    <p className="rsvp-hint mt-2">
                      Published {formatDateTime(announcement.published_at)}
                      {announcement.expires_at ? ` · expires ${formatDateTime(announcement.expires_at)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{AUDIENCE_LABELS[announcement.audience]}</Badge>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(announcement)}
                      aria-label={`Delete ${announcement.title}`}
                      className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        onClose={close}
        title="New announcement"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => createMutation.mutate()} loading={createMutation.isPending}>
              Publish
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {fieldError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {fieldError}
            </div>
          )}

          <Field label="Title" required>
            {(ids) => <Input {...ids} value={title} onChange={(event) => setTitle(event.target.value)} />}
          </Field>

          <Field label="Message" required>
            {(ids) => (
              <Textarea {...ids} rows={5} value={body} onChange={(event) => setBody(event.target.value)} />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Audience">
              {(ids) => (
                <Select
                  {...ids}
                  value={audience}
                  onChange={(event) => setAudience(event.target.value as AnnouncementAudience)}
                >
                  {ANNOUNCEMENT_AUDIENCES.map((value) => (
                    <option key={value} value={value}>
                      {AUDIENCE_LABELS[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Expires (optional)" hint="Leave blank to keep it live indefinitely.">
              {(ids) => (
                <Input
                  {...ids}
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              )}
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove this announcement?"
        message={`"${pendingDelete?.title ?? ''}" will disappear from every audience.`}
        confirmLabel="Remove"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}
