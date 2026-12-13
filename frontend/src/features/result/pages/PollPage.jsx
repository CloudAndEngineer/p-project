import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { dateTimeText, leftText, NEITHER, neitherLabel, percent, REASONS } from '../../../shared/model/poll.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { resultApi } from '../api/resultApi.js'
import { CandidateStages, FeedbackPanel, TitleRow } from '../components/PollParts.jsx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog.jsx'
import { useSessionPoll } from '../hooks/useSessionPoll.js'
import { candSize, summarize } from '../model/poll.js'
import styles from '../components/result.module.css'

// 진행 중인 투표(링크 공유 · 참여 수 · 남은 시간 · 지금 마감) → 마감 결과. 시안 v6 소유자 화면.
// 득표는 마감 뒤에만 보인다. 자동 마감과 지금 마감은 같은 결과 화면으로 이어진다.
export default function PollPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const avatar = useMyAvatar()
  const look = lookFromAvatar(avatar.data)
  const { query, poll, open, remaining } = useSessionPoll(sessionId)
  const [confirming, setConfirming] = useState(false)

  // 이 화면을 보는 중에 마감 시각이 되면 알려 준다
  const wasOpen = useRef(null)
  useEffect(() => {
    if (!poll) return
    if (wasOpen.current === true && poll.status === 'CLOSED') toast('마감 시간이 되어 투표가 마감됐어요')
    wasOpen.current = poll.status === 'OPEN'
  }, [poll, toast])

  const close = useMutation({
    mutationFn: () => resultApi.closePoll(sessionId, poll.pollId),
    onSuccess: (data) => {
      wasOpen.current = false
      queryClient.setQueryData(queryKeys.poll(sessionId), data)
      setConfirming(false)
      toast('투표를 마감했어요')
    },
    onError: (e) => toast(e.message),
  })

  if (query.isPending) {
    return (
      <Screen align="center" tabs>
        <Spinner size="large" />
      </Screen>
    )
  }
  if (query.isError) {
    return (
      <Screen align="center" gap={14} tabs>
        <p role="alert" className={styles.error}>투표를 불러오지 못했어요.</p>
      </Screen>
    )
  }
  if (!poll) return <Navigate to={`/sessions/${sessionId}/poll/new`} replace />

  const toResult = () => navigate(`/sessions/${sessionId}/result`)
  const size = candSize(poll.candidates.length)

  if (open) {
    const link = `${window.location.origin}/s/${poll.shareToken}`
    const message = `${poll.question}\n${link}`
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(message)
        toast('질문과 링크를 복사했어요')
      } catch {
        toast('복사하지 못했어요. 링크를 길게 눌러 복사해 주세요')
      }
    }
    // [초안] 카카오톡 공유는 카카오 앱 키(JavaScript SDK)가 정해지면 붙인다. 지금은 기기의 공유 창을 열고, 없으면 복사한다.
    const shareKakao = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: 'FitMe 코디 투표', text: poll.question, url: link })
        } catch {
          // 공유 창을 닫은 경우
        }
      } else {
        await copy()
      }
    }
    return (
      <Screen width="wide" gap={14} tabs>
        <TitleRow onBack={toResult} backLabel="코디 결과로">
          진행 중인 투표
        </TitleRow>
        <div className={styles.card}>
          <span className={styles.cardLabel}>링크와 함께 보내지는 메시지</span>
          <div className={styles.message}>
            <b>{poll.question}</b>
            <span>{link.replace(/^https?:\/\//, '')}</span>
          </div>
          <div className={styles.shareButtons}>
            <button type="button" className={styles.copyButton} onClick={copy}>
              링크 복사
            </button>
            <button type="button" className={styles.kakaoButton} onClick={shareKakao}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#000" d="M12 3C6.48 3 2 6.54 2 10.9c0 2.82 1.87 5.3 4.69 6.7l-1.2 4.38c-.1.37.32.67.64.45l5.2-3.45c.22.02.44.02.67.02 5.52 0 10-3.54 10-7.9S17.52 3 12 3z" />
              </svg>
              카카오톡으로 공유
            </button>
          </div>
        </div>
        <CandidateStages candidates={poll.candidates} look={look} size={size} />
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span>참여</span>
            <b>{poll.participantCount}명</b>
          </div>
          <div className={styles.stat}>
            <span>남은 시간</span>
            <b>{leftText(remaining)}</b>
          </div>
          <div className={styles.stat}>
            <span>마감</span>
            <b className={styles.statSmall}>{dateTimeText(Date.parse(poll.closesAt))}</b>
          </div>
        </div>
        <span className={styles.note}>득표 결과는 마감 후에 볼 수 있어요.</span>
        <Button variant="neutral" size="medium" onClick={() => setConfirming(true)}>
          지금 마감
        </Button>
        {confirming && (
          <ConfirmDialog
            title="투표를 지금 마감할까요?"
            body="지금 마감하면 더 이상 투표를 받을 수 없고, 이 세션에서 다시 열 수 없어요."
            confirmLabel="마감하기"
            loading={close.isPending}
            onCancel={() => setConfirming(false)}
            onConfirm={() => close.mutate()}
          />
        )}
      </Screen>
    )
  }

  // ── 마감 결과 ──
  const { counts, total, reasons } = poll.result
  const sum = summarize(poll)
  const none = neitherLabel(poll.candidates.length)
  const noneTop = sum.tops.includes(NEITHER)
  const reasonRows = REASONS.map((r) => ({ ...r, n: reasons[r.code] ?? 0 }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)

  return (
    <Screen width="wide" gap={12} tabs>
      <TitleRow onBack={toResult} backLabel="코디 결과로">
        투표 결과
      </TitleRow>
      <div className={styles.closedHead}>
        <b className={styles.closedQ}>{poll.question}</b>
        <span className={styles.meta}>
          {dateTimeText(Date.parse(poll.closedAt))} 마감 · {total}명 참여
        </span>
      </div>
      <div role="status" className={styles.summary}>
        <b className={`${styles.summaryTitle} ${total ? '' : styles.summaryEmpty}`}>{sum.title}</b>
        {sum.sub && <span className={styles.summarySub}>{sum.sub}</span>}
      </div>
      <div role="list" aria-label="후보별 득표" className={styles.cands} style={{ gridTemplateColumns: `repeat(${poll.candidates.length}, minmax(0, 1fr))` }}>
        {poll.candidates.map((c) => {
          const top = sum.tops.includes(c.letter)
          const n = counts[c.letter]
          return (
            <div
              key={c.letter}
              role="listitem"
              aria-label={`${c.letter} 코디${c.best ? ' (AI 추천 핏)' : ''} ${n}표 ${percent(n, total)}${top ? ', ' + sum.tag : ''}`}
              className={`${styles.resCard} ${top ? styles.resTop : ''}`}
            >
              <div className={styles.candStage} style={{ height: size.height, borderRadius: 12 }}>
                <div>
                  <FitAvatar outfit={c.outfit} look={look} width={size.width} alt="" />
                </div>
                <span className={styles.letter}>{c.letter}</span>
              </div>
              <span className={`${styles.resAi} ${c.best ? '' : styles.hidden}`}>AI 추천 핏</span>
              <div className={styles.resBody}>
                <span className={styles.resNum}>
                  {n}표 · {percent(n, total)}
                </span>
                <span className={`${styles.tag} ${top ? '' : styles.hidden}`}>{top ? sum.tag : '-'}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className={styles.noneBox}>
        <div
          aria-label={`${none} ${counts[NEITHER]}표 ${percent(counts[NEITHER], total)}${noneTop ? ', ' + sum.tag : ''}`}
          className={`${styles.noneRow} ${noneTop ? styles.noneRowTop : ''}`}
        >
          <span className={styles.noneLabel}>
            {none}
            {noneTop && <span className={styles.tag}>{sum.tag}</span>}
          </span>
          <span className={styles.noneNum}>
            {counts[NEITHER]}표 · {percent(counts[NEITHER], total)}
          </span>
        </div>
        {reasonRows.length > 0 && (
          <div className={styles.reasons}>
            <div className={styles.reasonsHead}>
              <b>아쉬운 이유</b>
              <span>한 사람당 최대 2개 선택</span>
            </div>
            {reasonRows.map((r) => (
              <div key={r.code} className={styles.reasonRow}>
                <span>{r.label}</span>
                <span>{r.n}명</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <FeedbackPanel notes={poll.notes} />
    </Screen>
  )
}
