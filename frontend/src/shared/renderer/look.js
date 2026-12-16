// 아바타 값(look)과 칩에 쓰는 색. 저장 형식은 설계 문서 4.2 PUT /api/me/avatar의 코드값이다.
// 2D 부품 그림은 2026-12-16에 뺐다. look은 화면에 사람(내 모델 · 예시 모델)을 보일지 정하는 데 쓴다(FitAvatar).
// Design Ref: docs/design/avatar.md 1-2-2(값 분류), 1-5(피부톤)

// 피부톤 호수 → 칩 색. 22호·27호 이상은 예전에 저장한 값을 읽으려고 남겨 둔다(v5 선택지에는 없다).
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

// 퍼스널 컬러 칩의 색(참고용).
export const PERSONAL_COLOR_TINT = {
  SPRING_WARM: { blush: '#F28A6C', lip: '#E39A86' },
  SUMMER_COOL: { blush: '#E6A2B4', lip: '#E284A8' },
  AUTUMN_WARM: { blush: '#C8704F', lip: '#A6402F' },
  WINTER_COOL: { blush: '#B4416E', lip: '#B01A32' },
  UNKNOWN: { blush: '#F0A3A0', lip: '#CF6F6A' },
}

export const DEFAULT_LOOK = {
  gender: null,
  skinTone: 'SHADE_21',
  personalColor: 'UNKNOWN',
  hair: { length: null, bangs: 'NONE' },
  hairColor: 'BLACK',
  glasses: 'NONE',
  heightCm: null,
  buildLevel: 'REGULAR',
  boneType: 'UNKNOWN',
}

// 성별을 입력하지 않았을 때의 머리 길이 기본값: 여성 어깨선, 남성 귀 위, 입력하지 않음 턱선.
export const defaultHairLength = (gender) => (gender === 'FEMALE' ? 'SHOULDER' : gender === 'MALE' ? 'ABOVE_EAR' : 'CHIN')

// 저장된 아바타(GET /api/me/avatar 응답) → look. 아바타가 없어도 객체를 돌려준다(그래도 예시 모델을 보인다).
export function lookFromAvatar(avatar) {
  if (!avatar?.parts) return DEFAULT_LOOK
  const p = avatar.parts
  const b = avatar.body ?? {}
  return {
    ...DEFAULT_LOOK,
    gender: avatar.gender ?? null,
    skinTone: avatar.colors?.skinTone ?? DEFAULT_LOOK.skinTone,
    personalColor: avatar.personalColor ?? 'UNKNOWN',
    hair: { ...DEFAULT_LOOK.hair, ...(typeof p.hair === 'object' && p.hair ? p.hair : {}) },
    hairColor: HAIR_HEX[avatar.colors?.hairColor] ? avatar.colors.hairColor : 'BLACK',
    glasses: p.glasses ?? 'NONE',
    heightCm: b.heightCm ?? null,
    buildLevel: b.buildLevel ?? DEFAULT_LOOK.buildLevel,
    boneType: b.boneType ?? DEFAULT_LOOK.boneType,
  }
}
