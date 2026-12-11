// 아바타 편집 항목의 선택지. 코드는 설계 문서 4.2 PUT /api/me/avatar, 문구는 디자인 시안 "아바타 생성 흐름 v2"를 따른다.
// Design Ref: docs/design/avatar.md 1-3(기본값·값 출처), 1-4(얼굴형), 1-5(피부톤), 1-6(퍼스널컬러), 1-7(체형·부위 보정)
import { SKIN_HEX } from '../../../shared/renderer/look.js'

export const FACE_SHAPES = [
  { code: 'OVAL', label: '계란형' },
  { code: 'ROUND', label: '둥근형' },
  { code: 'SQUARE', label: '각진형' },
  { code: 'LONG', label: '긴형' },
]

export const SKIN_TONES = [
  { code: 'SHADE_13', label: '13호', desc: '아주 밝은 편' },
  { code: 'SHADE_17', label: '17호', desc: '밝은 편' },
  { code: 'SHADE_19', label: '19호', desc: '밝은 편' },
  { code: 'SHADE_21', label: '21호', desc: '중간 밝기' },
  { code: 'SHADE_22', label: '22호', desc: '중간 밝기' },
  { code: 'SHADE_23', label: '23호', desc: '중간' },
  { code: 'SHADE_25', label: '25호', desc: '어두운 편' },
  { code: 'SHADE_27_PLUS', label: '27호 이상', desc: '더 어두운 편' },
].map((t) => ({ ...t, hex: SKIN_HEX[t.code] }))

export const PERSONAL_COLORS = [
  { code: 'SPRING_WARM', label: '봄 웜', swatch: ['#f6b48f', '#f7d774', '#9fd08a'] },
  { code: 'SUMMER_COOL', label: '여름 쿨', swatch: ['#c9b6e4', '#9cc3e6', '#f2b8c6'] },
  { code: 'AUTUMN_WARM', label: '가을 웜', swatch: ['#b86b3c', '#c7a046', '#6f7d3a'] },
  { code: 'WINTER_COOL', label: '겨울 쿨', swatch: ['#1f2f6b', '#d1224a', '#f4f4f4'] },
  { code: 'UNKNOWN', label: '잘 모르겠어요', swatch: null },
]

// 몸무게는 받지 않는다(Q-03 제안). 체격은 3단계.
export const BUILD_LEVELS = [
  { code: 'SLIM', label: '마른 편' },
  { code: 'REGULAR', label: '보통' },
  { code: 'VOLUME', label: '볼륨 있는 편' },
]

export const BONE_TYPES = [
  { code: 'STRAIGHT', label: '스트레이트', desc: '상체 두께감, 어깨·허리 직선' },
  { code: 'WAVE', label: '웨이브', desc: '상체 얇고 허리 잘록, 하체 볼륨' },
  { code: 'NATURAL', label: '내추럴', desc: '뼈대·관절이 크고 어깨 넓음' },
  { code: 'UNKNOWN', label: '잘 모르겠어요', desc: '추천 점수에 쓰지 않아요' },
]

// 부위 보정: 실제 몸과 아바타가 다른 곳을 맞춘다(사실). 저장 범위 −2~+2, 0 = 기준.
// mark: 아바타 위 표시 위치(판 기준 %).
export const ADJUST_PARTS = [
  { key: 'head', label: '머리', example: '예) 얼굴이 몸에 비해 커 보여요', options: [['작아요', -1], ['커요', 1], ['많이 커요', 2]], mark: { left: '40%', top: '6%', width: '20%', height: '17%' } },
  { key: 'shoulder', label: '어깨', example: '예) 어깨가 넓어서 상의가 끼어요', options: [['좁아요', -1], ['넓어요', 1], ['많이 넓어요', 2]], mark: { left: '31%', top: '20%', width: '38%', height: '13%' } },
  { key: 'arm', label: '팔뚝', example: '예) 팔뚝이 굵어서 민소매가 부담돼요', options: [['가늘어요', -1], ['굵어요', 1], ['많이 굵어요', 2]], mark: { left: '25%', top: '27%', width: '17%', height: '22%' } },
  { key: 'waist', label: '허리/배', example: '예) 아랫배가 나와서 붙는 옷을 피해요', options: [['잘록해요', -1], ['배가 나왔어요', 1], ['허리가 굵어요', 2]], mark: { left: '37%', top: '38%', width: '26%', height: '15%' } },
]

export const HEIGHT_MIN = 140
export const HEIGHT_MAX = 210

export const labelOf = (list, code) => list.find((o) => o.code === code)?.label ?? ''
