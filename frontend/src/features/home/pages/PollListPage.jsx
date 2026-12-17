import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useNow } from '../../../shared/ui/useNow.js'
import { homeApi } from '../api/homeApi.js'
import { CLOSED_POLL_DAYS, closedPollsOf, dayText } from '../model/closedPolls.js'
import styles from './HomePage.module.css'

// 홈의 "투표 결과 N개 더 보기" 목록. 홈 카드와 같은 기준(마감 뒤 최근 7일, 최근 것부터)으로 모은다.
export default function PollListPage() {
  const navigate = useNavigate()
  const now = useNow(60_000)
  const sessions = useQuery({ queryKey: queryKeys.mySessions, queryFn: homeApi.sessions, refetchOnMount: 'always' })
  const polls = sessions.data ? closedPollsOf(sessions.data.items, now) : []

  let body
  if (sessions.isPending) body = <div role="status"><Spinner /></div>
  else if (sessions.isError) body = <p role="alert">투표 결과를 불러오지 못했어요.</p>
  else if (!polls.length) body = <p>최근 {CLOSED_POLL_DAYS}일 안에 마감된 투표가 없어요.</p>
  else {
    body = polls.map((s) => (
      <button key={s.sessionId} type="button" className={styles.pollCard} onClick={() => navigate(`/sessions/${s.sessionId}/poll`, { state: { from: '/polls' } })}>
        <span className={styles.pollBadge}>투표 마감</span>
        <span className={styles.rowText}>
          <b className={styles.rowTitle}>친구 투표 결과</b>
          <span className={styles.rowMeta}>
            {s.situationCode ? `${situationLabel(s.situationCode)} 코디 · ` : ''}
            {dayText(s.closedAt)} 마감
          </span>
        </span>
        <span className={styles.chev} aria-hidden="true">결과 보기 ›</span>
      </button>
    ))
  }

  return (
    <Screen gap={16} tone="neutral">
      <button type="button" className={styles.morePolls} onClick={() => navigate('/home')}>‹ 홈으로</button>
      <h1 className={styles.title}>투표 결과</h1>
      {body}
    </Screen>
  )
}
