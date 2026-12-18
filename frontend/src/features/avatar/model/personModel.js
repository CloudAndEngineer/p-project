import { fileToCanvas } from '../../../shared/vision/mediapipe.js'
import { fittingApi } from '../api/fittingApi.js'

// 동의한 사진만 참조로 보낸다. values는 설명문에 넣을 값만 담는다(draft.js toModelValues).
// 보낼 때 동의 표시(문구 판 · 사진 종류)를 함께 보내고, 서버가 확인 · 기록한다(PRD F-20, 이슈 #56 A3).
// 1-10 동의 문구를 바꾸면 판을 올린다.
export const PHOTO_SEND_VERSION = 'send-2026-12-16'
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
  const photos = [face && 'FACE', body && 'BODY'].filter(Boolean)
  if (photos.length) input.photoConsent = { version: PHOTO_SEND_VERSION, photos }
  const job = await fittingApi.createPersonModel(input)
  cases.set(job.jobId, modelCase({ face, body }).toLowerCase())
  return job
}
