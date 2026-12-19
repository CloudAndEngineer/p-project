// 종류 고르기 3단계(2026-12-19 제안). 노란 칸 하나에서 한 단계씩 넘어간다(RegisterSteps.KindPicker):
// ① 큰 종류(상의 · 하의 · 원피스 · 아우터 · 신발 = slot) → ② 작은 종류(GROUPS, 예: 티셔츠 · 셔츠 · 니트 · 후드) → ③ 세부 종류(변형, 예: 반팔 · 긴팔 = 저장하는 type).
// 고를 것이 하나뿐인 단계는 건너뛴다(예: 신발은 ②가 하나라 ①에서 바로 ③으로, 니트는 ③이 하나라 ②에서 바로 정해진다).
// 빠르게 넣기 · 한 벌씩 만들기는 첫 단계를 slot으로 하고, 상의 · 하의만 작은 종류 칩을 한 번 더 둔다(QuickSteps).
// 엔진 · 저장은 세부 종류(type)로 계산한다. 세부 종류는 미리 고르지 않는다(2026-12-17).
import { GARMENT_TYPES, GROUPS, SLOTS, typeOf } from '../../../shared/model/garments.js'

// 셋째 단계 버튼 이름(작은 종류 안에서 구별되면 충분한 짧은 이름)
const VARIANT_LABEL = {
  TEE: '반팔', LONGTEE: '긴팔', SHORT_SHIRT: '반팔', SHIRT: '긴팔', KNIT: '니트', HOODIE: '후드',
  DENIM: '청바지', SLACKS: '슬랙스', COTTON: '면바지', TRAINING: '트레이닝', SHORTS: '반바지',
  LONG_SKIRT: '긴', SHORT_SKIRT: '짧은', SUMMER_DRESS: '여름', WINTER_DRESS: '겨울',
  JACKET: '자켓', CARDIGAN: '카디건', COAT: '코트', PADDING: '패딩', LONG_PADDING: '롱패딩',
  SNEAKERS: '스니커즈', RUNNING: '러닝화', LOAFERS: '로퍼·구두', BOOTS: '부츠', RAIN_BOOTS: '레인부츠',
}

// 화면 순서대로 9개: { code, label, slot, variants: [{ code, label }] }
export const GROUP_CHOICES = Object.entries(GROUPS).map(([code, label]) => {
  const types = GARMENT_TYPES.filter((t) => t.group === code)
  return { code, label, slot: types[0].slot, variants: types.map((t) => ({ code: t.code, label: VARIANT_LABEL[t.code] ?? t.label })) }
})

export const groupChoice = (group) => GROUP_CHOICES.find((g) => g.code === group) ?? null
export const groupOf = (type) => typeOf(type)?.group ?? null

// ① 큰 종류 5개(상의 · 하의 · 원피스 · 아우터 · 신발 순서)
const BIG_ORDER = ['TOP', 'BOTTOM', 'ONEPIECE', 'OUTER', 'SHOES']
export const BIG_KINDS = BIG_ORDER.map((code) => ({ code, label: SLOTS.find((s) => s.code === code)?.label ?? code }))
// ② 큰 종류 안의 작은 종류
export const groupsOfSlot = (slot) => GROUP_CHOICES.filter((g) => g.slot === slot)

// 사진에서 찾은 구간(상의 · 하의 · 신발)으로 처음 화면을 좁힌다(2026-12-19 제안). 사진 분류가 틀릴 수 있어 [다른 종류예요 · 전체 보기]로 큰 종류 5개부터 고를 수 있다.
//  - 상의 구간: 큰 종류 중 상의 · 원피스 · 아우터만(위쪽 구간에는 원피스 · 겉옷도 잡힌다)
//  - 하의 구간: 큰 종류를 하의로 두고 작은 종류(바지 · 스커트)부터
//  - 신발 구간: 큰 종류를 신발로 두고 세부 종류(스니커즈 등)부터(작은 종류가 신발 하나뿐)
export const HINT_BIGS = { TOP: ['TOP', 'ONEPIECE', 'OUTER'] }
export const HINT_SLOT = { BOTTOM: 'BOTTOM', SHOES: 'SHOES' }
export const hasHint = (hint) => Boolean(HINT_BIGS[hint] || HINT_SLOT[hint])

// 종류 고르기 값 { slot, group, type }에서 한 단계를 골랐을 때 다음 값. 고를 것이 하나뿐인 단계는 바로 채운다.
export function pickBig(slot) {
  const groups = groupsOfSlot(slot)
  return groups.length === 1 ? pickGroup(groups[0].code) : { slot, group: null, type: null }
}
export function pickGroup(group) {
  const g = groupChoice(group)
  return { slot: g.slot, group: g.code, type: g.variants.length === 1 ? g.variants[0].code : null }
}
export const pickType = (type) => ({ slot: typeOf(type).slot, group: typeOf(type).group, type })

// 저장된 세부 종류에서 고르기 값 채우기(옷장 [수정]의 처음 값)
export const kindOfType = (type) => (type && typeOf(type) ? pickType(type) : { slot: null, group: null, type: null })

// slot(상의 · 하의 · 아우터 · 원피스 · 신발)의 세부 종류. 한 벌씩 만들기에서 쓴다
export const slotVariants = (slot) => GARMENT_TYPES.filter((t) => t.slot === slot).map((t) => ({ code: t.code, label: t.label }))
