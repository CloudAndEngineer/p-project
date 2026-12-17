import { useEffect, useState } from 'react'
import { EXAMPLE_CHIPS, EXAMPLE_FITS } from '../model/example.js'
import { ExamplePhoto } from './ExamplePhoto.jsx'
import styles from '../pages/LandingPage.module.css'

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// 첫 화면의 결과 예시(PRD v5 7-0, 채택 UI 01). 예시 옷장으로 만든 BEST · 코디 2 · 코디 3을 큰 사진으로 돌려 보이고,
// 사진 위에 그 코디의 "입은 옷"을 얹어 내 옷장의 옷으로 고른다는 점을 보인다. 사진을 누르면 그 코디의 결과 예시(/example)로 간다.
// 자동으로 넘기다가, 사용자가 탭을 고르거나 마우스 · 키보드로 머물면 멈춘다. 움직임 줄이기 설정이면 자동으로 넘기지 않는다.
export function ExampleShowcase({ rotateMs, onOpen }) {
  const [index, setIndex] = useState(0)
  const [hold, setHold] = useState(false)
  const [picked, setPicked] = useState(false)
  const auto = !hold && !picked && !reduceMotion()
  useEffect(() => {
    if (!auto) return undefined
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % EXAMPLE_FITS.length), rotateMs)
    return () => window.clearInterval(timer)
  }, [auto, rotateMs])
  const fit = EXAMPLE_FITS[index]

  return (
    <section
      className={styles.example}
      aria-label="코디 결과 예시"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <div className={styles.exampleHead}>
        <span className={styles.exampleKicker}>예시 옷장으로 받은 오늘의 코디</span>
        <span className={styles.exampleMeta}>{EXAMPLE_CHIPS.map((c) => c.text).join(' · ')}</span>
      </div>

      <button type="button" className={styles.slides} onClick={() => onOpen(fit.key)} aria-label={`예시 ${fit.label} 결과 크게 보기`}>
        {EXAMPLE_FITS.map((f, i) => (
          <span key={f.key} className={`${styles.slide} ${i === index ? styles.slideOn : i === (index + EXAMPLE_FITS.length - 1) % EXAMPLE_FITS.length ? styles.slidePrev : ''}`} aria-hidden={i !== index}>
            <ExamplePhoto src={f.photo} height="100%" radius={14} className={styles.slidePhoto} />
          </span>
        ))}
        <b className={index === 0 ? styles.bestTag : styles.figTag}>{fit.label}</b>
        {/* 사진 위 "입은 옷": 코디가 바뀌면 새로 올라온다(key) */}
        <span key={fit.key} className={styles.wornCard}>
          <span className={styles.wornTitle}>내 옷장에서 고른 옷</span>
          <span className={styles.wornList}>
            {fit.items.map((g, i) => (
              <span key={g.garmentId} className={styles.wornItem} style={{ animationDelay: `${120 + i * 70}ms` }}>
                <span className={styles.wornDot} style={{ background: g.colorHex }} aria-hidden="true" />
                {g.name}
              </span>
            ))}
          </span>
        </span>
      </button>

      <div className={styles.picker} role="group" aria-label="예시 코디 고르기">
        {EXAMPLE_FITS.map((f, i) => (
          <button
            key={f.key}
            type="button"
            className={`${styles.pick} ${i === index ? styles.pickOn : ''}`}
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i)
              setPicked(true)
            }}
          >
            <span className={styles.pickLabel}>{f.label}</span>
            <span className={styles.pickBar} aria-hidden="true">
              {i === index && <span key={`${index}-${auto}`} className={auto ? styles.pickFill : styles.pickFull} style={{ animationDuration: `${rotateMs}ms` }} />}
            </span>
          </button>
        ))}
      </div>

      <ul key={fit.key} className={styles.chips} aria-label={`${fit.label} 코디를 고른 이유`}>
        {fit.reasons.map((r, i) => (
          <li key={r} className={styles.chip} style={{ animationDelay: `${i * 60}ms` }}>
            {r}
          </li>
        ))}
      </ul>

      <button type="button" className={styles.exampleMore} onClick={() => onOpen(null)}>
        예시 옷장으로 만든 결과 전체 보기 <span aria-hidden="true">›</span>
      </button>
    </section>
  )
}
