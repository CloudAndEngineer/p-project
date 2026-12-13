// 가짜 API의 옷장 · 구매 후보 · 구매 고민 추천. 실제로는 서버의 wardrobe · recommendation 모듈이 맡는다.
// 자동 태깅은 흉내만 낸다: 색은 사진 픽셀로 실제로 읽고, 종류는 사진 비율로 짐작해 "확인 필요"로 돌려준다.
// Design Ref: recommendation.md 9-4 (구매 고민 규칙 · 제안), result-sharing.md 4-4, 시안 "FitMe 옷장 등록 설계 규칙" 5 · 11번
import { GARMENT_TYPES, cellByName, isAttrValue, templateOf as pieceOf } from '../../model/garments.js'

// 종류 → 템플릿 표는 화면과 같은 shared/model/garments.js를 쓴다(실제로는 서버가 정한다).
const TYPES = Object.fromEntries(GARMENT_TYPES.map((t) => [t.code, t]))

export const MOCK_COLORS = [
  ['화이트', '#F4F2EC', true], ['크림', '#EDE2CC', true], ['베이지', '#C9B99A', true], ['그레이', '#9A9A98', true],
  ['차콜', '#45464A', true], ['블랙', '#222120', true], ['네이비', '#272D3F', true], ['브라운', '#6A3F22', false],
  ['카키', '#6F6A45', false], ['데님 블루', '#4E6C93', false], ['스카이 블루', '#A9C4E2', false], ['버건디', '#6E2430', false],
  ['레드', '#B5352F', false], ['핑크', '#E8B4BC', false], ['옐로', '#E9C85A', false], ['그린', '#4F7A55', false],
].map(([name, hex, neutral]) => ({ name, hex, neutral }))

// 구매 고민의 16색 이름과 옷장 등록의 60칸 색 이름을 함께 받는다
const colorByName = (name) => MOCK_COLORS.find((c) => c.name === name) ?? cellByName(name) ?? MOCK_COLORS[0]
export const isNeutral = (g) => g.colorNeutral ?? Boolean(colorByName(g.colorName).neutral)
export const isMockType = (type) => Object.hasOwn(TYPES, type)
export const isMockColor = (name) => MOCK_COLORS.some((c) => c.name === name) || Boolean(cellByName(name))

// 템플릿 값: 렌더러가 그리는 조각 (garment의 template 컬럼 자리)
export const templateOf = (type, colorHex, attrs, color2) => pieceOf(type, colorHex, attrs, color2)

function makeGarment(id, owner, source, type, colorName, extra = {}) {
  const t = TYPES[type]
  const color = colorByName(colorName)
  return {
    garmentId: id, owner, source, slot: t.slot, type,
    colorName: color.name, colorHex: color.hex, seasons: t.seasons, formality: t.formality,
    template: templateOf(type, color.hex), tagStatus: 'DONE', valueSources: {}, ...extra,
  }
}

const SEED_WARDROBE = [
  ['KNIT', '크림'], ['TEE', '화이트'], ['SHIRT', '스카이 블루'], ['KNIT', '네이비'],
  ['DENIM', '데님 블루'], ['SLACKS', '베이지'], ['SLIM', '블랙'],
  ['COAT', '네이비'], ['JACKET', '카키'],
  ['SNEAKERS', '화이트'], ['LOAFERS', '브라운'], ['LOAFERS', '블랙'],
]

// 계정마다 옷 12벌(가짜 옷장)
export function seedGarments(owners) {
  let id = 1000
  return owners.flatMap((owner) => SEED_WARDROBE.map(([type, color]) => makeGarment(++id, owner, 'OWNED', type, color)))
}

// 기본 제공 의상: 내 옷이 없는 슬롯만 채운다(9-4)
const CATALOG = [
  makeGarment(9001, null, 'CATALOG', 'TEE', '화이트'),
  makeGarment(9002, null, 'CATALOG', 'SLACKS', '차콜'),
  makeGarment(9003, null, 'CATALOG', 'SNEAKERS', '화이트'),
  makeGarment(9004, null, 'CATALOG', 'LOAFERS', '블랙'),
]

export function garmentView(g) {
  const { owner: _owner, ...view } = g
  return view
}

// 등록할 때: 태깅 전 빈 행
export function newCandidate(id, owner, body) {
  return {
    garmentId: id, owner, source: 'CANDIDATE', slot: null, type: null, colorName: null, colorHex: null,
    seasons: [], formality: null, template: null, tagStatus: 'PENDING', valueSources: {},
    imageUrl: body.image,
    candidate: {
      productUrl: body.productUrl || null, priceKrw: body.priceKrw ?? null, memo: body.memo || null,
      decision: null, decidedAt: null, createdAt: new Date().toISOString(),
    },
  }
}

// ── 자동 태깅 흉내 ────────────────────────────────────────────────

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const rgbHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()

// 배경(네 모서리 색)과 다른 픽셀을 4비트로 묶어 가장 큰 무리의 평균색을 옷 색으로 본다.
async function readColor(src) {
  const img = await loadImage(src)
  const N = 48
  const canvas = document.createElement('canvas')
  canvas.width = N
  canvas.height = N
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, N, N)
  const px = ctx.getImageData(0, 0, N, N).data
  const at = (x, y) => { const i = (y * N + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]] }
  const corners = [at(1, 1), at(N - 2, 1), at(1, N - 2), at(N - 2, N - 2)]
  const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4)
  const buckets = new Map()
  let used = 0
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const [r, g, b, a] = at(x, y)
      if (a < 128 || dist([r, g, b], bg) < 38) continue
      const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4)
      const e = buckets.get(key) ?? { n: 0, s: [0, 0, 0] }
      e.n += 1
      e.s[0] += r; e.s[1] += g; e.s[2] += b
      buckets.set(key, e)
      used += 1
    }
  }
  if (!used) return { hex: rgbHex(bg), share: 0, ratio: img.naturalHeight / img.naturalWidth }
  const top = [...buckets.values()].sort((p, q) => q.n - p.n)[0]
  return { hex: rgbHex(top.s.map((v) => v / top.n)), share: used / (N * N), ratio: img.naturalHeight / img.naturalWidth }
}

const nearestColor = (hex) => MOCK_COLORS.reduce((best, c) => (dist(hexRgb(c.hex), hexRgb(hex)) < dist(hexRgb(best.hex), hexRgb(hex)) ? c : best))

// 사진에서 색을 읽고, 비율로 종류를 짐작한다(가로로 넓으면 신발, 세로로 길면 하의).
export async function runMockTagging(g) {
  let color = { hex: '#9A9A98', share: 0, ratio: 1 }
  try {
    color = await readColor(g.imageUrl)
  } catch {
    // 읽지 못하면 회색 · 확인 필요로 둔다
  }
  const named = nearestColor(color.hex)
  const type = color.ratio < 0.75 ? 'SNEAKERS' : color.ratio > 1.3 ? (named.name === '데님 블루' ? 'DENIM' : 'SLACKS') : 'SHIRT'
  const t = TYPES[type]
  Object.assign(g, {
    slot: t.slot, type, colorName: named.name, colorHex: named.hex, seasons: t.seasons, formality: t.formality,
    template: templateOf(type, named.hex), tagStatus: 'DONE',
    // 종류는 비율로만 짐작해 늘 "확인 필요"(확신 0.4~0.6). 색은 옷 픽셀이 충분하면 AI 추정
    valueSources: { type: 'AI_CHECK', color: color.share > 0.08 ? 'AI' : 'AI_CHECK', seasons: 'AI', formality: 'AI' },
  })
}

// 확인 화면에서 고친 값 반영
export function applyTagEdit(g, body) {
  const vs = { ...g.valueSources }
  if (body.type && body.type !== g.type) {
    const t = TYPES[body.type]
    Object.assign(g, { slot: t.slot, type: body.type })
    vs.type = 'USER'
  } else if (body.type) vs.type = vs.type === 'AI_CHECK' ? 'AI' : vs.type
  if (body.colorName && body.colorName !== g.colorName) {
    const c = colorByName(body.colorName)
    Object.assign(g, { colorName: c.name, colorHex: c.hex })
    vs.color = 'USER'
  } else if (body.colorName) vs.color = vs.color === 'AI_CHECK' ? 'AI' : vs.color
  if (body.seasons && body.seasons.join() !== g.seasons.join()) { g.seasons = body.seasons; vs.seasons = 'USER' }
  if (body.formality != null && body.formality !== g.formality) { g.formality = body.formality; vs.formality = 'USER' }
  if (body.color) {
    Object.assign(g, { colorName: body.color.name, colorHex: body.color.hex, colorNeutral: body.color.neutral, color: body.color })
    vs.color = body.color.source === 'photo' ? 'AI' : 'USER'
  }
  if (body.image) {
    g.imageUrl = body.image
    g.entry = 'PHOTO'
  }
  if (body.attrs) {
    g.attrs = { ...g.attrs, ...body.attrs }
    g.attrSources = { ...g.attrSources, ...Object.fromEntries(Object.keys(body.attrs).map((k) => [k, 'USER'])) }
    g.needsCheck = false
  }
  g.template = templateOf(g.type, g.colorHex, g.attrs, g.color2)
  g.valueSources = vs
}

// ── 옷장 등록(설계 규칙 1 · 5번). 사진 분석은 휴대폰(브라우저) 안에서 끝나고, 서버는 잘라 낸 사진과 속성만 받는다.
// owner: mine → 내 옷(OWNED) · wish → 구매 후보(CANDIDATE). 사용자가 등록 화면에서 고른 저장 대상이다
export function validateRegistered(it) {
  const t = TYPES[it.type]
  if (!t) return '종류를 골라 주세요'
  if (!/^#[0-9A-Fa-f]{6}$/.test(it.color?.hex ?? '') || !it.color?.name) return '색을 확인해 주세요'
  if (!['mine', 'wish'].includes(it.owner)) return '내 옷인지 구매 후보인지 골라 주세요'
  if (it.image != null && (!/^data:image\/(png|jpeg|webp);base64,/.test(it.image) || it.image.length > 600_000)) return '옷 사진을 확인해 주세요'
  // 구매 후보는 상품 사진이 있어야 한다(PRD FR-41: 링크만으로는 등록하지 않는다)
  if (it.owner === 'wish' && !it.image) return '구매 후보는 상품 사진이 있어야 저장할 수 있어요'
  if (it.seasons != null && !(Array.isArray(it.seasons) && it.seasons.length && it.seasons.every((x) => ['SPRING', 'SUMMER', 'FALL', 'WINTER'].includes(x)))) return '계절을 하나 이상 골라 주세요'
  if (it.formality != null && !(Number.isInteger(it.formality) && it.formality >= 1 && it.formality <= 5)) return '격식은 1~5예요'
  if (it.owner === 'wish') {
    if (it.productUrl && !/^https?:\/\/\S+$/.test(it.productUrl)) return 'http로 시작하는 상품 링크를 넣어 주세요'
    if (it.priceKrw != null && !(Number.isInteger(it.priceKrw) && it.priceKrw >= 0 && it.priceKrw <= 100_000_000)) return '가격을 확인해 주세요'
    if ((it.memo ?? '').length > 200) return '메모는 200자까지 쓸 수 있어요'
  }
  for (const [k, v] of Object.entries(it.attrs ?? {})) if (v != null && !isAttrValue(it.type, k, v)) return '속성 값을 확인해 주세요'
  return null
}

export function newRegistered(id, owner, it) {
  const t = TYPES[it.type]
  const wish = it.owner === 'wish'
  return {
    garmentId: id, owner, source: wish ? 'CANDIDATE' : 'OWNED', slot: t.slot, type: it.type,
    colorName: it.color.name, colorHex: it.color.hex, colorNeutral: Boolean(it.color.neutral), color: it.color, color2: it.color2 ?? null,
    seasons: it.seasons ?? t.seasons, formality: it.formality ?? t.formality,
    attrs: it.attrs ?? {}, attrSources: it.attrSources ?? {}, needsCheck: Boolean(it.needsCheck),
    clientRef: it.clientRef ?? null,
    template: templateOf(it.type, it.color.hex, it.attrs, it.color2), tagStatus: 'DONE',
    valueSources: { type: it.typeSource ?? 'USER', color: it.color.source === 'photo' ? 'AI' : it.color.source === 'default' ? 'DEFAULT' : 'USER', seasons: it.seasonsSource ?? 'AI', formality: it.formalitySource ?? 'AI' },
    // entry: QUICK(빠르게 넣기, 사진 없음) · PHOTO(사진 등록)
    entry: it.entry === 'QUICK' ? 'QUICK' : 'PHOTO',
    imageUrl: it.image ?? null, registeredAt: new Date().toISOString(),
    ...(wish ? { candidate: { productUrl: it.productUrl || null, priceKrw: it.priceKrw ?? null, memo: it.memo || null, decision: null, decidedAt: null, createdAt: new Date().toISOString() } } : {}),
  }
}

// ── 구매 고민 추천 (recommendation.md 9-4 제안) ────────────────────

const SLOT_ORDER = ['OUTER', 'TOP', 'ONEPIECE', 'BOTTOM', 'SHOES']
const SEASON_LABEL = { SPRING: '봄', SUMMER: '여름', FALL: '가을', WINTER: '겨울' }

// 후보를 슬롯에 고정하고 나머지는 내 옷만으로 조합한다. 후보에는 계절 거르기(F2)를 하지 않고,
// 나머지 옷은 후보의 계절 · 격식(±1)으로 거른다. 내 옷이 없는 슬롯만 기본 제공 의상으로 채운다.
export function recommendForCandidate(cand, owned) {
  const slots = cand.slot === 'OUTER' ? ['OUTER', 'TOP', 'BOTTOM', 'SHOES'] : cand.slot === 'ONEPIECE' ? ['ONEPIECE', 'SHOES'] : ['TOP', 'BOTTOM', 'SHOES']
  const fits = (g) => g.seasons.some((s) => cand.seasons.includes(s)) && Math.abs(g.formality - cand.formality) <= 1
  const pools = {}
  for (const slot of slots) {
    if (slot === cand.slot) continue
    const mine = owned.filter((g) => g.slot === slot && fits(g))
    const catalog = CATALOG.filter((g) => g.slot === slot)
    pools[slot] = mine.length ? mine : [catalog.find(fits) ?? catalog[0]]
  }
  let combos = [[cand]]
  for (const slot of slots) {
    if (slot === cand.slot) continue
    combos = combos.flatMap((c) => pools[slot].map((g) => [...c, g]))
  }
  const score = (items) => {
    const accents = items.filter((g) => !isNeutral(g)).map((g) => g.colorName)
    const accentScore = accents.length <= 1 ? 20 : new Set(accents).size < accents.length ? 2 : 8
    const formalScore = 20 - 6 * (items.reduce((s, g) => s + Math.abs(g.formality - cand.formality), 0) / items.length)
    const mineScore = (10 * items.filter((g) => g.source === 'OWNED').length) / (items.length - 1)
    return accentScore + formalScore + mineScore
  }
  const ranked = combos.map((items) => ({ items, score: score(items) })).sort((a, b) => b.score - a.score)
  const others = (c) => c.items.filter((g) => g !== cand).map((g) => g.garmentId)
  const diff = (a, b) => others(a).filter((id, i) => id !== others(b)[i]).length
  const chosen = []
  for (const need of [2, 1]) {
    for (const c of ranked) {
      if (chosen.length >= 3) break
      if (!chosen.includes(c) && chosen.every((x) => diff(x, c) >= need)) chosen.push(c)
    }
  }
  const catalogCount = (c) => c.items.filter((g) => g.source === 'CATALOG').length
  chosen.sort((a, b) => catalogCount(a) - catalogCount(b)) // 내 옷이 든 핏 먼저(FR-42)

  const ownedComboCount = combos.filter((items) => items.every((g) => g.source !== 'CATALOG')).length
  return {
    ownedComboCount,
    fits: chosen.map((c, i) => ({
      fitId: `F${i + 1}`,
      items: [...c.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)).map(garmentView),
      reasons: reasonsOf(c.items, cand),
    })),
    // 같은 종류 + 같은 색 이름이면 "비슷한 옷"(9-4). 색 거리 기준은 D-03에서 정한다.
    similar: owned.filter((g) => g.type === cand.type && g.colorName === cand.colorName).map(garmentView),
  }
}

function reasonsOf(items, cand) {
  const rest = items.filter((g) => g !== cand)
  const reasons = []
  if (rest.every((g) => isNeutral(g))) reasons.push(`무채색 옷과 맞춰 ${cand.colorName} 색이 돋보여요`)
  else reasons.push('색이 서로 부딪히지 않게 골랐어요')
  if (rest.every((g) => Math.abs(g.formality - cand.formality) === 0)) reasons.push('후보와 격식이 같은 옷이에요')
  else reasons.push('후보와 격식이 비슷한 옷이에요')
  const common = cand.seasons.filter((s) => rest.every((g) => g.seasons.includes(s)))
  if (common.length) reasons.push(`${common.map((s) => SEASON_LABEL[s]).join('·')}에 함께 입기 좋아요`)
  if (rest.some((g) => g.source === 'CATALOG')) reasons.push('맞는 내 옷이 없는 자리는 기본 제공 의상으로 채웠어요')
  return reasons
}

// ── 코디 추천 (가짜 엔진) ──────────────────────────────────────────
// 실제 엔진은 서버의 recommendation 모듈이 맡는다(recommendation.md 5~7장). 여기서는 투표 흐름을 시험하려고
// 상황의 격식과 날짜의 계절만 보고 내 옷으로 핏 3개를 고른다. 날씨 · 보완 · 체형 규칙은 넣지 않는다.

const SITUATION_RULE = {
  DAILY: { formality: 2, phrase: '일상에 편하게 입기 좋아요' },
  DATE: { formality: 3, phrase: '데이트에 깔끔해 보이는 조합이에요' },
  PRESENTATION_INTERVIEW: { formality: 4, phrase: '발표·면접 자리에 단정하게 어울려요' },
  TRAVEL_FESTIVAL: { formality: 2, phrase: '여행·축제에 가볍게 입기 좋아요' },
  EXERCISE: { formality: 1, phrase: '움직이기 편한 조합이에요' },
  CEREMONY: { formality: 4, phrase: '하객·행사 자리에 단정하게 어울려요' },
}

const seasonOfDate = (iso) => {
  const m = Number(String(iso ?? '').slice(5, 7)) || new Date().getMonth() + 1
  return m <= 2 || m === 12 ? 'WINTER' : m <= 5 ? 'SPRING' : m <= 8 ? 'SUMMER' : 'FALL'
}

export function recommendForSession(session, owned) {
  const rule = SITUATION_RULE[session.situationCode] ?? SITUATION_RULE.DAILY
  const season = seasonOfDate(session.targetDate)
  const pool = (slot) => {
    const mine = owned.filter((g) => g.slot === slot && g.seasons.includes(season))
    return mine.length ? mine : CATALOG.filter((g) => g.slot === slot)
  }
  // 겨울엔 외투를 꼭, 봄·가을엔 골라서, 여름엔 빼고 조합한다
  const outers = season === 'WINTER' ? pool('OUTER') : season === 'SUMMER' ? [null] : [null, ...pool('OUTER')]
  const combos = []
  for (const top of pool('TOP')) for (const bottom of pool('BOTTOM')) for (const shoes of pool('SHOES')) for (const outer of outers.length ? outers : [null]) combos.push([outer, top, bottom, shoes].filter(Boolean))

  const score = (items) => {
    const accents = items.filter((g) => !isNeutral(g)).map((g) => g.colorName)
    const accentScore = accents.length <= 1 ? 20 : new Set(accents).size < accents.length ? 2 : 8
    const formalScore = 30 - 8 * (items.reduce((s, g) => s + Math.abs(g.formality - rule.formality), 0) / items.length)
    const mineScore = 10 * (items.filter((g) => g.source === 'OWNED').length / items.length)
    return accentScore + formalScore + mineScore
  }
  const ranked = combos.map((items) => ({ items, score: score(items) })).sort((a, b) => b.score - a.score)
  const bySlot = (c) => Object.fromEntries(c.items.map((g) => [g.slot, g.garmentId]))
  const diff = (a, b) => SLOT_ORDER.filter((s) => bySlot(a)[s] !== bySlot(b)[s]).length
  const chosen = []
  for (const need of [2, 1]) {
    for (const c of ranked) {
      if (chosen.length >= 3) break
      if (!chosen.includes(c) && chosen.every((x) => diff(x, c) >= need)) chosen.push(c)
    }
  }
  return chosen.map((c, i) => ({
    fitId: `F${i + 1}`,
    rank: i + 1,
    items: [...c.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)).map(garmentView),
    reasons: sessionReasons(c.items, rule, season),
  }))
}

function sessionReasons(items, rule, season) {
  const reasons = [rule.phrase]
  const outer = items.find((g) => g.slot === 'OUTER')
  if (outer) reasons.push(`${SEASON_LABEL[season]}엔 ${outer.colorName} ${outer.type === 'COAT' ? '코트' : outer.type === 'PADDING' ? '패딩' : '재킷'}까지 걸치기 좋아요`)
  const accents = items.filter((g) => !isNeutral(g))
  reasons.push(accents.length ? `${accents[0].colorName} 색 하나만 포인트로 두었어요` : '무채색끼리 맞춰 차분해 보여요')
  if (items.some((g) => g.source === 'CATALOG')) reasons.push('맞는 내 옷이 없는 자리는 기본 제공 의상으로 채웠어요')
  return reasons
}
