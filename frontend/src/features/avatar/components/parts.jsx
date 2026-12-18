import { sourceOf } from '../model/draft.js'
import styles from './avatar.module.css'

// 아바타 만들기 단계(PRD v5 7-1). 얼굴 사진이 있으면 얼굴 값 단계가 없다. 화면 ID는 AvatarCreatePage의 SCREEN_ID
const STAGES = { start: '시작', faceCheck: '얼굴 값', body: '몸 정보', confirm: '확인' }

export function Progress({ step, hasFace = false, done = false }) {
  const keys = Object.keys(STAGES).filter((key) => !(hasFace && key === 'faceCheck'))
  const at = keys.indexOf(step)
  return (
    <ol className={styles.progress} aria-label={`${keys.length}단계 중 ${at + 1}단계 · ${STAGES[step]}`}>
      {keys.map((key, i) => (
        <li key={key} data-state={i < at || done ? 'done' : i === at ? 'now' : 'todo'} aria-current={i === at ? 'step' : undefined}>
          {STAGES[key]}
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
  PHOTO: ['사진 참고', styles.badgePhoto],
  DEFAULT: ['기본', styles.badgeDefault],
}

// 값 출처 배지. 직접 고른 값은 당연한 경우라 배지를 달지 않고, 확인할 값(기본값 · 사진 참고)에만 단다(avatar.md 1-3).
// 고르지 않은 값(NONE)은 값 자리에 "고르지 않음"이라고 쓰므로 배지를 달지 않는다.
export function ValueBadge({ draft, k, photos }) {
  const badge = BADGES[sourceOf(draft, k, photos)]
  return badge ? <span className={`${styles.badge} ${badge[1]}`}>{badge[0]}</span> : null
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
export function Swatches({ label, options, value, onChange, allowClear = false }) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.swatches}>
      {options.map((o) => (
        <button key={o.code} type="button" role="radio" aria-checked={value === o.code} className={styles.swatch} onClick={() => onChange(allowClear && value === o.code ? null : o.code)}>
          <i style={o.hex ? { background: o.hex } : undefined}>{o.hex ? '' : '?'}</i>
          {o.label}
        </button>
      ))}
    </div>
  )
}
