import { FitAvatar } from '../renderer/FitAvatar.jsx'
import { AVATAR_VIEWBOX, avatarHeight } from '../renderer/buildAvatarSvg.js'
import styles from './AvatarStage.module.css'

const FIT_PAD = 16 // fit: 위아래에 남길 여백(px)

// 베이지 그라데이션 판 위에 아바타를 세운다. children은 판 위에 겹쳐 놓을 표시(배지·눈금 등).
// fit: 판 높이(height, 숫자)에 맞춰 아바타 폭을 줄이고 가운데에 둔다. 키가 큰 아바타도 머리부터 신발까지 잘리지 않는다.
//      avatarWidth는 최대 폭으로 쓴다. 비율은 렌더러 그대로(늘이거나 자르지 않음).
export function AvatarStage({ outfit, look, avatarWidth, width, height, radius = 20, dim = 1, fit = false, className = '', alt, children }) {
  let w = avatarWidth
  if (fit && typeof height === 'number') {
    const fitW = Math.floor(((height - FIT_PAD * 2) * AVATAR_VIEWBOX.width) / avatarHeight(look))
    w = Math.min(avatarWidth ?? fitW, fitW)
  }
  return (
    <div className={`${styles.stage} ${fit ? styles.stageFit : ''} ${className}`} style={{ width, height, borderRadius: radius }}>
      <div className={fit ? styles.figureFit : styles.figure} style={{ opacity: dim }}>
        <FitAvatar outfit={outfit} look={look} width={w} alt={alt} />
      </div>
      {children}
    </div>
  )
}
