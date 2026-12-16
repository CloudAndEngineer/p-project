import { isConfirmed, sourceOf } from '../model/draft.js'
import styles from './avatar.module.css'

// 아바타 만들기 4단계(PRD v5 7-1). 화면 ID는 AvatarCreatePage의 SCREEN_ID
const STAGES = [
  ['facePhoto', '얼굴 사진'],
  ['faceCheck', '얼굴 값'],
  ['body', '몸 정보'],
  ['confirm', '확인'],
]

export function Progress({ step, done = false }) {
  const at = STAGES.findIndex(([key]) => key === step)
  return (
    <ol className={styles.progress} aria-label={`4단계 중 ${at + 1}단계 · ${STAGES[at][1]}`}>
      {STAGES.map(([key, label], i) => (
        <li key={key} data-state={i < at || done ? 'done' : i === at ? 'now' : 'todo'} aria-current={i === at ? 'step' : undefined}>
          {label}
        </li>
      ))}
    </ol>
  )
}

export function StepHead({ title, sub }) {
  return (
    <div className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
      {sub && <p className={styles.sub}>{sub}</p>}
    </div>
  )
}

const BADGES = {
  DEFAULT: ['기본값', styles.badgeDefault],
  AI: ['사진 분석', styles.badgeAi],
  EDITED: ['직접 고름', styles.badgeEdited],
  CONFIRMED: ['확인함', styles.badgeAi],
  CHECK: ['확인 필요', styles.badgeCheck],
}

// 값 출처 배지. text를 주면 문구만 바꾼다(예: "기본값 · 20대 초반 평균").
export function SourceBadge({ source, text }) {
  const [label, cls] = BADGES[source] ?? BADGES.DEFAULT
  return <span className={`${styles.badge} ${cls}`}>{text ?? label}</span>
}

// 칩 묶음 오른쪽의 값 출처 배지. 사진 값을 그대로 다시 고르면 "확인함"으로 바뀐다.
export function ValueBadge({ draft, k, defaultText }) {
  const source = isConfirmed(draft, k) ? 'CONFIRMED' : sourceOf(draft, k)
  return <SourceBadge source={source} text={source === 'DEFAULT' ? defaultText : undefined} />
}

export function Section({ title, sub, badge, children, className = '' }) {
  return (
    <section className={`${styles.section} ${className}`}>
      <div className={styles.sectionHead}>
        <b className={styles.sectionTitle}>
          {title}
          {sub && <small>{sub}</small>}
        </b>
        {badge}
      </div>
      {children}
    </section>
  )
}

// 하나만 고르는 칩. layout: chips(줄바꿈) · grid2 · grid3 · grid4 · even. 고른 칩을 다시 누르면 allowClear일 때 풀린다.
export function Chips({ label, options, value, onChange, layout = 'chips', tall = false, allowClear = false, disabled = false }) {
  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={`${styles[layout]} ${disabled ? styles.disabled : ''}`}>
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          role="radio"
          aria-checked={value === o.code}
          disabled={disabled}
          className={tall ? styles.chipTall : styles.chip}
          onClick={() => onChange(allowClear && value === o.code ? null : o.code)}
        >
          {o.dots && (
            <span className={styles.dots} aria-hidden="true">
              {o.dots.map((c) => (
                <i key={c} className={styles.dot} style={{ background: c }} />
              ))}
            </span>
          )}
          {o.label}
          {tall && o.desc ? <small>{o.desc}</small> : null}
        </button>
      ))}
    </div>
  )
}

// 색 동그라미. hex가 없으면 "?" 동그라미(잘 모르겠어요).
export function Swatches({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.swatches}>
      {options.map((o) => (
        <button key={o.code} type="button" role="radio" aria-checked={value === o.code} className={styles.swatch} onClick={() => onChange(o.code)}>
          <i style={o.hex ? { background: o.hex } : undefined}>{o.hex ? '' : '?'}</i>
          {o.label}
        </button>
      ))}
    </div>
  )
}
