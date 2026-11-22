import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';
import type { PaginationMeta } from '@/types/api';

export function Pagination({
  meta,
  onPageChange,
}: {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  const page = meta.page ?? 1;
  const lastPage = meta.last_page ?? 1;
  const total = meta.total ?? 0;

  if (lastPage <= 1) {
    return (
      <p className="text-xs text-muted">
        {total} {total === 1 ? 'record' : 'records'}
      </p>
    );
  }

  return (
    <nav className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3" aria-label="Pagination">
      <p className="text-xs text-muted">
        Page {page} of {lastPage} · {total} records
      </p>
      <div className="flex w-full items-center gap-2 max-sm:[&>*]:flex-1 sm:w-auto">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          icon={<ChevronLeft size={15} aria-hidden="true" />}
          aria-label="Previous page"
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= lastPage}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight size={15} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
