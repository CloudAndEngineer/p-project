// 옷 종류 · 색 · 계절 · 격식의 화면 이름과 렌더러 조각.
// 종류 → 템플릿 대응은 서버(가짜 API의 mockGarments.js)와 같아야 한다. 확인 화면에서 고친 값을 저장 전에 미리 그리려고 둔다.

export const SLOTS = [
  { code: 'TOP', label: '상의' },
  { code: 'BOTTOM', label: '하의' },
  { code: 'OUTER', label: '아우터' },
  { code: 'SHOES', label: '신발' },
]

export const TYPES = [
  { code: 'TEE', slot: 'TOP', label: '티셔츠', kind: 'tee' },
  { code: 'KNIT', slot: 'TOP', label: '니트', kind: 'knit' },
  { code: 'SHIRT', slot: 'TOP', label: '셔츠', kind: 'shirt' },
  { code: 'DENIM', slot: 'BOTTOM', label: '데님 팬츠', kind: 'straight', denim: true },
  { code: 'SLACKS', slot: 'BOTTOM', label: '슬랙스', kind: 'straight' },
  { code: 'SLIM', slot: 'BOTTOM', label: '슬림 팬츠', kind: 'slim' },
  { code: 'SHORTS', slot: 'BOTTOM', label: '반바지', kind: 'shorts' },
  { code: 'SKIRT', slot: 'BOTTOM', label: '스커트', kind: 'skirt' },
  { code: 'COAT', slot: 'OUTER', label: '코트', kind: 'coat' },
  { code: 'PADDING', slot: 'OUTER', label: '패딩', kind: 'padding' },
  { code: 'JACKET', slot: 'OUTER', label: '재킷', kind: 'jacket' },
  { code: 'SNEAKERS', slot: 'SHOES', label: '스니커즈', kind: 'sneaker' },
  { code: 'LOAFERS', slot: 'SHOES', label: '로퍼', kind: 'loafer' },
  { code: 'BOOTS', slot: 'SHOES', label: '부츠', kind: 'boots' },
]

export const COLORS = [
  ['화이트', '#F4F2EC'], ['크림', '#EDE2CC'], ['베이지', '#C9B99A'], ['그레이', '#9A9A98'],
  ['차콜', '#45464A'], ['블랙', '#222120'], ['네이비', '#272D3F'], ['브라운', '#6A3F22'],
  ['카키', '#6F6A45'], ['데님 블루', '#4E6C93'], ['스카이 블루', '#A9C4E2'], ['버건디', '#6E2430'],
  ['레드', '#B5352F'], ['핑크', '#E8B4BC'], ['옐로', '#E9C85A'], ['그린', '#4F7A55'],
].map(([name, hex]) => ({ name, hex }))

export const SEASONS = [
  { code: 'SPRING', label: '봄' },
  { code: 'SUMMER', label: '여름' },
  { code: 'FALL', label: '가을' },
  { code: 'WINTER', label: '겨울' },
]

export const FORMALITY = ['', '편한', '캐주얼', '깔끔한', '단정한', '격식'] // 1~5

// FR-43 구매 판단. BOUGHT(샀어요)는 버튼 하나로 따로 둔다.
export const DECISIONS = [
  { code: 'BUY', label: '살래요' },
  { code: 'HOLD', label: '보류' },
  { code: 'SKIP', label: '안 살래요' },
]
export const decisionLabel = (code) => (code === 'BOUGHT' ? '샀어요' : DECISIONS.find((d) => d.code === code)?.label ?? '판단 전')

export const typeOf = (code) => TYPES.find((t) => t.code === code)
export const colorOf = (name) => COLORS.find((c) => c.name === name)
export const slotLabel = (code) => SLOTS.find((s) => s.code === code)?.label ?? ''
export const garmentName = (g) => `${typeOf(g.type)?.label ?? '옷'} · ${g.colorName ?? '색 모름'}`

// 태그 값으로 렌더러 조각을 만든다(서버의 template 값과 같은 모양)
export function pieceOf(tags) {
  const t = typeOf(tags.type)
  const c = colorOf(tags.colorName)
  if (!t || !c) return null
  return { kind: t.kind, color: c.hex, ...(t.denim ? { denim: true } : {}) }
}

const SLOT_KEY = { TOP: 'top', BOTTOM: 'bottom', OUTER: 'outer', SHOES: 'shoes' }

// 옷 목록 → 아바타 착장. 비어 있는 자리는 base(기본 착장)로 채운다.
export function outfitOf(items, base) {
  const outfit = { ...base, outer: null }
  for (const g of items) if (g?.template) outfit[SLOT_KEY[g.slot]] = g.template
  return outfit
}

export const wonLabel = (n) => (n == null ? '' : `${n.toLocaleString('ko-KR')}원`)
