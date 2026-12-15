import { HomeButton } from './HomeButton.jsx'
import { Logo } from './Logo.jsx'
import styles from './TopBar.module.css'

// 뒤로 가기 + 가운데 로고 + 오른쪽 자리.
// onLater: 단계 화면 오른쪽 위 [나중에 하기](PRD v5 7-0). 하던 값을 이 기기에 저장하고 홈으로 가는 일은 화면이 한다.
// right: 오른쪽 자리에 다른 것을 둘 때(onLater가 있으면 onLater가 먼저).
// home: 하단 탭이 없는 로그인 뒤 화면에서 오른쪽 끝에 홈 아이콘을 둔다. onLater가 있으면 홈 아이콘도 하던 값을 남기고 간다.
export function TopBar({ onBack, backLabel = '뒤로', right, onLater, home = false }) {
  const side = onLater ? (
    <button type="button" className={styles.later} onClick={onLater}>
      나중에 하기
    </button>
  ) : (
    right
  )
  const rightSlot = home ? (
    <span className={styles.right}>
      {side}
      <HomeButton onHome={onLater} />
    </span>
  ) : (
    side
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
