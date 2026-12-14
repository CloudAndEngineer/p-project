import { useEffect, useState } from 'react'
import { avatarDraft, garmentDraft } from './drafts.js'

// 홈 · 1-1 · R0이 "이어서 하기"를 보여 줄지 정한다. 다른 화면에서 저장 · 삭제하면(fitme-drafts 이벤트) 다시 읽는다.
export function useDeviceDrafts() {
  const [state, setState] = useState(() => ({ avatar: avatarDraft.get(), garment: null, ready: false }))
  useEffect(() => {
    let alive = true
    const read = async () => {
      const garment = await garmentDraft.get()
      if (alive) setState({ avatar: avatarDraft.get(), garment, ready: true })
    }
    read()
    window.addEventListener('fitme-drafts', read)
    return () => {
      alive = false
      window.removeEventListener('fitme-drafts', read)
    }
  }, [])
  return state
}
