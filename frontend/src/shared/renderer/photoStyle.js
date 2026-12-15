// 실사 모델 사진을 아바타 값대로 브라우저 안에서 다듬는다(FASHN 생성 없음, 크레딧 없음).
// - 머리 색: 머리카락 영역의 색상만 바꾸고 명암 · 결은 원래 사진을 따른다
// - 피부톤: 얼굴 · 몸 피부 영역을 고른 호수 색 쪽으로 옮긴다(명암 · 질감은 그대로)
// - 얼굴형: 얼굴 랜드마크(턱선 · 광대 · 턱끝)를 기준으로 사진 보정 앱처럼 살짝 늘이거나 좁힌다
// 영역 찾기(MediaPipe 셀피 분할: 1 머리카락 · 2 몸 피부 · 3 얼굴 피부)와 랜드마크는 사진마다 한 번만 한다.
import { FACE_MODEL, SEG_MODEL, fileset, loader } from '../vision/mediapipe.js'
import { drawGlasses, eyesFromLandmarks } from './glasses.js'

const segmenter = loader('photo-style-seg', (m) =>
  m.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: SEG_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true }),
)
const landmarker = loader('photo-style-face', (m) =>
  m.FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1 }),
)

const BACKGROUND = 0
const HAIR = 1
const BODY_SKIN = 2
const FACE_SKIN = 3
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const hexRgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function rgbHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function hslRgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const f = (t) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

// 가로 · 세로 상자 흐림을 두 번: 영역 경계를 부드럽게
function feather(mask, w, h, r) {
  let a = mask
  for (let pass = 0; pass < 2; pass++) {
    const tmp = new Float32Array(a.length)
    for (let y = 0; y < h; y++) {
      let acc = 0
      const row = y * w
      for (let x = -r; x < w; x++) {
        if (x + r < w) acc += a[row + x + r]
        if (x - r - 1 >= 0) acc -= a[row + x - r - 1]
        if (x >= 0) tmp[row + x] = acc / (2 * r + 1)
      }
    }
    const out = new Float32Array(a.length)
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let y = -r; y < h; y++) {
        if (y + r < h) acc += tmp[(y + r) * w + x]
        if (y - r - 1 >= 0) acc -= tmp[(y - r - 1) * w + x]
        if (y >= 0) out[y * w + x] = acc / (2 * r + 1)
      }
    }
    a = out
  }
  return a
}

// 사진 하나의 분석 결과(영역 · 평균 색 · 얼굴 랜드마크). src마다 한 번만 계산한다.
const analyses = new Map()
function analyze(src) {
  if (!analyses.has(src)) {
    analyses.set(src, (async () => {
      const image = await loadImage(src)
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const { width, height } = canvas
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0)
      const pixels = ctx.getImageData(0, 0, width, height)
      const result = (await segmenter()).segment(canvas)
      const r = Math.max(2, Math.round(height / 450))
      const hair = feather(result.confidenceMasks[HAIR].getAsFloat32Array().slice(), width, height, r)
      const bodySkin = result.confidenceMasks[BODY_SKIN].getAsFloat32Array().slice()
      const faceSkin = result.confidenceMasks[FACE_SKIN].getAsFloat32Array().slice()
      // 사람 영역(배경이 아닌 곳): 키 눈금 화면에서 사람만 오려 보여 줄 때 쓴다
      const background = result.confidenceMasks[BACKGROUND].getAsFloat32Array()
      const person = new Float32Array(background.length)
      for (let i = 0; i < person.length; i++) person[i] = 1 - background[i]
      result.close?.()
      const skin = new Float32Array(bodySkin.length)
      for (let i = 0; i < skin.length; i++) skin[i] = Math.max(bodySkin[i], faceSkin[i])
      const skinSoft = feather(skin, width, height, r)
      // 평균: 머리카락 밝기, 머리 둘레 밝기, 얼굴 피부 색
      let hairSum = 0, hairCount = 0, edgeSum = 0, edgeCount = 0
      const skinSum = [0, 0, 0]
      let skinCount = 0
      const d = pixels.data
      for (let i = 0; i < hair.length; i++) {
        const p = i * 4
        const l = lum(d[p], d[p + 1], d[p + 2])
        if (hair[i] > 0.7) { hairSum += l; hairCount++ } else if (hair[i] > 0.03 && hair[i] < 0.3) { edgeSum += l; edgeCount++ }
        if (faceSkin[i] > 0.8) { skinSum[0] += d[p]; skinSum[1] += d[p + 1]; skinSum[2] += d[p + 2]; skinCount++ }
      }
      // 얼굴 랜드마크: 전신 사진에서는 얼굴이 작아 바로 못 찾는다 → 얼굴 피부 영역 둘레를 잘라 찾고 원래 좌표로 되돌린다
      let face = null
      try {
        const detector = await landmarker()
        const toFace = (lm, x0, y0, w0, h0) => lm.map((point) => [x0 + point.x * w0, y0 + point.y * h0])
        let lm = detector.detect(canvas).faceLandmarks?.[0]
        if (lm) face = toFace(lm, 0, 0, width, height)
        else {
          let minX = width, minY = height, maxX = -1, maxY = -1
          for (let y = 0; y < height; y += 2) {
            for (let x = 0; x < width; x += 2) {
              if (faceSkin[y * width + x] < 0.5) continue
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
            }
          }
          if (maxX > minX && maxY > minY) {
            // 얼굴 둘레를 넉넉히(머리 · 턱 포함) 정사각형으로 잘라 찾는다
            const size = Math.max(maxX - minX, maxY - minY) * 2
            const cx = (minX + maxX) / 2
            const cy = (minY + maxY) / 2
            const x0 = Math.max(0, Math.round(cx - size / 2))
            const y0 = Math.max(0, Math.round(cy - size / 2))
            const w0 = Math.min(width - x0, Math.round(size))
            const h0 = Math.min(height - y0, Math.round(size))
            const crop = document.createElement('canvas')
            crop.width = Math.min(512, w0)
            crop.height = Math.round((crop.width * h0) / w0)
            crop.getContext('2d').drawImage(canvas, x0, y0, w0, h0, 0, 0, crop.width, crop.height)
            lm = detector.detect(crop).faceLandmarks?.[0]
            if (lm) face = toFace(lm, x0, y0, w0, h0)
          }
        }
      } catch {
        face = null
      }
      return {
        width, height, pixels, hair, skin: skinSoft, face, person: feather(person, width, height, Math.max(1, Math.round(r / 2))),
        hairMean: hairCount ? hairSum / hairCount : 60,
        around: edgeCount ? edgeSum / edgeCount : 200,
        skinMean: skinCount ? skinSum.map((v) => v / skinCount) : null,
      }
    })().catch((error) => {
      analyses.delete(src)
      throw error
    }))
  }
  return analyses.get(src)
}

// 앱이 켜질 때 미리 분석해 둔다(첫 변경이 바로 되도록)
export const prepareStyle = (src) => analyze(src).catch(() => null)

function recolorSkin(d, a, hex) {
  if (!a.skinMean) return
  const target = hexRgb(hex)
  // 호수 색과 지금 피부 평균의 차이만큼 옮긴다(명암 · 질감은 그대로). 너무 세지 않게 70%만.
  const delta = target.map((v, c) => (v - a.skinMean[c]) * 0.7)
  if (Math.abs(delta[0]) + Math.abs(delta[1]) + Math.abs(delta[2]) < 6) return
  for (let i = 0; i < a.skin.length; i++) {
    const w = smooth(0.1, 0.8, a.skin[i]) * (1 - smooth(0.2, 0.6, a.hair[i]))
    if (w < 0.01) continue
    const p = i * 4
    d[p] += delta[0] * w
    d[p + 1] += delta[1] * w
    d[p + 2] += delta[2] * w
  }
}

function recolorHair(d, a, hex) {
  const [th, ts, tl] = rgbHsl(...hexRgb(hex))
  const m = a.hairMean / 255
  const shift = (tl - m) * 0.8
  const sat = Math.min(0.75, ts * 0.85)
  const darkHair = a.around - a.hairMean > 25
  for (let i = 0; i < a.hair.length; i++) {
    const raw = a.hair[i]
    if (raw < 0.05) continue
    const p = i * 4
    const L = lum(d[p], d[p + 1], d[p + 2])
    let w = smooth(0.05, 0.75, raw)
    if (darkHair && raw < 0.9) {
      // 피부 · 배경 쪽으로 번지지 않게: 둘레 밝기에 가까울수록 덜 칠한다
      const hairness = Math.min(1, Math.max(0, (a.around - L) / (a.around - a.hairMean)))
      w *= raw > 0.6 ? 0.25 + 0.75 * hairness : hairness
    }
    if (w < 0.01) continue
    const l0 = L / 255
    const s0 = sat * (1 - 0.6 * smooth(0.55, 0.9, l0))
    const l1 = Math.min(0.95, Math.max(0.02, l0 + shift * (0.55 + 0.45 * Math.min(1, l0 / Math.max(0.05, m)))))
    const [r, g, b] = hslRgb(th, s0, l1)
    const k = 0.95 * w
    d[p] = d[p] * (1 - k) + r * k
    d[p + 1] = d[p + 1] * (1 - k) + g * k
    d[p + 2] = d[p + 2] * (1 - k) + b * k
  }
}

// 얼굴형별 보정량: cheek(광대 높이 폭) · jaw(턱선 폭) · chin(턱끝 세로). 계란형이 기준(모델 사진 그대로).
const FACE_WARP = {
  OVAL: null,
  ROUND: { cheek: 0.05, jaw: 0.07, chin: -0.04 },
  SQUARE: { cheek: 0.015, jaw: 0.09, chin: -0.02 },
  LONG: { cheek: -0.035, jaw: -0.03, chin: 0.07 },
  INVERTED_TRIANGLE: { cheek: 0.03, jaw: -0.08, chin: 0.03 },
}

function warpFace(src, a, shape) {
  const amount = FACE_WARP[shape]
  if (!amount || !a.face) return src
  const f = a.face
  const left = f[234]
  const right = f[454]
  const cx = (left[0] + right[0]) / 2
  const faceW = right[0] - left[0]
  const eyeY = f[168][1]
  const chinY = f[152][1]
  const jawY = (f[172][1] + f[397][1]) / 2
  const span = chinY - eyeY
  if (faceW < 10 || span < 10) return src
  const cheekY = (eyeY + jawY) / 2
  const gauss = (y, c, s) => Math.exp(-(((y - c) / s) ** 2))
  const { width, height } = a
  const x0 = Math.max(0, Math.floor(cx - faceW * 0.95))
  const x1 = Math.min(width - 1, Math.ceil(cx + faceW * 0.95))
  const y0 = Math.max(0, Math.floor(eyeY - span * 0.6))
  const y1 = Math.min(height - 1, Math.ceil(chinY + span * 0.7))
  const out = new Uint8ClampedArray(src)
  for (let y = y0; y <= y1; y++) {
    // 세로: 눈높이 아래를 턱끝 쪽으로 늘이거나 줄이고, 목 아래에서는 원래대로 돌아온다
    const wy = 1 - smooth(chinY + span * 0.15, chinY + span * 0.65, y)
    const dy = y > eyeY ? -(y - eyeY) * amount.chin * wy : 0
    // 가로: 광대 · 턱선 높이에서 폭을 바꾼다
    const sx = 1 + amount.cheek * gauss(y, cheekY, span * 0.45) + amount.jaw * gauss(y, jawY + span * 0.05, span * 0.35)
    for (let x = x0; x <= x1; x++) {
      const dist = Math.abs(x - cx)
      const wx = 1 - smooth(faceW * 0.5, faceW * 0.95, dist)
      if (wx <= 0) continue
      const sxEff = 1 + (sx - 1) * wx
      const srcX = cx + (x - cx) / sxEff
      const srcY = y + dy * wx
      const ix = Math.floor(srcX)
      const iy = Math.floor(srcY)
      if (ix < 0 || iy < 0 || ix >= width - 1 || iy >= height - 1) continue
      const fx = srcX - ix
      const fy = srcY - iy
      const p00 = (iy * width + ix) * 4
      const p10 = p00 + 4
      const p01 = p00 + width * 4
      const p11 = p01 + 4
      const q = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        out[q + c] = (src[p00 + c] * (1 - fx) + src[p10 + c] * fx) * (1 - fy) + (src[p01 + c] * (1 - fx) + src[p11 + c] * fx) * fy
      }
    }
  }
  return out
}

// src 사진에 머리 색 · 피부톤 · 얼굴형을 입힌 사진. { src: JPEG data URL, cutout: 배경을 지운 PNG data URL }
// 같은 조합은 다시 계산하지 않는다.
const styled = new Map()
export function stylePhoto(src, { hairHex, skinHex, faceShape, glasses = 'NONE', glassesHex = '#1F1D1A' }) {
  const key = `${hairHex}|${skinHex}|${faceShape}|${glasses}|${glassesHex}|${src.length}|${src.slice(-64)}`
  if (!styled.has(key)) {
    styled.set(key, analyze(src).then((a) => {
      const work = new Float32Array(a.pixels.data)
      if (skinHex) recolorSkin(work, a, skinHex)
      if (hairHex) recolorHair(work, a, hairHex)
      const colored = Uint8ClampedArray.from(work)
      const shaped = warpFace(colored, a, faceShape)
      const canvas = document.createElement('canvas')
      canvas.width = a.width
      canvas.height = a.height
      const ctx = canvas.getContext('2d')
      ctx.putImageData(new ImageData(shaped, a.width, a.height), 0, 0)
      // 안경: 얼굴 랜드마크 자리에 그린다(안 씀이거나 얼굴을 못 찾으면 그리지 않음)
      if (glasses !== 'NONE' && a.face) drawGlasses(ctx, eyesFromLandmarks(a.face), glasses, glassesHex)
      const src = canvas.toDataURL('image/jpeg', 0.92)
      // 배경을 투명하게: 사람 영역 바깥은 지우고 경계는 부드럽게
      const cut = new Uint8ClampedArray(ctx.getImageData(0, 0, a.width, a.height).data)
      for (let i = 0; i < a.person.length; i++) cut[i * 4 + 3] = Math.round(255 * smooth(0.25, 0.75, a.person[i]))
      ctx.putImageData(new ImageData(cut, a.width, a.height), 0, 0)
      return { src, cutout: canvas.toDataURL('image/png') }
    }).catch((error) => {
      styled.delete(key)
      throw error
    }))
  }
  return styled.get(key)
}
