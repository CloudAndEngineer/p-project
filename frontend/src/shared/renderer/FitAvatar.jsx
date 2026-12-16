import { GarmentPhotoSample } from '../ui/GarmentPhotoSample.jsx'
import styles from '../ui/AvatarStage.module.css'
import { BASE_OUTFIT } from './outfits.js'
import { usePersonImage } from './usePersonImage.js'

// 아바타 자리(PRD v5 5-1 · 7장). 2D 부품 그림은 쓰지 않는다(2026-12-16).
// - 사람: 실사 내 모델이 있으면 그 사진, 없으면 예시 모델 사진(usePersonImage).
// - 코디: 사람 사진은 옷을 입히지 않은 기본 모습이다. 코디를 입힌 사진은 코디 결과의 MyModelStage(FASHN 입혀 보기)만 만든다.
//   그래서 기본 옷차림이 아니면 사진 옆에 입을 옷을 견본 옷 사진으로 세로로 보여 준다.
// - look이 없으면(친구 투표 방문자) 사람 없이 옷만 보인다. 방문자에게는 실사 이미지를 보이지 않는다(result-sharing.md).
const SLOT_ORDER = ['outer', 'top', 'bottom', 'shoes']
const SLOT_OF = { outer: 'OUTER', top: 'TOP', bottom: 'BOTTOM', shoes: 'SHOES' }
const TYPE_OF = {
  tee: 'TEE', longtee: 'LONGTEE', shirt: 'SHIRT', knit: 'KNIT', hoodie: 'HOODIE',
  slim: 'SLIM', shorts: 'SHORTS', skirt: 'SKIRT',
  jacket: 'JACKET', coat: 'COAT', padding: 'PADDING',
  sneaker: 'SNEAKERS', loafer: 'LOAFERS', boots: 'BOOTS',
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const isBase = (outfit) => !outfit || SLOT_ORDER.every((k) => same(outfit[k], BASE_OUTFIT[k]))

// 착장(슬롯마다 { kind, color }) → 견본 옷 사진 목록. 원피스는 상의 · 하의 두 칸이 아니라 한 장이다.
function outfitPieces(outfit) {
  if (!outfit) return []
  const pieces = []
  for (const k of SLOT_ORDER) {
    const part = outfit[k]
    if (!part) continue
    if (part.dress) {
      if (k === 'top') pieces.push({ key: 'dress', slot: 'ONEPIECE', type: 'DRESS', color: part.color })
      continue
    }
    const type = part.kind === 'straight' ? (part.denim ? 'DENIM' : 'SLACKS') : TYPE_OF[part.kind]
    pieces.push({ key: k, slot: SLOT_OF[k], type, color: part.color })
  }
  return pieces
}

function Pieces({ pieces, alone }) {
  if (!pieces.length) return null
  return (
    <ul className={alone ? styles.piecesAlone : styles.pieces} aria-hidden="true">
      {pieces.map((p) => (
        <li key={p.key} className={styles.piece}>
          <GarmentPhotoSample type={p.type} slot={p.slot} color={p.color} />
        </li>
      ))}
    </ul>
  )
}

export function FitAvatar({ outfit, look, width = 120, alt = '아바타 착장', frame = false, controls = true }) {
  const showPerson = look != null
  const person = usePersonImage({ enabled: showPerson })
  const pieces = isBase(outfit) ? [] : outfitPieces(outfit)

  // 방문자: 사람 없이 견본 옷 사진만
  if (!showPerson) {
    return (
      <div className={frame ? styles.photoFrame : undefined} role="img" aria-label={alt} style={frame ? undefined : { width }}>
        <Pieces pieces={outfitPieces(outfit)} alone />
      </div>
    )
  }

  const image = person.loading ? (
    <div className={styles.studioPlaceholder} aria-hidden="true" style={frame ? undefined : { width, height: Math.round(width * 1.5) }} />
  ) : (
    <img
      className={frame ? styles.studioPhoto : undefined}
      src={person.src}
      alt={person.sample ? `${alt} · 예시 모델` : alt}
      draggable="false"
      style={frame ? undefined : { display: 'block', width, height: 'auto', maxWidth: 'none', userSelect: 'none' }}
    />
  )
  if (!frame) return image
  return (
    <>
      {image}
      <Pieces pieces={pieces} />
      {controls && !person.loading && (person.sample || pieces.length > 0) && (
        <div className={styles.photoControls}>
          <span role="status" className={styles.photoNote}>
            {person.sample ? '예시 모델이에요 · 내 아바타를 만들면 바뀌어요' : '옷은 아직 입히지 않은 내 모델이에요'}
          </span>
        </div>
      )}
    </>
  )
}
