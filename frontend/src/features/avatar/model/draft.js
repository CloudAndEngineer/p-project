// 아바타 만들기 중의 값. 사진은 참조로만 쓰고 값으로 바꾸지 않는다. 값은 모두 사용자가 고르거나 기본값이다.
// Design Ref: docs/PRD_v5.html 5-1(사진 4가지 경우), docs/design/avatar.md 1-2-2(묻는 값) · 1-3(기본값 · 값 출처)
import { defaultHairLength } from '../../../shared/renderer/look.js'
import { HAIR_COLORS, GLASSES, MORE_HAIR_COLORS, isGender } from './options.js'

export const DEFAULT_VALUES = {
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  hairLength: null, // null = 성별 기본 길이
  bangs: 'NONE',
  hairColor: 'BLACK',
  glasses: 'NONE',
  gender: null, // 꼭 고른다. 미리 골라 두지 않는다
  buildLevel: null, // null = 고르지 않음
  boneType: null,
}

// 얼굴 사진이 보여 주는 값. 얼굴 사진을 쓰면 묻지 않고, 1-10에서 직접 고친 머리카락 · 안경만 쓴다.
const FACE_KEYS = ['skinTone', 'hairLength', 'hairColor', 'bangs', 'glasses']
const BODY_KEYS = ['buildLevel', 'boneType']

// touched: 사용자가 고른 값 · fixed: 얼굴 사진이 있는데 1-10에서 직접 고친 값 · saved: 저장된 아바타의 값 출처
export const initialDraft = { values: DEFAULT_VALUES, touched: {}, fixed: {}, saved: {} }

const isChosen = (source) => source === 'EDITED' || source === 'USER'

// 저장된 아바타(/avatar/edit · 내 아바타)의 값. 예전에 사진 분석이나 기본값으로 저장된 체격 · 체형은 고르지 않은 것으로 본다.
export function draftFromAvatar(avatar) {
  if (!avatar?.parts) return initialDraft
  const p = avatar.parts, c = avatar.colors ?? {}, b = avatar.body ?? {}, saved = avatar.valueSources ?? {}
  const hair = typeof p.hair === 'object' && p.hair ? p.hair : {}
  const known = (list, v) => (list.some((o) => o.code === v) ? v : null)
  const values = {
    skinTone: c.skinTone ?? DEFAULT_VALUES.skinTone,
    personalColor: avatar.personalColor ?? DEFAULT_VALUES.personalColor,
    // 기본 길이로 저장된 값은 성별을 바꾸면 함께 바뀌게 비워 둔다
    hairLength: saved.hairLength === 'DEFAULT' ? null : (hair.length ?? null),
    bangs: hair.bangs ?? DEFAULT_VALUES.bangs,
    hairColor: known([...HAIR_COLORS, ...MORE_HAIR_COLORS], c.hairColor) ?? DEFAULT_VALUES.hairColor,
    glasses: known(GLASSES, p.glasses) ?? DEFAULT_VALUES.glasses,
    gender: isGender(avatar.gender) ? avatar.gender : null,
    buildLevel: isChosen(saved.buildLevel) ? (b.buildLevel ?? null) : null,
    boneType: isChosen(saved.boneType) ? (b.boneType ?? null) : null,
  }
  return { ...initialDraft, values, saved }
}

// 이어 하기(F-16): 이 기기에 남긴 값 중 사용자가 고른 것만 되살린다. 예전 버전이 사진에서 읽어 채운 값은 버린다.
export function draftFromSaved(saved) {
  const values = { ...DEFAULT_VALUES }, touched = {}
  for (const k of Object.keys(DEFAULT_VALUES)) {
    if (!saved?.touched?.[k]) continue
    values[k] = saved.values?.[k] ?? DEFAULT_VALUES[k]
    touched[k] = true
  }
  if (!isGender(values.gender)) values.gender = null
  return { ...initialDraft, values, touched }
}

export function draftReducer(draft, action) {
  switch (action.type) {
    case 'set': {
      const touched = { ...draft.touched }
      for (const k of Object.keys(action.values)) touched[k] = true
      return { ...draft, values: { ...draft.values, ...action.values }, touched }
    }
    case 'fix': {
      // 얼굴 사진이 있는데 직접 고친 값. 같은 칩을 다시 눌러 풀면(null) 사진대로 만든다.
      const fixed = { ...draft.fixed }, values = { ...draft.values }, touched = { ...draft.touched }
      for (const [k, v] of Object.entries(action.values)) {
        if (v == null) delete fixed[k]
        else {
          fixed[k] = true
          values[k] = v
          touched[k] = true
        }
      }
      return { ...draft, fixed, values, touched }
    }
    case 'clearFixed':
      return { ...draft, fixed: {} }
    case 'load':
      return action.draft
    default:
      return draft
  }
}

// 값 출처. photos: 이번에 쓰는 사진 { face, body }
// PHOTO: 사진 참고 · EDITED: 직접 고름 · DEFAULT: 기본값 · NONE: 고르지 않음
export function sourceOf(draft, key, photos) {
  if (photos?.face && FACE_KEYS.includes(key)) return draft.fixed[key] ? 'EDITED' : 'PHOTO'
  if (key === 'gender' || BODY_KEYS.includes(key)) return draft.values[key] ? 'EDITED' : 'NONE'
  if (draft.touched[key] || isChosen(draft.saved[key])) return 'EDITED'
  // 얼굴 사진으로 만들 때 함께 저장해 둔, 전에 고른 값
  if (draft.saved[key] === 'PHOTO' && draft.values[key] !== DEFAULT_VALUES[key]) return 'EDITED'
  return 'DEFAULT'
}

// FASHN 설명문에 넣을 값(PRD 5-1 표). 사진이 보여 주는 값과 고르지 않은 값은 넣지 않는다.
export function toModelValues(draft, photos) {
  const v = draft.values
  const out = { gender: v.gender }
  for (const k of FACE_KEYS) if (!photos.face || draft.fixed[k]) out[k] = k === 'hairLength' ? (v.hairLength ?? defaultHairLength(v.gender)) : v[k]
  if (!photos.body) for (const k of BODY_KEYS) if (v[k]) out[k] = v[k]
  return out
}

// 계정에 저장할 값. photos: 이번 아바타에 쓰는 사진. null이면 값만 저장하고 지금 아바타의 사진 기록은 그대로 둔다.
export function toPayload(draft, photos) {
  const v = draft.values
  const sources = {}, face = {}
  for (const k of FACE_KEYS) {
    const own = sourceOf(draft, k)
    const keep = !photos && draft.saved[k] === 'PHOTO' && !draft.touched[k]
    sources[k] = keep ? 'PHOTO' : sourceOf(draft, k, photos)
    // 사진으로 만든 부분은 값을 비운다. 전에 직접 고른 값이 있으면 다시 만들 때 쓰게 남긴다.
    face[k] = sources[k] === 'PHOTO' && own !== 'EDITED' ? null : v[k]
  }
  if (!face.hairLength && sources.hairLength !== 'PHOTO') face.hairLength = defaultHairLength(v.gender)
  for (const k of ['gender', ...BODY_KEYS, 'personalColor']) sources[k] = sourceOf(draft, k)
  if (photos ? photos.body : draft.saved.bodyPhoto) sources.bodyPhoto = 'PHOTO'
  return {
    parts: { glasses: face.glasses, hair: { length: face.hairLength, bangs: face.bangs } },
    colors: { skinTone: face.skinTone, hairColor: face.hairColor },
    personalColor: v.personalColor,
    gender: v.gender,
    body: { buildLevel: v.buildLevel, boneType: v.boneType },
    valueSources: sources,
    assetVersion: 'v5',
  }
}
