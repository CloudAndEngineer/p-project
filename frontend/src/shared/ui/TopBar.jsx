import { Logo } from './Logo.jsx'
import styles from './TopBar.module.css'

// 뒤로 가기 + 가운데 로고 + 오른쪽 자리.
// onLater: 단계 화면 오른쪽 위 [나중에 하기](PRD v5 7-0). 하던 값을 이 기기에 저장하고 홈으로 가는 일은 화면이 한다.
// right: 오른쪽 자리에 다른 것을 둘 때(onLater가 있으면 onLater가 먼저).
export function TopBar({ onBack, backLabel = '뒤로', right, onLater }) {
  const rightSlot = onLater ? (
    <button type="button" className={styles.later} onClick={onLater}>
      나중에 하기
    </button>
  ) : (
    right
  )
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
