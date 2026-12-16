import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fittingApi } from '../../avatar/api/fittingApi.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import stage from '../../../shared/ui/AvatarStage.module.css'

// 코디 결과의 큰 판: 내 아바타 → [모델 만들기]로 만든 실사 내 모델(PRD v5 5-1 · F-19).
// [실사 이미지 생성]을 누르면 코디의 사진 있는 옷을 백엔드가 한 장(flat-lay)으로 모아 FASHN Max로 한 번에 입힌다
// (POST /fitting/outfit-try-ons, 하루 횟수 1회). 옷끼리 겹치는 자리가 자연스럽고 얼굴이 여러 번 다시 그려지지 않는다.
// 사진 없는 옷은 보내지 않고 내 모델이 원래 입은 것을 그대로 둔다. 입혀 본 사진은 이 브라우저에 남겨 다시 열 때 바로 보여 준다.
const SLOTS = ['OUTER', 'TOP', 'ONEPIECE', 'BOTTOM', 'SHOES']
const POLL_MS = 1500
const STORE = 'fitme-dressed-model-v1'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const store = {
  read() {
    try {
      return JSON.parse(localStorage.getItem(STORE) ?? '{}')
    } catch {
      return {}
    }
  },
  get(key) {
    return this.read()[key] ?? null
  },
  set(key, url) {
    try {
      const all = this.read()
      delete all[key]
      all[key] = url
      // 사진 주소만 남긴다. 오래된 것부터 지워 50개까지
      const keys = Object.keys(all)
      for (const k of keys.slice(0, Math.max(0, keys.length - 50))) delete all[k]
      localStorage.setItem(STORE, JSON.stringify(all))
    } catch {
      // 저장이 안 되면 이번 화면에서만 보여 준다
    }
  },
}

// 입힐 옷: 사진이 있고 슬롯을 아는 옷(슬롯마다 한 벌)
function dressable(items) {
  const picked = []
  for (const g of items) {
    if (g.imageUrl && SLOTS.includes(g.slot) && !picked.some((p) => p.slot === g.slot)) picked.push(g)
  }
  return picked
}

async function dress(garmentIds, isAlive) {
  let job = await fittingApi.tryOnOutfit({ garmentIds })
  while (job.status === 'QUEUED' || job.status === 'RUNNING') {
    await sleep(POLL_MS)
    if (!isAlive()) return null
    job = await fittingApi.job(job.jobId)
  }
  if (job.status !== 'SUCCEEDED') throw new Error(job.error?.message ?? '입혀 보기에 실패했어요. 다시 시도해 주세요')
  return job.imageUrl
}

export function MyModelStage({ model, items, height, radius = 8, className = '', alt, children }) {
  const queryClient = useQueryClient()
  const garments = dressable(items)
  const ids = garments.map((g) => g.garmentId)
  const key = `${model.imageUrl.slice(-80)}|${[...ids].sort().join('-')}`
  const [state, setState] = useState({})
  const s = state[key] ?? {}
  const dressed = s.imageUrl ?? store.get(key)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const run = async () => {
    if (s.pending || ids.length === 0) return
    setState((all) => ({ ...all, [key]: { pending: true } }))
    try {
      const imageUrl = await dress(ids, () => alive.current)
      if (!imageUrl) return
      store.set(key, imageUrl)
      setState((all) => ({ ...all, [key]: { imageUrl } }))
      logEvent('tryon_completed', { garment_count: ids.length, mode: 'outfit' })
    } catch (e) {
      setState((all) => ({ ...all, [key]: { error: e?.message || '입혀 보기에 실패했어요. 다시 시도해 주세요' } }))
      logEvent('tryon_failed', { garment_count: ids.length, mode: 'outfit' })
    } finally {
      queryClient.invalidateQueries({ queryKey: queryKeys.fitting })
    }
  }

  return (
    <div className={`${stage.stage} ${stage.stageLight} ${className}`} style={{ height, borderRadius: radius }}>
      <div className={stage.photoFrame}>
        <img className={stage.studioPhoto} src={dressed ?? model.imageUrl} alt={dressed ? alt : `${alt} · 내 모델(아직 입히지 않음)`} draggable="false" />
        {s.pending && (
          <span className={stage.photoStatus} role="status">
            내 모델에 코디를 입히고 있어요 · 20초 안팎
          </span>
        )}
        {!s.pending && !dressed && (
          <div className={stage.photoControls}>
            {s.error ? (
              <span role="alert" className={stage.photoNote}>
                {s.error}
              </span>
            ) : ids.length === 0 ? (
              <span role="status" className={stage.photoNote}>
                사진 있는 옷이 없어 내 모델 그대로예요
              </span>
            ) : (
              <span className={stage.photoNote}>옷 사진 {ids.length}장을 가상 피팅 서비스(FASHN)로 보내 입혀요</span>
            )}
            {ids.length > 0 && (
              <button type="button" onClick={run}>
                {s.error ? '실사 이미지 다시 시도' : '실사 이미지 생성'}
              </button>
            )}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
