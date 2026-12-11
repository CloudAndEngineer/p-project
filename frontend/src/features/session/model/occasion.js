// 코디 준비 ① 어떤 날: 상황 · 날짜.
// 상황 칩은 디자인 시안 "FitMe 코디 준비"(2026-12-11)의 6개를 따른다. 코드값은 서버 상황표가 생기면 맞춘다.

export const SITUATIONS = [
  { code: 'DAILY', label: '일상' },
  { code: 'DATE', label: '데이트·소개팅' },
  { code: 'PRESENTATION_INTERVIEW', label: '발표·면접' },
  { code: 'TRAVEL_FESTIVAL', label: '여행·축제' },
  { code: 'EXERCISE', label: '운동' },
  { code: 'CEREMONY', label: '하객·행사', guide: '결혼식, 돌잔치, 기념식 등 단정한 자리 기준' },
]
export const DEFAULT_SITUATION = 'DAILY'

export const MAX_DAYS = 365 // 오늘부터 1년 뒤까지 (FR-11)
const DOW = '일월화수목금토'

// 오늘 = 화면에 들어온 시점의 기기 날짜(한국 시간)
export function todayKst() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const [y, m, d] = parts.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (base, n) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n)
export const daysBetween = (a, b) => Math.round((b - a) / 86400000)
export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dotDate = (d) => `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`

export function dateLabel(d, today) {
  const year = d.getFullYear() !== today.getFullYear() ? `${d.getFullYear()}년 ` : ''
  return `${year}${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`
}
