import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { getPersonnelImageUrl } from '@/features/personnel/api/personnelApi'

/**
 * A short-lived signed URL for an object in `personnel-images`. Kept just
 * under the 60 s TTL so a re-render never hands out an expired link.
 */
export function usePersonnelImageUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: [...queryKeys.personnel.all, 'image', path ?? ''],
    queryFn: () => getPersonnelImageUrl(path!),
    enabled: Boolean(path),
    staleTime: 50_000,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}
