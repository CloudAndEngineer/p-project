import { useState } from 'react'
import { GarmentPhotoSample } from '../ui/GarmentPhotoSample.jsx'
import { SampleModelPicker } from '../ui/SampleModelPicker.jsx'
import styles from '../ui/AvatarStage.module.css'
import { BASE_OUTFIT } from './outfits.js'
import { usePersonImage } from './usePersonImage.js'
import { useOutfitTryOn } from './useOutfitTryOn.js'

// 아바타 자리(PRD v5 5-1 · 7장). 2D 부품 그림은 쓰지 않는다(2026-12-16).
// - 사람: 실사 내 모델이 있으면 그 사진, 없으면 예시 모델 사진(usePersonImage, 여성 · 남성 중 고른 것).
//   내 모델 사진을 불러오지 못하면 예시 모델로 바꾸고 [다시 불러오기]를 둔다. 예시 모델이 보일 때는 안내 줄에 [여성 · 남성]을 둔다.
// - 코디(garments = 내 옷 목록): 이 코디를 내 모델에 입힌 사진(FASHN)이 있으면 그 사진(useOutfitTryOn, 서버가 조합마다 기억).
//   아직 없으면 입히지 않은 내 모델 옆에 입을 옷을 견본 옷 사진으로 세로로 보이고(사람 사진과 겹치지 않게 나란히), tryOn이면 [입혀 보기] 버튼을 둔다.
//   버튼을 누를 때만 크레딧을 쓴다. 판 전체가 버튼인 작은 칸(홈 · 옷장 목록 · 투표 후보 고르기)은 tryOn을 주지 않는다.
// - 내 모델이 없으면 예시 모델(고른 여성 · 남성)에 입힌다(2026-12-19). 아바타를 만들지 않아도 입혀 보기를 해 볼 수 있다.
//   내 모델 사진을 불러오지 못해 예시 모델이 보일 때는 입히지 않는다(서버는 내 모델에 입히므로 화면과 달라진다).
// - look이 없으면(친구 투표 방문자) 사람 없이 옷만 보인다. 방문자에게는 실사 이미지를 보이지 않는다(result-sharing.md).
//   예외(2026-12-17, 사전 동의 없음): 투표가 열려 있는 동안 입혀 본 코디는 tryOnImageUrl 사진(옷을 입은 아바타)으로 보인다.
//   입혀 보지 않은 코디는 personUrl(주인의 내 모델 사진)과 옷 사진을 따로 보인다(VotePage).
const SLOT_ORDER = ['outer', 'top', 'bottom', 'shoes']
const SLOT_OF = { outer: 'OUTER', top: 'TOP', bottom: 'BOTTOM', shoes: 'SHOES' }
// 렌더러 조각 kind → 견본 옷 종류. 셔츠는 긴팔 칸을 쓰고, 스커트 · 원피스는 같은 칸이라 대표 종류로 둔다.
const TYPE_OF = {
  tee: 'TEE', longtee: 'LONGTEE', shirt: 'SHIRT', knit: 'KNIT', hoodie: 'HOODIE',
  shorts: 'SHORTS', skirt: 'LONG_SKIRT',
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
      if (k === 'top') pieces.push({ key: 'dress', slot: 'ONEPIECE', type: 'SUMMER_DRESS', color: part.color }) // 겨울 · 여름 원피스는 같은 견본 칸
      continue
    }
    const type = part.kind === 'straight' || part.kind === 'slim' ? (part.denim ? 'DENIM' : 'SLACKS') : TYPE_OF[part.kind]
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

export function FitAvatar({ outfit, garments, look, personUrl = null, width = 120, alt = '아바타 착장', frame = false, controls = true, tryOn = false }) {
  const showPerson = look != null
  const [broken, setBroken] = useState(() => new Set())
  const [attempt, setAttempt] = useState(0)
  const [sampleTries, setSampleTries] = useState(0) // 예시 모델 사진 자동 재시도 횟수(2026-12-18)
  const [sampleDown, setSampleDown] = useState(false)
  const person = usePersonImage({ enabled: showPerson, broken })
  // 입힐 사람: 내 모델, 없으면 예시 모델. 내 모델을 불러오지 못한 때(failed)는 입히지 않는다
  const own = showPerson && !person.loading && !person.failed
  const dress = useOutfitTryOn(isBase(outfit) ? [] : garments, { enabled: own, sampleModel: person.sample ? person.gender : null })
  const dressed = own && dress.imageUrl && !broken.has(dress.imageUrl) ? dress.imageUrl : null
  const markBroken = (url) => setBroken((prev) => new Set(prev).add(url))
  const reload = () => {
    setBroken(new Set())
    setSampleTries(0)
    setSampleDown(false)
    setAttempt((n) => n + 1)
    person.refetch()
  }
  const pieces = dressed || isBase(outfit) ? [] : outfitPieces(outfit)

  // 방문자: 주인의 내 모델 사진(personUrl)이 있으면 그 사진 옆에 옷 사진을 따로 보인다(2026-12-17). 없으면 옷 사진만.
  // 사진 칸(photoArea)에 함께 넣어 옷 사진이 사람 사진을 가리지 않고 옆에 선다
  if (!showPerson && personUrl) {
    const photo = (
      <img className={frame ? styles.studioPhoto : undefined} src={personUrl} alt={alt} draggable="false"
        style={frame ? undefined : { display: 'block', width, height: 'auto', maxWidth: 'none', userSelect: 'none' }} />
    )
    return (
      <div className={frame ? styles.photoFrame : undefined} role="img" aria-label={alt} style={frame ? undefined : { width }}>
        {frame ? (
          <div className={styles.photoArea}>
            {photo}
            <Pieces pieces={outfitPieces(outfit)} />
          </div>
        ) : photo}
      </div>
    )
  }
  if (!showPerson) {
    return (
      <div className={frame ? styles.photoFrame : undefined} role="img" aria-label={alt} style={frame ? undefined : { width }}>
        <Pieces pieces={outfitPieces(outfit)} alone />
      </div>
    )
  }

  const image = person.loading || dress.checking ? (
    <div className={styles.studioPlaceholder} aria-hidden="true" style={frame ? undefined : { width, height: Math.round(width * 1.5) }} />
  ) : sampleDown ? (
    // 예시 모델 사진이 두 번 다시 받아도 안 되면 깨진 그림 대신 이 자리에서 다시 받는다
    <div role="img" aria-label="예시 모델 사진을 불러오지 못했어요" className={`${styles.studioPlaceholder} ${styles.retryBox}`} style={frame ? undefined : { width, height: Math.round(width * 1.5) }}>
      {/* 자리가 좁으면(컨테이너 120px 이하) 글자 없이 ↻만 보인다 */}
      <button type="button" className={styles.guideButton} onClick={reload} aria-label="다시 불러오기" style={{ whiteSpace: 'nowrap' }}>
        <span aria-hidden="true" className={styles.retryIcon}>↻</span>
        <span className={styles.retryLabel}>다시 불러오기</span>
      </button>
    </div>
  ) : (
    <img
      key={attempt}
      className={frame ? styles.studioPhoto : undefined}
      src={dressed ?? (sampleTries ? `${person.src}?retry=${sampleTries}` : person.src)}
      onError={() => {
        if (dressed || !person.sample) {
          markBroken(dressed ?? person.src)
          return
        }
        if (sampleTries < 2) setSampleTries((n) => n + 1)
        else setSampleDown(true)
        setAttempt((n) => n + 1)
      }}
      alt={person.sample ? `${alt} · 예시 모델` : dressed ? alt : pieces.length ? `${alt} · 옷은 아직 입히지 않은 내 모델` : alt}
      draggable="false"
      style={frame ? undefined : { display: 'block', width, height: 'auto', maxWidth: 'none', userSelect: 'none' }}
    />
  )
  if (!frame) return image
  const canDress = own && !dressed && dress.count > 0

  // 안내 카드(사진 아래 한 줄): 입히는 중 → 입혀 보기 → 예시 모델 · 불러오기 실패 · 입히지 않은 내 모델 순으로 하나만
  let guide = null
  const who = person.sample ? '예시 모델' : '내 모델'
  if (canDress && dress.running) {
    guide = <Guide icon="wait" title={tryOn ? `${who}에 코디를 입히고 있어요` : '입히는 중'} sub={tryOn ? '1분 안팎 걸려요' : null} live />
  } else if (canDress && tryOn && !dress.checking) {
    guide = (
      <Guide
        icon={dress.error ? 'alert' : 'shirt'}
        title={dress.error ?? (person.sample ? `예시 모델에 옷 ${dress.count}벌을 입혀 볼 수 있어요` : `옷 ${dress.count}벌을 입혀 볼 수 있어요`)}
        sub={dress.error ? null : dress.samples > 0 ? `사진 없는 옷 ${dress.samples}벌은 견본 옷 사진으로 입혀요` : person.sample ? '내 아바타를 만들면 내 모습으로 입혀 봐요' : null}
        alert={Boolean(dress.error)}
        hideText={!controls}
      >
        <button type="button" className={styles.guideButton} onClick={dress.start}>
          {dress.error ? '다시 입혀 보기' : '입혀 보기'}
        </button>
        {person.sample && controls && <SampleModelPicker value={person.gender} />}
      </Guide>
    )
  } else if (controls && dressed && person.sample) {
    guide = (
      <Guide icon="person" title="예시 모델에 입힌 사진이에요" sub="내 아바타를 만들면 내 모습으로 입혀 봐요">
        <SampleModelPicker value={person.gender} />
      </Guide>
    )
  } else if (controls && !person.loading && (person.sample || pieces.length > 0)) {
    guide = person.failed ? (
      <Guide icon="alert" title="내 아바타 사진을 불러오지 못했어요" sub="잠시 예시 모델로 보여 드려요" alert>
        <button type="button" className={styles.guideButton} onClick={reload}>
          다시 불러오기
        </button>
        <SampleModelPicker value={person.gender} />
      </Guide>
    ) : person.sample ? (
      <Guide icon="person" title="예시 모델이에요" sub="내 아바타를 만들면 내 모습으로 바뀌어요">
        <SampleModelPicker value={person.gender} />
      </Guide>
    ) : (
      <Guide icon="shirt" title="옷은 아직 입히지 않은 내 모델이에요" sub="옆의 견본 옷 사진으로 코디를 봐 주세요" />
    )
  }

  return (
    <>
      <div className={styles.photoArea}>
        {image}
        <Pieces pieces={pieces} />
      </div>
      {guide}
    </>
  )
}

const ICONS = {
  person: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />,
  alert: <path d="M12 8v5m0 3.5v.01M12 3l9.5 17h-19L12 3Z" />,
  shirt: <path d="m8 4-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z" />,
  wait: <path d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
}

// 아바타 사진 아래 안내 카드: 아이콘 · 제목 · 한 줄 설명, 오른쪽에 버튼
function Guide({ icon, title, sub, alert = false, live = false, hideText = false, children }) {
  return (
    <div className={`${styles.guide} ${alert ? styles.guideAlert : ''}`}>
      {!hideText && (
        <>
          <span className={styles.guideIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {ICONS[icon]}
            </svg>
          </span>
          <span className={styles.guideText} role={alert ? 'alert' : live ? 'status' : undefined}>
            <b>{title}</b>
            {sub && <span>{sub}</span>}
          </span>
        </>
      )}
      {children && <span className={styles.guideActions}>{children}</span>}
    </div>
  )
}
