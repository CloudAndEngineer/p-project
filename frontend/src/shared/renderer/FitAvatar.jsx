import { useMemo } from 'react'
import { AVATAR_VIEWBOX, avatarHeight, buildAvatarSvg } from './buildAvatarSvg.js'

import { useRealisticAvatar } from './realisticAvatar.js'
import styles from '../ui/AvatarStage.module.css'

const cache = new Map()

function avatarSrc(outfit, look) {
  const key = JSON.stringify([outfit ?? {}, look ?? {}])
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildAvatarSvg(outfit, look)))
  return cache.get(key)
}

// 같은 outfit·look이면 같은 그림을 그린다. look(아바타 선택값)이 없으면 기본 체형이다.
// 키가 크면 그림이 위로 길어진다(너비는 그대로).
// faceFrame: 상반신 판(AvatarBust)에서 실사 사진이 있으면 얼굴 부분을 판 크기에 꽉 차게 보여 준다. { width, height, left, top }는 판 기준 그림 자리.
// bodyHeight: 키 눈금 화면. 실사 사진이 있으면 머리끝~발끝을 이 높이(px)에 맞춰 보여 준다(사람 영역을 찾지 못한 사진은 그림 그대로).
export function FitAvatar({ outfit, garmentReferences, look, width = 120, alt = '아바타 착장', frame = false, reuseLatest = false, autoGenerate = false, controls = true, faceFrame, bodyHeight }) {
  const { image: photo, loading, fallback, similar, exact, checking, available, pending, failed, reason, generateOnClick } = useRealisticAvatar(outfit, look, garmentReferences, { reuseLatest, autoGenerate })
  const src = useMemo(() => avatarSrc(outfit, look), [outfit, look])
  // 키 눈금 화면에서 사람 영역을 찾지 못한 사진은 눈금이 어긋나므로 그림을 쓴다
  const usablePhoto = bodyHeight && !photo?.body ? null : photo
  const height = Math.round((width * avatarHeight(look)) / AVATAR_VIEWBOX.width)
  // 사진을 확인하거나 만드는 동안만 빈 판. 실사 사진을 못 쓰면(키 · 기본 모델 사진 없음 등) 2D 그림을 보여 준다
  const awaitingPhoto = frame && available && !photo && (loading || pending)
  const imageStyle = frame
    ? undefined
    : { width, height, maxWidth: 'none' }
  // 사진이 있는지 확인하는 동안: 예전 그림을 비추지 않고 같은 크기의 빈 자리만 둔다
  if (loading && !frame) {
    if (faceFrame) return null
    return <div aria-hidden="true" style={{ width: bodyHeight ? Math.round(bodyHeight * 0.4) : width, height: bodyHeight ?? height }} />
  }
  if (bodyHeight && usablePhoto?.body) {
    // 배경을 지운 사진이면 사람만 그대로, 아니면 양옆을 흐리게 해서 사진 배경 경계를 감춘다
    const fade = photo.body.cutout ? {} : { mixBlendMode: 'multiply', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)', maskImage: 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)' }
    return <img src={photo.body.src} alt={alt} draggable="false" style={{ display: 'block', height: bodyHeight, width: Math.round(bodyHeight * photo.body.aspect), maxWidth: 'none', userSelect: 'none', ...fade }} />
  }
  if (faceFrame && usablePhoto?.face) {
    return (
      <img src={photo.face} alt={alt} draggable="false" style={{ position: 'absolute', left: -faceFrame.left, top: -faceFrame.top, width: faceFrame.width, height: faceFrame.height, maxWidth: 'none', objectFit: 'cover', objectPosition: 'center 30%', userSelect: 'none' }} />
    )
  }
  return (
    <>
      {frame && usablePhoto?.edges && (
        <div
          aria-hidden="true"
          className={styles.studioBackdrop}
          style={{ backgroundImage: photo.edges.map((edge) => `url("${edge}")`).join(', ') }}
        />
      )}
      {awaitingPhoto ? (
        <div className={styles.studioPlaceholder} aria-hidden="true" />
      ) : (
        <img className={frame ? styles.studioPhoto : undefined} src={(frame ? usablePhoto?.full : usablePhoto?.display) ?? src} alt={alt} draggable="false" style={{ display: 'block', ...imageStyle, userSelect: 'none' }} />
      )}
      {frame && controls && pending && <span className={styles.photoStatus} role="status">실사 이미지를 만들고 있어요</span>}
      {frame && controls && available && !exact && !checking && !pending && !loading && (
        <div className={styles.photoControls}>
          {fallback && !failed && <span role="status" className={styles.photoNote}>기본 모델 사진이에요</span>}
          {similar && !failed && <span role="status" className={styles.photoNote}>비슷한 코디로 만든 사진이에요</span>}
          {failed && <span role="status">{
            reason === 'AVATAR_LIMIT' ? '이번 개발 서버 실행에서 만들 수 있는 실사 이미지 수를 다 썼어요 · 서버를 다시 켜면 다시 만들 수 있어요'
              : reason === 'PROVIDER_CREDITS' ? '실사 생성에 필요한 크레딧이 부족해요'
                : reason === 'NOT_CONFIGURED' ? '실사 생성 설정을 확인해 주세요'
                  : '실사 이미지를 만들지 못했어요'
          }</span>}
          <button type="button" onClick={generateOnClick}>{failed ? '실사 이미지 다시 시도' : '실사 이미지 생성'}</button>
        </div>
      )}
    </>
  )
}
