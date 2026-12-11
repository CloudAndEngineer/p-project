// 투표 준비(시안 v6): 기본 질문 · 자동 마감 · 마감 결과 요약
import { outfitOf } from '../../../shared/model/garments.js'
import { NEITHER, neitherLabel, percent } from '../../../shared/model/poll.js'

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

// 마감 결과 요약. 최다 · 동률은 반올림한 비율이 아니라 실제 표 수로 정한다. 비교 대상은 코디 후보 + "아쉬워요".
export function summarize(poll) {
  const { counts, total } = poll.result
  const letters = poll.candidates.map((c) => c.letter)
  const none = neitherLabel(letters.length)
  const items = [...letters.map((k) => ({ k, v: counts[k], nm: k })), { k: NEITHER, v: counts[NEITHER], nm: `“${none}”` }]
  if (!total) return { title: '아직 받은 표가 없어요', sub: '', tops: [], tag: '' }
  const mx = Math.max(...items.map((x) => x.v))
  const top = items.filter((x) => x.v === mx)
  const tops = top.map((x) => x.k)
  const noneTop = tops.includes(NEITHER)
  const pct = percent(mx, total)
  if (top.length > 1) {
    const names = top.map((x) => x.nm)
    const joined = `${names.slice(0, -1).join(', ')}와 ${names[names.length - 1]}`
    return { title: `${joined}가 동률이에요`, sub: `각 ${mx}표 · ${pct}`, tops, tag: noneTop ? '공동 최다' : '공동 1위' }
  }
  if (noneTop) return { title: `${total}명 중 ${mx}명이 “${none}”를 골랐어요`, sub: `${mx}표 · ${pct}`, tops, tag: '최다' }
  return { title: `${tops[0]} 코디가 가장 많은 표를 받았어요`, sub: `${mx}표 · ${pct}`, tops, tag: '1위' }
}

// 착장 구성 한 줄: "셔츠 · 슬랙스 · 코트"
const TYPE_LABEL = {
  TEE: '티셔츠', KNIT: '니트', SHIRT: '셔츠', DENIM: '데님', SLACKS: '슬랙스', SLIM: '슬림 팬츠', SHORTS: '반바지', SKIRT: '스커트',
  COAT: '코트', PADDING: '패딩', JACKET: '재킷', SNEAKERS: '스니커즈', LOAFERS: '로퍼', BOOTS: '부츠',
}
export const compoText = (fit) => fit.items.filter((g) => g.slot !== 'SHOES').map((g) => TYPE_LABEL[g.type] ?? '옷').join(' · ')
export const itemText = (g) => `${TYPE_LABEL[g.type] ?? '옷'} · ${g.colorName}`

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
