// 아바타 편집 항목의 선택지. 코드는 설계 문서 4.2 PUT /api/me/avatar, 문구·순서는 디자인 시안 "FitMe 아바타 생성 v5"를 따른다.
// Design Ref: docs/design/avatar.md 1-3(기본값·값 출처), 1-4(얼굴형), 1-5(피부톤), 1-6(퍼스널컬러), 1-7(체형·부위 보정)
import { FRAME_HEX, HAIR_HEX, PERSONAL_COLOR_TINT, SKIN_HEX } from '../../../shared/renderer/look.js'

export const FACE_SHAPES = [
  { code: 'OVAL', label: '계란형' },
  { code: 'ROUND', label: '둥근형' },
  { code: 'SQUARE', label: '각진형' },
  { code: 'LONG', label: '긴형' },
  { code: 'INVERTED_TRIANGLE', label: '역삼각형' },
]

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
const CUT_LABEL = { BASIC: '기본', CROP: '크롭컷', TWO_BLOCK: '투블럭', DANDY: '댄디컷', LEAF: '리프컷', LAYERED: '레이어드컷', HUSH: '허쉬컷' }
const CUTS_BY_LENGTH = {
  ABOVE_EAR: ['BASIC', 'CROP', 'TWO_BLOCK', 'DANDY'],
  BELOW_EAR: ['BASIC', 'DANDY', 'LEAF', 'TWO_BLOCK'],
  CHIN: ['BASIC', 'LAYERED', 'HUSH'],
  SHOULDER: ['BASIC', 'LAYERED', 'HUSH'],
  CHEST: ['BASIC', 'LAYERED', 'HUSH'],
}
export const cutsFor = (length) => (CUTS_BY_LENGTH[length] ?? []).map((code) => ({ code, label: CUT_LABEL[code] }))
export const cutLabel = (code) => CUT_LABEL[code] ?? ''

export const HAIR_PERMS = [
  { code: 'STRAIGHT', label: '생머리' },
  { code: 'C_CURL', label: 'C컬' },
  { code: 'S_CURL', label: 'S컬(웨이브)' },
  { code: 'HIPPIE', label: '히피펌' },
  { code: 'VOLUME', label: '볼륨펌(애즈·쉐도우)' },
]
export const HAIR_TIES = [
  { code: 'DOWN', label: '풀기' },
  { code: 'HALF', label: '반묶음' },
  { code: 'PONY', label: '포니테일' },
  { code: 'BUN', label: '번(똥머리)' },
]
// 어깨선부터 묶을 수 있다.
export const canTie = (length) => length === 'SHOULDER' || length === 'CHEST'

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

// ── 꾸미기(사진으로 분석하지 않는다)
export const EYES = [
  { code: 'ROUND', label: '둥근' },
  { code: 'LONG', label: '긴' },
  { code: 'UP', label: '올라간' },
  { code: 'DOWN', label: '처진' },
]
export const LIDS = [
  { code: 'DOUBLE', label: '있음' },
  { code: 'SINGLE', label: '없음' },
]
export const BROWS = [
  { code: 'STRAIGHT', label: '일자' },
  { code: 'ARCH', label: '아치' },
  { code: 'THICK', label: '진한' },
  { code: 'THIN', label: '연한' },
]
export const MOUTHS = [
  { code: 'SMALL', label: '작은' },
  { code: 'MEDIUM', label: '보통' },
  { code: 'FULL', label: '도톰한' },
]
export const GLASSES = [
  { code: 'NONE', label: '안 씀' },
  { code: 'ROUND', label: '둥근테' },
  { code: 'SQUARE', label: '사각테' },
  { code: 'HORN', label: '뿔테' },
  { code: 'RIMLESS', label: '무테' },
]
export const GLASSES_COLORS = [
  { code: 'BLACK', label: '검정' },
  { code: 'BROWN', label: '갈색' },
  { code: 'GOLD', label: '금색' },
  { code: 'SILVER', label: '은색' },
].map((c) => ({ ...c, hex: FRAME_HEX[c.code] }))

// ── 몸
// 성별은 사진으로 추정하지 않는다. 아바타 기본 몸과 평균 키에만 쓴다.
export const GENDERS = [
  { code: 'FEMALE', label: '여성' },
  { code: 'MALE', label: '남성' },
  { code: 'NONE', label: '입력하지 않음' },
]
export const AVERAGE_HEIGHT = { FEMALE: 161, MALE: 175, NONE: 168 }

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

// 내 몸과 다른 곳. 값은 −1(작게)·0·+1(크게)이고 체격·체형 위에 더한다.
// mark: 미리보기 판에서 부위를 빨갛게 표시할 위치(판 기준 %).
export const ADJUST_PARTS = [
  { key: 'head', label: '머리 크기', up: ['더 커요', '크게'], down: ['더 작아요', '작게'], mark: { left: '38%', top: '2%', width: '24%', height: '15%' } },
  { key: 'shoulder', label: '어깨', up: ['더 넓어요', '넓게'], down: ['더 좁아요', '좁게'], mark: { left: '27%', top: '18%', width: '46%', height: '8%' } },
  { key: 'arm', label: '팔뚝', up: ['더 굵어요', '굵게'], down: ['더 얇아요', '얇게'], mark: { left: '22%', top: '22%', width: '56%', height: '16%' } },
  { key: 'waist', label: '허리', sub: '배 포함 둘레', up: ['더 굵어요', '굵게'], down: ['더 얇아요', '얇게'], mark: { left: '33%', top: '33%', width: '34%', height: '10%' } },
  { key: 'hip', label: '골반·엉덩이', up: ['더 넓어요', '넓게'], down: ['더 좁아요', '좁게'], mark: { left: '30%', top: '44%', width: '40%', height: '9%' } },
  { key: 'thigh', label: '허벅지', up: ['더 굵어요', '굵게'], down: ['더 얇아요', '얇게'], mark: { left: '31%', top: '52%', width: '38%', height: '14%' } },
  { key: 'leg', label: '다리 길이', up: ['더 길어요', '길게'], down: ['더 짧아요', '짧게'], mark: { left: '33%', top: '52%', width: '34%', height: '44%' } },
]

export const HEIGHT_MIN = 140
export const HEIGHT_MAX = 200

export const labelOf = (list, code) => list.find((o) => o.code === code)?.label ?? ''

// 아바타를 만드는 동안 입히는 기본 옷: 흰 반팔 티 + 회색 바지 + 흰 스니커즈(시안 v5)
export const PLAIN_OUTFIT = {
  top: { kind: 'tee', color: '#FFFFFF' },
  bottom: { kind: 'straight', color: '#7A756C' },
  shoes: { kind: 'sneaker', color: '#FBFAF8' },
  outer: null,
}
