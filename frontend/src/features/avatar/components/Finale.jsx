// "아바타가 완성됐어요" 등장 효과: 연한 판 위로 사진이 살며시 떠오른다(avatar.md 1-10).
// 사진을 다 받은 뒤에 시작한다(받기 전에 효과가 끝나 버리지 않게). 동작 줄이기 설정이면 효과 없이 바로 보인다(PRD N-05).
import { useState } from 'react'
import styles from './Finale.module.css'

export function Finale({ src }) {
  const [ready, setReady] = useState(false)
  return (
    <div className={`${styles.stage} ${ready ? styles.play : styles.wait}`}>
      <div className={styles.back} aria-hidden="true" />
      <img className={styles.img} src={src} alt="완성한 내 아바타" onLoad={() => setReady(true)} onError={() => setReady(true)} />
    </div>
  )
}
