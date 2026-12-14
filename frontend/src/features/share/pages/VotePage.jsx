import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../../shared/api/client.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { leftText, NEITHER, neitherLabel, NOTE_MAX, NOTES_PER_VOTER, percent, REASON_MAX, REASONS, sentAtText, summarize } from '../../../shared/model/poll.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useCountdown } from '../../../shared/ui/useNow.js'
import { shareApi } from '../api/shareApi.js'
import styles from './VotePage.module.css'

// 후보 2개면 크게, 3개면 작게 (시안 v6)
const sizeOf = (count) => (count === 3 ? { width: 42, height: 146 } : { width: 58, height: 196 })

// 투표 → 가입(result-sharing.md 4-1, PRD v5 7-5): 투표 뒤 결과 화면 · 마감 화면 아래 [나도 코디 추천받기].
// 첫 화면이 ref로 소유자 닉네임을 불러 "○○님 투표에서 왔어요"를 보이고, 가입까지 from · ref를 유지한다.
function JoinBox({ pollId, shareToken, state }) {
  const navigate = useNavigate()
  const join = () => {
    logEvent('signup_started', { from: 'vote', poll_id: pollId, state })
    navigate(`/?${new URLSearchParams({ from: 'vote', ref: shareToken, state })}`)
  }
  return (
    <div className={styles.joinBox}>
      <span className={styles.refNote}>투표 결과는 참고용이에요. 같은 사람이 다른 기기로 여러 번 투표할 수 있어요.</span>
      <Button variant="outline" size="medium" onClick={join}>
        나도 코디 추천받기
      </Button>
    </div>
  )
}

// 친구가 공유 링크로 들어온 화면. 로그인 없이 투표 → 결과 · 한마디 → 마감.
// 투표 전에는 집계를 보여 주지 않는다(result-sharing.md 4-1). 아바타는 기본 체형으로 그린다(D-21 미정).
export default function VotePage() {
  const { shareToken } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const key = queryKeys.share(shareToken)

  const share = useQuery({ queryKey: key, queryFn: () => shareApi.get(shareToken), retry: false })
  const d = share.data
  const open = d?.status === 'OPEN'
  const { remaining, ended } = useCountdown(open ? Date.parse(d.closesAt) : null)
  // 보는 중에 마감 시각이 되면 다시 불러와 마감 화면으로 넘어간다
  useEffect(() => {
    if (open && ended) queryClient.invalidateQueries({ queryKey: queryKeys.share(shareToken) })
  }, [open, ended, queryClient, shareToken])

  const [changing, setChanging] = useState(false)
  const [choice, setChoice] = useState(null)
  const [reasons, setReasons] = useState([])
  const [warn, setWarn] = useState('')
  const warnTimer = useRef(null)
  useEffect(() => () => clearTimeout(warnTimer.current), [])

  const onClosedError = (e) => {
    if (e instanceof ApiError && e.code === 'POLL_CLOSED') {
      queryClient.invalidateQueries({ queryKey: key })
      toast('투표가 마감됐어요')
    } else {
      toast(e.message)
    }
  }

  const vote = useMutation({
    mutationFn: () => shareApi.vote(shareToken, d.pollId, choice, choice === NEITHER ? reasons : []),
    onSuccess: (data) => {
      logEvent('vote_cast', { choice: choice === NEITHER ? 'none' : choice, reason_count: choice === NEITHER ? reasons.length : 0, changed: changing })
      queryClient.setQueryData(key, data)
      toast(changing ? '선택을 바꿨어요' : '투표했어요')
      setChanging(false)
      window.scrollTo(0, 0)
    },
    onError: onClosedError,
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
        <Button variant="neutral" size="small" onClick={() => navigate('/')} style={{ maxWidth: 220 }}>
          핏미 둘러보기
        </Button>
      </Screen>
    )
  }

  const size = sizeOf(d.candidates.length)
  const none = neitherLabel(d.candidates.length)
  const header = (
    <div className={styles.header}>
      <Logo />
      {open && <span className={styles.left}>{leftText(remaining)} 후 마감</span>}
    </div>
  )

  if (!open) return <ClosedView d={d} size={size} header={header} shareToken={shareToken} />

  // ── 투표 결과 · 한마디 ──
  if (d.myVote && !changing) {
    return (
      <Screen width="wide" gap={14}>
        {header}
        <section className={styles.card} aria-label="투표 결과">
          <div>
            <span className={styles.cardQ}>{d.question}</span>
            <div className={styles.cardHead}>
              <b>투표 결과</b>
              <span>{d.result.total}명 참여</span>
            </div>
          </div>
          <div role="list" aria-label="후보별 득표" className={styles.grid} style={{ gridTemplateColumns: `repeat(${d.candidates.length}, minmax(0, 1fr))` }}>
            {d.candidates.map((c) => {
              const n = d.result.counts[c.letter]
              const mine = d.myVote.choice === c.letter
              return (
                <div key={c.letter} role="listitem" aria-label={`${c.letter} 코디 ${n}표 ${percent(n, d.result.total)}${mine ? ', 내 선택' : ''}`} className={`${styles.resCard} ${mine ? styles.resMine : ''}`}>
                  <div className={styles.stage} style={{ height: size.height }}>
                    <div>
                      <FitAvatar outfit={c.outfit} width={size.width} alt="" />
                    </div>
                    <span className={`${styles.badge} ${mine ? styles.badgeOn : ''}`}>{c.letter}</span>
                  </div>
                  <div className={styles.resBody}>
                    <span className={styles.resLabel}>
                      <b>{c.letter} 코디</b>
                      {mine && <span className={styles.mine}>내 선택</span>}
                    </span>
                    <span className={styles.resNum}>
                      {n}표 · <b>{percent(n, d.result.total)}</b>
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          <div className={`${styles.noneRow} ${d.myVote.choice === NEITHER ? styles.resMine : ''}`}>
            <span>
              {none}
              {d.myVote.choice === NEITHER && <span className={styles.mine}>내 선택</span>}
            </span>
            <span>
              {d.result.counts[NEITHER]}표 · <b>{percent(d.result.counts[NEITHER], d.result.total)}</b>
            </span>
          </div>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              setChoice(d.myVote.choice)
              setReasons(d.myVote.reasonCodes)
              setChanging(true)
            }}
          >
            선택 바꾸기
          </button>
        </section>
        <NotesCard d={d} shareToken={shareToken} onError={onClosedError} />
        <JoinBox pollId={d.pollId} shareToken={shareToken} state="result" />
      </Screen>
    )
  }

  // ── 투표하기 (처음 · 선택 바꾸기) ──
  const showWarn = (m) => {
    clearTimeout(warnTimer.current)
    setWarn(m)
    warnTimer.current = setTimeout(() => setWarn(''), 3000)
  }
  const pickCandidate = (k) => {
    setChoice(k)
    setReasons([])
    setWarn('')
  }
  const toggleReason = (r) => {
    if (reasons.includes(r.code)) {
      setReasons(reasons.filter((x) => x !== r.code))
      setWarn('')
    } else if (reasons.length >= REASON_MAX) showWarn('이유는 2개까지 고를 수 있어요.')
    else if (r.opposite && reasons.includes(r.opposite)) showWarn('단정·캐주얼은 하나만 선택할 수 있어요.')
    else {
      setReasons([...reasons, r.code])
      setWarn('')
    }
  }
  const voteText = !choice ? '코디를 골라 주세요' : changing ? '이 선택으로 바꾸기' : '투표하기'

  return (
    <Screen width="wide" gap={14}>
      {header}
      <div className={styles.titleBlock}>
        <span className={styles.owner}>{d.ownerNickname}님의 투표</span>
        <h1 className={styles.title}>{d.question}</h1>
        <span className={styles.sub}>마음에 드는 코디를 골라주세요.</span>
      </div>
      <div role="radiogroup" aria-label="투표 후보" className={styles.choices}>
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${d.candidates.length}, minmax(0, 1fr))` }}>
          {d.candidates.map((c) => {
            const on = choice === c.letter
            return (
              <button key={c.letter} type="button" role="radio" aria-checked={on} aria-label={`${c.letter} 코디`} onClick={() => pickCandidate(c.letter)} className={`${styles.cand} ${on ? styles.on : ''}`}>
                <div className={styles.stage} style={{ height: size.height }}>
                  <div>
                    <FitAvatar outfit={c.outfit} width={size.width} alt="" />
                  </div>
                  <span className={`${styles.badge} ${on ? styles.badgeOn : ''}`}>{c.letter}</span>
                </div>
              </button>
            )
          })}
        </div>
        <button type="button" role="radio" aria-checked={choice === NEITHER} onClick={() => setChoice(NEITHER)} className={`${styles.none} ${choice === NEITHER ? styles.on : ''}`}>
          {none}
        </button>
      </div>
      {choice === NEITHER && (
        <div role="group" aria-labelledby="reasons-h" className={styles.reasons}>
          <div className={styles.reasonsHead}>
            <b id="reasons-h">어떤 점이 아쉬웠나요? (선택)</b>
            <span role="status" className={styles.reasonsCount}>
              {reasons.length}/{REASON_MAX} 선택
            </span>
          </div>
          <div className={styles.chips}>
            {REASONS.map((r) => {
              const on = reasons.includes(r.code)
              return (
                <button key={r.code} type="button" aria-pressed={on} onClick={() => toggleReason(r)} className={`${styles.chip} ${on ? styles.chipOn : ''}`}>
                  {r.label}
                </button>
              )
            })}
          </div>
          {warn && (
            <span role="alert" className={styles.warn}>
              <span aria-hidden="true" className={styles.warnIcon}>
                !
              </span>
              {warn}
            </span>
          )}
        </div>
      )}
      <Button size="medium" inactive={!choice} loading={vote.isPending} onClick={() => vote.mutate()}>
        {voteText}
      </Button>
      {changing && <span className={styles.note}>이 브라우저에서 낸 이전 표가 새 선택으로 바뀌어요.</span>}
    </Screen>
  )
}

// 한마디: 투표마다 3번까지, 소유자만 본다. 진행 중에는 내가 보낸 한마디를 지울 수 있고, 지워도 횟수는 돌아오지 않는다.
function NotesCard({ d, shareToken, onError }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const key = queryKeys.share(shareToken)
  const [text, setText] = useState('')
  const [deleting, setDeleting] = useState(null)
  const limit = d.notesSent >= NOTES_PER_VOTER

  const send = useMutation({
    mutationFn: () => shareApi.sendNote(shareToken, d.pollId, text.trim()),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data)
      setText('')
      toast(data.notesSent >= NOTES_PER_VOTER ? '한마디를 모두 보냈어요 (3/3)' : '한마디를 보냈어요')
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: (noteId) => shareApi.deleteNote(shareToken, d.pollId, noteId),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data)
      setDeleting(null)
      toast('한마디를 삭제했어요')
    },
    onError,
  })

  const canSend = Boolean(text.trim()) && !limit
  return (
    <section className={styles.noteCard} aria-labelledby="note-h">
      <div className={styles.noteHead}>
        <b id="note-h">{d.ownerNickname}에게 한마디</b>
        <span>
          보낸 한마디 {d.notesSent}/{NOTES_PER_VOTER}
        </span>
      </div>
      <span className={styles.noteSub}>소유자만 볼 수 있어요.</span>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault()
          if (canSend && !send.isPending) send.mutate()
        }}
      >
        <label htmlFor="note-input" className={styles.srOnly}>
          {d.ownerNickname}에게 한마디
        </label>
        <input
          id="note-input"
          className={styles.input}
          value={text}
          maxLength={NOTE_MAX}
          disabled={limit}
          placeholder={limit ? '한마디를 모두 보냈어요' : '좋은데 상의는 밝은색이면 더 좋겠어!'}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" size="small" inactive={!canSend} loading={send.isPending} className={styles.send}>
          보내기
        </Button>
      </form>
      {limit && (
        <span role="status" className={styles.noteLimit}>
          한마디는 투표마다 3번까지 보낼 수 있어요.
        </span>
      )}
      {d.myNotes.length > 0 && (
        <div className={styles.myNotes}>
          <span className={styles.myNotesTitle}>내가 보낸 한마디</span>
          {d.myNotes.map((n) => (
            <div key={n.noteId} className={styles.myNote}>
              <div className={styles.myNoteRow}>
                <div className={styles.myNoteText}>
                  {n.text}
                  <span>{sentAtText(n.createdAt)}</span>
                </div>
                {deleting !== n.noteId && (
                  <button type="button" className={styles.smallButton} aria-label={`한마디 삭제: ${n.text}`} onClick={() => setDeleting(n.noteId)}>
                    삭제
                  </button>
                )}
              </div>
              {deleting === n.noteId && (
                <div role="alertdialog" aria-label="한마디 삭제 확인" className={styles.delConfirm}>
                  <span>이 한마디를 삭제할까요?</span>
                  <button type="button" className={styles.smallButton} onClick={() => setDeleting(null)}>
                    취소
                  </button>
                  <button type="button" className={styles.smallPrimary} disabled={remove.isPending} onClick={() => remove.mutate(n.noteId)}>
                    삭제
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// 마감된 링크: 링크를 연 누구나(투표 안 한 사람 포함) 최종 득표 · 비율 · 1위(공동 1위 포함)를 본다.
// 이유 칩 집계와 한마디는 소유자만 본다(result-sharing.md 4-1, PRD v5 F-10). 내가 보낸 한마디는 계속 보인다.
function ClosedView({ d, size, header, shareToken }) {
  const result = d.result ?? { total: 0, counts: {} }
  const sum = summarize({ ...d, result })
  const none = neitherLabel(d.candidates.length)
  const count = (k) => result.counts[k] ?? 0
  const mine = d.myVote?.choice
  return (
    <Screen width="wide" gap={14}>
      {header}
      <div role="status" className={styles.titleBlock}>
        <span className={styles.owner}>{d.ownerNickname}님의 투표</span>
        <h1 className={styles.closedTitle}>투표가 마감됐어요.</h1>
        <span className={styles.sub}>{d.question}</span>
      </div>
      <section className={styles.card} aria-label="최종 결과">
        <div className={styles.cardHead}>
          <b>{sum.title}</b>
          <span>{result.total}명 참여</span>
        </div>
        <div role="list" aria-label="후보별 득표" className={styles.grid} style={{ gridTemplateColumns: `repeat(${d.candidates.length}, minmax(0, 1fr))` }}>
          {d.candidates.map((c) => {
            const n = count(c.letter)
            const top = sum.tops.includes(c.letter)
            return (
              <div key={c.letter} role="listitem" aria-label={`${c.letter} 코디 ${n}표 ${percent(n, result.total)}${top ? ', ' + sum.tag : ''}${mine === c.letter ? ', 내 선택' : ''}`} className={`${styles.resCard} ${top ? styles.resMine : ''}`}>
                <div className={styles.stage} style={{ height: size.height }}>
                  <div>
                    <FitAvatar outfit={c.outfit} width={size.width} alt="" />
                  </div>
                  <span className={`${styles.badge} ${top ? styles.badgeOn : ''}`}>{c.letter}</span>
                </div>
                <div className={styles.resBody}>
                  <span className={styles.resLabel}>
                    <b>{c.letter} 코디</b>
                    {top && <span className={styles.mine}>{sum.tag}</span>}
                  </span>
                  <span className={styles.resNum}>
                    {n}표 · <b>{percent(n, result.total)}</b>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
        <div className={`${styles.noneRow} ${sum.tops.includes(NEITHER) ? styles.resMine : ''}`}>
          <span>
            {none}
            {sum.tops.includes(NEITHER) && <span className={styles.mine}>{sum.tag}</span>}
          </span>
          <span>
            {count(NEITHER)}표 · <b>{percent(count(NEITHER), result.total)}</b>
          </span>
        </div>
      </section>
      <span className={styles.thanks}>참여해 줘서 고마워요!</span>
      <JoinBox pollId={d.pollId} shareToken={shareToken} state="closed" />
      {d.myNotes.length > 0 && (
        <div className={styles.noteCard}>
          <span className={styles.myNotesTitle}>
            내가 보낸 한마디 · {d.notesSent}/{NOTES_PER_VOTER}
          </span>
          {d.myNotes.map((n) => (
            <div key={n.noteId} className={styles.myNote}>
              <div className={styles.myNoteText}>
                {n.text}
                <span>{sentAtText(n.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Screen>
  )
}
