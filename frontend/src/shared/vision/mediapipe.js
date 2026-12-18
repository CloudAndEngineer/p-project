// MediaPipe(브라우저 안 분석) 공용 로더. 아바타 사진 확인과 옷장 등록이 함께 쓴다.
// 사진은 서버로 보내지 않는다(NFR-01). 내려받는 것은 모델 파일뿐이다(Google 저장소). WASM은 앱과 함께 배포한다.
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

const MODELS = 'https://storage.googleapis.com/mediapipe-models/'
export const FACE_MODEL = MODELS + 'face_landmarker/face_landmarker/float16/1/face_landmarker.task'
export const POSE_MODEL = MODELS + 'pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
// 옷만 있는 사진: 누른 점(또는 사진 가운데)의 물체 하나를 잘라 내는 모델(MagicTouch)
export const TOUCH_MODEL = MODELS + 'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite'
export const SEG_MODEL = MODELS + 'image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite'

let visionP
const vision = () => (visionP ??= import('@mediapipe/tasks-vision'))
export const fileset = { wasmLoaderPath, wasmBinaryPath }
const cache = {}

// 모델 파일을 받지 못하면 한 번만 자동으로 다시 받는다(onRetry로 화면에 알림). 그래도 안 되면 MODEL_DOWNLOAD.
// forget(): 캐시를 비워 다음 호출 때 모델을 새로 만든다(runTask가 WASM이 멈춘 모델을 버릴 때 쓴다).
export function loader(key, create) {
  return Object.assign(async (onRetry) => {
    if (!cache[key]) cache[key] = vision().then(create)
    try {
      return await cache[key]
    } catch {
      onRetry?.()
      cache[key] = vision().then(create)
      try {
        return await cache[key]
      } catch {
        cache[key] = null
        throw new Error('MODEL_DOWNLOAD')
      }
    }
  }, { forget: () => { cache[key] = null } })
}

// 모델을 받아 fn(모델)을 돌린다. WASM이 멈추면(WebAssembly.RuntimeError: Aborted) 그 모델은 다시 쓸 수 없으므로
// 캐시에서 버린다. 그래야 화면의 [다시 시도]가 멈춘 모델을 다시 부르지 않고 새로 만든다.
export async function runTask(get, onRetry, fn) {
  const task = await get(onRetry)
  try {
    return fn(task)
  } catch (e) {
    if (e instanceof WebAssembly.RuntimeError) get.forget()
    throw e
  }
}

// Some browsers decode formats through <img> that createImageBitmap rejects.
async function decodeImage(file) {
  try {
    return await createImageBitmap(file)
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    } catch {
      throw new Error('IMAGE_DECODE')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

// 사진 파일 → 긴 변 max px 이하 캔버스. 원본은 메모리에서만 쓴다.
export async function fileToCanvas(file, max = 900) {
  const image = await decodeImage(file)
  try {
    const width = image.naturalWidth ?? image.width
    const height = image.naturalHeight ?? image.height
    const scale = Math.min(1, max / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, canvas.width, canvas.height)
    return Object.assign(canvas, { scale })
  } finally {
    image.close?.()
  }
}
