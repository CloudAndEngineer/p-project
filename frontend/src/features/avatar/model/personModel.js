import { fileToCanvas } from '../../../shared/vision/mediapipe.js'
import { fittingApi } from '../api/fittingApi.js'

// 사진 참조는 종류별 동의가 있는 경우만 전송한다. 사진 분석으로 확인한 값은 모두 설명문에 담는다.
export function modelCase({ face, body }) {
  if (body) return face ? 'BOTH' : 'BODY'
  return face ? 'FACE' : 'NONE'
}

const POLL_MS = 1500
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 사진 → JPEG data URI. 캔버스로 다시 그려 EXIF(위치 등)를 버리고 긴 변을 줄인다(FASHN 입력 한도 10MB).
export async function photoDataUri(file, max = 1536) {
  const canvas = await fileToCanvas(file, max)
  return canvas.toDataURL('image/jpeg', 0.9)
}

// 내 모델 만들기. isAlive()가 false가 되면(화면을 떠나면) 기다리기를 멈춘다. 결과: { imageUrl, source }
export async function createMyModel({ face, body, values = {} }, isAlive = () => true) {
  const input = { ...values }
  if (face) input.faceReference = await photoDataUri(face)
  if (body) input.imageReference = await photoDataUri(body)
  let job = await fittingApi.createPersonModel(input)
  while (job.status === 'QUEUED' || job.status === 'RUNNING') {
    await sleep(POLL_MS)
    if (!isAlive()) return null
    job = await fittingApi.job(job.jobId)
  }
  if (job.status !== 'SUCCEEDED') throw new Error(job.error?.message ?? '내 모델을 만들지 못했어요. 다시 시도해 주세요')
  return { imageUrl: job.imageUrl, source: 'GENERATED' }
}
