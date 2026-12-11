import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { sessionApi } from '../api/sessionApi.js'
import { StepProgress } from '../components/InputSteps.jsx'
import { SITUATIONS } from '../model/occasion.js'
import { wishLabel } from '../model/styleWish.js'
import styles from '../components/input.module.css'

// 코디 결과(3/3) 자리. 추천 엔진과 결과 화면은 다음 단계에서 만든다. 지금은 저장된 입력만 보여 준다.
export default function SessionResultPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const session = useQuery({ queryKey: queryKeys.session(sessionId), queryFn: () => sessionApi.get(sessionId) })
  const s = session.data

  return (
    <Screen gap={16}>
      <TopBar onBack={() => navigate(`/sessions/${sessionId}/input`)} backLabel="코디 준비로 돌아가기" />
      <StepProgress current={2} />
      <div className={styles.heading}>
        <h1 className={styles.title}>코디를 준비했어요</h1>
        <span className={styles.sub}>코디 결과 화면은 다음 단계에서 만들어요. 지금은 저장한 입력만 보여 줘요.</span>
      </div>
      {session.isPending && <Spinner />}
      {session.isError && <p role="alert" className={styles.error}>세션을 불러오지 못했어요.</p>}
      {s && (
        <dl className={styles.summaryTable}>
          <div className={styles.summaryRow}>
            <dt>상황</dt>
            <dd>{SITUATIONS.find((x) => x.code === s.situationCode)?.label ?? '일상'}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>날짜</dt>
            <dd>{s.targetDate}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>지역</dt>
            <dd>{s.regionCode ? `${s.regionCode}${s.regionSource === 'RECENT' ? ' (최근 지역)' : ''}` : '없음 · 계절 기준'}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>보완</dt>
            <dd>{s.concernChips?.length ? s.concernChips.map((c) => wishLabel(c.part, c.direction)).join(', ') : '없음 · 아바타 몸 기준'}</dd>
          </div>
        </dl>
      )}
      <Spacer />
      <Button variant="outline" onClick={() => navigate('/sessions/new')}>
        세션 시작으로
      </Button>
    </Screen>
  )
}
