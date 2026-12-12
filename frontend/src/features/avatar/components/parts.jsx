import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { AVATAR_VIEWBOX, avatarHeight } from '../../../shared/renderer/buildAvatarSvg.js'
import { PLAIN_OUTFIT } from '../model/options.js'
import styles from './avatar.module.css'


const STAGES = ['얼굴', '몸', '다듬기']

// ① 얼굴 / ② 몸 / ③ 다듬기. done이면 마지막에 ✓
export function Progress({ stage, done = false }) {
  return (
    <ol className={styles.progress} aria-label={`${stage + 1}단계 중 3단계 · ${STAGES[stage]}`}>
      {STAGES.map((s, i) => (
        <li key={s} data-state={i < stage || done ? 'done' : i === stage ? 'now' : 'todo'} aria-current={i === stage ? 'step' : undefined}>
          {'①②③'[i]} {s}
          {done && i === 2 ? ' ✓' : ''}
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
  EDITED: ['수정함', styles.badgeEdited],
  CHECK: ['확인 필요', styles.badgeCheck],
}

// 값 출처 배지. text를 주면 문구만 바꾼다(예: "기본값 · 20대 초반 평균").
export function SourceBadge({ source, text }) {
  const [label, cls] = BADGES[source] ?? BADGES.DEFAULT
  return <span className={`${styles.badge} ${cls}`}>{text ?? label}</span>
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

// 상반신만 크게(얼굴 확인·편집기 미리보기)
export function AvatarBust({ look, width = 206, height = 250, tag, fade = false, alt = '아바타 얼굴' }) {
  const imgW = width * 1.55
  return (
    <div className={`${styles.stage} ${fade ? styles.fadeIn : ''}`} style={{ width, height }}>
      <div className={styles.bustImg} style={{ left: (width - imgW) / 2, top: -height * 0.02 }}>
        <FitAvatar outfit={PLAIN_OUTFIT} look={look} width={imgW} alt={alt} />
      </div>
      {tag && <span className={`${styles.stageTag} ${styles.stageTagBottom}`}>{tag}</span>}
    </div>
  )
}

// 전신. ruler: 실제 키 눈금(cm), marks: 빨간 부위 표시
export function AvatarFull({ look, height = 300, width, tag, fade = false, ruler = false, heightCm, marks = [], alt = '아바타 전신' }) {
  const units = avatarHeight(look)
  // 눈금을 쓸 때는 키 차이가 보이도록 200cm 기준으로 같은 축척을 쓴다.
  const scale = ruler ? (height - 16) / 200 : null
  const figH = ruler ? Math.round(heightCm * scale) : height - 18
  const figW = Math.round((figH * AVATAR_VIEWBOX.width) / units)
  const w = width ?? Math.round(height * 0.62)
  return (
    <div className={`${styles.stage} ${fade ? styles.fadeIn : ''}`} style={{ width: w, height }}>
      {ruler && (
        <div className={styles.ruler} aria-hidden="true">
          {[190, 180, 170, 160, 150].map((cm) => (
            <div key={cm} className={styles.rulerTick} style={{ bottom: 8 + cm * scale }}>
              <span>{cm}</span>
            </div>
          ))}
          <div className={styles.rulerLine} style={{ bottom: 8 + heightCm * scale }}>
            <span>{heightCm}cm</span>
          </div>
        </div>
      )}
      <div className={styles.fullFigure} style={{ bottom: 8 }}>
        <FitAvatar outfit={PLAIN_OUTFIT} look={look} width={figW} alt={alt} />
      </div>
      {marks.map((m) => (
        <div key={m.key} className={styles.mark} style={m.style} aria-hidden="true" />
      ))}
      {tag && <span className={`${styles.stageTag} ${styles.stageTagBottom}`}>{tag}</span>}
    </div>
  )
}
