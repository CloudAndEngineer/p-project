// [제안] 임시 목표 판단(PRD v5 11-4 · docs/design/kpi-benchmark 2-1)

// 표본 기준 30: 이보다 적으면 숫자를 흐리게 보인다(참고만)
export const SMALL_SAMPLE = 30
export const isSmall = (den) => den > 0 && den < SMALL_SAMPLE

// 7일 창으로 세는 지표: 기간 끝 7일 안에 들어온 사람은 아직 7일이 안 돼 덜 센다(MVP 단순 규칙, docs/design/kpi-benchmark 2-1)
export const SEVEN_DAY_KPIS = new Set(['first_week', 'saved_reopened', 'reuse_7d'])

// 비율의 95% 범위(윌슨 구간). 기록이 적거나 0% · 100%에 가까워도 0~1을 벗어나지 않는다
export function rateRange(num, den) {
  if (!(den > 0) || num == null) return null
  const z2 = 1.96 ** 2
  const p = num / den
  const mid = p + z2 / (2 * den)
  const half = 1.96 * Math.sqrt((p * (1 - p)) / den + z2 / (4 * den * den))
  const div = 1 + z2 / den
  return { low: Math.max(0, (mid - half) / div), high: Math.min(1, (mid + half) / div) }
}

export const EARLY = '아직 판단하기 일러요'

// 비율은 95% 범위 전체가 목표를 채우면 달성, 전체가 못 미치면 미달, 걸쳐 있으면 판단하지 않는다.
// 비율이 아닌 값(옷 수)은 범위를 구할 수 없어 표본 기준으로만 거른다.
export function goalStatus(k) {
  if (k.value == null) return '기록 없음'
  const goal = /^([\d.]+)(?:%|벌) (이상|이하)$/.exec(k.target ?? '')
  if (!goal) return '목표 미정'
  const atLeast = goal[2] === '이상'
  const target = k.unit === 'count' ? Number(goal[1]) : Number(goal[1]) / 100
  if (k.unit === 'count' && k.den < SMALL_SAMPLE) return EARLY
  const { low, high } = k.unit === 'count' ? { low: k.value, high: k.value } : rateRange(k.num, k.den)
  if (atLeast ? low >= target : high <= target) return '목표 달성'
  // 7일 지표는 실제보다 낮게 나오므로 낮다는 이유로 미달이라고 하지 않는다
  if ((atLeast ? high < target : low > target) && !SEVEN_DAY_KPIS.has(k.key)) return '목표 미달'
  return EARLY
}
