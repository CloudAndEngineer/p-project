import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { coordiApi } from '../api/coordiApi.js'
import styles from './CoordiPage.module.css'

// 코디 탭(PRD v5 7-0): 오늘(KST) 만든 코디 결과(C3)가 있으면 그 C3로, 없으면 코디 준비 ①(세션을 만들고 2-1)로 바로 간다.
// 어제 이전 결과는 자동으로 열지 않는다(2026-12-18 결정, 홈 목록에서 날짜와 함께 본다).
// "최근 코디" 세션 목록 화면은 Post-MVP(PRD 부록 B)라 두지 않는다. GET /sessions는 홈도 쓴다.
// 날짜를 한국 시간 기준 YYYY-MM-DD로 바꾼다(기기 시간대와 상관없이 같은 날을 비교)
const kstDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)

export default function CoordiPage() {
  const recent = useQuery({ queryKey: queryKeys.mySessions, queryFn: coordiApi.recent, refetchOnMount: 'always' })
  const navigate = useNavigate()
  const start = useMutation({
    mutationFn: coordiApi.start,
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/input`, { replace: true, state: { from: '/coordi' } }),
  })
  const [today] = useState(() => kstDay(new Date()))
  const latest = recent.data?.items?.find((s) => s.recommendedAt && kstDay(new Date(s.recommendedAt)) === today) ?? null
  const none = recent.isSuccess && !latest

  // 최근 C3가 없으면 코디 준비를 한 번만 시작한다(StrictMode에서 두 번 만들지 않게)
  const started = useRef(false)
  const { mutate } = start
  useEffect(() => {
    if (none && !started.current) {
      started.current = true
      mutate()
    }
  }, [none, mutate])

  if (latest) return <Navigate to={`/sessions/${latest.sessionId}/result`} replace />
  if (recent.isError || start.isError) {
    return (
      <Screen align="center" gap={14} tabs>
        <p role="alert" className={styles.state}>
          코디를 불러오지 못했어요.
        </p>
        <Button
          variant="outline"
          size="small"
          onClick={() => {
            if (recent.isError) recent.refetch()
            else start.mutate()
          }}
        >
          다시 시도
        </Button>
      </Screen>
    )
  }
  return (
    <Screen align="center" tabs>
      <Spinner size="large" />
    </Screen>
  )
}
