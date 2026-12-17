// 2단계 종류 고르기. 첫 단계는 묶음(8개 GROUPS, 옷장 등록 질문 · 옷 수정), 둘째 단계는 그 안의 세부 종류(변형)다.
// 빠르게 넣기 · 한 벌씩 만들기는 첫 단계를 slot(상의 · 하의 · 아우터 · 원피스 · 신발)으로 하고, 상의 · 하의만 묶음 칩을 한 번 더 둔다(slotGroupsOf).
// 엔진 · 저장은 세부 종류(type)로 계산한다. 세부 종류는 미리 고르지 않는다(2026-12-17).
import { GARMENT_TYPES, GROUPS, typeOf } from '../../../shared/model/garments.js'

// 둘째 단계 버튼 이름(묶음 안에서 구별되면 충분한 짧은 이름)
const VARIANT_LABEL = {
  TEE: '반팔', LONGTEE: '긴팔', SHORT_SHIRT: '반팔', SHIRT: '긴팔', KNIT: '니트', HOODIE: '후드',
  DENIM: '청바지', SLACKS: '슬랙스', COTTON: '면바지', TRAINING: '트레이닝', SHORTS: '반바지',
  LONG_SKIRT: '긴', SHORT_SKIRT: '짧은', SUMMER_DRESS: '여름', WINTER_DRESS: '겨울',
  JACKET: '자켓', CARDIGAN: '카디건', COAT: '코트', PADDING: '패딩', LONG_PADDING: '롱패딩',
  SNEAKERS: '스니커즈', RUNNING: '러닝화', LOAFERS: '로퍼·구두', BOOTS: '부츠', RAIN_BOOTS: '레인부츠',
}

// 화면 순서대로 8개: { code, label, slot, variants: [{ code, label }] }
export const GROUP_CHOICES = Object.entries(GROUPS).map(([code, label]) => {
  const types = GARMENT_TYPES.filter((t) => t.group === code)
  return { code, label, slot: types[0].slot, variants: types.map((t) => ({ code: t.code, label: VARIANT_LABEL[t.code] ?? t.label })) }
})

export const groupChoice = (group) => GROUP_CHOICES.find((g) => g.code === group) ?? null
export const groupOf = (type) => typeOf(type)?.group ?? null

// slot(상의 · 하의 · 아우터 · 원피스 · 신발)의 세부 종류. 한 벌씩 만들기에서 쓴다
export const slotVariants = (slot) => GARMENT_TYPES.filter((t) => t.slot === slot).map((t) => ({ code: t.code, label: t.label }))
