// 이 기기에 저장하는 값들(PRD v5 F-16 · F-17, recommendation.md 4-2). 로그아웃 · 계정 삭제하면 clearDeviceDrafts로 모두 지운다.
//  - 아바타 이어 하기(F-16): localStorage. { values, touched, photos(올렸는지만), step, savedAt }
//  - 넣던 옷 이어 하기(F-17): IndexedDB(잘라 낸 이미지가 커서). 7일 지나면 지운다. 원본 사진은 넣지 않는다.
//  - ② 보완 칩: [적용하기] 때만 저장, 0개로 적용하면 비운다.

const AVATAR_KEY = 'fitme-avatar-draft'
const STYLE_WISH_KEY = 'fitme-style-wish'
const RECENT_REGIONS_KEY = 'fitme-recent-regions'

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    window.dispatchEvent(new Event('fitme-drafts'))
  } catch {
    // 저장소가 꽉 차거나 막혀도 화면 동작은 계속한다
  }
}
const remove = (key) => {
  localStorage.removeItem(key)
  window.dispatchEvent(new Event('fitme-drafts'))
}

// ── 아바타(F-16)
export const avatarDraft = {
  get: () => readJson(AVATAR_KEY),
  save: (draft) => writeJson(AVATAR_KEY, { ...draft, savedAt: new Date().toISOString() }),
  clear: () => remove(AVATAR_KEY),
}

// ── ② 보완 칩. { [part]: direction }
export const styleWishStore = {
  get: () => readJson(STYLE_WISH_KEY) ?? {},
  save: (wish) => (wish && Object.keys(wish).length ? writeJson(STYLE_WISH_KEY, wish) : remove(STYLE_WISH_KEY)),
  clear: () => remove(STYLE_WISH_KEY),
}

// ── 넣던 옷(F-17): IndexedDB 'fitme' › 'drafts' › 'garment'
const DB_NAME = 'fitme'
const STORE = 'drafts'
const GARMENT_ID = 'garment'
export const GARMENT_DRAFT_DAYS = 7

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB 없음'))
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function tx(mode, fn) {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode)
      const req = fn(t.objectStore(STORE))
      t.oncomplete = () => resolve(req?.result)
      t.onerror = () => reject(t.error)
    })
  } finally {
    db.close()
  }
}

export const garmentDraft = {
  // 7일 지난 값은 지우고 null
  async get() {
    try {
      const d = await tx('readonly', (s) => s.get(GARMENT_ID))
      if (!d) return null
      if (Date.now() - Date.parse(d.savedAt) > GARMENT_DRAFT_DAYS * 86400000) {
        await garmentDraft.clear()
        return null
      }
      return d
    } catch {
      return null
    }
  },
  async save(draft) {
    try {
      await tx('readwrite', (s) => s.put({ ...draft, savedAt: new Date().toISOString() }, GARMENT_ID))
      window.dispatchEvent(new Event('fitme-drafts'))
    } catch {
      // 저장하지 못해도 등록은 계속한다
    }
  },
  async clear() {
    try {
      await tx('readwrite', (s) => s.delete(GARMENT_ID))
      window.dispatchEvent(new Event('fitme-drafts'))
    } catch {
      // 무시
    }
  },
}

// 로그아웃 · 계정 삭제
export function clearDeviceDrafts() {
  localStorage.removeItem(AVATAR_KEY)
  localStorage.removeItem(STYLE_WISH_KEY)
  localStorage.removeItem(RECENT_REGIONS_KEY)
  localStorage.removeItem('fitme.sampleModel') // 예시 모델 여성 · 남성 고르기(usePersonImage)
  garmentDraft.clear()
  window.dispatchEvent(new Event('fitme-drafts'))
}
