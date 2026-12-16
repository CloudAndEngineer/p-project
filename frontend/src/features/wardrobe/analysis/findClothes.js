// 옷 사진에서 옷을 찾아 잘라 낸다. 브라우저 안에서만 하고 사진은 서버로 보내지 않는다(설계 규칙 6 · 12번).
// - 사람 수 · 몸 구간: MediaPipe Pose Landmarker(최대 3명)
// - 입은 옷 영역: MediaPipe 멀티클래스 셀피 분할(0 배경 · 1 머리 · 2 몸 피부 · 3 얼굴 피부 · 4 옷 · 5 기타)
// - 옷만 있는 사진: 가장자리 색을 배경으로 보고 나머지를 옷으로 본다(휴대폰의 피사체 분리를 대신하는 간단한 방법)
// - "무슨 옷인지"(종류 · 넥라인 등)는 분류 모델이 아직 없어 몸 구간 · 맨살 비율로만 짐작하고, 확신을 낮게 둔다(확인 필요).
// 기준값(흐림 · 어두움 · 크기)은 설계 규칙처럼 예시이고 실제 사진으로 조정한다.
import { POSE_MODEL, SEG_MODEL, fileToCanvas, fileset, loader } from '../../../shared/vision/mediapipe.js'

const poseLandmarker = loader('pose3', (m) =>
  m.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 3 }),
)
const segmenter = loader('seg', (m) =>
  m.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: SEG_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }),
)

const CLOTHES = 4
const OTHERS = 5
const SKIN = 2
const MIN_SIDE = 160 // 잘라 낸 옷의 짧은 변(원본 기준)이 이보다 작으면 넣지 않는다(설계 규칙 4번)
const ANALYZE_MAX = 900 // 분석에 쓰는 사진의 긴 변(속도)
const SOURCE_MAX = 2048 // 잘라 낼 때 쓰는 사진의 긴 변(화질)
const CROP_MAX = 1024 // 저장하는 잘라 낸 사진의 긴 변
const CROP_MAX_BYTES = 1_900_000 // 서버 상한(PNG 2MB)보다 조금 작게. 넘으면 크기를 줄여 다시 만든다

let seq = 0
const newId = () => `it${Date.now().toString(36)}${(++seq).toString(36)}`
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hexOf = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()

// 쇼핑몰 화면 캡처인지: 파일 이름 또는 PNG + 휴대폰 화면 비율. 웹에서는 사진 정보(스크린샷 표시)를 읽을 수 없어 짐작한다.
export const isScreenshot = (file, w, h) =>
  /screen ?shot|스크린샷|캡처|capture/i.test(file.name ?? '') || (file.type === 'image/png' && Math.max(w, h) / Math.min(w, h) >= 1.9)

// ── 사진 품질: 어두움(평균 밝기) · 흐림(라플라시안 분산) ──────────────────
function quality(canvas) {
  const N = 256
  const k = Math.min(1, N / Math.max(canvas.width, canvas.height))
  const w = Math.max(8, Math.round(canvas.width * k)), h = Math.max(8, Math.round(canvas.height * k))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(canvas, 0, 0, w, h)
  const d = ctx.getImageData(0, 0, w, h).data
  const g = new Float32Array(w * h)
  let sum = 0
  for (let i = 0; i < w * h; i++) sum += g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  let s = 0, s2 = 0, n = 0
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const lap = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]
      s += lap
      s2 += lap * lap
      n++
    }
  const variance = s2 / n - (s / n) ** 2
  return { dark: sum / (w * h) < 70, blur: variance < 60 }
}

// ── 사람(포즈) ───────────────────────────────────────────────────────
const L = { sh: [11, 12], el: [13, 14], wr: [15, 16], hip: [23, 24], kn: [25, 26], an: [27, 28], foot: [29, 30, 31, 32] }
const seen = (p) => p && (p.visibility ?? 1) > 0.35 && p.y < 1.02
const avgY = (lm, ids) => {
  const ps = ids.map((i) => lm[i]).filter(seen)
  return ps.length ? ps.reduce((s, p) => s + p.y, 0) / ps.length : null
}
function personOf(lm) {
  const ps = lm.filter((p) => (p.visibility ?? 1) > 0.3)
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y)
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  const pad = (box.x1 - box.x0) * 0.22
  box.x0 -= pad
  box.x1 += pad
  const shY = avgY(lm, L.sh), hipY = avgY(lm, L.hip)
  const torso = shY != null && hipY != null ? Math.max(0.05, hipY - shY) : 0.2
  return { lm, box, size: box.y1 - box.y0, shY, hipY, torso, kneeY: avgY(lm, L.kn), ankleY: avgY(lm, L.an), footY: avgY(lm, L.foot) }
}

// 몸 구간: 어깨~골반 아래 = 상의, 골반~발목 = 하의, 발목 아래 = 신발
function bandOf(person, ny) {
  const { shY, hipY, torso, ankleY } = person
  if (shY == null || hipY == null) return null
  if (ny < shY - torso * 0.35) return null
  const topEnd = hipY + torso * 0.05
  if (ny < topEnd) return 'TOP'
  if (ankleY == null || ny < ankleY - torso * 0.1) return 'BOTTOM'
  return 'SHOES'
}

// ── 마스크 → 잘라 낸 옷 ─────────────────────────────────────────────
function boundsOf(mask, W, H) {
  const rows = new Uint32Array(H), cols = new Uint32Array(W)
  let total = 0
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (mask[y * W + x]) {
        rows[y]++
        cols[x]++
        total++
      }
  if (!total) return null
  // 작은 잡티를 빼려고 양 끝 1%씩 버린다
  const cut = (arr) => {
    let acc = 0, a = 0, b = arr.length - 1
    for (; a < arr.length; a++) if ((acc += arr[a]) > total * 0.01) break
    acc = 0
    for (; b > 0; b--) if ((acc += arr[b]) > total * 0.01) break
    return [a, b]
  }
  const [y0, y1] = cut(rows), [x0, x1] = cut(cols)
  return { x0, y0, x1: Math.max(x0 + 1, x1), y1: Math.max(y0 + 1, y1), total }
}

// 옷 픽셀을 4비트로 묶어 가장 큰 무리 = 대표색, 25% 넘는 다른 무리 = 보조색
function colorsOf(data, mask, W, b) {
  const buckets = new Map()
  let used = 0
  for (let y = b.y0; y <= b.y1; y += 2)
    for (let x = b.x0; x <= b.x1; x += 2) {
      const i = y * W + x
      if (!mask[i]) continue
      const r = data[i * 4], g = data[i * 4 + 1], bl = data[i * 4 + 2]
      const key = (r >> 4) * 256 + (g >> 4) * 16 + (bl >> 4)
      const e = buckets.get(key) ?? { n: 0, s: [0, 0, 0] }
      e.n++
      e.s[0] += r
      e.s[1] += g
      e.s[2] += bl
      buckets.set(key, e)
      used++
    }
  if (!used) return { hex: '#9A9A98' }
  // 이웃한 무리를 합쳐 그림자 · 하이라이트로 색이 갈리지 않게 한다
  const groups = []
  for (const e of [...buckets.values()].sort((p, q) => q.n - p.n)) {
    const c = e.s.map((v) => v / e.n)
    const g = groups.find((x) => dist(x.c, c) < 42)
    if (g) {
      g.c = g.c.map((v, k) => (v * g.n + c[k] * e.n) / (g.n + e.n))
      g.n += e.n
    } else groups.push({ c, n: e.n })
  }
  groups.sort((p, q) => q.n - p.n)
  const second = groups[1] && groups[1].n / used >= 0.25 && dist(groups[0].c, groups[1].c) > 60 ? hexOf(groups[1].c) : null
  return { hex: hexOf(groups[0].c), hex2: second }
}

// 잘라 낸 옷: 분석용 마스크(작은 사진 기준)를 부드럽게 키워 원본 화질 사진(ctx.source)에 씌운다
function cropOf(ctx, mask, b) {
  const { W, H } = ctx
  const src = ctx.source ?? ctx.canvas
  const k = src.width / W // 분석 사진 → 원본 사진 배율
  // 마스크 테두리가 잘리지 않게 한 칸 여유를 둔다
  const x0 = Math.max(0, b.x0 - 1), y0 = Math.max(0, b.y0 - 1)
  const x1 = Math.min(W - 1, b.x1 + 1), y1 = Math.min(H - 1, b.y1 + 1)
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1
  const alpha = document.createElement('canvas')
  alpha.width = bw
  alpha.height = bh
  const actx = alpha.getContext('2d')
  const img = actx.createImageData(bw, bh)
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) if (mask[(y0 + y) * W + x0 + x]) img.data[(y * bw + x) * 4 + 3] = 255
  actx.putImageData(img, 0, 0)
  const sx = x0 * k, sy = y0 * k, sw = bw * k, sh = bh * k
  for (let max = CROP_MAX; ; max = Math.round(max * 0.8)) {
    const s = Math.min(1, max / Math.max(sw, sh))
    const out = document.createElement('canvas')
    out.width = Math.max(1, Math.round(sw * s))
    out.height = Math.max(1, Math.round(sh * s))
    const o = out.getContext('2d')
    o.imageSmoothingQuality = 'high'
    o.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height)
    o.globalCompositeOperation = 'destination-in'
    o.drawImage(alpha, 0, 0, out.width, out.height)
    const url = out.toDataURL('image/png')
    if ((url.length - 22) * 0.75 <= CROP_MAX_BYTES || max <= 320) return url
  }
}

// 종류 · 속성 짐작(확신은 낮게). 분류 모델이 들어오면 이 부분을 바꾼다.
const DENIM_HUE = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return b > r + 18 && b > g && r < 150
}
function guessOf(slot, color, extra = {}) {
  if (slot === 'TOP') {
    const sleeve = extra.sleeve
    // 소매 길이는 종류(반팔 티 · 긴팔 티)를 고르는 데만 쓴다. 속성으로는 저장하지 않는다
    return { type: sleeve?.v === 'SHORT' || sleeve?.v === 'SLEEVELESS' ? 'TEE' : 'LONGTEE', typeConf: 0.5, attrs: {} }
  }
  if (slot === 'BOTTOM') {
    if (extra.bareLegs) return { type: 'SHORTS', typeConf: 0.45, attrs: {} }
    return DENIM_HUE(color.hex) ? { type: 'DENIM', typeConf: 0.55, attrs: {} } : { type: 'SLACKS', typeConf: 0.45, attrs: {} }
  }
  if (slot === 'SHOES') return { type: 'SNEAKERS', typeConf: 0.45, attrs: {} }
  return { type: null, typeConf: 0.3, attrs: {} }
}

function makeItem(ctx, mask, slot, extra = {}) {
  const { canvas, W, H } = ctx
  const b = boundsOf(mask, W, H)
  if (!b || b.total < W * H * 0.008) return null
  const data = ctx.data
  const color = colorsOf(data, mask, W, b)
  const shortSide = Math.min(b.x1 - b.x0, b.y1 - b.y0) / canvas.scale
  const g = slot ? guessOf(slot, color, extra) : { type: null, typeConf: 0.3, attrs: {} }
  return {
    id: newId(),
    slot: slot ?? null,
    ...g,
    color,
    crop: cropOf(ctx, mask, b),
    box: { l: b.x0 / W, t: b.y0 / H, w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H },
    tooSmall: shortSide < MIN_SIDE,
    on: shortSide >= MIN_SIDE,
    via: extra.via ?? 'auto',
  }
}

// 팔 · 다리 맨살 비율: 팔꿈치~손목, 무릎~발목 사이 점의 분할 클래스
function bareRatio(ctx, lm, a, b) {
  let bare = 0, n = 0
  for (const side of [0, 1]) {
    const p = lm[a[side]], q = lm[b[side]]
    if (!seen(p) || !seen(q)) continue
    for (const t of [0.3, 0.5, 0.7]) {
      const c = ctx.catAt((p.x + (q.x - p.x) * t) * ctx.W, (p.y + (q.y - p.y) * t) * ctx.H)
      if (c === SKIN) bare++
      if (c === SKIN || c === CLOTHES) n++
    }
  }
  return n >= 2 ? { ratio: bare / n, sides: n / 3 } : null
}

function wornItems(ctx, person) {
  const { W, H } = ctx
  const masks = { TOP: new Uint8Array(W * H), BOTTOM: new Uint8Array(W * H), SHOES: new Uint8Array(W * H) }
  const other = new Uint8Array(W * H)
  const { box } = person
  let others = 0
  for (let y = 0; y < H; y++) {
    const band = bandOf(person, y / H)
    for (let x = 0; x < W; x++) {
      const nx = x / W
      if (nx < box.x0 || nx > box.x1) continue
      const c = ctx.cat[y * W + x]
      if (c === CLOTHES && band) masks[band][y * W + x] = 1
      else if (c === OTHERS) {
        if (band === 'SHOES') masks.SHOES[y * W + x] = 1
        else {
          other[y * W + x] = 1
          others++
        }
      }
    }
  }
  const arms = bareRatio(ctx, person.lm, L.el, L.wr)
  const upper = bareRatio(ctx, person.lm, L.sh, L.el)
  const sleeve = arms ? { v: upper && upper.ratio > 0.6 ? 'SLEEVELESS' : arms.ratio > 0.6 ? 'SHORT' : 'LONG', conf: arms.sides > 1 ? 0.65 : 0.5 } : null
  const legs = bareRatio(ctx, person.lm, L.kn, L.an)
  const items = [
    makeItem(ctx, masks.TOP, 'TOP', { sleeve }),
    makeItem(ctx, masks.BOTTOM, 'BOTTOM', { bareLegs: legs && legs.ratio > 0.6 }),
    makeItem(ctx, masks.SHOES, 'SHOES'),
  ].filter(Boolean)
  // 가방 · 모자 등(분할의 "기타")은 넣지 않는다. 개수만 센다.
  const excluded = others > W * H * 0.004 ? 1 : 0
  return { items, excluded }
}

// 옷만 있는 사진: 가장자리 색(배경)과 다른 픽셀 = 옷
function flatMask(ctx) {
  const { W, H, data } = ctx
  const ring = []
  const step = Math.max(1, Math.round(Math.min(W, H) / 60))
  for (let x = 0; x < W; x += step) ring.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y += step) ring.push(y * W, y * W + W - 1)
  const med = (k) => ring.map((i) => data[i * 4 + k]).sort((a, b) => a - b)[ring.length >> 1]
  const bg = [med(0), med(1), med(2)]
  const mask = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 128 && dist([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], bg) > 40) mask[i] = 1
  return mask
}
const slotByShape = (b) => {
  const r = b.h / Math.max(0.001, b.w)
  return r > 1.35 ? 'BOTTOM' : r < 0.7 ? 'SHOES' : 'TOP'
}

function analyzeFlat(ctx) {
  const mask = flatMask(ctx)
  const { W, H } = ctx
  const bounds = boundsOf(mask, W, H)
  if (!bounds || bounds.total > W * H * 0.85) return []
  const slot = slotByShape({ w: (bounds.x1 - bounds.x0) / W, h: (bounds.y1 - bounds.y0) / H })
  const item = makeItem(ctx, mask, slot)
  if (!item || item.tooSmall) return []
  ctx.fg = mask
  return [{ ...item, typeConf: 0.35 }]
}

// ── 공개 함수 ─────────────────────────────────────────────────────────

function shrink(source, max) {
  const k = Math.min(1, max / Math.max(source.width, source.height))
  if (k === 1) return source
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(source.width * k))
  c.height = Math.max(1, Math.round(source.height * k))
  const g = c.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, 0, 0, c.width, c.height)
  return Object.assign(c, { scale: source.scale * k })
}

// 사진 한 장 분석. ctx는 탭해서 추가 · 직접 자르기에 다시 쓴다(분석이 끝나면 화면이 버린다).
export async function analyzePhoto(file, { onRetry } = {}) {
  // 한 번만 디코딩: 원본 화질(긴 변 2048)로 읽고, 분석용은 거기서 줄인다
  const source = await fileToCanvas(file, SOURCE_MAX)
  const canvas = shrink(source, ANALYZE_MAX)
  const W = canvas.width, H = canvas.height
  if (Math.min(W, H) / canvas.scale < MIN_SIDE) throw new Error('TOO_SMALL')
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data
  const ctx = { canvas, source, W, H, data, cat: null, catAt: () => 0, people: [], main: null, fg: null }
  const q = quality(canvas)
  const base = { screenshot: isScreenshot(file, W, H), quality: q, ctx, excluded: 0, w: W, h: H }
  const fallback = () => {
    const items = analyzeFlat(ctx)
    return { ...base, photoType: items.length ? 'flat' : 'manual', items }
  }
  let people
  try {
    const pose = (await poseLandmarker(onRetry)).detect(canvas)
    people = (pose.landmarks ?? []).map(personOf).sort((a, b) => b.size - a.size)
  } catch {
    return fallback()
  }
  ctx.people = people
  const photoType = !people.length ? 'flat' : people.length === 1 || people[0].size > people[1].size * 2 ? 'worn' : 'multi'
  const result = { ...base, photoType }

  if (photoType === 'flat') return fallback()

  let mw, mh, raw
  try {
    const segmentation = (await segmenter(onRetry)).segment(canvas)
    try {
      const mask = segmentation.categoryMask
      mw = mask.width
      mh = mask.height
      raw = mask.getAsUint8Array().slice()
    } finally {
      segmentation.close()
    }
  } catch {
    return fallback()
  }
  const cat = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    const sy = Math.min(mh - 1, Math.floor((y * mh) / H)) * mw
    for (let x = 0; x < W; x++) cat[y * W + x] = raw[sy + Math.min(mw - 1, Math.floor((x * mw) / W))]
  }
  ctx.cat = cat
  ctx.catAt = (x, y) => cat[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))]
  if (photoType === 'multi') return { ...result, items: [] } // 여러 명: 자동으로 찾지 않고 탭해서 고른다
  ctx.main = people[0]
  const { items, excluded } = wornItems(ctx, people[0])
  return { ...result, items, excluded }
}

// 탭해서 추가: 탭한 점이 옷이면 "옷 영역 ∩ 그 사람의 몸 구간"만 잘라 낸다(설계 규칙 6번)
export function addByTap(ctx, nx, ny) {
  const { W, H } = ctx
  if (ctx.fg) {
    const item = makeItem(ctx, ctx.fg, null, { via: 'tap' })
    return item ?? { error: '옷을 찾지 못했어요. 직접 잘라 주세요' }
  }
  const c = ctx.catAt(nx * W, ny * H)
  if (c !== CLOTHES && c !== OTHERS) return { error: '옷이 아닌 곳이에요. 다시 탭하거나 직접 잘라 주세요' }
  const person = ctx.people.find((p) => nx >= p.box.x0 && nx <= p.box.x1 && ny >= p.box.y0 - 0.05 && ny <= p.box.y1 + 0.05)
  if (!person) return { error: '사람을 찾지 못했어요. 직접 잘라 주세요' }
  const band = bandOf(person, ny)
  if (!band) return { error: '옷이 아닌 곳이에요. 다시 탭하거나 직접 잘라 주세요' }
  const mask = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    if (bandOf(person, y / H) !== band) continue
    for (let x = 0; x < W; x++) {
      const nxx = x / W
      if (nxx < person.box.x0 || nxx > person.box.x1) continue
      const k = ctx.cat[y * W + x]
      if (k === CLOTHES || (band === 'SHOES' && k === OTHERS)) mask[y * W + x] = 1
    }
  }
  return makeItem(ctx, mask, band, { via: 'tap' }) ?? { error: '옷이 너무 작아요. 직접 잘라 주세요' }
}

// 직접 자르기: 손가락으로 그린 둘레(정규화 좌표) 안의 옷 픽셀. 옷 픽셀이 너무 적으면 둘레 안 전체를 쓴다.
export function addByLasso(ctx, points) {
  if (points.length < 3) return { error: '옷 둘레를 한 바퀴 그려 주세요' }
  const { W, H } = ctx
  const poly = document.createElement('canvas')
  poly.width = W
  poly.height = H
  const pc = poly.getContext('2d', { willReadFrequently: true })
  pc.beginPath()
  points.forEach(([x, y], i) => (i ? pc.lineTo(x * W, y * H) : pc.moveTo(x * W, y * H)))
  pc.closePath()
  pc.fill()
  const inside = pc.getImageData(0, 0, W, H).data
  const area = new Uint8Array(W * H), mask = new Uint8Array(W * H)
  let a = 0, m = 0
  for (let i = 0; i < W * H; i++) {
    if (inside[i * 4 + 3] < 128) continue
    area[i] = 1
    a++
    const keep = ctx.fg ? ctx.fg[i] : ctx.cat ? ctx.cat[i] === CLOTHES || ctx.cat[i] === OTHERS : true
    if (keep) {
      mask[i] = 1
      m++
    }
  }
  if (a < W * H * 0.008) return { error: '조금 더 크게 그려 주세요' }
  const use = m > a * 0.3 ? mask : area
  const b = boundsOf(use, W, H)
  const cy = (b.y0 + b.y1) / 2 / H
  const slot = ctx.main ? bandOf(ctx.main, cy) : slotByShape({ w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H })
  const item = makeItem(ctx, use, slot, { via: 'cut' })
  if (item) item.typeConf = Math.min(item.typeConf, 0.35)
  return item ?? { error: '조금 더 크게 그려 주세요' }
}
