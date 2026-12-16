// 가짜 DB의 큰 사진(잘라 낸 옷 사진 · 실사 모델 등 data URL)은 localStorage 대신 IndexedDB에 둔다.
// localStorage는 사이트마다 약 5MB라, 옷 사진(장당 최대 2MB)을 몇 장만 넣어도 "가짜 저장소가 꽉 찼어요"가 났다.
// 가짜 DB(JSON)에는 "mockimg:키"만 남기고, 읽을 때 메모리에 올려 둔 사진으로 되돌린다.
const DB_NAME = 'fitme-mock-images'
const STORE = 'images'
const PREFIX = 'mockimg:'
const MIN_LENGTH = 20_000 // 이보다 작은 data URL(아이콘 등)은 그냥 JSON에 둔다

const cache = new Map() // 키 → data URL
let readyPromise = null
let loaded = false

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const out = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(out?.result)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

// 같은 사진은 같은 키(FNV-1a)
function keyOf(dataUrl) {
  let h = 0x811c9dc5
  for (let i = 0; i < dataUrl.length; i += 7) h = Math.imul(h ^ dataUrl.charCodeAt(i), 16777619)
  return `${PREFIX}${(h >>> 0).toString(36)}${dataUrl.length.toString(36)}`
}

// 처음 한 번: 저장해 둔 사진을 메모리로 읽고, 가짜 DB가 더 쓰지 않는 사진은 지운다
export function mockImagesReady(rawDb) {
  readyPromise ??= (async () => {
    try {
      const keys = await run('readonly', (s) => s.getAllKeys())
      const values = await run('readonly', (s) => s.getAll())
      const unused = []
      keys.forEach((k, i) => (rawDb?.includes(k) ? cache.set(k, values[i]) : unused.push(k)))
      if (unused.length) await run('readwrite', (s) => unused.forEach((k) => s.delete(k)))
    } catch {
      // IndexedDB를 못 쓰면 사진 없이 계속한다
    }
    loaded = true
  })()
  return readyPromise
}

// JSON.stringify 대신: 큰 사진을 키로 바꾸고 IndexedDB에 넣는다
export function packImages(value) {
  return JSON.stringify(value, (_k, v) => {
    if (typeof v !== 'string' || v.length < MIN_LENGTH || !v.startsWith('data:image/')) return v // 키(mockimg:)도 그대로
    const key = keyOf(v)
    if (!cache.has(key)) {
      cache.set(key, v)
      run('readwrite', (s) => s.put(v, key)).catch(() => {})
    }
    return key
  })
}

// JSON.parse 대신: 키를 사진으로 되돌린다. 아직 읽기 전이면 키를 그대로 둬서(다시 저장해도 사진을 잃지 않게),
// 다 읽었는데 없으면 사진 없음(null)
export function unpackImages(raw) {
  return JSON.parse(raw, (_k, v) => (typeof v === 'string' && v.startsWith(PREFIX) ? cache.get(v) ?? (loaded ? null : v) : v))
}

export function clearMockImages() {
  cache.clear()
  run('readwrite', (s) => s.clear()).catch(() => {})
}
