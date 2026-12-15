import { useEffect, useRef } from 'react'
import styles from './result.module.css'

const ITEM = 40 // 칸 높이(px). CSS .wheelItem과 맞춘다
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const pad = (n) => String(n).padStart(2, '0')

// 스크롤로 고르는 한 줄(시 또는 분). 가운데 칸이 고른 값이다. 눌러도 고를 수 있다. disabled(n)이면 흐리게 · 못 고름.
function Wheel({ label, items, value, onChange, disabled, format }) {
  const ref = useRef(null)
  const timer = useRef(null)
  const mounted = useRef(false)
  const programmatic = useRef(0) // 코드가 움직인 스크롤은 값으로 읽지 않는다(이 시각까지)
  // 값이 바뀌면 그 칸을 가운데로. 처음에는 애니메이션 없이 바로.
  useEffect(() => {
    const el = ref.current
    const i = items.indexOf(value)
    if (!el || i < 0 || Math.abs(el.scrollTop - i * ITEM) <= 2) return
    programmatic.current = Date.now() + 600
    if (!mounted.current) el.scrollTop = i * ITEM
    else el.scrollTo({ top: i * ITEM, behavior: 'smooth' })
  }, [value, items])
  useEffect(() => {
    mounted.current = true
  }, [])
  const settle = () => {
    clearTimeout(timer.current)
    if (Date.now() < programmatic.current) return
    timer.current = setTimeout(() => {
      const el = ref.current
      if (!el) return
      const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM)))
      const v = items[i]
      if (disabled(v)) {
        // 지난 시각이면 고를 수 있는 가장 가까운 칸으로
        const next = items.find((x) => !disabled(x))
        if (next != null) onChange(next)
        else el.scrollTo({ top: items.indexOf(value) * ITEM, behavior: 'smooth' })
      } else if (v !== value) onChange(v)
    }, 120)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div className={styles.wheelCol}>
      <span className={styles.wheelLabel}>{label}</span>
      <div className={styles.wheelBox}>
        <ul ref={ref} className={styles.wheel} role="listbox" aria-label={label} tabIndex={0} onScroll={settle}
          onKeyDown={(e) => {
            const i = items.indexOf(value)
            const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
            if (!step) return
            e.preventDefault()
            for (let j = i + step; j >= 0 && j < items.length; j += step) if (!disabled(items[j])) return onChange(items[j])
          }}>
          {items.map((n) => (
            <li key={n} role="option" aria-selected={n === value} aria-disabled={disabled(n) || undefined}
              className={`${styles.wheelItem} ${n === value ? styles.wheelOn : ''} ${disabled(n) ? styles.wheelOff : ''}`}
              onClick={() => !disabled(n) && onChange(n)}>
              {format(n)}
            </li>
          ))}
        </ul>
        <span className={styles.wheelMark} aria-hidden="true" />
      </div>
    </div>
  )
}

// 마감 시간 고르기(시 · 분 스크롤). minMinutes: 고른 날짜가 오늘이면 지금 이후만(하루 중 분 단위), 아니면 0.
export function TimeWheel({ value, onChange, minMinutes = 0 }) {
  const [h, m] = value.split(':').map(Number)
  const set = (hh, mm) => onChange(`${pad(hh)}:${pad(mm)}`)
  const hourOff = (hh) => hh * 60 + 55 < minMinutes
  const minuteOff = (mm) => h * 60 + mm < minMinutes
  return (
    <div className={styles.wheels}>
      <Wheel label="시" items={HOURS} value={h} format={(n) => `${pad(n)}시`} disabled={hourOff}
        onChange={(hh) => {
          // 시를 바꿨는데 분이 지난 시각이면 그 시의 고를 수 있는 첫 분으로
          const okMinute = MINUTES.find((mm) => hh * 60 + mm >= minMinutes)
          set(hh, hh * 60 + m >= minMinutes ? m : okMinute ?? 0)
        }} />
      <Wheel label="분" items={MINUTES} value={m - (m % 5)} format={(n) => `${pad(n)}분`} disabled={minuteOff} onChange={(mm) => set(h, mm)} />
    </div>
  )
}
