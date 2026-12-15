import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logEvent } from '../../../shared/api/eventLog.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { moveSelection } from '../../../shared/ui/selectionKeys.js'
import { PhotoCards, SideCards } from '../../result/components/OutfitParts.jsx'
import result from '../../result/components/result.module.css'
import { EXAMPLE_AVOID, EXAMPLE_BRING, EXAMPLE_FITS, EXAMPLE_SITUATION, EXAMPLE_WEATHER, exampleReferences } from '../model/example.js'
import { signupQuery } from '../model/signupFrom.js'
import styles from './ExamplePage.module.css'

const look = lookFromAvatar(null)
const carry = EXAMPLE_BRING.map((label) => ({ code: label, label }))
const avoid = EXAMPLE_AVOID.map((label) => ({ code: label, label }))

// 결과 예시(PRD v5 7-0 "빠른 한 바퀴 장치" 01): 가입 전에 예시 옷장으로 만든 C3를 보기만 한다.
// 화면 구성은 실제 C3 결과(ResultPage)와 같게 맞춘다. 저장 · 투표는 가입 뒤라 눌러도 가입 안내만 한다.
// 서버를 부르지 않고, 하단 탭이 없다.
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
    <Screen gap={12}>
      <TopBar onBack={() => navigate('/')} backLabel="첫 화면으로" />
      <header className={result.resultHeading}>
        <h1>오늘의 코디</h1>
        <p>{EXAMPLE_SITUATION} · {EXAMPLE_WEATHER.text} · {EXAMPLE_WEATHER.source}</p>
      </header>
      <p className={styles.banner}>예시 옷장으로 만든 결과예요. 가입하면 내 옷으로 골라 드려요.</p>

      <div role="tablist" aria-label="추천 코디" onKeyDown={moveSelection} className={result.fitTabs}>
        {EXAMPLE_FITS.map((f, i) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            id={`example-tab-${i}`}
            aria-controls="example-stage"
            aria-selected={i === rank}
            tabIndex={i === rank ? 0 : -1}
            className={`${result.fitTab} ${i === rank ? result.fitTabOn : ''}`}
            onClick={() => {
              setRank(i)
              setWhy(false)
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="example-stage" aria-labelledby={`example-tab-${rank}`} className={result.stagePanel}>
        <AvatarStage outfit={fit.outfit} garmentReferences={exampleReferences(fit)} look={look} height={296} radius={8} frame autoGenerate controls={false} className={result.stageMain} alt={`${fit.label} 코디를 입은 예시 아바타`} />
      </div>

      <section className={result.wornItems} aria-labelledby="example-worn">
        <h2 id="example-worn">입은 옷</h2>
        <PhotoCards items={fit.items} picked={null} onPick={() => setHint(true)} />
      </section>

      <section className={result.resultDetails} aria-label="코디 참고 사항">
        <SideCards carry={carry} avoid={avoid} open={null} onToggle={() => {}} />
        <ul className={result.reasonChips} aria-label="고른 근거">
          {fit.reasons.slice(0, 3).map((r) => <li key={r}>{r}</li>)}
        </ul>
        <button type="button" className={result.whyToggle} aria-expanded={why} onClick={() => setWhy(!why)}>
          왜 이 코디예요? <span aria-hidden="true">{why ? '▴' : '▾'}</span>
        </button>
        {why && (
          <ul className={styles.whyList}>
            {fit.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
      </section>

      {hint && (
        <p className={styles.hint} role="status">
          저장 · 투표 · 옷 빼기는 가입하고 내 옷으로 코디를 받은 뒤에 할 수 있어요
        </p>
      )}
      <Spacer />
      <div className={result.resultDock} aria-label="코디 행동">
        <div className={result.resultActions}>
          <Button size="medium" onClick={start}>시작하기</Button>
          <Button variant="neutral" size="medium" onClick={() => setHint(true)}>친구에게 투표 맡기기</Button>
        </div>
      </div>
    </Screen>
  )
}
