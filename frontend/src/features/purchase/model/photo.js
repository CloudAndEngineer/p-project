// 상품 사진을 올리기 전에 브라우저에서 줄인다(긴 변 480px JPEG). 설계 문서 4.2 업로드 한도(장당 10MB, JPEG·PNG·HEIC·WebP)를 먼저 확인한다.
const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const MAX_SIDE = 480

export class PhotoError extends Error {}

export async function shrinkPhoto(file) {
  if (!TYPES.includes(file.type)) throw new PhotoError('JPEG · PNG · WebP · HEIC 사진만 올릴 수 있어요')
  if (file.size > MAX_BYTES) throw new PhotoError('사진은 10MB까지 올릴 수 있어요')
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    // HEIC는 브라우저가 못 여는 경우가 많다
    throw new PhotoError('이 사진은 열 수 없어요. JPEG나 PNG로 바꿔 올려 주세요')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  if (Math.min(bitmap.width, bitmap.height) < 160) throw new PhotoError('사진이 너무 작아요. 짧은 변이 160px 이상인 사진을 올려 주세요')
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // 투명 배경 PNG도 흰 바탕으로
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  return canvas.toDataURL('image/jpeg', 0.85)
}
