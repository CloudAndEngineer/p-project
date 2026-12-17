// 옷 종류 · 색 · 속성의 공용 목록. 옷장 등록(wardrobe) · 구매 고민(purchase) · 가짜 API가 함께 쓴다.
// 종류 → 템플릿(렌더러 조각) 대응은 실제로는 서버가 정한다. 화면이 저장 전에 미리 그리려고 같은 표를 둔다.
// Design Ref: 시안 "FitMe 옷장 등록 설계 규칙" 2번(넣는 옷) · 5번(뽑는 값) · 8번(템플릿과 부품) · 9번(색 규칙)

export const SLOTS = [
  { code: 'TOP', label: '상의' },
  { code: 'BOTTOM', label: '하의' },
  { code: 'OUTER', label: '아우터' },
  { code: 'ONEPIECE', label: '원피스' },
  { code: 'SHOES', label: '신발' },
]
export const slotLabel = (code) => SLOTS.find((s) => s.code === code)?.label ?? ''

// 종류 25종(2026-12-17). backend Catalog.java와 같은 표다. 바꿀 때는 두 곳을 함께 고친다.
// kind = 렌더러 조각. formality 1(편한)~5(격식), seasons = 기본 계절(사용자가 고칠 수 있다)
// group = 화면 2단계 그룹(GROUPS). warmth = 보온 등급 0~5(엔진이 쓴다). sourceClo = 논문 원본 clo(보관용, 엔진은 안 쓴다)
export const GROUPS = {
  TEE: '티셔츠', SHIRT: '셔츠', KNIT_HOODIE: '니트·후드', PANTS: '바지', SKIRT: '스커트', DRESS: '원피스', OUTER: '아우터', SHOES: '신발',
}

const ALL = ['SPRING', 'SUMMER', 'FALL', 'WINTER']

export const GARMENT_TYPES = [
  // TOP
  { code: 'TEE', slot: 'TOP', group: 'TEE', label: '반팔 티셔츠', kind: 'tee', formality: 2, warmth: 0, sourceClo: 0.22, seasons: ['SPRING', 'SUMMER', 'FALL'] },
  { code: 'LONGTEE', slot: 'TOP', group: 'TEE', label: '긴팔 티셔츠·맨투맨', kind: 'longtee', formality: 2, warmth: 1, sourceClo: 0.22, seasons: ['SPRING', 'FALL', 'WINTER'] },
  { code: 'SHORT_SHIRT', slot: 'TOP', group: 'SHIRT', label: '반팔 셔츠', kind: 'shirt', formality: 3, warmth: 0, sourceClo: 0.21, seasons: ['SPRING', 'SUMMER', 'FALL'] }, // 격식 3은 임시값
  { code: 'SHIRT', slot: 'TOP', group: 'SHIRT', label: '긴팔 셔츠', kind: 'shirt', formality: 4, warmth: 1, sourceClo: 0.21, seasons: ['SPRING', 'SUMMER', 'FALL'] },
  { code: 'KNIT', slot: 'TOP', group: 'KNIT_HOODIE', label: '니트', kind: 'knit', formality: 3, warmth: 2, sourceClo: 0.22, seasons: ['FALL', 'WINTER'] }, // clo 0.22는 추정
  { code: 'HOODIE', slot: 'TOP', group: 'KNIT_HOODIE', label: '후드', kind: 'hoodie', formality: 1, warmth: 2, sourceClo: null, seasons: ['SPRING', 'FALL', 'WINTER'] },
  // BOTTOM
  { code: 'DENIM', slot: 'BOTTOM', group: 'PANTS', label: '청바지', kind: 'straight', denim: true, formality: 2, warmth: 2, sourceClo: 0.21, seasons: ['SPRING', 'FALL', 'WINTER'] },
  { code: 'SLACKS', slot: 'BOTTOM', group: 'PANTS', label: '슬랙스', kind: 'straight', formality: 4, warmth: 2, sourceClo: 0.21, seasons: ['SPRING', 'FALL', 'WINTER'] },
  { code: 'COTTON', slot: 'BOTTOM', group: 'PANTS', label: '면바지', kind: 'straight', formality: 3, warmth: 2, sourceClo: 0.21, seasons: ['SPRING', 'FALL', 'WINTER'] }, // 격식 3은 임시값
  { code: 'TRAINING', slot: 'BOTTOM', group: 'PANTS', label: '트레이닝 팬츠', kind: 'straight', formality: 1, warmth: 2, sourceClo: 0.21, seasons: ['SPRING', 'FALL', 'WINTER'] }, // clo는 추정
  { code: 'SHORTS', slot: 'BOTTOM', group: 'PANTS', label: '반바지', kind: 'shorts', formality: 1, warmth: 0, sourceClo: null, seasons: ['SUMMER'] },
  { code: 'LONG_SKIRT', slot: 'BOTTOM', group: 'SKIRT', label: '긴 스커트', kind: 'skirt', formality: 3, warmth: 2, sourceClo: 0.18, seasons: ['SPRING', 'FALL', 'WINTER'] },
  { code: 'SHORT_SKIRT', slot: 'BOTTOM', group: 'SKIRT', label: '짧은 스커트', kind: 'skirt', formality: 3, warmth: 1, sourceClo: 0.18, seasons: ['SPRING', 'SUMMER', 'FALL'] },
  // OUTER
  { code: 'JACKET', slot: 'OUTER', group: 'OUTER', label: '자켓', kind: 'jacket', formality: 3, warmth: 2, sourceClo: 0.40, seasons: ['SPRING', 'FALL'] },
  { code: 'CARDIGAN', slot: 'OUTER', group: 'OUTER', label: '카디건', kind: 'jacket', formality: 3, warmth: 1, sourceClo: 0.23, seasons: ['SPRING', 'FALL'] },
  { code: 'COAT', slot: 'OUTER', group: 'OUTER', label: '코트', kind: 'coat', formality: 4, warmth: 3, sourceClo: 0.40, seasons: ['FALL', 'WINTER'] },
  { code: 'PADDING', slot: 'OUTER', group: 'OUTER', label: '패딩', kind: 'padding', formality: 2, warmth: 4, sourceClo: 0.49, seasons: ['WINTER'] },
  { code: 'LONG_PADDING', slot: 'OUTER', group: 'OUTER', label: '롱패딩', kind: 'padding', long: true, formality: 1, warmth: 5, sourceClo: 0.49, seasons: ['WINTER'] }, // clo는 추정
  // ONEPIECE
  { code: 'SUMMER_DRESS', slot: 'ONEPIECE', group: 'DRESS', label: '여름 원피스', kind: 'dress', formality: 3, warmth: 0, sourceClo: 0.34, seasons: ['SUMMER'] },
  { code: 'WINTER_DRESS', slot: 'ONEPIECE', group: 'DRESS', label: '겨울 원피스', kind: 'dress', formality: 3, warmth: 2, sourceClo: 0.34, seasons: ['FALL', 'WINTER'] },
  // SHOES (보온 0)
  { code: 'SNEAKERS', slot: 'SHOES', group: 'SHOES', label: '스니커즈', kind: 'sneaker', formality: 2, warmth: 0, sourceClo: null, seasons: ALL },
  { code: 'RUNNING', slot: 'SHOES', group: 'SHOES', label: '러닝화', kind: 'sneaker', formality: 1, warmth: 0, sourceClo: null, seasons: ALL },
  { code: 'LOAFERS', slot: 'SHOES', group: 'SHOES', label: '로퍼·구두', kind: 'loafer', formality: 4, warmth: 0, sourceClo: null, seasons: ['SPRING', 'FALL', 'WINTER'] },
  { code: 'BOOTS', slot: 'SHOES', group: 'SHOES', label: '부츠', kind: 'boots', formality: 3, warmth: 0, sourceClo: null, seasons: ['FALL', 'WINTER'] },
  { code: 'RAIN_BOOTS', slot: 'SHOES', group: 'SHOES', label: '레인부츠', kind: 'boots', formality: 1, warmth: 0, sourceClo: null, seasons: ['SPRING', 'SUMMER', 'FALL'] },
]
export const typeOf = (code) => GARMENT_TYPES.find((t) => t.code === code)
export const typesOfSlot = (slot) => GARMENT_TYPES.filter((t) => t.slot === slot)
export const typeLabel = (code) => typeOf(code)?.label ?? '옷'

// ── 색: 기본색 12 × 밝기 5(-2~+2) = 60칸 + hex (설계 규칙 9번) ──────────────
// neutral = 다른 색과 잘 어울리는 무채색 계열(추천 규칙의 "포인트 색 하나" 판단에 쓴다)
const BASES = [
  ['NEUTRAL', '무채', ['검정', '#222120', 1], ['진회색', '#45464A', 1], ['회색', '#9A9A98', 1], ['연회색', '#C9C8C4', 1], ['흰색', '#F4F2EC', 1]],
  ['BEIGE', '베이지', ['진베이지', '#8C7556', 1], ['샌드', '#A99273', 1], ['베이지', '#C9B99A', 1], ['연베이지', '#DCCFB6', 1], ['아이보리', '#EDE6D6', 1]],
  ['BROWN', '갈색', ['짙은 갈색', '#3E2616', 0], ['초콜릿', '#5A3A22', 0], ['갈색', '#7A4E2D', 0], ['카멜', '#A87648', 0], ['연갈색', '#C9A27A', 0]],
  ['RED', '빨강', ['와인', '#5E1A24', 0], ['버건디', '#8A2630', 0], ['빨강', '#B5352F', 0], ['연빨강', '#D9655E', 0], ['코랄', '#EBA9A2', 0]],
  ['PINK', '분홍', ['자주', '#7A2F4F', 0], ['진분홍', '#B14F74', 0], ['분홍', '#E08AA6', 0], ['연분홍', '#EDB4C4', 0], ['베이비핑크', '#F6DCE3', 0]],
  ['ORANGE', '주황', ['벽돌', '#8A3F12', 0], ['진주황', '#C25E1E', 0], ['주황', '#E58A3A', 0], ['살구', '#F0B07A', 0], ['연살구', '#F7D6B8', 0]],
  ['YELLOW', '노랑', ['머스터드', '#8A6D14', 0], ['겨자', '#C2A02A', 0], ['노랑', '#E9C85A', 0], ['연노랑', '#F1DC8E', 0], ['크림옐로', '#F8EEC4', 0]],
  ['GREEN', '초록', ['짙은 초록', '#1F3D2A', 0], ['진초록', '#2F5A3B', 0], ['초록', '#4F7A55', 0], ['연초록', '#8DB08F', 0], ['연두', '#C7DCC2', 0]],
  ['KHAKI', '카키', ['짙은 카키', '#33331F', 0], ['국방색', '#4B4A2E', 0], ['카키', '#6F6A45', 0], ['연카키', '#9A9470', 0], ['세이지', '#C6C2A2', 0]],
  ['BLUE', '파랑', ['남색', '#1E2B4A', 1], ['진파랑', '#2C4A86', 0], ['파랑', '#3F6FC0', 0], ['연파랑', '#7FA3D8', 0], ['하늘색', '#A9C4E2', 0]],
  ['DENIM', '데님', ['진청', '#1F2D45', 0], ['중청', '#33496B', 0], ['청바지색', '#4E6C93', 0], ['연청', '#7E98B8', 0], ['아주 연청', '#B3C4D8', 0]],
  ['PURPLE', '보라', ['진보라', '#3A2350', 0], ['짙은 보라', '#5A3B7A', 0], ['보라', '#8466A8', 0], ['연보라', '#B5A0CF', 0], ['라벤더', '#DCD0EA', 0]],
]
export const PALETTE = BASES.flatMap(([base, baseLabel, ...cells]) =>
  cells.map(([name, hex, neutral], i) => ({ base, baseLabel, step: i - 2, name, hex, neutral: Boolean(neutral) })),
)
export const cellOf = (base, step) => PALETTE.find((c) => c.base === base && c.step === step)
export const cellByName = (name) => PALETTE.find((c) => c.name === name)

// "완전히 달라요"에서 보여 주는 견본 24개: 무채색 6 · 따뜻한 색 11 · 차가운 색 7
const PICK = {
  무채색: ['흰색', '연회색', '회색', '진회색', '검정', '아이보리'],
  '따뜻한 색': ['베이지', '카멜', '갈색', '짙은 갈색', '와인', '빨강', '분홍', '연분홍', '주황', '노랑', '카키'],
  '차가운 색': ['초록', '연두', '남색', '파랑', '하늘색', '청바지색', '보라'],
}
export const PICK_GROUPS = Object.entries(PICK).map(([label, names]) => ({ label, items: names.map(cellByName) }))

// 구매 후보 확인 화면의 색 16개. 서버는 60칸 색 이름만 받으므로 같은 이름 · hex를 쓴다
export const CANDIDATE_COLORS = [
  '흰색', '아이보리', '베이지', '회색', '진회색', '검정', '남색', '갈색',
  '카키', '청바지색', '하늘색', '버건디', '빨강', '분홍', '노랑', '초록',
].map(cellByName)

const toLab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const f = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
  const R = f(r), G = f(g), B = f(b)
  const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  const X = t((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047)
  const Y = t(R * 0.2126 + G * 0.7152 + B * 0.0722)
  const Z = t((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883)
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]
}
// 사진에서 뽑은 색 → 가장 가까운 칸(Lab 거리. 설계 규칙은 CIEDE2000이고, 지금은 간단한 ΔE76으로 고른다)
export function nearestCell(hex) {
  const a = toLab(hex)
  let best = PALETTE[0], bestD = Infinity
  for (const c of PALETTE) {
    const b = toLab(c.hex)
    const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (d < bestD) [best, bestD] = [c, d]
  }
  return best
}

// ── 속성. 첫 값이 기본 모양이다. ─────────────────────────────────────────
// 추천 엔진(recommendation.md 5-2 · 5-3, backend recommend/Engine.java)이 점수에 쓰는 속성만 둔다(2026-12-16).
//   상의 · 원피스: 넥라인 · 기장(② 보완 칩) / 하의: 기장 · 핏 · 허리 높이(② 보완 칩, 와이드 핏은 큰비 날씨 감점)
//   아우터 · 신발: 엔진이 종류만 보므로 속성 없음
// 소매 · 카라 · 여밈 · 무늬 · 프린트 · 소재는 점수에 쓰지 않아 없앴다. 소매는 종류(반팔 티 · 긴팔 티)로 나뉜다.
export const ATTRS = {
  neck: { label: '넥라인', options: [['ROUND', '라운드넥'], ['V', '브이넥'], ['TURTLE', '터틀넥'], ['BOAT', '보트넥']] },
  length: { label: '기장', options: [['REGULAR', '기본'], ['CROP', '크롭'], ['LONG', '롱'], ['MINI', '미니'], ['KNEE', '무릎'], ['MIDI', '미디'], ['ANKLE', '발목'], ['FLOOR', '바닥']] },
  fit: { label: '핏', options: [['REGULAR', '레귤러'], ['SLIM', '슬림'], ['OVER', '오버'], ['WIDE', '와이드']] },
  rise: { label: '허리 높이', options: [['MID', '기본'], ['HIGH', '하이웨이스트'], ['LOW', '로우라이즈']] },
}

// 종류마다 쓰는 속성과 고를 수 있는 값. 값 목록이 없으면 ATTRS 전체. 여기 없는 종류는 속성이 없다.
// 슬림 팬츠는 종류가 아니라 DENIM · SLACKS의 핏 SLIM이다. 스커트 · 원피스 길이는 종류가 정하므로 속성에서 뺐다.
const TOP_BASE = { neck: null, length: ['REGULAR', 'CROP', 'LONG'] }
const PANTS = { length: ['ANKLE', 'FLOOR'], fit: ['REGULAR', 'SLIM', 'WIDE'], rise: null }
const ATTRS_BY_TYPE = {
  TEE: TOP_BASE,
  LONGTEE: TOP_BASE,
  SHORT_SHIRT: { length: ['REGULAR', 'CROP', 'LONG'] },
  SHIRT: { length: ['REGULAR', 'CROP', 'LONG'] },
  KNIT: { neck: null },
  DENIM: PANTS,
  SLACKS: PANTS,
  COTTON: PANTS,
  TRAINING: PANTS,
  SHORTS: { fit: ['REGULAR', 'WIDE'], rise: null },
  LONG_SKIRT: { rise: null },
  SHORT_SKIRT: { rise: null },
  SUMMER_DRESS: { neck: null },
  WINTER_DRESS: { neck: null },
}
export function attrsOfType(type) {
  const spec = ATTRS_BY_TYPE[type] ?? {}
  return Object.entries(spec).map(([key, values]) => {
    const all = ATTRS[key].options
    const options = values ? values.map((v) => all.find(([c]) => c === v)) : all
    return { key, label: ATTRS[key].label, options, fallback: options[0][0] }
  })
}
export const attrLabel = (key, value) => ATTRS[key]?.options.find(([c]) => c === value)?.[1] ?? ''

// 저장된 값 → 실제로 그릴 값(모르면 기본 모양)
export function resolvedAttrs(type, attrs = {}) {
  const out = {}
  for (const a of attrsOfType(type)) out[a.key] = attrs[a.key] ?? a.fallback
  return out
}

// ── 템플릿(렌더러 조각) ───────────────────────────────────────────────
// 서버의 garment.template 값과 같은 모양: { kind, color, denim?, long?, length? }
// 치마 · 원피스 길이는 종류가 정한다(backend Catalog.TYPE_LENGTH와 같다)
const TYPE_LENGTH = { SHORT_SKIRT: 'knee', LONG_SKIRT: 'midi', SUMMER_DRESS: 'knee', WINTER_DRESS: 'knee' }
export function templateOf(type, colorHex, attrs = {}) {
  const t = typeOf(type)
  if (!t) return null
  const a = resolvedAttrs(type, attrs)
  const piece = { kind: t.kind, color: colorHex }
  if (t.denim) piece.denim = true
  if (t.long) piece.long = true
  if (t.slot === 'ONEPIECE') piece.length = TYPE_LENGTH[type] ?? 'knee'
  if (t.slot === 'BOTTOM') {
    if (t.kind === 'skirt') piece.length = TYPE_LENGTH[type] ?? 'midi'
    if (a.fit === 'WIDE' && t.kind !== 'skirt' && t.kind !== 'shorts') piece.kind = 'wide'
    // 핏 SLIM인 데님 · 슬랙스는 예전 슬림 팬츠 모양(slim)으로 그린다
    if (a.fit === 'SLIM' && t.kind === 'straight') piece.kind = 'slim'
  }
  return piece
}

const SLOT_KEY = { TOP: 'top', BOTTOM: 'bottom', OUTER: 'outer', SHOES: 'shoes' }

// 옷 목록 → 아바타 착장. 비어 있는 자리는 base(기본 착장)로 채운다. 원피스는 상의 · 하의 자리를 함께 차지한다.
export function outfitOf(items, base) {
  const outfit = { ...base, outer: null }
  for (const g of items) {
    if (!g?.template) continue
    if (g.slot === 'ONEPIECE') {
      const { length, sleeve, ...rest } = g.template
      outfit.top = { ...rest, kind: sleeve === 'LONG' || sleeve === 'THREE_QUARTER' ? 'longtee' : 'tee', dress: true }
      outfit.bottom = { kind: 'skirt', color: g.template.color, length, dress: true, ...(rest.pattern ? { pattern: rest.pattern, color2: rest.color2 } : {}) }
    } else outfit[SLOT_KEY[g.slot]] = g.template
  }
  return outfit
}

// 이 종류에 쓸 수 있는 속성 값인지(가짜 API 검증)
export const isAttrValue = (type, key, value) => attrsOfType(type).some((a) => a.key === key && a.options.some(([c]) => c === value))
