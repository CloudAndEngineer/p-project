// 홈(마감된 투표 카드 · 최근 C3)과 코디 탭(최근 C3로 바로)을 확인하려고 넣는 예시 코디 세션(가짜 API 전용).
// 투표 없음 · 투표 중 · 투표 마감 세 가지를 하나씩 만든다. 실제 백엔드에는 이런 예시 데이터가 없다.
import { recommendForSession } from './mockGarments.js'
import { NEITHER, outfitOfFit } from './mockPolls.js'

const H = 60 * 60_000
const DAY = 24 * H

// 한국 시간 날짜(YYYY-MM-DD)
const kstDate = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
const iso = (ms) => new Date(ms).toISOString()

export function seedDemoSessions(db, email, now = Date.now()) {
  db.demoSessions = true
  const acc = db.accounts?.[email]
  if (!acc) return
  const owned = db.garments.filter((g) => g.owner === email && g.source === 'OWNED')
  const vote = (choice, reasonCodes = [], ago = 2 * H) => ({ choice, reasonCodes, updatedAt: iso(now - ago) })

  const specs = [
    { id: 'demo-date', situationCode: 'DATE', targetDate: kstDate(now + 2 * DAY), at: now - 2 * H, poll: null },
    {
      id: 'demo-talk',
      situationCode: 'PRESENTATION_INTERVIEW',
      targetDate: kstDate(now + 3 * DAY),
      at: now - DAY,
      poll: {
        token: 'dmOpen7',
        question: '발표·면접에 뭐 입고 갈까?',
        status: 'OPEN',
        createdAt: now - DAY + H,
        closesAt: now + 5 * H,
        votes: { 'demo-v1': vote('A'), 'demo-v2': vote('B', [], 3 * H) },
        notes: [{ text: 'A가 더 단정해 보여!', ago: 3 * H }],
      },
    },
    {
      id: 'demo-free',
      situationCode: null, // 상황을 입력하지 않은 코디 → 카드 제목 "코디 추천"
      targetDate: null,
      at: now - 4 * DAY,
      poll: {
        token: 'dmDone3',
        question: '나 뭐 입을까?',
        status: 'CLOSED',
        createdAt: now - 4 * DAY + H,
        closesAt: now - 3 * DAY,
        votes: { 'demo-v3': vote('A', [], 3.5 * DAY), 'demo-v4': vote('A', [], 3.4 * DAY), 'demo-v5': vote('B', [], 3.3 * DAY), 'demo-v6': vote(NEITHER, ['COLOR'], 3.2 * DAY) },
        notes: [
          { text: '신발은 로퍼가 더 잘 어울려', ago: 3.5 * DAY },
          { text: 'A 색 조합 좋다', ago: 3.4 * DAY },
        ],
      },
    },
  ]

  for (const spec of specs) {
    if (db.sessions.some((s) => s.sessionId === spec.id)) continue
    const session = {
      sessionId: spec.id,
      purpose: 'RECOMMEND',
      owner: email,
      situationCode: spec.situationCode,
      targetDate: spec.targetDate,
      regionCode: null,
      status: 'DRAFT',
      createdAt: iso(spec.at - 10 * 60_000),
      updatedAt: iso(spec.at),
    }
    // 지역이 없는 예시라 계절 기준(경우 C). 결과 화면을 열면 근거 · 카드까지 다시 계산한다.
    session.fits = recommendForSession(session, owned).fits
    session.recommendedAt = iso(spec.at)
    db.sessions.push(session)

    if (!spec.poll || session.fits.length < 2) continue
    const p = spec.poll
    const pollId = `p-${spec.id}`
    db.polls[pollId] = {
      pollId,
      sessionId: spec.id,
      owner: email,
      ownerNickname: acc.nickname,
      shareToken: p.token,
      question: p.question,
      status: p.status,
      createdAt: iso(p.createdAt),
      closesAt: iso(p.closesAt),
      closedAt: p.status === 'CLOSED' ? iso(p.closesAt) : null,
      candidates: session.fits.slice(0, 2).map((fit, i) => ({ letter: 'AB'[i], fitId: fit.fitId, best: fit.rank === 1, outfit: outfitOfFit(fit), garments: fit.items })),
      votes: p.votes,
      notes: p.notes.map((n, i) => ({ noteId: `n-${spec.id}-${i}`, voter: Object.keys(p.votes)[i] ?? 'demo-v0', text: n.text, createdAt: iso(now - n.ago) })),
      notesSent: {},
    }
    db.shares[p.token] = pollId
  }
}
