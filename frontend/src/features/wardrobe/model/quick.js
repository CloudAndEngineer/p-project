// 빠르게 넣기(사진 없이) 목록 · 기본색 · 색.
// wardrobe.md 1-16-2(1차 체크리스트 2026-12-12) · 1-9(색 60칸) · asset-spec.md 7장(템플릿)
// Q1 목록 = 옷 종류 25개(2026-12-17). 종류 한 개당 한 줄이고, 핏 · 기장 같은 모양은 넣지 않는다(견본 사진 25장 = 아틀라스 25칸).
// Q1 색 10개 · Q2 기본색 12개는 모두 9번 60칸의 이름이라 저장 값(base · step · hex)이 칸과 같다.
import { PALETTE, SLOTS, cellByName } from '../../../shared/model/garments.js'

// [묶음, [[id, 이름, 종류, 기본색, 정해 둔 모양]]]
const LIST = [
  ['TOP', [
    ['tee', '반팔 티셔츠', 'TEE', '흰색'],
    ['longtee', '긴팔 티셔츠·맨투맨', 'LONGTEE', '남색'],
    ['short_shirt', '반팔 셔츠', 'SHORT_SHIRT', '흰색'],
    ['shirt', '긴팔 셔츠', 'SHIRT', '흰색'],
    ['knit', '니트', 'KNIT', '아이보리'],
    ['hood', '후드', 'HOODIE', '회색'],
  ]],
  ['BOTTOM', [
    ['denim', '청바지', 'DENIM', '연청'],
    ['slacks', '슬랙스', 'SLACKS', '검정'],
    ['cotton', '면바지', 'COTTON', '베이지'],
    ['training', '트레이닝 팬츠', 'TRAINING', '회색'],
    ['shorts', '반바지', 'SHORTS', '검정'],
    ['long_skirt', '긴 스커트', 'LONG_SKIRT', '검정'],
    ['short_skirt', '짧은 스커트', 'SHORT_SKIRT', '검정'],
  ]],
  ['OUTER', [
    ['jacket', '자켓', 'JACKET', '검정'],
    ['cardigan', '카디건', 'CARDIGAN', '베이지'],
    ['coat', '코트', 'COAT', '카멜'],
    ['padding', '패딩', 'PADDING', '검정'],
    ['long_padding', '롱패딩', 'LONG_PADDING', '검정'],
  ]],
  ['ONEPIECE', [['summer_dress', '여름 원피스', 'SUMMER_DRESS', '검정'], ['winter_dress', '겨울 원피스', 'WINTER_DRESS', '검정']]],
  ['SHOES', [
    ['sneakers', '스니커즈', 'SNEAKERS', '흰색'],
    ['running', '러닝화', 'RUNNING', '회색'],
    ['loafers', '로퍼 · 구두', 'LOAFERS', '검정'],
    ['boots', '부츠', 'BOOTS', '검정'],
    ['rain_boots', '레인부츠', 'RAIN_BOOTS', '검정'],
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
