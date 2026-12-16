import { useQuery } from '@tanstack/react-query'
import sampleModel from '../../assets/avatar/sample-model.jpg'
import { api } from '../api/client.js'
import { queryKeys } from '../api/queryKeys.js'

// 아바타 자리에 보일 사람 사진(PRD v5 5-1, avatar.md 1-11).
// 실사 내 모델(FASHN이 만든 사진)이 있으면 그것, 없으면 팀이 같은 설명문 틀로 만든 예시 모델 사진 한 장.
// 2D 부품 그림은 쓰지 않는다(2026-12-16). 만들기에 실패했거나 하루 횟수를 다 써도 예시 모델이 보인다.
export const SAMPLE_MODEL = sampleModel

export function usePersonImage({ enabled = true } = {}) {
  const status = useQuery({ queryKey: queryKeys.fitting, queryFn: () => api.get('/fitting/status'), enabled, retry: false })
  const own = status.data?.model?.imageUrl ?? null
  return { src: own ?? SAMPLE_MODEL, sample: !own, loading: enabled && status.isPending }
}
