import { useQuery } from '@tanstack/react-query'
import { isClosetReady, closetMissing } from '../model/closet.js'
import { api } from './client.js'
import { queryKeys } from './queryKeys.js'

// 내 옷(OWNED) 목록과 옷장 최소 조건. 홈 · 1-10 · C3 · R0이 함께 쓴다(기능끼리 import하지 않도록 shared에 둔다).
// 옷장 화면(wardrobe)과 같은 쿼리 키라 옷을 넣으면 같이 새로 고쳐진다.
export function useOwnedCloset() {
  const q = useQuery({
    queryKey: queryKeys.garments('OWNED'),
    queryFn: () => api.get('/me/garments?kind=OWNED'),
  })
  const slots = (q.data?.items ?? []).map((g) => g.slot)
  return { ...q, items: q.data?.items ?? [], ready: isClosetReady(slots), missing: closetMissing(slots) }
}
