import { useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { avatarApi } from '../api/avatarApi.js'
import { FaceDoneStep, FaceEditStep, BodyDoneStep, BodyEditStep } from '../components/EditSteps.jsx'
import { AdjustStep, DoneStep, ManualStep } from '../components/FinishSteps.jsx'
import { BodyScanStep, FaceScanStep, PhotoStep } from '../components/PhotoSteps.jsx'
import { DEFAULT_VALUES, draftFromAvatar, draftReducer, toPayload } from '../model/draft.js'
import styles from './AvatarCreatePage.module.css'

// 아바타 만들기. 화면 흐름은 디자인 시안 "아바타 생성 흐름 v2"를 따른다.
//   사진 있음: photo → faceScan → faceEdit → faceDone → bodyScan → bodyEdit → bodyDone → adjust → done
//   사진 없음: photo → manual → adjust → done
// 그림은 3D(LHM)가 아니라 2D 아바타이고, 사진은 이 기기 안에서만 분석한다(PRD v4 FR-32~FR-34·FR-45, NFR-01).
// Design Ref: §2.4-1 아바타 생성 시퀀스, §4.2 PUT /api/me/avatar
// initialAvatar가 있으면 바꾸기: 저장된 값으로 "직접 고르기" 화면에서 시작하고, 사진으로 다시 분석할 수도 있다.
export default function AvatarCreatePage({ initialAvatar }) {
  const editing = Boolean(initialAvatar)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const [history, setHistory] = useState([editing ? 'manual' : 'photo'])
  const step = history[history.length - 1]
  const go = (next) => setHistory((h) => [...h, next])
  const back = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h))

  const [draft, dispatch] = useReducer(draftReducer, initialAvatar, draftFromAvatar)
  const [photos, setPhotos] = useState({})
  const [consent, setConsent] = useState(false)
  const [scans, setScans] = useState({ face: { status: 'idle' }, body: { status: 'idle' } })

  // 사진 미리보기 주소는 화면을 떠나면 지운다. 사진은 서버로 보내지 않는다.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => Object.values(photosRef.current).forEach((p) => URL.revokeObjectURL(p.url)), [])
  const dropPhotos = () => {
    Object.values(photos).forEach((p) => URL.revokeObjectURL(p.url))
    setPhotos({})
  }

  const pickPhoto = (kind, file) =>
    setPhotos((p) => {
      if (p[kind]) URL.revokeObjectURL(p[kind].url)
      return { ...p, [kind]: { file, url: URL.createObjectURL(file) } }
    })

  const startAnalysis = () => {
    const { face, body } = photos
    setScans({ face: { status: face ? 'busy' : 'idle' }, body: { status: body ? 'busy' : 'idle' } })
    go(face ? 'faceScan' : 'faceEdit')
    ;(async () => {
      const { analyzeFace, analyzeBody } = await import('../analysis/analyzePhotos.js')
      const run = async (kind, file, analyze) => {
        try {
          const result = await analyze(file)
          dispatch({ type: 'ai', values: result.values })
          setScans((s) => ({ ...s, [kind]: { status: 'ok', result } }))
        } catch (e) {
          console.warn('avatar analysis failed', kind, e)
          setScans((s) => ({ ...s, [kind]: { status: 'fail' } }))
        }
      }
      // 모델을 하나씩 불러와 휴대폰 메모리 부담을 줄인다.
      if (face) await run('face', face.file, analyzeFace)
      if (body) await run('body', body.file, analyzeBody)
    })().catch(() => setScans((s) => ({ face: s.face.status === 'busy' ? { status: 'fail' } : s.face, body: s.body.status === 'busy' ? { status: 'fail' } : s.body })))
  }

  const save = useMutation({
    mutationFn: (payload) => avatarApi.save(payload),
    onSuccess: (avatar) => {
      queryClient.setQueryData(queryKeys.myAvatar, avatar)
      queryClient.setQueryData(queryKeys.me, (u) => (u ? { ...u, hasAvatar: true } : u))
      dropPhotos()
      setHistory(['done'])
    },
  })
  const finish = () => save.mutate(toPayload(draft))
  const finishWithoutAdjust = () => {
    dispatch({ type: 'clearAdjustments' })
    save.mutate(toPayload({ ...draft, values: { ...draft.values, adjustments: DEFAULT_VALUES.adjustments } }))
  }

  const canGoBack = (history.length > 1 || editing) && step !== 'done' && !save.isPending
  const onBack = history.length > 1 ? back : () => navigate('/sessions/new')
  const faceThumb = photos.face?.url
  const bodyThumb = photos.body?.url

  return (
    <Screen gap={14}>
      <TopBar onBack={canGoBack ? onBack : undefined} backLabel="이전 단계" right={<span className={styles.user}>{me?.nickname || '핏미 회원'}님</span>} />
      {step === 'photo' && (
        <PhotoStep photos={photos} onPick={pickPhoto} consent={consent} onConsent={setConsent} onAnalyze={startAnalysis} onManual={() => go('manual')} />
      )}
      {step === 'faceScan' && <FaceScanStep photo={photos.face} scan={scans.face} onNext={() => go('faceEdit')} />}
      {step === 'faceEdit' && <FaceEditStep draft={draft} dispatch={dispatch} thumb={faceThumb} onConfirm={() => go('faceDone')} />}
      {step === 'faceDone' && <FaceDoneStep draft={draft} thumb={faceThumb} hasBodyPhoto={Boolean(photos.body)} onEdit={back} onNext={() => go(photos.body ? 'bodyScan' : 'bodyEdit')} />}
      {step === 'bodyScan' && <BodyScanStep photo={photos.body} scan={scans.body} onNext={() => go('bodyEdit')} />}
      {step === 'bodyEdit' && <BodyEditStep draft={draft} dispatch={dispatch} thumb={bodyThumb} onConfirm={() => go('bodyDone')} />}
      {step === 'bodyDone' && <BodyDoneStep draft={draft} onEdit={back} onNext={() => go('adjust')} />}
      {step === 'manual' && <ManualStep draft={draft} dispatch={dispatch} editing={editing} onPhoto={editing ? () => go('photo') : undefined} onNext={() => go('adjust')} />}
      {step === 'adjust' && <AdjustStep draft={draft} dispatch={dispatch} saving={save.isPending} saveError={save.isError} onNone={finishWithoutAdjust} onFinish={finish} />}
      {step === 'done' && <DoneStep draft={draft} editing={editing} onStart={() => navigate('/sessions/new', { replace: true })} />}
    </Screen>
  )
}
