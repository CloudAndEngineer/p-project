import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { addByLasso, addByTap, analyzePhoto } from '../analysis/findClothes.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { ColorStep, DuplicateSheet, FindStep, PickStep, ReviewStep } from '../components/RegisterSteps.jsx'
import { blockerOf, draftOf, duplicateOf, toPayload } from '../model/draft.js'

const MAX_PHOTOS = 10
const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

const ERRORS = {
  TOO_SMALL: { title: '사진이 너무 작아요', text: '옷이 크게 나온 사진을 올려 주세요', retry: false },
  MODEL_DOWNLOAD: { title: '분석 도구를 받지 못했어요', text: '인터넷 연결을 확인하고 다시 시도해 주세요', retry: true },
  DEFAULT: { title: '사진을 분석하지 못했어요', text: '다른 사진을 올리거나 다시 시도해 주세요', retry: true },
}

let photoSeq = 0

// 옷장 등록(시안 "FitMe 옷장 등록" R1~R5): 사진 → 옷 찾기 → 색 확인 → 요약 · 속성 → (겹치는 옷) → 옷장
// 사진 분석은 이 기기 안에서만 하고, 잘라 낸 옷 사진과 속성만 서버에 보낸다. 원본 사진은 저장 뒤 바로 버린다.
// Design Ref: §4.1 POST /api/me/garments · 시안 "옷장 등록 설계 규칙" 1~12번
export default function RegisterPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const [step, setStep] = useState('pick') // pick · find · color · review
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

  // 원본 사진 주소는 화면을 떠날 때 모두 지운다
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const closet = useQuery({ queryKey: queryKeys.garments('ALL'), queryFn: () => wardrobeApi.list('') })

  const save = useMutation({
    mutationFn: (list) => wardrobeApi.register(list.map(toPayload)),
    onSuccess: ({ items: saved }) => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      urls.current.forEach((u) => URL.revokeObjectURL(u))
      urls.current = []
      navigate('/closet', { replace: true, state: { saved: saved.map((g) => g.garmentId) } })
    },
  })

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
      return { id: `p${++photoSeq}`, file, url, status: 'busy', result: null, error: null, keepLow: false }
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
    setColorIndex(0)
    setStep('color')
  }

  const updateItem = (next) => setItems((xs) => xs.map((x) => (x.id === next.id ? next : x)))
  const colorItem = onItems[colorIndex]
  const nextColor = () => (colorIndex + 1 < onItems.length ? setColorIndex(colorIndex + 1) : setStep('review'))

  const blocker = blockerOf(items)
  const trySave = () => {
    if (blocker) return
    const owned = closet.data?.items ?? []
    const list = onItems.map((item) => ({ item, dup: duplicateOf(item, owned) })).filter((d) => d.dup)
    if (!list.length) return save.mutate(onItems)
    setDupQueue({ list: list.map((d) => ({ item: d.item, ...d.dup })), dropped: [] })
  }
  const resolveDup = (drop) => {
    const [head, ...rest] = dupQueue.list
    const dropped = drop ? [...dupQueue.dropped, head.item.id] : dupQueue.dropped
    if (rest.length) return setDupQueue({ list: rest, dropped })
    setDupQueue(null)
    const keep = onItems.filter((i) => !dropped.includes(i.id))
    if (dropped.length) setItems((xs) => xs.map((x) => (dropped.includes(x.id) ? { ...x, on: false } : x)))
    if (keep.length) save.mutate(keep)
    else navigate('/closet', { replace: true })
  }

  const back = () => {
    setToolError('')
    if (step === 'pick') navigate(-1)
    else if (step === 'find') {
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

  let body
  if (step === 'pick') {
    body = <PickStep onCamera={() => cameraRef.current?.click()} onAlbum={() => albumRef.current?.click()} error={pickError} />
  } else if (step === 'find' && photo) {
    const anyOn = items.some((i) => i.on)
    body = (
      <FindStep
        key={photo.id}
        photo={photo}
        index={photoIndex}
        total={photos.length}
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
    const err = save.error?.status === 507 ? save.error.message : save.isError ? '옷장에 넣지 못했어요. 다시 눌러 주세요' : ''
    body = <ReviewStep items={items} look={look} onChange={updateItem} onSave={trySave} saving={save.isPending} error={err} blocker={blocker} />
  }

  return (
    <Screen gap={14}>
      <TopBar onBack={save.isPending ? undefined : back} backLabel={step === 'pick' ? '이전 화면으로' : '이전 단계로'} />
      {body}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      <input ref={albumRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      {dupQueue && <DuplicateSheet key={dupQueue.list[0].item.id} dup={dupQueue.list[0]} onAdd={() => resolveDup(false)} onDrop={() => resolveDup(true)} />}
    </Screen>
  )
}
