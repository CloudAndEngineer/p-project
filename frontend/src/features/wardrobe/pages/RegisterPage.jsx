import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { addByLasso, addByTap, analyzePhoto } from '../analysis/findClothes.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { ColorStep, DuplicateSheet, FindStep, PhotoStrip, PickStep, QuickStep, RegisterDone, ReviewStep } from '../components/RegisterSteps.jsx'
import { quickColorByName, readinessOf } from '../model/quick.js'
import { LEAVE_REGISTER, useLeaveGuard } from '../../../shared/ui/leaveGuard.js'
import { useToast } from '../../../shared/ui/toastContext.js'
import { targetOf } from '../model/target.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { blockerOf, draftOf, duplicateOf, quickBlocker, quickDraft, toPayload } from '../model/draft.js'

const MAX_PHOTOS = 10
const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

const ERRORS = {
  TOO_SMALL: { title: '사진이 너무 작아요', text: '옷이 크게 나온 사진을 올려 주세요', retry: false },
  MODEL_DOWNLOAD: { title: '분석 도구를 받지 못했어요', text: '인터넷 연결을 확인하고 다시 시도해 주세요', retry: true },
  DEFAULT: { title: '사진을 분석하지 못했어요', text: '다른 사진을 올리거나 다시 시도해 주세요', retry: true },
}

let photoSeq = 0

// 옷 등록: 사진 → 옷 찾기 → 색 확인 → 확인 · 저장 → 완료. 내 옷과 구매 후보가 같은 화면을 쓴다.
// 저장할 곳은 진입 버튼이 정한다(?target=wish 이면 구매 후보, 없으면 내 옷). 사진을 고른 뒤 다시 묻지 않고, 스크린샷인지로 정하지도 않는다.
//  - 내 옷: 홈 [옷 등록하기] · 옷장 내 옷 탭 [+ 옷 추가]
//  - 구매 후보: 옷장 구매 후보 탭 [+ 구매 후보 추가]
// 내 옷 첫 화면(pick): [사진 촬영] · [갤러리에서 선택] · [빠르게 넣기]
//  - 빠르게 넣기(사진 없이): quick(Q1 목록 체크 + 색, Q2 같은 종류 한 벌 더) → 저장 · 겹치는 옷 확인 → 옷장(R6) 내 옷
//  - 사진: find → color → review → done
//  - 사진 추가(photoFor: 옷장 상세에서 빠르게 넣은 옷에 사진 붙이기): find(한 벌만) → color → 그 옷에 사진 · 색을 연결(PATCH).
//    같은 옷 id를 그대로 쓰므로 추천 기록 연결이 유지되고, 취소 · 실패하면 그 옷의 템플릿 · 속성은 그대로다.
// 사진 분석은 이 기기 안에서만 하고, 잘라 낸 옷 사진과 속성만 서버에 보낸다. 원본 사진은 저장 뒤 바로 버린다.
// Design Ref: §4.1 POST /api/me/garments · 시안 "옷장 등록 설계 규칙" 1~12번
export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const target = params.get('target') === 'wish' ? 'wish' : 'mine'
  const from = location.state?.from ?? '/closet'
  const backTo = () => navigate(from, { replace: true, state: from === '/closet' ? { tab: targetOf(target).tab } : undefined })
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const photoFor = location.state?.photoFor
  const [step, setStep] = useState('pick') // pick · find · color · review · done · quick(사진 없이)
  const toast = useToast()
  const [result, setResult] = useState(null) // { saved, failed } 마지막 저장 결과
  const [nonce, setNonce] = useState(() => Date.now().toString(36))
  const [photos, setPhotos] = useState([]) // { id, file, url, status, result, error, keepLow }
  const [items, setItems] = useState([]) // 등록 초안
  const [photoIndex, setPhotoIndex] = useState(0)
  const [colorIndex, setColorIndex] = useState(0)
  const [pickError, setPickError] = useState('')
  const [toolError, setToolError] = useState('')
  const [dupQueue, setDupQueue] = useState(null) // { list: [{item, ...dup}], keep: Set<id> }
  const cameraRef = useRef(null)
  const albumRef = useRef(null)
  const urls = useRef([])
  const quickSeq = useRef(0) // Q2 같은 종류 추가분 순번
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    logEvent('reg_start', photoFor ? 'photo_add' : from)
  }, [from, photoFor])

  // 원본 사진 주소는 화면을 떠날 때 모두 지운다
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  // 고른 사진 · 옷이 있을 때 하단 탭으로 떠나면 묻는다
  useLeaveGuard(step !== 'done' && (photos.length > 0 || items.some((i) => !i.savedId)) ? LEAVE_REGISTER : null)

  const closet = useQuery({ queryKey: queryKeys.garments('ALL'), queryFn: () => wardrobeApi.list('') })

  // 옷마다 따로 저장한다. 실패한 옷만 다시 보내고, clientRef로 이미 저장된 옷은 서버가 다시 만들지 않는다.
  const save = useMutation({
    mutationFn: async (list) => {
      const settled = await Promise.allSettled(list.map((it) => wardrobeApi.register([toPayload(it, target, `${nonce}-${it.id}`)])))
      return list.map((it, i) => ({ id: it.id, garmentId: settled[i].status === 'fulfilled' ? settled[i].value.items[0]?.garmentId : null, error: settled[i].reason }))
    },
    onSuccess: (outcome, list) => {
      const ok = new Map(outcome.filter((o) => o.garmentId).map((o) => [o.id, o.garmentId]))
      const failed = new Set(outcome.filter((o) => !o.garmentId).map((o) => o.id))
      if (ok.size) queryClient.invalidateQueries({ queryKey: ['me'] })
      // Q2는 만든 옷을 목록에 넣으면서 바로 저장하므로, 아직 화면 상태에 없는 옷도 합친다
      const cur = itemsRef.current
      const all = [...cur, ...list.filter((l) => !cur.some((c) => c.id === l.id))]
      const next = all.map((x) => (ok.has(x.id) ? { ...x, savedId: ok.get(x.id), saveFailed: false } : failed.has(x.id) ? { ...x, saveFailed: true } : x))
      setItems(next)
      const saved = next.filter((x) => x.on && x.savedId).length
      setResult({ saved, failed: failed.size, error: outcome.find((o) => o.error)?.error })
      if (failed.size) return
      // 빠르게 넣기: 완료 화면 없이 R6 옷장의 내 옷 목록으로 바로 간다(새로 넣은 옷 표시)
      if (step === 'quick') {
        logEvent('reg_save', ok.size, 'source=quick')
        return navigate('/closet', { replace: true, state: { tab: 'OWNED', saved: [...next.filter((x) => x.on && x.savedId).map((x) => x.savedId)] } })
      }
      finish()
    },
  })

  function finish() {
    urls.current.forEach((u) => URL.revokeObjectURL(u))
    urls.current = []
    setStep('done')
  }
  function reset() {
    setStep('pick')
    setPhotos([])
    setItems([])
    setResult(null)
    setNonce(Date.now().toString(36))
  }

  const patchPhoto = (id, patch) => setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))

  async function analyze(photo) {
    patchPhoto(photo.id, { status: 'busy', error: null })
    try {
      const result = await analyzePhoto(photo.file, { onRetry: () => patchPhoto(photo.id, { status: 'retry' }) })
      const drafts = result.items.map((it) => draftOf(it, { id: photo.id, screenshot: result.screenshot, quality: result.quality }))
      setItems((xs) => [...xs.filter((x) => x.photoId !== photo.id), ...drafts])
      patchPhoto(photo.id, { status: 'done', result })
    } catch (e) {
      patchPhoto(photo.id, { status: 'error', error: ERRORS[e.message] ?? ERRORS.DEFAULT })
    }
  }

  async function onFiles(fileList) {
    const files = [...fileList]
    setPickError('')
    if (!files.length) return
    if (files.length > MAX_PHOTOS) setPickError(`한 번에 ${MAX_PHOTOS}장까지 넣을 수 있어요. 앞의 ${MAX_PHOTOS}장만 볼게요`)
    const ok = files.slice(0, MAX_PHOTOS).filter((f) => TYPES.includes(f.type) || /\.(heic|heif)$/i.test(f.name))
    const small = ok.filter((f) => f.size <= MAX_BYTES)
    if (!ok.length) return setPickError('JPG · PNG · WEBP · HEIC 사진만 넣을 수 있어요')
    if (!small.length) return setPickError('10MB 이하 사진을 올려 주세요')
    if (small.length < files.slice(0, MAX_PHOTOS).length) setPickError('사진이 아니거나 10MB가 넘는 파일은 뺐어요')
    const next = small.map((file) => {
      const url = URL.createObjectURL(file)
      urls.current.push(url)
      return { id: `p${++photoSeq}`, file, url, status: 'queued', result: null, error: null, keepLow: false }
    })
    setPhotos(next)
    setItems([])
    setPhotoIndex(0)
    setStep('find')
    // 한 장씩 차례로 분석한다(모델을 한 번만 받는다)
    for (const p of next) await analyze(p)
  }

  const photo = photos[photoIndex]
  const photoItems = photo ? items.filter((i) => i.photoId === photo.id) : []
  const onItems = items.filter((i) => i.on)

  const toggle = (id) => setItems((xs) => xs.map((x) => (x.id === id && !x.tooSmall ? { ...x, on: !x.on } : x)))
  const addFound = (found) => {
    if (found.error) return setToolError(found.error)
    setToolError('')
    const r = photo.result
    setItems((xs) => [...xs, draftOf(found, { id: photo.id, screenshot: r.screenshot, quality: r.quality })])
  }
  const retake = () => {
    // 이 사진만 빼고, 남은 사진이 없으면 처음으로
    const rest = photos.filter((p) => p.id !== photo.id)
    setItems((xs) => xs.filter((x) => x.photoId !== photo.id))
    setToolError('')
    if (!rest.length) {
      setPhotos([])
      setStep('pick')
      albumRef.current?.click()
      return
    }
    setPhotos(rest)
    setPhotoIndex(Math.min(photoIndex, rest.length - 1))
  }

  const lastPhoto = photoIndex + 1 >= photos.length
  const nextFromFind = () => {
    setToolError('')
    if (!lastPhoto) return setPhotoIndex(photoIndex + 1)
    if (!onItems.length) return setToolError('넣을 옷을 하나 이상 골라 주세요')
    if (photoFor && onItems.length > 1) return setToolError(`‘${photoFor.title}’ 한 벌만 골라 주세요`)
    setColorIndex(0)
    setStep('color')
  }

  const updateItem = (next) => setItems((xs) => xs.map((x) => (x.id === next.id ? next : x)))
  const colorItem = onItems[colorIndex]
  // 사진 추가: 빠르게 넣은 옷(같은 id)에 잘라 낸 사진 · 확인한 색을 연결한다
  const attach = useMutation({
    mutationFn: (item) => {
      const { photoHex: _p, checked: _c, ...color } = item.color
      return wardrobeApi.update(photoFor.garmentId, { image: item.crop, color })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      logEvent('quick_photo_added', photoFor.garmentId)
      navigate('/closet', { replace: true, state: { tab: 'OWNED', saved: [photoFor.garmentId], open: photoFor.garmentId } })
    },
    onError: () => toast('사진을 연결하지 못했어요. 다시 눌러 주세요'),
  })
  const nextColor = () => {
    if (colorIndex + 1 < onItems.length) return setColorIndex(colorIndex + 1)
    if (photoFor) return attach.mutate(onItems[0])
    setStep('review')
  }

  const blocker = step === 'quick' ? quickBlocker(onItems) : blockerOf(items, target)
  const pending = onItems.filter((i) => !i.savedId)
  const trySave = (toSave = pending) => {
    if (blocker) return
    // 겹치는 옷 확인은 내 옷으로 저장할 때만, 처음 저장할 때만
    const owned = target === 'mine' && !result ? (closet.data?.items ?? []).filter((g) => g.source !== 'CANDIDATE') : []
    const list = toSave.map((item) => ({ item, dup: duplicateOf(item, owned) })).filter((d) => d.dup)
    if (!list.length) return save.mutate(toSave)
    setDupQueue({ list: list.map((d) => ({ item: d.item, ...d.dup })), dropped: [], toSave })
  }
  const resolveDup = (drop) => {
    const [head, ...rest] = dupQueue.list
    const dropped = drop ? [...dupQueue.dropped, head.item.id] : dupQueue.dropped
    if (rest.length) return setDupQueue({ ...dupQueue, list: rest, dropped })
    setDupQueue(null)
    const keep = dupQueue.toSave.filter((i) => !dropped.includes(i.id))
    if (dropped.length) setItems((xs) => xs.map((x) => (dropped.includes(x.id) ? { ...x, on: false } : x)))
    if (keep.length) save.mutate(keep)
    else backTo()
  }

  const back = () => {
    setToolError('')
    if (step === 'pick') backTo()
    else if (step === 'quick') {
      setItems([])
      setResult(null)
      setStep('pick')
    } else if (step === 'find') {
      if (photoIndex > 0) setPhotoIndex(photoIndex - 1)
      else {
        setPhotos([])
        setItems([])
        setStep('pick')
      }
    } else if (step === 'color') {
      if (colorIndex > 0) setColorIndex(colorIndex - 1)
      else {
        setPhotoIndex(photos.length - 1)
        setStep('find')
      }
    } else {
      setColorIndex(Math.max(0, onItems.length - 1))
      setStep('color')
    }
  }

  const ownedSlots = (closet.data?.items ?? []).filter((g) => g.source === 'OWNED').map((g) => g.slot)
  const saveErrorText = () => {
    const failErr = result?.failed ? result.error : null
    return failErr ? (failErr.status === 507 || failErr.status === 400 ? failErr.message : '저장하지 못했어요. 다시 눌러 주세요') : ''
  }

  let body
  if (step === 'pick') {
    const startQuick = () => {
      setPickError('')
      setItems([])
      setResult(null)
      setStep('quick')
    }
    body = <PickStep target={target} onCamera={() => cameraRef.current?.click()} onAlbum={() => albumRef.current?.click()} onQuick={target === 'mine' ? startQuick : undefined} error={pickError} maxPhotos={MAX_PHOTOS} photoFor={photoFor} />
  } else if (step === 'quick') {
    // Q1 체크 · 해제: 체크하면 품목의 기본색 · 정해 둔 모양이 들어간다
    const toggleQuick = (q) => {
      const id = `quick-${q.id}`
      const cur = items.find((x) => x.id === id)
      if (cur?.savedId) return
      logEvent('quick_check', q.id, cur ? 'off' : 'on')
      if (cur) setItems((xs) => xs.filter((x) => x.id !== id))
      else setItems((xs) => [...xs, { ...quickDraft(q.type, quickColorByName(q.color, 'default'), id, { preset: q.attrs, label: q.label }), quickKey: q.id }])
    }
    // 색을 직접 바꿀 때만 기록한다(기본색 그대로는 기록 없음)
    const colorQuick = (id, name) => {
      const it = items.find((x) => x.id === id)
      if (!it || it.color?.name === name) return
      logEvent('quick_color', it.quickKey, name)
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, color: quickColorByName(name, 'pick') } : x)))
    }
    // Q2: 같은 종류 한 벌 더(기본색으로 시작)
    const addMoreQuick = (q) => {
      logEvent('quick_add', q.id)
      setItems((xs) => [...xs, { ...quickDraft(q.type, quickColorByName(q.color, 'default'), `quick-${q.id}-${++quickSeq.current}`, { preset: q.attrs, label: q.label }), quickKey: q.id, quickExtra: true }])
    }
    const removeQuick = (id) => setItems((xs) => xs.filter((x) => x.id !== id))
    body = (
      <QuickStep
        items={onItems}
        need={readinessOf([...ownedSlots, ...onItems.map((i) => i.slot)])}
        onToggle={toggleQuick}
        onColor={colorQuick}
        onAddMore={addMoreQuick}
        onRemove={removeQuick}
        onSave={() => trySave()}
        saving={save.isPending}
        error={saveErrorText()}
      />
    )
  } else if (step === 'done') {
    const done = items.filter((i) => i.on && i.savedId)
    body = (
      <RegisterDone
        items={done}
        target={target}
        onList={() => navigate('/closet', { replace: true, state: { tab: targetOf(target).tab, saved: done.map((i) => i.savedId) } })}
        onMore={reset}
      />
    )
  } else if (step === 'find' && photo) {
    const anyOn = items.some((i) => i.on)
    body = (
      <FindStep
        key={photo.id}
        photo={photo}
        index={photoIndex}
        total={photos.length}
        strip={<PhotoStrip photos={photos} current={photoIndex} onPick={setPhotoIndex} />}
        items={photoItems}
        onToggle={toggle}
        onTap={(x, y) => addFound(addByTap(photo.result.ctx, x, y))}
        onLasso={(pts) => addFound(addByLasso(photo.result.ctx, pts))}
        toolError={toolError}
        onRetake={retake}
        onKeepLow={() => patchPhoto(photo.id, { keepLow: true })}
        onRetry={() => analyze(photo)}
        onNext={nextFromFind}
        nextLabel={lastPhoto ? `${onItems.length}벌 색 확인하기` : '다음 사진'}
        nextDisabled={lastPhoto && !anyOn}
      />
    )
  } else if (step === 'color' && colorItem) {
    body = (
      <ColorStep
        key={colorItem.id}
        item={colorItem}
        index={colorIndex}
        total={onItems.length}
        look={look}
        onChange={(color) => updateItem({ ...colorItem, color })}
        onNext={nextColor}
        onSkip={nextColor}
      />
    )
  } else {
    const failErr = result?.failed ? result.error : null
    const err = failErr?.status === 507 || failErr?.status === 400 ? failErr.message : failErr ? '저장하지 못했어요. 다시 눌러 주세요' : ''
    body = (
      <ReviewStep
        items={items}
        look={look}
        target={target}
        onChange={updateItem}
        onSave={trySave}
        saving={save.isPending}
        error={err}
        blocker={blocker}
        result={result}
        onFinish={finish}
      />
    )
  }

  return (
    <Screen gap={14} tabs>
      {step !== 'done' && <TopBar onBack={save.isPending || attach.isPending ? undefined : back} backLabel={step === 'pick' ? '이전 화면으로' : '이전 단계로'} />}
      {body}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      <input ref={albumRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      {dupQueue && <DuplicateSheet key={dupQueue.list[0].item.id} dup={dupQueue.list[0]} onAdd={() => resolveDup(false)} onDrop={() => resolveDup(true)} />}
    </Screen>
  )
}
