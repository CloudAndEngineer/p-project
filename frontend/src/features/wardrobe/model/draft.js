// 등록 중인 옷(사진에서 찾은 옷 · 빠르게 넣은 옷 한 벌)의 값과 판단 규칙. 화면에 보이지 않는 기준값은 예시다(wardrobe.md 1장 머리말).
// 확신(conf): 0.6 이상 그대로 · 0.4~0.6 확인 필요 질문 · 0.4 미만 모름(기본 모양) — wardrobe.md 1-7
// 필수 속성 = 종류 · 대표색. 종류를 모르면(0.4 미만) 답해야 저장, 대표색은 R3에서 항상 확인 — 1-4
// 주인(내 옷 · 갖고 싶은 옷)은 묻지 않고 스크린샷인지로 정한다 — 1-3-1
import { attrLabel, attrsOfType, cellOf, nearestCell, typeLabel, typeOf, typesOfSlot, GARMENT_TYPES } from '../../../shared/model/garments.js'
import { GROUP_CHOICES, groupChoice, groupOf } from './kinds.js'

export const SURE = 0.6
export const UNSURE = 0.4
export const MAX_ASKS = 2
// 상의 구간에서 찾은 조각이 될 수 있는 분류(상의 위에 걸친 아우터, 상의 구간에서 시작하는 원피스)
const TOP_LIKE = ['TOP', 'OUTER', 'ONEPIECE']
// 큰 종류 목록. 사진에서 찾은 분류(slotFound)가 있으면 그 분류의 묶음만 보여 준다. [큰 종류 다시 고르기] 뒤에도 같다.
export function groupChoicesOf(item) {
  const found = 'slotFound' in item ? item.slotFound : item.slot
  return GROUP_CHOICES.filter((g) => !found || (found === 'TOP' ? TOP_LIKE.includes(g.slot) : g.slot === found))
}

// 계절 · 격식(R4 [수정]). 구매 고민 화면과 같은 이름이지만 기능끼리 import하지 않으려고 따로 둔다.
export const SEASONS = [
  { code: 'SPRING', label: '봄' },
  { code: 'SUMMER', label: '여름' },
  { code: 'FALL', label: '가을' },
  { code: 'WINTER', label: '겨울' },
]
export const FORMALITY = ['', '편한', '캐주얼', '깔끔한', '단정한', '격식'] // 1~5

// 품질 표시(흐림 · 어두움)가 있으면 확신을 한 단계 낮춘다 — 1-7
const downgrade = (conf) => (conf == null ? conf : conf >= SURE ? 0.5 : conf >= UNSURE ? 0.35 : conf)

// 사진에서 찾은 옷 → 등록 초안
export function draftOf(found, photo) {
  const cell = nearestCell(found.color.hex)
  const t = found.type ? typeOf(found.type) : null
  const low = Boolean(photo.quality.blur || photo.quality.dark)
  const attrs = Object.fromEntries(Object.entries(found.attrs ?? {}).map(([k, a]) => [k, low ? { ...a, conf: downgrade(a.conf) } : a]))
  return {
    id: found.id,
    photoId: photo.id,
    owner: 'mine',
    on: found.on,
    tooSmall: found.tooSmall,
    slot: found.slot,
    type: found.type,
    aiType: found.type, // 질문 문구는 처음 짐작한 값으로 만든다(답한 뒤에도 같은 질문을 접어 둔다)
    typeConf: low ? downgrade(found.typeConf) : found.typeConf,
    typeUser: false,
    attrs, // { key: { v, conf, user?, answered? } }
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
    lowQuality: low,
    via: found.via,
  }
}

// 다시 찍기 시트(1-4): 형태 속성 절반 이상이 0.4 미만 그리고 품질 표시가 있음
export function needsRetake(item) {
  if (!item.lowQuality || item.tooSmall) return false
  const specs = item.type ? attrsOfType(item.type) : []
  if (!specs.length) return true
  const unknown = specs.filter((s) => !(item.attrs[s.key]?.conf >= UNSURE)).length
  return unknown * 2 >= specs.length
}

// ── 빠르게 넣기(사진 없이) ─────────────────────────────────────────────
// 아는 값은 종류 · 색 · 정해 둔 모양뿐이다. 계절 · 격식은 종류의 기본값, 나머지 모양은 템플릿 기본 모양이고
// 출처를 DEFAULT로 남긴다(분석한 값처럼 보이지 않게). 저장 값은 source: quick, crop: null — wardrobe.md 1-16
//  - preset: Q1 품목마다 정해 둔 모양(예: 와이드 청바지 = fit WIDE) → 출처 DEFAULT
//  - picked: Q2에서 사용자가 고른 기장 · 핏 → 출처 USER
export function quickDraft(typeCode, color, id, { preset = {}, picked = {}, label = null } = {}) {
  const t = typeOf(typeCode)
  const attrs = {}
  for (const [k, v] of Object.entries(preset)) attrs[k] = { v, conf: 1, preset: true }
  for (const [k, v] of Object.entries(picked)) if (v) attrs[k] = { v, conf: 1, user: v }
  return {
    id, photoId: null, quick: true, quickLabel: label, owner: 'mine', on: true, tooSmall: false,
    slot: t.slot, type: t.code, aiType: t.code, typeConf: 1, typeUser: true, attrs,
    color, color2: null, crop: null, box: null, screenshot: false,
    seasons: t.seasons, seasonsUser: false, formality: t.formality, formalityUser: false,
    lowQuality: false, via: 'quick', askKeys: [],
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

// 받침에 따라 이/가(예: "소매가", "넥라인이", "허리 높이가")
export function subjectJosa(word) {
  const c = word.charCodeAt(word.length - 1)
  if (c < 0xac00 || c > 0xd7a3) return `${word}이`
  return (c - 0xac00) % 28 ? `${word}이` : `${word}가`
}

// 질문마다 왜 묻는지 한 줄(wardrobe.md R4: 허리 높이 → "키 · 다리 길어 보이게". 나머지는 같은 형식으로 둔 문구)
export const ASK_REASON = {
  type: '코디를 고를 때 가장 먼저 보는 값이에요',
  neck: '얼굴 · 상체 균형 코디에 써요',
  length: '상의 · 하의 비율 코디에 써요',
  fit: '체형을 살리는 코디에 써요',
  rise: '키 · 다리 길어 보이게 코디에 써요',
}

// 확인 필요 질문(옷마다 최대 2개, 확신이 낮은 순, 종류 질문이 먼저). 처음 정한 목록을 askKeys로 고정한다(R4).
function initialAsks(item) {
  const asks = []
  if (!item.typeUser && (!item.type || item.typeConf < SURE)) asks.push({ key: 'type', required: !item.type || item.typeConf < UNSURE, conf: item.typeConf ?? 0 })
  if (item.type) {
    for (const spec of attrsOfType(item.type)) {
      const a = item.attrs[spec.key]
      if (!a || a.user != null || a.conf >= SURE || a.conf < UNSURE) continue
      asks.push({ key: spec.key, required: false, conf: a.conf })
    }
  }
  return asks.sort((p, q) => (q.required ? 1 : 0) - (p.required ? 1 : 0) || p.conf - q.conf).slice(0, MAX_ASKS).map((q) => q.key)
}

// R4에 들어올 때 한 번: 질문 목록을 고정한다(답해도 3번째 질문이 올라오지 않는다)
export const fixAsks = (item) => (item.askKeys ? item : { ...item, askKeys: initialAsks(item) })

const answeredOf = (item, key) => (key === 'type' ? item.typeUser : Boolean(item.attrs[key]?.answered || item.attrs[key]?.user != null))

// 고정한 질문 목록 → 화면에 그릴 질문. answered면 접는다.
export function questionsOf(item) {
  const keys = item.askKeys ?? initialAsks(item)
  return keys.map((key) => {
    if (key === 'type') {
      const pool = item.slot ? typesOfSlot(item.slot) : GARMENT_TYPES
      const guess = item.aiType
      const required = !guess || (item.typeConf ?? 0) < UNSURE
      if (required) {
        // 꼭 고르는 종류는 두 단계: ① 큰 종류 8개(티 · 셔츠 · 니트·후드 · 바지 · 스커트 · 원피스 · 겉옷 · 신발) → ② 그 안의 세부 종류.
        // 사진에서 상의 구간을 찾았으면 ①은 상의 · 아우터 · 원피스 묶음만 보여 준다(겉옷을 걸친 사진은 안의 옷과 한 조각으로 잘린다).
        // [큰 종류 다시 고르기]로 ①로 돌아갈 수 있다. 묶음이 이미 정해졌으면 ②부터 보여 준다.
        const group = item.group ?? groupOf(item.type)
        if (!group) {
          const topFound = ('slotFound' in item ? item.slotFound : item.slot) === 'TOP'
          return { key, step: 'group', answerKey: 'group', required, answered: answeredOf(item, key), text: topFound ? '상의 · 아우터 · 원피스 중 무엇인가요?' : '어떤 옷인가요?', options: groupChoicesOf(item).map((g) => [g.code, g.label]) }
        }
        const choice = groupChoice(group)
        return { key, step: 'type', required, answered: answeredOf(item, key), text: `어떤 ${choice.label}인가요?`, options: choice.variants.map((v) => [v.code, v.label]) }
      }
      const alts = pool.filter((t) => t.code !== guess).slice(0, 2)
      return { key, required, answered: answeredOf(item, key), text: `${typeLabel(guess)} 맞나요?`, options: [[guess, typeLabel(guess)], ...alts.map((t) => [t.code, t.label]), ['UNKNOWN', '잘 모르겠어요']] }
    }
    const spec = attrsOfType(item.type).find((s) => s.key === key)
    const a = item.attrs[key]
    if (!spec || !a) return null
    const alts = spec.options.filter(([c]) => c !== a.v).slice(0, 1)
    return { key, required: false, answered: answeredOf(item, key), text: `${subjectJosa(spec.label)} ${attrLabel(key, a.v)} 맞나요?`, options: [[a.v, attrLabel(key, a.v)], ...alts, ['UNKNOWN', '잘 모르겠어요']] }
  }).filter(Boolean)
}
export const pendingOf = (item) => questionsOf(item).filter((q) => !q.answered)
// 예전 이름(옷장 상세의 needsCheck 등)
export const asksOf = pendingOf

// 모름(0.4 미만)인 형태 속성 → 기본 모양으로 그린다
export function unknownOf(item) {
  if (!item.type) return []
  return attrsOfType(item.type)
    .filter((s) => valueOf(item.attrs[s.key]) == null && !(item.attrs[s.key]?.conf >= UNSURE))
    .map((s) => s.label)
}

// 요약 줄의 속성 조각(색 · 종류 다음). 확인된 값만, 답한 질문은 ✓ — R4
export function summaryAttrs(item) {
  const out = []
  if (!item.type) return out
  for (const s of attrsOfType(item.type)) {
    const a = item.attrs[s.key]
    if (known(a)) out.push({ key: s.key, label: attrLabel(s.key, valueOf(a)), checked: (item.askKeys ?? []).includes(s.key) && a.user != null })
  }
  return out
}
export function summaryOf(item) {
  return [`${item.color.name} ${item.type ? typeLabel(item.type) : '옷'}`, ...summaryAttrs(item).map((p) => p.label)].join(' · ')
}

// [수정]에 미리 골라 둘 값: 확인된 값(0.6 이상 · 사용자 답)만. 답을 기다리는 속성은 넣지 않는다 — R4
export function editValues(item) {
  const out = {}
  for (const [k, a] of Object.entries(item.attrs)) if (known(a)) out[k] = valueOf(a)
  return out
}

// 그릴 값(확인되지 않은 0.4~0.6 값은 그 값, 0.4 미만은 기본 모양)
export function drawnAttrs(item) {
  const out = {}
  if (item.type) for (const s of attrsOfType(item.type)) {
    const v = valueOf(item.attrs[s.key])
    if (v != null) out[s.key] = v
  }
  return out
}

export function answer(item, key, value) {
  // 종류 고르기 ① 큰 종류(묶음). null이면 묶음을 다시 고른다. 묶음에서 분류(slot)가 정해진다
  // slotFound: 사진에서 처음 잡힌 분류(다시 골라도 바뀌지 않는다)
  if (key === 'group') {
    const g = groupChoice(value)
    return { ...item, group: g?.code ?? null, slot: g?.slot ?? null, slotUser: value != null, slotFound: 'slotFound' in item ? item.slotFound : (item.slot ?? null), type: null, typeUser: false }
  }
  if (key === 'type') {
    if (value === 'UNKNOWN') return { ...item, typeConf: Math.max(item.typeConf ?? 0, UNSURE), typeUser: true }
    const t = typeOf(value)
    return {
      ...item, type: value, group: t.group, slot: t.slot, typeUser: true, attrs: keepAttrs(item.attrs, value),
      // 고치지 않은 계절 · 격식은 새 종류의 기본값을 따른다
      seasons: item.seasonsUser ? item.seasons : t.seasons,
      formality: item.formalityUser ? item.formality : t.formality,
    }
  }
  const a = item.attrs[key] ?? { v: value, conf: 0 }
  // 잘 모르겠어요 = 모름(기본 모양)
  const next = value === 'UNKNOWN' ? { ...a, user: null, conf: 0, answered: true } : { ...a, user: value, answered: true }
  return { ...item, attrs: { ...item.attrs, [key]: next } }
}

// 종류를 바꾸면 그 종류에 없는 속성은 버린다
function keepAttrs(attrs, type) {
  const keys = new Set(attrsOfType(type).map((s) => s.key))
  return Object.fromEntries(Object.entries(attrs).filter(([k]) => keys.has(k)))
}

// 계절 · 격식 고치기([수정])
export function setSeason(item, code) {
  const has = item.seasons.includes(code)
  const next = ['SPRING', 'SUMMER', 'FALL', 'WINTER'].filter((c) => (c === code ? !has : item.seasons.includes(c)))
  return { ...item, seasons: next, seasonsUser: true }
}
export const setFormality = (item, n) => ({ ...item, formality: n, formalityUser: true })

// 저장할 수 있는지
export function blockerOf(items) {
  const on = items.filter((i) => i.on && !i.savedId)
  if (!on.length) return '넣을 옷을 하나 이상 골라 주세요'
  if (on.some((i) => !typeKnown(i))) return '종류를 골라 주세요'
  if (on.some((i) => !i.seasons.length)) return '계절을 하나 이상 골라 주세요'
  return null
}

// clientRef: 같은 옷을 다시 보내도 서버가 한 번만 저장하게 하는 값(실패한 옷만 다시 저장할 때)
export function toPayload(item, clientRef) {
  const attrs = drawnAttrs(item)
  const attrSources = Object.fromEntries(Object.keys(attrs).map((k) => [k, item.attrs[k]?.user != null ? 'USER' : item.quick ? 'DEFAULT' : 'AI']))
  const { photoHex: _p, checked: _c, ...color } = item.color
  // 고치지 않은 계절 · 격식: 사진 흐름은 분석(AI) 기본값, 빠르게 넣기는 종류 기본값(DEFAULT)
  const auto = item.quick ? 'DEFAULT' : 'AI'
  return {
    owner: item.owner ?? 'mine',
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
    needsCheck: pendingOf(item).length > 0,
    entry: item.quick ? 'QUICK' : 'PHOTO',
    image: item.crop,
  }
}

// ── 겹치는 옷(R5, wardrobe.md 1-11) ─────────────────────────────────────
// 사진 특징값 비교는 분류 모델이 없어 빼고, 색 칸 + 알려진 속성만 본다.
// "거의 같아요" = 같은 색 + 비교한 속성 2개 이상 모두 같음. 빠르게 넣은 옷끼리는 같은 세부 종류 + 같은 색이면 "거의 같아요".
const COMPARE = ['neck', 'length', 'fit', 'rise']
export function duplicateOf(item, list) {
  const mine = drawnAttrs(item)
  let best = null
  for (const g of list.filter((x) => x.type === item.type)) {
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
    const bothQuick = item.quick && g.entry === 'QUICK'
    const level = sameColor && diff === 0 && (same >= 2 || bothQuick) ? 'same' : 'similar'
    const score = (level === 'same' ? 10 : 0) + (sameColor ? 3 : 0) + same - diff
    if (!best || score > best.score) {
      best = {
        level, other: g, rows, score,
        sames: rows.filter((r) => r.m === '=').map((r) => (r.label === '색' ? `색 ${r.a}` : `${r.label} ${r.a}`)),
        diffs: rows.filter((r) => r.m === '≠' || r.m === '≈').map((r) => r.label),
      }
    }
  }
  return best
}

// 청바지의 기본 색(청바지색)은 종류 이름과 겹치므로 "청바지"로만 부른다(2026-12-17). 색 이름 자체는 바꾸지 않는다
export const garmentTitle = (g) => {
  const color = g.color?.name ?? g.colorName ?? ''
  if (g.type === 'DENIM' && color === '청바지색') return typeLabel(g.type)
  return `${color} ${typeLabel(g.type)}`.trim()
}

// 옷장 카드 아래 속성 한 줄
export function attrLineOf(g) {
  const parts = [typeLabel(g.type), g.color?.name ?? g.colorName]
  for (const s of attrsOfType(g.type)) if (g.attrs?.[s.key]) parts.push(attrLabel(s.key, g.attrs[s.key]))
  return parts.filter(Boolean).join(' · ')
}
