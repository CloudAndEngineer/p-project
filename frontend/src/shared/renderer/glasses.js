// 실사 사진 위에 안경을 그린다(브라우저 안, 크레딧 없음). 얼굴 랜드마크로 위치 · 크기 · 기울기를 맞춘다.
// eyes: { left: [x, y], right: [x, y] } 사진에서 왼쪽 · 오른쪽 눈 중심(px), faceWidth: 관자놀이 사이 폭(px)
// shape: ROUND · SQUARE · HORN · RIMLESS, color: 테 색 hex
// 나중에 실제 안경 사진(투명 PNG)으로 바꿀 때도 같은 자리 계산을 쓴다.

const SHAPES = {
  ROUND: { w: 0.78, h: 0.76, r: 0.5, line: 0.03, top: 1 },
  SQUARE: { w: 0.84, h: 0.6, r: 0.16, line: 0.034, top: 1 },
  HORN: { w: 0.84, h: 0.62, r: 0.22, line: 0.048, top: 1.35 },
  RIMLESS: { w: 0.82, h: 0.58, r: 0.24, line: 0.012, top: 1 },
}

const mix = (hex, amount) => {
  const v = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  const t = amount > 0 ? 255 : 0
  const k = Math.abs(amount)
  return `rgb(${v.map((c) => Math.round(c + (t - c) * k)).join(',')})`
}

function lensPath(ctx, cx, w, h, r) {
  const x = cx - w / 2
  const y = -h / 2
  const rr = Math.min(r * h, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr)
  // 아래쪽은 살짝 둥글게(실제 안경 렌즈처럼)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr * 1.2, y + h)
  ctx.lineTo(x + rr * 1.2, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr)
  ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}

// 둥근테(보스턴 · 판토형): 위는 조금 평평하고 아래는 둥근 렌즈, 가는 금속 브리지, 코받침, 테 두께감, 피부에 떨어지는 그림자
function roundPath(ctx, cx, w, h) {
  // 원에 가까운 초타원(n=2.15). 위쪽만 6% 평평하게 해서 판토형 느낌
  const n = 2.15
  const steps = 72
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const c = Math.cos(t)
    const sn = Math.sin(t)
    const x = cx + (w / 2) * Math.sign(c) * Math.abs(c) ** (2 / n)
    let y = (h / 2) * Math.sign(sn) * Math.abs(sn) ** (2 / n)
    if (y < 0) y *= 0.94
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function drawRound(ctx, { eyes, faceWidth }, color) {
  const [lx, ly] = eyes.left
  const [rx, ry] = eyes.right
  const d = Math.hypot(rx - lx, ry - ly)
  if (d < 4) return
  const angle = Math.atan2(ry - ly, rx - lx)
  const w = d * 0.78
  const h = d * 0.75
  const line = Math.max(1, d * 0.026)
  const offset = d * 0.55
  const metal = /^#(c8a23c|9ea3a8)$/i.test(color)

  ctx.save()
  ctx.translate((lx + rx) / 2, (ly + ry) / 2 + d * 0.05)
  ctx.rotate(angle)

  // 1) 피부에 떨어지는 그림자(테보다 살짝 아래 · 흐리게)
  ctx.save()
  ctx.filter = `blur(${Math.max(1, d * 0.035)}px)`
  ctx.globalAlpha = 0.22
  ctx.strokeStyle = '#2a1f1a'
  ctx.lineWidth = line * 1.6
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(0, d * 0.05)
    roundPath(ctx, side * offset, w, h)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  for (const side of [-1, 1]) {
    const cx = side * offset
    // 2) 렌즈: 거의 투명 + 가장자리만 아주 옅게 어둡게(렌즈 두께) + 위쪽 비스듬한 반사
    ctx.save()
    roundPath(ctx, cx, w, h)
    ctx.clip()
    const edge = ctx.createRadialGradient(cx, 0, Math.min(w, h) * 0.32, cx, 0, Math.max(w, h) * 0.56)
    edge.addColorStop(0, 'rgba(255,255,255,0)')
    edge.addColorStop(1, 'rgba(60,70,90,0.10)')
    ctx.fillStyle = edge
    ctx.fillRect(cx - w, -h, w * 2, h * 2)
    const glare = ctx.createLinearGradient(cx - w / 2, -h / 2, cx + w * 0.1, h * 0.1)
    glare.addColorStop(0, 'rgba(255,255,255,0)')
    glare.addColorStop(0.45, 'rgba(255,255,255,0.14)')
    glare.addColorStop(0.55, 'rgba(255,255,255,0)')
    ctx.fillStyle = glare
    ctx.fillRect(cx - w, -h, w * 2, h * 2)
    ctx.restore()

    // 3) 테: 바깥 진한 선 + 안쪽 가는 밝은 선(테 두께감)
    ctx.save()
    roundPath(ctx, cx, w, h)
    ctx.lineJoin = 'round'
    ctx.lineWidth = line
    if (metal) {
      const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2)
      g.addColorStop(0, mix(color, 0.5))
      g.addColorStop(0.5, color)
      g.addColorStop(1, mix(color, -0.3))
      ctx.strokeStyle = g
    } else {
      ctx.strokeStyle = color
    }
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.translate(cx, 0)
    ctx.scale(0.955, 0.94)
    roundPath(ctx, 0, w, h)
    ctx.lineWidth = Math.max(0.5, line * 0.28)
    ctx.strokeStyle = metal ? 'rgba(255,255,255,0.55)' : mix(color, 0.35)
    ctx.globalAlpha = 0.55
    ctx.stroke()
    ctx.restore()

    // 4) 위쪽 반사(테 윗부분 짧은 하이라이트)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.22, -h / 2 + line * 0.15)
    ctx.quadraticCurveTo(cx - w * 0.05, -h / 2 - line * 0.35, cx + w * 0.12, -h / 2 + line * 0.1)
    ctx.lineWidth = Math.max(0.5, line * 0.3)
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.stroke()
    ctx.restore()

    // 5) 코받침: 렌즈 안쪽 아래의 작은 투명 패드
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(cx - side * w * 0.44, h * 0.12, d * 0.03, d * 0.055, side * 0.35, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.strokeStyle = 'rgba(80,80,80,0.35)'
    ctx.lineWidth = Math.max(0.5, line * 0.25)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // 6) 다리: 바깥 위쪽에서 관자놀이 쪽으로 짧게(정면이라 대부분 머리카락 뒤로 숨는다)
    const outer = cx + (side * w) / 2
    const reach = Math.max(0, faceWidth / 2 - Math.abs(outer)) * 0.85
    if (reach > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(outer - side * line * 0.4, -h * 0.22)
      ctx.lineTo(outer + side * reach, -h * 0.17)
      ctx.lineWidth = line * 0.75
      ctx.lineCap = 'round'
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.85
      ctx.stroke()
      ctx.restore()
    }
  }

  // 7) 브리지: 렌즈 위쪽 1/3 높이를 잇는 가는 아치(금속 느낌)
  ctx.save()
  const inner = offset - w / 2 + line * 0.3
  ctx.beginPath()
  ctx.moveTo(-inner, -h * 0.2)
  ctx.bezierCurveTo(-inner * 0.4, -h * 0.36, inner * 0.4, -h * 0.36, inner, -h * 0.2)
  ctx.lineWidth = line * 0.7
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

export function drawGlasses(ctx, { eyes, faceWidth }, shape, color) {
  if (shape === 'ROUND') return drawRound(ctx, { eyes, faceWidth }, color)
  const spec = SHAPES[shape]
  if (!spec) return
  const [lx, ly] = eyes.left
  const [rx, ry] = eyes.right
  const d = Math.hypot(rx - lx, ry - ly)
  if (d < 4) return
  const angle = Math.atan2(ry - ly, rx - lx)
  const w = d * spec.w
  const h = d * spec.h
  const line = Math.max(1, d * spec.line)
  const metal = color && /^#(c8a23c|9ea3a8)$/i.test(color)
  const rimless = shape === 'RIMLESS'

  ctx.save()
  ctx.translate((lx + rx) / 2, (ly + ry) / 2 + d * 0.04)
  ctx.rotate(angle)

  for (const side of [-1, 1]) {
    const cx = side * d * 0.55
    // 렌즈: 아주 옅은 푸른빛 + 비스듬한 반사광
    lensPath(ctx, cx, w, h, spec.r)
    ctx.fillStyle = 'rgba(210, 225, 245, 0.06)'
    ctx.fill()
    const glare = ctx.createLinearGradient(cx - w / 2, -h / 2, cx + w / 2, h / 2)
    glare.addColorStop(0, 'rgba(255,255,255,0)')
    glare.addColorStop(0.38, 'rgba(255,255,255,0.12)')
    glare.addColorStop(0.46, 'rgba(255,255,255,0)')
    ctx.fillStyle = glare
    ctx.fill()

    // 테: 얼굴 위에 드리우는 옅은 그림자 → 테
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)'
    ctx.shadowBlur = d * 0.05
    ctx.shadowOffsetY = d * 0.025
    lensPath(ctx, cx, w, h, spec.r)
    ctx.lineWidth = line
    ctx.lineJoin = 'round'
    if (metal || rimless) {
      const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2)
      g.addColorStop(0, mix(color, 0.45))
      g.addColorStop(0.5, color)
      g.addColorStop(1, mix(color, -0.25))
      ctx.strokeStyle = g
    } else {
      ctx.strokeStyle = color
    }
    ctx.globalAlpha = rimless ? 0.55 : 1
    ctx.stroke()
    ctx.restore()

    // 뿔테: 위쪽 테를 더 두껍게
    if (spec.top > 1) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx - w / 2 + line, -h / 2 + line * 0.2)
      ctx.lineTo(cx + w / 2 - line, -h / 2 + line * 0.2)
      ctx.lineWidth = line * spec.top
      ctx.lineCap = 'round'
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.restore()
    }

    // 테 위쪽 가는 반사(입체감)
    if (!rimless) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx - w * 0.28, -h / 2 - line * 0.1)
      ctx.lineTo(cx + w * 0.12, -h / 2 - line * 0.1)
      ctx.lineWidth = Math.max(0.6, line * 0.22)
      ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'
      ctx.stroke()
      ctx.restore()
    }

    // 다리: 렌즈 바깥에서 관자놀이 쪽으로 짧게(정면이라 대부분 얼굴 뒤로 숨는다)
    const outer = cx + (side * w) / 2
    const reach = Math.max(0, faceWidth / 2 - Math.abs(outer)) * 0.9
    if (reach > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(outer, -h * 0.28)
      ctx.lineTo(outer + side * reach, -h * 0.22)
      ctx.lineWidth = line * (rimless ? 1.2 : 0.8)
      ctx.lineCap = 'round'
      ctx.strokeStyle = color
      ctx.globalAlpha = rimless ? 0.5 : 0.9
      ctx.stroke()
      ctx.restore()
    }
  }

  // 브리지(콧등): 두 렌즈 안쪽 위를 잇는 완만한 아치
  ctx.save()
  ctx.beginPath()
  const inner = d * 0.55 - w / 2
  ctx.moveTo(-inner, -h * 0.18)
  ctx.quadraticCurveTo(0, -h * 0.42, inner, -h * 0.18)
  ctx.lineWidth = line * (rimless ? 1.3 : 0.9)
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = rimless ? 0.6 : 1
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

// MediaPipe 얼굴 랜드마크(468점) → 눈 중심 · 얼굴 폭
export function eyesFromLandmarks(face) {
  const avg = (ids) => [ids.reduce((s, i) => s + face[i][0], 0) / ids.length, ids.reduce((s, i) => s + face[i][1], 0) / ids.length]
  return {
    eyes: { left: avg([33, 133, 159, 145]), right: avg([362, 263, 386, 374]) },
    faceWidth: Math.hypot(face[454][0] - face[234][0], face[454][1] - face[234][1]),
  }
}
