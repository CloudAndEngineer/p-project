import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logEvent } from '../../../shared/api/eventLog.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { EXAMPLE_AVOID, EXAMPLE_BRING, EXAMPLE_FITS, EXAMPLE_SITUATION, EXAMPLE_WEATHER } from '../model/example.js'
import { signupQuery } from '../model/signupFrom.js'
import styles from './ExamplePage.module.css'

const look = lookFromAvatar(null)

// 결과 예시(PRD v5 7-0 "빠른 한 바퀴 장치" 01): 가입 전에 예시 옷장으로 만든 C3를 보기만 한다.
// 저장 · 투표는 가입 뒤라 눌러도 가입 안내만 한다. 서버를 부르지 않고, 하단 탭이 없다.
export default function ExamplePage() {
  const navigate = useNavigate()
  const [rank, setRank] = useState(0)
  const [why, setWhy] = useState(false)
  const [hint, setHint] = useState(false)
  const fit = EXAMPLE_FITS[rank]

  const start = () => {
    logEvent('signup_started', { from: 'example' })
    navigate(`/signup${signupQuery({ from: 'example' })}`)
  }

  return (
    <Screen gap={14}>
      <TopBar onBack={() => navigate('/')} backLabel="첫 화면으로" />
      <p className={styles.banner}>예시 옷장으로 만든 코디 결과예요</p>

      <div className={styles.tabs} role="tablist" aria-label="코디">
        {EXAMPLE_FITS.map((f, i) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={i === rank}
            className={`${styles.tab} ${i === rank ? styles.tabOn : ''}`}
            onClick={() => {
              setRank(i)
              setWhy(false)
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className={styles.weather}>
        {EXAMPLE_SITUATION} · {EXAMPLE_WEATHER.text} · {EXAMPLE_WEATHER.source}
      </p>

      <div className={styles.stageRow}>
        <AvatarStage outfit={fit.outfit} look={look} width="100%" height={300} fit alt={`${fit.label} 코디를 입은 예시 아바타`} />
        <div className={styles.side}>
          <div className={styles.sideCard}>
            <b>챙기세요</b>
            {EXAMPLE_BRING.map((t) => <span key={t}>{t}</span>)}
          </div>
          <div className={styles.sideCard}>
            <b>피하는 게 좋아요</b>
            {EXAMPLE_AVOID.map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
      </div>

      <ul className={styles.items} aria-label="코디의 옷">
        {fit.items.map((name) => (
          <li key={name} className={styles.item}>{name}</li>
        ))}
      </ul>

      <button type="button" className={styles.why} aria-expanded={why} onClick={() => setWhy(!why)}>
        왜 이 코디예요? {why ? '▴' : '▾'}
      </button>
      {why && (
        <div className={styles.chips}>
          {fit.reasons.map((r) => (
            <span key={r} className={styles.chip}>{r}</span>
          ))}
        </div>
      )}

      <div className={styles.locked}>
        <Button variant="outline" size="medium" onClick={() => setHint(true)}>이 코디 저장</Button>
        <Button variant="outline" size="medium" onClick={() => setHint(true)}>친구에게 투표 맡기기</Button>
      </div>
      {hint && (
        <p className={styles.hint} role="status">
          저장 · 투표는 가입하고 내 옷으로 코디를 받은 뒤에 할 수 있어요
        </p>
      )}

      <Button onClick={start}>시작하기</Button>
    </Screen>
  )
}
