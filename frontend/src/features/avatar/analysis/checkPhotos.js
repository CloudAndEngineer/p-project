// 얼굴 · 전신 사진이 쓸 수 있는 사진인지 브라우저 안에서 MediaPipe로 확인한다. 사진은 여기서 밖으로 나가지 않는다(N-01).
// 피부톤 · 머리카락 · 체격 같은 값은 읽지 않는다(avatar.md 1-2-1). 내려받는 것은 MediaPipe 모델 파일뿐이다.
// 돌려주는 값은 품질 문제 코드 목록이다. 얼굴 · 몸을 찾지 못하면 오류를 던진다.
import { FACE_MODEL, POSE_MODEL, fileToCanvas, fileset, loader, runTask } from '../../../shared/vision/mediapipe.js'

const faceLandmarker = loader('face', (m) => m.FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2 }))
const poseLandmarker = loader('pose', (m) =>
  m.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 2 }),
)

const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] || 0

// 볼 네 곳에서 피부로 보이는 점만 모은 중간색의 밝기(CIE L*)
function cheekLightness(ctx, points, r) {
  const rgb = [[], [], []]
  for (const [x, y] of points) {
    const size = Math.max(1, Math.round(r * 2))
    const d = ctx.getImageData(Math.max(0, Math.round(x - r)), Math.max(0, Math.round(y - r)), size, size).data
    for (let i = 0; i < d.length; i += 4) {
      const [R, G, B] = [d[i], d[i + 1], d[i + 2]]
      if (R > G && R - B > 8 && R + G + B > 120 && R + G + B < 730) [R, G, B].forEach((v, c) => rgb[c].push(v))
    }
  }
  const [R, G, B] = rgb.map((list) => {
    const v = median(list) / 255
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722
  return 116 * (Y > 0.008856 ? Math.cbrt(Y) : 7.787 * Y + 16 / 116) - 16
}

// 여러 명(MULTI) · 옆얼굴(SIDE) · 너무 어두움(DARK)
export async function checkFace(file, { onRetry } = {}) {
  const c = await fileToCanvas(file)
  const result = await runTask(faceLandmarker, onRetry, (t) => t.detect(c))
  if (!result.faceLandmarks?.length) throw new Error('FACE_NOT_FOUND')
  const L = result.faceLandmarks[0]
  const P = (i) => [L[i].x * c.width, L[i].y * c.height]
  const cheekW = Math.hypot(P(234)[0] - P(454)[0], P(234)[1] - P(454)[1])
  const yaw = (P(1)[0] - (P(234)[0] + P(454)[0]) / 2) / cheekW
  const issues = []
  if (result.faceLandmarks.length > 1) issues.push('MULTI')
  if (Math.abs(yaw) > 0.12) issues.push('SIDE')
  if (cheekLightness(c.getContext('2d', { willReadFrequently: true }), [P(50), P(280), P(118), P(347)], cheekW * 0.045) < 35) issues.push('DARK')
  return issues
}

// 몸통 높이(어깨 가운데 ~ 골반 가운데)
const torso = (L) => Math.abs((L[11].y + L[12].y) / 2 - (L[23].y + L[24].y) / 2)

// 머리 잘림(HEAD_CUT) · 발끝 잘림(FEET_CUT) · 여러 명(MULTI)
export async function checkBody(file, { onRetry } = {}) {
  const c = await fileToCanvas(file)
  const result = await runTask(poseLandmarker, onRetry, (t) => t.detect(c))
  if (!result.landmarks?.length) throw new Error('BODY_NOT_FOUND')
  // 가장 크게 찍힌 사람을 본다
  const L = result.landmarks.reduce((a, b) => (torso(b) > torso(a) ? b : a))
  // 몸통 가운데가 사진 밖이면 몸이 찍힌 사진이 아니다(얼굴만 찍은 사진 등)
  const mid = (axis) => (L[11][axis] + L[12][axis] + L[23][axis] + L[24][axis]) / 4
  if ([mid('x'), mid('y')].some((v) => v < 0 || v > 1)) throw new Error('BODY_NOT_FOUND')
  const issues = []
  // 정수리는 눈에서 위로 (눈~입 거리 × 1.5) 정도로 어림한다
  const eyeY = Math.min(L[2].y, L[5].y)
  const mouthY = (L[9].y + L[10].y) / 2
  if (eyeY - (mouthY - eyeY) * 1.5 < 0 || (L[0].visibility ?? 1) < 0.5) issues.push('HEAD_CUT')
  const bottom = Math.max(L[29].y, L[30].y, L[31].y, L[32].y)
  if (bottom > 0.985 || Math.min(L[31].visibility ?? 1, L[32].visibility ?? 1) < 0.5) issues.push('FEET_CUT')
  // 크게 찍힌 사람(몸통이 가장 큰 사람의 절반 이상)이 2명 이상. 뒤에 작게 지나가는 사람은 세지 않는다
  if (result.landmarks.filter((p) => torso(p) >= torso(L) / 2).length > 1) issues.push('MULTI')
  return issues
}
