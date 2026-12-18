// 코디 추천 점수에 쓰지 않고 결과 화면(C3)에 스타일 팁 박스로만 알리는 칩(recommendation.md 5-3).
// 팔뚝은 옷의 소매 길이 · 폭을 몰라 점수를 줄 수 없다. 백엔드 Engine.TIP_ONLY와 같은 목록이다.
const STYLE_TIPS = {
  'ARM:SLIMMER': { title: '팔뚝 스타일 팁', text: '팔꿈치를 덮는 넉넉한 소매를 골라 보세요' },
}
// 없앤 칩. 예전에 저장한 선택은 무시한다(백엔드 Engine.retiredChip과 같은 목록)
const RETIRED = new Set(['WAIST:WAISTLINE'])

const keyOf = (chip) => `${chip.part}:${chip.direction}`

export const isTipOnly = (key) => key in STYLE_TIPS
export const isRetiredChip = (key) => RETIRED.has(key)
export const styleTipsOf = (chips) => (chips ?? []).filter((c) => isTipOnly(keyOf(c))).map((c) => ({ key: keyOf(c), ...STYLE_TIPS[keyOf(c)] }))
// 추천 점수에 쓰는 칩이 있는지([왜 이 코디예요?]의 "원하는 핏" 줄)
export const hasScoredChip = (chips) => (chips ?? []).some((c) => !isTipOnly(keyOf(c)) && !isRetiredChip(keyOf(c)))
