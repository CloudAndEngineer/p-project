import { TabBar } from './TabBar.jsx'
import styles from './Screen.module.css'

// 화면 하나의 바탕(중앙 정렬 앱 뷰). 모든 화면이 같은 앱 컨테이너(최대 480px, 가운데)를 쓴다.
// 예전 width 값(narrow · landing · wide · home)을 넘기는 호출부가 있지만 지금은 폭이 하나라 쓰지 않는다.
// status: 안내 화면(메일 확인·완료·만료). 휴대폰에서 위쪽에 여백을 조금 둔다.
// tabs: 하단 탭(홈 · 코디 · 옷장 · 내 아바타). 돌아다니는 화면(홈 · C3 · R6 · 내 아바타)에만 켠다(PRD v5 7-0)을 붙인다. 아래쪽에 탭 높이만큼 여백을 두어 마지막 카드가 가려지지 않게 한다.
export function Screen({ gap = 18, align, status = false, tabs = false, tone, children }) {
  return (
    <div className={`${styles.page} ${tabs ? styles.withTabs : ''}`} data-tone={tone}>
      <div className={styles.column}>
        <main className={`${styles.main} ${align === 'center' ? styles.center : ''} ${status ? styles.status : ''}`} style={{ gap }}>
          {children}
        </main>
      </div>
      {tabs && <TabBar />}
    </div>
  )
}

// 남은 높이를 채워 아래쪽 버튼을 화면 바닥으로 민다.
export function Spacer({ min = 8 }) {
  return <div style={{ flex: 1, minHeight: min }} />
}
