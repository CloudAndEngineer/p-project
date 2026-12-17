import { FitAvatar } from '../renderer/FitAvatar.jsx'
import styles from './AvatarStage.module.css'

// 베이지 그라데이션 판 위에 아바타(실사 내 모델 또는 예시 모델 사진)를 세운다. children은 판 위에 겹쳐 놓을 표시(배지·눈금 등).
// frame: 판을 사진으로 채운다. 아니면 avatarWidth 폭의 사진을 판 아래쪽에 세운다.
// look이 없으면(친구 투표 방문자) 사람 없이 견본 옷 사진만 보인다(FitAvatar).
// garments: 코디의 내 옷 목록. 이 코디를 내 모델에 입힌 사진이 있으면 그 사진을 보인다. tryOn: 없으면 [입혀 보기] 버튼(크레딧 사용)
export function AvatarStage({ outfit, garments, look, personUrl, avatarWidth, width, height, radius = 20, dim = 1, frame = false, controls = true, tryOn = false, light = false, className = '', alt, children }) {
  return (
    <div className={`${styles.stage} ${light ? styles.stageLight : ''} ${className}`} style={{ width, height, borderRadius: radius }}>
      <div className={frame ? styles.photoFrame : styles.figure} style={{ opacity: dim }}>
        <FitAvatar outfit={outfit} garments={garments} look={look} personUrl={personUrl} width={avatarWidth} alt={alt} frame={frame} controls={controls} tryOn={tryOn} />
      </div>
      {children}
    </div>
  )
}
