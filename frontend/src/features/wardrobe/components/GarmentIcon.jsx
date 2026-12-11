// 옷 모양 견본(시안의 티셔츠 견본처럼 색만 칠한 실루엣). 사진이 없는 옷(기본 옷장)의 카드에도 쓴다.
const SHAPES = {
  tee: 'M13 3 L4 7 L1 15 L7 18 L9 15 L9 34 L31 34 L31 15 L33 18 L39 15 L36 7 L27 3 Q20 9 13 3 Z',
  long: 'M13 3 L4 7 L0.5 30 L6 31 L9 15 L9 34 L31 34 L31 15 L34 31 L39.5 30 L36 7 L27 3 Q20 9 13 3 Z',
  pants: 'M10 2 L30 2 L32 34 L23 34 L20 12 L17 34 L8 34 Z',
  shorts: 'M9 6 L31 6 L34 25 L22 26 L20 14 L18 26 L6 25 Z',
  skirt: 'M12 3 L28 3 L35 32 Q20 35 5 32 Z',
  outer: 'M13 2 L4 6 L1 32 L7 33 L9 14 L9 35 L19 35 L20 8 L21 35 L31 35 L31 14 L33 33 L39 32 L36 6 L27 2 L20 8 Z',
  dress: 'M14 2 L26 2 L28 10 L25 14 L34 34 L6 34 L15 14 L12 10 Z',
  shoes: 'M3 17 L15 17 Q19 23 29 24 Q38 25 38 30 L38 33 L3 33 Z',
}
const shapeOf = (type, slot) => {
  if (type === 'TEE') return 'tee'
  if (type === 'SHORTS') return 'shorts'
  if (type === 'SKIRT') return 'skirt'
  return { TOP: 'long', BOTTOM: 'pants', OUTER: 'outer', ONEPIECE: 'dress', SHOES: 'shoes' }[slot] ?? 'tee'
}

export function GarmentIcon({ type, slot, color, size = 40 }) {
  return (
    <svg viewBox="0 0 40 36" width={size} height={(size * 36) / 40} aria-hidden="true">
      <path d={SHAPES[shapeOf(type, slot)]} fill={color} stroke="rgba(0,0,0,.22)" strokeWidth="0.6" strokeLinejoin="round" />
    </svg>
  )
}
