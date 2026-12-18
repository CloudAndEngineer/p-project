import { api } from './client.js'

// 이벤트 로그(PRD v5 F-13 · 11-2). 모든 이벤트에 공통으로 occurred_at · visit_key · user_id · screen_id를 남기고
// 서버(event_log)로 보낸다. 가짜 API에서는 POST /events가 가짜 DB에 쌓는다(관리자 A-1이 이것을 집계한다).
//
// 이름 규칙(11-2): 대상_동작, 영어 소문자 snake_case, 동작은 과거형(_viewed · _saved · _opened · _skipped · _failed).
// 대상은 용어집 코드 이름(garment · outfit · avatar · poll · vote · style_session), 줄임말(reco · reg · coord · wx) 금지.
// 같은 일은 이름 하나에 값으로 나눈다. 예) logEvent('garment_saved', { count: 3, source: 'quick', via: 'list', to: 'mine' })
// 개인 정보(이메일 · 사진 · 한마디 내용 · 정확한 위치)는 넣지 않는다.

const VISIT_KEY = 'fitme-visit-key'
let userId = null
let screenId = 'entry'

// 브라우저 무작위 키. 로그인 전후 같다.
export function visitKey() {
  try {
    let key = localStorage.getItem(VISIT_KEY)
    if (!key) {
      key = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)
      localStorage.setItem(VISIT_KEY, key)
    }
    return key
  } catch {
    return 'no-storage'
  }
}

export const setEventUser = (id) => {
  userId = id ?? null
}
export const currentScreenId = () => screenId

export function logEvent(name, props = {}) {
  const entry = { name, occurred_at: new Date().toISOString(), visit_key: visitKey(), user_id: userId, screen_id: screenId, props }
  if (import.meta.env.DEV) console.info('[event]', name, props)
  // 화면 동작을 막지 않는다. 보내지 못해도 무시한다.
  api.post('/events', entry).catch(() => {})
  return entry
}

// 화면을 열 때. 같은 화면 ID를 연달아 남기지 않는다(다시 그려질 때 중복 방지).
let lastViewed = null
export function trackScreen(id, props) {
  if (!id) return
  screenId = id
  if (lastViewed === id) return
  lastViewed = id
  logEvent('screen_viewed', props)
}
