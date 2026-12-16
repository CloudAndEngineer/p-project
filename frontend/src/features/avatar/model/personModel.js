import { fileToCanvas } from '../../../shared/vision/mediapipe.js'
import { fittingApi } from '../api/fittingApi.js'

// 사진 참조는 종류별 동의가 있는 경우만 전송한다. 확인한 값은 언제나 설명문에 담는다.
export function modelCase({ face, body }) {
  if (body) return face ? 'BOTH' : 'BODY'
  return face ? 'FACE' : 'NONE'
}

// 작업마다 어떤 사진을 썼는지(이벤트 로그 photo_case). 새로고침하면 남지 않는다.
const cases = new Map()
export const photoCaseOf = (jobId) => cases.get(jobId) ?? 'unknown'

// 사진 → JPEG data URI. 캔버스로 다시 그려 EXIF(위치 등)를 버리고 긴 변을 줄인다(FASHN 입력 한도 10MB).
async function photoDataUri(file, max = 1536) {
  const canvas = await fileToCanvas(file, max)
  return canvas.toDataURL('image/jpeg', 0.9)
}

// 아바타 만들기를 시작한다. 요청이 받아들여지면 돌아오고, 결과는 usePersonModel이 기다린다(화면을 떠나도 서버가 저장한다).
export async function startPersonModel({ face = null, body = null, values }) {
  const input = { ...values }
  if (face) input.faceReference = await photoDataUri(face)
  if (body) input.imageReference = await photoDataUri(body)
  const job = await fittingApi.createPersonModel(input)
  cases.set(job.jobId, modelCase({ face, body }).toLowerCase())
  return job
}
