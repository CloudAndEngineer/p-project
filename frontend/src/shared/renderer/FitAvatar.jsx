import { GarmentPhotoSample } from '../ui/GarmentPhotoSample.jsx'
import styles from '../ui/AvatarStage.module.css'
import { BASE_OUTFIT } from './outfits.js'
import { usePersonImage } from './usePersonImage.js'
import { useOutfitTryOn } from './useOutfitTryOn.js'

// 아바타 자리(PRD v5 5-1 · 7장). 2D 부품 그림은 쓰지 않는다(2026-12-16).
// - 사람: 실사 내 모델이 있으면 그 사진, 없으면 예시 모델 사진(usePersonImage).
// - 코디(garments = 내 옷 목록): 이 코디를 내 모델에 입힌 사진(FASHN)이 있으면 그 사진(useOutfitTryOn, 서버가 조합마다 기억).
//   아직 없으면 입히지 않은 내 모델 옆에 입을 옷을 견본 옷 사진으로 세로로 보이고, tryOn이면 [입혀 보기] 버튼을 둔다.
//   버튼을 누를 때만 크레딧을 쓴다. 판 전체가 버튼인 작은 칸(홈 · 옷장 목록 · 투표 후보 고르기)은 tryOn을 주지 않는다.
// - 예시 모델에는 입히지 않는다. 남의 몸에 입힌 사진으로 코디를 판단하지 않게, 견본 옷 사진만 옆에 둔다.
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

export function FitAvatar({ outfit, garments, look, width = 120, alt = '아바타 착장', frame = false, controls = true, tryOn = false }) {
  const showPerson = look != null
  const person = usePersonImage({ enabled: showPerson })
  const own = showPerson && !person.loading && !person.sample
  const dress = useOutfitTryOn(isBase(outfit) ? [] : garments, { enabled: own })
  const dressed = own ? dress.imageUrl : null
  const pieces = dressed || isBase(outfit) ? [] : outfitPieces(outfit)

  // 방문자: 사람 없이 견본 옷 사진만
  if (!showPerson) {
    return (
      <div className={frame ? styles.photoFrame : undefined} role="img" aria-label={alt} style={frame ? undefined : { width }}>
        <Pieces pieces={outfitPieces(outfit)} alone />
      </div>
    )
  }

  const image = person.loading || dress.checking ? (
    <div className={styles.studioPlaceholder} aria-hidden="true" style={frame ? undefined : { width, height: Math.round(width * 1.5) }} />
  ) : (
    <img
      className={frame ? styles.studioPhoto : undefined}
      src={dressed ?? person.src}
      alt={person.sample ? `${alt} · 예시 모델` : dressed ? alt : pieces.length ? `${alt} · 옷은 아직 입히지 않은 내 모델` : alt}
      draggable="false"
      style={frame ? undefined : { display: 'block', width, height: 'auto', maxWidth: 'none', userSelect: 'none' }}
    />
  )
  if (!frame) return image
  const canDress = own && !dressed && dress.count > 0
  return (
    <>
      {image}
      <Pieces pieces={pieces} />
      {canDress && dress.running && (
        <span className={styles.photoStatus} role="status">
          {tryOn ? '내 모델에 코디를 입히고 있어요 · 20초 안팎' : '입히는 중'}
        </span>
      )}
      {canDress && !dress.running && tryOn && !dress.checking && (
        <div className={styles.photoControls}>
          {controls && (
            <span role={dress.error ? 'alert' : 'status'} className={styles.photoNote}>
              {dress.error ?? (dress.samples > 0 ? `옷 ${dress.count}벌을 입혀요 · 사진 없는 옷 ${dress.samples}벌은 견본 옷 사진으로` : `옷 ${dress.count}벌을 입혀요`)}
            </span>
          )}
          <button type="button" onClick={dress.start}>
            {dress.error ? '다시 입혀 보기' : '입혀 보기'}
          </button>
        </div>
      )}
      {controls && !person.loading && !(canDress && (tryOn || dress.running)) && (person.sample || pieces.length > 0) && (
        <div className={styles.photoControls}>
          <span role="status" className={styles.photoNote}>
            {person.sample
              ? pieces.length > 0 ? '예시 모델이에요 · 내 아바타를 만들면 이 코디를 입혀 볼 수 있어요' : '예시 모델이에요 · 내 아바타를 만들면 바뀌어요'
              : '옷은 아직 입히지 않은 내 모델이에요'}
          </span>
        </div>
      )}
    </>
  )
}
