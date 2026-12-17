import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useScreenView } from '../../../shared/api/useScreen.js'
import { closetMissing, closetNeeds, isClosetReady, isRegisteredClosetItem } from '../../../shared/model/closet.js'
import { nearestCell, typeLabel } from '../../../shared/model/garments.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { garmentDraft } from '../../../shared/storage/drafts.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { LeaveSheet } from '../../../shared/ui/LeaveSheet.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { addByLasso, addByTap, analyzePhoto } from '../analysis/findClothes.js'
import { useStartRecommend } from '../api/useStartRecommend.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { DraftSheet, MakeStep, MethodStep, QuickStep } from '../components/QuickSteps.jsx'
import { ColorStep, DuplicateSheet, FindStep, FoundList, PhotoStrip, PickStep, ReviewStep } from '../components/RegisterSteps.jsx'
import { quickColor, quickColorByName } from '../model/quick.js'
import { answer, blockerOf, draftOf, duplicateOf, fixAsks, needsRetake, quickBlocker, quickDraft, toPayload, unknownOf } from '../model/draft.js'
import styles from '../components/wardrobe.module.css'

const MAX_PHOTOS = 10
const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

const ERRORS = {
  IMAGE_DECODE: { title: '사진 파일을 열 수 없어요', text: '이 브라우저에서 파일을 읽지 못했어요. JPG 또는 PNG로 저장해 다시 올려 주세요.', retry: false },
  TOO_SMALL: { title: '사진이 너무 작아요', text: '옷이 크게 나온 사진을 올려 주세요', retry: false },
  MODEL_DOWNLOAD: { title: '분석 도구를 받지 못했어요', text: '인터넷 연결을 확인하고 다시 시도해 주세요', retry: true },
  DEFAULT: { title: '사진을 분석하지 못했어요', text: '다른 사진을 올리거나 다시 시도해 주세요', retry: true },
}

// 이어 하기 대상 단계(R2~R4, wardrobe.md 1-17). R1은 사진을 고르기 전이라 남길 것이 없고, Q1 · Q2는 대상이 아니다.
const DRAFT_STEPS = ['find', 'color', 'review']
// 단계 → 화면 ID(PRD v5 7-2). 저장 뒤 토스트는 R4 위에 뜬다.
const SCREEN_OF = { method: 'R0', quick: 'Q1', make: 'Q2', pick: 'R1', find: 'R2', color: 'R3', review: 'R4', saved: 'R4' }

let photoSeq = 0
let makeSeq = 0

// 첫 미확인 옷부터 한 바퀴 돌며 다음 미확인 옷 위치(없으면 -1)
function nextUnchecked(list, from) {
  for (let k = 1; k <= list.length; k++) {
    const i = (from + k) % list.length
    if (!list[i].color.checked) return i
  }
  return -1
}

// 이번 저장 전후의 최소 조건(wardrobe.md 1-1 "R4 · R5 저장 뒤")
function readyInfo(before, added) {
  const after = [...before, ...added]
  return { ready: isClosetReady(after), firstReady: !isClosetReady(before) && isClosetReady(after), missing: closetMissing(after) }
}

// 옷 넣기(/closet/new). wardrobe.md 1-1 · PRD v5 7-2
//  R0 넣는 방법 → [빠르게 넣기] Q1 목록 체크 → (목록에 없는 옷) Q2 한 벌씩 → 저장 → R6
//              → [사진으로 넣기] R1 → R2 옷 찾기 → R3 색 확인 → R4 요약 · 속성 → (겹치면 R5 시트) → 저장 토스트
//  주인은 묻지 않는다: 스크린샷이면 갖고 싶은 옷, 아니면 내 옷(1-3-1). 한 번에 고른 사진에 섞이면 옷마다 따로 저장한다.
//  사진 추가(photoFor: 옷장 상세에서 빠르게 넣은 옷에 사진 붙이기): R1 → R4 한 벌 → 그 옷의 색 · 모양을 덮어쓰고 source를 photo로(1-5).
//  이어 하기(F-17): R2~R4는 화면을 넘길 때마다 · [나중에 하기] · 창 닫기에 이 기기(IndexedDB)에 저장한다. 원본 사진은 넣지 않는다.
//  ?resume=1(홈 [넣던 옷 이어서 넣기])이면 시트 없이 이어 간다.
// 사진 분석은 이 기기 안에서만 하고, 잘라 낸 옷 사진과 속성만 서버에 보낸다. 원본 사진은 저장 뒤 바로 버린다.
export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const resume = params.get('resume') === '1'
  const photoFor = location.state?.photoFor
  const fromPath = location.state?.from ?? (resume ? '/home' : '/closet')
  const backTo = () => navigate(fromPath, { replace: true })
  const queryClient = useQueryClient()
  const toast = useToast()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const [step, setStep] = useState(photoFor ? 'pick' : 'method')
  const [photos, setPhotos] = useState([]) // { id, file, url, status, result, error, keepLow }
  const [items, setItems] = useState([]) // 사진에서 찾은 옷 초안
  const [quickItems, setQuickItems] = useState([]) // Q1에서 체크한 옷
  const [photoIndex, setPhotoIndex] = useState(0)
  const [colorIndex, setColorIndex] = useState(0)
  const [pickError, setPickError] = useState('')
  const [toolError, setToolError] = useState('')
  const [result, setResult] = useState(null) // { saved, failed, error } 마지막 저장 결과
  const [nonce, setNonce] = useState(() => Date.now().toString(36))
  const [dupQueue, setDupQueue] = useState(null) // { queue, dropped, moved, list, meta }
  const [draft, setDraft] = useState(null) // R0 "넣던 옷이 있어요" 시트
  const [leaveOpen, setLeaveOpen] = useState(false) // 홈을 누르면 뜨는 시트: 저장하고 나가기 · 저장 없이 나가기
  const [quickLeave, setQuickLeave] = useState(false) // 빠르게 넣기에서 홈을 누르면 체크한 옷이 사라진다고 알린다
  const [saved, setSaved] = useState(null) // 저장 뒤 토스트
  const cameraRef = useRef(null)
  const albumRef = useRef(null)
  const urls = useRef([])
  const itemsRef = useRef(items)
  const live = useRef({ step, colorIndex, nonce, items })
  useEffect(() => {
    itemsRef.current = items
    live.current = { step, colorIndex, nonce, items }
  }, [step, colorIndex, nonce, items])

  useScreenView(dupQueue ? 'R5' : SCREEN_OF[step])

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const first = fromPath.split('/')[1] || 'closet'
    logEvent('garment_add_started', { from: photoFor ? 'photo_add' : first === 'sessions' ? 'result' : first })
  }, [fromPath, photoFor])

  // 원본 사진 주소는 화면을 떠날 때 모두 지운다
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const owned = useOwnedCloset()
  const wishQ = useQuery({ queryKey: queryKeys.garments('CANDIDATE'), queryFn: () => wardrobeApi.list('CANDIDATE') })
  const registeredOwned = owned.items.filter(isRegisteredClosetItem)
  const ownedSlots = registeredOwned.map((g) => g.slot)
  const startRecommend = useStartRecommend('garment_saved')

  const countOn = (xs) => xs.filter((i) => i.on).length
  const draftBody = (s) => ({ step: s.step, colorIndex: s.colorIndex, nonce: s.nonce, items: s.items, count: countOn(s.items) })

  // ── 이어 하기(F-17) ─────────────────────────────────────────────
  function restore(d, from) {
    setItems(d.items)
    setPhotos([])
    if (d.nonce) setNonce(d.nonce)
    setColorIndex(Math.max(0, Math.min(d.colorIndex ?? 0, countOn(d.items) - 1)))
    setStep(DRAFT_STEPS.includes(d.step) ? d.step : 'find')
    setDraft(null)
    logEvent('garment_draft_resumed', { step: SCREEN_OF[d.step] ?? 'R2', count: countOn(d.items), from })
  }
  const loaded = useRef(false)
  useEffect(() => {
    if (photoFor || loaded.current) return undefined
    loaded.current = true
    let alive = true
    garmentDraft.get().then((d) => {
      if (!alive || !d?.items?.length) return
      if (resume) restore(d, 'home')
      else setDraft(d)
    })
    return () => {
      alive = false
    }
    // restore는 첫 진입 때 한 번만 쓴다
  }, [photoFor, resume]) // eslint-disable-line
  const discardDraft = () => {
    logEvent('garment_draft_discarded', { step: SCREEN_OF[draft.step] ?? 'R2', count: countOn(draft.items) })
    garmentDraft.clear()
    setDraft(null)
  }

  // 화면을 넘길 때마다(값이 바뀔 때마다) 자동 저장
  useEffect(() => {
    if (photoFor || !DRAFT_STEPS.includes(step) || !items.length) return
    garmentDraft.save({ step, colorIndex, nonce, items, count: countOn(items) })
  }, [photoFor, step, colorIndex, nonce, items])

  // 창 닫기(by: closed)
  useEffect(() => {
    if (photoFor) return undefined
    const onHide = () => {
      const s = live.current
      if (!DRAFT_STEPS.includes(s.step) || !s.items.length) return
      garmentDraft.save(draftBody(s))
      logEvent('garment_draft_saved', { step: SCREEN_OF[s.step], count: countOn(s.items), by: 'closed' })
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [photoFor])

  // [그만두기]: 이 기기에 남긴 넣던 옷을 지운다(저장한 옷은 그대로)
  const discardAll = () => {
    logEvent('garment_draft_discarded', { step: SCREEN_OF[step] ?? 'R2', count: countOn(items), by: 'quit' })
    garmentDraft.clear()
    setLeaveOpen(false)
  }
  const quitHome = () => {
    discardAll()
    navigate('/home')
  }

  // [나중에 하기]: 하던 옷을 이 기기에 저장하고 홈으로(PRD v5 7-0)
  const later = async () => {
    if (DRAFT_STEPS.includes(step) && items.length) {
      await garmentDraft.save(draftBody({ step, colorIndex, nonce, items }))
      logEvent('garment_draft_saved', { step: SCREEN_OF[step], count: countOn(items), by: 'later' })
    }
    navigate('/home')
  }

  // ── 저장 ────────────────────────────────────────────────────────
  // 옷마다 따로 저장한다. 실패한 옷만 다시 보내고, clientRef로 이미 저장된 옷은 서버가 다시 만들지 않는다.
  const save = useMutation({
    mutationFn: async ({ list }) => {
      const settled = await Promise.allSettled(list.map((it) => wardrobeApi.register([toPayload(it, `${nonce}-${it.id}`)])))
      return list.map((it, i) => ({ id: it.id, garmentId: settled[i].status === 'fulfilled' ? settled[i].value.items[0]?.garmentId : null, error: settled[i].reason }))
    },
    onSuccess: (outcome, { list, meta }) => {
      const ok = new Map(outcome.filter((o) => o.garmentId).map((o) => [o.id, o.garmentId]))
      const failed = new Set(outcome.filter((o) => !o.garmentId).map((o) => o.id))
      if (ok.size) queryClient.invalidateQueries({ queryKey: ['me'] })
      const mark = (x) => (ok.has(x.id) ? { ...x, savedId: ok.get(x.id), saveFailed: false } : failed.has(x.id) ? { ...x, saveFailed: true } : x)
      const error = outcome.find((o) => o.error)?.error
      if (meta.source === 'quick') {
        setQuickItems((qs) => qs.map(mark))
        if (failed.size) return setResult({ saved: ok.size, failed: failed.size, error })
        const done = list.filter((x) => ok.has(x.id))
        logEvent('garment_saved', { count: done.length, source: 'quick', via: meta.via, to: 'mine' })
        // Q1 · Q2 저장 → R6(PRD v5 7-2). 토스트는 옷장에서 띄운다
        return navigate('/closet', {
          replace: true,
          state: { tab: 'mine', saved: done.map((x) => ok.get(x.id)), savedToast: { count: done.length, ...readyInfo(meta.beforeSlots, done.map((item) => item.slot)) } },
        })
      }
      const next = itemsRef.current.map(mark)
      setItems(next)
      setResult({ saved: next.filter((x) => x.on && x.savedId).length, failed: failed.size, error })
      if (failed.size) return
      finishPhoto(next, meta)
    },
  })

  function finishPhoto(next, meta) {
    garmentDraft.clear()
    const done = next.filter((x) => x.on && x.savedId)
    const fresh = done.filter((x) => !x.moved)
    for (const to of ['mine', 'wish']) {
      const g = fresh.filter((x) => (x.owner ?? 'mine') === to)
      if (g.length) logEvent('garment_saved', { count: g.length, source: 'photo', to, unknown_attrs: g.reduce((n, x) => n + unknownOf(x).length, 0) })
    }
    logEvent('original_photo_deleted', { count: photos.length })
    urls.current.forEach((u) => URL.revokeObjectURL(u))
    urls.current = []
    const mineSlots = done.filter((x) => x.owner !== 'wish').map((x) => x.slot)
    setSaved({
      items: done,
      count: done.length,
      allWish: done.every((x) => x.owner === 'wish'),
      anyWish: done.some((x) => x.owner === 'wish'),
      ...readyInfo(meta.beforeSlots, mineSlots),
    })
    setStep('saved')
  }

  // 갖고 싶은 옷을 실물로 찍어 넣음 → [옮기기 · 실물 사진으로 바꾸기](wardrobe.md 1-3-1 · 1-11)
  const move = useMutation({
    mutationFn: async (dup) => {
      const p = toPayload(dup.item, '')
      await wardrobeApi.update(dup.other.garmentId, { image: p.image, color: p.color, type: p.type, attrs: p.attrs, attrSources: p.attrSources, needsCheck: p.needsCheck })
      await wardrobeApi.markBought(dup.other.garmentId)
      logEvent('wish_bought', { item_id: dup.other.garmentId, via: 'photo' })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })

  // 겹치는 옷 확인(R5)은 저장할 때 한 번만(1-11). 내 옷은 갖고 싶은 옷과도, 갖고 싶은 옷은 옷장과 비교한다.
  function trySave(list, meta) {
    if (!list.length) return
    const m = { ...meta, beforeSlots: ownedSlots }
    const queue = []
    if (!list.some((i) => i.saveFailed)) {
      for (const item of list) {
        if (item.owner !== 'wish' && item.crop) {
          const w = duplicateOf(item, wishQ.data?.items ?? [])
          if (w?.level === 'same') {
            queue.push({ kind: 'wish', item, ...w })
            continue
          }
        }
        const d = duplicateOf(item, registeredOwned)
        if (d) queue.push({ kind: 'dup', item, ...d })
      }
    }
    queue.forEach((q) => logEvent('garment_similar_found', { level: q.kind === 'wish' ? 'wish' : q.level, attr_match: q.sames.length }))
    if (!queue.length) return save.mutate({ list, meta: m })
    setDupQueue({ queue, dropped: [], moved: [], list, meta: m })
  }

  async function resolveDup(action) {
    const dq = dupQueue
    const [head, ...rest] = dq.queue
    if (head.kind === 'wish') logEvent('wish_match_answered', { item: head.other.garmentId, answer: action === 'move' ? 'move' : 'diff' })
    else logEvent('garment_duplicate_answered', { answer: action === 'drop' ? 'same' : 'add', level: head.level })
    let { dropped, moved } = dq
    if (action === 'drop') dropped = [...dropped, head.item.id]
    if (action === 'move') {
      try {
        await move.mutateAsync(head)
      } catch {
        toast('옮기지 못했어요. 다시 눌러 주세요')
        return
      }
      moved = [...moved, head]
    }
    if (rest.length) return setDupQueue({ ...dq, queue: rest, dropped, moved })
    setDupQueue(null)
    const movedIds = new Map(moved.map((m) => [m.item.id, m.other.garmentId]))
    const keep = dq.list.filter((i) => !dropped.includes(i.id) && !movedIds.has(i.id))
    const meta = dq.meta
    if (meta.source === 'quick') {
      setQuickItems((qs) => qs.filter((q) => !dropped.includes(q.id)))
      if (keep.length) return save.mutate({ list: keep, meta })
      toast('옷장에 이미 있는 옷이라 넣지 않았어요')
      return navigate('/closet', { replace: true })
    }
    const next = itemsRef.current.map((x) => (dropped.includes(x.id) ? { ...x, on: false } : movedIds.has(x.id) ? { ...x, savedId: movedIds.get(x.id), moved: true, owner: 'mine' } : x))
    setItems(next)
    itemsRef.current = next
    if (keep.length) return save.mutate({ list: keep, meta })
    if (moved.length) return finishPhoto(next, meta)
    garmentDraft.clear()
    toast('옷장에 이미 있는 옷이라 넣지 않았어요')
    navigate('/closet', { replace: true })
  }

  // ── 사진 분석(R1 → R2) ─────────────────────────────────────────
  const patchPhoto = (id, patch) => setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  // 사진 추가: 그 옷의 종류를 그대로 두고 색 · 모양만 사진에서 받는다
  const asDraft = (found, photo, r) => {
    const d = draftOf(found, { id: photo.id, screenshot: r.screenshot, quality: r.quality })
    return photoFor ? answer({ ...d, owner: 'mine' }, 'type', photoFor.type ?? d.type) : d
  }

  async function analyze(photo) {
    patchPhoto(photo.id, { status: 'busy', error: null })
    const t0 = performance.now()
    try {
      const r = await analyzePhoto(photo.file, { onRetry: () => patchPhoto(photo.id, { status: 'retry' }) })
      const drafts = r.items.map((it) => asDraft(it, photo, r))
      setItems((xs) => [...xs.filter((x) => x.photoId !== photo.id), ...drafts])
      patchPhoto(photo.id, { status: 'done', result: r })
      logEvent('garment_detected', { photo_type: r.photoType, found: r.items.length, excluded: r.excluded, flags: Object.keys(r.quality).filter((k) => r.quality[k]), ms: Math.round(performance.now() - t0) })
    } catch (e) {
      patchPhoto(photo.id, { status: 'error', error: ERRORS[e.message] ?? ERRORS.DEFAULT })
    }
  }

  async function onFiles(fileList, via) {
    const files = [...fileList]
    setPickError('')
    if (!files.length) return
    if (files.length > MAX_PHOTOS) setPickError(`한 번에 ${MAX_PHOTOS}장까지 넣을 수 있어요. 앞의 ${MAX_PHOTOS}장만 볼게요`)
    const ok = files.slice(0, MAX_PHOTOS).filter((f) => TYPES.includes(f.type) || /\.(heic|heif)$/i.test(f.name))
    const small = ok.filter((f) => f.size <= MAX_BYTES)
    if (!ok.length) return setPickError('JPG · PNG · WEBP · HEIC 사진만 넣을 수 있어요')
    if (!small.length) return setPickError('10MB 이하 사진을 올려 주세요')
    if (small.length < files.slice(0, MAX_PHOTOS).length) setPickError('사진이 아니거나 10MB가 넘는 파일은 뺐어요')
    logEvent('garment_photo_selected', { via, n: small.length })
    const next = small.map((file) => {
      const url = URL.createObjectURL(file)
      urls.current.push(url)
      return { id: `p${++photoSeq}`, file, url, status: 'queued', result: null, error: null, keepLow: false }
    })
    setPhotos(next)
    setItems([])
    setResult(null)
    setPhotoIndex(0)
    setStep('find')
    // 한 장씩 차례로 분석한다(모델을 한 번만 받는다)
    for (const p of next) await analyze(p)
  }

  const photo = photos[photoIndex]
  const photoItems = photo ? items.filter((i) => i.photoId === photo.id) : []
  const onItems = items.filter((i) => i.on)

  const toggle = (id) => {
    const it = items.find((x) => x.id === id)
    if (!it || it.tooSmall) return
    logEvent('garment_candidate_toggled', { on: !it.on })
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, on: !x.on } : x)))
  }
  const addFound = (found, tool) => {
    logEvent('garment_tool_used', { tool, result: found.error ? 'fail' : 'ok' })
    if (found.error) return setToolError(found.error)
    setToolError('')
    setItems((xs) => [...xs, asDraft(found, photo, photo.result)])
  }
  const qualityFlag = () => (photo?.result?.quality.blur ? 'blur' : 'dark')
  const retake = () => {
    if (photo?.result) logEvent('photo_quality_flagged', { flag: qualityFlag(), unknown_shape: true, answer: 'retake' })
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
  const keepLow = () => {
    logEvent('photo_quality_flagged', { flag: qualityFlag(), unknown_shape: true, answer: 'keep' })
    patchPhoto(photo.id, { keepLow: true })
  }

  const lastPhoto = photoIndex + 1 >= photos.length
  const toColor = () => {
    setToolError('')
    if (!onItems.length) return setToolError('넣을 옷을 하나 이상 골라 주세요')
    if (photoFor && onItems.length > 1) return setToolError(`‘${photoFor.title}’ 한 벌만 골라 주세요`)
    const first = onItems.findIndex((i) => !i.color.checked)
    setColorIndex(first >= 0 ? first : 0)
    setStep('color')
  }
  const nextFromFind = () => {
    setToolError('')
    if (photos.length && !lastPhoto) return setPhotoIndex(photoIndex + 1)
    toColor()
  }

  // ── R3 색 확인 ──────────────────────────────────────────────────
  const updateItem = (next) => setItems((xs) => xs.map((x) => (x.id === next.id ? next : x)))
  const colorItem = onItems[colorIndex]
  const toReview = (list) => {
    toast(`✓ ${countOn(list)}벌 색 확인 끝`)
    setItems(list.map((x) => (x.on ? fixAsks(x) : x)))
    setStep('review')
  }
  const advanceColor = (list, curId) => {
    const on = list.filter((i) => i.on)
    const next = nextUnchecked(on, on.findIndex((i) => i.id === curId))
    if (next >= 0) {
      setItems(list)
      return setColorIndex(next)
    }
    toReview(list)
  }
  const photoColor = (c) => {
    const cell = nearestCell(c.photoHex)
    return { photoHex: c.photoHex, hex: c.photoHex, base: cell.base, step: cell.step, name: cell.name, neutral: cell.neutral, source: 'photo' }
  }
  const confirmColor = (kind) => {
    const cur = colorItem
    const color = kind === 'unsure' ? photoColor(cur.color) : cur.color
    if (kind === 'ok') logEvent('color_check_answered', { answer: 'ok', n: onItems.length })
    else logEvent('color_confirmed', { source: color.source, unsure: kind === 'unsure' })
    advanceColor(items.map((x) => (x.id === cur.id ? { ...x, color: { ...color, checked: true } } : x)), cur.id)
  }
  const allSame = () => {
    logEvent('color_check_answered', { answer: 'all_same', n: onItems.length })
    toReview(items.map((x) => (x.on && !x.color.checked ? { ...x, color: { ...x.color, checked: true } } : x)))
  }
  const colorJump = (id) => {
    const i = onItems.findIndex((x) => x.id === id)
    if (i < 0) return
    setColorIndex(i)
    setStep('color')
  }

  // ── 사진 추가: 빠르게 넣은 옷(같은 id)에 사진 · 색 · 모양을 덮어쓴다(wardrobe.md 1-5 · 1-16) ──
  const attach = useMutation({
    mutationFn: (item) => {
      const p = toPayload(item, '')
      return wardrobeApi.update(photoFor.garmentId, { image: p.image, color: p.color, attrs: p.attrs, attrSources: p.attrSources, needsCheck: p.needsCheck })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      logEvent('garment_photo_added', { item: photoFor.garmentId })
      logEvent('original_photo_deleted', { count: photos.length })
      if (fromPath !== '/closet') {
        backTo()
        return
      }
      navigate('/closet', { replace: true, state: { tab: 'mine', saved: [photoFor.garmentId], open: photoFor.garmentId } })
    },
    onError: () => toast('사진을 붙이지 못했어요. 다시 눌러 주세요'),
  })

  const reset = () => {
    setStep('method')
    setPhotos([])
    setItems([])
    setQuickItems([])
    setResult(null)
    setSaved(null)
    setNonce(Date.now().toString(36))
  }

  const back = () => {
    setToolError('')
    if (step === 'method') return backTo()
    if (step === 'quick') {
      setQuickItems([])
      setResult(null)
      return setStep('method')
    }
    if (step === 'make') {
      setResult(null)
      return setStep('quick')
    }
    if (step === 'pick') return photoFor ? backTo() : setStep('method')
    if (step === 'find') {
      if (photoIndex > 0) return setPhotoIndex(photoIndex - 1)
      setPhotos([])
      setItems([])
      if (!photoFor) garmentDraft.clear()
      return setStep('pick')
    }
    if (step === 'color') {
      if (colorIndex > 0) return setColorIndex(colorIndex - 1)
      setPhotoIndex(Math.max(0, photos.length - 1))
      return setStep('find')
    }
    if (step === 'review') {
      setColorIndex(Math.max(0, onItems.length - 1))
      return setStep('color')
    }
  }

  const saveErrorText = () => {
    const err = result?.failed ? result.error : null
    return err ? (err.status === 507 || err.status === 400 ? err.message : '저장하지 못했어요. 다시 눌러 주세요') : ''
  }

  let body
  if (step === 'method') {
    body = (
      <MethodStep
        needs={closetNeeds(ownedSlots)}
        onQuick={() => {
          logEvent('garment_add_method_selected', { method: 'quick' })
          setResult(null)
          setStep('quick')
        }}
        onPhoto={() => {
          logEvent('garment_add_method_selected', { method: 'photo' })
          setStep('pick')
        }}
      />
    )
  } else if (step === 'quick') {
    // Q1 체크 · 해제: 체크하면 품목의 기본색 · 정해 둔 모양이 들어간다
    const toggleQuick = (q) => {
      const id = `quick-${q.id}`
      const cur = quickItems.find((x) => x.id === id)
      if (cur?.savedId) return
      logEvent('quick_list_item_toggled', { item: q.id, on: !cur })
      if (cur) setQuickItems((xs) => xs.filter((x) => x.id !== id))
      else setQuickItems((xs) => [...xs, { ...quickDraft(q.type, quickColorByName(q.color, 'default'), id, { preset: q.attrs, label: q.label }), quickKey: q.id }])
    }
    // 색을 직접 바꿀 때만 기록한다(기본색 그대로는 기록 없음)
    const colorQuick = (id, name) => {
      const it = quickItems.find((x) => x.id === id)
      if (!it || it.color?.name === name) return
      logEvent('quick_list_color_selected', { item: it.quickKey, color: name })
      setQuickItems((xs) => xs.map((x) => (x.id === id ? { ...x, color: quickColorByName(name, 'pick') } : x)))
    }
    const left = quickItems.filter((i) => !i.savedId)
    body = (
      <QuickStep
        items={quickItems}
        needs={closetNeeds([...ownedSlots, ...left.map((item) => item.slot)])}
        onToggle={toggleQuick}
        onColor={colorQuick}
        onMore={() => {
          setResult(null)
          setStep('make')
        }}
        onSave={() => !quickBlocker(quickItems) && trySave(left, { source: 'quick', via: 'list' })}
        saving={save.isPending}
        error={saveErrorText()}
      />
    )
  } else if (step === 'make') {
    body = (
      <MakeStep
        saving={save.isPending}
        error={saveErrorText()}
        onSave={({ type, cell, picked }) => trySave([quickDraft(type, quickColor(cell, 'pick'), `quick-make-${++makeSeq}`, { picked })], { source: 'quick', via: 'single' })}
      />
    )
  } else if (step === 'pick') {
    body = <PickStep onCamera={() => cameraRef.current?.click()} onAlbum={() => albumRef.current?.click()} error={pickError} maxPhotos={MAX_PHOTOS} photoFor={photoFor} />
  } else if (step === 'saved' && saved) {
    const openCloset = () => navigate(`/closet?tab=${saved.allWish ? 'wish' : 'mine'}`, {
      replace: true,
      state: { saved: saved.items.map((item) => item.savedId) },
    })
    const recommend = saved.ready && !saved.allWish
    body = (
      <section className={styles.savedResult} aria-labelledby="saved-result-title">
        <header>
          <span className={styles.savedResultCheck} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17l9-10" /></svg>
          </span>
          <h1 id="saved-result-title" className={styles.savedResultTitle}>{saved.count}벌을 저장했어요</h1>
          <p className={styles.note}>
            {saved.allWish ? '갖고 싶은 옷에 저장했어요. 이 옷은 코디 추천에 쓰지 않아요.'
              : saved.anyWish ? '내 옷과 갖고 싶은 옷에 나눠 저장했어요.'
              : '내 옷에 저장했어요.'}
          </p>
        </header>
        <ul className={`${styles.savedResultPhotos} ${saved.items.length === 1 ? styles.savedResultOne : ''}`} aria-label="저장한 옷">
          {saved.items.map((item) => (
            <li key={item.id}>
              {item.crop && <div className={styles.savedResultPhoto}><img src={item.crop} alt="" /></div>}
              <span className={styles.savedResultName}>{typeLabel(item.type)}</span>
              {saved.anyWish && !saved.allWish && <small className={styles.savedResultTag}>{item.owner === 'wish' ? '갖고 싶은 옷' : '내 옷'}</small>}
            </li>
          ))}
        </ul>
        {!saved.allWish && !saved.ready && saved.missing.length > 0 && (
          <p className={styles.note}>코디 추천에는 {saved.missing.join(' · ')}도 필요해요.</p>
        )}
        <div className={styles.savedResultActions}>
          <Button onClick={recommend ? () => startRecommend.mutate() : openCloset} loading={recommend && startRecommend.isPending}>
            {recommend ? saved.firstReady ? '첫 코디 받기' : '코디 추천 받기' : '옷장 보기'}
          </Button>
          <Button variant="outline" onClick={recommend ? openCloset : reset}>{recommend ? '옷장 보기' : '옷 더 넣기'}</Button>
        </div>
      </section>
    )
  } else if (step === 'find' && photo) {
    const r = photo.result
    body = (
      <FindStep
        key={photo.id}
        photo={photo}
        index={photoIndex}
        total={photos.length}
        strip={<PhotoStrip photos={photos} current={photoIndex} onPick={setPhotoIndex} />}
        items={photoItems}
        onToggle={toggle}
        onTap={(x, y) => addFound(addByTap(r.ctx, x, y), 'tap')}
        onLasso={(pts) => addFound(addByLasso(r.ctx, pts), 'cut')}
        toolError={toolError}
        retakeAsk={Boolean(r) && !photo.keepLow && photoItems.some(needsRetake)}
        onRetake={retake}
        onKeepLow={keepLow}
        onRetry={() => analyze(photo)}
        onNext={nextFromFind}
        nextLabel={lastPhoto ? `체크한 ${onItems.length}벌 색 확인하기 →` : '다음 사진'}
        nextDisabled={lastPhoto && !onItems.length}
      />
    )
  } else if (step === 'find') {
    // 이어 하기로 다시 연 R2: 원본 사진 없이 잘라 둔 옷만
    body = <FoundList items={items} onToggle={toggle} onNext={toColor} toolError={toolError} nextLabel={`체크한 ${onItems.length}벌 색 확인하기 →`} />
  } else if (step === 'color' && colorItem) {
    body = (
      <ColorStep
        key={colorItem.id}
        item={colorItem}
        items={onItems}
        index={colorIndex}
        onChange={(color) => updateItem({ ...colorItem, color })}
        onOk={() => confirmColor('ok')}
        onConfirm={() => confirmColor('confirm')}
        onUnsure={() => confirmColor('unsure')}
        onAllSame={allSame}
        onJump={setColorIndex}
      />
    )
  } else {
    const left = onItems.filter((i) => !i.savedId)
    const wishN = left.filter((i) => i.owner === 'wish').length
    const mineN = left.length - wishN
    const saveLabel = photoFor ? '이 옷에 사진 붙이기' : !wishN ? `${left.length}벌 옷장에 넣기` : !mineN ? `${left.length}벌 갖고 싶은 옷에 넣기` : `${left.length}벌 넣기 · 내 옷 ${mineN} · 갖고 싶은 옷 ${wishN}`
    body = (
      <ReviewStep
        items={items}
        look={look}
        chooseDestination={!photoFor}
        onChange={updateItem}
        onColorJump={colorJump}
        onSave={() => (photoFor ? attach.mutate(onItems[0]) : trySave(left, { source: 'photo' }))}
        saveLabel={saveLabel}
        saving={save.isPending || attach.isPending}
        error={saveErrorText()}
        blocker={blockerOf(items)}
        result={result}
        onFinish={() => finishPhoto(items, { beforeSlots: ownedSlots })}
      />
    )
  }

  const busy = save.isPending || attach.isPending || move.isPending
  const canLater = !photoFor && ['pick', ...DRAFT_STEPS].includes(step)
  return (
    <Screen gap={14} tone="neutral">
      {step !== 'saved' && (
        <TopBar
          onBack={busy ? undefined : back}
          backLabel={step === 'method' ? '이전 화면으로' : '이전 단계로'}
          onHome={canLater && !busy ? () => setLeaveOpen(true) : step === 'quick' && quickItems.some((x) => !x.savedId) ? () => setQuickLeave(true) : undefined}
          home={!busy}
        />
      )}
      {body}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFiles(e.target.files, 'camera'); e.target.value = '' }} />
      <input ref={albumRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple={!photoFor} hidden onChange={(e) => { onFiles(e.target.files, 'gallery'); e.target.value = '' }} />
      {dupQueue && (
        <DuplicateSheet
          key={dupQueue.queue[0].item.id}
          dup={dupQueue.queue[0]}
          moving={move.isPending}
          onAdd={() => resolveDup('add')}
          onDrop={() => resolveDup('drop')}
          onMove={() => resolveDup('move')}
        />
      )}
      {quickLeave && (
        <Sheet
          title="체크한 옷이 사라져요"
          onClose={() => setQuickLeave(false)}
          footer={
            <div style={{ display: 'grid', gap: 8, width: '100%' }}>
              <Button onClick={() => setQuickLeave(false)}>계속 고르기</Button>
              <Button variant="outline" onClick={() => navigate('/home')}>홈으로 나가기</Button>
            </div>
          }
        >
          <p>저장하지 않은 옷은 홈으로 나가면 지워져요.</p>
        </Sheet>
      )}
      {leaveOpen && (
        <LeaveSheet
          title="지금까지 고른 옷을 어떻게 할까요?"
          text="저장하면 다음에 이어서 넣을 수 있어요. 저장 없이 나가면 이 기기에서 지워져요."
          onSave={() => {
            setLeaveOpen(false)
            later()
          }}
          onDiscard={quitHome}
          onClose={() => setLeaveOpen(false)}
        />
      )}
      {draft && step === 'method' && <DraftSheet draft={draft} onResume={() => restore(draft, 'closet')} onDiscard={discardDraft} onClose={() => setDraft(null)} />}
    </Screen>
  )
}
