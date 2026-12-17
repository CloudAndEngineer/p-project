import { useEffect, useRef, useState, useReducer } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMe } from '../../../shared/api/useMe.js'
import { useScreenView } from '../../../shared/api/useScreen.js'
import { avatarDraft } from '../../../shared/storage/drafts.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { LeaveSheet } from '../../../shared/ui/LeaveSheet.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { avatarApi } from '../api/avatarApi.js'
import { BodyStep } from '../components/BodySteps.jsx'
import { ConfirmStep } from '../components/ConfirmStep.jsx'
import { FaceCheckStep } from '../components/FaceSteps.jsx'
import { FacePhotoStep } from '../components/PhotoSteps.jsx'
import { draftFromAvatar, draftFromSaved, draftReducer, effectiveHeight, initialDraft, toPayload } from '../model/draft.js'
import { startPersonModel } from '../model/personModel.js'
import { usePersonModel } from '../model/usePersonModel.js'
import { usePhotoScan } from '../model/usePhotoScan.js'
import { canUsePhoto } from '../model/photoScan.js'
import partStyles from '../components/avatar.module.css'

// 아바타 만들기 4단계(PRD v5 7-1, docs/design/avatar.md 1-3).
//   facePhoto(1-1, 선택 · 같은 화면에서 분석) → faceCheck(1-4) → body(1-8, 전신 사진은 선택) → confirm(1-10)
// 사진은 이 기기 안에서만 분석하고, 사용자가 값을 확인한 뒤 confirm의 [아바타 만들기]에서 처음 외부로 보낸다.
// 예전 화면 번호 1-2 · 1-3 · 1-5 · 1-6 · 1-7 · 1-9는 합치거나 뺐다. 퍼널 지표가 쓰는 1-1 · 1-10은 그대로다.
// initialAvatar가 있으면 다듬기(/avatar/edit): 저장된 값으로 얼굴 값 확인에서 시작한다.
const ORDER = ['facePhoto', 'faceCheck', 'body', 'confirm']
const SCREEN_ID = { facePhoto: '1-1', faceCheck: '1-4', body: '1-8', confirm: '1-10' }
// 이어 하기(F-16). 예전 화면에서 저장한 값도 이어 갈 수 있게 옛 번호를 함께 받는다.
const STEP_OF = { '1-4': 'faceCheck', '1-5': 'faceCheck', '1-6': 'body', '1-7': 'body', '1-8': 'body', '1-9': 'confirm', '1-10': 'confirm' }
const stepOf = (saved) => STEP_OF[saved?.step] ?? 'facePhoto'

export default function AvatarCreatePage({ initialAvatar }) {
  const editing = Boolean(initialAvatar)
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const closet = useOwnedCloset()
  const making = usePersonModel()

  // 이 기기에 남은 만들던 값(F-16). ?resume=1(홈 [아바타 이어 만들기])이면 시트 없이 바로 이어 간다.
  const [saved] = useState(() => (editing ? null : avatarDraft.get()))
  const [resumedFromHome] = useState(() => Boolean(saved) && searchParams.get('resume') === '1')
  const [resumeSheet, setResumeSheet] = useState(() => Boolean(saved) && !resumedFromHome)

  const [step, setStep] = useState(() => (editing ? 'faceCheck' : resumedFromHome ? stepOf(saved) : 'facePhoto'))
  const [fixing, setFixing] = useState(false) // 최종 확인의 [수정]에서 왔으면 끝나고 바로 최종 확인으로 돌아간다
  useScreenView(SCREEN_ID[step])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  const [draft, dispatch] = useReducer(draftReducer, null, () => (editing ? draftFromAvatar(initialAvatar) : resumedFromHome ? draftFromSaved(saved) : initialDraft))
  const [original] = useState(() => draft) // 다듬기: 처음 값과 비교해 바뀐 게 있을 때만 시트를 띄운다
  const { photos, scans, shape, pick, remove, retry, accept } = usePhotoScan(dispatch)
  // 사진 이용 동의는 계정에 저장한다(/me.photoConsent, PUT /me/photo-consent). 저장에 실패해도 이번에는 진행한다.
  const [consentLocal, setConsentLocal] = useState(false)
  const consent = Boolean(me?.photoConsent) || consentLocal
  const giveConsent = () => {
    setConsentLocal(true)
    toast('내 아바타 탭에서 분석과 외부 전송 동의를 바꿀 수 있어요')
    avatarApi
      .setPhotoConsent(true)
      .then((user) => user && queryClient.setQueryData(queryKeys.me, user))
      .catch(() => {})
  }
  const pickerOf = (kind) => ({
    photo: photos[kind],
    scan: scans[kind],
    consent,
    onConsent: giveConsent,
    onPick: (file) => pick(kind, file),
    onRemove: () => remove(kind),
    onRetry: () => retry(kind),
    onAccept: () => accept(kind),
  })
  // 값을 채우지 못한 사진은 남겨 두지 않는다(참고 사진으로도 쓰지 않는다)
  const dropUnused = (kind) => {
    if (photos[kind] && !canUsePhoto(scans[kind])) remove(kind)
  }

  const [started, setStarted] = useState(false) // 만들기 요청을 보냈는지
  const [stored, setStored] = useState(false) // 값을 계정에 저장했는지(그 뒤로는 이어 하기 값을 남기지 않는다)

  // 홈에서 이어 왔으면 한 번 남긴다
  const resumeLogged = useRef(false)
  useEffect(() => {
    if (!resumedFromHome || resumeLogged.current) return
    resumeLogged.current = true
    logEvent('avatar_draft_resumed', { step: saved.step, from: 'home' })
  }, [resumedFromHome, saved])

  // 이어 하기 값 저장(F-16): 화면을 넘기거나 값을 바꿀 때마다. 사진은 넣지 않는다. 첫 화면은 채운 값이 있을 때만.
  const hasInput = Object.keys(draft.touched).length > 0 || Object.keys(draft.ai).length > 0
  const { values, touched, ai, check } = draft
  useEffect(() => {
    if (editing || stored || (step === 'facePhoto' && !hasInput)) return
    avatarDraft.save({ values, touched, ai, check, step: SCREEN_ID[step] })
  }, [editing, stored, step, hasInput, values, touched, ai, check])

  const [resumed, setResumed] = useState(resumedFromHome)
  const resumeHere = () => {
    dispatch({ type: 'load', draft: draftFromSaved(saved) })
    setStep(stepOf(saved))
    setResumed(true)
    setResumeSheet(false)
    logEvent('avatar_draft_resumed', { step: saved.step, from: 'avatar' })
  }
  const discardSaved = () => {
    avatarDraft.clear()
    setResumeSheet(false)
    logEvent('avatar_draft_discarded', { step: saved.step, from: 'avatar' })
  }
  // [나중에 하기]: 지금까지 고른 값을 이 기기에 남기고 홈으로(PRD v5 7-0)
  const later = () => {
    if (!stored) {
      avatarDraft.save({ values, touched, ai, check, step: SCREEN_ID[step] })
      logEvent('avatar_draft_saved', { step: SCREEN_ID[step], by: 'later' })
    }
    navigate('/home')
  }

  // [그만두기]: 이 기기에 남긴 만들던 값을 지운다. 처음부터 다시는 페이지를 새로 연다(입력 · 사진 모두 비움).
  const [leaveOpen, setLeaveOpen] = useState(false)
  const quitHome = () => {
    logEvent('avatar_draft_discarded', { step: SCREEN_ID[step], by: 'quit' })
    avatarDraft.clear()
    navigate('/home')
  }
  // 홈 아이콘(2026-12-18): 저장 뒤(결과 화면)는 바로 홈, 그 밖에는 시트로 저장할지 고른다.
  // 다듬기(editing)는 저장된 아바타를 바꾸는 중이라 저장은 계정에 반영, 저장 없이는 바꾼 내용만 버린다.
  const leaveHome = () => {
    if (onResult) navigate('/home')
    else if (editing && JSON.stringify(draft) === JSON.stringify(original)) navigate('/home')
    else setLeaveOpen(true)
  }

  const next = () => {
    if (step === 'body') dropUnused('body')
    // 얼굴 사진을 다시 골랐으면 값은 얼굴 값 화면에서 꼭 확인하고 간다
    if (fixing && step !== 'facePhoto') {
      setFixing(false)
      setStep('confirm')
    } else setStep(ORDER[ORDER.indexOf(step) + 1])
  }
  const skipFace = () => {
    dropUnused('face')
    setStep('faceCheck')
  }
  const back = () => {
    if (step === 'facePhoto') dropUnused('face')
    if (step === 'body') dropUnused('body')
    if (fixing && step !== 'facePhoto') {
      setFixing(false)
      setStep('confirm')
    } else if (editing && step === 'facePhoto') setStep('faceCheck')
    else if (editing && step === 'faceCheck') navigate('/avatar')
    else setStep(ORDER[ORDER.indexOf(step) - 1])
  }
  const edit = (to) => {
    setFixing(true)
    setStep(to)
  }

  const usable = { face: canUsePhoto(scans.face) ? photos.face : null, body: canUsePhoto(scans.body) ? photos.body : null }

  // 값을 계정에 저장한다. 저장하면 이 기기의 만들던 값은 지운다(F-16).
  const store = async () => {
    const avatar = await avatarApi.save(toPayload(draft))
    queryClient.setQueryData(queryKeys.myAvatar, avatar)
    queryClient.setQueryData(queryKeys.me, (u) => (u ? { ...u, hasAvatar: true } : u))
    avatarDraft.clear()
    // 퍼널 1-10 도달(PRD v5 11-2). 다듬기와 실패 뒤 다시 만들기는 세지 않는다.
    if (!editing && !stored) logEvent('avatar_completed', { face_photo: 'skinTone' in draft.ai, body_photo: 'buildLevel' in draft.ai })
    setStored(true)
  }
  // [아바타 만들기]: 값 저장 → 설명문 값 + 동의한 사진만 보내기. 여기서 처음으로 외부로 나간다.
  const create = useMutation({
    mutationFn: async (agreed) => {
      await store()
      return startPersonModel({
        values: { ...draft.values, heightCm: effectiveHeight(draft.values) },
        face: agreed.face ? usable.face?.file : null,
        body: agreed.body ? usable.body?.file : null,
      })
    },
    onSuccess: (job) => {
      queryClient.setQueryData(queryKeys.fitting, (s) => ({ model: null, ...s, personJob: job }))
      queryClient.invalidateQueries({ queryKey: queryKeys.fitting })
      setStarted(true)
    },
    onError: () => {
      setStarted(false)
      queryClient.invalidateQueries({ queryKey: queryKeys.fitting })
    },
  })
  const saveOnly = useMutation({
    mutationFn: store,
    onSuccess: () => {
      toast('값을 저장했어요')
      navigate('/avatar', { replace: true })
    },
  })
  // 다듬기에서 홈 시트의 [저장하고 나가기](2026-12-18 결정: 홈으로)
  const saveLeave = useMutation({
    mutationFn: store,
    onSuccess: () => {
      toast('값을 저장했어요')
      navigate('/home', { replace: true })
    },
  })
  const startCoordi = useMutation({
    mutationFn: () => avatarApi.startCoordi(),
    onSuccess: (session) => {
      logEvent('style_session_started', { from: 'avatar' })
      navigate(`/sessions/${session.sessionId}/input`, { replace: true })
    },
    onError: () => navigate('/home', { replace: true }),
  })

  const sending = create.isPending || saveOnly.isPending || saveLeave.isPending
  const onResult = step === 'confirm' && started && !making.failed
  const canGoBack = !sending && !onResult && (editing || step !== 'facePhoto')
  const nextLabel = fixing && step !== 'facePhoto' ? '수정 완료' : '다음'
  const requestError = create.error ?? saveOnly.error

  return (
    <Screen gap={14} tone="neutral">
      <TopBar
        onBack={canGoBack ? back : undefined}
        backLabel="이전 단계"
        onHome={sending ? undefined : leaveHome}
        home
      />
      {leaveOpen && (
        <LeaveSheet
          title="지금까지 고른 값을 어떻게 할까요?"
          text={
            editing
              ? '저장하면 바꾼 내용이 내 아바타에 반영돼요. 저장 없이 나가면 바꾼 내용은 버려져요.'
              : '저장하면 다음에 이어서 만들 수 있어요. 저장 없이 나가면 이 기기에서 지워져요.'
          }
          onSave={() => {
            setLeaveOpen(false)
            if (editing) saveLeave.mutate()
            else later()
          }}
          onDiscard={editing ? () => navigate('/home') : quitHome}
          onClose={() => setLeaveOpen(false)}
        />
      )}
      {step === 'facePhoto' && <FacePhotoStep picker={pickerOf('face')} onNext={next} onSkip={skipFace} nextLabel={nextLabel} />}
      {step === 'faceCheck' && (
        <FaceCheckStep
          draft={draft}
          dispatch={dispatch}
          photo={usable.face}
          fromPhoto={'skinTone' in draft.ai}
          onNext={next}
          nextLabel={nextLabel}
          onPhoto={editing && !usable.face ? () => setStep('facePhoto') : undefined}
        />
      )}
      {step === 'body' && <BodyStep draft={draft} dispatch={dispatch} picker={pickerOf('body')} shapeText={shape} onNext={next} nextLabel={nextLabel} />}
      {step === 'confirm' && (
        <ConfirmStep
          draft={draft}
          photos={usable}
          consent={consent}
          lostPhotos={resumed && !usable.face && !usable.body && Object.keys(draft.ai).length > 0}
          started={started}
          making={making}
          model={making.model}
          sending={sending}
          error={requestError ? requestError.message || '보내지 못했어요. 다시 시도해 주세요' : null}
          errorCode={requestError?.code ?? null}
          onEdit={edit}
          onCreate={(agreed) => create.mutate(agreed)}
          onSaveOnly={editing && making.model ? () => saveOnly.mutate() : undefined}
          onRetryEdit={() => {
            setStarted(false)
            setStep('faceCheck')
          }}
          closet={{
            ready: closet.ready,
            pending: closet.isPending || startCoordi.isPending,
            onGo: () => (closet.ready ? startCoordi.mutate() : navigate('/closet/new')),
          }}
        />
      )}

      {resumeSheet && step === 'facePhoto' && (
        <Sheet
          title="만들던 아바타가 있어요"
          onClose={() => setResumeSheet(false)}
          footer={
            <div className={partStyles.buttons}>
              <Button size="medium" onClick={resumeHere}>
                이어서 만들기
              </Button>
              <Button variant="neutral" size="medium" onClick={discardSaved}>
                처음부터 만들기
              </Button>
            </div>
          }
        >
          <p className={partStyles.sheetText}>이 기기에 고르던 값이 남아 있어요. 이어서 만들면 마지막으로 보던 화면부터 시작해요.</p>
          <p className={partStyles.noteLeft}>사진은 남기지 않아요. 참고 사진을 쓰려면 사진만 다시 골라 주세요.</p>
        </Sheet>
      )}
    </Screen>
  )
}
