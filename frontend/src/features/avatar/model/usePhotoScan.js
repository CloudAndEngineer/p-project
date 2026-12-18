import { useEffect, useRef, useState } from 'react'
import { logEvent } from '../../../shared/api/eventLog.js'
import { IDLE_SCAN, MAX_ATTEMPTS } from './photoScan.js'

const TIMEOUT_MS = 20000
const SLOW_MS = 8000

// 얼굴 · 전신 사진을 고르면 바로 이 기기에서 쓸 수 있는 사진인지 확인한다. 값은 읽지 않는다. 사진은 화면을 떠나면 지운다.
// 실행마다 번호를 매겨, 사진을 바꾸거나 20초가 지난 뒤 늦게 온 결과는 버린다. 실패 · 품질 문제가 5번이면 사진 없이 진행한다.
export function usePhotoScan() {
  const [photos, setPhotos] = useState({ face: null, body: null })
  const [scans, setScans] = useState({ face: IDLE_SCAN, body: IDLE_SCAN })
  const live = useRef({ face: { run: 0, fails: 0 }, body: { run: 0, fails: 0 } })
  const urls = useRef({})

  useEffect(() => {
    const runs = live.current, all = urls.current
    return () => {
      for (const k of ['face', 'body']) {
        runs[k].run++
        clearTimeout(runs[k].slow)
        clearTimeout(runs[k].limit)
        if (all[k]) URL.revokeObjectURL(all[k])
      }
    }
  }, [])

  const setScan = (kind, s) => setScans((all) => ({ ...all, [kind]: { ...all[kind], ...s } }))
  const stop = (kind) => {
    const l = live.current[kind]
    clearTimeout(l.slow)
    clearTimeout(l.limit)
    return ++l.run
  }
  const setPhoto = (kind, file) => {
    if (urls.current[kind]) URL.revokeObjectURL(urls.current[kind])
    urls.current[kind] = file ? URL.createObjectURL(file) : null
    setPhotos((p) => ({ ...p, [kind]: file ? { file, url: urls.current[kind] } : null }))
  }

  const scan = async (kind, file) => {
    const l = live.current[kind]
    const id = stop(kind)
    const started = Date.now()
    // 확인 시간(analysis_latency_ms): 사진을 고른 순간부터 모델 준비 + 확인 끝까지
    const end = (status, extra) => {
      stop(kind)
      logEvent(`${kind}_photo_analyzed`, { latency_ms: Date.now() - started, result: status })
      if (status === 'ok') return setScan(kind, { status })
      l.fails++
      if (l.fails < MAX_ATTEMPTS) return setScan(kind, { status, fails: l.fails, ...extra })
      setPhoto(kind, null)
      setScan(kind, { status: 'exhausted', fails: l.fails })
    }
    setScan(kind, { status: 'busy', slow: false, issues: [] })
    l.slow = setTimeout(() => setScan(kind, { slow: true }), SLOW_MS)
    l.limit = setTimeout(() => end('timeout'), TIMEOUT_MS)
    try {
      const { checkFace, checkBody } = await import('../analysis/checkPhotos.js')
      const check = kind === 'face' ? checkFace : checkBody
      const issues = await check(file, { onRetry: () => l.run === id && setScan(kind, { status: 'retry' }) })
      if (l.run !== id) return
      if (issues.length) end('issue', { issues })
      else end('ok')
    } catch (e) {
      if (l.run !== id) return
      console.warn('avatar photo check failed', kind, e)
      end(e?.message === 'MODEL_DOWNLOAD' ? 'model' : 'fail')
    }
  }

  return {
    photos,
    scans,
    pick: (kind, file) => {
      logEvent(`${kind}_photo_selected`)
      setPhoto(kind, file)
      scan(kind, file)
    },
    retry: (kind) => photos[kind] && scan(kind, photos[kind].file),
    // 품질 문제가 있지만 [이대로 쓰기]
    accept: (kind) => setScan(kind, { status: 'accepted' }),
    remove: (kind) => {
      stop(kind)
      setPhoto(kind, null)
      setScan(kind, { status: 'idle' })
    },
  }
}
