import { useEffect, useState } from 'react'

// until(밀리초 시각)까지 남은 시간. 남아 있는 동안 1초마다 다시 그린다.
export function useCountdown(until) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return undefined
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= until) clearInterval(id)
    }
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [until])
  const remaining = until ? Math.max(0, until - now) : 0
  return { remaining, running: remaining > 0, ended: Boolean(until) && remaining === 0 }
}

export const formatMinSec = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// 지금 시각. interval(밀리초)마다 다시 그린다(목록의 "투표 중 → 마감" 표시처럼 시간이 지나면 바뀌는 값).
export function useNow(interval = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}
