import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../../shared/api/client.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { QUESTION_MAX } from '../../../shared/model/poll.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { resultApi } from '../api/resultApi.js'
import { CandidateStages, TitleRow } from '../components/PollParts.jsx'
import { compoText, DEADLINES, deadlineOf, deadlineText, defaultQuestion, fitName, LETTERS, MAX_CANDIDATES, MIN_CANDIDATES, outfitOfFit, POLL_MAX_DAYS, ymd } from '../model/poll.js'
import { CalendarSheet } from '../../session/components/Sheets.jsx'
import { addDays, daysBetween, dotDate } from '../../session/model/occasion.js'
import { TimeWheel } from '../components/TimeWheel.jsx'
import styles from '../components/result.module.css'

const DAY = 24 * 60 * 60_000
// 처음 공유할 때 한 번 "친구가 나를 닮은 아바타를 볼 수 있어요"(result-sharing.md 5장, PRD v5 7-5)
const AVATAR_NOTICE_KEY = 'fitme-share-avatar-notice'
const noticeSeen = () => {
  try {
    return localStorage.getItem(AVATAR_NOTICE_KEY) === '1'
  } catch {
    return true
  }
}

// 투표 만들기(단계 화면, 하단 탭 없음 · PRD v5 7-0). ① 후보 고르기: 처음엔 0개 선택, 2~3개를 고르면 [다음]
// → ② 질문 · 마감 확인(투표 준비) → [투표 열기]에서만 한 번 만든다. 뒤로 가도 고른 후보 · 질문 · 마감은 그대로다.
// (2026-12-16 요청으로 PRD 06의 '후보 3개 미리 선택'과 [바로 투표 열기]를 바꿈)
export default function PollSetupPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const avatar = useMyAvatar()
  const look = lookFromAvatar(avatar.data)

  const [step, setStep] = useState('pick')
  const [picked, setPicked] = useState([]) // 고른 순서 = A · B · C. 처음엔 하나도 고르지 않는다
  const [notice, setNotice] = useState(null) // 처음 공유 안내를 보여 주는 중이면 열 투표 내용
  const [question, setQuestion] = useState(null) // null이면 상황 기본 질문
  const [deadlineKey, setDeadlineKey] = useState('3h')
  const [showTryOn, setShowTryOn] = useState(false) // 입혀 본 사진을 친구에게 보일지(기본 아니오, 2026-12-17)
  const [custom, setCustom] = useState(() => ({ date: ymd(Date.now() + DAY), time: '09:00' }))
  const [now, setNow] = useState(() => Date.now())
  const [calendarOpen, setCalendarOpen] = useState(false)

  const session = useQuery({ queryKey: queryKeys.session(sessionId), queryFn: () => resultApi.session(sessionId) })
  const rec = useQuery({ queryKey: queryKeys.recommendations(sessionId), queryFn: () => resultApi.recommend(sessionId), retry: false })
  const existing = useQuery({ queryKey: queryKeys.poll(sessionId), queryFn: () => resultApi.poll(sessionId) })

  const open = useMutation({
    mutationFn: ({ body }) => resultApi.openPoll(sessionId, body),
    onSuccess: (data, { body, closeMode, defaults }) => {
      logEvent('poll_opened', { candidates: body.fitIds.length, close_mode: closeMode, defaults })
      queryClient.setQueryData(queryKeys.poll(sessionId), data)
      toast('투표를 열었어요. 링크를 공유해 보세요')
      navigate(`/sessions/${sessionId}/poll`, { replace: true })
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'POLL_EXISTS') {
        queryClient.invalidateQueries({ queryKey: queryKeys.poll(sessionId) })
        navigate(`/sessions/${sessionId}/poll`, { replace: true })
      } else if (e instanceof ApiError && e.details?.fieldErrors?.closesAt) {
        setNow(Date.now())
        toast('마감 시각이 지났어요. 다시 골라 주세요')
      } else {
        toast(e.message)
      }
    },
  })

  if (rec.isPending || session.isPending || existing.isPending) {
    return (
      <Screen align="center">
        <Spinner size="large" />
      </Screen>
    )
  }
  // 투표는 코디 세션에서 한 번만 열 수 있다
  if (existing.data?.poll) return <Navigate to={`/sessions/${sessionId}/poll`} replace />
  if (rec.isError || session.isError) {
    return (
      <Screen align="center" gap={14}>
        <p role="alert" className={styles.error}>코디를 불러오지 못했어요.</p>
        <Button variant="outline" size="medium" onClick={() => navigate(`/sessions/${sessionId}/result`)}>
          코디 결과로
        </Button>
      </Screen>
    )
  }

  const fits = rec.data.fits
  const toResult = () => navigate(`/sessions/${sessionId}/result`)
  const qDefault = defaultQuestion(session.data.situationCode)

  // 처음 공유면 아바타 노출 안내를 먼저 보여 주고, 확인하면 연다
  const requestOpen = (req) => {
    if (open.isPending) return
    if (noticeSeen()) open.mutate(req)
    else setNotice(req)
  }
  const noticeDialog = notice && (
    <ConfirmDialog
      title="친구가 나를 닮은 아바타를 볼 수 있어요"
      body="투표 링크를 연 친구에게 내 아바타와 후보 코디가 보여요. 옷장과 다른 옷은 보이지 않아요."
      confirmLabel="확인하고 열기"
      loading={open.isPending}
      onCancel={() => setNotice(null)}
      onConfirm={() => {
        try {
          localStorage.setItem(AVATAR_NOTICE_KEY, '1')
        } catch {
          // 저장하지 못해도 이번 투표는 연다
        }
        open.mutate(notice, { onSettled: () => setNotice(null) })
      }}
    />
  )

  if (step === 'pick') {
    const toggle = (fitId) => {
      if (picked.includes(fitId)) setPicked(picked.filter((x) => x !== fitId))
      else if (picked.length >= MAX_CANDIDATES) toast('후보는 최대 3개까지 고를 수 있어요')
      else setPicked([...picked, fitId])
    }
    const n = picked.length
    const hint = n < MIN_CANDIDATES ? `${MIN_CANDIDATES - n}개 더 고르면 다음으로 갈 수 있어요` : n === MAX_CANDIDATES ? '최대 3개까지 골랐어요' : '1개 더 고를 수 있어요'
    return (
      <Screen width="wide" gap={12}>
        <TitleRow onBack={toResult} backLabel="코디 결과로">
          투표 후보 고르기
        </TitleRow>
        <span className={styles.pickLead}>
          {fits.length < MIN_CANDIDATES ? '투표는 코디가 2개 이상일 때 열 수 있어요.' : '친구에게 보여 줄 코디를 2~3개 골라 주세요'}
        </span>
        <div className={styles.pickGrid}>
          {fits.map((f) => {
            const i = picked.indexOf(f.fitId)
            const on = i >= 0
            const name = fitName(f.rank)
            return (
              <button
                key={f.fitId}
                type="button"
                aria-pressed={on}
                aria-label={on ? `${name}, ${LETTERS[i]}로 선택됨` : name}
                onClick={() => toggle(f.fitId)}
                className={`${styles.pickCard} ${on ? styles.pickCardOn : ''}`}
              >
                {/* 사진 칸: 결과 화면과 같은 실사 사진(없으면 기본 모델 사진)을 칸에 꽉 차게 */}
                <AvatarStage outfit={outfitOfFit(f)} garments={f.items} look={look} width="100%" height={220} radius={8} frame controls={false} className={styles.pickStage} alt="" />
                <span className={`${styles.pickBadge} ${on ? styles.pickBadgeOn : ''}`} aria-hidden="true">
                  {on ? LETTERS[i] : ''}
                </span>
                <span className={styles.pickText}>
                  <span className={styles.pickName}>
                    <b>{name}</b>
                    {on && <span className={styles.pickMark}>✓ 후보 {LETTERS[i]}</span>}
                  </span>
                  <span className={styles.pickCompo}>{compoText(f)}</span>
                </span>
              </button>
            )
          })}
        </div>
        <div style={{ flex: 1 }} />
        <div className={styles.resultDock} aria-label="후보 고르기">
          <span role="status" className={styles.pickStatus}>
            <b>{n}개 선택됨</b>
            <span>{hint}</span>
          </span>
          <Button size="medium" inactive={n < MIN_CANDIDATES} onClick={() => {
            if (n < MIN_CANDIDATES) return
            setNow(Date.now())
            setStep('setup')
          }}>
            다음
          </Button>
        </div>
        {noticeDialog}
      </Screen>
    )
  }

  // ── 투표 준비 ──
  const q = question ?? qDefault
  const qTrim = q.trim()
  const deadline = deadlineOf(deadlineKey, custom, now)
  const deadlineOk = deadline !== null && deadline > now
  const past = deadline !== null && deadline <= now
  const canOpen = picked.length >= MIN_CANDIDATES && Boolean(qTrim) && deadlineOk
  const candidates = picked.map((fitId, i) => ({ letter: LETTERS[i], outfit: outfitOfFit(fits.find((f) => f.fitId === fitId)) }))
  const refreshNow = () => setNow(Date.now())
  const todayDate = (() => {
    const d = new Date(now)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  })()

  const submit = () => {
    const t = Date.now()
    const dl = deadlineOf(deadlineKey, custom, t)
    setNow(t)
    if (open.isPending || !canOpen || dl === null || dl <= t) return
    requestOpen({ body: { fitIds: picked, question: qTrim, closesAt: new Date(dl).toISOString(), showTryOn }, closeMode: deadlineKey, defaults: qTrim === qDefault && deadlineKey === '3h' && !showTryOn })
  }

  return (
    <Screen width="wide" gap={14}>
      <TitleRow onBack={() => setStep('pick')} backLabel="후보 고르기로">
        투표 준비
      </TitleRow>

      <label className={styles.check}>
        <input type="checkbox" checked={showTryOn} onChange={(e) => setShowTryOn(e.target.checked)} />
        <span>
          <b>공개 설정: 입혀 본 사진을 친구에게 보여 줘요</b>
          <small>켜면 입혀 본 코디는 옷을 입은 아바타 사진으로 보여요. 링크를 받은 사람은 사진을 다시 보낼 수 있어요. 투표가 마감되면 사진은 보이지 않아요.</small>
        </span>
      </label>

      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <label htmlFor="poll-q" className={styles.label}>
            친구에게 보일 질문
          </label>
          <span className={styles.counter}>
            {q.length}/{QUESTION_MAX}
          </span>
        </div>
        <input
          id="poll-q"
          className={styles.input}
          value={q}
          maxLength={QUESTION_MAX}
          placeholder="질문을 입력해 주세요"
          onChange={(e) => setQuestion(e.target.value.slice(0, QUESTION_MAX))}
        />
        {qTrim !== qDefault && (
          <button type="button" className={styles.link} onClick={() => setQuestion(null)}>
            기본 질문으로 (‘{qDefault}’)
          </button>
        )}
      </div>

      <div className={styles.field}>
        <div role="radiogroup" aria-labelledby="dl-h" className={styles.radios}>
          <span id="dl-h" className={styles.label}>
            자동 마감
          </span>
          {DEADLINES.map((d) => {
            const on = deadlineKey === d.key
            return (
              <button
                key={d.key}
                type="button"
                role="radio"
                aria-checked={on}
                className={`${styles.radio} ${on ? styles.radioOn : ''}`}
                onClick={() => {
                  setDeadlineKey(d.key)
                  refreshNow()
                }}
              >
                <span className={styles.dot} />
                {d.label}
              </button>
            )
          })}
        </div>
        {deadlineKey === 'custom' && (
          <div className={styles.customBox}>
            <span className={styles.label} style={{ fontSize: 12.5 }}>
              마감 날짜
            </span>
            <button type="button" className={`${styles.input} ${styles.dateButton} ${past ? styles.inputInvalid : ''}`} aria-haspopup="dialog" onClick={() => setCalendarOpen(true)}>
              {custom.date ? `${dotDate(new Date(custom.date + 'T00:00'))}${custom.date === ymd(now) ? ' (오늘)' : ''}` : '날짜 고르기'}
              <span aria-hidden="true">▾</span>
            </button>
            <span className={styles.label} style={{ fontSize: 12.5 }}>
              마감 시간
            </span>
            <TimeWheel
              value={custom.time}
              minMinutes={custom.date === ymd(now) ? new Date(now).getHours() * 60 + new Date(now).getMinutes() + 1 : 0}
              onChange={(time) => {
                setCustom((c) => ({ ...c, time }))
                refreshNow()
              }}
            />
            {past && (
              <span role="alert" className={styles.alert}>
                지난 시각이에요. 지금 이후로 골라 주세요.
              </span>
            )}
            {deadline === null && <span className={styles.hint} style={{ marginTop: 0, fontSize: 12.5 }}>마감 날짜와 시간을 모두 골라 주세요.</span>}
          </div>
        )}
        {calendarOpen && (
          <CalendarSheet
            today={todayDate}
            value={custom.date ? daysBetween(todayDate, new Date(custom.date + 'T00:00')) : null}
            maxDays={POLL_MAX_DAYS}
            subtitle={`오늘부터 ${POLL_MAX_DAYS}일 뒤(${dotDate(addDays(todayDate, POLL_MAX_DAYS))})까지 고를 수 있어요`}
            onPick={(off) => {
              setCustom((c) => ({ ...c, date: ymd(addDays(todayDate, off).getTime()) }))
              setCalendarOpen(false)
              refreshNow()
            }}
            onClose={() => setCalendarOpen(false)}
          />
        )}
        {deadlineOk && (
          <span role="status" className={styles.okText}>
            {deadlineText(deadline)}에 자동 마감돼요.
          </span>
        )}
      </div>

      <section aria-label="최종 확인" className={styles.preview}>
        <span className={styles.previewLabel}>공유할 코디</span>
        <b className={`${styles.previewQ} ${qTrim ? '' : styles.previewQEmpty}`}>{qTrim || '질문을 입력해 주세요'}</b>
        <CandidateStages candidates={candidates} look={look} size={{ width: 31, height: 104 }} letterOlive />
        <div className={styles.row}>
          <span>마감</span>
          <b>{deadlineOk ? deadlineText(deadline) : '마감 시각을 확인해 주세요'}</b>
        </div>
        <button type="button" className={styles.link} onClick={() => setStep('pick')}>
          후보 바꾸기
        </button>
      </section>

      <Button size="medium" inactive={!canOpen} loading={open.isPending} onClick={submit}>
        투표 열기
      </Button>
      <span className={styles.note} style={{ marginTop: -6 }}>
        투표는 이 코디 세션에서 한 번만 열 수 있어요.
      </span>
      {noticeDialog}
    </Screen>
  )
}
