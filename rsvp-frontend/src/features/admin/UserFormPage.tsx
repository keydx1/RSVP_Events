import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { AdminUserForm } from './UserForm';
import { api } from '@/api/client';
import type { ApiEnvelope } from '@/types/api';
import type { User } from '@/types/models';

export function AdminUserFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const detailQuery = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: async () => {
      const { data } = await api.get<ApiEnvelope<User>>(`/api/admin/users/${id}`);
      return data.data;
    },
    enabled: isEdit,
  });

  if (isEdit && detailQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isEdit && detailQuery.isError) {
    return <ErrorState title="User not found" onRetry={() => void detailQuery.refetch()} />;
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit user' : 'Add user'}
        description={
          isEdit
            ? 'Leave the password blank to keep the current one.'
            : 'The account is created active and can sign in immediately.'
        }
        actions={
          <LinkButton
            to="/admin/users"
            variant="secondary"
            size="sm"
            icon={<ArrowLeft size={15} aria-hidden="true" />}
            className="shadow-[var(--shadow-sm)] hover:bg-primary-tint hover:border-primary-strong/40 hover:text-primary-strong"
            ariaLabel="Back to users"
          />
        }
      />

      <Card className="max-w-2xl">
        <AdminUserForm
          user={isEdit ? detailQuery.data : null}
          onSaved={() => navigate('/admin/users')}
          onCancel={() => navigate('/admin/users')}
        />
      </Card>
    </>
  );
}
