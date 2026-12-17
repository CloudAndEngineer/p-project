import { HomeButton } from './HomeButton.jsx'
import { Logo } from './Logo.jsx'
import styles from './TopBar.module.css'

// 뒤로 가기 + 가운데 로고 + 오른쪽 자리.
// home: 오른쪽 끝에 홈 아이콘만 둔다(2026-12-18). 저장할지는 홈을 누른 뒤 LeaveSheet에서 고른다.
// onHome: 홈 아이콘을 누를 때 할 일. 없으면 바로 홈으로 간다.
// right: home이 아닐 때 오른쪽 자리에 둘 것.
export function TopBar({ onBack, backLabel = '뒤로', right, onHome, home = false }) {
  const rightSlot = home ? <HomeButton onHome={onHome} /> : right
  if (!onBack && !rightSlot) {
    return (
      <div className={styles.bar}>
        <Logo />
        <span />
      </div>
    )
  }
  return (
    <div className={styles.bar}>
      {onBack ? (
        <button type="button" className={styles.back} onClick={onBack} aria-label={backLabel}>
          ‹
        </button>
      ) : (
        <span className={styles.slot} />
      )}
      <span className={styles.logo}>
        <Logo />
      </span>
      {rightSlot ?? <span className={styles.slot} />}
    </div>
  )
}
