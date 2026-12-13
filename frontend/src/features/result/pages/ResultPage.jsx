import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { leftText } from '../../../shared/model/poll.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { resultApi } from '../api/resultApi.js'
import { FeedbackPanel } from '../components/PollParts.jsx'
import { useSessionPoll } from '../hooks/useSessionPoll.js'
import { itemText, outfitOfFit } from '../model/poll.js'
import styles from '../components/result.module.css'

// 코디 결과(3/3). 추천 핏 3개를 둘러보고, 친구에게 투표를 맡긴다(시안 "FitMe 친구 공유 v6"의 소유자 첫 화면).
// 추천은 아직 가짜 엔진이다(상황 격식 · 날짜 계절만 본다).
export default function ResultPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [focusId, setFocusId] = useState(null)
  const avatar = useMyAvatar()
  const look = lookFromAvatar(avatar.data)

  const session = useQuery({ queryKey: queryKeys.session(sessionId), queryFn: () => resultApi.session(sessionId) })
  const rec = useQuery({ queryKey: queryKeys.recommendations(sessionId), queryFn: () => resultApi.recommend(sessionId), retry: false })
  const { query: pollQuery, poll: p, open, remaining } = useSessionPoll(sessionId)
  const s = session.data
  const weather = useQuery({
    queryKey: queryKeys.weather(s?.targetDate, s?.regionCode),
    queryFn: () => resultApi.weather(s.targetDate, s.regionCode),
    enabled: Boolean(s?.targetDate),
    staleTime: 10 * 60_000,
  })

  if (rec.isPending || session.isPending) {
    return (
      <Screen align="center" tabs>
        <Spinner size="large" />
      </Screen>
    )
  }
  if (rec.isError || session.isError) {
    return (
      <Screen align="center" gap={14} tabs>
        <p role="alert" className={styles.error}>코디를 불러오지 못했어요.</p>
        <Button variant="outline" size="medium" onClick={() => navigate('/coordi')}>
          코디 목록으로
        </Button>
      </Screen>
    )
  }

  const fits = rec.data.fits
  const focus = fits.find((f) => f.fitId === focusId) ?? fits[0]
  const w = weather.data
  const date = s.targetDate ? `${Number(s.targetDate.slice(5, 7))}월 ${Number(s.targetDate.slice(8, 10))}일` : ''
  const temp = w && w.source !== 'SEASON' ? `${w.minC}~${w.maxC}°C` : ''
  const meta = [situationLabel(s.situationCode), date, temp].filter(Boolean).join(' · ')
  const name = (f) => `코디 ${f.rank}`

  const mainText = !p ? '친구에게 투표 맡기기' : open ? '진행 중인 투표 보기' : '투표 결과 보기'
  const goMain = () => navigate(p ? `/sessions/${sessionId}/poll` : `/sessions/${sessionId}/poll/new`)

  return (
    <Screen width="wide" gap={12} tabs>
      <div className={styles.header}>
        <Logo />
        <span className={styles.meta}>{meta}</span>
      </div>
      <h2 className={styles.h2}>AI 추천 코디</h2>

      <div className={styles.focus} aria-live="polite">
        <AvatarStage outfit={outfitOfFit(focus)} look={look} avatarWidth={84} height={296} radius={0} alt={`${name(focus)} 착장 미리보기`}>
          {focus.rank === 1 && <span className={styles.aiTag}>AI 추천 핏</span>}
        </AvatarStage>
        <div className={styles.focusBody}>
          <b className={styles.focusName}>{name(focus)}</b>
          <span className={styles.focusNote}>{focus.reasons.slice(0, 2).join(' ')}</span>
          <div className={styles.items}>
            {focus.items.map((g) => (
              <span key={g.garmentId}>
                <i className={styles.swatch} style={{ background: g.colorHex }} />
                {itemText(g)}
                {g.source === 'CATALOG' ? ' (기본 제공)' : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div role="group" aria-label="추천 코디 둘러보기" className={styles.strip}>
        {fits.map((f) => {
          const on = f.fitId === focus.fitId
          return (
            <button
              key={f.fitId}
              type="button"
              aria-pressed={on}
              aria-label={`${name(f)}${f.rank === 1 ? ', AI 추천 핏' : ''}${on ? ', 지금 보는 중' : ''}`}
              onClick={() => setFocusId(f.fitId)}
              className={`${styles.thumb} ${on ? styles.thumbOn : ''}`}
            >
              <AvatarStage outfit={outfitOfFit(f)} look={look} avatarWidth={29} width="100%" height={112} radius={10} alt="">
                {f.rank === 1 && <span className={`${styles.aiTag} ${styles.aiTagSmall}`}>AI 추천 핏</span>}
              </AvatarStage>
              {name(f)}
            </button>
          )
        })}
      </div>

      <Button size="medium" onClick={goMain} loading={pollQuery.isPending}>
        {mainText}
      </Button>
      {p && <span className={styles.note}>{open ? `투표 진행 중 · ${leftText(remaining)} 남음` : '이 코디 세션의 투표는 마감됐어요.'}</span>}
      {p && <FeedbackPanel notes={p.notes} />}
      <Spacer />
      <Button variant="plain" size="small" onClick={() => navigate('/coordi')}>
        코디 목록으로
      </Button>
    </Screen>
  )
}
