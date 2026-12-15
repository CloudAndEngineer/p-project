import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../../shared/api/client.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { purchaseApi } from '../api/purchaseApi.js'
import { CompareStep } from '../components/CompareStep.jsx'
import { ConfirmStep, RegisterStep, TaggingStep } from '../components/RegisterSteps.jsx'
import { decisionLabel } from '../model/garment.js'

const POLL_MS = 1500 // 설계 문서 2.3: 작업 상태 1.5초 폴링

// 구매 고민 도우미(FR-41~FR-43): ① 후보 등록 → (태깅) → ② 확인 → ③ 비교 · 구매 판단.
// 디자인 시안이 없어 등록은 "FitMe 옷장 등록"의 배치를, 나머지는 PRD v4와 result-sharing.md 4-4를 따른다.
// Design Ref: §4.1 /api/me/garments(kind=CANDIDATE), /api/jobs/{id}, /api/sessions/{id}/recommendations, §5 /sessions/{id}/purchase
export default function PurchasePage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  // 구매 후보는 공통 옷 등록에서 저장하고, 옷장의 구매 후보를 열면 이 화면의 비교 · 판단으로 바로 온다
  const fromCloset = location.state?.from === 'closet'
  const toCandidates = () => navigate('/closet', { state: { tab: 'CANDIDATE' } })
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  // undefined = 아직 고르지 않음(세션에 저장된 후보가 있으면 그 비교 화면부터)
  const [step, setStep] = useState(undefined)
  const [garmentId, setGarmentId] = useState(undefined)
  const [job, setJob] = useState(null) // { jobId, image }

  const session = useQuery({ queryKey: queryKeys.session(sessionId), queryFn: () => purchaseApi.session(sessionId) })
  const savedId = session.data?.candidateGarmentId ?? null
  const gid = garmentId === undefined ? savedId : garmentId
  const baseStep = step ?? (savedId ? 'compare' : 'register')

  const jobQuery = useQuery({
    queryKey: queryKeys.job(job?.jobId),
    queryFn: () => purchaseApi.job(job.jobId),
    enabled: baseStep === 'tagging' && Boolean(job),
    refetchInterval: (q) => (['SUCCEEDED', 'FAILED'].includes(q.state.data?.status) ? false : POLL_MS),
  })
  const jobStatus = jobQuery.data?.status
  const view = baseStep === 'tagging' && jobStatus === 'SUCCEEDED' ? 'confirm' : baseStep

  const candidates = useQuery({ queryKey: queryKeys.garments('CANDIDATE'), queryFn: purchaseApi.candidates, enabled: view === 'register' })
  const garment = useQuery({
    queryKey: queryKeys.garment(gid),
    queryFn: () => purchaseApi.garment(gid),
    enabled: Boolean(gid) && (view === 'confirm' || view === 'compare'),
  })
  const reco = useQuery({
    queryKey: [...queryKeys.recommendations(sessionId), gid],
    queryFn: () => purchaseApi.recommend(sessionId),
    enabled: Boolean(gid) && view === 'compare',
    staleTime: Infinity,
  })

  const register = useMutation({
    mutationFn: purchaseApi.register,
    onSuccess: ({ items: [item] }, input) => {
      setGarmentId(item.garmentId)
      setJob({ jobId: item.jobId, image: input.image })
      setStep('tagging')
    },
  })
  const retry = useMutation({
    mutationFn: () => purchaseApi.retryJob(job.jobId),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.job(job.jobId), data),
  })

  const afterCandidateSet = (id, saved) => {
    queryClient.setQueryData(queryKeys.session(sessionId), saved)
    queryClient.removeQueries({ queryKey: [...queryKeys.recommendations(sessionId), id] })
    setGarmentId(id)
    setStep('compare')
  }
  // 확인한 태그를 저장하고 이 세션의 대상 후보로 정한다
  const confirm = useMutation({
    mutationFn: async (tags) => {
      const g = await purchaseApi.updateTags(gid, tags)
      queryClient.setQueryData(queryKeys.garment(gid), g)
      return purchaseApi.setCandidate(sessionId, gid)
    },
    onSuccess: (saved) => afterCandidateSet(gid, saved),
  })
  const reopen = useMutation({
    mutationFn: (id) => purchaseApi.setCandidate(sessionId, id).then((saved) => ({ id, saved })),
    onSuccess: ({ id, saved }) => afterCandidateSet(id, saved),
  })

  const decide = useMutation({
    mutationFn: (decision) => purchaseApi.decide(gid, decision),
    onSuccess: (g) => {
      logEvent('purchase_decided', { decision: g.candidate.decision.toLowerCase() }) // PRD v5 11-2: buy · hold · skip · bought
      queryClient.setQueryData(queryKeys.garment(gid), g)
      queryClient.invalidateQueries({ queryKey: queryKeys.garments('CANDIDATE') })
      if (g.candidate.decision === 'BOUGHT') {
        queryClient.invalidateQueries({ queryKey: queryKeys.me })
        toast('내 옷장으로 옮겼어요')
      } else toast(`‘${decisionLabel(g.candidate.decision)}’로 기록했어요`)
    },
    onError: () => toast('기록하지 못했어요. 다시 눌러 주세요'),
  })

  const startOver = () => {
    register.reset()
    setJob(null)
    setGarmentId(null)
    setStep('register')
  }
  const back = () => {
    if (view === 'compare' && fromCloset) toCandidates()
    else if (view === 'compare' && garment.data?.source === 'CANDIDATE') setStep('confirm')
    else if (view === 'register') toCandidates()
    else startOver()
  }
  const busy = register.isPending || confirm.isPending || reopen.isPending

  let body
  if (session.isPending || ((view === 'confirm' || view === 'compare') && garment.isPending)) {
    body = <Spinner size="large" />
  } else if (session.isError || garment.isError) {
    body = (
      <p role="alert" style={{ textAlign: 'center' }}>
        구매 고민을 불러오지 못했어요.
      </p>
    )
  } else if (view === 'register') {
    const fieldErrors = register.error instanceof ApiError ? register.error.details.fieldErrors ?? { image: register.error.message } : register.isError ? { image: '등록하지 못했어요. 다시 눌러 주세요' } : null
    body = (
      <RegisterStep
        candidates={candidates.data?.items ?? []}
        onRegister={(input) => register.mutate(input)}
        registering={register.isPending}
        serverErrors={fieldErrors}
        onReopen={(id) => reopen.mutate(id)}
        reopening={reopen.isPending}
      />
    )
  } else if (view === 'tagging') {
    body = <TaggingStep image={job?.image} failed={jobStatus === 'FAILED' || jobQuery.isError} onRetry={() => retry.mutate()} retrying={retry.isPending} onCancel={startOver} />
  } else if (view === 'confirm') {
    body = (
      <ConfirmStep
        key={garment.data.garmentId}
        garment={garment.data}
        look={look}
        onBack={startOver}
        onConfirm={(tags) => confirm.mutate(tags)}
        saving={confirm.isPending}
        saveError={confirm.isError}
      />
    )
  } else {
    body = (
      <CompareStep
        key={gid}
        look={look}
        reco={reco.data}
        garment={garment.data}
        loading={reco.isPending}
        error={reco.isError}
        onRetry={() => reco.refetch()}
        decision={garment.data.candidate?.decision}
        onDecide={(d) => decide.mutate(d)}
        deciding={decide.isPending}
        onAnother={() => navigate('/closet/new', { state: { from: '/closet' } })}
        onHome={toCandidates}
      />
    )
  }

  const backLabel = { register: '옷장으로', tagging: '다른 사진 고르기', confirm: '다른 사진 고르기', compare: fromCloset ? '구매 후보 목록으로' : '확인으로 돌아가기' }[view]
  return (
    // 하단 탭은 홈 · C3 · 옷장 · 내 아바타에만(PRD v5 7-0). 구매 고민은 단계 화면처럼 ‹ 뒤로만
    <Screen gap={14}>
      <TopBar onBack={busy ? undefined : back} backLabel={backLabel} home={!busy} />
      {body}
    </Screen>
  )
}
