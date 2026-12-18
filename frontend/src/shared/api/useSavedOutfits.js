import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client.js'
import { queryKeys } from './queryKeys.js'

// 저장한 코디(PRD v5 F-15). C3 [이 코디 저장], R6 저장한 코디 탭, 홈 [저장한 코디] 카드의 개수가 함께 쓴다.
// [초안] API 계약(가짜 API가 구현, 설계 문서 4장에는 아직 없음):
//   GET    /me/saved-outfits                      → { items: SavedOutfit[] } 저장한 시각 최신순
//   PUT    /sessions/{sessionId}/fits/{rank}/save → { saved: true, savedAt, firstSave }  firstSave: 이 사용자의 첫 저장
//   DELETE /sessions/{sessionId}/fits/{rank}/save → { saved: false }
// SavedOutfit = { savedOutfitId, sessionId, rank, savedAt, situationCode, targetDate,
//                 weather: { tempMin, tempMax, source: 'FORECAST'|'NORMAL'|'NONE' } | null,
//                 garments: [{ garmentId, name, slot, type, colorHex, color2, attrs, imageUrl, deleted }] }
// 저장할 때의 코디를 그대로 둔다(다시 계산하지 않음). 지운 옷은 deleted: true로 남는다("삭제된 옷 포함").
export function useSavedOutfits() {
  return useQuery({ queryKey: queryKeys.savedOutfits, queryFn: () => api.get('/me/saved-outfits') })
}

export function useSaveOutfit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, rank, saved }) =>
      saved
        ? api.delete(`/sessions/${encodeURIComponent(sessionId)}/fits/${rank}/save`)
        : api.put(`/sessions/${encodeURIComponent(sessionId)}/fits/${rank}/save`),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.savedOutfits }),
  })
}
