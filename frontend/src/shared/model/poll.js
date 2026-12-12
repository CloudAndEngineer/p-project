// 친구 투표의 문구 · 시간 표시. 소유자 화면(result)과 친구 화면(share)이 함께 쓴다.
// 디자인 시안 "FitMe 친구 공유 v6 (투표 설정·피드백)"의 규칙을 따른다.

export const NEITHER = 'NEITHER'
export const QUESTION_MAX = 40
export const NOTE_MAX = 80
export const NOTES_PER_VOTER = 3

// "다 아쉬워요"를 고를 때만 보이는 이유 칩(선택, 최대 2개). 단정 · 캐주얼은 함께 고를 수 없다.
export const REASONS = [
  { code: 'NEATER', label: '좀 더 단정하면 좋겠어요', opposite: 'MORE_CASUAL' },
  { code: 'MORE_CASUAL', label: '좀 더 캐주얼하면 좋겠어요', opposite: 'NEATER' },
  { code: 'COLOR', label: '색 조합이 아쉬워요' },
  { code: 'OTHER_STYLE', label: '다른 스타일도 보고 싶어요' },
]
export const REASON_MAX = 2

export const neitherLabel = (candidateCount) => (candidateCount === 2 ? '둘 다 아쉬워요' : '다 아쉬워요')

// 득표율: 소수 첫째 자리까지, 딱 떨어지면 정수로
export function percent(n, total) {
  if (!total) return '0%'
  const v = Math.round((n / total) * 1000) / 10
  return `${Number.isInteger(v) ? v : v.toFixed(1)}%`
}

const pad = (n) => String(n).padStart(2, '0')

export function clockText(ms) {
  const d = new Date(ms)
  const h = d.getHours()
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(d.getMinutes())}`
}

// 마감 시각: "12월 11일 오후 9:40"
export const dateTimeText = (ms) => {
  const d = new Date(ms)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${clockText(ms)}`
}

// 보낸 시각: 오늘이면 시각만, 아니면 날짜까지
export function sentAtText(iso) {
  const ms = Date.parse(iso)
  const d = new Date(ms)
  const now = new Date()
  const today = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  return today ? clockText(ms) : dateTimeText(ms)
}

// 남은 시간: 1시간 넘게 남으면 "2시간 59분", 아니면 "14분 05초"
export function leftText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}시간 ${m}분` : `${m}분 ${pad(s % 60)}초`
}
