// 아바타 머리(얼굴·헤어·안경) SVG. 디자인 시안 "FitMe 아바타 생성 v5"의 AvatarFig2 그리는 방식을 옮겼다.
// 좌표는 시안 단위(얼굴 중심 x 75, 정수리 y 10)이고, buildAvatarSvg가 몸 좌표로 옮겨 붙인다.
// back: 몸 뒤에 그리는 뒷머리·묶은 머리, front: 얼굴과 앞머리·옆머리·안경.
import { DEFAULT_HAIR, FRAME_HEX, HAIR_HEX, PERSONAL_COLOR_TINT, SKIN_HEX, defaultHairLength } from './look.js'

const mix = (hex, t) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return '#' + c.map((x) => Math.round(t > 0 ? x + (255 - x) * t : x * (1 + t)).toString(16).padStart(2, '0')).join('')
}
const blend = (a, b, t) => {
  const p = (h) => {
    const n = parseInt(h.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const x = p(a), y = p(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const r1 = (n) => Math.round(n * 10) / 10
const pt = (x, y) => `${r1(x)} ${r1(y)}`

// 얼굴형: [세로, 광대 너비, 턱 너비, 턱끝 너비]
const SHAPE = { OVAL: [39, 31, 22, 8], ROUND: [36.5, 33, 27, 12], SQUARE: [38, 32, 29, 14], LONG: [42, 29.5, 21, 8], INVERTED_TRIANGLE: [39, 32, 18, 6] }
const EYE = { ROUND: [7, 4.4, 'n'], LONG: [8.4, 3.2, 'n'], UP: [7.8, 3.6, 'up'], DOWN: [7.8, 3.6, 'down'] }
const BROW = { STRAIGHT: [0.6, 1.4, 0.9], ARCH: [2.2, 1.4, 0.9], THICK: [1.0, 2.0, 0.95], THIN: [1.0, 1.1, 0.45] }
const MOUTH = { SMALL: [6, 2.6], MEDIUM: [7.2, 3], FULL: [8, 4] }
// 머리 길이 단계(0 크롭컷 … 7 긴 머리). 귀 위·귀 아래는 컷에 따라 모양이 갈린다.
const LEN_BY = {
  ABOVE_EAR: { BASIC: 2, CROP: 0, TWO_BLOCK: 1, DANDY: 2 },
  BELOW_EAR: { BASIC: 4, DANDY: 2, LEAF: 3, TWO_BLOCK: 1 },
  CHIN: 5,
  SHOULDER: 6,
  CHEST: 7,
}

export function buildHead(l) {
  const cx = 75, top = 10
  const [H, cw, jw, chw] = SHAPE[l.faceShape] ?? SHAPE.OVAL
  const eyeY = top + H * 0.5, gap = cw * 0.24, chinY = top + H
  const sY = chinY + 9

  // ── 얼굴
  const head = `M ${pt(cx, top)} C ${pt(cx + cw * 0.42, top)} ${pt(cx + cw / 2, top + H * 0.22)} ${pt(cx + cw / 2, top + H * 0.48)} C ${pt(cx + cw / 2, top + H * 0.7)} ${pt(cx + jw / 2, top + H * 0.84)} ${pt(cx + chw / 2, top + H * 0.95)} Q ${pt(cx, top + H * 1.03)} ${pt(cx - chw / 2, top + H * 0.95)} C ${pt(cx - jw / 2, top + H * 0.84)} ${pt(cx - cw / 2, top + H * 0.7)} ${pt(cx - cw / 2, top + H * 0.48)} C ${pt(cx - cw / 2, top + H * 0.22)} ${pt(cx - cw * 0.42, top)} ${pt(cx, top)} Z`
  const earLX = cx - cw / 2 - 0.6, earRX = cx + cw / 2 + 0.6, earY = eyeY + 2.5
  const earIn = `M ${pt(earLX + 0.6, earY - 2.6)} Q ${pt(earLX - 1.2, earY)} ${pt(earLX + 0.4, earY + 2.6)} M ${pt(earRX - 0.6, earY - 2.6)} Q ${pt(earRX + 1.2, earY)} ${pt(earRX - 0.4, earY + 2.6)}`
  const [ew, eh, et] = EYE[l.eyes] ?? [7.6, 3.8, 'n']
  const oy = et === 'up' ? -eh * 0.45 : et === 'down' ? eh * 0.3 : -eh * 0.12
  const eyeGeo = (s) => {
    const x = cx + s * gap, y = eyeY
    const inn = [x - (s * ew) / 2, y], out = [x + (s * ew) / 2, y + oy]
    return {
      x,
      d: `M ${pt(...inn)} Q ${pt(x - s * ew * 0.05, y - eh * 1.2)} ${pt(...out)} Q ${pt(x, y + eh * 0.9)} ${pt(...inn)} Z`,
      lash: `M ${pt(...inn)} Q ${pt(x - s * ew * 0.05, y - eh * 1.2)} ${pt(...out)} L ${pt(out[0] + s * 1.1, out[1] - 0.9)}`,
      lower: `M ${pt(inn[0] + s * 0.8, y + 0.4)} Q ${pt(x, y + eh * 0.95)} ${pt(out[0] - s * 0.5, out[1] + 0.3)}`,
      lid: `M ${pt(x - s * ew * 0.35, y - eh * 0.75)} Q ${pt(x, y - eh * 1.5)} ${pt(x + s * ew * 0.5, y + oy - eh * 0.6)}`,
    }
  }
  const eL = eyeGeo(-1), eR = eyeGeo(1)
  const ir = Math.min(eh * 0.72, 2.9), irY = eyeY - eh * 0.1
  const BR = BROW[l.brows] ?? [1.2, 1.4, 0.85]
  const by = eyeY - eh - 3.4
  const brows = [-1, 1].map((s) => {
    const x = cx + s * gap
    return `M ${pt(x - s * ew * 0.6, by + 0.9)} Q ${pt(x - s * ew * 0.05, by - BR[0])} ${pt(x + s * ew * 0.68, by + 1)}`
  }).join(' ')
  const noseY = top + H * 0.69
  const nose = `M ${pt(cx - 2.3, noseY)} Q ${pt(cx, noseY + 1.5)} ${pt(cx + 2.3, noseY)}`
  const noseBridge = `M ${pt(cx + 1.2, eyeY + 1.5)} Q ${pt(cx + 1.8, noseY - 3)} ${pt(cx + 1.4, noseY - 0.8)}`
  const [mw, mh] = MOUTH[l.mouth] ?? MOUTH.MEDIUM
  const my = top + H * 0.8
  const lipU = `M ${pt(cx - mw / 2, my)} Q ${pt(cx - mw * 0.25, my - mh * 0.6)} ${pt(cx, my - mh * 0.32)} Q ${pt(cx + mw * 0.25, my - mh * 0.6)} ${pt(cx + mw / 2, my)} Q ${pt(cx, my + 0.3)} ${pt(cx - mw / 2, my)} Z`
  const lipL = `M ${pt(cx - mw / 2, my)} Q ${pt(cx, my + 0.4)} ${pt(cx + mw / 2, my)} Q ${pt(cx + mw * 0.22, my + mh * 0.8)} ${pt(cx, my + mh * 0.8)} Q ${pt(cx - mw * 0.22, my + mh * 0.8)} ${pt(cx - mw / 2, my)} Z`
  const lipLine = `M ${pt(cx - mw / 2, my)} Q ${pt(cx, my + 0.5)} ${pt(cx + mw / 2, my)}`

  // ── 머리: 길이·컷 · 펌 · 묶음 · 앞머리
  const hair = { ...DEFAULT_HAIR, ...l.hair }
  const lenCode = hair.length ?? defaultHairLength(l.gender)
  const cut = hair.length == null && l.gender === 'MALE' ? 'DANDY' : hair.cut
  const byLen = LEN_BY[lenCode] ?? 5
  const li = typeof byLen === 'number' ? byLen : (byLen[cut] ?? byLen.BASIC)
  const layer = li >= 5 ? (cut === 'LAYERED' ? 1 : cut === 'HUSH' ? 2 : 0) : 0
  const perm = hair.perm
  const tieRaw = li >= 6 ? hair.tie : 'DOWN'
  const bunOn = tieRaw === 'BUN', tied = tieRaw === 'PONY', half = tieRaw === 'HALF'
  const upE = tied || bunOn
  const wav = perm === 'S_CURL' ? 2.2 : perm === 'HIPPIE' ? 3.2 : 0
  const ccurl = perm === 'C_CURL'
  const vol = perm === 'VOLUME' ? 2.2 : perm === 'HIPPIE' ? 1.4 : wav ? 0.6 : 0
  const fullB = hair.bangs === 'FULL', seeB = hair.bangs === 'SEE_THROUGH', curB = hair.bangs === 'CURTAIN'
  const mshort = li <= 3
  const sideX = [0.7, 0.9, 1.8, 2.3, 2.3, 2.4, 2.4, 2.4][li] + cw / 2 + (upE ? -0.9 : vol * 0.6) + (layer === 2 && !upE ? 1.5 : 0)
  const hairTop = top - [2.8, 5, 4, 4, 4, 3.5, 3.5, 3.5][li] - vol - (layer === 2 ? 3.4 : 0)
  const sideBot = upE ? eyeY - 4 : [eyeY - 5, eyeY - 8, eyeY + 2, eyeY + 5, eyeY + 5, eyeY + 7, eyeY + 7, eyeY + 7][li]
  const partX = curB ? cx : mshort ? cx - 2 : cx - 4
  const hairline = `L ${pt(cx + cw / 2 - 1.2, eyeY - 2)} Q ${pt(cx + cw / 2 - 1.5, top + H * 0.2)} ${pt(cx + cw * 0.15, top + H * 0.16)} Q ${pt(cx + 1, top + H * 0.12)} ${pt(partX, top + H * 0.15)} Q ${pt(cx - cw * 0.32, top + H * 0.18)} ${pt(cx - cw / 2 + 1.2, eyeY - 2)}`
  const cap = `M ${pt(cx - sideX, sideBot)} C ${pt(cx - sideX - 1.2, top + H * 0.02)} ${pt(cx - cw * 0.38, hairTop)} ${pt(cx, hairTop)} C ${pt(cx + cw * 0.38, hairTop)} ${pt(cx + sideX + 1.2, top + H * 0.02)} ${pt(cx + sideX, sideBot)} L ${pt(cx + cw / 2 - 1.2, sideBot)} ${hairline} L ${pt(cx - cw / 2 + 1.2, sideBot)} Z`
  let strands = [-0.85, -0.45, -0.1, 0.3, 0.7].map((k) => `M ${pt(partX + k * 3, top + H * 0.13)} Q ${pt(cx + k * cw * 0.45, hairTop + 0.9)} ${pt(cx + k * cw * 0.6, top + H * (0.12 + 0.17 * Math.abs(k)))}`).join(' ')
  if (vol >= 1.4 || wav)
    strands += ' ' + [-0.6, -0.25, 0.1, 0.45].map((k, i) => {
      const x = cx + k * cw * 0.5, y = hairTop + 2.5 + (i % 2) * 1.5
      return `M ${pt(x - 1.6, y)} Q ${pt(x, y - 2)} ${pt(x + 1.6, y)} Q ${pt(x + 2.4, y + 1.6)} ${pt(x + 0.8, y + 2.4)}`
    }).join(' ')
  const shine = `M ${pt(cx - cw * 0.42, top + H * 0.14)} Q ${pt(cx - cw * 0.22, hairTop + 0.6)} ${pt(cx + cw * 0.08, top + H * 0.03)}`
  const partY0 = fullB || seeB || curB ? top + H * 0.01 : top + H * 0.15
  const part = `M ${pt(partX, partY0)} Q ${pt(partX + 0.6, (hairTop + partY0) / 2)} ${pt(partX + 1.2, hairTop + 2.2)}`
  const twoBlock = li === 1
    ? `M ${pt(cx - cw / 2 - 0.6, eyeY - 9)} L ${pt(cx - cw / 2 - 0.4, eyeY - 1)} L ${pt(cx - cw / 2 + 1.4, eyeY - 1)} L ${pt(cx - cw / 2 + 1.4, eyeY - 9)} Z M ${pt(cx + cw / 2 + 0.6, eyeY - 9)} L ${pt(cx + cw / 2 + 0.4, eyeY - 1)} L ${pt(cx + cw / 2 - 1.4, eyeY - 1)} L ${pt(cx + cw / 2 - 1.4, eyeY - 9)} Z`
    : ''

  // 풀뱅: 관자놀이 쪽이 조금 긴 둥근 선, 끝은 가늘게 나눈다.
  const L0 = cx - cw / 2 + 0.4, R0 = cx + cw / 2 - 0.4, yT = top + H * 0.04
  const edge = (t) => by + 1.3 + 2.4 * Math.pow(Math.abs(t - 0.5) * 2, 2.4)
  let bangs = ''
  if (fullB) {
    bangs = `M ${pt(L0 - 0.6, eyeY - 4)} C ${pt(L0 - 0.8, top + H * 0.1)} ${pt(cx - cw * 0.25, yT)} ${pt(cx, yT)} C ${pt(cx + cw * 0.25, yT)} ${pt(R0 + 0.8, top + H * 0.1)} ${pt(R0 + 0.6, eyeY - 4)} L ${pt(R0 + 0.4, edge(0))}`
    const NB = 15
    for (let i = 1; i <= NB; i++) {
      const t = i / NB, tm = (i - 0.5) / NB
      const x = R0 + 0.4 - (R0 - L0 + 0.8) * t, xm = R0 + 0.4 - (R0 - L0 + 0.8) * tm
      const j = (((i * 37) % 5) - 2) * 0.16
      bangs += ` Q ${pt(xm, edge(tm) + 0.7)} ${pt(x, edge(t) - (i % 2 ? 0 : 0.85) + j)}`
    }
    bangs += ' Z'
  }
  const bangStrands = fullB
    ? [-0.9, -0.68, -0.45, -0.22, 0, 0.22, 0.45, 0.68, 0.9].map((k, i) => `M ${pt(cx + k * cw * 0.36, yT + 1.5)} Q ${pt(cx + k * cw * 0.44, top + H * 0.17)} ${pt(cx + k * cw * 0.47 + (i % 2 ? 0.3 : -0.3), edge(0.5 + k / 2) - 0.6)}`).join(' ')
    : ''
  // 시스루 뱅: 가는 가닥 사이로 이마가 보인다.
  const seeX = [-0.95, -0.78, -0.58, -0.4, -0.22, -0.06, 0.1, 0.26, 0.42, 0.6, 0.8, 0.96]
  const y0s = top + H * 0.09
  const see = seeB
    ? `M ${pt(cx - cw * 0.44, top + H * 0.15)} Q ${pt(cx, top + H * 0.02)} ${pt(cx + cw * 0.44, top + H * 0.15)} Q ${pt(cx, top + H * 0.09)} ${pt(cx - cw * 0.44, top + H * 0.15)} Z ` +
      seeX.map((k, i) => {
        const side = Math.abs(k) > 0.72, x = cx + k * cw * 0.47
        const tip = by + (side ? 3.4 : 0.2) + ((i * 7) % 3) * 0.35, dr = k * (side ? 2.4 : 1.3) + (i % 2 ? 0.3 : -0.3), w0 = side ? 1.25 : 0.8 + ((i * 3) % 3) * 0.12
        return `M ${pt(x - w0, y0s)} C ${pt(x - w0 * 0.8, y0s + 3)} ${pt(x + dr * 0.5 - w0 * 0.3, tip - 2.5)} ${pt(x + dr, tip)} C ${pt(x + dr * 0.5 + w0 * 0.25, tip - 2.8)} ${pt(x + w0 * 0.9, y0s + 3)} ${pt(x + w0, y0s)} Z`
      }).join(' ')
    : ''
  // 커튼 뱅: 가운데서 갈라져 양옆으로 흐른다.
  const curtain = curB
    ? [-1, 1].map((s) => `M ${pt(cx + s * 0.5, yT + 0.6)} Q ${pt(cx + s * cw * 0.08, by - 1.5)} ${pt(cx + s * cw * 0.24, by + 1.2)} Q ${pt(cx + s * cw * 0.4, by + 3.2)} ${pt(cx + s * (cw / 2 + 0.3), eyeY + 6)} L ${pt(cx + s * (cw / 2 + 0.9), top + H * 0.14)} Q ${pt(cx + s * cw * 0.32, yT - 0.4)} ${pt(cx + s * 0.5, yT + 0.6)} Z`).join(' ')
    : ''

  // 물결 테두리
  const wavyEdge = (s, x0, y0, x1, y1, a, bulge) => {
    const n = a ? Math.max(2, Math.round((y1 - y0) / 8)) : 1
    const P = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
    const segs = []
    for (let i = 1; i <= n; i++) {
      const m = P((i - 0.5) / n)
      segs.push({ c: [m[0] + s * (a ? (i % 2 ? a : -a) : bulge), m[1]], e: P(i / n), s0: P((i - 1) / n) })
    }
    return { down: segs.map((g) => ` Q ${pt(...g.c)} ${pt(...g.e)}`).join(''), up: segs.slice().reverse().map((g) => ` Q ${pt(...g.c)} ${pt(...g.s0)}`).join('') }
  }
  const curlShape = (x0, y0, s, w) => `M ${pt(x0, y0 - 3)} Q ${pt(x0 + s * 0.9, y0 + 1)} ${pt(x0 - s * w * 0.4, y0 + 2.6)} Q ${pt(x0 - s * (w + 0.8), y0 + 3)} ${pt(x0 - s * (w + 1.4), y0 + 0.2)} Q ${pt(x0 - s * (w + 0.4), y0 + 0.9)} ${pt(x0 - s * w * 0.9, y0 - 0.6)} L ${pt(x0 - s * w * 0.9, y0 - 3)} Z`
  const flipShape = (x0, y0, s) => `M ${pt(x0 - s * 2.4, y0 - 3)} Q ${pt(x0 + s * 0.4, y0 + 0.8)} ${pt(x0 + s * 3.2, y0 + 0.6)} Q ${pt(x0 + s * 4.6, y0 + 0.2)} ${pt(x0 + s * 4.8, y0 - 1.6)} Q ${pt(x0 + s * 3.4, y0 - 0.6)} ${pt(x0 + s * 1.2, y0 - 2.6)} Z`
  const curlOn = (ccurl || layer === 1) && li >= 5 && !upE
  const flipOn = layer === 2 && !ccurl && li >= 5 && !upE

  // 뒷머리
  let back = '', backStrands = '', backTips = '', backCurl = '', backFlip = ''
  if (li >= 3 && !upE) {
    const bw = sideX + (li >= 7 ? 3.5 : li === 6 ? 2.5 : 1.5) + wav * 0.8
    const endY = [0, 0, 0, eyeY + 14, chinY - 2, chinY + 3, sY + 5, sY + 50][li]
    const endW = [0, 0, 0, cw / 2 + 1.5, cw / 2 + 2, cw / 2 + 2.2, bw + 3, bw + 3][li] + wav * 1.2 - (ccurl ? 1.2 : 0) - (layer === 2 ? 2.4 : layer ? 0.3 : 0)
    const bb = 1.2 + (layer === 2 ? 2.2 : layer ? 2.6 : 0)
    const R = wavyEdge(1, cx + bw, eyeY, cx + endW, endY, wav, bb), Lw = wavyEdge(-1, cx - bw, eyeY, cx - endW, endY, wav, bb)
    const hemDy = ccurl || li <= 5 ? -1.5 : 3
    back = `M ${pt(cx, hairTop)} C ${pt(cx + bw * 0.75, hairTop)} ${pt(cx + bw, top + H * 0.25)} ${pt(cx + bw, eyeY)}${R.down} Q ${pt(cx, endY + hemDy)} ${pt(cx - endW, endY)}${Lw.up} C ${pt(cx - bw, top + H * 0.25)} ${pt(cx - bw * 0.75, hairTop)} ${pt(cx, hairTop)} Z`
    const NT = layer === 2 ? 13 : 7
    for (let i = 0; i < NT; i++) {
      const t = (i + 0.5) / NT, x = cx - endW + 2 * endW * t, y = endY + 2 * t * (1 - t) * hemDy, w = (endW / NT) * (layer === 2 ? 0.8 : 1.15)
      let Lt = layer === 2 ? 2.4 + ((i * 5) % 4) * 0.7 : layer === 1 ? 1.3 : 2.2 + ((i * 3) % 3) * 0.5
      if (curlOn) Lt *= 0.6
      const dx = (t - 0.5) * 2 * (layer === 2 ? 1.6 : layer === 1 ? -0.8 : 0.4)
      backTips += ` M ${pt(x - w, y - 2.5)} C ${pt(x - w * 0.6, y + Lt * 0.4)} ${pt(x + dx * 0.4 - w * 0.2, y + Lt * 0.8)} ${pt(x + dx, y + Lt)} C ${pt(x + dx * 0.5 + w * 0.3, y + Lt * 0.6)} ${pt(x + w * 0.6, y + Lt * 0.2)} ${pt(x + w, y - 2.5)} Z`
    }
    backStrands = [-1, 1].map((s) => `M ${pt(cx + s * (bw - 2), eyeY + 4)} Q ${pt(cx + s * (endW - 1 + wav), (eyeY + endY) / 2)} ${pt(cx + s * (endW - 2.5), endY - 2)} M ${pt(cx + s * (bw - 4.5), eyeY + 8)} Q ${pt(cx + s * (endW - 4 - wav), (eyeY + endY) / 2 + 4)} ${pt(cx + s * (endW - 5.5), endY - 1)}`).join(' ')
    if (curlOn) backCurl = [-1, 1].map((s) => curlShape(cx + s * endW, endY - 1.5, s, layer === 1 ? 7 : 5)).join(' ')
    if (flipOn) backFlip = [-1, 1].map((s) => flipShape(cx + s * endW, endY - 1, s)).join(' ')
  }
  // 포니테일(앞에서 보면 한쪽 어깨 뒤로 떨어진다)
  let tail = ''
  if (tied) {
    const tEnd = li === 6 ? sY + 14 : sY + 44, tx = cx + sideX
    const o = wavyEdge(1, tx + 6, top + H * 0.5, tx + 4, tEnd, wav, 3), i2 = wavyEdge(1, tx + 0.5, top + H * 0.55, tx + 0.5, tEnd - 3, wav, 1)
    tail = `M ${pt(cx + cw * 0.28, top + H * 0.22)} C ${pt(tx + 7, top + H * 0.26)} ${pt(tx + 7, top + H * 0.4)} ${pt(tx + 6, top + H * 0.5)}${o.down} Q ${pt(tx + 2, tEnd + 2)} ${pt(tx + 0.5, tEnd - 3)}${i2.up} Z`
  }
  // 옆머리(얼굴 옆)
  let locks = '', lockStrands = '', lockTips = '', lockCurl = '', lockFlip = ''
  if (li >= 3 && !upE) {
    const lockEnd = [0, 0, 0, eyeY + 9, eyeY + 11, chinY + 2, sY + 6, sY + 32][li]
    const lockOut = [0, 0, 0, 1.8, 0.8, 0.6, 6.5, 4][li] + wav * 0.6 - (ccurl ? 0.8 : 0) + (layer === 2 ? 0.8 : layer ? 0.4 : 0)
    const lw0 = [0, 0, 0, 3, 3, 3.5, 7, 5][li], lw = lw0 * (layer === 2 ? 0.38 : layer ? 0.75 : 1)
    const lb = (li >= 6 ? 3 : 1.2) + (layer === 2 ? 3.4 : layer ? 2.2 : 0)
    locks = [-1, 1].map((s) => {
      const o = wavyEdge(s, cx + s * (sideX + 0.3), eyeY - 6, cx + s * (cw / 2 + lockOut), lockEnd, wav * 0.8, lb)
      const n2 = wavyEdge(s, cx + s * (cw / 2 - 1.6), eyeY - 6, cx + s * (cw / 2 + lockOut - lw), lockEnd - 1.5, wav * 0.8, -0.8 - (layer === 1 ? 1.4 : 0))
      return `M ${pt(cx + s * (sideX + 0.3), eyeY - 6)}${o.down} Q ${pt(cx + s * (cw / 2 + lockOut - lw / 2), lockEnd + (ccurl ? -0.5 : 1.5))} ${pt(cx + s * (cw / 2 + lockOut - lw), lockEnd - (ccurl ? 3 : 1.5))}${n2.up} Z`
    }).join(' ')
    lockStrands = [-1, 1].map((s) => {
      const m = wavyEdge(s, cx + s * (cw / 2 + 0.4), eyeY - 3, cx + s * (cw / 2 + lockOut - lw / 2), lockEnd - 1.5, wav * 0.8, 0.6)
      return `M ${pt(cx + s * (cw / 2 + 0.4), eyeY - 3)}${m.down}`
    }).join(' ')
    const lt = (layer === 2 ? 3.8 : layer ? 1.2 : 2) * (curlOn ? 0.6 : 1), ld = layer === 2 ? 1.2 : layer ? -0.8 : 0.2
    lockTips = [-1, 1].map((s) => [0.2, 0.7].map((q, j) => {
      const x = cx + s * (cw / 2 + lockOut - lw * q), y = lockEnd - 1 + j * 0.6, w = Math.max(0.8, lw * 0.25)
      return `M ${pt(x - w, y - 1.5)} Q ${pt(x - w * 0.3, y + lt * 0.6)} ${pt(x + s * ld, y + lt)} Q ${pt(x + w * 0.3, y + lt * 0.6)} ${pt(x + w, y - 1.5)} Z`
    }).join(' ')).join(' ')
    if (curlOn) lockCurl = [-1, 1].map((s) => curlShape(cx + s * (cw / 2 + lockOut), lockEnd - 1, s, Math.max(lw, 3))).join(' ')
    if (flipOn) lockFlip = [-1, 1].map((s) => flipShape(cx + s * (cw / 2 + lockOut), lockEnd - 0.5, s)).join(' ')
  }

  // ── 안경
  const gt = l.glasses && l.glasses !== 'NONE' && ['ROUND', 'SQUARE', 'HORN', 'RIMLESS'].includes(l.glasses) ? l.glasses : null
  const gW = ew + 4.6, gH = 8.4, gY = eyeY - gH / 2 + 0.3
  const gLX = cx - gap - gW / 2, gRX = cx + gap - gW / 2
  const gRx = gt === 'ROUND' ? gW / 2 : gt === 'HORN' ? 2.6 : gt === 'RIMLESS' ? 2 : 1.2
  const gRy = gt === 'ROUND' ? gH / 2 : gRx
  const gSw = gt === 'HORN' ? 1.4 : gt === 'RIMLESS' ? 0.45 : 0.75

  // ── 색
  const skin = SKIN_HEX[l.skinTone] ?? SKIN_HEX.UNKNOWN
  const skinShade = mix(skin, -0.1), skinDeep = mix(skin, -0.32), skinLight = mix(skin, 0.16)
  const hairC = HAIR_HEX[l.hairColor] ?? HAIR_HEX.BLACK
  const hairLight = mix(hairC, 0.22), hairDark = mix(hairC, -0.38), browC = mix(hairC, 0.05)
  const tint = PERSONAL_COLOR_TINT[l.personalColor] ?? PERSONAL_COLOR_TINT.UNKNOWN
  const lipT = blend('#C8615C', tint.lip, 0.55)
  const frame = FRAME_HEX[l.glassesColor] ?? FRAME_HEX.BLACK

  const P = (d, attrs) => (d ? `<path d="${d}" ${attrs}/>` : '')
  const HF = 'fill="url(#hhg)"'
  const strand = (op = 0.5, w = 0.35) => `fill="none" stroke="${hairDark}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"`
  const defs = `<linearGradient id="hhg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hairLight}"/><stop offset=".45" stop-color="${hairC}"/><stop offset="1" stop-color="${hairDark}"/></linearGradient>
<linearGradient id="hhs" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
<radialGradient id="hsk" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${skinLight}"/><stop offset=".6" stop-color="${skin}"/><stop offset="1" stop-color="${skinShade}"/></radialGradient>
<clipPath id="hel"><path d="${eL.d}"/></clipPath><clipPath id="her"><path d="${eR.d}"/></clipPath>`

  const backParts = [
    P(tail, HF),
    P(back, HF),
    P(back, 'fill="url(#hhs)"'),
    P(backTips.trim(), HF),
    P(backCurl, `fill="${hairDark}"`),
    P(backFlip, HF),
    P(backStrands, strand(0.45)),
    half ? `<ellipse cx="${r1(cx)}" cy="${r1(hairTop + 1)}" rx="4.2" ry="2.8" fill="${hairDark}"/>` : '',
    bunOn ? `<ellipse cx="${r1(cx)}" cy="${r1(hairTop - 3.5)}" rx="6.6" ry="5.6" fill="url(#hhg)"/>` + P(`M ${pt(cx - 4.5, hairTop - 4)} Q ${pt(cx, hairTop - 9)} ${pt(cx + 4.5, hairTop - 4)} M ${pt(cx - 3, hairTop - 2)} Q ${pt(cx + 1, hairTop - 6)} ${pt(cx + 4, hairTop - 1.5)}`, strand(0.5, 0.4)) : '',
    tied ? `<ellipse cx="${r1(cx + sideX + 1.5)}" cy="${r1(top + H * 0.3)}" rx="1.6" ry="1.2" fill="${hairDark}"/>` : '',
  ].join('')

  const eye = (g, clip) =>
    `<path d="${g.d}" fill="#FBFAF7"/><g clip-path="url(#${clip})"><circle cx="${r1(g.x + (g === eL ? -0.2 : 0.2))}" cy="${r1(irY)}" r="${r1(ir)}" fill="#3A2A22"/><circle cx="${r1(g.x + (g === eL ? -0.2 : 0.2))}" cy="${r1(irY)}" r="${r1(ir * 0.45)}" fill="#120D0B"/><circle cx="${r1(g.x + ir * 0.3)}" cy="${r1(irY - ir * 0.4)}" r=".7" fill="#fff"/></g>`
  const glasses = gt
    ? `<g opacity="${gt === 'RIMLESS' ? 0.75 : 1}">` +
      P([-1, 1].map((s) => { const ox = cx + s * (gap + gW / 2); return `M ${pt(ox, gY + 1.6)} L ${pt(ox + s * 0.9, gY + 1.4)} L ${pt(cx + s * (cw / 2 + 0.8), eyeY - 0.6)} L ${pt(cx + s * (cw / 2 + 2.6), eyeY + 0.2)}` }).join(' '), `fill="none" stroke="${frame}" stroke-width="${gSw}" stroke-linecap="round"`) +
      [gLX, gRX].map((x) => `<rect x="${r1(x)}" y="${r1(gY)}" width="${r1(gW)}" height="${gH}" rx="${r1(gRx)}" ry="${r1(gRy)}" fill="#CFE2EF" fill-opacity=".16" stroke="${frame}" stroke-width="${gSw}"/>`).join('') +
      (gt === 'HORN' ? P([gLX, gRX].map((x) => `M ${pt(x + 0.8, gY + 0.4)} L ${pt(x + gW - 0.8, gY + 0.4)}`).join(' '), `fill="none" stroke="${frame}" stroke-width="2.1" stroke-linecap="round"`) : '') +
      P(`M ${pt(gLX + gW, eyeY - 0.8)} Q ${pt(cx, eyeY - 2.8)} ${pt(gRX, eyeY - 0.8)}`, `fill="none" stroke="${frame}" stroke-width="${gSw}"`) +
      P([gLX, gRX].map((x) => `M ${pt(x + gW * 0.2, gY + gH * 0.78)} L ${pt(x + gW * 0.48, gY + gH * 0.2)}`).join(' '), 'fill="none" stroke="#fff" stroke-width=".7" stroke-opacity=".75" stroke-linecap="round"') +
      '</g>'
    : ''

  const frontParts = [
    `<ellipse cx="${r1(cx + 0.8)}" cy="${r1(chinY + 1.5)}" rx="${r1(Math.max(jw / 2 - 2, 6.4))}" ry="2.2" fill="${skinDeep}" opacity=".14"/>`,
    `<ellipse cx="${r1(earLX)}" cy="${r1(earY)}" rx="2.2" ry="3.6" fill="${skinShade}"/><ellipse cx="${r1(earRX)}" cy="${r1(earY)}" rx="2.2" ry="3.6" fill="${skinShade}"/>`,
    P(earIn, `fill="none" stroke="${skinDeep}" stroke-width=".45" stroke-opacity=".6"`),
    P(head, 'fill="url(#hsk)"'),
    `<ellipse cx="${r1(cx - gap - 1.5)}" cy="${r1(eyeY + 5.6)}" rx="3.4" ry="2" fill="${tint.blush}" opacity=".38"/><ellipse cx="${r1(cx + gap + 1.5)}" cy="${r1(eyeY + 5.6)}" rx="3.4" ry="2" fill="${tint.blush}" opacity=".38"/>`,
    eye(eL, 'hel'),
    eye(eR, 'her'),
    P(`${eL.lash} ${eR.lash}`, 'fill="none" stroke="#2A201B" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"'),
    P(`${eL.lower} ${eR.lower}`, `fill="none" stroke="${skinDeep}" stroke-width=".35" stroke-opacity=".5"`),
    l.lid === 'DOUBLE' ? P(`${eL.lid} ${eR.lid}`, `fill="none" stroke="${skinDeep}" stroke-width=".4" stroke-opacity=".7"`) : '',
    P(brows, `fill="none" stroke="${browC}" stroke-width="${BR[1]}" stroke-opacity="${BR[2]}" stroke-linecap="round"`),
    P(noseBridge, `fill="none" stroke="${skinShade}" stroke-width=".5" stroke-opacity=".5"`),
    P(nose, `fill="none" stroke="${skinDeep}" stroke-width=".6" stroke-opacity=".7" stroke-linecap="round"`),
    P(lipU, `fill="${lipT}"`),
    P(lipL, `fill="${mix(lipT, 0.18)}"`),
    P(lipLine, `fill="none" stroke="${mix(lipT, -0.25)}" stroke-width=".45"`),
    P(twoBlock, `fill="${hairDark}" opacity=".55"`),
    P(cap, HF),
    P(cap, 'fill="url(#hhs)"'),
    P(strands, strand(0.45)),
    fullB || seeB || curB ? '' : P(part, `fill="none" stroke="${mix(skin, -0.18)}" stroke-width=".45" stroke-linecap="round" stroke-opacity=".4"`),
    P(bangs, HF),
    P(bangStrands, strand(0.55, 0.45)),
    P(see, HF),
    P(curtain, HF),
    P(locks, HF),
    P(lockTips, HF),
    P(lockCurl, `fill="${hairDark}"`),
    P(lockFlip, HF),
    P(lockStrands, strand(0.5)),
    P(shine, 'fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".22"'),
    glasses,
  ].join('')

  return { defs, back: backParts, front: frontParts }
}
