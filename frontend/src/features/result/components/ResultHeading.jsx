import styles from './result.module.css'

// 코디 결과 제목 + 제목 아래 조건 칩(착용일 · 날씨 · 기준). 결과 화면과 결과 예시가 함께 쓴다.
// chips: [{ key, icon?: 'date' | 'temp' | 'rain', text, muted? }]
export function ResultHeading({ title, chips = [] }) {
  return (
    <header className={styles.resultHeading}>
      <h1>{title}</h1>
      {chips.length > 0 && (
        <ul className={styles.metaChips} aria-label="코디 조건">
          {chips.map((c) => (
            <li key={c.key} className={c.muted ? styles.metaChipMuted : styles.metaChip}>
              {c.icon && <ChipIcon name={c.icon} />}
              {c.text}
            </li>
          ))}
        </ul>
      )}
    </header>
  )
}

function ChipIcon({ name }) {
  const common = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (name === 'date') return <svg {...common}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
  if (name === 'temp') return <svg {...common}><path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" /></svg>
  if (name === 'rain') return <svg {...common}><path d="M7 15a5 5 0 1 1 9.9-1H18a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6ZM9 21l-1 2M13 21l-1 2" /></svg>
  return null
}
