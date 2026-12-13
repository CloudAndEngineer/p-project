// 아바타 선택값(look) → 그림에 쓰는 값. 저장 형식은 설계 문서 4.2 PUT /api/me/avatar의 코드값이다.
// 색·체형 수치는 디자인 시안 "FitMe 아바타 생성 v5"(AvatarFig2)를 따른다.
// Design Ref: docs/design/avatar.md 1-5(피부톤), 1-7(키 140~200 배율, 부위 보정 −1·0·+1)

// 피부톤 호수 → 색. 22호·27호 이상은 예전 아바타를 그리려고 남겨 둔다(v5 선택지에는 없다).
export const SKIN_HEX = {
  SHADE_13: '#F6E2D3',
  SHADE_15: '#F1D6C1',
  SHADE_17: '#ECCBB0',
  SHADE_19: '#E3BC9C',
  SHADE_21: '#D9AD8A',
  SHADE_22: '#D1A480',
  SHADE_23: '#C99A76',
  SHADE_25: '#AD7F5C',
  SHADE_27_PLUS: '#9A6E4E',
  UNKNOWN: '#E0B896',
}

export const HAIR_HEX = {
  BLACK: '#1E1B19',
  DARK_BROWN: '#352720',
  CHOCO: '#4E3426',
  MOCHA: '#6A4A3A',
  ASH_BROWN: '#6B6158',
  MILKTEA: '#9A7858',
  WINE: '#5E1A2A',
  RED_BROWN: '#6E2F22',
  PINK_BROWN: '#9A6A66',
  BLUE_BLACK: '#1A2030',
  ASH_BEIGE: '#A89A86',
  ORANGE_BROWN: '#A8592A',
  BLONDE: '#E3CF98',
  LAVENDER: '#A593C4',
  SILVER: '#C7C9CC',
}

export const FRAME_HEX = { BLACK: '#1F1D1A', BROWN: '#7A5236', GOLD: '#C8A23C', SILVER: '#9EA3A8' }

// 퍼스널 컬러 → 볼터치·입술 색(참고용).
export const PERSONAL_COLOR_TINT = {
  SPRING_WARM: { blush: '#F28A6C', lip: '#E39A86' },
  SUMMER_COOL: { blush: '#E6A2B4', lip: '#E284A8' },
  AUTUMN_WARM: { blush: '#C8704F', lip: '#A6402F' },
  WINTER_COOL: { blush: '#B4416E', lip: '#B01A32' },
  UNKNOWN: { blush: '#F0A3A0', lip: '#CF6F6A' },
}

export const DEFAULT_HAIR = { length: null, cut: 'BASIC', perm: 'STRAIGHT', tie: 'DOWN', bangs: 'NONE' }

export const DEFAULT_LOOK = {
  gender: null,
  faceShape: 'OVAL',
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  hair: DEFAULT_HAIR,
  hairColor: 'BLACK',
  eyes: 'DEFAULT',
  lid: 'SINGLE',
  brows: 'DEFAULT',
  mouth: 'MEDIUM',
  glasses: 'NONE',
  glassesColor: 'BLACK',
  heightCm: null,
  buildLevel: 'REGULAR',
  boneType: 'UNKNOWN',
  adjustments: {},
}

// 성별을 입력하지 않았을 때의 머리 길이 기본값: 여성 어깨선, 남성 귀 위, 입력하지 않음 턱선.
export const defaultHairLength = (gender) => (gender === 'FEMALE' ? 'SHOULDER' : gender === 'MALE' ? 'ABOVE_EAR' : 'CHIN')

export function normalizeLook(look = {}) {
  return {
    ...DEFAULT_LOOK,
    ...look,
    hair: { ...DEFAULT_HAIR, ...look.hair },
    adjustments: { ...look.adjustments },
  }
}

// 어깨·허리·골반 너비(시안 단위). 성별을 입력하지 않으면 중간형이다. REF는 배율 1의 기준.
const GENDER_BASE = { FEMALE: [60, 42, 58], MALE: [70, 50, 54] }
const MID_BASE = [66, 47, 57]
const REF = [64, 46, 56]
const BUILD = { SLIM: [-3, -5, -3, -1.5], REGULAR: [0, 0, 0, 0], VOLUME: [3, 10, 7, 2.5], MUSCULAR: [6, 2, 0, 2] }
const FRAME = { STRAIGHT: [2, 1, 0], WAVE: [-2, -3, 4], NATURAL: [5, 0, 1] }
const NECK_W = { FEMALE: 9.5, MALE: 12 }

// 키 140cm → 0.92, 175cm → 1.00, 200cm → 1.06. 머리 크기는 그대로 두고 몸통·다리만 늘인다.
export function heightScale(heightCm) {
  if (!heightCm) return 1
  const cm = Math.min(200, Math.max(140, heightCm)) // avatar.md 1-7: 140~200cm
  return 1 + ((cm - 175) / 35) * 0.08
}

// 몸을 그릴 때 쓰는 배율. 체격·골격·부위 보정은 너비로, 다리 길이 보정은 다리 길이로 바꾼다.
export function lookScales(look = {}) {
  const l = normalizeLook(look)
  // avatar.md 1-7: 부위 보정 −1·0·+1, 범위 밖은 끝값
  const a = (k) => Math.max(-1, Math.min(1, Number(l.adjustments[k] ?? 0) || 0))
  const base = GENDER_BASE[l.gender] ?? MID_BASE
  const bd = BUILD[l.buildLevel] ?? BUILD.REGULAR
  const fr = FRAME[l.boneType] ?? [0, 0, 0]
  const S = base[0] + bd[0] + fr[0] + 8 * a('shoulder')
  const W = base[1] + bd[1] + fr[1] + 7 * a('waist')
  const H = base[2] + bd[2] + fr[2] + 7 * a('hip')
  const limb = bd[3]
  const upper = ((S / REF[0]) * 0.6 + (W / REF[1]) * 0.4) * (1 + 0.012 * (limb + 2.5 * a('arm')))
  const lower = ((H / REF[2]) * 0.7 + (W / REF[1]) * 0.3) * (1 + 0.012 * (limb + 3 * a('thigh')))
  return {
    look: l,
    skin: SKIN_HEX[l.skinTone] ?? SKIN_HEX.SHADE_21,
    sy: heightScale(l.heightCm),
    upper,
    lower,
    neck: (1 + (upper - 1) * 0.5) * ((NECK_W[l.gender] ?? 10.8) / 10.8),
    head: 1 + 0.05 * a('head'),
    leg: 1 + 0.06 * a('leg'),
  }
}

// 저장된 아바타(GET /api/me/avatar 응답) → 렌더러 look. 예전 기본 착장 아바타(preset)는 기본 모습으로 그린다.
export function lookFromAvatar(avatar) {
  if (!avatar?.parts) return DEFAULT_LOOK
  const p = avatar.parts
  const b = avatar.body ?? {}
  return normalizeLook({
    gender: avatar.gender ?? null,
    faceShape: p.faceShape,
    skinTone: avatar.colors?.skinTone,
    personalColor: avatar.personalColor ?? 'UNKNOWN',
    hair: typeof p.hair === 'object' && p.hair ? p.hair : undefined,
    hairColor: HAIR_HEX[avatar.colors?.hairColor] ? avatar.colors.hairColor : 'BLACK',
    eyes: p.eyes ?? 'DEFAULT',
    lid: p.lid ?? 'SINGLE',
    brows: p.eyebrows ?? 'DEFAULT',
    mouth: p.mouth ?? 'MEDIUM',
    glasses: p.glasses ?? 'NONE',
    glassesColor: avatar.colors?.glassesColor ?? 'BLACK',
    heightCm: b.heightCm ?? null,
    buildLevel: b.buildLevel,
    boneType: b.boneType,
    adjustments: b.adjustments,
  })
}
