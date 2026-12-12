// 아바타 만들기 중의 값. 분석값(ai)과 지금 값(values)을 따로 두어 무엇을 고쳤는지 보여 주고 저장한다.
// 값 출처는 시안 v5의 배지 4가지: 기본값 · 사진 분석 · 수정함 · 확인 필요.
// Design Ref: §4.2 PUT /api/me/avatar(valueSources), docs/design/avatar.md 1-3(기본값·값 출처)
import { defaultHairLength, normalizeLook } from '../../../shared/renderer/look.js'
import { AVERAGE_HEIGHT } from './options.js'

export const DEFAULT_VALUES = {
  faceShape: 'OVAL',
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  hairLength: null, // null = 성별 기본 길이
  hairCut: 'BASIC',
  hairPerm: 'STRAIGHT',
  hairTie: 'DOWN',
  bangs: 'NONE',
  hairColor: 'BLACK',
  eyes: 'DEFAULT',
  lid: 'SINGLE',
  brows: 'DEFAULT',
  mouth: 'MEDIUM',
  glasses: 'NONE',
  glassesColor: 'BLACK',
  gender: 'NONE',
  heightCm: null, // null = 성별 평균 키
  buildLevel: 'REGULAR',
  boneType: 'UNKNOWN',
  adjustments: {},
}

// 저장할 때 출처를 남기는 항목
const SOURCE_KEYS = ['faceShape', 'skinTone', 'personalColor', 'hairLength', 'hairCut', 'hairPerm', 'hairTie', 'bangs', 'hairColor', 'eyes', 'lid', 'brows', 'mouth', 'glasses', 'gender', 'heightCm', 'buildLevel', 'boneType', 'adjustments']

export const initialDraft = { values: DEFAULT_VALUES, ai: {}, touched: {}, check: {}, saved: {} }

const pick = (v, list) => (list.includes(v) ? v : undefined)

// 저장된 아바타를 고칠 때의 시작값. 저장할 때의 값 출처(saved)는 고치지 않은 항목에 그대로 남긴다.
export function draftFromAvatar(avatar) {
  if (!avatar?.parts) return initialDraft
  const p = avatar.parts, c = avatar.colors ?? {}, b = avatar.body ?? {}
  const hair = typeof p.hair === 'object' && p.hair ? p.hair : {}
  const values = {
    ...DEFAULT_VALUES,
    faceShape: p.faceShape ?? DEFAULT_VALUES.faceShape,
    skinTone: c.skinTone ?? DEFAULT_VALUES.skinTone,
    personalColor: avatar.personalColor ?? DEFAULT_VALUES.personalColor,
    hairLength: hair.length ?? null,
    hairCut: hair.cut ?? 'BASIC',
    hairPerm: hair.perm ?? 'STRAIGHT',
    hairTie: hair.tie ?? 'DOWN',
    bangs: hair.bangs ?? 'NONE',
    hairColor: pick(c.hairColor, ['BLACK', 'DARK_BROWN', 'CHOCO', 'MOCHA', 'ASH_BROWN', 'MILKTEA', 'WINE', 'RED_BROWN', 'PINK_BROWN', 'BLUE_BLACK', 'ASH_BEIGE', 'ORANGE_BROWN', 'BLONDE', 'LAVENDER', 'SILVER']) ?? 'BLACK',
    eyes: pick(p.eyes, ['ROUND', 'LONG', 'UP', 'DOWN']) ?? 'DEFAULT',
    lid: pick(p.lid, ['DOUBLE', 'SINGLE']) ?? 'SINGLE',
    brows: pick(p.eyebrows, ['STRAIGHT', 'ARCH', 'THICK', 'THIN']) ?? 'DEFAULT',
    mouth: pick(p.mouth, ['SMALL', 'MEDIUM', 'FULL']) ?? 'MEDIUM',
    glasses: pick(p.glasses, ['ROUND', 'SQUARE', 'HORN', 'RIMLESS']) ?? 'NONE',
    glassesColor: c.glassesColor ?? 'BLACK',
    gender: avatar.gender ?? 'NONE',
    heightCm: b.heightCm ?? null,
    buildLevel: b.buildLevel ?? 'REGULAR',
    boneType: b.boneType ?? 'UNKNOWN',
    adjustments: Object.fromEntries(Object.entries(b.adjustments ?? {}).filter(([, n]) => n)),
  }
  return { ...initialDraft, values, saved: avatar.valueSources ?? {} }
}

export function draftReducer(draft, action) {
  switch (action.type) {
    case 'ai': {
      // 분석값은 아직 고치지 않은 항목에만 넣는다. check: "확인 필요"로 보일 항목
      const values = { ...draft.values }
      for (const [k, v] of Object.entries(action.values)) if (!draft.touched[k]) values[k] = v
      const check = { ...draft.check }
      for (const k of action.check ?? []) check[k] = true
      return { ...draft, values, ai: { ...draft.ai, ...action.values }, check }
    }
    case 'set': {
      const values = { ...draft.values, ...action.values }
      const touched = { ...draft.touched }
      for (const k of Object.keys(action.values)) touched[k] = true
      return { ...draft, values, touched }
    }
    case 'adjust': {
      const adjustments = { ...draft.values.adjustments }
      if (action.value) adjustments[action.part] = action.value
      else delete adjustments[action.part]
      return { ...draft, values: { ...draft.values, adjustments }, touched: { ...draft.touched, adjustments: true } }
    }
    case 'clearAdjustments':
      return { ...draft, values: { ...draft.values, adjustments: {} } }
    case 'resetBody':
      // 몸 결과의 [건너뛰기]: 입력하지 않음 · 168 · 보통 · 체형 모름
      return {
        ...draft,
        values: { ...draft.values, gender: 'NONE', heightCm: null, buildLevel: 'REGULAR', boneType: 'UNKNOWN' },
        touched: { ...draft.touched, gender: false, heightCm: false, buildLevel: false, boneType: false },
        ai: Object.fromEntries(Object.entries(draft.ai).filter(([k]) => !['buildLevel', 'boneType'].includes(k))),
      }
    default:
      return draft
  }
}

// AI: 사진 분석 그대로 · EDITED: 수정함 · CHECK: 확인 필요 · DEFAULT: 기본값
export function sourceOf(draft, key) {
  if (draft.touched[key]) return 'EDITED'
  if (key in draft.ai) {
    if (draft.values[key] !== draft.ai[key]) return 'EDITED'
    // 퍼스널 컬러는 사진으로 정하기 어려워 늘 확인 필요로 둔다.
    return draft.check[key] || key === 'personalColor' ? 'CHECK' : 'AI'
  }
  const saved = draft.saved?.[key]
  if (saved === 'USER') return 'EDITED'
  return saved ?? 'DEFAULT'
}

export const effectiveHeight = (v) => v.heightCm ?? AVERAGE_HEIGHT[v.gender] ?? AVERAGE_HEIGHT.NONE

// 지금 값 → 렌더러 look
export function toLook(v) {
  return normalizeLook({
    gender: v.gender === 'NONE' ? null : v.gender,
    faceShape: v.faceShape,
    skinTone: v.skinTone,
    personalColor: v.personalColor,
    hair: { length: v.hairLength, cut: v.hairCut, perm: v.hairPerm, tie: v.hairTie, bangs: v.bangs },
    hairColor: v.hairColor,
    eyes: v.eyes,
    lid: v.lid,
    brows: v.brows,
    mouth: v.mouth,
    glasses: v.glasses,
    glassesColor: v.glassesColor,
    heightCm: effectiveHeight(v),
    buildLevel: v.buildLevel,
    boneType: v.boneType,
    adjustments: v.adjustments,
  })
}

// 완성 화면의 "기본값으로 만든 항목"
export const DEFAULT_ITEMS = [
  { key: 'faceShape', label: '얼굴형', where: { step: 'editor', tab: 'face' } },
  { key: 'skinTone', label: '피부톤', where: { step: 'editor', tab: 'face' } },
  { key: 'hairLength', label: '머리 길이', where: { step: 'editor', tab: 'hair' } },
  { key: 'hairColor', label: '머리색', where: { step: 'editor', tab: 'hair' } },
  { key: 'glasses', label: '안경', where: { step: 'editor', tab: 'deco' } },
  { key: 'heightCm', label: '키', where: { step: 'body' } },
  { key: 'buildLevel', label: '체격', where: { step: 'body' } },
  { key: 'boneType', label: '체형', where: { step: 'body' } },
]
export const defaultItems = (draft) => DEFAULT_ITEMS.filter((i) => sourceOf(draft, i.key) === 'DEFAULT')

export function toPayload(draft) {
  const v = draft.values
  return {
    parts: {
      faceShape: v.faceShape,
      eyes: v.eyes,
      lid: v.lid,
      eyebrows: v.brows,
      mouth: v.mouth,
      glasses: v.glasses,
      hair: { length: v.hairLength ?? defaultHairLength(v.gender === 'NONE' ? null : v.gender), cut: v.hairCut, perm: v.hairPerm, tie: v.hairTie, bangs: v.bangs },
    },
    colors: { skinTone: v.skinTone, hairColor: v.hairColor, glassesColor: v.glassesColor },
    personalColor: v.personalColor,
    gender: v.gender === 'NONE' ? null : v.gender,
    body: { heightCm: effectiveHeight(v), buildLevel: v.buildLevel, boneType: v.boneType, adjustments: v.adjustments },
    valueSources: Object.fromEntries(SOURCE_KEYS.map((k) => [k, sourceOf(draft, k)])),
    assetVersion: 'v5',
  }
}
