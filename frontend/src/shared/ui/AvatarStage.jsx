import { FitAvatar } from '../renderer/FitAvatar.jsx'
import styles from './AvatarStage.module.css'

// 베이지 그라데이션 판 위에 아바타를 세운다.
export function AvatarStage({ outfit, avatarWidth, width, height, radius = 20, dim = 1, className = '' }) {
  return (
    <div className={`${styles.stage} ${className}`} style={{ width, height, borderRadius: radius }}>
      <div className={styles.figure} style={{ opacity: dim }}>
        <FitAvatar outfit={outfit} width={avatarWidth} />
      </div>
    </div>
  )
}
