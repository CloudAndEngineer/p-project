import { useState } from 'react'
import { useCountdown } from '../../../shared/ui/useNow.js'

const COOLDOWN_MS = 30_000

// 메일을 다시 보낸 뒤 30초 동안은 또 보낼 수 없다.
export function useResendCooldown(initialUntil = 0) {
  const [until, setUntil] = useState(initialUntil)
  const { remaining, running } = useCountdown(until)
  return {
    active: running,
    seconds: Math.ceil(remaining / 1000),
    start: () => setUntil(Date.now() + COOLDOWN_MS),
  }
}
