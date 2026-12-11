// 아바타 만들기 중의 값. 분석값(ai)과 지금 값(values)을 따로 두어 무엇을 고쳤는지 보여 주고 저장한다.
// Design Ref: §4.2 PUT /api/me/avatar(valueSources), docs/design/avatar.md 1-3(기본값·값 출처)

export const DEFAULT_VALUES = {
  faceShape: 'OVAL',
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  heightCm: 165,
  buildLevel: 'REGULAR',
  boneType: 'UNKNOWN',
  adjustments: { head: 0, shoulder: 0, arm: 0, waist: 0 },
}

export const initialDraft = { values: DEFAULT_VALUES, ai: {}, touched: {}, saved: {} }

// 저장된 아바타를 고칠 때의 시작값. 저장할 때의 값 출처(saved)는 고치지 않은 항목에 그대로 남긴다.
export function draftFromAvatar(avatar) {
  if (!avatar?.parts) return initialDraft
  const b = avatar.body ?? {}
  const values = {
    faceShape: avatar.parts.faceShape ?? DEFAULT_VALUES.faceShape,
    skinTone: avatar.colors?.skinTone ?? DEFAULT_VALUES.skinTone,
    personalColor: avatar.personalColor ?? DEFAULT_VALUES.personalColor,
    heightCm: b.heightCm ?? DEFAULT_VALUES.heightCm,
    buildLevel: b.buildLevel ?? DEFAULT_VALUES.buildLevel,
    boneType: b.boneType ?? DEFAULT_VALUES.boneType,
    adjustments: { ...DEFAULT_VALUES.adjustments, ...b.adjustments },
  }
  return { values, ai: {}, touched: {}, saved: avatar.valueSources ?? {} }
}

export function draftReducer(draft, action) {
  switch (action.type) {
    case 'ai': {
      // 분석값은 아직 고치지 않은 항목에만 넣는다.
      const values = { ...draft.values }
      for (const [k, v] of Object.entries(action.values)) if (!draft.touched[k]) values[k] = v
      return { ...draft, values, ai: { ...draft.ai, ...action.values } }
    }
    case 'set':
      return { ...draft, values: { ...draft.values, [action.key]: action.value }, touched: { ...draft.touched, [action.key]: true } }
    case 'adjust': {
      const adjustments = { ...draft.values.adjustments, [action.part]: action.value }
      return { ...draft, values: { ...draft.values, adjustments }, touched: { ...draft.touched, adjustments: true } }
    }
    case 'clearAdjustments':
      return { ...draft, values: { ...draft.values, adjustments: DEFAULT_VALUES.adjustments } }
    default:
      return draft
  }
}

// AI: 분석값 그대로 · EDITED: 분석값을 고침 · USER: 직접 고름 · DEFAULT: 기본값
export function sourceOf(draft, key) {
  const hasAi = key in draft.ai
  if (hasAi) return draft.values[key] === draft.ai[key] ? 'AI' : 'EDITED'
  if (draft.touched[key]) return 'USER'
  return draft.saved?.[key] ?? 'DEFAULT'
}

export const toLook = (v) => ({ faceShape: v.faceShape, skinTone: v.skinTone, heightCm: v.heightCm, buildLevel: v.buildLevel, adjustments: v.adjustments })

// 얼굴 부품(눈·눈썹·입·헤어·안경)과 머리색은 부품 에셋이 나오기 전까지 기본값으로 저장한다(Q-24).
export function toPayload(draft) {
  const v = draft.values
  const keys = ['faceShape', 'skinTone', 'personalColor', 'heightCm', 'buildLevel', 'boneType', 'adjustments']
  return {
    parts: { faceShape: v.faceShape, eyes: 'EYE_01', eyebrows: 'BROW_01', mouth: 'MOUTH_01', hairStyle: 'HAIR_01', glasses: 'NONE' },
    colors: { skinTone: v.skinTone, hairColor: 'BLACK' },
    personalColor: v.personalColor,
    gender: null,
    body: { heightCm: v.heightCm, buildLevel: v.buildLevel, boneType: v.boneType, adjustments: v.adjustments },
    valueSources: Object.fromEntries(keys.map((k) => [k, sourceOf(draft, k)])),
    assetVersion: 'v1',
  }
}
