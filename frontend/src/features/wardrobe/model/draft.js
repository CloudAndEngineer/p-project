// 등록 중인 옷(사진에서 찾은 옷 한 벌)의 값과 판단 규칙. 화면에 보이지 않는 기준은 시안 "옷장 등록 설계 규칙"을 따른다.
// 확신(conf): 0.6 이상 그대로 · 0.4~0.6 "확인 필요" 질문 · 0.4 미만 모름(기본 모양)  — 7번
// 필수 속성 = 종류 · 대표색. 종류를 모르면(0.4 미만) 답해야 저장, 대표색은 색 확인(R3)에서 항상 확인 — 4번
// 저장 대상(내 옷 · 구매 후보)은 등록 화면에 들어온 버튼이 정한다. 스크린샷인지로 정하지 않는다.
import { attrLabel, attrsOfType, cellOf, nearestCell, typeLabel, typeOf, typesOfSlot, GARMENT_TYPES, SLOTS } from '../../../shared/model/garments.js'

export const SURE = 0.6
export const UNSURE = 0.4
export const MAX_ASKS = 2

// 사진에서 찾은 옷 → 등록 초안
export function draftOf(found, photo) {
  const cell = nearestCell(found.color.hex)
  const t = found.type ? typeOf(found.type) : null
  return {
    id: found.id,
    photoId: photo.id,
    on: found.on,
    tooSmall: found.tooSmall,
    slot: found.slot,
    type: found.type,
    typeConf: found.typeConf,
    typeUser: false,
    attrs: found.attrs ?? {}, // { key: { v, conf, user? } }
    color: { photoHex: found.color.hex, hex: found.color.hex, base: cell.base, step: cell.step, name: cell.name, neutral: cell.neutral, source: 'photo', checked: false },
    color2: found.color.hex2 ?? null,
    crop: found.crop,
    box: found.box,
    screenshot: photo.screenshot,
    // 계절 · 격식: 종류의 기본값으로 채우고, 사용자가 고치면 그 값을 쓴다
    seasons: t?.seasons ?? [],
    seasonsUser: false,
    formality: t?.formality ?? null,
    formalityUser: false,
    lowQuality: photo.quality.blur || photo.quality.dark,
    via: found.via,
  }
}

// ── 빠르게 넣기(사진 없이) ─────────────────────────────────────────────
// 목록과 기본색 · 색은 model/quick.js. 사진 · 분석이 없으므로 아는 값은 종류 · 색 · 정해 둔 모양뿐이다.
// 계절 · 격식은 종류의 기본값(recommendation.md W5 · 3-1), 나머지 모양은 템플릿 기본 모양을 쓰고
// 출처를 DEFAULT로 남긴다(분석한 값처럼 보이지 않게). 저장 뒤 옷장 [수정]에서 고칠 수 있다.
//  - preset: Q1 품목마다 정해 둔 모양(예: 와이드 청바지 = fit WIDE) → 출처 DEFAULT
//  - picked: Q2에서 사용자가 고른 기장 · 핏 → 출처 USER
// id: Q1은 품목 id(quick-jeans), Q2는 순번(quick-make-1)
export function quickDraft(typeCode, color, id, { preset = {}, picked = {}, label = null } = {}) {
  const t = typeOf(typeCode)
  const attrs = {}
  for (const [k, v] of Object.entries(preset)) attrs[k] = { v, conf: 1, preset: true }
  for (const [k, v] of Object.entries(picked)) if (v) attrs[k] = { v, conf: 1, user: v }
  return {
    id, photoId: null, quick: true, quickLabel: label, on: true, tooSmall: false,
    slot: t.slot, type: t.code, typeConf: 1, typeUser: true, attrs,
    color, color2: null, crop: null, box: null, screenshot: false,
    seasons: t.seasons, seasonsUser: false, formality: t.formality, formalityUser: false,
    lowQuality: false, via: 'quick',
  }
}
export function quickBlocker(items) {
  if (!items.filter((i) => !i.savedId).length) return '가지고 있는 옷을 하나 이상 체크해 주세요'
  return null
}

// ── 색(R3) ─────────────────────────────────────────────────────────
export const colorFromCell = (cell, source) => ({ hex: cell.hex, base: cell.base, step: cell.step, name: cell.name, neutral: cell.neutral, source, checked: true })
export function stepColor(color, dir) {
  const cell = cellOf(color.base, Math.max(-2, Math.min(2, color.step + dir)))
  return { ...color, ...colorFromCell(cell, 'step'), photoHex: color.photoHex }
}
export const canStep = (color, dir) => (dir < 0 ? color.step > -2 : color.step < 2)

// ── 속성(R4) ───────────────────────────────────────────────────────
const known = (a) => a && (a.user != null || a.conf >= SURE)
export const valueOf = (a) => (a?.user != null ? a.user : a?.conf >= UNSURE ? a.v : null)

export function typeKnown(item) {
  return Boolean(item.type) && (item.typeUser || item.typeConf >= UNSURE)
}

// 확인 필요 질문(옷마다 최대 2개, 확신이 낮은 순). 종류를 모르면 그 질문이 먼저이고 꼭 답해야 한다.
export function asksOf(item) {
  const asks = []
  if (!item.typeUser && (!item.type || item.typeConf < SURE)) {
    const pool = item.slot ? typesOfSlot(item.slot) : GARMENT_TYPES
    if (!item.type || item.typeConf < UNSURE) {
      asks.push({ key: 'type', required: true, conf: item.typeConf ?? 0, text: item.slot ? `어떤 ${SLOTS.find((s) => s.code === item.slot)?.label}인가요?` : '어떤 옷인가요?', options: pool.map((t) => [t.code, t.label]) })
    } else {
      const alts = pool.filter((t) => t.code !== item.type).slice(0, 2)
      asks.push({ key: 'type', required: false, conf: item.typeConf, text: `${typeLabel(item.type)} 맞나요?`, options: [[item.type, typeLabel(item.type)], ...alts.map((t) => [t.code, t.label]), ['UNKNOWN', '잘 모르겠어요']] })
    }
  }
  if (item.type) {
    for (const spec of attrsOfType(item.type)) {
      const a = item.attrs[spec.key]
      if (!a || a.user != null || a.conf >= SURE || a.conf < UNSURE) continue
      const alts = spec.options.filter(([c]) => c !== a.v).slice(0, 1)
      asks.push({ key: spec.key, required: false, conf: a.conf, text: `${spec.label}이 ${attrLabel(spec.key, a.v)} 맞나요?`, options: [[a.v, attrLabel(spec.key, a.v)], ...alts, ['UNKNOWN', '잘 모르겠어요']] })
    }
  }
  return asks.sort((p, q) => (q.required ? 1 : 0) - (p.required ? 1 : 0) || p.conf - q.conf).slice(0, MAX_ASKS)
}

// 모름(0.4 미만)인 형태 속성 → 기본 모양으로 그린다
export function unknownOf(item) {
  if (!item.type) return []
  return attrsOfType(item.type)
    .filter((s) => valueOf(item.attrs[s.key]) == null && !(item.attrs[s.key]?.conf >= UNSURE))
    .map((s) => s.label)
}

// 요약 한 줄: 색 · 종류 · 확인된 속성만(설계 시안 R4)
export function summaryOf(item) {
  const parts = [`${item.color.name} ${item.type ? typeLabel(item.type) : '옷'}`]
  if (item.type) for (const s of attrsOfType(item.type)) if (known(item.attrs[s.key])) parts.push(attrLabel(s.key, valueOf(item.attrs[s.key])))
  return parts.join(' · ')
}

// 그릴 값(확인되지 않은 값은 기본 모양)
export function drawnAttrs(item) {
  const out = {}
  if (item.type) for (const s of attrsOfType(item.type)) {
    const v = valueOf(item.attrs[s.key])
    if (v != null) out[s.key] = v
  }
  return out
}

export function answer(item, key, value) {
  if (key === 'type') {
    if (value === 'UNKNOWN') return { ...item, typeConf: Math.max(item.typeConf, UNSURE), typeUser: true }
    const t = typeOf(value)
    return {
      ...item, type: value, slot: t.slot, typeUser: true, attrs: keepAttrs(item.attrs, value),
      // 고치지 않은 계절 · 격식은 새 종류의 기본값을 따른다
      seasons: item.seasonsUser ? item.seasons : t.seasons,
      formality: item.formalityUser ? item.formality : t.formality,
    }
  }
  const a = item.attrs[key] ?? { v: value, conf: 0 }
  // 잘 모르겠어요 = 모름(기본 모양)
  const next = value === 'UNKNOWN' ? { ...a, user: null, conf: 0 } : { ...a, user: value }
  return { ...item, attrs: { ...item.attrs, [key]: next } }
}

// 종류를 바꾸면 그 종류에 없는 속성은 버린다
function keepAttrs(attrs, type) {
  const keys = new Set(attrsOfType(type).map((s) => s.key))
  return Object.fromEntries(Object.entries(attrs).filter(([k]) => keys.has(k)))
}

// 계절 · 격식 고치기(옷 정보 수정)
export function setSeason(item, code) {
  const has = item.seasons.includes(code)
  const next = ['SPRING', 'SUMMER', 'FALL', 'WINTER'].filter((c) => (c === code ? !has : item.seasons.includes(c)))
  return { ...item, seasons: next, seasonsUser: true }
}
export const setFormality = (item, n) => ({ ...item, formality: n, formalityUser: true })

// 저장할 수 있는지. target: mine(내 옷) · wish(구매 후보)
export function blockerOf(items, target) {
  const on = items.filter((i) => i.on && !i.savedId)
  if (!on.length) return '넣을 옷을 하나 이상 골라 주세요'
  if (on.some((i) => !typeKnown(i))) return '종류를 골라 주세요'
  if (on.some((i) => !i.seasons.length)) return '계절을 하나 이상 골라 주세요'
  if (target === 'wish' && on.some((i) => !i.crop)) return '구매 후보는 상품 사진이 있어야 저장할 수 있어요'
  return null
}

// clientRef: 같은 옷을 다시 보내도 서버가 한 번만 저장하게 하는 값(실패한 옷만 다시 저장할 때)
export function toPayload(item, target, clientRef) {
  const attrs = drawnAttrs(item)
  const attrSources = Object.fromEntries(Object.keys(attrs).map((k) => [k, item.attrs[k]?.user != null ? 'USER' : item.quick ? 'DEFAULT' : 'AI']))
  const { photoHex: _p, checked: _c, ...color } = item.color
  // 고치지 않은 계절 · 격식: 사진 흐름은 분석(AI) 기본값, 빠르게 넣기는 종류 기본값(DEFAULT)
  const auto = item.quick ? 'DEFAULT' : 'AI'
  return {
    owner: target,
    clientRef,
    type: item.type,
    typeSource: item.typeUser ? 'USER' : 'AI',
    color,
    color2: item.color2,
    attrs,
    attrSources,
    seasons: item.seasons,
    seasonsSource: item.seasonsUser ? 'USER' : auto,
    formality: item.formality,
    formalitySource: item.formalityUser ? 'USER' : auto,
    needsCheck: asksOf(item).length > 0,
    entry: item.quick ? 'QUICK' : 'PHOTO',
    image: item.crop,
  }
}

// ── 겹치는 옷(R5, 설계 규칙 11번) ─────────────────────────────────────
// 사진 특징값(임베딩) 비교는 분류 모델이 없어 빼고, 색 칸 + 알려진 속성만 본다.
// "거의 같아요"는 같은 색 + 비교한 속성이 2개 이상 모두 같을 때만. 나머지 겹침은 "비슷해요"(알림만).
const COMPARE = ['sleeve', 'neck', 'collar', 'length', 'fit', 'pattern', 'print', 'material']
export function duplicateOf(item, owned) {
  const mine = drawnAttrs(item)
  let best = null
  for (const g of owned.filter((x) => x.type === item.type)) {
    const gCell = g.color?.base ? g.color : nearestCell(g.colorHex)
    const sameColor = (g.color?.name ?? g.colorName) === item.color.name
    const nearColor = gCell.base === item.color.base && Math.abs(gCell.step - item.color.step) <= 1
    if (!sameColor && !nearColor) continue
    const rows = [{ label: '색', a: item.color.name, b: g.color?.name ?? g.colorName, m: sameColor ? '=' : '≈' }]
    let same = 0, diff = 0
    for (const key of COMPARE) {
      const spec = attrsOfType(item.type).find((s) => s.key === key)
      if (!spec) continue
      const a = mine[key], b = g.attrs?.[key]
      if (a == null || b == null) rows.push({ label: spec.label, a: a ? attrLabel(key, a) : '?', b: b ? attrLabel(key, b) : '?', m: '?' })
      else if (a === b) {
        same++
        rows.push({ label: spec.label, a: attrLabel(key, a), b: attrLabel(key, b), m: '=' })
      } else {
        diff++
        rows.push({ label: spec.label, a: attrLabel(key, a), b: attrLabel(key, b), m: '≠' })
      }
    }
    if (diff > 2) continue
    const level = sameColor && diff === 0 && same >= 2 ? 'same' : 'similar'
    const score = (level === 'same' ? 10 : 0) + (sameColor ? 3 : 0) + same - diff
    if (!best || score > best.score) best = { level, other: g, rows, score, diffs: rows.filter((r) => r.m === '≠').map((r) => r.label) }
  }
  return best
}

export const garmentTitle = (g) => `${g.color?.name ?? g.colorName ?? ''} ${typeLabel(g.type)}`.trim()

// 옷장 카드 아래 속성 한 줄
export function attrLineOf(g) {
  const parts = [typeLabel(g.type), g.color?.name ?? g.colorName]
  for (const s of attrsOfType(g.type)) if (g.attrs?.[s.key]) parts.push(attrLabel(s.key, g.attrs[s.key]))
  return parts.filter(Boolean).join(' · ')
}
