import { fileToCanvas } from '../../../shared/vision/mediapipe.js'
import { fittingApi } from '../api/fittingApi.js'

// PRD v5 5-1(확정): 사진 경우별로 FASHN에 보내는 것
//   ① 사진 없음 → 설명문만, 사람 모델을 만든다
//   ② 전신만   → 전신 사진만, 만들지 않고 그 사진을 내 모델로 쓴다
//   ③ 얼굴만   → 얼굴 사진 + 설명문, 얼굴 참고로 만든다
//   ④ 둘 다    → ②처럼 전신 사진만(얼굴 사진은 보내지 않는다)
export function modelCase({ face, body }) {
  if (body) return face ? 'BOTH' : 'BODY'
  return face ? 'FACE' : 'NONE'
}

// 이 경우에 밖으로 나가는 사진(동의를 받을 대상)
export const sentPhoto = (kind) => (kind === 'BODY' || kind === 'BOTH' ? 'body' : kind === 'FACE' ? 'face' : null)

const POLL_MS = 1500
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 사진 → JPEG data URI. 캔버스로 다시 그려 EXIF(위치 등)를 버리고 긴 변을 줄인다(FASHN 입력 한도 10MB).
export async function photoDataUri(file, max = 1536) {
  const canvas = await fileToCanvas(file, max)
  return canvas.toDataURL('image/jpeg', 0.9)
}

// 내 모델 만들기. isAlive()가 false가 되면(화면을 떠나면) 기다리기를 멈춘다. 결과: { imageUrl, source }
export async function createMyModel({ face, body }, isAlive = () => true) {
  const kind = modelCase({ face, body })
  if (body) return fittingApi.setModelPhoto(await photoDataUri(body))
  let job = await fittingApi.createPersonModel(kind === 'FACE' ? { faceReference: await photoDataUri(face) } : {})
  while (job.status === 'QUEUED' || job.status === 'RUNNING') {
    await sleep(POLL_MS)
    if (!isAlive()) return null
    job = await fittingApi.job(job.jobId)
  }
  if (job.status !== 'SUCCEEDED') throw new Error(job.error?.message ?? '내 모델을 만들지 못했어요. 다시 시도해 주세요')
  return { imageUrl: job.imageUrl, source: 'GENERATED' }
}
