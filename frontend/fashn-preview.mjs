import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const ROUTE = '/__fitme/try-on'
const AVATAR = '/__fitme/avatar-photo'
// scripts/fashn-model.mjs로 만든 기본 모델 사진(.fashn-photos/의 가장 최근 jpg)을 앱의 기본 실사 아바타로 내려준다
const MODEL = '/__fitme/model-photo'
const MODEL_DIR = new URL('./.fashn-photos/', import.meta.url)

async function latestModelPhoto() {
  const files = (await readdir(MODEL_DIR).catch(() => [])).filter((name) => /^model-.*\.jpe?g$/i.test(name)).sort()
  if (!files.length) return null
  const bytes = await readFile(new URL(files.at(-1), MODEL_DIR))
  return `data:image/jpeg;base64,${bytes.toString('base64')}`
}
const API = 'https://api.fashn.ai/v1'
const MAX_BODY = 12 * 1024 * 1024
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const IMAGE = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function readImages(req, portrait) {
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MAX_BODY) {
      req.resume()
      throw new Error('too-large')
    }
    chunks.push(chunk)
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (portrait && body.reference != null) {
    const { reference, face } = body
    if (typeof reference !== 'string' || !IMAGE.test(reference) ||
        (face != null && (typeof face !== 'string' || !IMAGE.test(face)))) throw new Error('invalid-image')
    return { reference, face }
  }
  const { person, garment } = body
  if (typeof person !== 'string' || typeof garment !== 'string' || !IMAGE.test(person) || !IMAGE.test(garment)) {
    throw new Error('invalid-image')
  }
  return { person, garment, wholeOutfit: portrait }
}

async function askFashn(key, route, signal, input) {
  const response = await fetch(API + route, {
    method: input ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, ...(input && { 'Content-Type': 'application/json' }) },
    body: input ? JSON.stringify(input) : undefined,
    signal,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (response.status === 402 || body?.error?.name === 'OutOfCredits') throw new Error('upstream-402')
    throw new Error(`upstream-${response.status}`)
  }
  return response.json()
}

async function generate(key, { person, garment, reference, face, wholeOutfit }, signal) {
  const quality = { generation_mode: 'quality', resolution: '2k', num_images: 1, output_format: 'jpeg', return_base64: true }
  const prediction = await askFashn(key, '/run', signal, reference ? {
    model_name: 'model-create',
    inputs: {
      ...quality,
      aspect_ratio: '9:16',
      image_reference: reference,
      ...(face && { face_reference: face, face_reference_mode: 'match_base' }),
      // 얼굴 인상(2026-12-15): 맑은 피부 · 자연스러운 메이크업 · 부드러운 빛의 패션 룩북 느낌. 몸 비율은 아바타 그대로 둔다(내 몸에 입힌 모습이 핵심).
      prompt: [
        'A photorealistic full-body fashion lookbook photo of the fictional adult avatar in the reference drawing.',
        'Keep its face shape, hairstyle and hair color, skin tone, glasses if any, height and body proportions, forward pose, and the style, cut, colors and layers of every garment.',
        'Render the face beautifully and naturally: clear luminous skin with a soft dewy glow, subtle natural makeup with a light rosy blush on the cheeks and soft coral lips, bright clear eyes with gentle double eyelids if the drawing has them, softly defined nose, harmonious balanced facial features, and a calm, warm, slight smile.',
        'Hair is soft, glossy and natural with fine strands and light texture. Natural, relaxed, elegant posture.',
        'Soft diffused daylight from the front and side, like an airy Korean fashion lookbook, gentle highlights, no harsh shadows.',
        'Show the entire head and shoes. Keep relaxed arms by the sides and keep the whole subject within the center half of the frame horizontally. Small margins above the head and below the shoes.',
        'Pure white seamless background, realistic skin and textile detail. No props, logos or text.',
      ].join(' '),
    },
  } : {
    model_name: 'tryon-max',
    inputs: {
      // 옷 입히기(Try-On Max)는 Balanced · 1K(2크레딧). 앱 화면 크기에서는 Quality · 2K(4크레딧)와 차이가 거의 없다(2026-12-15)
      ...quality, generation_mode: 'balanced', resolution: '1k', model_image: person, product_image: garment,
      ...(wholeOutfit && { prompt: 'Use every distinct garment in the product image to replace the matching item on the person. Match the exact fabric color, collar, sleeves, length and cut. Preserve all items not referenced, the face, full-body pose and white studio background.' }),
    },
  })
  if (!/^[\w-]+$/.test(prediction.id ?? '')) throw new Error('prediction-id')

  while (!signal.aborted) {
    await delay(2000, undefined, { signal })
    const result = await askFashn(key, `/status/${prediction.id}`, signal)
    if (result.status === 'completed') {
      const image = result.output?.[0]
      if (typeof image !== 'string' || !IMAGE.test(image)) throw new Error('invalid-result')
      return image
    }
    if (!['starting', 'in_queue', 'processing'].includes(result.status)) throw new Error('prediction-failed')
  }
  throw signal.reason
}

// 로컬 개발 서버 전용. 운영 빌드나 preview 서버에는 이 경로가 열리지 않는다.
export function fashnPreview(key, { avatars = false, maxImages = 8 } = {}) {
  let busy = false
  let started = 0
  const cached = new Map()
  return {
    name: 'fitme-local-fashn-preview',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === MODEL) {
          const host = req.headers.host ?? ''
          if (!LOCAL.has(req.socket.remoteAddress) || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) return json(res, 403, { code: 'LOCAL_ONLY' })
          const image = await latestModelPhoto()
          return image ? json(res, 200, { image }) : json(res, 404, { code: 'NONE' })
        }
        const portrait = req.url === AVATAR
        if (!portrait && req.url !== ROUTE) return next()
        const enabled = Boolean(key) && (!portrait || avatars)
        const host = req.headers.host ?? ''
        const validHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)
        if (!LOCAL.has(req.socket.remoteAddress) || !validHost) return json(res, 403, { code: 'LOCAL_ONLY' })
        if (req.method === 'GET') return json(res, 200, { enabled })
        if (req.method !== 'POST') return json(res, 405, { code: 'METHOD' })
        if (req.headers.origin !== `http://${host}` || !req.headers['content-type']?.startsWith('application/json')) {
          return json(res, 403, { code: 'SAME_ORIGIN_ONLY' })
        }
        if (portrait && req.headers['x-fitme-generate'] !== 'manual') return json(res, 403, { code: 'MANUAL_GENERATION_REQUIRED' })
        if (!enabled) return json(res, 503, { code: 'NOT_CONFIGURED' })

        let lock = false
        const controller = new AbortController()
        const abort = () => controller.abort()
        res.once('close', abort)
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(120_000)])
        try {
          const inputs = await readImages(req, portrait)
          if (signal.aborted) return
          const digest = portrait ? createHash('sha256').update(JSON.stringify(inputs)).digest('hex') : null
          if (digest && cached.has(digest)) return json(res, 200, { image: cached.get(digest) })
          if (busy) return json(res, 429, { code: 'BUSY' })
          if (portrait && started >= maxImages) return json(res, 429, { code: 'AVATAR_LIMIT' })
          busy = true
          lock = true
          if (portrait) started += 1
          const image = await generate(key, inputs, signal)
          if (digest) cached.set(digest, image)
          if (!res.destroyed) json(res, 200, { image })
        } catch (error) {
          if (res.destroyed) return
          const code = error instanceof SyntaxError || error.message === 'invalid-image' ? 'INVALID_IMAGE'
            : error.message === 'too-large' ? 'TOO_LARGE'
            : signal.aborted ? 'TIMEOUT'
            : ['upstream-401', 'upstream-403'].includes(error.message) ? 'PROVIDER_AUTH'
            : error.message === 'upstream-402' ? 'PROVIDER_CREDITS' : 'FAILED'
          return json(res, code === 'INVALID_IMAGE' ? 400 : code === 'TOO_LARGE' ? 413 : code === 'TIMEOUT' ? 504 : 502, { code })
        } finally {
          res.off('close', abort)
          if (lock) busy = false
        }
      })
    },
  }
}
