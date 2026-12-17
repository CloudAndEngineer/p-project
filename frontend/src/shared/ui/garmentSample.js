import atlasUrl from './garment-photo-atlas.png'

// 종류 → 견본 칸. atlas는 5열 × 5행, 종류마다 한 칸(25칸). 칸 순서는 quick.js 목록 순서와 같다.
// 2026-12-17: 사용자 견본 사진 25장(배경 제거 · 회색 · 촬영 글자 제거)으로 바꿨다.
const ATLAS_COLS = 5
const typeCells = {
  TEE: 0, LONGTEE: 1, SHORT_SHIRT: 2, SHIRT: 3, KNIT: 4, HOODIE: 5,
  DENIM: 6, SLACKS: 7, COTTON: 8, TRAINING: 9, SHORTS: 10, LONG_SKIRT: 11, SHORT_SKIRT: 12,
  JACKET: 13, CARDIGAN: 14, COAT: 15, PADDING: 16, LONG_PADDING: 17, SUMMER_DRESS: 18, WINTER_DRESS: 19,
  SNEAKERS: 20, RUNNING: 21, LOAFERS: 22, BOOTS: 23, RAIN_BOOTS: 24,
}
// 종류 코드가 없을 때 큰 분류의 대표 칸
const slotCells = { TOP: 0, BOTTOM: 7, OUTER: 13, ONEPIECE: 18, SHOES: 20 }
const samples = new Map()
let atlas

function loadAtlas() {
  atlas ??= new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = atlasUrl
  })
  return atlas
}

async function renderSample(cell, color) {
  const image = await loadAtlas()
  const width = image.naturalWidth / ATLAS_COLS
  const height = image.naturalHeight / ATLAS_COLS
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 288
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, (cell % ATLAS_COLS) * width, Math.floor(cell / ATLAS_COLS) * height, width, height, 0, 0, 288, 288)
  const imageData = ctx.getImageData(0, 0, 288, 288)
  const pixels = imageData.data
  const channels = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16))
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue
    // Preserve the photographed weave, folds and lighting while changing the fabric color.
    const light = (pixels[i] - 155) / 115
    channels.forEach((channel, k) => {
      pixels[i + k] = channel + light * (light < 0 ? channel * 0.7 : (255 - channel) * 0.55 + 12)
    })
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas.toDataURL('image/png')
}

export function sampleParts({ type, slot, color }) {
  const cell = typeCells[type] ?? slotCells[slot] ?? 0
  const hex = /^#[a-f0-9]{6}$/i.test(color ?? '') ? color.toLowerCase() : '#a3a3a3'
  return { cell, hex, key: cell + hex }
}

export function garmentSampleSource(options) {
  const { cell, hex, key } = sampleParts(options)
  if (!samples.has(key)) {
    samples.set(key, renderSample(cell, hex).catch((error) => {
      samples.delete(key)
      throw error
    }))
  }
  return samples.get(key)
}

