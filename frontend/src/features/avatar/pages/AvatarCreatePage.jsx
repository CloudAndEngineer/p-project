import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { LEAVE_AVATAR, useLeaveGuard } from '../../../shared/ui/leaveGuard.js'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { avatarApi } from '../api/avatarApi.js'
import { AdjustStep, BodyStep } from '../components/BodySteps.jsx'
import { DoneStep } from '../components/DoneStep.jsx'
import { EditorStep, FaceCheckStep } from '../components/FaceSteps.jsx'
import { PhotoStep, ScanStep, StartStep } from '../components/PhotoSteps.jsx'
import { draftFromAvatar, draftReducer, toPayload } from '../model/draft.js'
import styles from './AvatarCreatePage.module.css'

// 아바타 만들기. 화면 흐름은 디자인 시안 "FitMe 아바타 생성 v5"를 따른다.
//   start(1-1) → facePhoto(1-2) → faceScan(1-3) → faceCheck(1-4) ⇄ editor(1-5)
//   → bodyPhoto(1-6) → bodyScan(1-7) → body(1-8) → adjust(1-9) → done(1-10)
//   사진 없이: start → faceCheck → body → adjust → done
// 그림은 3D가 아니라 2D 아바타이고, 사진은 이 기기 안에서만 분석한다(PRD v4 FR-32~FR-34·FR-45, NFR-01).
// Design Ref: §2.4-1 아바타 생성 시퀀스, §4.2 PUT /api/me/avatar
// initialAvatar가 있으면 바꾸기: 저장된 값으로 얼굴 확인(1-4)에서 시작한다.
const TIMEOUT_MS = 20000
const SCAN_STEPS = ['faceScan', 'bodyScan']
const consentKey = (email) => `fitme-photo-consent:${email ?? ''}`

export default function AvatarCreatePage({ initialAvatar }) {
  const editing = Boolean(initialAvatar)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const [history, setHistory] = useState([editing ? 'faceCheck' : 'start'])
  const step = history[history.length - 1]
  const go = (next) => setHistory((h) => [...h, next])
  // 분석 중 화면은 돌아갈 곳이 아니다(끝난 분석 화면에는 버튼이 없다). 뒤로 가면 사진 화면까지 건너뛴다.
  const back = () =>
    setHistory((h) => {
      if (h.length < 2) return h
      let next = h.slice(0, -1)
      while (next.length > 1 && SCAN_STEPS.includes(next[next.length - 1])) next = next.slice(0, -1)
      return next
    })
  const [editorTab, setEditorTab] = useState('face')

  const [draft, dispatch] = useReducer(draftReducer, initialAvatar, draftFromAvatar)
  const [startDraft] = useState(draft)
  // 수정 중 하단 탭으로 떠나면 묻는다(바꾼 값이 있을 때만)
  useLeaveGuard(editing && step !== 'done' && draft !== startDraft ? LEAVE_AVATAR : null)
  const [noPhoto, setNoPhoto] = useState(editing)
  const [photos, setPhotos] = useState({})
  const [consent, setConsent] = useState(() => localStorage.getItem(consentKey(me?.email)) === 'yes')
  const [scans, setScans] = useState({ face: { status: 'idle' }, body: { status: 'idle' } })
  const [faceFromPhoto, setFaceFromPhoto] = useState(false)
  const [hairLow, setHairLow] = useState(false)
  const [bodyShape, setBodyShape] = useState(null) // 몸 사진을 분석했으면 어깨·골반 한 줄

  // 사진 미리보기 주소는 화면을 떠나면 지운다. 사진은 서버로 보내지 않는다.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => Object.values(photosRef.current).forEach((p) => URL.revokeObjectURL(p.url)), [])
  const pickPhoto = (kind, file) =>
    setPhotos((p) => {
      if (p[kind]) URL.revokeObjectURL(p[kind].url)
      return { ...p, [kind]: { file, url: URL.createObjectURL(file) } }
    })
  const removePhoto = (kind) =>
    setPhotos((p) => {
      if (p[kind]) URL.revokeObjectURL(p[kind].url)
      const rest = { ...p }
      delete rest[kind]
      return rest
    })
  const giveConsent = () => {
    localStorage.setItem(consentKey(me?.email), 'yes')
    setConsent(true)
  }

  // ── 사진 분석. 실행마다 번호를 매겨, 멈춘(20초) 뒤에 늦게 온 결과는 버린다. 자동 재시도는 하지 않는다.
  const runRef = useRef({ face: 0, body: 0 })
  const timers = useRef({})
  const stopTimer = (kind) => clearInterval(timers.current[kind])
  useEffect(() => {
    const t = timers.current
    return () => Object.values(t).forEach(clearInterval)
  }, [])
  const setScan = (kind, s) => setScans((all) => ({ ...all, [kind]: { ...all[kind], ...s } }))

  const applyResult = useCallback((kind, result, withIssues) => {
    if (kind === 'face') {
      const check = withIssues ? ['faceShape', 'skinTone'] : []
      if (result.hairLow) check.push('hairLength', 'hairColor', 'bangs')
      dispatch({ type: 'ai', values: result.values, check })
      setFaceFromPhoto(true)
      setHairLow(Boolean(result.hairLow))
      if (result.hairLow) setEditorTab('hair')
    } else {
      dispatch({ type: 'ai', values: result.values, check: withIssues ? ['boneType'] : [] })
      setBodyShape(result.shape)
    }
  }, [])

  const runScan = (kind) => {
    const file = photos[kind]?.file
    if (!file) return
    const id = ++runRef.current[kind]
    const started = Date.now()
    stopTimer(kind)
    setScan(kind, { status: 'busy', elapsed: 0, issues: [], result: null })
    timers.current[kind] = setInterval(() => {
      if (runRef.current[kind] !== id) return stopTimer(kind)
      const elapsed = Date.now() - started
      if (elapsed >= TIMEOUT_MS) {
        runRef.current[kind]++
        stopTimer(kind)
        setScan(kind, { status: 'timeout', elapsed })
      } else setScans((all) => (['busy', 'retry'].includes(all[kind].status) ? { ...all, [kind]: { ...all[kind], elapsed } } : all))
    }, 300)
    ;(async () => {
      try {
        const mod = await import('../analysis/analyzePhotos.js')
        const analyze = kind === 'face' ? mod.analyzeFace : mod.analyzeBody
        const result = await analyze(file, { onRetry: () => runRef.current[kind] === id && setScan(kind, { status: 'retry' }) })
        if (runRef.current[kind] !== id) return
        stopTimer(kind)
        if (result.issues?.length) {
          setScan(kind, { status: 'issue', issues: result.issues, result })
          return
        }
        setScan(kind, { status: 'ok', result })
        applyResult(kind, result, false)
        go(kind === 'face' ? 'faceCheck' : 'body')
      } catch (e) {
        if (runRef.current[kind] !== id) return
        stopTimer(kind)
        console.warn('avatar analysis failed', kind, e)
        setScan(kind, { status: e?.message === 'MODEL_DOWNLOAD' ? 'model' : 'fail' })
      }
    })()
  }
  const abandonScan = (kind) => {
    runRef.current[kind]++
    stopTimer(kind)
    setScan(kind, { status: 'idle' })
  }

  // ── 저장
  const save = useMutation({
    mutationFn: (payload) => avatarApi.save(payload),
    onSuccess: (avatar) => {
      queryClient.setQueryData(queryKeys.myAvatar, avatar)
      queryClient.setQueryData(queryKeys.me, (u) => (u ? { ...u, hasAvatar: true } : u))
      setHistory(['done'])
    },
  })
  const finish = () => save.mutate(toPayload(draft))
  const finishWithoutAdjust = () => {
    dispatch({ type: 'clearAdjustments' })
    save.mutate(toPayload({ ...draft, values: { ...draft.values, adjustments: {} } }))
  }
  const startCoordi = useMutation({
    mutationFn: () => avatarApi.startCoordi(),
    onSuccess: (session) => navigate(`/sessions/${session.sessionId}/input`, { replace: true }),
    onError: () => navigate('/home', { replace: true }),
  })

  // [수정하기]: 기본값으로 둔 첫 항목의 화면부터 다시 거친다.
  const fix = (where) => {
    if (where.step === 'editor') {
      setEditorTab(where.tab)
      setHistory(['faceCheck', 'editor'])
    } else setHistory(['faceCheck', 'body'])
    setNoPhoto(true)
  }

  const noBack = ['faceScan', 'bodyScan', 'done'].includes(step) || save.isPending
  const canGoBack = !noBack && (history.length > 1 || editing)
  const onBack = history.length > 1 ? back : () => navigate('/avatar')

  return (
    <Screen gap={14} tabs={editing}>
      {step !== 'editor' && (
        <TopBar onBack={canGoBack ? onBack : undefined} backLabel="이전 단계" right={<span className={styles.user}>{me?.nickname || '핏미 회원'}님</span>} />
      )}
      {step === 'start' && (
        <StartStep
          onPhoto={() => {
            setNoPhoto(false)
            go('facePhoto')
          }}
          onNoPhoto={() => {
            setNoPhoto(true)
            go('faceCheck')
          }}
        />
      )}
      {step === 'facePhoto' && (
        <PhotoStep
          key="face"
          kind="face"
          photo={photos.face}
          onPick={(f) => pickPhoto('face', f)}
          onRemove={() => removePhoto('face')}
          consent={consent}
          onConsent={giveConsent}
          onNext={() => {
            setNoPhoto(false)
            runScan('face')
            go('faceScan')
          }}
          onSkip={() => {
            setNoPhoto(false)
            go('faceCheck')
          }}
        />
      )}
      {step === 'faceScan' && (
        <ScanStep
          kind="face"
          scan={scans.face}
          onReupload={() => {
            abandonScan('face')
            back()
          }}
          onProceed={() => {
            applyResult('face', scans.face.result, true)
            go('faceCheck')
          }}
          onRetry={() => runScan('face')}
          onSkip={() => {
            abandonScan('face')
            go('faceCheck')
          }}
        />
      )}
      {step === 'faceCheck' && (
        <FaceCheckStep
          draft={draft}
          dispatch={dispatch}
          fromPhoto={faceFromPhoto}
          editing={editing && !faceFromPhoto}
          hairLow={hairLow}
          onNext={() => go(noPhoto ? 'body' : 'bodyPhoto')}
          onEdit={() => go('editor')}
          onPhoto={() => {
            setNoPhoto(false)
            go('facePhoto')
          }}
        />
      )}
      {step === 'editor' && <EditorStep draft={draft} dispatch={dispatch} initialTab={editorTab} onDone={back} />}
      {step === 'bodyPhoto' && (
        <PhotoStep
          key="body"
          kind="body"
          photo={photos.body}
          onPick={(f) => pickPhoto('body', f)}
          onRemove={() => removePhoto('body')}
          consent={consent}
          onConsent={giveConsent}
          onNext={() => {
            runScan('body')
            go('bodyScan')
          }}
          onSkip={() => go('body')}
        />
      )}
      {step === 'bodyScan' && (
        <ScanStep
          kind="body"
          scan={scans.body}
          onReupload={() => {
            abandonScan('body')
            back()
          }}
          onProceed={() => {
            applyResult('body', scans.body.result, true)
            go('body')
          }}
          onRetry={() => runScan('body')}
          onSkip={() => {
            abandonScan('body')
            go('body')
          }}
        />
      )}
      {step === 'body' && (
        <BodyStep
          draft={draft}
          dispatch={dispatch}
          fromPhoto={Boolean(bodyShape)}
          bodyPhoto={bodyShape ? photos.body : null}
          shapeText={bodyShape}
          onConfirm={() => go('adjust')}
          onSkip={() => {
            dispatch({ type: 'resetBody' })
            go('adjust')
          }}
        />
      )}
      {step === 'adjust' && <AdjustStep draft={draft} dispatch={dispatch} saving={save.isPending} saveError={save.isError} onSkip={finishWithoutAdjust} onFinish={finish} />}
      {step === 'done' && (
        <DoneStep
          draft={draft}
          editing={editing}
          onFix={fix}
          onHome={() => navigate(editing ? '/avatar' : '/home', { replace: true })}
          onNext={() => startCoordi.mutate()}
          starting={startCoordi.isPending}
        />
      )}
    </Screen>
  )
}
