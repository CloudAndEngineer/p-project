// 아바타 편집 항목의 선택지. 코드는 설계 문서 4.2 PUT /api/me/avatar, 문구·순서는 디자인 시안 "FitMe 아바타 생성 v5"를 따른다.
// Design Ref: docs/design/avatar.md 1-2-2(값 분류), 1-5(피부톤), 1-6(퍼스널컬러), 1-7(체형)
import { HAIR_HEX, PERSONAL_COLOR_TINT, SKIN_HEX } from '../../../shared/renderer/look.js'

// 호수는 대략적인 밝기다.
export const SKIN_TONES = [
  { code: 'SHADE_13', label: '13호' },
  { code: 'SHADE_15', label: '15호' },
  { code: 'SHADE_17', label: '17호' },
  { code: 'SHADE_19', label: '19호' },
  { code: 'SHADE_21', label: '21호' },
  { code: 'SHADE_23', label: '23호' },
  { code: 'SHADE_25', label: '25호 이상' },
  { code: 'UNKNOWN', label: '잘 모르겠어요' },
].map((t) => ({ ...t, hex: t.code === 'UNKNOWN' ? null : SKIN_HEX[t.code] }))

export const PERSONAL_COLORS = [
  { code: 'SPRING_WARM', label: '봄웜' },
  { code: 'SUMMER_COOL', label: '여름쿨' },
  { code: 'AUTUMN_WARM', label: '가을웜' },
  { code: 'WINTER_COOL', label: '겨울쿨' },
  { code: 'UNKNOWN', label: '잘 모르겠어요' },
].map((p) => ({ ...p, ...PERSONAL_COLOR_TINT[p.code] }))

// ── 헤어
export const HAIR_LENGTHS = [
  { code: 'ABOVE_EAR', label: '귀 위', desc: '짧은 머리' },
  { code: 'BELOW_EAR', label: '귀 아래', desc: '' },
  { code: 'CHIN', label: '턱선', desc: '단발' },
  { code: 'SHOULDER', label: '어깨선', desc: '중단발' },
  { code: 'CHEST', label: '가슴선', desc: '긴 머리' },
]
export const BANGS = [
  { code: 'FULL', label: '풀뱅', desc: '일자 앞머리' },
  { code: 'CURTAIN', label: '커튼 뱅', desc: '양옆으로 갈라지는 앞머리' },
  { code: 'SEE_THROUGH', label: '시스루 뱅', desc: '숱이 적은 앞머리' },
  { code: 'NONE', label: '없음', desc: '이마 드러냄' },
]

const color = (code, label) => ({ code, label, hex: HAIR_HEX[code] })
export const HAIR_COLORS = [color('BLACK', '흑발'), color('DARK_BROWN', '흑갈색'), color('CHOCO', '초코 브라운'), color('MOCHA', '모카 브라운'), color('ASH_BROWN', '애쉬 브라운'), color('MILKTEA', '밀크티 브라운')]
export const MORE_HAIR_COLORS = [
  color('WINE', '와인'),
  color('RED_BROWN', '레드 브라운'),
  color('PINK_BROWN', '핑크 브라운'),
  color('BLUE_BLACK', '블루 블랙'),
  color('ASH_BEIGE', '애쉬 베이지'),
  color('ORANGE_BROWN', '오렌지 브라운'),
  color('BLONDE', '금발'),
  color('LAVENDER', '라벤더'),
  color('SILVER', '실버'),
]

export const GLASSES = [
  { code: 'NONE', label: '안 씀' },
  { code: 'ROUND', label: '둥근테' },
  { code: 'SQUARE', label: '사각테' },
  { code: 'HORN', label: '뿔테' },
  { code: 'RIMLESS', label: '무테' },
]

// ── 몸
// 성별은 사진으로 추정하지 않는다. 아바타 기본 몸과 평균 키에만 쓴다.
// MVP는 여성 · 남성 둘 중 하나를 꼭 고른다(2026-12-17). "입력하지 않음"은 post-MVP. 순서는 예시 모델 고르기와 같게 여성 → 남성.
export const GENDERS = [
  { code: 'FEMALE', label: '여성' },
  { code: 'MALE', label: '남성' },
]
// NONE: 아직 고르지 않았을 때(또는 예전에 "입력하지 않음"으로 저장한 아바타) 키 칸에 보일 평균
export const AVERAGE_HEIGHT = { FEMALE: 161, MALE: 175, NONE: 168 }
export const isGender = (v) => v === 'FEMALE' || v === 'MALE'

export const BUILD_LEVELS = [
  { code: 'SLIM', label: '마른 편' },
  { code: 'REGULAR', label: '보통' },
  { code: 'VOLUME', label: '통통한 편' },
  { code: 'MUSCULAR', label: '근육형' },
]

export const BONE_TYPES = [
  { code: 'STRAIGHT', label: '스트레이트', desc: '상체에 볼륨, 탄탄한 편' },
  { code: 'WAVE', label: '웨이브', desc: '하체에 볼륨, 곡선이 부드러운 편' },
  { code: 'NATURAL', label: '내추럴', desc: '뼈대가 크고 어깨가 반듯한 편' },
  { code: 'UNKNOWN', label: '잘 모르겠어요', desc: '고르기 어려우면 이걸로 둬요' },
]

export const HEIGHT_MIN = 140
export const HEIGHT_MAX = 200

export const labelOf = (list, code) => list.find((o) => o.code === code)?.label ?? ''
