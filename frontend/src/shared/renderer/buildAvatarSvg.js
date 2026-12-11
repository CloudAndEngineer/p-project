// 시안(FitAvatar)의 아바타 그림을 그대로 옮긴 SVG 생성기. React 밖 순수 모듈이다.
// Design Ref: §2.1-1 — 실제 렌더러는 PixiJS 부품 조립 + 메시 변형(0-7 검증 후). 그전까지 화면 자리를 채운다.
// outfit: { top, bottom, shoes, outer } — 각 값은 { kind, color, stripe?, denim?, trim?, pattern?, color2?, print?, printHex?, length?, long? }
// 옷장 등록(shared/model/garments.js templateOf)이 만드는 조각: 상의 tee · longtee · shirt · knit · hoodie, 하의 straight · slim · wide · shorts · skirt(length),
// 아우터 jacket · coat · padding(long), 신발 sneaker · loafer · boots. 무늬는 반복 타일, 프린트는 보조색 도형으로만 그린다(설계 규칙 8번).
// look: 아바타 선택값(look.js). 머리(얼굴·헤어·안경)는 head.js가 그리고, 키·체격·부위 보정은 부위별 배율로 늘이고 줄인다.

import { buildHead } from './head.js'
import { lookScales } from './look.js'

const darken = (hex, f) => {
  const n = parseInt(hex.slice(1), 16)
  const m = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => m(v).toString(16).padStart(2, '0')).join('')
}

// 반복 무늬 타일(옷 색 바탕 + 보조색). 옷 전체에 되풀이한다.
function patternDefs(id, piece) {
  if (!piece?.pattern) return ''
  const c = piece.color, c2 = piece.color2 || '#3A3A3A'
  const tile = {
    STRIPE: `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${c}"/><rect width="6" height="1.8" fill="${c2}"/></pattern>`,
    CHECK: `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${c}"/><rect width="10" height="3" fill="${c2}" opacity=".55"/><rect width="3" height="10" fill="${c2}" opacity=".55"/></pattern>`,
    DOT: `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${c}"/><circle cx="3.5" cy="3.5" r="1.2" fill="${c2}"/></pattern>`,
    FLORAL: `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${c}"/><g fill="${c2}"><circle cx="4" cy="4" r="1.3"/><circle cx="6.2" cy="4" r="1.3"/><circle cx="5.1" cy="2.2" r="1.3"/><circle cx="5.1" cy="5.8" r="1.3"/><circle cx="10" cy="10" r="1"/></g></pattern>`,
  }
  return tile[piece.pattern] ?? ''
}

const PANTS = {
  straight: 'M69 202 L131 202 L133 234 L129 402 L104 402 L101.5 252 L100 246 L98.5 252 L96 402 L71 402 L67 234Z',
  slim: 'M69 202 L131 202 L132 234 L124.5 401 L105 401 L101.5 252 L100 246 L98.5 252 L95 401 L75.5 401 L68 234Z',
  shorts: 'M69 202 L131 202 L135 290 L103 293 L100.5 250 L99.5 250 L97 293 L65 290Z',
  wide: 'M68 202 L132 202 L136 234 L139 402 L104 402 L101.5 252 L100 246 L98.5 252 L96 402 L61 402 L64 234Z',
}
// 스커트 · 원피스 치마 기장: 끝나는 높이(무릎 약 300, 발목 약 400)
const SKIRT_END = { mini: 262, knee: 300, midi: 334, long: 385 }
const skirtPath = (len) => {
  const e = SKIRT_END[len] ?? SKIRT_END.midi
  const k = (e - 202) * 0.08
  return `M69.5 202 L130.5 202 L${(130.5 + k).toFixed(1)} ${e} Q100 ${e + 8} ${(69.5 - k).toFixed(1)} ${e}Z`
}
const SLEEVES = {
  short: ['M73 93 Q62 96 59.5 110 L56 142 L72.5 146 L77 118Z', 'M127 93 Q138 96 140.5 110 L144 142 L127.5 146 L123 118Z'],
  long: ['M73 93 Q61.5 96 59 112 L52.5 192 L47.5 254 L61.5 257.5 L66.5 193 L77 120Z', 'M127 93 Q138.5 96 141 112 L147.5 192 L152.5 254 L138.5 257.5 L133.5 193 L123 120Z'],
  wide: ['M71 90 Q57 94 55 112 L48.5 192 L43.5 256 L62.5 260 L68.5 194 L79 120Z', 'M129 90 Q143 94 145 112 L151.5 192 L156.5 256 L137.5 260 L131.5 194 L121 120Z'],
}
const TORSO = {
  fit: 'M88 88 Q100 97 112 88 L127 93 Q135 97 134 110 L131.5 228 Q100 233 68.5 228 L66 110 Q65 97 73 93Z',
  loose: 'M88 88 Q100 97 112 88 L128 93 Q137 97 136 112 L134 231 Q100 237 66 231 L64 112 Q63 97 72 93Z',
  shirt: 'M88 88 Q100 97 112 88 L127 93 Q135 97 134 110 L131.5 224 Q117 231 100 236 Q83 231 68.5 224 L66 110 Q65 97 73 93Z',
}

// 목(y 62) 아래 길이를 키 배율만큼 늘인다. 머리는 그대로다. 다리(허리 y 202 아래)는 다리 길이 보정만큼 더 늘인다.
const NECK_Y = 62
const HIP_Y = 202
export const AVATAR_VIEWBOX = { width: 140, height: 440 }
const bodyHeight = (s) => NECK_Y + ((HIP_Y - NECK_Y) + (AVATAR_VIEWBOX.height - HIP_Y) * s.leg) * s.sy
export const avatarHeight = (look) => bodyHeight(lookScales(look))
// 시안 머리 좌표(얼굴 중심 x 75, 정수리 y 10) → 몸 좌표(x 100, y 16), 1.38배
const HEAD_FIT = 'translate(100 16) scale(1.38) translate(-75 -10)'

export function buildAvatarSvg(outfit = {}, look) {
  const s = lookScales(look)
  const SK = s.skin, SK2 = darken(SK, -0.09), SK3 = darken(SK, -0.17)
  const at = (sx) => `translate(100 ${NECK_Y}) scale(${sx.toFixed(3)} ${s.sy.toFixed(3)}) translate(-100 -${NECK_Y})`
  const UP = at(s.upper), NECK = at(s.neck), HEAD = `translate(100 66) scale(${s.head.toFixed(3)}) translate(-100 -66) ${HEAD_FIT}`
  const LOW = `${at(s.lower)} translate(100 ${HIP_Y}) scale(1 ${s.leg.toFixed(3)}) translate(-100 -${HIP_Y})`
  const hd = buildHead(s.look)
  const top = outfit.top || { kind: 'tee', color: '#DAD3C6' }
  const bot = outfit.bottom || { kind: 'straight', color: '#B9B2A5' }
  const sho = outfit.shoes || { kind: 'sneaker', color: '#EFECE6' }
  const out = outfit.outer
  const sh = (d) => `<path d="${d}" fill="url(#sh)"/>`
  const line = (d, c, w, op) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${op == null ? 1 : op}"/>`
  const p = []
  let cur = p
  const begin = () => { cur = [] }
  const end = (t) => { p.push(`<g transform="${t}">${cur.join('')}</g>`); cur = p }
  cur.push(`<defs>
<linearGradient id="sk" x1="0" x2="1"><stop offset="0" stop-color="${SK2}"/><stop offset=".4" stop-color="${SK}"/><stop offset=".7" stop-color="${SK}"/><stop offset="1" stop-color="${SK2}"/></linearGradient>
<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".28" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".17"/><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset=".82" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
${hd.defs}
<pattern id="rib" width="3" height="6" patternUnits="userSpaceOnUse"><rect width="1.1" height="6" fill="#000" opacity=".1"/></pattern>
<pattern id="stp" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="${top.color}"/><rect width="1.6" height="5" fill="${top.stripe || '#6F8DBF'}"/></pattern>
${patternDefs('tp', top)}${patternDefs('bp', bot)}
</defs>`)
  begin()
  cur.push(`<ellipse cx="100" cy="425" rx="46" ry="5" fill="#000" opacity=".09"/>`)
  end(LOW)
  begin()
  cur.push(hd.back)
  end(HEAD)
  begin()
  cur.push(`<path d="M71 222 L99 224 L97 401 L80 403 Q74 330 71 222Z" fill="url(#sk)"/><path d="M129 222 L101 224 L103 401 L120 403 Q126 330 129 222Z" fill="url(#sk)"/>`)
  end(LOW)
  begin()
  cur.push(`<path d="M71 96 Q60 99 58 114 L53 190 L49.5 258 Q49 266 50.5 272 L59 272 Q59.8 264 59.8 258 L65.5 190 L74 120Z" fill="url(#sk)"/><path d="M129 96 Q140 99 142 114 L147 190 L150.5 258 Q151 266 149.5 272 L141 272 Q140.2 264 140.2 258 L134.5 190 L126 120Z" fill="url(#sk)"/>`)
  cur.push(`<path d="M72 94 Q100 86 128 94 L130 226 L70 226Z" fill="${SK}"/>`)

  end(UP)

  // 하의
  begin()
  const bc = bot.color, bp = bot.kind === 'skirt' ? skirtPath(bot.length) : PANTS[bot.kind] || PANTS.straight
  cur.push(`<path d="${bp}" fill="${bot.pattern ? 'url(#bp)' : bc}"/>`)
  if (bot.denim) cur.push(`<path d="${bp}" fill="url(#wash)"/>`)
  cur.push(`<path d="M69 202 L131 202 L131.4 211 L68.6 211Z" fill="${darken(bc, -0.1)}"/>`)
  if (bot.kind !== 'skirt') cur.push(line('M100 211 L100 238 Q103 242 106 238 L106 214', darken(bc, -0.3), 0.8))
  cur.push(line('M71 214 Q82 215 87 228 M129 214 Q118 215 113 228', darken(bc, -0.28), 0.8))
  if (bot.denim) cur.push(`<path d="M71.5 216 Q82 217 86 228 M128.5 216 Q118 217 114 228 M101.5 212 L101.5 236" stroke="#E2B66E" stroke-width=".6" stroke-dasharray="1.6 1.2" fill="none" opacity=".75"/>`)
  if (bot.kind === 'skirt') {
    const e = (SKIRT_END[bot.length] ?? SKIRT_END.midi) - 1
    cur.push(line(`M86 213 L${86 - (e - 213) * 0.055} ${e} M100 213 L100 ${e + 4} M114 213 L${114 + (e - 213) * 0.055} ${e}`, darken(bc, -0.22), 0.9, 0.55))
  }
  else if (bot.kind !== 'shorts') cur.push(line('M79 300 Q85 304 91 300 M109 300 Q115 304 121 300 M80 362 Q86 365 92 362 M108 362 Q114 365 120 362 M83 250 Q88 262 86 276', darken(bc, -0.25), 0.9, 0.5))
  else cur.push(line('M75 282 L94 285 M106 285 L125 282', darken(bc, -0.2), 1.2, 0.7))
  cur.push(sh(bp))

  // 신발
  const sc = sho.color
  let shoe = `<path d="M76 400 L96 400 Q100 413 97.5 421 Q86 427 74.5 421 Q72 413 76 400Z" fill="${sc}"/>`
  if (sho.kind === 'sneaker') shoe += `<path d="M74.2 416.5 Q86 421.5 97.8 416.5 L97.5 421 Q86 427 74.5 421Z" fill="#FBFAF7" stroke="#CFC9BE" stroke-width=".5"/>` + line('M82 404 L90 404 M81.5 407.5 L90.5 407.5 M81 411 L91 411', darken(sc, -0.25), 1)
  else if (sho.kind === 'loafer') shoe += line('M79 407 Q86 403.5 93 407', darken(sc, 0.3), 1.3) + `<ellipse cx="83" cy="414" rx="4" ry="2" fill="#fff" opacity=".2"/>`
  else shoe += line('M83 403 L89 403 M82.5 406.5 L89.5 406.5 M82 410 L90 410', darken(sc, 0.25), 0.9) + `<ellipse cx="84" cy="415.5" rx="4.5" ry="2" fill="#fff" opacity=".22"/>`
  shoe += `<path d="M76 400 L96 400 Q100 413 97.5 421 Q86 427 74.5 421 Q72 413 76 400Z" fill="url(#sh)"/>`
  cur.push(`<g>${shoe}</g><g transform="translate(28 0)">${shoe}</g>`)

  end(LOW)

  // 목
  begin()
  cur.push(`<path d="M91 62 L109 62 L110 90 Q100 96 90 90Z" fill="url(#sk)"/><path d="M91 69 Q100 78 109 69 L109 75 Q100 83 91 75Z" fill="${SK3}" opacity=".45"/>`)

  end(NECK)

  // 상의
  begin()
  const tc = top.color
  const tf = top.pattern ? 'url(#tp)' : tc
  if (top.kind === 'hoodie') {
    // 후드: 목 뒤 후드 + 끈 + 캥거루 주머니
    cur.push(`<path d="M80 92 Q78 70 100 66 Q122 70 120 92 Q100 84 80 92Z" fill="${darken(tc, -0.12)}"/>`)
    SLEEVES.long.forEach((d) => cur.push(`<path d="${d}" fill="${tf}"/>${sh(d)}`))
    cur.push(`<path d="M48 247 L61.8 250.5 L61.5 257.5 L47.5 254Z M152 247 L138.2 250.5 L138.5 257.5 L152.5 254Z" fill="${darken(tc, -0.08)}"/>`)
    cur.push(`<path d="${TORSO.loose}" fill="${tf}"/>${sh(TORSO.loose)}`)
    cur.push(`<path d="M66 222 Q100 228 134 222 L134 231 Q100 237 66 231Z" fill="${darken(tc, -0.07)}"/>`)
    cur.push(`<path d="M84 90 Q100 101 116 90" stroke="${darken(tc, -0.2)}" stroke-width="3" fill="none"/>`)
    cur.push(line('M95 96 L94 122 M105 96 L106 122', '#F4F2EC', 1.1))
    cur.push(`<path d="M80 176 L120 176 L126 214 L74 214Z" fill="none" stroke="${darken(tc, -0.22)}" stroke-width=".9"/>`)
  } else if (top.kind === 'longtee') {
    SLEEVES.long.forEach((d) => cur.push(`<path d="${d}" fill="${tf}"/>${sh(d)}`))
    cur.push(`<path d="M48 247 L61.8 250.5 L61.5 257.5 L47.5 254Z M152 247 L138.2 250.5 L138.5 257.5 L152.5 254Z" fill="${darken(tc, -0.08)}"/>`)
    cur.push(`<path d="${TORSO.fit}" fill="${tf}"/>${sh(TORSO.fit)}`)
    cur.push(line('M88 88 Q100 97 112 88', darken(tc, -0.14), 2.6))
    cur.push(line('M80 198 Q86 206 84 218 M120 194 Q114 204 117 216 M71 120 Q76 124 77 132 M129 120 Q124 124 123 132', darken(tc, -0.2), 0.8, 0.55))
  } else if (top.kind === 'tee') {
    SLEEVES.short.forEach((d) => cur.push(`<path d="${d}" fill="${tf}"/>${sh(d)}`))
    cur.push(`<path d="${TORSO.fit}" fill="${tf}"/>${sh(TORSO.fit)}`)
    cur.push(line('M88 88 Q100 97 112 88', top.trim || darken(tc, -0.14), 2.4))
    if (top.trim) cur.push(line('M56.6 140 L72.4 144 M143.4 140 L127.6 144', top.trim, 2.4))
    cur.push(line('M80 198 Q86 206 84 218 M120 194 Q114 204 117 216 M92 140 Q97 150 95 160 M71 120 Q76 124 77 132 M129 120 Q124 124 123 132', darken(tc, -0.2), 0.8, 0.55))
  } else if (top.kind === 'knit') {
    SLEEVES.long.forEach((d) => cur.push(`<path d="${d}" fill="${tc}"/><path d="${d}" fill="url(#rib)"/>${sh(d)}`))
    cur.push(`<path d="M48 247 L61.8 250.5 L61.5 257.5 L47.5 254Z M152 247 L138.2 250.5 L138.5 257.5 L152.5 254Z" fill="${darken(tc, -0.08)}"/>`)
    cur.push(`<path d="${TORSO.loose}" fill="${tf}"/><path d="${TORSO.loose}" fill="url(#rib)"/>${sh(TORSO.loose)}`)
    cur.push(`<path d="M66 222 Q100 228 134 222 L134 231 Q100 237 66 231Z" fill="${darken(tc, -0.07)}"/><path d="M66 222 Q100 228 134 222 L134 231 Q100 237 66 231Z" fill="url(#rib)"/>`)
    cur.push(line('M88 89 Q100 98 112 89', darken(tc, -0.1), 4.2))
    cur.push(line('M78 150 Q84 170 80 196 M122 150 Q116 170 120 196 M56 196 Q60 200 64 198 M144 196 Q140 200 136 198', darken(tc, -0.18), 0.9, 0.5))
  } else {
    const fill = top.pattern ? 'url(#tp)' : top.stripe ? 'url(#stp)' : tc
    SLEEVES.long.forEach((d) => cur.push(`<path d="${d}" fill="${fill}"/>${sh(d)}`))
    cur.push(`<path d="M48.2 246 L62 249.5 L61.5 257.5 L47.5 254Z M151.8 246 L138 249.5 L138.5 257.5 L152.5 254Z" fill="${tc}" stroke="${darken(tc, -0.18)}" stroke-width=".5"/>`)
    cur.push(`<path d="${TORSO.shirt}" fill="${fill}"/>${sh(TORSO.shirt)}`)
    cur.push(`<path d="M88 87 L100 95 L95 104 L85.5 92Z M112 87 L100 95 L105 104 L114.5 92Z" fill="${tc}" stroke="${darken(tc, -0.22)}" stroke-width=".6"/>`)
    cur.push(line('M100 96 L100 234', darken(tc, -0.25), 0.7))
    ;[112, 136, 160, 184, 208].forEach((y) => cur.push(`<circle cx="101.6" cy="${y}" r="1.3" fill="#F7F6F2" stroke="${darken(tc, -0.3)}" stroke-width=".4"/>`))
    cur.push(line('M78 140 Q83 160 80 190 M121 140 Q117 160 120 190 M70 118 Q75 122 76 130 M130 118 Q125 122 124 130', darken(tc, -0.25), 0.8, 0.5))
  }

  // 프린트: 사진을 붙이지 않고 자리와 보조색만(작은 로고 = 왼가슴 작은 도형, 가운데 그래픽 = 가슴 가운데 블록)
  if (top.print === 'LOGO') cur.push(`<rect x="107" y="112" width="8" height="6" rx="1.2" fill="${top.printHex || '#3A3A3A'}"/>`)
  else if (top.print === 'GRAPHIC') cur.push(`<rect x="85" y="118" width="30" height="30" rx="3" fill="${top.printHex || '#3A3A3A'}" opacity=".92"/>`)

  // 겉옷
  if (out) {
    const oc = out.color
    SLEEVES.wide.forEach((d) => cur.push(`<path d="${d}" fill="${oc}"/>${sh(d)}`))
    if (out.kind === 'padding') {
      // 롱패딩: 종아리 중간까지 내려오는 A라인(하의를 대부분 덮는다)
      const B = out.long ? 350 : 242, W = out.long ? 8 : 0
      const body = `M86 82 L114 82 L114 90 L130 92 Q143 98 143 118 L${143 + W} ${B} Q100 ${B + 8} ${57 - W} ${B} L57 118 Q57 98 70 92 L86 90Z`
      cur.push(`<path d="${body}" fill="${oc}"/>${sh(body)}`)
      const rows = out.long ? [122, 150, 178, 206, 234, 262, 290, 318] : [122, 150, 178, 206, 232]
      cur.push(line(rows.map((y) => `M${58 - (y - 118) * W / 232} ${y} Q100 ${y + 6} ${142 + (y - 118) * W / 232} ${y}`).join(' '), darken(oc, -0.2), 1.1, 0.7))
      cur.push(line('M54 140 L69 142 M51 180 L67 181 M48 220 L65 220 M146 140 L131 142 M149 180 L133 181 M152 220 L135 220', darken(oc, -0.2), 1.1, 0.7))
      cur.push(line(`M100 84 L100 ${B + 4}`, darken(oc, -0.32), 1.1))
      cur.push(`<path d="M86 80 L114 80 L114 91 Q100 96 86 91Z" fill="${darken(oc, -0.06)}"/>`)
      cur.push(`<path d="${body}" fill="#fff" opacity=".07"/>`)
    } else {
      const L = out.kind === 'coat' ? 332 : 238
      const lp = `M89 86 L72 91 Q61 96 61 114 L59 ${L} L93 ${L + 2} L95.5 150Z`
      const rp = `M111 86 L128 91 Q139 96 139 114 L141 ${L} L107 ${L + 2} L104.5 150Z`
      cur.push(`<path d="M86 84 Q100 79 114 84 L111 91 Q100 87 89 91Z" fill="${darken(oc, -0.12)}"/>`)
      cur.push(`<path d="${lp}" fill="${oc}"/>${sh(lp)}<path d="${rp}" fill="${oc}"/>${sh(rp)}`)
      if (out.kind === 'coat') {
        cur.push(`<path d="M89 86 L95.5 150 L84 112 L92.5 101Z M111 86 L104.5 150 L116 112 L107.5 101Z" fill="${darken(oc, -0.14)}"/>`)
        cur.push(line('M66 262 L85 263 M134 262 L115 263', darken(oc, -0.3), 1.1))
        ;[168, 204, 240].forEach((y) => cur.push(`<circle cx="109.5" cy="${y}" r="1.9" fill="${darken(oc, -0.35)}"/>`))
        cur.push(line('M75 140 Q79 220 74 320 M126 140 Q121 220 126 320', darken(oc, -0.2), 0.9, 0.45))
      } else {
        cur.push(`<path d="M89 86 L82 99 L94 102Z M111 86 L118 99 L106 102Z" fill="${darken(oc, -0.15)}"/>`)
        cur.push(`<rect x="69" y="122" width="16" height="13" rx="1.5" fill="none" stroke="${darken(oc, -0.25)}" stroke-width=".8"/><rect x="115" y="122" width="16" height="13" rx="1.5" fill="none" stroke="${darken(oc, -0.25)}" stroke-width=".8"/>`)
        cur.push(line(`M61 ${L - 8} L94 ${L - 6} M139 ${L - 8} L106 ${L - 6}`, darken(oc, -0.2), 1.6, 0.8))
      }
    }
  }

  end(UP)

  // 머리
  begin()
  cur.push(hd.front)

  end(HEAD)

  // 손
  begin()
  cur.push(`<ellipse cx="54.6" cy="279" rx="5.6" ry="8.6" fill="url(#sk)"/><ellipse cx="145.4" cy="279" rx="5.6" ry="8.6" fill="url(#sk)"/>`)
  end(UP)
  const h = bodyHeight(s).toFixed(1)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 0 140 ${h}">${p.join('')}</svg>`
}
