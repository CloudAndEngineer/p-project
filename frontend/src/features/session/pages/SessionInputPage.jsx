import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useScreenView } from '../../../shared/api/useScreen.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { styleWishStore } from '../../../shared/storage/drafts.js'
import { usableWish } from '../model/styleWish.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { sessionApi } from '../api/sessionApi.js'
import { OccasionStep, StyleWishStep } from '../components/InputSteps.jsx'
import { addDays, DEFAULT_SITUATION, isoDate, todayKst } from '../model/occasion.js'
import { loadRecentRegions, pushRecentRegion, regionCode } from '../model/regions.js'

const EMPTY = { situation: null, dayOffset: null, region: null }

// 코디 시작 지점(style_session_started.from). 시작한 화면이 navigate state의 from으로 넘겨준다.
const FROM = { '/home': 'home', '/coordi': 'coordi', '/closet': 'closet', '/avatar/new': 'avatar' }

// 코디 준비: ① 어떤 날(2-1, 상황·날짜·지역) → ② 어떻게 보이고 싶나요(보완 칩) → C3 코디 결과.
// 짧은 단계 화면이라 하단 탭 · [나중에 하기] 없이 ‹ 뒤로만 둔다(PRD v5 7-0). 이어 하기는 필요 없다(부록 B).
// Design Ref: §4.2 PATCH /api/sessions/{id}, PRD v5 7-3, recommendation.md 4-2
export default function SessionInputPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const [today] = useState(todayKst)
  const [step, setStep] = useState('occasion')
  const [input, setInput] = useState(EMPTY)
  const [wish, setWish] = useState({})
  const [recent, setRecent] = useState(loadRecentRegions)
  const from = location.state?.from
  useScreenView(step === 'occasion' ? '2-1' : '2-2')

  // 코디 준비 시작(PRD 11-2 style_session_started + from). 세션마다 한 번
  const started = useRef(null)
  useEffect(() => {
    if (started.current === sessionId) return
    started.current = sessionId
    logEvent('style_session_started', { from: FROM[from] ?? 'other' })
  }, [sessionId, from])

  // 안 고른 항목: 상황 = 일상, 날짜 = 오늘, 지역 = 최근 확정 지역(없으면 계절 기준)
  const save = useMutation({
    mutationFn: ({ occasion, concerns }) => {
      const region = occasion.region ?? recent[0] ?? null
      return sessionApi.update(sessionId, {
        situationCode: occasion.situation ?? DEFAULT_SITUATION,
        targetDate: isoDate(addDays(today, occasion.dayOffset ?? 0)),
        regionCode: region ? regionCode(region) : null,
        regionSource: occasion.region ? 'PICKED' : region ? 'RECENT' : 'NONE',
        concernChips: Object.entries(concerns).map(([part, direction]) => ({ part, direction })),
      })
    },
    onSuccess: (session) => {
      queryClient.setQueryData(queryKeys.session(sessionId), session)
      // 새 조건으로 다시 고르므로 이전 추천 캐시는 버린다
      queryClient.removeQueries({ queryKey: queryKeys.recommendations(sessionId) })
      navigate(`/sessions/${sessionId}/result`)
    },
  })

  // ② 시작 상태: 지난번 [적용하기]로 저장한 칩(첫 사용이면 빈 상태). recommendation.md 4-2
  const toWish = () => {
    setWish(usableWish(styleWishStore.get()))
    setStep('wish')
  }
  // 처음 단계의 뒤로 가기: 시작한 화면으로. 코디 탭은 다시 코디 준비로 오므로 홈으로 간다.
  const back = () => (step === 'wish' ? setStep('occasion') : navigate(from && from !== '/coordi' ? from : '/home'))

  return (
    <Screen tone="neutral" gap={16}>
      <TopBar onBack={save.isPending ? undefined : back} backLabel={step === 'wish' ? '어떤 날로 돌아가기' : '이전 화면으로'} home={!save.isPending} />
      {step === 'occasion' ? (
        <OccasionStep
          today={today}
          input={input}
          setInput={setInput}
          recent={recent}
          onConfirmRegion={(r) => {
            setRecent(pushRecentRegion(r))
            setInput((s) => ({ ...s, region: r }))
          }}
          onSkip={() => {
            setInput((s) => ({ ...s, situation: null, dayOffset: null }))
            toWish()
          }}
          onNext={toWish}
        />
      ) : (
        <StyleWishStep
          look={lookFromAvatar(avatar)}
          wish={wish}
          setWish={setWish}
          saving={save.isPending}
          saveError={save.isError}
          // [건너뛰기]: 이번만 칩 규칙 없이. 저장한 선택은 그대로 둔다
          onSkip={() => save.mutate({ occasion: input, concerns: {} })}
          // [적용하기]: 보이는 칩을 반영하고 저장한다. 0개면 저장도 비운다
          onApply={() => {
            styleWishStore.save(wish)
            logEvent('look_chip_applied', { count: Object.keys(wish).length })
            save.mutate({ occasion: input, concerns: wish })
          }}
        />
      )}
    </Screen>
  )
}
