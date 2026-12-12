import { Logo } from './Logo.jsx'
import styles from './TopBar.module.css'

// 뒤로 가기 + 가운데 로고. back이 없으면 로고만 가운데에 둔다.
export function TopBar({ onBack, backLabel = '뒤로', right }) {
  if (!onBack) {
    return (
      <div className={styles.bar}>
        <Logo />
        {right ?? <span />}
      </div>
    )
  }
  return (
    <div className={styles.bar}>
      <button type="button" className={styles.back} onClick={onBack} aria-label={backLabel}>
        ‹
      </button>
      <Logo />
      <span className={styles.slot} />
    </div>
  )
}
