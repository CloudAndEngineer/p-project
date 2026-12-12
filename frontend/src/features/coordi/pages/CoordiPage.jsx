import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useNow } from '../../../shared/ui/useNow.js'
import { outfitOfFit } from '../../result/model/poll.js'
import { useStartCoordi } from '../../session/hooks/useStartCoordi.js'
import { coordiApi, pollStateOf } from '../api/coordiApi.js'
import styles from './CoordiPage.module.css'

const dayText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`
}

function CoordiCard({ item, look, now }) {
  const navigate = useNavigate()
  const state = pollStateOf(item.poll, now)
  const title = item.situationCode ? situationLabel(item.situationCode) : '코디 추천'
  const recommended = dayText(item.recommendedAt)
  const wear = item.targetDate ? dayText(item.targetDate + 'T00:00:00') : ''
  const open = () => navigate(`/sessions/${item.sessionId}/result`, { state: { from: '/coordi' } })
  const toPoll = () => navigate(`/sessions/${item.sessionId}/poll`, { state: { from: '/coordi' } })
  return (
    <li className={styles.card}>
      <button type="button" className={styles.cardBody} onClick={open} aria-label={`${title}, ${recommended} 추천받은 코디 다시 보기`}>
        <AvatarStage outfit={outfitOfFit(item.bestFit)} look={look} avatarWidth={40} width={86} height={132} radius={12} alt="" />
        <span className={styles.cardText}>
          <b className={styles.cardTitle}>{title}</b>
          <span className={styles.cardMeta}>{recommended} 추천받음</span>
          {wear && <span className={styles.cardMeta}>{wear}에 입을 코디</span>}
          {state && (
            <span className={`${styles.badge} ${state === 'OPEN' ? styles.badgeOpen : styles.badgeClosed}`}>
              <span aria-hidden="true">{state === 'OPEN' ? '●' : '✓'}</span>
              {state === 'OPEN' ? '투표 중' : '투표 마감'}
            </span>
          )}
        </span>
        <span className={styles.chev} aria-hidden="true">›</span>
      </button>
      {state && (
        <div className={styles.cardFoot}>
          <Button variant="outline" size="small" onClick={toPoll}>
            {state === 'OPEN' ? '투표 관리' : '투표 결과 보기'}
          </Button>
        </div>
      )}
    </li>
  )
}

// 코디 탭: 새 코디 추천 + 최근 코디(추천받은 최신순) + 투표 상태
export default function CoordiPage() {
  const now = useNow(30_000)
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)
  const start = useStartCoordi('/coordi')
  const recent = useQuery({ queryKey: queryKeys.mySessions, queryFn: coordiApi.recent, refetchOnMount: 'always' })
  const items = recent.data?.items ?? []

  let list
  if (recent.isPending) {
    list = (
      <div className={styles.state} role="status">
        <Spinner />
        최근 코디를 불러오고 있어요…
      </div>
    )
  } else if (recent.isError) {
    list = (
      <div className={styles.state}>
        <p role="alert">최근 코디를 불러오지 못했어요.</p>
        <Button variant="outline" size="small" loading={recent.isFetching} onClick={() => recent.refetch()}>
          다시 시도
        </Button>
      </div>
    )
  } else if (!items.length) {
    list = <p className={styles.state}>아직 추천받은 코디가 없어요.</p>
  } else {
    list = (
      <ul className={styles.list}>
        {items.map((item) => (
          <CoordiCard key={item.sessionId} item={item} look={look} now={now} />
        ))}
      </ul>
    )
  }

  return (
    <Screen width="wide" gap={14} tabs>
      <h1 className={styles.title}>코디</h1>
      <Button loading={start.isPending} onClick={() => start.mutate()}>
        새 코디 추천받기
      </Button>
      <h2 className={styles.h2}>최근 코디</h2>
      {list}
    </Screen>
  )
}
