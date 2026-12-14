// 가상 피팅 시제품의 가짜 API(백엔드 FakeFittingProvider와 같은 흉내). docs/research/virtual-fitting.md 4장.
// 이미지가 커서 작업은 localStorage가 아니라 메모리에만 둔다(새로고침하면 사라짐).

const DELAY_MS = 2000
const jobs = new Map()

const svgUri = (svg) => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const SKIN = { SHADE_13: '#F3DCC8', SHADE_15: '#EED3BC', SHADE_17: '#E8C9AE', SHADE_19: '#E0BE9F', SHADE_21: '#D7B291', SHADE_23: '#C9A07D', SHADE_25: '#B58763' }

function personSvg(body) {
  const skin = SKIN[body.skinTone] ?? SKIN.SHADE_21
  const w = { SLIM: 0.88, REGULAR: 1, VOLUME: 1.16, MUSCULAR: 1.1 }[body.buildLevel] ?? 1
  const x = (v) => 256 + (v - 256) * w
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="768" viewBox="0 0 512 768">
  <rect width="512" height="768" fill="#EEF0EA"/>
  <circle cx="256" cy="140" r="56" fill="${skin}"/>
  <path d="M${x(170)} 220 Q256 190 ${x(342)} 220 L${x(372)} 470 L${x(326)} 470 L${x(318)} 740 L270 740 L256 500 L242 740 L${x(194)} 740 L${x(186)} 470 L${x(140)} 470 Z" fill="${skin}"/>
  <text x="256" y="40" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#424E35">가짜 사람 모델 · ${esc(body.heightCm)}cm</text>
</svg>`
}

function tryOnSvg(personImage, garmentImage, category) {
  const y = category === 'BOTTOM' ? 420 : category === 'ONEPIECE' ? 240 : 230
  const h = category === 'ONEPIECE' ? 380 : 230
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="768" viewBox="0 0 512 768">
  <image href="${esc(personImage)}" x="0" y="0" width="512" height="768" preserveAspectRatio="xMidYMid slice"/>
  <image href="${esc(garmentImage)}" x="146" y="${y}" width="220" height="${h}" opacity="0.85" preserveAspectRatio="xMidYMid meet"/>
  <rect x="0" y="0" width="512" height="44" fill="#424E35cc"/>
  <text x="256" y="29" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#fff">가짜 결과: 실제 서버 + 키가 있으면 FASHN이 입혀요</text>
</svg>`
}

function start(kind, makeImage) {
  const jobId = crypto.randomUUID()
  jobs.set(jobId, { jobId, kind, startedAt: Date.now(), makeImage })
  return view(jobs.get(jobId))
}

function view(job) {
  const elapsedMs = Date.now() - job.startedAt
  const done = elapsedMs >= DELAY_MS
  return {
    jobId: job.jobId, kind: job.kind, status: done ? 'SUCCEEDED' : 'RUNNING', provider: 'mock',
    imageUrl: done ? job.makeImage() : null, elapsedMs, error: null,
  }
}

const IMAGE_HEAD = /^(https:\/\/\S+|data:image\/(jpeg|png|webp|svg\+xml);base64,)/

export function mockFittingRoutes({ ok, fail }) {
  return [
    ['GET', /^\/fitting\/status$/, () => ok({ provider: 'mock' })],
    ['POST', /^\/fitting\/person-models$/, (_db, body) => {
      if (!['FEMALE', 'MALE', 'NONE'].includes(body.gender)) return fail(400, 'VALIDATION_ERROR', '성별 값을 확인해 주세요')
      if (!(body.heightCm >= 140 && body.heightCm <= 210)) return fail(400, 'VALIDATION_ERROR', '키는 140~210cm 사이로 입력해 주세요')
      return ok(start('PERSON_MODEL', () => svgUri(personSvg(body))), 202)
    }],
    ['POST', /^\/fitting\/try-ons$/, (_db, body) => {
      if (!IMAGE_HEAD.test(String(body.personImage ?? '').slice(0, 64)) || !IMAGE_HEAD.test(String(body.garmentImage ?? '').slice(0, 64))) {
        return fail(400, 'VALIDATION_ERROR', '이미지는 https 주소나 jpeg · png · webp 데이터여야 해요')
      }
      return ok(start('TRY_ON', () => svgUri(tryOnSvg(body.personImage, body.garmentImage, body.category ?? 'AUTO'))), 202)
    }],
    ['GET', /^\/fitting\/jobs\/([\w-]+)$/, (_db, _body, [jobId]) => {
      const job = jobs.get(jobId)
      return job ? ok(view(job)) : fail(404, 'NOT_FOUND', '작업을 찾을 수 없어요')
    }],
  ]
}
