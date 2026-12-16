// 옷 사진에서 옷을 찾아 잘라 낸다. 브라우저 안에서만 하고 사진은 서버로 보내지 않는다(설계 규칙 6 · 12번).
// - 사람 수 · 몸 구간: MediaPipe Pose Landmarker(최대 3명)
// - 입은 옷 영역: MediaPipe 멀티클래스 셀피 분할(0 배경 · 1 머리 · 2 몸 피부 · 3 얼굴 피부 · 4 옷 · 5 기타)
// - 옷만 있는 사진: MediaPipe 인터랙티브 분할(MagicTouch)로 사진 가운데(탭하면 그 점)의 물체 하나를 잘라 낸다.
//   모델을 못 받으면 가장자리 색을 배경으로 보고 나머지를 옷으로 본다. 어느 쪽이든 그 점에 이어진 덩어리만 남기고 속 구멍은 메운다.
// - "무슨 옷인지"(종류)는 짐작하지 않는다. 분류 모델이 없어 짐작하면 대부분 틀렸다(옷만 있는 사진은 모두 '긴팔 티'로 나옴).
//   입은 사진은 몸 구간(상의 · 하의 · 신발)만 힌트로 남기고, 종류는 R4에서 사용자가 고른다.
// 기준값(흐림 · 어두움 · 크기)은 설계 규칙처럼 예시이고 실제 사진으로 조정한다.
import { POSE_MODEL, SEG_MODEL, TOUCH_MODEL, fileToCanvas, fileset, loader } from '../../../shared/vision/mediapipe.js'

const poseLandmarker = loader('pose3', (m) =>
  m.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 3 }),
)
const segmenter = loader('seg', (m) =>
  m.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: SEG_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }),
)

const touchSegmenter = loader('touch', (m) =>
  m.InteractiveSegmenterLegacy.createFromOptions(fileset, { baseOptions: { modelAssetPath: TOUCH_MODEL, delegate: 'CPU' }, outputCategoryMask: true, outputConfidenceMasks: false }),
)

const CLOTHES = 4
const OTHERS = 5
const MIN_SIDE = 160 // 잘라 낸 옷의 짧은 변(원본 기준)이 이보다 작으면 넣지 않는다(설계 규칙 4번)
const ANALYZE_MAX = 900 // 분석에 쓰는 사진의 긴 변(속도)
const SOURCE_MAX = 2048 // 잘라 낼 때 쓰는 사진의 긴 변(화질)
const CROP_MAX = 1024 // 저장하는 잘라 낸 사진의 긴 변
const CROP_MAX_BYTES = 2 * 1024 * 1024 // 서버 상한(ImageStore.MAX_CROP_BYTES, PNG 2MB). 넘으면 크기를 줄여 다시 만든다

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

// 종류는 짐작하지 않는다(type: null → R4에서 꼭 고르는 질문). 분류 모델이 들어오면 여기서 채운다.
const guessOf = () => ({ type: null, typeConf: 0, attrs: {} })

function makeItem(ctx, mask, slot, extra = {}) {
  const { canvas, W, H } = ctx
  const b = boundsOf(mask, W, H)
  if (!b || b.total < W * H * 0.008) return null
  const data = ctx.data
  const color = colorsOf(data, mask, W, b)
  const shortSide = Math.min(b.x1 - b.x0, b.y1 - b.y0) / canvas.scale
  const g = guessOf()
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
  const items = [
    makeItem(ctx, masks.TOP, 'TOP'),
    makeItem(ctx, masks.BOTTOM, 'BOTTOM'),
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
// 마스크 정리: 시작점(sx, sy)에 이어진 덩어리만 남기고(시작점이 비어 있으면 가장 큰 덩어리), 속 구멍을 메운다.
// 시작점 없이(null) 부르면 덩어리는 모두 두고 구멍만 메운다.
// 옷 안의 밝은 부분이 배경색과 비슷해 뚫려 보이던 문제(흰 얼룩)를 막는다.
function cleanMask(mask, W, H, sx, sy) {
  const label = new Int32Array(W * H)
  const stack = new Int32Array(W * H)
  const fill = (start, id, match) => {
    let n = 0, top = 0
    stack[top++] = start
    label[start] = id
    while (top) {
      const i = stack[--top]
      n++
      const x = i % W, y = (i - x) / W
      if (x > 0 && !label[i - 1] && match(i - 1)) { label[i - 1] = id; stack[top++] = i - 1 }
      if (x < W - 1 && !label[i + 1] && match(i + 1)) { label[i + 1] = id; stack[top++] = i + 1 }
      if (y > 0 && !label[i - W] && match(i - W)) { label[i - W] = id; stack[top++] = i - W }
      if (y < H - 1 && !label[i + W] && match(i + W)) { label[i + W] = id; stack[top++] = i + W }
    }
    return n
  }
  const on = (i) => mask[i] === 1
  let keep = 0
  const seed = sy * W + sx
  if (sx == null) {
    keep = 1
    for (let i = 0; i < W * H; i++) if (mask[i]) label[i] = 1
  } else if (mask[seed]) keep = (fill(seed, 1, on), 1)
  else {
    let best = 0, id = 1
    for (let i = 0; i < W * H; i++) {
      if (!mask[i] || label[i]) continue
      const n = fill(i, ++id, on)
      if (n > best) [best, keep] = [n, id]
    }
  }
  if (!keep) return null
  // 바깥 배경: 가장자리에서 닿는 빈칸. 닿지 않는 빈칸 = 구멍 → 옷으로 채운다
  const out = new Uint8Array(W * H)
  const BG = -1
  const empty = (i) => label[i] !== keep
  const edge = []
  for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1)
  const bgLabel = new Int32Array(W * H)
  for (const e of edge) {
    if (!empty(e) || bgLabel[e]) continue
    let top = 0
    stack[top++] = e
    bgLabel[e] = BG
    while (top) {
      const i = stack[--top]
      const x = i % W, y = (i - x) / W
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (j >= 0 && !bgLabel[j] && empty(j)) { bgLabel[j] = BG; stack[top++] = j }
      }
    }
  }
  for (let i = 0; i < W * H; i++) if (bgLabel[i] !== BG) out[i] = 1
  return out
}

// MagicTouch: (nx, ny) 점의 물체. 모델이 없거나 실패하면 null
function touchMask(ctx, nx, ny) {
  if (!ctx.touch) return null
  const { W, H } = ctx
  let mw, mh, raw
  try {
    const res = ctx.touch.segment(ctx.canvas, { keypoint: { x: nx, y: ny } })
    const m = res.categoryMask
    if (!m) return null
    mw = m.width
    mh = m.height
    raw = m.getAsUint8Array().slice()
    m.close?.()
  } catch {
    return null
  }
  // 누른 점의 값 = 그 물체의 값(모델마다 0 · 1 중 어느 쪽이 물체인지 달라도 맞게)
  const at = (x, y) => raw[Math.min(mh - 1, Math.floor((y * mh) / H)) * mw + Math.min(mw - 1, Math.floor((x * mw) / W))]
  const sx = Math.min(W - 1, Math.round(nx * W)), sy = Math.min(H - 1, Math.round(ny * H))
  const fgv = at(sx, sy)
  const mask = new Uint8Array(W * H)
  let n = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === fgv) n += mask[y * W + x] = 1
  if (n < W * H * 0.01 || n > W * H * 0.9) return null
  return cleanMask(mask, W, H, sx, sy)
}

function analyzeFlat(ctx) {
  const { W, H } = ctx
  // 사진 가운데 물체를 옷으로 본다(옷만 찍은 사진은 보통 가운데에 옷이 있다)
  let mask = touchMask(ctx, 0.5, 0.5)
  if (!mask) {
    const raw = flatMask(ctx)
    const bounds = boundsOf(raw, W, H)
    if (!bounds || bounds.total > W * H * 0.85) return []
    // 배경색 기준이라 옷 안의 밝은 부분이 뚫리기 쉽다 → 덩어리는 그대로 두고 구멍만 메운다
    mask = cleanMask(raw, W, H, null, null)
  }
  if (!mask) return []
  // 옷만 있는 사진은 모양(가로 · 세로 비율)만으로 상의 · 하의 · 아우터를 가를 수 없어 비워 둔다
  const item = makeItem(ctx, mask, null)
  if (!item || item.tooSmall) return []
  ctx.fg = mask
  return [item]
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
  const fallback = async () => {
    ctx.touch = await touchSegmenter().catch(() => null) // 못 받으면 가장자리 색 방식으로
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
    const item = makeItem(ctx, touchMask(ctx, nx, ny) ?? ctx.fg, null, { via: 'tap' })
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
  const slot = ctx.main ? bandOf(ctx.main, cy) : null
  const item = makeItem(ctx, use, slot, { via: 'cut' })
  return item ?? { error: '조금 더 크게 그려 주세요' }
}
