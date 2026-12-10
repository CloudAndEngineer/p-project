import { useMemo } from 'react'
import { AVATAR_VIEWBOX, buildAvatarSvg } from './buildAvatarSvg.js'

const cache = new Map()

function avatarSrc(outfit) {
  const key = JSON.stringify(outfit ?? {})
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildAvatarSvg(outfit)))
  return cache.get(key)
}

// 같은 outfit이면 같은 그림을 그린다.
export function FitAvatar({ outfit, width = 120, alt = '아바타 착장' }) {
  const src = useMemo(() => avatarSrc(outfit), [outfit])
  const height = Math.round((width * AVATAR_VIEWBOX.height) / AVATAR_VIEWBOX.width)
  return <img src={src} alt={alt} draggable="false" style={{ display: 'block', width, height, maxWidth: 'none', userSelect: 'none' }} />
}
