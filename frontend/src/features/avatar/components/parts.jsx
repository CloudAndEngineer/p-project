import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { AVATAR_VIEWBOX, avatarHeight } from '../../../shared/renderer/buildAvatarSvg.js'
import { PLAIN_OUTFIT } from '../model/options.js'
import styles from './avatar.module.css'


const STAGES = ['얼굴', '몸', '다듬기']

// ① 얼굴 / ② 몸 / ③ 다듬기. done이면 마지막에 ✓. stage -1 = 아직 시작 전(1-1 시작 화면)
export function Progress({ stage, done = false }) {
  const label = stage < 0 ? '3단계 · 얼굴 → 몸 → 다듬기' : `3단계 중 ${stage + 1}단계 · ${STAGES[stage]}`
  return (
    <ol className={styles.progress} aria-label={label}>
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
        <FitAvatar outfit={PLAIN_OUTFIT} look={look} width={imgW} alt={alt} reuseLatest faceFrame={{ width, height, left: (width - imgW) / 2, top: -height * 0.02 }} />
      </div>
      {tag && <span className={`${styles.stageTag} ${styles.stageTagBottom}`}>{tag}</span>}
    </div>
  )
}

// 전신. ruler: 실제 키 눈금(cm), marks: 빨간 부위 표시
// width: 숫자(px) 또는 '100%'(본문 폭). tagAt: 꼬리표 자리(left · right 위쪽)
export function AvatarFull({ look, height = 300, width, tag, tagAt = 'right', fade = false, children, ruler = false, heightCm, marks = [], alt = '아바타 전신' }) {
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
        {/* 실사 사진은 배경을 지운 사람만(머리끝~발끝)을 그림과 같은 높이로 둔다. 그래서 키 눈금 · 부위 표시(%)가 그림과 같은 자리에 맞는다 */}
        <FitAvatar outfit={PLAIN_OUTFIT} look={look} width={figW} alt={alt} reuseLatest bodyHeight={figH} />
      </div>
      {/* 부위 표시(%)는 그림 둘레 상자 기준이다. 판을 넓혀도 가운데 상자(기본 폭) 안에 그린다. */}
      {marks.length > 0 && (
        <div className={styles.markBox} style={{ width: Math.round(height * 0.58) }}>
          {marks.map((m) => (
            <div key={m.key} className={styles.mark} style={m.style} aria-hidden="true" />
          ))}
        </div>
      )}
      {/* 전신은 발끝을 가리지 않게 꼬리표를 위쪽에 둔다(시안 1-8 오른쪽 · 1-9 왼쪽) */}
      {tag && <span className={`${styles.stageTag} ${tagAt === 'right' ? styles.stageTagRight : ''}`}>{tag}</span>}
      {children}
    </div>
  )
}
