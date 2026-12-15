import { garmentSampleSource } from '../ui/garmentSample.js'
import { useEffect, useState } from 'react'
import { AVATAR_VIEWBOX, avatarHeight, buildAvatarSvg } from './buildAvatarSvg.js'
import { FRAME_HEX, HAIR_HEX, SKIN_HEX, normalizeLook } from './look.js'
import { prepareStyle, stylePhoto } from './photoStyle.js'
import { BASE_OUTFIT } from './outfits.js'

const ROUTE = '/__fitme/avatar-photo'
const MODEL_ROUTE = '/__fitme/model-photo'
// 기본 모델에게 입힌 사진은 계정(아바타 값)과 상관없이 같은 코디면 함께 쓴다
const MODEL_LOOK = renderKey('model')
const BASE = renderKey(BASE_OUTFIT)
const portraits = new Map()
const outfits = new Map()
const readyPhotos = new Map()
const latestByLook = new Map() // 아바타(look)마다 가장 최근에 만든 실사 이미지. 다른 화면에서 그대로 다시 쓴다.
let availability
let queue = Promise.resolve()

// Equivalent outfits built by different screens share the same generation.
function renderKey(value) {
  return JSON.stringify(value, (_, part) => part && typeof part === 'object' && !Array.isArray(part)
    ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => a.localeCompare(b)))
    : part)
}

function cachedJob(cache, key, task) {
  if (!cache.has(key)) {
    const job = queue.then(task)
    queue = job.catch(() => {})
    cache.set(key, job)
    job.then((value) => {
      if (!value) cache.delete(key)
    }, () => cache.delete(key))
  }
  return cache.get(key)
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

function crop(image, x, y, width, height, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.9)
}

// Stretch just the outer studio pixels into the side gutters.
function studioEdge(image, x) {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 128
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, x, 0, 8, image.naturalHeight, 0, 0, 1, canvas.height)
  return canvas.toDataURL('image/png')
}

async function generate(outfit, look, face) {
  // Rasterize only the app's illustration. Enrollment photos are never read here.
  const svg = buildAvatarSvg(outfit, look).replace('<svg ', `<svg width="${AVATAR_VIEWBOX.width * 2}" height="${Math.round(avatarHeight(look) * 2)}" `)
  const drawing = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
  const reference = crop(drawing, 0, 0, drawing.naturalWidth, drawing.naturalHeight)
  return requestPhoto({ reference, ...(face && { face }) }, look)
}

async function requestPhoto(inputs, look) {
  const body = JSON.stringify(inputs)
  let image
  for (let attempt = 0; attempt < 8; attempt++) {
    const response = await fetch(ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FitMe-Generate': 'manual' },
      body,
    })
    const result = await response.json()
    if (result.code === 'BUSY') {
      await new Promise((resolve) => setTimeout(resolve, 4000 * (attempt + 1)))
      continue
    }
    if (!response.ok) throw new Error(result.code || 'FAILED')
    image = result.image
    break
  }
  if (!image) return null
  return toPhoto(image, look)
}

// 생성 결과(또는 기본 모델 사진) → 화면에서 쓰는 모양(원본 · 아바타 비율로 자른 사진 · 얼굴 · 배경 가장자리)
// 스튜디오 배경과 다른 픽셀이 있는 영역 = 사람(머리끝~발끝). 작은 크기로 줄여 찾는다.
function personBox(asset) {
  const h = 240
  const w = Math.max(1, Math.round((asset.naturalWidth * h) / asset.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(asset, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  let top = h
  let bottom = -1
  const lefts = []
  const rights = []
  const centers = []
  for (let y = 0; y < h; y++) {
    // 배경은 위아래로 밝기가 달라서(그라데이션) 줄마다 양 끝 픽셀을 그 줄의 배경색으로 삼는다
    const row = y * w * 4
    const end = row + (w - 1) * 4
    const bg = [0, 1, 2].map((c) => (data[row + c] + data[row + 4 + c] + data[end + c] + data[end - 4 + c]) / 4)
    let count = 0
    let first = -1
    let last = -1
    for (let x = 0; x < w; x++) {
      const p = row + x * 4
      if (Math.abs(data[p] - bg[0]) + Math.abs(data[p + 1] - bg[1]) + Math.abs(data[p + 2] - bg[2]) > 45) {
        count++
        if (first < 0) first = x
        last = x
      }
    }
    if (count > Math.max(1, w * 0.01)) {
      if (y < top) top = y
      bottom = y
      lefts.push(first)
      rights.push(last)
      centers.push([y, (first + last) / 2])
    }
  }
  if (bottom <= top) return null
  // 좌우 끝은 줄마다 값의 하위 · 상위 10%를 써서 그림자 · 잡티를 무시한다
  const pick = (list, q) => [...list].sort((m, n) => m - n)[Math.floor((list.length - 1) * q)]
  const left = pick(lefts, 0.1)
  const right = pick(rights, 0.9)
  const k = asset.naturalHeight / h
  // 머리 가운데(위쪽 12% 줄의 중심 평균): 사진을 사람 가운데에 맞춰 자르는 기준
  const span = bottom - top + 1
  const head = centers.filter(([y]) => y < top + span * 0.12).map(([, c]) => c)
  const centerX = head.length ? head.reduce((sum, c) => sum + c, 0) / head.length : (left + right) / 2
  return { x: left * k, y: top * k, width: (right - left + 1) * k, height: span * k, centerX: centerX * k }
}

// 투명 배경을 그대로 두고 자르기(PNG)
async function cropAlpha(src, x, y, width, height) {
  const image = await loadImage(src)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  canvas.getContext('2d').drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}

// cutout: 배경을 지운 같은 크기의 PNG(있으면 키 눈금 화면의 사람만 오린 사진에 쓴다)
async function toPhoto(image, look, cutout = null) {
  const asset = await loadImage(image)
  const height = asset.naturalHeight
  const width = asset.naturalWidth
  const frame = Math.min(width, height * AVATAR_VIEWBOX.width / avatarHeight(look))
  const box = personBox(asset)
  // body: 머리끝부터 발끝까지 딱 맞게 자른 사진(키 눈금 화면에서 높이를 눈금에 맞춘다)
  // 머리 가운데를 기준으로 좌우를 같게 잘라 사람이 칸 가운데에 오게 한다(부위 표시 · 눈금이 가운데 기준)
  const half = box ? Math.max(box.centerX - box.x, box.x + box.width - box.centerX) * 1.15 : 0
  const bodyX = box ? Math.max(0, box.centerX - half) : 0
  const bodyW = box ? Math.min(width - bodyX, half * 2) : 0
  const body = box && box.height > height * 0.5
    ? {
        src: cutout ? await cropAlpha(cutout, bodyX, box.y, bodyW, box.height) : crop(asset, bodyX, box.y, bodyW, box.height),
        aspect: bodyW / box.height,
        cutout: Boolean(cutout),
      }
    : null
  return {
    body,
    full: image,
    edges: [studioEdge(asset, 0), studioEdge(asset, width - 8)],
    display: crop(asset, (width - frame) / 2, 0, frame, height),
    // 얼굴과 어깨가 들어오는 세로형 증명사진 구도(상반신 판 · 얼굴 참조에 쓴다)
    face: crop(asset, width * 0.3, height * 0.06, width * 0.4, height * 0.24),
  }
}

async function garmentBoard(references) {
  const assets = await Promise.all(references.map(async (item) => {
    if (!item.imageUrl) return loadImage(await garmentSampleSource(item))
    const response = await fetch(item.imageUrl)
    if (!response.ok) throw new Error('GARMENT_PHOTO')
    const url = URL.createObjectURL(await response.blob())
    try {
      return await loadImage(url)
    } finally {
      URL.revokeObjectURL(url)
    }
  }))
  const cell = 360
  const canvas = document.createElement('canvas')
  canvas.width = cell * Math.min(assets.length, 2)
  canvas.height = cell * Math.ceil(assets.length / 2)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  assets.forEach((asset, index) => {
    const scale = (cell - 32) / Math.max(asset.naturalWidth, asset.naturalHeight)
    const w = asset.naturalWidth * scale
    const h = asset.naturalHeight * scale
    ctx.drawImage(asset, index % 2 * cell + (cell - w) / 2, Math.floor(index / 2) * cell + (cell - h) / 2, w, h)
  })
  return canvas.toDataURL('image/jpeg', 0.94)
}

// PHOTO_STYLE: 생성 문구(fashn-preview.mjs)를 바꾸면 올린다. 예전 문구로 만든 사진은 새 사진이 생길 때까지 다시 쓰지 않는다.
const PHOTO_STYLE = 'look-2'
const photoKey = (lookKey, outfitKey, referencesKey) => renderKey([lookKey, outfitKey, referencesKey, PHOTO_STYLE])
const baseReferences = renderKey([])
const storageName = 'fitme-avatar-photos-v1'

async function photoStorageKey(key) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return new URL(`/__fitme/cached-avatar/${hex}`, location.origin)
}

const latestKey = (lookKey) => `latest:${PHOTO_STYLE}:${lookKey}`

// 지금까지 옷을 입혀 본 코디 목록(어떤 코디인지 + 사진 자리). 똑같은 코디 사진이 없어도
// 이미 만든 사진 중 옷 모양 · 색이 사실상 같은 코디 사진을 바로 보여 준다(새로 만들 때까지 기다리지 않게).
const indexKey = `dressed-index:${PHOTO_STYLE}`
let dressedIndex
function loadDressedIndex() {
  dressedIndex ??= (async () => {
    try {
      const cache = await caches.open(storageName)
      const response = await cache.match(await photoStorageKey(indexKey))
      return response ? await response.json() : []
    } catch {
      return []
    }
  })()
  return dressedIndex
}
async function saveDressedIndex(list) {
  try {
    const cache = await caches.open(storageName)
    await cache.put(await photoStorageKey(indexKey), Response.json(list))
  } catch {
    // 목록을 못 남겨도 사진 자체는 그대로 쓴다
  }
}
async function rememberDressed(outfitKey, key) {
  if (!outfitKey || outfitKey === BASE) return
  const list = await loadDressedIndex()
  if (list.some((entry) => entry.key === key)) return
  list.push({ outfit: outfitKey, key })
  if (list.length > 200) list.splice(0, list.length - 200)
  await saveDressedIndex(list)
}

function hexDistance(a, b) {
  const rgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')
    if (!m) return null
    const n = parseInt(m[1], 16)
    return [n >> 16, (n >> 8) & 255, n & 255]
  }
  const x = rgb(a)
  const y = rgb(b)
  if (!x || !y) return a === b ? 0 : 999
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

// 두 코디가 얼마나 비슷한지: 자리(상의 · 하의 · 신발 · 아우터)마다 같은 모양이면 +3, 색이 가까우면 +2까지.
// same = 모든 자리의 모양이 같고 색도 거의 같음(이 코디 사진으로 봐도 되는 수준).
function closeness(target, other) {
  let score = 0
  let matched = 0
  let slots = 0
  let same = true
  for (const slot of new Set([...Object.keys(target), ...Object.keys(other)])) {
    const a = target[slot]
    const b = other[slot]
    if (!a && !b) continue
    if (a) slots++
    const shape = (t) => (t && typeof t === 'object' ? `${t.kind}|${Boolean(t.denim)}|${t.long ?? ''}` : JSON.stringify(t))
    if (!a || !b || shape(a) !== shape(b)) {
      same = false
      score -= a && b ? 3 : 1
      continue
    }
    matched++
    const distance = typeof a === 'object' ? hexDistance(a.color, b.color) : 0
    if (distance > 45) same = false
    score += 3 + Math.max(0, 2 - distance / 60)
  }
  return { score, same, enough: slots > 0 && matched * 2 >= slots }
}

async function loadSimilarPhoto(outfitKey) {
  if (outfitKey === BASE) return null
  const list = await loadDressedIndex()
  const target = JSON.parse(outfitKey)
  const ranked = list
    .map((entry) => ({ entry, ...closeness(target, JSON.parse(entry.outfit)) }))
    // 옷 모양이 모두 같고 색도 거의 같은 코디만 대신 쓴다(다른 옷이 입혀진 사진은 보여 주지 않는다)
    .filter((item) => item.same)
    .sort((a, b) => b.score - a.score)
  for (const item of ranked) {
    const image = await loadSavedPhoto(item.entry.key)
    if (image) return { image, same: item.same }
  }
  return null
}

// 예전에 만든 사진도 다시 쓸 수 있게, 불러온 사진은 그 아바타의 "최근 실사 이미지"가 없을 때 채워 둔다.
async function rememberLatest(lookKey, image) {
  if (latestByLook.has(lookKey)) return
  latestByLook.set(lookKey, image)
  try {
    const cache = await caches.open(storageName)
    const target = await photoStorageKey(latestKey(lookKey))
    if (!(await cache.match(target))) await cache.put(target, Response.json(image))
  } catch {
    // Browser storage can be unavailable. Keep using the in-memory cache.
  }
}

async function loadSavedPhoto(key) {
  if (readyPhotos.has(key)) return readyPhotos.get(key)
  try {
    const cache = await caches.open(storageName)
    const response = await cache.match(await photoStorageKey(key))
    if (response) {
      const image = await response.json()
      readyPhotos.set(key, image)
      rememberLatest(JSON.parse(key)[0], image)
      rememberDressed(JSON.parse(key)[1], key)
      return image
    }
  } catch {
    // Browser storage can be unavailable. Keep using the in-memory cache.
  }
  return null
}

async function loadLatestPhoto(lookKey) {
  if (latestByLook.has(lookKey)) return latestByLook.get(lookKey)
  try {
    const cache = await caches.open(storageName)
    const response = await cache.match(await photoStorageKey(latestKey(lookKey)))
    if (response) {
      const image = await response.json()
      latestByLook.set(lookKey, image)
      return image
    }
  } catch {
    // Browser storage can be unavailable. Keep using the in-memory cache.
  }
  return null
}

async function savePhoto(key, image) {
  if (!image) return null
  readyPhotos.set(key, image)
  const lookKey = JSON.parse(key)[0]
  latestByLook.set(lookKey, image)
  try {
    const cache = await caches.open(storageName)
    await cache.put(await photoStorageKey(key), Response.json(image))
    await cache.put(await photoStorageKey(latestKey(lookKey)), Response.json(image))
    // 만든 사진은 계속 다시 쓴다. 저장 공간이 아주 커질 때만 오래된 것부터 지운다.
    const requests = await cache.keys()
    await Promise.all(requests.slice(0, Math.max(0, requests.length - 600)).map((request) => cache.delete(request)))
  } catch {
    // A storage failure must not discard an image that was already generated.
  }
  return image
}

// 기본 모델 사진(scripts/fashn-model.mjs로 만든 사진). 있으면 이 사진이 기본 실사 아바타가 되고, 코디 사진도 이 사람에게 입힌다.
// 기본 모델 사진은 한 번만 받아 화면용 크기(세로 1800px)로 줄여 둔다. 머리 색은 아바타 값(hairColor)대로 브라우저에서 칠한다(hairTint.js).
let modelSource
function modelBase() {
  modelSource ??= fetch(MODEL_ROUTE)
    .then((response) => (response.ok ? response.json() : null))
    .then(async (data) => {
      if (!data?.image) return null
      const image = await loadImage(data.image)
      const scale = Math.min(1, 1800 / image.naturalHeight)
      return crop(image, 0, 0, image.naturalWidth, image.naturalHeight, scale)
    })
    .catch(() => null)
  return modelSource
}

const models = new Map()
// 화면을 옮겨도 바로 꺼내 쓰도록 다 만든 모델 사진을 따로 들고 있는다(기다리는 동안 예전 그림이 비치지 않게)
const readyModels = new Map()
let lastModel = null
let noModel = false
// 모델 사진에 입힐 아바타 값: 머리 색 · 피부톤 · 얼굴형(브라우저에서 바로 반영, photoStyle.js)
const styleOf = (look) => ({
  hairHex: HAIR_HEX[look.hairColor] ?? HAIR_HEX.BLACK,
  skinHex: SKIN_HEX[look.skinTone] ?? null,
  faceShape: look.faceShape ?? 'OVAL',
  glasses: look.glasses ?? 'NONE',
  glassesHex: FRAME_HEX[look.glassesColor] ?? FRAME_HEX.BLACK,
})
const modelKeyOf = (lookKey) => {
  const look = JSON.parse(lookKey)
  const style = styleOf(look)
  return `${style.hairHex}|${style.skinHex}|${style.faceShape}|${style.glasses}|${style.glassesHex}|${avatarHeight(look)}`
}
function modelPhoto(lookKey) {
  const look = JSON.parse(lookKey)
  const key = modelKeyOf(lookKey)
  if (!models.has(key)) {
    models.set(key, modelBase()
      .then(async (src) => {
        if (!src) {
          noModel = true
          return null
        }
        const styled = await stylePhoto(src, styleOf(look)).catch(() => ({ src, cutout: null }))
        return { ...(await toPhoto(styled.src, look, styled.cutout)), model: true }
      })
      .catch(() => null)
      .then((value) => {
        readyModels.set(key, value)
        if (value) lastModel = value
        return value
      }))
  }
  return models.get(key)
}

// 머리 색을 칠하기 전 원래 사진(키마다). 칠하는 동안 먼저 보여 준다.
const plainModels = new Map()
function plainModelPhoto(lookKey) {
  const look = JSON.parse(lookKey)
  const key = String(avatarHeight(look))
  if (!plainModels.has(key)) {
    plainModels.set(key, modelBase()
      .then(async (src) => (src ? { ...(await toPhoto(src, look)), model: true } : null))
      .catch(() => null)
      .then((value) => {
        if (value && !lastModel) lastModel = value
        return value
      }))
  }
  return plainModels.get(key)
}

// 앱이 켜질 때 모델 사진과 머리카락 영역을 미리 준비해 둔다(개발 서버에서만)
export function warmRealisticAvatar() {
  if (!import.meta.env.DEV) return
  modelBase().then((src) => (src ? prepareStyle(src) : null)).catch(() => {})
}

// 사진이 없다고 이미 확인한 조합: 다시 열 때 기다리지 않고 바로 그림을 보여 준다
const missing = new Set()

async function photo(lookKey, outfitKey, referencesKey) {
  const look = JSON.parse(lookKey)
  const key = photoKey(lookKey, outfitKey, referencesKey)
  const saved = await loadSavedPhoto(key)
  if (saved) return saved

  const model = await modelPhoto(lookKey)
  const baseKey = photoKey(lookKey, BASE, baseReferences)
  const base = model ?? await cachedJob(portraits, lookKey, async () => (
    await loadSavedPhoto(baseKey) ?? await savePhoto(baseKey, await generate(BASE_OUTFIT, look))
  ))
  if (!base || outfitKey === BASE) return base

  const references = JSON.parse(referencesKey)
  // 기본 모델 사진이 있으면 그 사람에게 옷 사진을 바로 입힌다(얼굴 · 머리 · 몸이 모델 그대로 유지된다)
  if (model && references.length) {
    const shared = photoKey(MODEL_LOOK, outfitKey, referencesKey)
    const sharedStyled = photoKey(MODEL_LOOK, outfitKey, baseReferences)
    const ready = await loadSavedPhoto(shared)
    if (ready) return ready
    return cachedJob(outfits, key, async () => {
      const dressed = await savePhoto(key, await requestPhoto({ person: model.full, garment: await garmentBoard(references) }, look))
      if (dressed) {
        // 투표 후보 · 저장한 코디처럼 옷 사진 목록 없이 같은 코디를 그리는 화면에서도, 다른 계정에서도 이 사진을 다시 쓴다
        await savePhoto(photoKey(lookKey, outfitKey, baseReferences), dressed)
        await savePhoto(shared, dressed)
        await savePhoto(sharedStyled, dressed)
        rememberDressed(outfitKey, sharedStyled)
      }
      return dressed
    })
  }
  const styledKey = photoKey(lookKey, outfitKey, baseReferences)
  const styled = await cachedJob(outfits, styledKey, async () => (
    await loadSavedPhoto(styledKey) ?? await savePhoto(styledKey, await generate(JSON.parse(outfitKey), look, base.face))
  ))
  if (!styled || !references.length) return styled

  return cachedJob(outfits, key, async () => (
    savePhoto(key, await requestPhoto({ person: styled.full, garment: await garmentBoard(references) }, look))
  ))
}

// reuseLatest: 이 착장 사진이 아직 없으면 같은 아바타로 가장 최근에 만든 실사 이미지를 대신 보여 준다
// (코디 준비 ②처럼 "내 몸"을 보여 주는 화면용. 새로 만들지는 않는다).
// autoGenerate: 이 코디 사진이 없고 기본 모델 사진이 있으면 화면을 열 때 한 번 자동으로 입힌다(코디 결과의 BEST). 같은 코디는 다시 만들지 않는다.
// 자동 생성은 같은 코디(조합)마다 이 브라우저에서 한 번만 시도한다. 새로고침해도 기억해서, 실패한 조합을 계속 다시 만들며 한도 · 크레딧을 쓰지 않게 한다.
const AUTO_KEY = 'fitme-auto-generated-v1'
const shortHash = (text) => {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
const autoTried = {
  read() {
    try {
      return new Set(JSON.parse(localStorage.getItem(AUTO_KEY) ?? '[]'))
    } catch {
      return new Set()
    }
  },
  has(key) {
    return this.read().has(shortHash(key))
  },
  add(key) {
    try {
      const set = this.read()
      set.add(shortHash(key))
      localStorage.setItem(AUTO_KEY, JSON.stringify([...set].slice(-200)))
    } catch {
      // 저장이 안 되면 이번 화면에서만 한 번
    }
  },
}
export function useRealisticAvatar(outfit, look, garmentReferences, { reuseLatest = false, autoGenerate = false } = {}) {
  const lookKey = renderKey(normalizeLook(look ?? {}))
  const outfitKey = renderKey(outfit ?? {})
  const referencesKey = renderKey(garmentReferences ?? [])
  const key = photoKey(lookKey, outfitKey, referencesKey)
  const styledKey = photoKey(lookKey, outfitKey, baseReferences)
  const [result, setResult] = useState(null)
  const [cached, setCached] = useState(null)
  const [checking, setChecking] = useState(() => import.meta.env.DEV && !missing.has(key) && !readyPhotos.has(key))
  // 기본 옷차림 화면(내 아바타 · 코디 준비 ②)과 내 몸 · 얼굴을 보여 주는 화면(reuseLatest: 아바타 시작 · 확인 · 편집기 · 완성)은
  // 기본 모델 사진이 있으면 그것을 보여 준다. 부위 표시 화면은 reuseLatest를 끄므로 그림 그대로다.
  const isBase = outfitKey === BASE || reuseLatest
  const modelKey = modelKeyOf(lookKey)
  // undefined = 아직 모름(잠깐 빈 판), null = 모델 사진 없음(그림), 객체 = 모델 사진
  const [model, setModel] = useState(() => (readyModels.has(modelKey) ? readyModels.get(modelKey) : noModel ? null : lastModel ?? undefined))
  const image = readyPhotos.get(key)
  const available = import.meta.env.DEV

  useEffect(() => {
    if (!available) return undefined
    let active = true
    if (readyModels.has(modelKey)) setModel(readyModels.get(modelKey))
    // 머리 색 · 키를 바꾸는 동안에는 새 사진이 준비될 때까지 지금 사진을 그대로 둔다.
    // 처음이라 보여 줄 사진이 없으면 머리 색을 칠하기 전 원래 사진부터 보여 준다.
    else {
      plainModelPhoto(lookKey).then((value) => { if (active) setModel((last) => (last === undefined ? value : last)) })
      modelPhoto(lookKey).then((value) => { if (active) setModel(value) })
    }
    return () => { active = false }
  }, [available, lookKey, modelKey])

  useEffect(() => {
    if (!available || image) return undefined
    let active = true
    Promise.all([
      loadSavedPhoto(key),
      loadSavedPhoto(styledKey),
      loadSavedPhoto(photoKey(MODEL_LOOK, outfitKey, referencesKey)),
      loadSavedPhoto(photoKey(MODEL_LOOK, outfitKey, baseReferences)),
      reuseLatest ? loadLatestPhoto(lookKey) : null,
    ]).then(async ([exact, styled, shared, sharedStyled, latest]) => {
      const found = exact ?? styled ?? shared ?? sharedStyled ?? latest
      // 이 코디 사진이 없으면 이미 만든 사진 중 가장 비슷한 코디를 바로 쓴다
      const similar = found || reuseLatest ? null : await loadSimilarPhoto(outfitKey)
      if (active) {
        if (found) setCached({ key, image: found })
        else if (similar) setCached({ key, image: similar.image, similar: !similar.same })
        else setCached({ key, image: null })
        if (!found && !similar) missing.add(key)
        setChecking(false)
      }
    })
    return () => { active = false }
  }, [available, image, key, styledKey, reuseLatest, lookKey, outfitKey, referencesKey])

  const current = result?.key === key ? result : null
  useEffect(() => {
    if (!autoGenerate || !available || image || checking || !model || autoTried.has(key)) return
    if (readyPhotos.get(styledKey) || (cached?.key === key && cached.image && !cached.similar)) return
    autoTried.add(key)
    generateOnClick()
  })
  async function generateOnClick() {
    if (!available || image || current?.pending) return
    setResult({ key, pending: true })
    try {
      availability ??= fetch(ROUTE).then((response) => response.ok && response.json()).then((data) => Boolean(data?.enabled))
      if (!(await availability)) throw new Error('NOT_CONFIGURED')
      const generated = await photo(lookKey, outfitKey, referencesKey)
      setResult((last) => last?.key === key ? { key, failed: !generated } : last)
    } catch (error) {
      setResult((last) => last?.key === key ? { key, failed: true, reason: error.message } : last)
    }
  }

  const shownModel = isBase ? model : null
  const own = shownModel ?? image ?? readyPhotos.get(styledKey) ?? (cached?.key === key ? cached.image : null) ?? (reuseLatest ? latestByLook.get(lookKey) : null)
  // 이 코디의 실사 사진이 아직 없으면 기본 모델 사진을 대신 보여 준다(코디 결과 · 투표 후보 · 저장한 코디 · 구매 고민 등 모든 화면)
  const fallback = !own && !checking && model ? model : null
  const cachedHit = cached?.key === key && cached.image
  const similar = Boolean(!image && !shownModel && !readyPhotos.get(styledKey) && cachedHit && cached.similar)
  const shown = own ?? fallback
  // 처음 한 번 사진이 있는지 확인하는 아주 짧은 동안은 그림 대신 빈 판을 보여 준다(예전 그림이 비쳤다가 바뀌지 않게)
  const loading = available && !shown && (model === undefined || checking)
  return {
    image: shown ?? null,
    loading,
    fallback: Boolean(fallback),
    exact: Boolean(shownModel || image || readyPhotos.get(styledKey) || (cachedHit && !cached.similar)),
    similar,
    checking: checking && !image,
    available,
    pending: Boolean(current?.pending),
    failed: Boolean(current?.failed),
    reason: current?.reason,
    generateOnClick,
  }
}
