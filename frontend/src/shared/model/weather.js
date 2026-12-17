// 날씨 판단과 표시. 코디 준비 2-1(session) · 코디 결과 C3(result) · 가짜 추천 엔진이 함께 쓴다.
// 근거: weather.md 1장 "비 판단 값", recommendation.md 2-1, PRD v5 F-08 · N-06
// 값 모양(GET /weather): { source: FORECAST|NORMAL|SEASON, minC, maxC, precipitationProbability?, precipitationMm?(하루 중 최대 시간당 mm), snowfallCm?, season?, layers? }

export const RAIN_PROB = 60 // %
export const RAIN_MM = 1 // mm
export const HEAVY_MM = 15 // mm/h (기상청 "강한 비" 시작값)

// 경우 A 예보 · B 평년 · C 계절(recommendation.md 2-1)
export const weatherCase = (w) => (w?.source === 'FORECAST' ? 'A' : w?.source === 'NORMAL' ? 'B' : 'C')

// 출처 라벨(PRD v5 7-3 · 7-4): 예보 / 평년 / 날씨 미반영
export const sourceLabel = (w) => ({ A: '예보', B: '평년', C: '날씨 미반영' })[weatherCase(w)]
// 이벤트 값(weather_source)
export const sourceValue = (w) => ({ A: 'forecast', B: 'normal', C: 'none' })[weatherCase(w)]

const hasMm = (w) => typeof w?.precipitationMm === 'number'

// 비·눈 날(A만): 확률 60% 이상 그리고 하루 중 최대 시간당 1mm 이상. 강수량이 없으면 확률만으로(recommendation.md 2-1)
export function isRainDay(w) {
  if (weatherCase(w) !== 'A') return false
  const p = w.precipitationProbability ?? 0
  return hasMm(w) ? p >= RAIN_PROB && w.precipitationMm >= RAIN_MM : p >= RAIN_PROB
}
// 큰비: 비·눈 날이면서 하루 중 최대 시간당 15mm 이상. 강수량이 없으면 쓰지 않는다
export const isHeavyRain = (w) => isRainDay(w) && hasMm(w) && w.precipitationMm >= HEAVY_MM
// 우산: 확률 60% 이상 또는 1mm 이상(A만)
export const needsUmbrella = (w) => weatherCase(w) === 'A' && ((w.precipitationProbability ?? 0) >= RAIN_PROB || (w.precipitationMm ?? 0) >= RAIN_MM)
// 적설 > 0이면 "눈"(weather.md 1장)
export const isSnow = (w) => (w?.snowfallCm ?? 0) > 0

// "비 70% · 3mm" / "눈 70% · 2mm". 강수량이 없으면 확률만
export function rainText(w) {
  if (weatherCase(w) !== 'A') return ''
  const mm = hasMm(w) ? ` · 최대 ${Number.isInteger(w.precipitationMm) ? w.precipitationMm : w.precipitationMm.toFixed(1)}mm/h` : ''
  return `${isSnow(w) ? '눈' : '비'} ${w.precipitationProbability ?? 0}%${mm}`
}

// 하루 평균 = (최저 + 최고) ÷ 2 (recommendation.md 2-1)
export const dayAverage = (w) => (w && typeof w.minC === 'number' ? (w.minC + w.maxC) / 2 : null)
