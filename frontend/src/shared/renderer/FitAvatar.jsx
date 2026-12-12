import { useMemo } from 'react'
import { AVATAR_VIEWBOX, avatarHeight, buildAvatarSvg } from './buildAvatarSvg.js'

const cache = new Map()

function avatarSrc(outfit, look) {
  const key = JSON.stringify([outfit ?? {}, look ?? {}])
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildAvatarSvg(outfit, look)))
  return cache.get(key)
}

// 같은 outfit·look이면 같은 그림을 그린다. look(아바타 선택값)이 없으면 기본 체형이다.
// 키가 크면 그림이 위로 길어진다(너비는 그대로).
export function FitAvatar({ outfit, look, width = 120, alt = '아바타 착장' }) {
  const src = useMemo(() => avatarSrc(outfit, look), [outfit, look])
  const height = Math.round((width * avatarHeight(look)) / AVATAR_VIEWBOX.width)
  return <img src={src} alt={alt} draggable="false" style={{ display: 'block', width, height, maxWidth: 'none', userSelect: 'none' }} />
}
