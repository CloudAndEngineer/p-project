// 아바타 만들기 중의 값. 분석값(ai)과 지금 값(values)을 따로 두어 무엇을 고쳤는지 보여 주고 저장한다.
// 값 출처는 시안 v5의 배지 4가지: 기본값 · 사진 분석 · 수정함 · 확인 필요.
// Design Ref: §4.2 PUT /api/me/avatar(valueSources), docs/design/avatar.md 1-3(기본값·값 출처)
import { defaultHairLength } from '../../../shared/renderer/look.js'
import { AVERAGE_HEIGHT, isGender } from './options.js'

// 설명문 · 추천에 쓰는 값만 둔다(avatar.md 1-2-2). 얼굴형 · 눈 · 쌍꺼풀 · 눈썹 · 입 · 컷 · 펌 · 묶음 · 테 색 · 1-9 부위 보정은
// 2D 부품 그림에만 쓰던 값이라 2026-12-16에 저장 칸까지 지웠다(DB V5).
export const DEFAULT_VALUES = {
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  hairLength: null, // null = 성별 기본 길이
  bangs: 'NONE',
  hairColor: 'BLACK',
  glasses: 'NONE',
  gender: null, // 여성 · 남성 중 꼭 고른다(1-8). null = 아직 안 고름
  heightCm: null, // null = 성별 평균 키
  buildLevel: 'REGULAR',
  boneType: 'UNKNOWN',
}

// 저장할 때 출처를 남기는 항목
const SOURCE_KEYS = Object.keys(DEFAULT_VALUES)

// base: 사진을 지우거나 바꿀 때 되돌릴 분석 전 값
export const initialDraft = { values: DEFAULT_VALUES, base: DEFAULT_VALUES, ai: {}, touched: {}, check: {}, saved: {} }

const pick = (v, list) => (list.includes(v) ? v : undefined)

// 저장된 아바타를 고칠 때의 시작값. 저장할 때의 값 출처(saved)는 고치지 않은 항목에 그대로 남긴다.
export function draftFromAvatar(avatar) {
  if (!avatar?.parts) return initialDraft
  const p = avatar.parts, c = avatar.colors ?? {}, b = avatar.body ?? {}
  const hair = typeof p.hair === 'object' && p.hair ? p.hair : {}
  const values = {
    ...DEFAULT_VALUES,
    skinTone: c.skinTone ?? DEFAULT_VALUES.skinTone,
    personalColor: avatar.personalColor ?? DEFAULT_VALUES.personalColor,
    hairLength: hair.length ?? null,
    bangs: hair.bangs ?? 'NONE',
    hairColor: pick(c.hairColor, ['BLACK', 'DARK_BROWN', 'CHOCO', 'MOCHA', 'ASH_BROWN', 'MILKTEA', 'WINE', 'RED_BROWN', 'PINK_BROWN', 'BLUE_BLACK', 'ASH_BEIGE', 'ORANGE_BROWN', 'BLONDE', 'LAVENDER', 'SILVER']) ?? 'BLACK',
    glasses: pick(p.glasses, ['ROUND', 'SQUARE', 'HORN', 'RIMLESS']) ?? 'NONE',
    gender: isGender(avatar.gender) ? avatar.gender : null,
    heightCm: b.heightCm ?? null,
    buildLevel: b.buildLevel ?? 'REGULAR',
    boneType: b.boneType ?? 'UNKNOWN',
  }
  return { ...initialDraft, values, base: values, saved: avatar.valueSources ?? {} }
}

// 사진 종류마다 분석이 채우는 값(avatar.md 1-2-2). 성별 · 키는 사진으로 추정하지 않는다.
export const PHOTO_KEYS = {
  face: ['skinTone', 'personalColor', 'hairLength', 'hairColor', 'bangs', 'glasses'],
  body: ['buildLevel', 'boneType'],
}

// 그 사진의 분석값을 지운다. 사용자가 고친 값은 그대로 두고, 나머지는 분석 전 값으로 돌린다.
function clearAi(draft, kind) {
  const values = { ...draft.values }, ai = { ...draft.ai }, check = { ...draft.check }
  for (const k of PHOTO_KEYS[kind]) {
    if (k in ai && !draft.touched[k]) values[k] = draft.base[k]
    delete ai[k]
    delete check[k]
  }
  return { ...draft, values, ai, check }
}

export function draftReducer(draft, action) {
  switch (action.type) {
    case 'ai': {
      // 분석값은 아직 고치지 않은 항목에만 넣는다. 같은 종류의 지난 사진 값은 먼저 지운다. check: "확인 필요"로 보일 항목
      const clean = clearAi(draft, action.kind)
      const values = { ...clean.values }
      for (const [k, v] of Object.entries(action.values)) if (!draft.touched[k]) values[k] = v
      const check = { ...clean.check }
      for (const k of action.check ?? []) check[k] = true
      return { ...clean, values, ai: { ...clean.ai, ...action.values }, check }
    }
    case 'clearAi':
      return clearAi(draft, action.kind)
    case 'set': {
      const touched = { ...draft.touched }
      for (const k of Object.keys(action.values)) touched[k] = true
      return { ...draft, values: { ...draft.values, ...action.values }, touched }
    }
    case 'load':
      return action.draft
    default:
      return draft
  }
}

// 사진으로 정하기 어려워 분석이 잘 끝나도 늘 "확인 필요"로 두는 값. 체격 · 체형은 판정 기준이 아직 검증되지 않았다(avatar.md 1-2-1 마).
const ALWAYS_CHECK = ['personalColor', 'buildLevel', 'boneType']

// AI: 사진 분석 그대로 · EDITED: 사용자가 고르거나 확인함 · CHECK: 확인 필요 · DEFAULT: 기본값
export function sourceOf(draft, key) {
  if (draft.touched[key]) return 'EDITED'
  if (key in draft.ai) {
    if (draft.values[key] !== draft.ai[key]) return 'EDITED'
    return draft.check[key] || ALWAYS_CHECK.includes(key) ? 'CHECK' : 'AI'
  }
  const saved = draft.saved?.[key]
  if (saved === 'USER') return 'EDITED'
  return saved ?? 'DEFAULT'
}

// 분석값을 바꾸지 않고 그대로 다시 고른 경우("맞아요"). 저장 코드는 EDITED로 같고 배지 문구만 다르다.
export const isConfirmed = (draft, key) => Boolean(draft.touched[key]) && key in draft.ai && draft.values[key] === draft.ai[key]

// 키: 직접 고친 값, 없으면 성별 평균. 성별도 없으면 null(아직 정할 수 없음)
export const effectiveHeight = (v) => v.heightCm ?? AVERAGE_HEIGHT[v.gender] ?? null
export const heightText = (v) => (effectiveHeight(v) ? `${effectiveHeight(v)}cm` : '미입력')

// 예전 버전이 이 기기에 남긴 값 중 지금 쓰지 않는 칸(얼굴형 등)은 버린다
// 여성 · 남성이 아닌 성별 값은 아직 안 고른 것으로 본다
const withGender = (v) => ({ ...v, gender: isGender(v.gender) ? v.gender : null })
const pickKnown = (v) => Object.fromEntries(Object.keys(DEFAULT_VALUES).map((k) => [k, v[k]]))

// 이어 하기(F-16): 이 기기에 남긴 값 → 만들기 중의 값. 사진 · 분석 중간값은 남기지 않는다(avatar.md 1-3).
export function draftFromSaved(saved) {
  return {
    ...initialDraft,
    values: withGender(pickKnown({ ...DEFAULT_VALUES, ...saved?.values })),
    ai: saved?.ai ?? {},
    touched: saved?.touched ?? {},
    check: saved?.check ?? {},
  }
}

export function toPayload(draft) {
  const v = draft.values
  const gender = isGender(v.gender) ? v.gender : null
  return {
    parts: {
      glasses: v.glasses,
      hair: { length: v.hairLength ?? defaultHairLength(gender), bangs: v.bangs },
    },
    colors: { skinTone: v.skinTone, hairColor: v.hairColor },
    personalColor: v.personalColor,
    gender,
    body: { heightCm: effectiveHeight(v), buildLevel: v.buildLevel, boneType: v.boneType },
    valueSources: Object.fromEntries(SOURCE_KEYS.map((k) => [k, sourceOf(draft, k)])),
    assetVersion: 'v5',
  }
}
