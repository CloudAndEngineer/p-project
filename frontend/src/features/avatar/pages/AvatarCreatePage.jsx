import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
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
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { avatarApi } from '../api/avatarApi.js'
import { AdjustStep, BodyStep } from '../components/BodySteps.jsx'
import { DoneStep } from '../components/DoneStep.jsx'
import { EditorStep, FaceCheckStep } from '../components/FaceSteps.jsx'
import { PhotoStep, ScanStep, StartStep } from '../components/PhotoSteps.jsx'
import { draftFromAvatar, draftFromSaved, draftReducer, initialDraft, toPayload } from '../model/draft.js'
import partStyles from '../components/avatar.module.css'
import styles from './AvatarCreatePage.module.css'

// 아바타 만들기(PRD v5 7-1, docs/design/avatar.md 1-3).
//   start(1-1) → facePhoto(1-2) → faceScan(1-3) → faceCheck(1-4) ⇄ editor(1-5)
//   → bodyPhoto(1-6) → bodyScan(1-7) → body(1-8) → adjust(1-9) → done(1-10)
//   사진 없이: start → faceCheck → body → adjust → done
// 단계 화면이라 하단 탭이 없다(PRD v5 7-0). 사진은 이 기기 안에서만 분석한다.
// initialAvatar가 있으면 다듬기(/avatar/edit): 저장된 값으로 편집기(1-5)에서 시작하고 [완료]는 1-4로 간다.
const TIMEOUT_MS = 20000
const SCAN_STEPS = ['faceScan', 'bodyScan']
const SCREEN_ID = { start: '1-1', facePhoto: '1-2', faceScan: '1-3', faceCheck: '1-4', editor: '1-5', bodyPhoto: '1-6', bodyScan: '1-7', body: '1-8', adjust: '1-9', done: '1-10' }
const STEP_OF = Object.fromEntries(Object.entries(SCREEN_ID).map(([k, v]) => [v, k]))
// [나중에 하기]가 있는 단계(avatar.md 1-3: 1-2 · 1-4 · 1-5 · 1-6 · 1-8 · 1-9)
const LATER_STEPS = ['facePhoto', 'faceCheck', 'editor', 'bodyPhoto', 'body', 'adjust']
// 이어 하기(F-16): 분석 중 화면은 사진을 남기지 않으므로 사진 화면에서 다시 시작한다
const RESUME_STEP = { faceScan: 'facePhoto', bodyScan: 'bodyPhoto' }
const RESUME_HISTORY = {
  facePhoto: ['start', 'facePhoto'],
  faceCheck: ['start', 'faceCheck'],
  editor: ['start', 'faceCheck', 'editor'],
  bodyPhoto: ['start', 'faceCheck', 'bodyPhoto'],
  body: ['start', 'faceCheck', 'body'],
  adjust: ['start', 'faceCheck', 'body', 'adjust'],
}
const historyOf = (saved) => RESUME_HISTORY[STEP_OF[saved?.step]] ?? ['start']
const FLAGS = { noPhoto: false, faceFromPhoto: false, bodyFromPhoto: false }

export default function AvatarCreatePage({ initialAvatar }) {
  const editing = Boolean(initialAvatar)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const closet = useOwnedCloset()

  // 이 기기에 남은 만들던 값(F-16). ?resume=1(홈 [아바타 이어 만들기])이면 시트 없이 바로 이어 간다.
  const [saved] = useState(() => (editing ? null : avatarDraft.get()))
  const [resumedFromHome] = useState(() => Boolean(saved) && searchParams.get('resume') === '1')
  const [resumeSheet, setResumeSheet] = useState(() => Boolean(saved) && !resumedFromHome)

  const [history, setHistory] = useState(() => (editing ? ['faceCheck', 'editor'] : resumedFromHome ? historyOf(saved) : ['start']))
  const step = history[history.length - 1]
  useScreenView(SCREEN_ID[step])

  // 1-4 · 1-10 등장 연출은 처음 한 번만(avatar.md 1-10). 떠난 단계를 기억한다.
  const [seen, setSeen] = useState(() => new Set())
  const markSeen = (s) => setSeen((all) => (all.has(s) ? all : new Set(all).add(s)))
  const go = (next) => {
    markSeen(step)
    setHistory((h) => [...h, next])
  }
  // 분석 중 화면은 돌아갈 곳이 아니다. 뒤로 가면 사진 화면까지 건너뛴다.
  const back = () => {
    markSeen(step)
    setHistory((h) => {
      if (h.length < 2) return h
      let next = h.slice(0, -1)
      while (next.length > 1 && SCAN_STEPS.includes(next[next.length - 1])) next = next.slice(0, -1)
      return next
    })
  }
  const [editorTab, setEditorTab] = useState('face')

  const [draft, dispatch] = useReducer(draftReducer, null, () => (editing ? draftFromAvatar(initialAvatar) : resumedFromHome ? draftFromSaved(saved) : initialDraft))
  const [flags, setFlags] = useState(() => (editing ? { ...FLAGS, noPhoto: true } : resumedFromHome ? { ...FLAGS, ...saved.flags } : FLAGS))
  const setFlag = (k, v) => setFlags((f) => (f[k] === v ? f : { ...f, [k]: v }))
  const { noPhoto, faceFromPhoto, bodyFromPhoto } = flags
  const [photos, setPhotos] = useState({})
  // 사진 이용 동의는 계정에 저장한다(/me.photoConsent, PUT /me/photo-consent). 저장에 실패해도 이번에는 진행한다.
  const [consentLocal, setConsentLocal] = useState(false)
  const consent = Boolean(me?.photoConsent) || consentLocal
  const [scans, setScans] = useState({ face: { status: 'idle' }, body: { status: 'idle' } })
  const [bodyShape, setBodyShape] = useState(null) // 몸 사진을 분석했으면 어깨·골반 한 줄(분석 중간값이라 이어 하기에 남기지 않는다)

  // 홈에서 이어 왔으면 한 번 남긴다
  const resumeLogged = useRef(false)
  useEffect(() => {
    if (!resumedFromHome || resumeLogged.current) return
    resumeLogged.current = true
    logEvent('avatar_draft_resumed', { step: saved.step, from: 'home' })
  }, [resumedFromHome, saved])

  // 이어 하기 값 저장: 1-2~1-9에서 화면을 넘기거나 값을 바꿀 때마다(F-16). 사진 · 분석 중간값은 넣지 않는다.
  const snapshot = (s) => ({ values: draft.values, touched: draft.touched, ai: draft.ai, check: draft.check, step: SCREEN_ID[RESUME_STEP[s] ?? s], flags })
  useEffect(() => {
    if (editing || step === 'start' || step === 'done') return
    avatarDraft.save({ values: draft.values, touched: draft.touched, ai: draft.ai, check: draft.check, step: SCREEN_ID[RESUME_STEP[step] ?? step], flags })
  }, [editing, step, draft, flags])

  const resumeHere = () => {
    dispatch({ type: 'load', draft: draftFromSaved(saved) })
    setFlags({ ...FLAGS, ...saved.flags })
    setHistory(historyOf(saved))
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
    const snap = snapshot(step)
    avatarDraft.save(snap)
    logEvent('avatar_draft_saved', { step: snap.step, by: 'later' })
    navigate('/home')
  }
  const onLater = !editing && LATER_STEPS.includes(step) ? later : undefined

  // 사진 미리보기 주소는 화면을 떠나면 지운다. 분석용 사진은 서버로 보내지 않는다(실사 내 모델은 1-10에서 동의한 사진만, PRD v5 5-1).
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => Object.values(photosRef.current).forEach((p) => URL.revokeObjectURL(p.url)), [])
  const pickPhoto = (kind, file) => {
    logEvent(`${kind}_photo_selected`)
    setPhotos((p) => {
      if (p[kind]) URL.revokeObjectURL(p[kind].url)
      return { ...p, [kind]: { file, url: URL.createObjectURL(file) } }
    })
  }
  const removePhoto = (kind) =>
    setPhotos((p) => {
      if (p[kind]) URL.revokeObjectURL(p[kind].url)
      const rest = { ...p }
      delete rest[kind]
      return rest
    })
  const giveConsent = () => {
    setConsentLocal(true)
    avatarApi
      .setPhotoConsent(true)
      .then((user) => user && queryClient.setQueryData(queryKeys.me, user))
      .catch(() => {})
  }

  // ── 사진 분석. 실행마다 번호를 매겨, 멈춘(20초) 뒤에 늦게 온 결과는 버린다. 자동 재시도는 하지 않는다.
  const runRef = useRef({ face: 0, body: 0, attempts: { face: 0, body: 0 } })
  const timers = useRef({})
  const stopTimer = (kind) => clearInterval(timers.current[kind])
  useEffect(() => {
    const t = timers.current
    return () => Object.values(t).forEach(clearInterval)
  }, [])
  const setScan = (kind, s) => setScans((all) => ({ ...all, [kind]: { ...all[kind], ...s } }))
  // 분석 시간(avatar.md 1-2 analysis_latency_ms): [다음]부터 모델 준비 + 분석 끝까지
  const logAnalysis = (kind, started, result) => logEvent(`${kind}_photo_analyzed`, { latency_ms: Date.now() - started, result })

  const applyResult = useCallback((kind, result, withIssues) => {
    if (kind === 'face') {
      const check = withIssues ? ['faceShape', 'skinTone'] : []
      const values = { ...result.values }
      // avatar.md 1-4: 헤어 신뢰도가 낮으면 길이 · 머리색만 미리 고르고(확인 필요) 컷은 기본, 앞머리는 고르지 않는다
      if (result.hairLow) {
        check.push('hairLength', 'hairColor')
        delete values.bangs
      }
      if (result.glassesLow) check.push('glasses')
      dispatch({ type: 'ai', values, check })
      setFlags((f) => ({ ...f, faceFromPhoto: true }))
      if (result.hairLow) setEditorTab('hair')
    } else {
      dispatch({ type: 'ai', values: result.values, check: withIssues ? ['buildLevel', 'boneType'] : [] })
      setBodyShape(result.shape)
      setFlags((f) => ({ ...f, bodyFromPhoto: true }))
    }
  }, [])

  const runScan = (kind) => {
    const file = photos[kind]?.file
    if (!file) return
    if (runRef.current.attempts[kind] >= 5) return
    const attempt = ++runRef.current.attempts[kind]
    const id = ++runRef.current[kind]
    const started = Date.now()
    stopTimer(kind)
    setScan(kind, { status: 'busy', elapsed: 0, issues: [], result: null, attempt })
    timers.current[kind] = setInterval(() => {
      if (runRef.current[kind] !== id) return stopTimer(kind)
      const elapsed = Date.now() - started
      if (elapsed >= TIMEOUT_MS) {
        runRef.current[kind]++
        stopTimer(kind)
        setScan(kind, { status: 'timeout', elapsed })
        logAnalysis(kind, started, 'timeout')
        if (attempt >= 5) {
          if (kind === 'body') { setBodyShape(null); go('body') }
          else go('faceCheck')
        }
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
          logAnalysis(kind, started, 'issue')
          if (attempt >= 5) {
            setScan(kind, { status: 'fail', attempt })
            if (kind === 'body') { setBodyShape(null); go('body') }
            else go('faceCheck')
            return
          }
          setScan(kind, { status: 'issue', issues: result.issues, result })
          return
        }
        logAnalysis(kind, started, 'ok')
        setScan(kind, { status: 'ok', result })
        applyResult(kind, result, false)
        go(kind === 'face' ? 'faceCheck' : 'body')
      } catch (e) {
        if (runRef.current[kind] !== id) return
        stopTimer(kind)
        console.warn('avatar analysis failed', kind, e)
        const status = e?.message === 'MODEL_DOWNLOAD' ? 'model' : 'fail'
        logAnalysis(kind, started, status)
        setScan(kind, { status })
        if (attempt >= 5) {
          if (kind === 'body') { setBodyShape(null); go('body') }
          else go('faceCheck')
        }
      }
    })()
  }
  const abandonScan = (kind) => {
    runRef.current[kind]++
    stopTimer(kind)
    setScan(kind, { status: 'idle' })
  }

  // ── 저장. 계정에 저장하면 이 기기의 만들던 값은 지운다(F-16).
  const save = useMutation({
    mutationFn: (payload) => avatarApi.save(payload),
    onSuccess: (avatar) => {
      queryClient.setQueryData(queryKeys.myAvatar, avatar)
      queryClient.setQueryData(queryKeys.me, (u) => (u ? { ...u, hasAvatar: true } : u))
      avatarDraft.clear()
      // 퍼널 1-10 도달(PRD v5 11-2). 다듬기(이미 만든 아바타)는 세지 않는다.
      if (!editing) logEvent('avatar_completed', { face_photo: faceFromPhoto, body_photo: bodyFromPhoto })
      markSeen(step)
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
    onSuccess: (session) => {
      logEvent('style_session_started', { from: 'avatar' })
      navigate(`/sessions/${session.sessionId}/input`, { replace: true })
    },
    onError: () => navigate('/home', { replace: true }),
  })

  // 1-10 [수정하기]: 늘 편집기(1-5) 얼굴 탭으로(PRD v5 7-1)
  const fix = () => {
    markSeen('done')
    setEditorTab('face')
    setHistory(['faceCheck', 'editor'])
    setFlag('noPhoto', true)
  }

  const noBack = ['faceScan', 'bodyScan', 'done'].includes(step) || save.isPending
  const canGoBack = !noBack && (history.length > 1 || editing)
  const onBack = history.length > 1 ? back : () => navigate('/avatar')
  const nickname = <span className={styles.user}>{me?.nickname || '핏미 회원'}님</span>

  return (
    <Screen gap={14} tone="neutral">
      {step !== 'editor' && <TopBar onBack={canGoBack ? onBack : undefined} backLabel="이전 단계" onLater={onLater} right={nickname} home />}
      {step === 'start' && (
        <StartStep
          onPhoto={() => {
            setFlag('noPhoto', false)
            go('facePhoto')
          }}
          onNoPhoto={() => {
            setFlag('noPhoto', true)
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
            setFlag('noPhoto', false)
            runScan('face')
            go('faceScan')
          }}
          onSkip={() => {
            setFlag('noPhoto', false)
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
          attempt={scans.face.attempt ?? runRef.current.attempts.face}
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
          fade={!seen.has('faceCheck')}
          onNext={() => go(noPhoto ? 'body' : 'bodyPhoto')}
          onEdit={() => go('editor')}
          onPhoto={() => {
            setFlag('noPhoto', false)
            go('facePhoto')
          }}
        />
      )}
      {step === 'editor' && <EditorStep draft={draft} dispatch={dispatch} initialTab={editorTab} onDone={back} onLater={onLater} />}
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
          attempt={scans.body.attempt ?? runRef.current.attempts.body}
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
          fromPhoto={bodyFromPhoto}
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
          fade={!seen.has('done')}
          closetReady={closet.ready}
          closetPending={closet.isPending}
          onFix={fix}
          onCoordi={() => startCoordi.mutate()}
          onAddClothes={() => navigate('/closet/new')}
          onMyAvatar={() => navigate('/avatar', { replace: true })}
          starting={startCoordi.isPending}
          facePhoto={faceFromPhoto ? photos.face?.file ?? null : null}
          bodyPhoto={bodyFromPhoto ? photos.body?.file ?? null : null}
          autoModel={!editing}
        />
      )}

      {resumeSheet && step === 'start' && (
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
          <p className={partStyles.noteLeft}>사진은 남기지 않아요. 사진으로 만들던 중이었다면 사진만 다시 골라 주세요.</p>
        </Sheet>
      )}
    </Screen>
  )
}
