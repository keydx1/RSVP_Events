import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getInvitation } from '@/api/invitations';
import { QUERY_KEYS } from '@/lib/constants';

/**
 * The token comes from the URL (/guest/:token/...). Every guest screen shares
 * one query key so the sidebar and the page never fetch twice.
 */
export function useInvitation() {
  const { token } = useParams<{ token: string }>();

  const query = useQuery({
    queryKey: QUERY_KEYS.invitation(token ?? ''),
    queryFn: () => getInvitation(token as string),
    enabled: Boolean(token),
    staleTime: 15_000,
  });

  return { token: token ?? '', ...query };
}
