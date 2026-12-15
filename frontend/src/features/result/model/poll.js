// 투표 준비(시안 v6): 기본 질문 · 자동 마감 · 마감 결과 요약
import { outfitOf, typeLabel } from '../../../shared/model/garments.js'

const MIN = 60_000
export const LETTERS = ['A', 'B', 'C']
export const MIN_CANDIDATES = 2
export const MAX_CANDIDATES = 3

// 상황별 기본 질문. 시안의 질문(발표 · 면접 · 데이트 · MT · 졸업 사진)을 지금 상황 칩 6개에 맞춰 옮겼다.
const QUESTIONS = {
  DATE: '데이트에 뭐 입고 갈까?',
  PRESENTATION_INTERVIEW: '발표·면접에 뭐 입고 갈까?',
  TRAVEL_FESTIVAL: '여행 갈 때 뭐 입을까?',
  EXERCISE: '운동할 때 뭐 입을까?',
  CEREMONY: '행사에 뭐 입고 갈까?',
}
export const defaultQuestion = (situationCode) => QUESTIONS[situationCode] ?? '나 뭐 입을까?'

// 직접 설정 마감에서 고를 수 있는 날짜: 오늘부터 7일 뒤까지(코디 준비 날짜 1년과 따로)
export const POLL_MAX_DAYS = 7

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const pad2 = (n) => String(n).padStart(2, '0')
// 제출 전에 보여 줄 실제 마감 시각. 자정은 "다음 날 00:00"으로(예: 12월 17일(목) 00:00 · 16일 밤 12시)
export function deadlineText(ms) {
  const d = new Date(ms)
  const day = `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEKDAYS[d.getDay()]})`
  if (d.getHours() === 0 && d.getMinutes() === 0) {
    const prev = new Date(ms - 60_000)
    return `${day} 00:00 · ${prev.getDate()}일 밤 12시`
  }
  return `${day} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export const DEADLINES = [
  { key: '1h', label: '1시간 후' },
  { key: '3h', label: '3시간 후' },
  { key: 'midnight', label: '오늘 밤 12시' },
  { key: 'custom', label: '직접 설정' },
]

const ceilMinute = (ms) => Math.ceil(ms / MIN) * MIN

// 고른 마감 방식 → 마감 시각(ms). 직접 설정에서 날짜 · 시간이 비었으면 null
export function deadlineOf(key, custom, now = Date.now()) {
  if (key === '1h') return ceilMinute(now + 60 * MIN)
  if (key === '3h') return ceilMinute(now + 180 * MIN)
  if (key === 'midnight') {
    const d = new Date(now)
    d.setHours(24, 0, 0, 0)
    return d.getTime()
  }
  if (!custom.date || !custom.time) return null
  const [y, m, d] = custom.date.split('-').map(Number)
  const [h, mi] = custom.time.split(':').map(Number)
  const v = new Date(y, m - 1, d, h, mi).getTime()
  return Number.isNaN(v) ? null : v
}

// 후보 착장 판 크기: 2개면 크게, 3개면 작게 (시안 v6)
export const candSize = (count) => (count === 3 ? { width: 42, height: 146 } : { width: 58, height: 196 })

export const ymd = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 마감 결과 요약은 방문자 화면도 쓰므로 shared에 둔다
export { summarize } from '../../../shared/model/poll.js'

// 코디 이름: 첫 번째는 BEST, 나머지는 '다른 코디 1 · 2'. 2 · 3번째는 점수 순위가 아니라 BEST와 2자리 이상 다른 조합이라
// 순위(2위 · 3위)로 읽히지 않게 한다(Engine: 점수 순으로 보되 서로 2자리 이상 다른 것만 고름)
export const fitName = (rank) => (rank === 1 ? 'BEST' : `다른 코디 ${rank - 1}`)

// 착장 구성 한 줄: "셔츠 · 슬랙스 · 코트"
const shortType = (type) => typeLabel(type).split('·')[0]
export const compoText = (fit) => fit.items.filter((g) => g.slot !== 'SHOES').map((g) => shortType(g.type)).join(' · ')
// 코디 이름(입은 옷 나열, result-sharing.md 2장): "크림 니트 · 데님 블루 데님 팬츠 · 브라운 로퍼"
// 데님은 종류 이름에 이미 색이 들어 있어 '청바지색 데님 팬츠'처럼 겹치는 색 이름은 뺀다(진청 · 연청처럼 농도를 말하는 색은 둔다)
const DENIM_COLOR = /^(청바지색|데님 블루|데님)\s+(?=\S*데님)/
export const garmentText = (g) => (g.name ?? `${g.colorName ?? ''} ${shortType(g.type)}`.trim()).replace(DENIM_COLOR, '')
export const outfitTitle = (fit) => fit.items.map(garmentText).join(' · ')

// 핏(옷 목록) → 렌더러 착장
const SLOT_KEY = { TOP: 'top', BOTTOM: 'bottom', OUTER: 'outer', SHOES: 'shoes' }
export function outfitOfFit(fit) {
  const outfit = { top: null, bottom: null, shoes: null, outer: null }
  for (const g of fit.items) {
    if (g.slot !== 'ONEPIECE') outfit[SLOT_KEY[g.slot]] = g.template
    else Object.assign(outfit, outfitOf([g], outfit))
  }
  return outfit
}
