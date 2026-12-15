import atlasUrl from './garment-photo-atlas.png'

const typeCells = {
  TEE: 0, LONGTEE: 1, SHIRT: 2, KNIT: 3, HOODIE: 4,
  DENIM: 5, SLACKS: 6, SLIM: 6, SHORTS: 7, SKIRT: 8,
  JACKET: 9, COAT: 10, PADDING: 11, LONG_PADDING: 11, DRESS: 12,
  SNEAKERS: 13, RUNNING: 13, LOAFERS: 14, BOOTS: 15,
}
const slotCells = { TOP: 0, BOTTOM: 6, OUTER: 9, ONEPIECE: 12, SHOES: 13 }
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
  const width = image.naturalWidth / 4
  const height = image.naturalHeight / 4
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 288
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, (cell % 4) * width, Math.floor(cell / 4) * height, width, height, 0, 0, 288, 288)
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

