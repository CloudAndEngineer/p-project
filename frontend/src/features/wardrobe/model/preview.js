import { outfitOf, templateOf } from '../../../shared/model/garments.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { drawnAttrs } from './draft.js'

// 등록 중인 옷 → 아바타에 입힐 조각(종류를 모르면 그 자리의 첫 종류로 그린다)
export const DEFAULT_TYPE = { TOP: 'TEE', BOTTOM: 'SLACKS', OUTER: 'JACKET', ONEPIECE: 'SUMMER_DRESS', SHOES: 'SNEAKERS' }
export function asGarment(item) {
  const type = item.type ?? DEFAULT_TYPE[item.slot] ?? 'TEE'
  const slot = item.slot ?? 'TOP'
  return { slot, type, template: templateOf(type, item.color.hex, drawnAttrs(item), item.color2) }
}
export function previewOutfit(items) {
  return outfitOf(items.map(asGarment), BASE_OUTFIT)
}

