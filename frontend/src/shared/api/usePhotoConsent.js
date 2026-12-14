import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client.js'
import { queryKeys } from './queryKeys.js'

// 사진 이용 동의(PRD v5 N-01: 계정당 한 번, 철회 가능). 지금 값은 useMe().data.photoConsent.
// PUT /me/photo-consent { agreed } → /me 응답. 아바타 1-2 · 1-6(동의)과 내 아바타 H2(철회)가 함께 쓴다.
export function useSetPhotoConsent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (agreed) => api.put('/me/photo-consent', { agreed }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  })
}
