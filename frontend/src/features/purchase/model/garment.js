import { CANDIDATE_COLORS, GARMENT_TYPES, cellByName, templateOf, typeOf } from '../../../shared/model/garments.js'

// 옷 종류 · 색 · 계절 · 격식의 화면 이름과 렌더러 조각.
// 종류 → 템플릿 대응은 서버(가짜 API의 mockGarments.js)와 같아야 한다. 확인 화면에서 고친 값을 저장 전에 미리 그리려고 둔다.

// 종류 · 자리 목록과 착장 만들기는 옷장 등록과 같은 공용 표(shared/model/garments.js)를 쓴다.
export { SLOTS, slotLabel, typeOf, outfitOf } from '../../../shared/model/garments.js'
export const TYPES = GARMENT_TYPES

export const COLORS = CANDIDATE_COLORS.map(({ name, hex }) => ({ name, hex }))

export const SEASONS = [
  { code: 'SPRING', label: '봄' },
  { code: 'SUMMER', label: '여름' },
  { code: 'FALL', label: '가을' },
  { code: 'WINTER', label: '겨울' },
]

export const FORMALITY = ['', '편한', '캐주얼', '깔끔한', '단정한', '격식'] // 1~5

// 구매 판단: 살게요 · 보류 · 안 살게요 · 샀어요(PRD v5 7-6, recommendation.md 9-4). BOUGHT(샀어요)는 버튼 하나로 따로 둔다.
export const DECISIONS = [
  { code: 'BUY', label: '살게요' },
  { code: 'HOLD', label: '보류' },
  { code: 'SKIP', label: '안 살게요' },
]
export const decisionLabel = (code) => (code === 'BOUGHT' ? '샀어요' : DECISIONS.find((d) => d.code === code)?.label ?? '판단 전')

// 사진에서 읽은 색이 16개 밖의 60칸 색(예: 연회색)이어도 그 색으로 그린다
export const colorOf = (name) => COLORS.find((c) => c.name === name) ?? cellByName(name)
export const garmentName = (g) => `${typeOf(g.type)?.label ?? '옷'} · ${g.colorName ?? '색 모름'}`

// 태그 값으로 렌더러 조각을 만든다(서버의 template 값과 같은 모양)
export function pieceOf(tags) {
  const c = colorOf(tags.colorName) ?? (tags.colorHex ? { hex: tags.colorHex } : null)
  if (!typeOf(tags.type) || !c) return null
  return templateOf(tags.type, c.hex, tags.attrs)
}

export const wonLabel = (n) => (n == null ? '' : `${n.toLocaleString('ko-KR')}원`)
