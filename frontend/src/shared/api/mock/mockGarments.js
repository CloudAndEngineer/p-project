// 가짜 API의 옷장 · 구매 후보 · 구매 고민 추천. 실제로는 서버의 wardrobe · recommendation 모듈이 맡는다.
// 자동 태깅은 흉내만 낸다: 색은 사진 픽셀로 실제로 읽고, 종류는 사진 비율로 짐작해 "확인 필요"로 돌려준다.
// Design Ref: recommendation.md 9-4 (구매 고민 규칙 · 제안), result-sharing.md 4-4, 시안 "FitMe 옷장 등록 설계 규칙" 5 · 11번
import { CANDIDATE_COLORS, GARMENT_TYPES, cellByName, isAttrValue, templateOf as pieceOf } from '../../model/garments.js'
import { isTipOnly } from '../../model/styleTips.js'
// 코디 추천 가짜 엔진(아래 "코디 추천")이 쓰는 이름 · 날씨 판단
import { typeLabel } from '../../model/garments.js'
import { dayAverage, isHeavyRain, isRainDay, needsUmbrella, rainText, weatherCase } from '../../model/weather.js'

// 종류 → 템플릿 표는 화면과 같은 shared/model/garments.js를 쓴다(실제로는 서버가 정한다).
const TYPES = Object.fromEntries(GARMENT_TYPES.map((t) => [t.code, t]))

// 구매 후보 확인 화면과 같은 16색. 이름은 서버와 같은 60칸 색 이름이다
export const MOCK_COLORS = CANDIDATE_COLORS

// 서버처럼 60칸 색 이름만 받는다
const colorByName = (name) => cellByName(name) ?? MOCK_COLORS[0]
export const isNeutral = (g) => g.colorNeutral ?? Boolean(colorByName(g.colorName).neutral)
export const isMockType = (type) => Object.hasOwn(TYPES, type)
export const isMockColor = (name) => Boolean(cellByName(name))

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
  ['KNIT', '아이보리'], ['TEE', '흰색'], ['SHIRT', '하늘색'], ['KNIT', '남색'],
  ['DENIM', '기본 청'], ['SLACKS', '베이지'], ['DENIM', '검정', { fit: 'SLIM' }],
  ['COAT', '남색'], ['JACKET', '카키'],
  ['SNEAKERS', '흰색'], ['LOAFERS', '갈색'], ['LOAFERS', '검정'],
]

// 계정마다 옷 12벌(가짜 옷장)
export function seedGarments(owners) {
  let id = 1000
  // 예시 옷장은 '빠르게 넣기'로 넣은 옷으로 둔다: 옷장 목록에 참고 이미지와 함께 보이고, 추천에 쓰이는 옷과 옷장에 보이는 옷이 같다
  return owners.flatMap((owner) => SEED_WARDROBE.map(([type, color, attrs]) => makeGarment(++id, owner, 'OWNED', type, color, {
    entry: 'QUICK',
    ...(attrs ? { attrs, template: templateOf(type, colorByName(color).hex, attrs) } : {}),
  })))
}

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
  const type = color.ratio < 0.75 ? 'SNEAKERS' : color.ratio > 1.3 ? (named.name === '기본 청' ? 'DENIM' : 'SLACKS') : 'SHIRT'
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
  // [사진 추가] · 갖고 싶은 옷 [옮기기]: 사진과 함께 온 속성은 모양을 통째로 덮어쓴다(wardrobe.md 1-5 · 1-11)
  if (body.image && body.attrs) {
    g.attrs = { ...body.attrs }
    g.attrSources = { ...(body.attrSources ?? {}) }
    g.needsCheck = Boolean(body.needsCheck)
  } else if (body.attrs) {
    g.attrs = { ...g.attrs, ...body.attrs }
    g.attrSources = { ...g.attrSources, ...Object.fromEntries(Object.keys(body.attrs).map((k) => [k, 'USER'])) }
    g.needsCheck = false
  }
  g.template = templateOf(g.type, g.colorHex, g.attrs, g.color2)
  g.valueSources = vs
}

// ── 옷장 등록(설계 규칙 1 · 5번). 사진 분석은 휴대폰(브라우저) 안에서 끝나고, 서버는 잘라 낸 사진과 속성만 받는다.
// owner: mine → 내 옷(OWNED) · wish → 갖고 싶은 옷(CANDIDATE 출처를 그대로 쓴다). 화면이 스크린샷인지로 정한다(wardrobe.md 1-3-1)
// 업로드 검사(PRD v5 N-07): 잘라 낸 PNG만, 크기 상한은 상수 하나. 2MB는 제안값이다.
export const MAX_CROP_BYTES = 2 * 1024 * 1024
export function isCropImage(image) {
  const m = /^data:image\/png;base64,(.*)$/.exec(image ?? '')
  return Boolean(m) && Math.floor((m[1].length * 3) / 4) <= MAX_CROP_BYTES
}
export function validateRegistered(it) {
  const t = TYPES[it.type]
  if (!t) return '종류를 골라 주세요'
  if (!/^#[0-9A-Fa-f]{6}$/.test(it.color?.hex ?? '') || !it.color?.name) return '색을 확인해 주세요'
  if (!['mine', 'wish'].includes(it.owner)) return '옷의 주인을 확인해 주세요'
  if (it.image != null && !isCropImage(it.image)) return '옷 사진을 확인해 주세요'
  // 갖고 싶은 옷은 스크린샷에서만 오므로 사진이 있어야 한다
  if (it.owner === 'wish' && !it.image) return '갖고 싶은 옷은 사진이 있어야 넣을 수 있어요'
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

// 후보를 슬롯에 고정하고 나머지는 내 옷만으로 조합한다. 후보에는 계절 거르기를 하지 않고,
// 나머지 옷은 후보의 계절 · 격식(±1)으로 거른다. 기본 제공 의상은 쓰지 않는다(recommendation.md 8 기각 · 9-1):
// 맞는 내 옷이 없는 슬롯은 조합에서 빼고 missingSlots로 알린다("가진 옷과 맞추기 어려워요").
export function recommendForCandidate(cand, owned) {
  const slots = cand.slot === 'OUTER' ? ['OUTER', 'TOP', 'BOTTOM', 'SHOES'] : cand.slot === 'ONEPIECE' ? ['ONEPIECE', 'SHOES'] : ['TOP', 'BOTTOM', 'SHOES']
  const fits = (g) => g.seasons.some((s) => cand.seasons.includes(s)) && Math.abs(g.formality - cand.formality) <= 1
  const pools = {}
  const missingSlots = []
  for (const slot of slots) {
    if (slot === cand.slot) continue
    const mine = owned.filter((g) => g.slot === slot && fits(g))
    if (mine.length) pools[slot] = mine
    else missingSlots.push(slot)
  }
  let combos = [[cand]]
  for (const slot of Object.keys(pools)) combos = combos.flatMap((c) => pools[slot].map((g) => [...c, g]))
  const score = (items) => {
    const accents = items.filter((g) => !isNeutral(g)).map((g) => g.colorName)
    const accentScore = accents.length <= 1 ? 20 : new Set(accents).size < accents.length ? 2 : 8
    const formalScore = 20 - 6 * (items.reduce((s, g) => s + Math.abs(g.formality - cand.formality), 0) / items.length)
    return accentScore + formalScore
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

  return {
    ownedComboCount: missingSlots.length ? 0 : combos.length,
    missingSlots,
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
  return reasons
}

// ── 코디 추천 (가짜 엔진) ──────────────────────────────────────────
// 실제 엔진은 서버의 recommendation 모듈이 맡는다(recommendation.md 1장 "가짜 엔진"). 여기서는 문서 규칙을 근사한다:
// 경우 A·B·C와 기온 구간표(2-1), 빼기 X1~X5(5-1), 87점 점수 P1~P4 근사(5-2 · 5-3, P5 새 옷 점수는 2026-12-17에 뺌), 서로 2자리 이상 다른 최대 3개(5-4),
// 챙기세요(2-1), 이번엔 빼기(2-2). 후보는 내 옷만(9-1), 기본 제공 의상은 쓰지 않는다(8장 기각). 점수 값은 예시값이다.

// 상황별 추천 · 피할 아이템 종류(3-3, 엔진 Engine.SITUATION_PICK · SITUATION_SKIP과 같은 값)
const SITUATION_PICK = {
  DAILY: ['TEE', 'SHIRT'],
  DATE: ['KNIT', 'SHIRT', 'SLACKS', 'LOAFERS', 'LONG_SKIRT', 'SHORT_SKIRT'],
  PRESENTATION_INTERVIEW: ['SHIRT', 'SLACKS', 'JACKET', 'LOAFERS'],
  TRAVEL_FESTIVAL: ['SHIRT', 'CARDIGAN', 'TEE', 'HOODIE', 'SNEAKERS', 'DENIM', 'COAT'],
  EXERCISE: ['TRAINING', 'SHORTS', 'RUNNING'],
  CEREMONY: ['SHIRT', 'SLACKS', 'LONG_SKIRT', 'LOAFERS'],
}
const SITUATION_SKIP = {
  PRESENTATION_INTERVIEW: ['TRAINING', 'LONG_PADDING'],
  EXERCISE: ['DENIM', 'SHIRT', 'LOAFERS'],
  CEREMONY: ['LONG_PADDING'],
}
const picksSituation = (situation, g) => (SITUATION_PICK[situation] ?? []).includes(g.type)
const skipsSituation = (situation, g) =>
  situation === 'DAILY' ? (g.formality ?? 3) >= 4 : (SITUATION_SKIP[situation] ?? []).includes(g.type)

// 상황 칩 격식(3-2)과 근거 문구
const SITUATION_RULE = {
  DAILY: { label: '일상', formality: 2, chip: '편하게', line: '편하게 입기 좋은 옷으로' },
  DATE: { label: '데이트·소개팅', formality: 3, chip: '깔끔하게', line: '깔끔해 보이는 조합으로' },
  PRESENTATION_INTERVIEW: { label: '발표·면접', formality: 4, chip: '단정하게', line: '셔츠 · 슬랙스처럼 단정한 옷으로' },
  TRAVEL_FESTIVAL: { label: '여행·축제', formality: 1, chip: '편한 차림', line: '오래 걸어도 편한 옷으로' },
  EXERCISE: { label: '운동', formality: 1, chip: '움직이기 편하게', line: '움직이기 편한 옷으로' },
  CEREMONY: { label: '하객·행사', formality: 4, chip: '단정하게', line: '단정한 자리에 맞는 옷으로' },
}
// 상황별 피할 차림(3-3 · 5-1). 내 옷에서 뺀 것이 없을 때 "피하는 게 좋아요"에 차림으로 보인다.
const SITUATION_AVOID = {
  PRESENTATION_INTERVIEW: '반바지 · 후드 · 러닝화',
  CEREMONY: '흰색 옷 · 찢어진 청바지',
  DATE: '큰 로고 · 신경 안 쓴 차림',
}

// 보온 0~5(2026-12-17 표. backend Catalog.java와 같다). 옷마다 값이 없으면 종류 기본값. 신발은 0
const WARMTH = {
  TEE: 0, LONGTEE: 1, SHORT_SHIRT: 0, SHIRT: 1, KNIT: 2, HOODIE: 2, CARDIGAN: 1, JACKET: 2, COAT: 3, PADDING: 4, LONG_PADDING: 5,
  DENIM: 2, SLACKS: 2, COTTON: 2, TRAINING: 2, SHORTS: 0, SHORT_SKIRT: 1, LONG_SKIRT: 2, SUMMER_DRESS: 0, WINTER_DRESS: 2,
}
const warmthOf = (g) => g.warmth ?? WARMTH[g.type] ?? 1

// 기온 구간표(2-1, 내부 결정). top = 상의 보온 목표, outer = 겉옷 보온 목표, need = 겉옷 필요
function bandOf(avg) {
  if (avg >= 23) return { label: '반팔 · 얇은 소재, 겉옷 없이', chip: '얇게', top: 0, outer: null, need: 'none' }
  if (avg >= 17) return { label: '긴팔 한 겹, 얇은 겉옷은 골라서', chip: '긴팔 한 겹', top: 1, outer: 2, need: 'optional' }
  if (avg >= 10) return { label: '긴팔 + 가벼운 겉옷', chip: '가벼운 겉옷', top: 1, outer: 2, need: 'required' }
  if (avg >= 4) return { label: '니트 + 코트 · 두꺼운 재킷', chip: '코트 · 니트', top: 2, outer: 3, need: 'required' }
  return { label: '패딩 · 두꺼운 코트 + 보온 이너', chip: '두꺼운 겉옷', top: 2, outer: 4, need: 'required' }
}
// 계절 레이어링(경우 C): 봄·가을 2단 · 여름 1단 · 겨울 3단
const seasonOfMonth = (m) => (m <= 2 || m === 12 ? ['겨울', 3] : m <= 5 ? ['봄', 2] : m <= 8 ? ['여름', 1] : ['가을', 2])

// ② 보완 칩 이름(recommendation.md 4-2). 결과 근거에는 고른 칩 이름만 인용한다.
const CHIP_LABEL = {
  'HEAD:SMALLER': '머리 크기 작아 보이게', 'SHOULDER:WIDER': '어깨 넓어 보이게', 'SHOULDER:NARROWER': '어깨 좁아 보이게',
  'ARM:SLIMMER': '팔뚝 가늘어 보이게', 'WAIST:COVER_BELLY': '배 주변이 덜 부각되게',
  'LOWER:SLIMMER': '하체 가늘어 보이게', 'LOWER:VOLUME': '하체 볼륨 있어 보이게', 'CALF:SLIMMER': '종아리 가늘어 보이게',
  'LEGS:LONGER': '키·다리 길어 보이게', 'BUILD:BIGGER': '체격 있어 보이게', 'BUILD:SLIMMER': '체격 슬림해 보이게',
}

const WHITE_NAMES = new Set(['흰색', '아이보리', '연회색'])
const luminance = (hex) => {
  const [r, g, b] = hexRgb(hex ?? '#808080').map((v) => v / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const isWhite = (g) => WHITE_NAMES.has(g.colorName) || luminance(g.colorHex) > 0.85
const isDark = (g) => luminance(g.colorHex) < 0.25

// 화면에 보이는 옷 이름: "화이트 스니커즈"
export const garmentName = (g) => `${g.colorName ?? ''} ${typeLabel(g.type).split('·')[0]}`.trim()
// "○○을/를"
const objectParticle = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 ? '을' : '를'
}

const DAY_MS = 86_400_000
const isNew = (g, now) => g.candidate?.decision === 'BOUGHT' || (g.registeredAt && now - Date.parse(g.registeredAt) < 7 * DAY_MS)

// ② 칩 규칙 일부(5-3 근사). 속성이 없는 옷은 건너뛴다. 맞으면 +3, 피하기면 −3. 문구는 근거 한 줄에 쓴다.
function chipRules(chip, f, buildLevel, boneType) {
  const plus = []
  let minus = 0
  const top = f.top ?? f.onepiece
  if (chip === 'LEGS:LONGER') {
    if (f.bottom?.attrs?.rise === 'HIGH') plus.push('허리선이 높은 하의')
    if (f.bottom?.attrs?.rise === 'LOW') minus += 1
    const lower = f.bottom ?? f.onepiece
    if (lower && f.shoes && (lower.colorName === f.shoes.colorName || (isDark(lower) && isDark(f.shoes)))) plus.push('바지와 신발 색을 이어서')
  } else if (chip === 'WAIST:COVER_BELLY' || chip === 'BUILD:SLIMMER') {
    if (top && isDark(top)) plus.push('어두운 색 상의')
    if (top?.attrs?.neck === 'V') plus.push('V넥 상의')
    if (chip === 'BUILD:SLIMMER' && top?.attrs?.neck === 'ROUND') minus += 1
    if (chip === 'BUILD:SLIMMER' && ['VOLUME', 'MUSCULAR'].includes(buildLevel) && f.bottom?.attrs?.fit === 'WIDE') minus += 1
  } else if (chip === 'HEAD:SMALLER') {
    if (top?.attrs?.neck === 'V') plus.push('V넥 상의')
    if (top?.attrs?.neck === 'TURTLE') minus += 1
  } else if (chip === 'SHOULDER:WIDER') {
    if (top?.attrs?.neck === 'BOAT') plus.push('보트넥')
    if (f.outer?.type === 'JACKET') plus.push('재킷')
  } else if (chip === 'SHOULDER:NARROWER') {
    if (top?.attrs?.neck === 'BOAT') minus += 1
    if (f.outer?.type === 'JACKET') plus.push('재킷')
  } else if (chip === 'LOWER:SLIMMER') {
    if (f.bottom?.attrs?.rise === 'HIGH') plus.push('하이웨이스트 하의')
    if (top?.attrs?.length === 'LONG' && f.bottom?.attrs?.fit === 'WIDE') minus += 1
  } else if (chip === 'LOWER:VOLUME') {
    if (['LONG_SKIRT', 'SHORT_SKIRT'].includes(f.bottom?.type) || f.bottom?.attrs?.fit === 'WIDE') plus.push('볼륨 있는 하의')
    if (f.bottom?.attrs?.fit === 'SLIM') minus += 1
    if (f.shoes?.type === 'BOOTS') plus.push('부츠 레이어드')
  } else if (chip === 'CALF:SLIMMER') {
    if (f.shoes?.type === 'BOOTS') plus.push('부츠')
  } else if (chip === 'BUILD:BIGGER') {
    if (f.outer && f.top) plus.push('레이어드로 부피를 더해')
    const lowerFit = f.bottom?.attrs?.fit
    if (boneType === 'STRAIGHT' && lowerFit === 'REGULAR') plus.push('정핏 실루엣')
    if (boneType === 'WAVE' && lowerFit === 'SLIM') plus.push('슬림 실루엣')
    if (boneType === 'NATURAL' && lowerFit === 'WIDE') plus.push('여유 있는 실루엣')
    if (buildLevel === 'SLIM' && lowerFit === 'WIDE') plus.push('하의에 볼륨을 더해')
    if (bodyDefault(boneType, f.bottom).delta < 0) minus += 1 // 체형에 안 맞는 핏
  }
  return { plus, minus }
}

function colorOf(items) {
  const accents = items.filter((g) => !isNeutral(g))
  const score = [14, 17, 10][accents.length] ?? 4
  const chip = accents.length === 0 ? '무채색끼리' : accents.length === 1 ? `${accents[0].colorName} 포인트 하나` : '색 조합'
  const line = accents.length === 0 ? '무채색끼리 맞춰 차분하게' : accents.length === 1 ? `${accents[0].colorName} 하나만 포인트로` : `${accents.map((g) => g.colorName).join(' · ')}을 함께`
  return { score, chip, line }
}

// 입력 정리 → 빼기 → 조합 → 점수 → 2자리 이상 다른 3개(recommendation.md 2장)
function runEngine(ctx, excludedIds) {
  const { w, case: wcase, band, layers, rainDay, heavyRain, situation, chips, owned, now } = ctx
  const excluded = new Set(excludedIds.map(Number))
  const dropped = [] // { g, reason, order }
  const drop = (g, reason, order) => dropped.push({ g, reason, order })
  const avg = dayAverage(w)
  const cold = wcase === 'C' ? layers === 3 : avg < 4
  const pool = []
  for (const g of owned) {
    if (excluded.has(g.garmentId)) continue
    if (rainDay && g.slot === 'SHOES' && isWhite(g)) drop(g, '비·눈 날이라 흰 신발은 젖기 쉬워요', 0) // X1
    else if (cold && g.type === 'SHORTS') drop(g, '추운 날이라 반바지는 빼요', 0) // X4
    else if (wcase !== 'C' && avg >= 23 && g.slot === 'OUTER' && warmthOf(g) >= 3) drop(g, '더운 날이라 두꺼운 겉옷은 빼요', 0) // X5
    else if (situation === 'PRESENTATION_INTERVIEW' && ['SHORTS', 'HOODIE', 'RUNNING', 'RAIN_BOOTS'].includes(g.type)) drop(g, '발표·면접 자리에 맞지 않아요', 1) // X2
    else if (situation === 'CEREMONY' && (['SHORTS', 'RUNNING', 'RAIN_BOOTS'].includes(g.type) || (['TOP', 'ONEPIECE'].includes(g.slot) && isWhite(g)))) drop(g, isWhite(g) ? '하객 자리에서는 흰색 옷을 피해요' : '하객·행사 자리에 맞지 않아요', 1) // X3
    else pool.push(g)
  }
  const of = (slot) => pool.filter((g) => g.slot === slot)
  const outers = of('OUTER')
  // 큰비이고 레인부츠가 있으면 신긴다(2-1)
  const rainBoots = heavyRain ? of('SHOES').filter((g) => g.type === 'RAIN_BOOTS') : []
  const shoes = rainBoots.length ? rainBoots : of('SHOES')
  // 겉옷: 구간표의 필요 여부. 꼭 필요한데 옷장에 없으면 겉옷 없이(모자란 정보로 알린다)
  const need = wcase === 'C' ? (layers === 1 ? 'none' : 'required') : band.need
  let outerOptions = need === 'none' ? [null] : need === 'optional' ? [null, ...outers.filter((g) => warmthOf(g) <= 2)] : outers
  const noOuter = need === 'required' && !outers.length
  if (!outerOptions.length) outerOptions = [null]

  const bases = [...of('TOP').flatMap((top) => of('BOTTOM').map((bottom) => ({ top, bottom }))), ...of('ONEPIECE').map((onepiece) => ({ onepiece }))]
  const combos = []
  for (const b of bases) for (const outer of outerOptions) for (const sh of shoes) combos.push({ ...b, outer, shoes: sh })

  const sit = SITUATION_RULE[situation] ?? SITUATION_RULE.DAILY
  const diurnal = wcase !== 'C' && w.maxC - w.minC >= 10
  const scored = combos.map((f) => {
    const items = [f.outer, f.top, f.onepiece, f.bottom, f.shoes].filter(Boolean)
    // P1 날씨 25
    let p1 = 20
    if (wcase !== 'C') {
      const top = f.top ?? f.onepiece
      p1 = 25 - 5 * Math.abs(warmthOf(top) - band.top) - (f.outer && band.outer != null ? 4 * Math.abs(warmthOf(f.outer) - band.outer) : 0)
      if (diurnal && f.outer) p1 += 3 // 일교차 10° 이상: 벗기 쉬운 겉옷
      if (f.outer?.type === 'LONG_PADDING' && avg >= 4) p1 -= 6
      if (heavyRain && f.bottom?.attrs?.fit === 'WIDE') p1 -= 5
      if (heavyRain && f.shoes?.type === 'RAIN_BOOTS') p1 += 2
      p1 = Math.max(0, Math.min(25, p1))
    }
    // P2 상황 25
    const formal = items.reduce((s, g) => s + (g.formality ?? 3), 0) / items.length
    const picks = items.filter((g) => picksSituation(ctx.situation, g)).length
    const skips = items.filter((g) => skipsSituation(ctx.situation, g)).length
    const p2 = Math.max(0, Math.min(25, 25 - 5 * Math.abs(formal - sit.formality) + Math.min(4, 2 * picks) - 5 * skips))
    // P3 색 17
    const color = colorOf(items)
    // P4 몸 보완 20
    let p4 = 14
    const chipHits = []
    if (chips.length) {
      p4 = 10
      for (const c of chips) {
        const r = chipRules(c, f, ctx.buildLevel, ctx.boneType)
        p4 += 3 * r.plus.length - 3 * r.minus
        if (r.plus.length) chipHits.push({ chip: c, plus: r.plus })
      }
    }
    // 체형 기본 규칙: 점수에 쓰는 보완 칩을 하나라도 고르면 칩이 이기고 건너뛴다(2026-12-17)
    let bodyHit = null
    if (!chips.length) {
      const b = bodyDefault(ctx.boneType, f.bottom)
      p4 += b.delta
      bodyHit = b.text
    }
    p4 = Math.max(0, Math.min(20, p4))
    // 새로 넣은 옷은 점수에 넣지 않는다(2026-12-17, 설명 줄에만 쓴다)
    const fresh = items.find((g) => isNew(g, now))
    return { items, score: p1 + p2 + color.score + p4, p2, p3: color.score, color, chipHits, fresh, bodyHit }
  })
  const idsKey = (s) => SLOT_ORDER.map((slot) => s.items.find((g) => g.slot === slot)?.garmentId ?? 0)
  const cmpIds = (x, y) => x.reduce((r, v, i) => r || v - y[i], 0)
  scored.sort((a, b) => b.score - a.score || b.p2 - a.p2 || b.p3 - a.p3 || cmpIds(idsKey(a), idsKey(b)))
  // 서로 2자리 이상 다른 것만 3개(5-4). 1~2개면 있는 만큼. 1자리만 다른 코디로 채우지 않는다.
  const bySlot = (s) => Object.fromEntries(s.items.map((g) => [g.slot, g.garmentId]))
  const diff = (a, b) => SLOT_ORDER.filter((slot) => bySlot(a)[slot] !== bySlot(b)[slot]).length
  const chosen = []
  for (const s of scored) {
    if (chosen.length >= 3) break
    if (chosen.every((x) => diff(x, s) >= 2)) chosen.push(s)
  }
  return { chosen, dropped, noOuter, rainBootsWorn: rainBoots.length > 0, sit }
}

const diurnalText = (w) => (w.maxC - w.minC >= 10 ? ' · 일교차가 커서 벗기 쉬운 겉옷' : '')

// session: 상황 · 날짜 · 보완 칩. options.weather: GET /weather와 같은 모양(없으면 경우 C). options.excludedIds: 이번엔 뺀 옷(최대 2벌).
// options.avatar: 체형을 모르면 모자란 정보 문구. 돌려주는 값: { fits, notes, carry, avoid, excluded, dropOk, rainBootsWorn, weather }
// 체형 기본 규칙(B안, 내부 결정 2026-12-17). Engine.bodyDefault · BODY_RULE과 같은 값
const BODY_RULE = {
  STRAIGHT: ['스트레이트 체형 → 정핏 하의', '스트레이트 체형 → 오버핏 피함'],
  WAVE: ['웨이브 체형 → 적당히 슬림한 하의', '웨이브 체형 → 지나친 오버핏 피함'],
  NATURAL: ['내추럴 체형 → 여유 있는 하의', '내추럴 체형 → 딱 붙는 슬림 하의 피함'],
}
function bodyDefault(boneType, bottom) {
  const fit = bottom?.attrs?.fit
  if (!BODY_RULE[boneType] || !fit) return { delta: 0, text: null }
  const delta = boneType === 'STRAIGHT' ? (fit === 'REGULAR' ? 2 : fit === 'WIDE' ? -2 : 0)
    : boneType === 'WAVE' ? (fit === 'SLIM' ? 2 : fit === 'WIDE' ? -2 : 0)
    : (fit === 'WIDE' ? 2 : fit === 'SLIM' ? -2 : 0)
  return { delta, text: delta ? BODY_RULE[boneType][delta > 0 ? 0 : 1] : null }
}

// 체형은 1-8 화면에 보인 값을 쓴다(2026-12-17): 고르거나 고친 값, 그대로 넘긴 사진 분석값 모두. UNKNOWN · DEFAULT는 쓰지 않는다. 백엔드 SessionController.boneType과 같은 기준.
function confirmedBone(avatar) {
  const bone = avatar?.body?.boneType ?? avatar?.boneType ?? null
  if (!bone || bone === 'UNKNOWN' || avatar?.valueSources?.boneType === 'DEFAULT') return null
  return bone
}

export function recommendForSession(session, owned, { weather = null, excludedIds = [], avatar = null } = {}) {
  const now = Date.now()
  const w = weather
  const wcase = weatherCase(w)
  const month = Number(String(session.targetDate ?? '').slice(5, 7)) || new Date().getMonth() + 1
  const [season, layers] = w?.source === 'SEASON' ? [w.season, w.layers] : seasonOfMonth(month)
  const avg = dayAverage(w)
  const band = wcase === 'C' ? null : bandOf(avg)
  const situation = SITUATION_RULE[session.situationCode] ? session.situationCode : 'DAILY'
  const chips = (session.concernChips ?? []).map((c) => `${c.part}:${c.direction}`).filter((c) => CHIP_LABEL[c] && !isTipOnly(c))
  const body = avatar?.body ?? {}
  const ctx = { w, case: wcase, band, layers, rainDay: isRainDay(w), heavyRain: isHeavyRain(w), situation, chips, owned, now,
    heightCm: body.heightCm, buildLevel: body.buildLevel, boneType: confirmedBone(avatar) }
  const { chosen, dropped, noOuter, rainBootsWorn, sit } = runEngine(ctx, excludedIds)

  // 근거 칩 3개(날씨 · 상황 · 보완 또는 색)와 [왜 이 코디예요?] 줄(날씨 · 상황 · 보완 · 색 · 옷장 순). 숫자 점수는 넣지 않는다.
  const weatherChip = wcase === 'C' ? `${season} · ${layers}단 겹쳐 입기` : ctx.rainDay ? `${rainText(w)} 대비` : `${Math.round(avg)}° · ${band.chip}`
  const weatherLine = () => {
    if (wcase === 'C') return `${month}월 ${season} → ${layers}단 겹쳐 입기`
    const lines = [`${wcase === 'B' ? '평년 ' : ''}하루 평균 ${Math.round(avg)}° → ${band.label}${diurnalText(w)}`]
    if (ctx.rainDay) lines.push(`${rainText(w)} → 흰 신발 · 스웨이드는 빼고 골랐어요`)
    if (rainBootsWorn) lines.push('큰비라 내 레인부츠를 신겼어요')
    return lines.join(' · ')
  }
  const fits = chosen.map((s, i) => {
    const hit = s.chipHits[0]
    const why = [
      { kind: '날씨', text: weatherLine() },
      { kind: '상황', text: `${sit.label} → ${sit.line}` },
      ...s.chipHits.map((h) => ({ kind: '보완', text: `${CHIP_LABEL[h.chip]} → ${h.plus.join(' · ')}` })),
      ...(s.bodyHit ? [{ kind: '체형', text: s.bodyHit }] : []),
      { kind: '색', text: s.color.line },
      { kind: '옷장', text: s.fresh ? `새로 넣은 ${garmentName(s.fresh)}${objectParticle(garmentName(s.fresh))} 넣었어요` : `내 옷 ${owned.length}벌 중에서 골랐어요` },
    ]
    return {
      fitId: `F${i + 1}`,
      rank: i + 1,
      items: [...s.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)).map((g) => ({ ...garmentView(g), name: garmentName(g) })),
      reasons: [weatherChip, `${sit.label} · ${sit.chip}`, hit ? CHIP_LABEL[hit.chip] : s.color.chip],
      why,
    }
  })

  // 모자란 정보는 숨기지 않는다(result-sharing.md 2장)
  const notes = []
  if (wcase === 'C') notes.push('지역이 없어 계절 기준으로 골랐어요')
  const bone = confirmedBone(avatar)
  if (chips.length && (!bone || bone === 'UNKNOWN')) notes.push('체형을 몰라 공통 규칙으로 골랐어요')
  if (noOuter) notes.push('옷장에 겉옷이 없어 겉옷 없이 골랐어요')

  // 챙기세요(2-1): 우산 · 장화(A) · 목도리 · 장갑(A·B). 경우 C는 카드 없음. 최대 3개
  const carry = []
  if (wcase !== 'C') {
    const minText = `${wcase === 'B' ? '평년 ' : ''}최저 ${w.minC}°`
    if (needsUmbrella(w)) carry.push({ code: 'UMBRELLA', label: '우산', condition: rainText(w) })
    if (ctx.heavyRain && !rainBootsWorn) carry.push({ code: 'RAIN_BOOTS', label: '장화', condition: `${rainText(w)} · 큰비` })
    if (w.minC <= 5) carry.push({ code: 'SCARF', label: '목도리', condition: minText })
    if (w.minC <= 0) carry.push({ code: 'GLOVES', label: '장갑', condition: minText })
  }

  // 피하는 게 좋아요(5-1): 이번에 뺀 내 옷(날씨 → 상황 순) + 상황 피할 차림. 최대 3개
  const best = fits[0]
  const seen = new Set()
  const avoid = dropped
    .sort((a, b) => a.order - b.order)
    .filter((d) => {
      if (seen.has(d.g.garmentId)) return false
      seen.add(d.g.garmentId)
      return true
    })
    .map((d) => ({ garmentId: d.g.garmentId, label: garmentName(d.g), reason: d.reason, instead: best?.items.find((g) => g.slot === d.g.slot)?.name ?? null }))
  if (SITUATION_AVOID[situation] && !dropped.some((d) => d.order === 1)) avoid.push({ garmentId: null, label: SITUATION_AVOID[situation], reason: `${sit.label} 자리에서는 피하는 게 좋아요`, instead: null })

  // 이번엔 빼기 미리 계산(2-2): 이 옷을 빼도 3개 이상 남는지. 2벌을 이미 뺐으면 계산하지 않는다.
  const shownIds = [...new Set(fits.flatMap((f) => f.items.map((g) => g.garmentId)))]
  const dropOk = {}
  if (excludedIds.length < 2) for (const id of shownIds) dropOk[id] = runEngine(ctx, [...excludedIds, id]).chosen.length >= 3

  return {
    fits,
    notes,
    carry: carry.slice(0, 3),
    avoid: avoid.slice(0, 3),
    excluded: excludedIds.map((id) => owned.find((g) => g.garmentId === Number(id))).filter(Boolean).map((g) => ({ garmentId: g.garmentId, slot: g.slot, name: garmentName(g) })),
    dropOk,
    rainBootsWorn,
    weather: w && { source: w.source, minC: w.minC ?? null, maxC: w.maxC ?? null, precipitationProbability: w.precipitationProbability ?? null, precipitationMm: w.precipitationMm ?? null, snowfallCm: w.snowfallCm ?? null, season, layers },
  }
}
