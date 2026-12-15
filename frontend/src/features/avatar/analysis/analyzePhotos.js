// 얼굴·전신 사진을 브라우저 안에서 MediaPipe로 분석한다. 사진은 서버로 보내지 않는다(NFR-01, 설계 문서 2.1-3).
// 내려받는 것은 MediaPipe 모델 파일뿐이다(Google 저장소). WASM은 앱과 함께 배포한다.
// Design Ref: avatar.md 1-2 — 특징점·포즈·분할 → 얼굴형·피부톤·퍼스널컬러·머리 모양·안경·체격(4종)·체형 후보
// 분석 방식은 디자인 시안 "아바타 생성 흐름 v2"의 mp-analyze.js를 옮기고, 결과를 설계 문서의 코드값으로 바꿨다.
// 시안 v5: 키는 사진으로 알 수 없어 추정하지 않는다. 성별도 추정하지 않는다.
// 사진 품질 문제(옆얼굴·어두움·여러 명·발끝 잘림·헐렁한 옷)는 issues로 돌려주고, 화면이 [다시 올리기]/[이대로 진행]을 묻는다.
import { FACE_MODEL, POSE_MODEL, SEG_MODEL, fileToCanvas, fileset, loader, runTask } from '../../../shared/vision/mediapipe.js'

const faceLandmarker = loader('face', (m) => m.FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2 }))
// 포즈는 마스크 없이 돌린다. CPU에서 outputSegmentationMasks를 켜면 tasks-vision 1.3.0 WASM이 멈춘다
// (image_frame.cc "Check failed: 1 == ChannelSize()"). 몸 윤곽은 아래 분할 모델에서 받는다.
const poseLandmarker = loader('pose', (m) =>
  m.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 1 }),
)
const segmenter = loader('seg', (m) =>
  m.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: SEG_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }),
)

const toLab = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
  const R = f(r), G = f(g), B = f(b)
  const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  const X = t((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), Y = t(R * 0.2126 + G * 0.7152 + B * 0.0722), Z = t((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883)
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]
}
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] || 0
const sample = (ctx, pts, r, keep) => {
  const R = [], G = [], B = []
  pts.forEach(([x, y]) => {
    const d = ctx.getImageData(Math.max(0, Math.round(x - r)), Math.max(0, Math.round(y - r)), Math.max(1, Math.round(r * 2)), Math.max(1, Math.round(r * 2))).data
    for (let i = 0; i < d.length; i += 4) if (keep(d[i], d[i + 1], d[i + 2])) {
        R.push(d[i])
        G.push(d[i + 1])
        B.push(d[i + 2])
      }
  })
  return [median(R), median(G), median(B)]
}

// ITA(피부 밝기 각도) → 가장 가까운 파운데이션 호수. 미리 고르기만 하고 사용자가 확인한다(avatar.md 1-5).
function shadeFromIta(ita) {
  if (ita > 55) return 'SHADE_13'
  if (ita > 50) return 'SHADE_15'
  if (ita > 44) return 'SHADE_17'
  if (ita > 38) return 'SHADE_19'
  if (ita > 30) return 'SHADE_21'
  if (ita > 20) return 'SHADE_23'
  return 'SHADE_25'
}

// 머리카락 색 → 기본 머리색 6가지 중 가장 가까운 색(Lab 거리)
const HAIR_BASE = { BLACK: [30, 27, 25], DARK_BROWN: [53, 39, 32], CHOCO: [78, 52, 38], MOCHA: [106, 74, 58], ASH_BROWN: [107, 97, 88], MILKTEA: [154, 120, 88] }
function nearestHair(rgb) {
  const a = toLab(rgb)
  let best = 'BLACK', bd = Infinity
  for (const [code, c] of Object.entries(HAIR_BASE)) {
    const b = toLab(c), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (d < bd) [best, bd] = [code, d]
  }
  return best
}

// 안경 어림(avatar.md 1-2 "얼굴 분석 → 안경"). Face Landmarker는 안경을 알려 주지 않으므로 밝기로 어림한다:
// 콧등(두 눈 안쪽 끝 사이)과 두 눈 아래에서 피부보다 크게 어두운 가로줄이 있으면 안경테로 본다.
// 무테는 거의 잡지 못하고 정확도도 검증 전이라, 감지하면 늘 "확인 필요"로 둔다(glassesLow).
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
function darkestRow(ctx, x0, x1, y0, y1) {
  const left = Math.max(0, Math.round(Math.min(x0, x1))), w = Math.max(1, Math.round(Math.abs(x1 - x0)))
  let min = Infinity
  for (let y = Math.max(0, Math.round(Math.min(y0, y1))); y <= Math.round(Math.max(y0, y1)); y++) {
    const d = ctx.getImageData(left, y, w, 1).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += lum(d[i], d[i + 1], d[i + 2])
    min = Math.min(min, sum / (d.length / 4))
  }
  return min
}
function detectGlasses(ctx, P, cheekW, skinRGB) {
  const skin = lum(...skinRGB)
  if (!skin) return false
  const drop = (v) => (skin - v) / skin
  const ix0 = P(133)[0], ix1 = P(362)[0]
  const bw = ix1 - ix0
  const bridge = darkestRow(ctx, ix0 + bw * 0.2, ix1 - bw * 0.2, P(168)[1], P(6)[1])
  const rim = (outer, inner, lower) => {
    const cx = (P(outer)[0] + P(inner)[0]) / 2, half = Math.abs(P(outer)[0] - P(inner)[0]) * 0.3
    return darkestRow(ctx, cx - half, cx + half, P(lower)[1] + cheekW * 0.03, P(lower)[1] + cheekW * 0.12)
  }
  const rims = [rim(33, 133, 145), rim(263, 362, 374)]
  return drop(bridge) > 0.35 || rims.every((r) => drop(r) > 0.35)
}

export async function analyzeFace(file, { onRetry } = {}) {
  const c = await fileToCanvas(file)
  const W = c.width, H = c.height, ctx = c.getContext('2d', { willReadFrequently: true })
  const result = await runTask(faceLandmarker, onRetry, (t) => t.detect(c))
  if (!result.faceLandmarks?.length) throw new Error('FACE_NOT_FOUND')
  const issues = []
  if (result.faceLandmarks.length > 1) issues.push('MULTI')
  const L = result.faceLandmarks[0]
  const P = (i) => [L[i].x * W, L[i].y * H]
  const d = (a, b) => Math.hypot(P(a)[0] - P(b)[0], P(a)[1] - P(b)[1])
  const faceH = d(10, 152), cheekW = d(234, 454)
  const ratio = faceH / cheekW, jawR = d(172, 397) / cheekW
  const yaw = (P(1)[0] - (P(234)[0] + P(454)[0]) / 2) / cheekW
  if (Math.abs(yaw) > 0.12) issues.push('SIDE')

  // 하트형은 MVP 얼굴형에 없어(avatar.md 1-4) 계란형으로 둔다.
  let faceShape = 'OVAL'
  if (ratio < 1.12) faceShape = jawR > 0.86 ? 'SQUARE' : 'ROUND'
  else if (ratio > 1.32) faceShape = 'LONG'
  else if (jawR > 0.9) faceShape = 'SQUARE'
  else if (jawR < 0.72) faceShape = 'INVERTED_TRIANGLE'

  const rad = cheekW * 0.045
  const skinRGB = sample(ctx, [P(50), P(280), P(118), P(347)], rad, (r, g, b) => r > g && r - b > 8 && r + g + b > 120 && r + g + b < 730)
  const [Ls, as, bs] = toLab(skinRGB)
  const ita = (Math.atan2(Ls - 50, bs) * 180) / Math.PI
  const hue = (Math.atan2(bs, as) * 180) / Math.PI
  if (Ls < 35) issues.push('DARK')
  let glasses = false
  try {
    glasses = detectGlasses(ctx, P, cheekW, skinRGB)
  } catch {
    glasses = false
  }

  // 머리카락(분할 1번)으로 퍼스널컬러 대비·머리색·길이·앞머리를 어림한다. 못 찾으면 머리는 "확인 필요"로 둔다.
  let hairL = null, hairColor = null, hairLength = null, bangs = null, hairLow = true
  try {
    const seg = await runTask(segmenter, onRetry, (t) => t.segment(c))
    const mask = seg.categoryMask.getAsUint8Array(), mw = seg.categoryMask.width, mh = seg.categoryMask.height
    const data = ctx.getImageData(0, 0, W, H).data, ls = [], rs = [], gs = [], bsx = []
    const x0 = P(234)[0] - cheekW * 0.7, x1 = P(454)[0] + cheekW * 0.7
    let bottom = -1
    for (let y = 0; y < mh; y += 2)
      for (let x = 0; x < mw; x += 2)
        if (mask[y * mw + x] === 1) {
          const px = (x / mw) * W, py = (y / mh) * H
          const i = (Math.floor(py) * W + Math.floor(px)) * 4
          ls.push(toLab([data[i], data[i + 1], data[i + 2]])[0])
          rs.push(data[i]); gs.push(data[i + 1]); bsx.push(data[i + 2])
          if (px > x0 && px < x1 && py > bottom) bottom = py
        }
    const onHair = ([px, py]) => mask[Math.floor((py / H) * mh) * mw + Math.floor((px / W) * mw)] === 1
    seg.categoryMask.close?.()
    if (ls.length > 30) {
      hairL = median(ls)
      hairColor = nearestHair([median(rs), median(gs), median(bsx)])
      const rel = (bottom - P(152)[1]) / faceH
      hairLength = rel < -0.3 ? 'ABOVE_EAR' : rel < 0.05 ? 'BELOW_EAR' : rel < 0.4 ? 'CHIN' : rel < 1 ? 'SHOULDER' : 'CHEST'
      bangs = onHair(P(151)) ? 'FULL' : 'NONE'
      // 머리 끝이 사진 아래에 닿으면 실제로는 더 길 수 있다.
      hairLow = ls.length < 120 || bottom > H - 4
    }
  } catch (e) {
    if (e.message === 'MODEL_DOWNLOAD') throw e
    hairL = null
  }
  const warm = hue >= 58
  let personalColor = 'UNKNOWN'
  if (hairL != null) {
    const contrast = Ls - hairL
    personalColor = warm ? (Ls > 66 && contrast < 45 ? 'SPRING_WARM' : 'AUTUMN_WARM') : contrast > 48 ? 'WINTER_COOL' : 'SUMMER_COOL'
  }

  const contour = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
  const features = [33, 133, 362, 263, 1, 61, 291, 13, 14, 70, 300]
  const n = (i) => [L[i].x, L[i].y]
  return {
    aspect: W / H,
    overlay: {
      points: contour.concat(features).map(n),
      cheeks: [50, 280].map(n),
      lines: [[n(10), n(152)], [n(234), n(454)], [n(172), n(397)]],
    },
    metrics: { ratio, ita, yaw, skinHex: hex(skinRGB) },
    values: {
      faceShape,
      skinTone: shadeFromIta(ita),
      personalColor,
      ...(hairColor && { hairColor }),
      ...(hairLength && { hairLength }),
      ...(bangs && { bangs }),
      // 감지되면 1-4에서 켜진 채로 시작(avatar.md 1-4). 테 모양은 알 수 없어 1-4 토글과 같은 둥근테로 둔다.
      ...(glasses && { glasses: 'ROUND' }),
    },
    hairLow,
    glassesLow: glasses,
    issues,
  }
}

export async function analyzeBody(file, { onRetry } = {}) {
  const c = await fileToCanvas(file)
  const W = c.width, H = c.height
  const result = await runTask(poseLandmarker, onRetry, (t) => t.detect(c))
  if (!result.landmarks?.length) throw new Error('BODY_NOT_FOUND')
  const L = result.landmarks[0]
  const P = (i) => [L[i].x * W, L[i].y * H]
  const sh = [P(11), P(12)], hp = [P(23), P(24)]
  const cx = (sh[0][0] + sh[1][0] + hp[0][0] + hp[1][0]) / 4
  const shY = (sh[0][1] + sh[1][1]) / 2, hipY = (hp[0][1] + hp[1][1]) / 2
  // 몸 윤곽: 분할 모델(selfie_multiclass)에서 배경(0)이 아닌 칸(머리카락 · 피부 · 옷 · 소품) 중
  // 몸통 가운데와 이어진 칸만 사람으로 본다. 분할 모델은 사람을 따로 구분하지 않아, 의자에 걸린 옷 같은 것도 "옷"으로 잡기 때문이다.
  const seg = await runTask(segmenter, onRetry, (t) => t.segment(c))
  const mk = seg.categoryMask
  if (!mk) throw new Error('BODY_NOT_FOUND')
  const mw = mk.width, mh = mk.height, cat = mk.getAsUint8Array()
  const mf = new Uint8Array(mw * mh)
  const seed = Math.floor(((shY + hipY) / 2 / H) * mh) * mw + Math.floor((cx / W) * mw)
  if (!(cat[seed] > 0)) throw new Error('BODY_NOT_FOUND')
  mf[seed] = 1
  for (const stack = [seed]; stack.length; ) {
    const i = stack.pop(), x = i % mw
    for (const j of [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, i - mw, i + mw])
      if (j >= 0 && j < mf.length && !mf[j] && cat[j] !== 0) {
        mf[j] = 1
        stack.push(j)
      }
  }
  const on = (x, y) => {
    const mx = Math.floor((x / W) * mw), my = Math.floor((y / H) * mh)
    return mx >= 0 && my >= 0 && mx < mw && my < mh && mf[my * mw + mx] === 1
  }
  const span = (y, xc) => {
    if (!on(xc, y)) return [xc, xc]
    let a = xc, b = xc
    while (a > 0 && on(a - 1, y)) a--
    while (b < W - 1 && on(b + 1, y)) b++
    return [a, b]
  }
  const shoulderW = Math.abs(sh[0][0] - sh[1][0])
  const nose = P(0)
  let topY = nose[1]
  for (let y = Math.round(nose[1]); y > 0; y--) {
    let any = false
    for (let x = nose[0] - shoulderW * 0.25; x < nose[0] + shoulderW * 0.25; x += 2) if (on(x, y)) { any = true; break }
    if (!any) break
    topY = y
  }
  const bottomY = Math.max(P(29)[1], P(30)[1], P(31)[1], P(32)[1])
  const totalH = bottomY - topY
  const mouthY = (P(9)[1] + P(10)[1]) / 2
  const headsTall = totalH / ((mouthY - topY) / 0.74)
  const issues = []
  if (bottomY > H * 0.985 || Math.min(L[31].visibility ?? 1, L[32].visibility ?? 1) < 0.5) issues.push('FEET_CUT')
  const rowY = { shoulder: shY + (hipY - shY) * 0.06, waist: shY + (hipY - shY) * 0.62, hip: hipY + (hipY - shY) * 0.08 }
  const S = span(rowY.shoulder, cx), Wt = span(rowY.waist, cx), Hp = span(rowY.hip, cx)
  const sW = S[1] - S[0], wW = Wt[1] - Wt[0], hW = Hp[1] - Hp[0]
  let area = 0
  for (let i = 0; i < mf.length; i++) area += mf[i]
  area *= (W / mw) * (H / mh)
  mk.close?.()

  const shoulderR = sW / totalH, waistR = wW / sW, hipR = hW / sW, areaN = area / (totalH * totalH)
  if (waistR > 0.93) issues.push('LOOSE')
  // 체격 판정 순서(avatar.md 1-7, 안): 전체 폭이 좁으면 마른 편 → 허리÷어깨가 크면 통통한 편 → 어깨÷허리가 크면 근육형 → 그 외 보통.
  // 기준 수치는 문서에 없어(추가 조사 필요) 임시값이다.
  const buildLevel = areaN < 0.085 ? 'SLIM' : waistR > 0.86 || areaN > 0.13 ? 'VOLUME' : sW / Math.max(1, wW) > 1.45 ? 'MUSCULAR' : 'REGULAR'
  const boneType = hipR > 0.98 && waistR < 0.8 ? 'WAVE' : shoulderR > 0.27 ? 'NATURAL' : 'STRAIGHT'
  const n = (x, y) => [x / W, y / H]
  const nl = (i) => [L[i].x, L[i].y]
  return {
    aspect: W / H,
    overlay: {
      bones: [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]].map(([a, b]) => [nl(a), nl(b)]),
      rows: [
        ['어깨', [n(S[0], rowY.shoulder), n(S[1], rowY.shoulder)]],
        ['허리', [n(Wt[0], rowY.waist), n(Wt[1], rowY.waist)]],
        ['골반', [n(Hp[0], rowY.hip), n(Hp[1], rowY.hip)]],
      ],
      topY: topY / H,
      bottomY: bottomY / H,
    },
    metrics: { headsTall, shoulderR, waistR, hipR },
    values: { buildLevel, boneType },
    // 읽기 전용 한 줄: 어깨와 골반 너비 비교
    shape: sW > hW * 1.05 ? '어깨가 골반보다 조금 넓어요' : hW > sW * 1.05 ? '골반이 어깨보다 조금 넓어요' : '어깨와 골반 너비가 비슷해요',
    issues,
  }
}
