// 가짜 API의 친구 투표. 실제로는 서버의 share 모듈이 맡는다.
// 디자인 시안 "FitMe 친구 공유 v6 (투표 설정·피드백)"의 규칙을 따른다.
// Design Ref: result-sharing.md 4-1 (투표) · 5 (방문자에게 주는 데이터)
import { outfitOf } from '../../model/garments.js'
import { SAMPLE_MODEL } from '../../renderer/usePersonImage.js'

const MIN = 60_000
export const LETTERS = ['A', 'B', 'C']
export const NEITHER = 'NEITHER'
export const QUESTION_MAX = 40
export const NOTE_MAX = 80
export const NOTES_PER_VOTER = 3
export const REASON_CODES = ['NEATER', 'MORE_CASUAL', 'COLOR', 'OTHER_STYLE']
const OPPOSITE = { NEATER: 'MORE_CASUAL', MORE_CASUAL: 'NEATER' }

const SLOT_KEY = { TOP: 'top', BOTTOM: 'bottom', OUTER: 'outer', SHOES: 'shoes' }

// 핏(옷 목록) → 렌더러가 그리는 착장. 방문자에게는 이것만 준다(옷 ID · 옷장 정보 없음).
export function outfitOfFit(fit) {
  const outfit = { top: null, bottom: null, shoes: null, outer: null }
  for (const g of fit.items) {
    if (g.slot !== 'ONEPIECE') outfit[SLOT_KEY[g.slot]] = g.template
    else Object.assign(outfit, outfitOf([g], outfit))
  }
  return outfit
}

const pick = {
  knit: { kind: 'knit', color: '#EDE2CC' },
  stripe: { kind: 'shirt', color: '#F3F6FB', stripe: '#6C8BC0' },
  denim: { kind: 'straight', color: '#4E6C93', denim: true },
  beige: { kind: 'straight', color: '#C9B99A' },
  brownLoafer: { kind: 'loafer', color: '#6A3F22' },
  blackLoafer: { kind: 'loafer', color: '#222120' },
  navyCoat: { kind: 'coat', color: '#272D3F' },
}

// 링크로 바로 열어 볼 수 있는 예시 투표(/s/7Kq2xM). 세션 없이 투표만 있다.
export function seedPolls(now = Date.now()) {
  const voteOf = (choice, reasonCodes = []) => ({ choice, reasonCodes, updatedAt: new Date(now - 30 * MIN).toISOString() })
  return {
    polls: {
      seed: {
        pollId: 'seed',
        sessionId: null,
        owner: 'minji@fitme.app',
        ownerNickname: '민지',
        shareToken: '7Kq2xM',
        question: '발표·면접에 뭐 입고 갈까?',
        status: 'OPEN',
        createdAt: new Date(now - 60 * MIN).toISOString(),
        closesAt: new Date(now + 3 * 24 * 60 * MIN).toISOString(),
        closedAt: null,
        candidates: [
          { letter: 'A', fitId: null, best: true, outfit: { top: pick.stripe, bottom: pick.beige, shoes: pick.blackLoafer, outer: pick.navyCoat } },
          { letter: 'B', fitId: null, best: false, outfit: { top: pick.knit, bottom: pick.denim, shoes: pick.brownLoafer, outer: null } },
        ],
        votes: { 'seed-1': voteOf('A'), 'seed-2': voteOf('A'), 'seed-3': voteOf('B'), 'seed-4': voteOf(NEITHER, ['MORE_CASUAL']) },
        notes: [],
        notesSent: {},
      },
    },
    shares: { '7Kq2xM': 'seed' },
  }
}

// 마감 시각이 지났으면 닫는다(자동 마감). 바뀌었으면 true
export function refreshPoll(poll, now = Date.now()) {
  if (poll.status === 'OPEN' && now >= Date.parse(poll.closesAt)) {
    poll.status = 'CLOSED'
    poll.closedAt = poll.closesAt
    return true
  }
  return false
}

export function tally(poll) {
  const counts = Object.fromEntries([...poll.candidates.map((c) => c.letter), NEITHER].map((k) => [k, 0]))
  const reasons = Object.fromEntries(REASON_CODES.map((r) => [r, 0]))
  for (const v of Object.values(poll.votes)) {
    counts[v.choice] += 1
    for (const r of v.reasonCodes) reasons[r] += 1
  }
  return { total: Object.keys(poll.votes).length, counts, reasons }
}

const noteView = ({ noteId, text, createdAt }) => ({ noteId, text, createdAt })

// 소유자 화면. 득표는 마감 뒤에만 준다(시안 v6: "득표 결과는 마감 후에 볼 수 있어요").
export function ownerPollView(poll) {
  return {
    pollId: poll.pollId,
    shareToken: poll.shareToken,
    question: poll.question,
    status: poll.status,
    closesAt: poll.closesAt,
    closedAt: poll.closedAt,
    // 소유자만 옷 목록(garments)도 받는다: 그 코디를 입힌 내 모델 사진을 찾는 데 쓴다
    candidates: poll.candidates.map(({ letter, fitId, best, outfit, garments }) => ({ letter, fitId, best, outfit, garments: garments ?? [] })),
    participantCount: Object.keys(poll.votes).length,
    result: poll.status === 'CLOSED' ? tally(poll) : null,
    notes: [...poll.notes].reverse().map(noteView),
  }
}

// 방문자 화면. 이번 투표 후보의 착장만 준다(result-sharing.md 4-1, PRD v5 F-10).
// 득표 · 비율: 진행 중에는 자기가 투표한 뒤에만, 마감 뒤에는 링크를 연 누구나. 이유 칩 집계 · 한마디는 소유자만(넣지 않음).
export function visitorPollView(poll, voter) {
  const mine = voter ? poll.votes[voter] ?? null : null
  const { total, counts } = tally(poll)
  return {
    pollId: poll.pollId,
    ownerNickname: poll.ownerNickname,
    question: poll.question,
    status: poll.status,
    closesAt: poll.closesAt,
    // 목 데이터는 실제 주인 사진이 없어서 예시 모델 사진으로 대신한다
    candidates: poll.candidates.map(({ letter, outfit }) => ({ letter, outfit, personImageUrl: SAMPLE_MODEL })),
    myVote: mine && { choice: mine.choice, reasonCodes: mine.reasonCodes },
    result: poll.status === 'CLOSED' || mine ? { total, counts } : null,
    myNotes: voter ? poll.notes.filter((n) => n.voter === voter).map(noteView) : [],
    notesSent: voter ? poll.notesSent[voter] ?? 0 : 0,
  }
}

// 투표 열기 입력 검사. 문제가 있으면 fieldErrors, 없으면 null
export function pollInputErrors(body, fits, now = Date.now()) {
  const fieldErrors = {}
  const ids = Array.isArray(body.fitIds) ? body.fitIds : []
  if (ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length || !ids.every((id) => fits.some((f) => f.fitId === id))) {
    fieldErrors.fitIds = '후보를 2~3개 골라 주세요'
  }
  const q = String(body.question ?? '').trim()
  if (!q) fieldErrors.question = '질문을 입력해 주세요'
  else if (q.length > QUESTION_MAX) fieldErrors.question = `질문은 ${QUESTION_MAX}자까지 쓸 수 있어요`
  const closesAt = Date.parse(body.closesAt ?? '')
  if (Number.isNaN(closesAt) || closesAt <= now) fieldErrors.closesAt = '현재 시각 이후로 설정해 주세요'
  return Object.keys(fieldErrors).length ? fieldErrors : null
}

// 투표 입력 검사. 이유는 "다 아쉬워요"일 때만 0~2개, 단정 · 캐주얼은 함께 고를 수 없다.
export function voteInputError(body, poll) {
  const letters = poll.candidates.map((c) => c.letter)
  if (body.choice !== NEITHER && !letters.includes(body.choice)) return '후보를 다시 골라 주세요'
  const reasons = Array.isArray(body.reasonCodes) ? body.reasonCodes : []
  if (body.choice !== NEITHER && reasons.length) return '아쉬운 이유는 "다 아쉬워요"를 고를 때만 남길 수 있어요'
  if (reasons.length > 2 || new Set(reasons).size !== reasons.length || !reasons.every((r) => REASON_CODES.includes(r))) return '이유는 목록에서 2개까지 고를 수 있어요'
  if (reasons.some((r) => reasons.includes(OPPOSITE[r]))) return '단정 · 캐주얼은 하나만 고를 수 있어요'
  return null
}
