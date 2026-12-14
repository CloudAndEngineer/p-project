import { AVERAGE_HEIGHT } from '../../avatar/model/options.js'

// 저장된 아바타 → 사람 모델 요청 값. 아바타가 없으면 기본값.
// 백엔드 PersonModelRequest와 같은 필드: gender · heightCm · buildLevel · skinTone · hairLength · hairColor
export function personBodyFromAvatar(avatar) {
  const gender = avatar?.gender ?? 'NONE'
  const hair = typeof avatar?.parts?.hair === 'object' && avatar.parts.hair ? avatar.parts.hair : {}
  return {
    gender,
    heightCm: avatar?.body?.heightCm ?? AVERAGE_HEIGHT[gender] ?? AVERAGE_HEIGHT.NONE,
    buildLevel: avatar?.body?.buildLevel ?? 'REGULAR',
    skinTone: avatar?.colors?.skinTone ?? 'SHADE_21',
    hairLength: hair.length ?? null,
    hairColor: avatar?.colors?.hairColor ?? 'BLACK',
  }
}

// 옷 칸(slot) → 입혀 보기 종류. 신발은 입혀 보기 대상이 아니다.
export const CATEGORY_OF_SLOT = { TOP: 'TOP', OUTER: 'TOP', BOTTOM: 'BOTTOM', ONEPIECE: 'ONEPIECE' }

export const CATEGORIES = [
  { code: 'TOP', label: '상의 · 아우터' },
  { code: 'BOTTOM', label: '하의' },
  { code: 'ONEPIECE', label: '원피스' },
]

// 사진 파일 → jpeg data URI. 긴 변을 1600px로 줄이고 EXIF(위치 등)는 캔버스로 다시 그려 지운다.
export async function fileToJpegDataUri(file, maxSide = 1600) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('jpg · png · webp 사진만 올릴 수 있어요')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.9)
}
