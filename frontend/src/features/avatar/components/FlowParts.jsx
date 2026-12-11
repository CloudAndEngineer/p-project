import { useId } from 'react'
import { HEIGHT_MAX, HEIGHT_MIN } from '../model/options.js'
import styles from './flow.module.css'

// "2 / 4 · 얼굴" + 제목. thumb가 있으면 왼쪽에 사진 썸네일을 둔다.
export function StepHeader({ step, title, thumb, done = false }) {
  return (
    <div className={styles.stepHeader}>
      {thumb && <img className={styles.headerThumb} src={thumb} alt="" />}
      <div className={styles.headerText}>
        <span className={done ? styles.stepDone : styles.step}>{step}</span>
        <h1 className={styles.stepTitle}>{title}</h1>
      </div>
    </div>
  )
}

const BADGES = {
  AI: ['AI 추정', styles.badgeAi],
  EDITED: ['내가 고침', styles.badgeEdited],
  USER: ['직접 선택', styles.badgeEdited],
  DEFAULT: ['기본값', styles.badgeDefault],
  CHECK: ['확인 필요', styles.badgeCheck],
}

// 값 출처 배지(avatar.md 1-3). note는 "AI 추정 · 신뢰 보통"처럼 뒤에 붙는 말.
export function SourceBadge({ source, note }) {
  const [label, cls] = BADGES[source] ?? BADGES.DEFAULT
  return <span className={`${styles.badge} ${cls}`}>{source === 'AI' && note ? `${label} · ${note}` : label}</span>
}

export function Card({ title, sub, badge, children, highlight = false }) {
  return (
    <section className={`${styles.card} ${highlight ? styles.cardHighlight : ''}`}>
      <div className={styles.cardHead}>
        <b className={styles.cardTitle}>
          {title}
          {sub && <span className={styles.cardSub}> {sub}</span>}
        </b>
        {badge}
      </div>
      {children}
    </section>
  )
}

// 하나만 고르는 칩 묶음. options: [{ code, label, desc? }]
export function ChipGroup({ label, options, value, onChange, layout = 'wrap', size = 'normal' }) {
  return (
    <div role="radiogroup" aria-label={label} className={`${styles.chips} ${styles[layout]}`}>
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          role="radio"
          aria-checked={value === o.code}
          className={`${styles.chip} ${size === 'small' ? styles.chipSmall : ''} ${o.desc && layout === 'list' ? styles.chipRow : ''}`}
          onClick={() => onChange(o.code)}
        >
          {o.swatch && (
            <span className={styles.swatch} aria-hidden="true">
              {o.swatch.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
          )}
          <span className={styles.chipLabel}>{o.label}</span>
          {o.desc && layout === 'list' && <span className={styles.chipDesc}>{o.desc}</span>}
        </button>
      ))}
    </div>
  )
}

// 피부톤 색 동그라미. 호수는 화면에 함께 보여 준다(avatar.md 1-5).
export function SkinSwatches({ options, value, onChange, compact = false }) {
  return (
    <div role="radiogroup" aria-label="피부톤" className={`${styles.skins} ${compact ? styles.skinsCompact : ''}`}>
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          role="radio"
          aria-checked={value === o.code}
          aria-label={`${o.label} · ${o.desc}`}
          title={`${o.label} · ${o.desc}`}
          className={styles.skin}
          style={{ background: o.hex }}
          onClick={() => onChange(o.code)}
        />
      ))}
    </div>
  )
}

// 키: − / 숫자 직접 입력 / +. 140~210cm(FR-34).
export function HeightStepper({ value, onChange, compact = false }) {
  const id = useId()
  const set = (v) => onChange(Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, v)))
  return (
    <div className={`${styles.stepper} ${compact ? styles.stepperCompact : ''}`}>
      <button type="button" className={styles.stepBtn} aria-label="키 1cm 줄이기" onClick={() => set(value - 1)} disabled={value <= HEIGHT_MIN}>
        −
      </button>
      <label htmlFor={id} className={styles.stepValue}>
        <input
          id={id}
          className={styles.stepInput}
          type="number"
          inputMode="numeric"
          min={HEIGHT_MIN}
          max={HEIGHT_MAX}
          value={value}
          aria-label="키 (cm)"
          onChange={(e) => {
            const n = parseInt(e.target.value, 10)
            if (!Number.isNaN(n)) onChange(n)
          }}
          onBlur={() => set(value)}
        />
        <span className={styles.stepUnit}>cm</span>
      </label>
      <button type="button" className={styles.stepBtn} aria-label="키 1cm 늘리기" onClick={() => set(value + 1)} disabled={value >= HEIGHT_MAX}>
        +
      </button>
    </div>
  )
}

// 확정 화면의 요약표. rows: [{ label, value, source }]
export function SummaryCard({ rows }) {
  return (
    <dl className={styles.summary}>
      {rows.map((r) => (
        <div key={r.label} className={styles.summaryRow}>
          <dt>{r.label}</dt>
          <dd>
            <b>{r.value}</b>
            <span className={`${styles.tinyTag} ${r.source === 'AI' ? styles.tinyAi : r.source === 'DEFAULT' ? styles.tinyDefault : styles.tinyEdited}`}>
              {r.source === 'AI' ? 'AI' : r.source === 'DEFAULT' ? '기본' : '고침'}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

// 분석 중 화면: 어두운 판 위에 사진과 점·선을 겹친다. 좌표는 사진 기준 0~1.
// lines: [[[x1,y1],[x2,y2]], ...] (선), dots: [[x,y], ...] (점), children: 사진 위 HTML 표시, badge: 오른쪽 위 상태
export function PhotoOverlay({ src, aspect, height, lines = [], lineColor = '#7CFFB2', dashed = false, extraLines = [], dots = [], badge, children }) {
  const width = aspect ? Math.round(height * aspect) : Math.round(height * 0.75)
  const pct = (v) => `${(v * 100).toFixed(2)}%`
  return (
    <div className={styles.scanBox} style={{ height }}>
      <div className={styles.scanPhoto} style={{ width, height }}>
        <img src={src} alt="분석 중인 사진" className={styles.scanImg} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className={styles.scanSvg} aria-hidden="true">
          {lines.map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={lineColor} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeDasharray={dashed ? '4 3' : undefined} />
          ))}
          {extraLines.map(([a, b], i) => (
            <line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#ff8a4c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {dots.map(([x, y], i) => (
          <span key={i} className={styles.scanDot} style={{ left: pct(x), top: pct(y) }} />
        ))}
        {children}
      </div>
      {badge}
    </div>
  )
}
