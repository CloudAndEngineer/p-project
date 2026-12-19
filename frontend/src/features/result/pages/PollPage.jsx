import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { dateTimeText, leftText, neitherLabel, REASONS } from '../../../shared/model/poll.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { resultApi } from '../api/resultApi.js'
import { CandidateStages, FeedbackPanel, TitleRow } from '../components/PollParts.jsx'
import { PollResult } from '../../../shared/ui/PollResult.jsx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog.jsx'
import { useSessionPoll } from '../hooks/useSessionPoll.js'
import { candSize } from '../model/poll.js'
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
  const [copyFailed, setCopyFailed] = useState(false)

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
      <Screen align="center">
        <Spinner size="large" />
      </Screen>
    )
  }
  if (query.isError) {
    return (
      <Screen align="center" gap={14}>
        <p role="alert" className={styles.error}>투표를 불러오지 못했어요.</p>
      </Screen>
    )
  }
  if (!poll) return <Navigate to={`/sessions/${sessionId}/poll/new`} replace />

  const toResult = () => navigate(`/sessions/${sessionId}/result`)
  const size = candSize(poll.candidates.length)

  if (open) {
    // 공개 주소 = 지금 앱을 연 주소 + /s/토큰. 배포 주소로 열면 배포 주소가 된다(개발 중 localhost는 다른 기기에서 안 열림).
    const link = `${window.location.origin}/s/${poll.shareToken}`
    const localOnly = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
    const message = `${poll.question}\n${link}`
    const copyText = async (text, done) => {
      try {
        await navigator.clipboard.writeText(text)
        setCopyFailed(false)
        toast(done)
      } catch {
        // 복사가 막힌 환경(http 주소 · 권한 거부): 링크를 직접 복사할 수 있게 펼친다
        setCopyFailed(true)
      }
    }
    // [링크 복사]: 공개 주소만
    const copy = () => copyText(link, '링크를 복사했어요')
    // [공유하기]: 질문과 주소를 함께. 기기 공유 창이 없으면 둘을 함께 복사한다.
    const share = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: 'FitMe 코디 투표', text: poll.question, url: link })
        } catch {
          // 공유 창을 닫은 경우
        }
      } else {
        await copyText(message, '질문과 링크를 복사했어요')
      }
    }
    return (
      <Screen width="wide" gap={14}>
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
            <button type="button" className={styles.copyButton} onClick={share}>
              공유하기
            </button>
          </div>
          <span className={styles.shareHelp}>링크 복사는 주소만, 공유하기는 질문과 주소를 함께 보내요</span>
          {copyFailed && (
            <div className={styles.manualCopy} role="alert">
              <span>복사하지 못했어요. 아래 주소를 길게 눌러 직접 복사해 주세요.</span>
              <input readOnly value={link} aria-label="투표 링크" onFocus={(e) => e.target.select()} className={styles.input} />
            </div>
          )}
          {localOnly && (
            <span className={styles.devNote}>개발 주소(localhost)라 다른 기기에서는 열리지 않아요. 배포 주소로 열면 그 주소로 공유돼요.</span>
          )}
        </div>
        {/* 투표를 연 뒤에는 여기서 새로 입히지 않는다. 입혀 본 코디만 그 사진으로 보인다 */}
        <CandidateStages candidates={poll.candidates} look={look} size={size} tryOn={false} />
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
        <FeedbackPanel notes={poll.notes ?? []} onRefresh={() => query.refetch()} refreshing={query.isFetching} />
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

  // ── 마감 결과: 결론 → 대표 이미지 · 집계 → 나머지 후보. 이유 집계와 받은 한마디는 소유자만 ──
  const { total, reasons } = poll.result
  const none = neitherLabel(poll.candidates.length)
  const reasonRows = REASONS.map((r) => ({ ...r, n: reasons[r.code] ?? 0 }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)

  return (
    <Screen width="wide" gap={14}>
      <TitleRow onBack={toResult} backLabel="코디 결과로">
        투표 결과
      </TitleRow>
      <div className={styles.closedHead}>
        <b className={styles.closedQ}>{poll.question}</b>
        <span className={styles.meta}>
          {dateTimeText(Date.parse(poll.closedAt))} 마감 · {total}명 참여
        </span>
      </div>
      <PollResult poll={poll} closed look={look} />
      {reasonRows.length > 0 && (
        <div className={styles.reasons}>
          <div className={styles.reasonsHead}>
            <b>‘{none}’를 고른 이유</b>
            <span>한 사람당 최대 2개 · 나만 볼 수 있어요</span>
          </div>
          {reasonRows.map((r) => (
            <div key={r.code} className={styles.reasonRow}>
              <span>{r.label}</span>
              <span>{r.n}명</span>
            </div>
          ))}
        </div>
      )}
      <FeedbackPanel notes={poll.notes} onRefresh={() => query.refetch()} refreshing={query.isFetching} />
    </Screen>
  )
}
