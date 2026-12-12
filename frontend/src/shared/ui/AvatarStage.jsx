import { FitAvatar } from '../renderer/FitAvatar.jsx'
import styles from './AvatarStage.module.css'

// 베이지 그라데이션 판 위에 아바타를 세운다. children은 판 위에 겹쳐 놓을 표시(배지·눈금 등).
export function AvatarStage({ outfit, look, avatarWidth, width, height, radius = 20, dim = 1, className = '', alt, children }) {
  return (
    <div className={`${styles.stage} ${className}`} style={{ width, height, borderRadius: radius }}>
      <div className={styles.figure} style={{ opacity: dim }}>
        <FitAvatar outfit={outfit} look={look} width={avatarWidth} alt={alt} />
      </div>
      {children}
    </div>
  )
}
