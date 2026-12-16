import { FitAvatar } from '../renderer/FitAvatar.jsx'
import styles from './AvatarStage.module.css'

// 베이지 그라데이션 판 위에 아바타(실사 내 모델 또는 예시 모델 사진)를 세운다. children은 판 위에 겹쳐 놓을 표시(배지·눈금 등).
// frame: 판을 사진으로 채운다. 아니면 avatarWidth 폭의 사진을 판 아래쪽에 세운다.
// look이 없으면(친구 투표 방문자) 사람 없이 견본 옷 사진만 보인다(FitAvatar).
export function AvatarStage({ outfit, look, avatarWidth, width, height, radius = 20, dim = 1, frame = false, controls = true, light = false, className = '', alt, children }) {
  return (
    <div className={`${styles.stage} ${light ? styles.stageLight : ''} ${className}`} style={{ width, height, borderRadius: radius }}>
      <div className={frame ? styles.photoFrame : styles.figure} style={{ opacity: dim }}>
        <FitAvatar outfit={outfit} look={look} width={avatarWidth} alt={alt} frame={frame} controls={controls} />
      </div>
      {children}
    </div>
  )
}
