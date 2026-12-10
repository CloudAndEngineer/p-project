import styles from './Screen.module.css'

// 화면 하나의 바탕. 시안의 단(column) 너비: 첫 화면 440px, 세션·투표 520px, 나머지 400px.
// status: 안내 화면(메일 확인·완료·만료). 휴대폰에서 위쪽에 여백을 조금 둔다.
export function Screen({ width = 'narrow', gap = 18, align, status = false, children }) {
  return (
    <div className={styles.page}>
      <div className={`${styles.column} ${styles[width]}`}>
        <main className={`${styles.main} ${align === 'center' ? styles.center : ''} ${status ? styles.status : ''}`} style={{ gap }}>
          {children}
        </main>
      </div>
    </div>
  )
}

// 남은 높이를 채워 아래쪽 버튼을 화면 바닥으로 민다.
export function Spacer({ min = 8 }) {
  return <div style={{ flex: 1, minHeight: min }} />
}
