// 가입이 어디서 시작됐는지(PRD v5 11-2 signup_started · signup_completed의 from: entry · example · vote).
// 가입 → 인증 메일 → 인증 링크를 거쳐도 잃지 않게 이 기기에 잠깐 둔다(인증 링크가 새 탭에서 열릴 수 있어 localStorage).
const KEY = 'fitme-signup-from'
const FROMS = ['entry', 'example', 'vote']

// 주소의 ?from=…&ref=…&state=… → { from, ref, state }
export function signupFromParams(params) {
  const from = FROMS.includes(params.get('from')) ? params.get('from') : 'entry'
  return { from, ref: from === 'vote' ? params.get('ref') : null, state: from === 'vote' ? params.get('state') : null }
}

// { from, ref, state } → '?from=vote&ref=…&state=…'
export function signupQuery({ from, ref, state }) {
  const q = new URLSearchParams({ from })
  if (ref) q.set('ref', ref)
  if (state) q.set('state', state)
  return `?${q}`
}

export const signupFrom = {
  save: (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ from: v.from, ref: v.ref ?? null }))
    } catch {
      // 저장하지 못해도 가입은 계속한다
    }
  },
  get: () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? null
    } catch {
      return null
    }
  },
  clear: () => localStorage.removeItem(KEY),
}
