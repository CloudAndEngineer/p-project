import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { LEAVE_COORDI, useLeaveGuard } from '../../../shared/ui/leaveGuard.js'
import { sessionApi } from '../api/sessionApi.js'
import { OccasionStep, StyleWishStep } from '../components/InputSteps.jsx'
import { addDays, DEFAULT_SITUATION, isoDate, todayKst } from '../model/occasion.js'
import { loadRecentRegions, pushRecentRegion, regionCode } from '../model/regions.js'

const EMPTY = { situation: null, dayOffset: null, region: null }

// 코디 준비: ① 어떤 날(상황·날짜·지역) → ② 어떻게 보이고 싶나요(보완 칩) → 코디 결과.
// 화면은 디자인 시안 "FitMe 코디 준비"(2026-12-11)를 따른다.
// Design Ref: §4.2 PATCH /api/sessions/{id}, §5 화면 표 /sessions/{id}/input/*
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
  // 고른 값이 있을 때 하단 탭으로 떠나면 묻는다
  useLeaveGuard(input !== EMPTY || step !== 'occasion' ? LEAVE_COORDI : null)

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
      navigate(`/sessions/${sessionId}/result`)
    },
  })

  const toWish = () => {
    setWish({}) // 보완 칩은 매번 빈 상태로 시작한다
    setStep('wish')
  }
  // 처음 단계의 뒤로 가기: 코디 추천을 시작한 화면(홈 또는 코디 탭)으로
  const back = () => (step === 'wish' ? setStep('occasion') : navigate(location.state?.from ?? '/coordi'))

  return (
    <Screen gap={16} tabs>
      <TopBar onBack={save.isPending ? undefined : back} backLabel={step === 'wish' ? '어떤 날로 돌아가기' : '이전 화면으로'} />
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
          // 보완 없이 보기: 이번 추천에만 보완 조건을 빼고 보낸다. 화면에서 고른 칩은 지우지 않아 돌아오면 그대로다.
          onSkip={() => save.mutate({ occasion: input, concerns: {} })}
          onNext={() => save.mutate({ occasion: input, concerns: wish })}
        />
      )}
    </Screen>
  )
}
