// 2단계 종류 고르기(2026-12-17). 첫 단계는 큰 종류 8개(GROUPS), 둘째 단계는 그 안의 세부 종류(변형)다.
// 엔진 · 저장은 세부 종류(type)로 계산하고, 화면만 묶어서 보여 준다.
// 기본 변형은 이 달의 계절에 맞는 것을 미리 고른다(예: 여름이면 반팔).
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

// 달 → 계절(SEASONS 코드). 3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울
const SEASON_OF_MONTH = ['WINTER', 'WINTER', 'SPRING', 'SPRING', 'SPRING', 'SUMMER', 'SUMMER', 'SUMMER', 'FALL', 'FALL', 'FALL', 'WINTER']
export const seasonNow = (date = new Date()) => SEASON_OF_MONTH[date.getMonth()]

// 묶음마다 계절별 기본 변형. 표에 없는 조합은 묶음의 첫 변형
const DEFAULT_BY_SEASON = {
  TEE: { SPRING: 'LONGTEE', SUMMER: 'TEE', FALL: 'LONGTEE', WINTER: 'LONGTEE' },
  SHIRT: { SPRING: 'SHIRT', SUMMER: 'SHORT_SHIRT', FALL: 'SHIRT', WINTER: 'SHIRT' },
  KNIT_HOODIE: { SPRING: 'HOODIE', SUMMER: 'HOODIE', FALL: 'KNIT', WINTER: 'KNIT' },
  PANTS: { SPRING: 'DENIM', SUMMER: 'SHORTS', FALL: 'DENIM', WINTER: 'DENIM' },
  SKIRT: { SPRING: 'LONG_SKIRT', SUMMER: 'SHORT_SKIRT', FALL: 'LONG_SKIRT', WINTER: 'LONG_SKIRT' },
  DRESS: { SPRING: 'SUMMER_DRESS', SUMMER: 'SUMMER_DRESS', FALL: 'WINTER_DRESS', WINTER: 'WINTER_DRESS' },
  OUTER: { SPRING: 'JACKET', SUMMER: 'JACKET', FALL: 'JACKET', WINTER: 'PADDING' },
  SHOES: { SPRING: 'SNEAKERS', SUMMER: 'SNEAKERS', FALL: 'SNEAKERS', WINTER: 'BOOTS' },
}

// 묶음을 고르면 미리 고르는 세부 종류
export function defaultVariant(group, season = seasonNow()) {
  const choice = groupChoice(group)
  if (!choice) return null
  const code = DEFAULT_BY_SEASON[group]?.[season]
  return choice.variants.some((v) => v.code === code) ? code : choice.variants[0].code
}
