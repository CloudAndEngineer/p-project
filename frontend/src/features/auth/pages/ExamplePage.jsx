import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { logEvent } from '../../../shared/api/eventLog.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { moveSelection } from '../../../shared/ui/selectionKeys.js'
import { PhotoCards, CarryAvoid, WhyPanel } from '../../result/components/OutfitParts.jsx'
import { ResultHeading } from '../../result/components/ResultHeading.jsx'
import result from '../../result/components/result.module.css'
import { ExamplePhoto } from '../components/ExamplePhoto.jsx'
import { EXAMPLE_AVOID, EXAMPLE_CHIPS, EXAMPLE_FITS, EXAMPLE_TITLE } from '../model/example.js'
import { signupQuery } from '../model/signupFrom.js'
import styles from './ExamplePage.module.css'

const avoid = EXAMPLE_AVOID.map((label) => ({ label }))

// 결과 예시(PRD v5 7-0 "처음 한 바퀴를 줄이는 장치" 01): 가입 전에 예시 옷장으로 만든 C3를 보기만 한다.
// 화면 구성은 실제 C3 결과(ResultPage)와 같다: 제목 · 조건 칩 → 코디 탭 → 사진 → 입은 옷 → [왜 이 코디예요?] → 참고 사항 → 아래 버튼.
// 저장 · 투표 · 옷 빼기는 가입 뒤라 눌러도 가입 안내만 한다. 서버를 부르지 않고, 하단 탭이 없다.
export default function ExamplePage() {
  const navigate = useNavigate()
  // ?fit=best|second|third: 첫 화면에서 누른 코디 사진부터 보여 준다
  const [params] = useSearchParams()
  const [rank, setRank] = useState(() => Math.max(0, EXAMPLE_FITS.findIndex((f) => f.key === params.get('fit'))))
  const [whyOpen, setWhyOpen] = useState(false)
  const [hint, setHint] = useState(false)
  const fit = EXAMPLE_FITS[rank]

  const start = () => {
    logEvent('signup_started', { from: 'example' })
    navigate(`/signup${signupQuery({ from: 'example' })}`)
  }

  return (
    <Screen width="wide" gap={12} tone="neutral">
      <TopBar onBack={() => navigate('/')} backLabel="첫 화면으로" />
      <ResultHeading title={EXAMPLE_TITLE} chips={EXAMPLE_CHIPS} />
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
              setWhyOpen(false)
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="example-stage" aria-labelledby={`example-tab-${rank}`} className={result.stagePanel}>
        <ExamplePhoto src={fit.photo} height={296} radius={8} className={result.stageMain} alt={`${fit.label} 코디를 입은 예시 모델`} />
      </div>

      <section className={result.wornItems} aria-labelledby="example-worn">
        <h2 id="example-worn">입은 옷</h2>
        <PhotoCards items={fit.items} picked={null} onPick={() => setHint(true)} />
      </section>

      <section className={`${result.whyBox} ${whyOpen ? result.whyBoxOpen : ''}`} aria-label="추천 이유">
        <button type="button" className={result.whyButton} aria-expanded={whyOpen} aria-controls="example-why" onClick={() => setWhyOpen((v) => !v)}>
          <span className={result.whyIcon} aria-hidden="true">?</span>
          <span className={result.whyTexts}>
            <b>왜 이 코디예요?</b>
            {!whyOpen && <span>{fit.reasons.slice(0, 3).join(' · ')}</span>}
          </span>
          <span className={result.whyState}>{whyOpen ? '접기 ▴' : '펼치기 ▾'}</span>
        </button>
        {whyOpen && (
          <div id="example-why" className={result.whyBody}>
            <WhyPanel why={fit.why} fit={fit} />
          </div>
        )}
      </section>

      <section className={result.resultDetails} aria-label="코디 참고 사항">
        <CarryAvoid avoid={avoid} />
      </section>

      <Spacer />
      <div className={result.resultDock} aria-label="코디 행동">
        {hint && (
          <p className={styles.hint} role="status">
            저장 · 투표 · 옷 빼기는 가입하고 내 옷으로 코디를 받은 뒤에 할 수 있어요
          </p>
        )}
        <div className={result.resultActions}>
          <Button size="medium" onClick={start}>시작하기</Button>
          <Button variant="neutral" size="medium" onClick={() => setHint(true)}>친구에게 투표 맡기기</Button>
        </div>
      </div>
    </Screen>
  )
}
