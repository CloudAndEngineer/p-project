// 빠르게 넣기(사진 없이) 목록 · 기본색 · 색.
// wardrobe.md 1-16-2(1차 체크리스트 2026-12-12) · 1-9(색 60칸) · asset-spec.md 7장(템플릿)
// Q1 목록은 모두 앱에 템플릿(shared/model/garments.js의 종류 + 속성)이 있는 옷이다. 2026-12-17: 스커트 · 원피스를 둘로 나눠 22개가 되었다(목록 개수는 화면 세션이 확인).
//   품목마다 정해 둔 모양(예: 와이드 청바지 = 데님 팬츠 + 와이드 핏)은 attrs로 미리 채운다.
//   경량 패딩(1-16-2 "패딩 경량")은 렌더러에 경량 변형이 아직 없어 숏패딩과 같은 패딩(PADDING)으로 그린다.
// Q1 색 10개 · Q2 기본색 12개는 모두 9번 60칸의 이름이라 저장 값(base · step · hex)이 칸과 같다.
import { PALETTE, SLOTS, cellByName } from '../../../shared/model/garments.js'

// [묶음, [[id, 이름, 종류, 기본색, 정해 둔 모양]]]
const LIST = [
  ['TOP', [
    ['tee', '반팔 티', 'TEE', '흰색'],
    ['sweat', '긴팔 티 · 맨투맨', 'LONGTEE', '남색'],
    ['shirt', '셔츠', 'SHIRT', '흰색'],
    ['knit', '니트', 'KNIT', '아이보리'],
    ['hood', '후드', 'HOODIE', '회색'],
  ]],
  ['BOTTOM', [
    ['jeans', '와이드 청바지', 'DENIM', '연청', { fit: 'WIDE' }],
    ['slacks', '슬랙스', 'SLACKS', '검정'],
    ['wide', '와이드 바지', 'SLACKS', '베이지', { fit: 'WIDE' }],
    ['shorts', '반바지', 'SHORTS', '검정'],
    ['skirt', '긴 스커트', 'LONG_SKIRT', '검정'],
    ['short_skirt', '짧은 스커트', 'SHORT_SKIRT', '검정'],
  ]],
  ['OUTER', [
    ['jacket', '자켓', 'JACKET', '검정'],
    ['coat', '코트', 'COAT', '카멜'],
    ['light', '경량 패딩', 'PADDING', '검정'],
    ['short', '숏패딩', 'PADDING', '검정'],
    ['longpad', '롱패딩', 'LONG_PADDING', '검정'],
  ]],
  ['ONEPIECE', [['dress', '여름 원피스', 'SUMMER_DRESS', '검정'], ['dress_winter', '겨울 원피스', 'WINTER_DRESS', '검정']]],
  ['SHOES', [
    ['sneaker', '흰 스니커즈', 'SNEAKERS', '흰색'],
    ['running', '러닝화', 'RUNNING', '회색'],
    ['loafer', '로퍼 · 구두', 'LOAFERS', '검정'],
    ['boots', '부츠', 'BOOTS', '검정'],
  ]],
]

export const QUICK_GROUPS = LIST.map(([slot, items]) => ({
  code: slot,
  label: SLOTS.find((s) => s.code === slot).label,
  items: items.map(([id, label, type, color, attrs = {}]) => ({ id, label, type, slot, color, attrs })),
}))
export const QUICK_ITEMS = QUICK_GROUPS.flatMap((g) => g.items)
export const quickItemOf = (id) => QUICK_ITEMS.find((i) => i.id === id)

// Q1 색 줄 10색(1-16): 흰색 · 아이보리 · 베이지 · 카멜 · 회색 · 검정 · 남색 · 연청 · 진청 · 카키
export const QUICK_PALETTE = ['흰색', '아이보리', '베이지', '카멜', '회색', '검정', '남색', '연청', '진청', '카키'].map(cellByName)

// 칸 → 등록 초안의 색 값. source: default(기본색 그대로) · pick(사용자가 고름)
export const quickColor = (cell, source) => ({ hex: cell.hex, name: cell.name, base: cell.base, step: cell.step, neutral: cell.neutral, source, checked: true })
export const quickColorByName = (name, source) => quickColor(cellByName(name) ?? QUICK_PALETTE[0], source)

// Q2 기본색 12개(밝기 0 칸)와 밝기 5칸(-2~+2) — wardrobe.md 1-16-1 · 1-9
export const BASE_COLORS = PALETTE.filter((c) => c.step === 0)
export const brightnessOf = (base) => PALETTE.filter((c) => c.base === base)
