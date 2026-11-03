import { useCallback, useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';

export function usePagination(initialPerPage = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPageState] = useState(initialPerPage);

  const reset = useCallback(() => setPage(1), []);

  const setPerPage = useCallback((value: number) => {
    setPerPageState(value);
    setPage(1);
  }, []);

  return { page, setPage, perPage, setPerPage, reset };
}
