// 코디 준비 ① 어떤 날: 상황 · 날짜. 상황 칩 목록은 결과 화면도 쓰므로 shared에 둔다.

export { DEFAULT_SITUATION, SITUATIONS } from '../../../shared/model/situations.js'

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
