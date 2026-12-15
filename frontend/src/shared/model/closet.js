// 옷장 최소 조건(PRD v5 F-05 · 11-3): 상의 + 하의(또는 원피스) + 신발이 1벌씩. 갖고 싶은 옷은 세지 않는다.
// slots: 내 옷의 slot 값 목록(TOP · BOTTOM · ONEPIECE · OUTER · SHOES)
export function closetNeeds(slots) {
  const has = (s) => slots.includes(s)
  return [
    { key: 'top', label: '상의', ok: has('TOP') || has('ONEPIECE') },
    { key: 'bottom', label: '하의', ok: has('BOTTOM') || has('ONEPIECE') },
    { key: 'shoes', label: '신발', ok: has('SHOES') },
  ]
}
export const closetMissing = (slots) => closetNeeds(slots).filter((n) => !n.ok).map((n) => n.label)
export const isClosetReady = (slots) => closetMissing(slots).length === 0
export const CLOSET_NEED_TEXT = '코디 추천에 필요한 옷: 상의 · 하의(또는 원피스) · 신발'

// 등록한 사진과 빠르게 넣은 옷만 표시한다. 사진 없는 개발용 예시는 제외한다.
export const isRegisteredClosetItem = (garment) => Boolean(garment.imageUrl || garment.entry === 'QUICK')
