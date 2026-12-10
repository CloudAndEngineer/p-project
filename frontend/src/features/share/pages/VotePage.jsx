import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { shareApi } from '../api/shareApi.js'
import styles from './VotePage.module.css'

// 친구가 공유 링크로 들어온 화면. 서비스 소개·로그인을 거치지 않고 바로 투표한다.
export default function VotePage() {
  const { shareToken } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState(null)

  const share = useQuery({ queryKey: queryKeys.share(shareToken), queryFn: () => shareApi.get(shareToken), retry: false })
  const vote = useMutation({
    mutationFn: () => shareApi.vote(shareToken, share.data.poll.pollId, selected),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.share(shareToken), data)
      toast('투표했어요')
    },
  })

  if (share.isPending) {
    return (
      <Screen align="center" gap={14}>
        <Spinner size="large" />
      </Screen>
    )
  }
  if (share.isError) {
    return (
      <Screen align="center" gap={14}>
        <b className={styles.missingTitle}>공유가 끝났거나 없는 링크예요</b>
        <Button variant="neutral" size="small" onClick={() => navigate('/')} className={styles.cta}>
          핏미 둘러보기
        </Button>
      </Screen>
    )
  }

  const { ownerNickname, occasion, poll } = share.data
  const voted = Boolean(poll.myVote)
  const chosen = poll.myVote ?? selected

  return (
    <Screen width="wide" gap={14}>
      <div className={styles.header}>
        <Logo />
        <span className={styles.guest}>로그인 없이 보는 중</span>
      </div>
      <div className={styles.titleBlock}>
        <h1 className={styles.title}>{ownerNickname ? `${ownerNickname}님이 코디를 골라 달래요` : '친구가 보낸 코디 투표'}</h1>
        <span className={styles.sub}>{occasion} 코디 · 더 잘 어울리는 쪽에 투표해 주세요</span>
      </div>

      <div role="radiogroup" aria-label="투표 후보" className={styles.candidates}>
        {poll.candidates.map((c) => {
          const on = chosen === c.id
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={voted}
              onClick={() => setSelected(c.id)}
              className={`${styles.candidate} ${on ? styles.candidateOn : ''}`}
            >
              <div className={styles.stage}>
                <div className={styles.figure}>
                  <FitAvatar outfit={c.outfit} width={68} alt={`${c.id} 코디`} />
                </div>
                <span className={`${styles.badge} ${on ? styles.badgeOn : ''}`}>{c.id}</span>
              </div>
              <div className={styles.items}>
                {c.items.map((it) => (
                  <span key={it.name} className={styles.item}>
                    <i className={styles.swatch} style={{ background: it.swatch }} />
                    {it.name}
                  </span>
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {!voted && (
        <Button inactive={!selected} loading={vote.isPending} onClick={() => vote.mutate()} className={styles.voteButton}>
          {selected ? `${selected}에 투표하기` : '코디를 골라 주세요'}
        </Button>
      )}
      {voted && poll.result && (
        <div role="status" className={styles.result}>
          <div className={styles.resultHead}>
            <b className={styles.resultTitle}>투표 결과</b>
            <span className={styles.resultTotal}>{poll.result.total}명 참여</span>
          </div>
          {poll.candidates.map((c) => {
            const n = poll.result.counts[c.id] ?? 0
            const pct = `${Math.round((n / poll.result.total) * 100)}%`
            return (
              <div key={c.id} className={styles.resultRow}>
                <b className={styles.resultId}>{c.id}</b>
                <div className={styles.track}>
                  <div className={`${styles.bar} ${poll.myVote === c.id ? styles.barMine : ''}`} style={{ width: pct }} />
                </div>
                <span className={styles.resultNum}>
                  {n}표 · {pct}
                </span>
              </div>
            )
          })}
          <span className={styles.myVote}>내 선택: {poll.myVote} · 고마워요!</span>
        </div>
      )}
      <Spacer />
      <Button variant="neutral" size="medium" onClick={() => navigate('/')} className={styles.cta}>
        나도 핏미로 코디해 보기
      </Button>
    </Screen>
  )
}
