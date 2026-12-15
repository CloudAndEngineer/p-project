// FASHN model-create로 기본 실사 모델 사진 한 장을 만들어 frontend/.fashn-photos/에 jpg로 저장한다.
// 실행: cd frontend && node scripts/fashn-model.mjs   (키는 .env.local의 FASHN_API_KEY, Quality 4K = 5크레딧)
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const env = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
const key = env.match(/^FASHN_API_KEY=(.+)$/m)?.[1]?.trim()
if (!key) throw new Error('.env.local에 FASHN_API_KEY가 없어요')

const prompt = [
  'Photorealistic full-body fashion model photo, like a real photograph. A beautiful Korean woman in her mid-20s.',
  'Pose: standing straight facing the camera, arms slightly away from the torso in a natural A-pose, feet shoulder-width apart. The entire body from the top of the head to the toes is visible, with a small margin above the head and below the feet.',
  'Face: soft oval face. Clear, glowing, dewy skin with natural visible pores and skin texture. Large, clear almond-shaped eyes with natural double eyelids and subtle aegyo-sal. Straight, well-defined nose, full lips in a soft coral tone, gentle closed-mouth smile. Natural straight eyebrows, clean no-makeup makeup look.',
  'Hair: long dark brown hair with natural waves, swept behind the shoulders so the neckline and shoulders are clearly visible.',
  'Body: slim and well-balanced figure, long legs, good upright posture, about 168 cm tall.',
  'Outfit: fitted plain light gray crew-neck short-sleeve T-shirt and black leggings, plain white sneakers. No accessories, no jewelry, no logos.',
  'Background: solid light gray studio backdrop, no props, no shadows on the background.',
  'Lighting: soft, even studio lighting with a large frontal softbox, subtle fill light and rim light. No harsh shadows, natural realistic skin tones.',
  'Camera: 85mm lens, f/8, shot from chest height straight on, no distortion. Sharp focus from head to toe, high resolution, shopping mall lookbook editorial style, real photograph.',
].join('\n')

async function ask(route, body) {
  const res = await fetch(`https://api.fashn.ai/v1${route}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`FASHN ${res.status}: ${JSON.stringify(json)}`)
  return json
}

console.log('생성 요청을 보냈어요. 1분 안팎 걸려요…')
const { id } = await ask('/run', {
  model_name: 'model-create',
  inputs: { prompt, aspect_ratio: '9:16', generation_mode: 'quality', resolution: '4k', num_images: 1, output_format: 'jpeg', return_base64: true },
})
for (;;) {
  await new Promise((r) => setTimeout(r, 3000))
  const s = await ask(`/status/${id}`)
  if (s.status === 'completed') {
    const data = s.output[0]
    const bytes = data.startsWith('data:') ? Buffer.from(data.split(',')[1], 'base64') : Buffer.from(await (await fetch(data)).arrayBuffer())
    const dir = new URL('../.fashn-photos/', import.meta.url)
    await mkdir(dir, { recursive: true })
    const file = new URL(`model-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`, dir)
    await writeFile(file, bytes)
    console.log('저장했어요:', file.pathname)
    break
  }
  if (!['starting', 'in_queue', 'processing'].includes(s.status)) throw new Error(`생성 실패: ${JSON.stringify(s.error ?? s)}`)
  process.stdout.write('.')
}
