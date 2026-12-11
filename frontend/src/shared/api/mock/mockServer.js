// 백엔드가 준비되기 전까지 쓰는 브라우저 안의 가짜 API (VITE_API_MOCK=true).
// 로그인 방식은 D-06에서 아직 정하지 않았다. 아래 /auth 경로와 오류 코드는 시안 흐름을 따른 초안이다.
// 데이터는 localStorage에 두어, 메일 링크를 열거나 새로고침해도 이어진다.

const DB_KEY = 'fitme-mock-db'
const MIN = 60_000
const LATENCY_MS = 900

const FAIL_WINDOW_MS = 15 * MIN // 같은 이메일로 15분 안에
const FAIL_LIMIT = 5 // 5번 틀리면
const LOCK_MS = 5 * MIN // 5분 동안 이메일 로그인 제한
const VERIFY_TTL_MS = 24 * 60 * MIN // 인증 링크 24시간
const RESET_TTL_MS = 30 * MIN // 재설정 링크 30분, 1회용

const outfit = {
  knit: { kind: 'knit', color: '#EDE2CC' },
  stripe: { kind: 'shirt', color: '#F3F6FB', stripe: '#6C8BC0' },
  denim: { kind: 'straight', color: '#4E6C93', denim: true },
  beige: { kind: 'straight', color: '#C9B99A' },
  brownLoafer: { kind: 'loafer', color: '#6A3F22' },
  blackLoafer: { kind: 'loafer', color: '#222120' },
  navyCoat: { kind: 'coat', color: '#272D3F' },
}

function seed() {
  return {
    accounts: {
      'minji@fitme.app': { password: 'fitme2026', nickname: '민지', verified: true, hasAvatar: true, garmentCount: 12 },
      'minji@kakao.com': { password: null, nickname: '민지', verified: true, hasAvatar: true, garmentCount: 12 },
    },
    sessionEmail: null,
    fails: {},
    locks: {},
    mails: [],
    verifyTokens: {},
    resetTokens: {},
    sessions: [],
    shares: {
      '7Kq2xM': {
        ownerNickname: '민지',
        occasion: '발표',
        poll: {
          pollId: 'p1',
          candidates: [
            {
              id: 'A',
              outfit: { top: outfit.knit, bottom: outfit.denim, shoes: outfit.brownLoafer, outer: null },
              items: [
                { name: '니트 · 크림', swatch: '#EDE2CC' },
                { name: '데님 · 미디엄 블루', swatch: '#4E6C93' },
                { name: '로퍼 · 브라운', swatch: '#6A3F22' },
              ],
            },
            {
              id: 'B',
              outfit: { top: outfit.stripe, bottom: outfit.beige, shoes: outfit.blackLoafer, outer: outfit.navyCoat },
              items: [
                { name: '코트 · 네이비', swatch: '#272D3F' },
                { name: '셔츠 · 스트라이프', swatch: '#9DB0D3' },
                { name: '슬랙스 · 베이지', swatch: '#C9B99A' },
              ],
            },
          ],
          votes: { 'seed-a1': 'A', 'seed-a2': 'A', 'seed-a3': 'A', 'seed-a4': 'A', 'seed-a5': 'A', 'seed-b1': 'B', 'seed-b2': 'B', 'seed-b3': 'B' },
        },
      },
    },
  }
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // 손상된 값이면 새로 만든다.
  }
  return seed()
}

function save(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db))
  window.dispatchEvent(new Event('fitme-mock-db'))
}

const ok = (data, status = 200) => ({ status, data })
const MOCK_SITUATIONS = ['DAILY', 'DATE', 'PRESENTATION_INTERVIEW', 'TRAVEL_FESTIVAL', 'EXERCISE', 'CEREMONY']
// 한국 시간 오늘부터 며칠 뒤인지. 날짜 형식이 아니면 null
function mockDayOffset(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return null
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number)
  const [ty, tm, td] = iso.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400000)
}
const fail = (status, code, message, details) => ({ status, data: { error: { code, message, details: details ?? {} } } })
const newToken = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
const normalize = (email) => String(email ?? '').trim().toLowerCase()
const emailOk = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

function userOf(db, email) {
  const acc = db.accounts[email]
  return { email, nickname: acc.nickname, hasAvatar: acc.hasAvatar, garmentCount: acc.garmentCount ?? 0 }
}

function sendMail(db, kind, to) {
  const token = newToken()
  const now = Date.now()
  if (kind === 'verify') db.verifyTokens[token] = { email: to, expiresAt: now + VERIFY_TTL_MS }
  else db.resetTokens[token] = { email: to, expiresAt: now + RESET_TTL_MS, used: false }
  const link = kind === 'verify' ? `/verify?token=${token}` : `/password/reset?token=${token}`
  db.mails.unshift({ id: token, kind, to, link, sentAt: now })
  db.mails = db.mails.slice(0, 6)
}

const routes = [
  ['GET', /^\/me$/, (db) => (db.sessionEmail ? ok(userOf(db, db.sessionEmail)) : fail(401, 'UNAUTHENTICATED', '로그인이 필요해요'))],

  ['POST', /^\/auth\/login$/, (db, body) => {
    const email = normalize(body.email)
    const now = Date.now()
    if (!email || !body.password) return fail(400, 'VALIDATION_ERROR', '이메일과 비밀번호를 입력해 주세요')
    if ((db.locks[email] ?? 0) > now) return fail(429, 'LOGIN_LOCKED', '로그인 시도가 너무 많아요', { lockedUntil: db.locks[email] })
    const acc = db.accounts[email]
    if (acc && acc.password === body.password) {
      if (!acc.verified) return fail(403, 'EMAIL_NOT_VERIFIED', '이메일 인증을 먼저 마쳐 주세요')
      db.fails[email] = []
      db.sessionEmail = email
      save(db)
      return ok(userOf(db, email))
    }
    const fails = [...(db.fails[email] ?? []).filter((t) => t > now - FAIL_WINDOW_MS), now]
    if (fails.length >= FAIL_LIMIT) {
      db.fails[email] = []
      db.locks[email] = now + LOCK_MS
      save(db)
      return fail(429, 'LOGIN_LOCKED', '로그인 시도가 너무 많아요', { lockedUntil: db.locks[email] })
    }
    db.fails[email] = fails
    save(db)
    return fail(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호를 확인해 주세요')
  }],

  ['POST', /^\/auth\/oauth\/(kakao|google)$/, (db) => {
    db.sessionEmail = 'minji@kakao.com'
    save(db)
    return ok(userOf(db, db.sessionEmail))
  }],

  ['POST', /^\/auth\/logout$/, (db) => {
    db.sessionEmail = null
    save(db)
    return ok({})
  }],

  ['POST', /^\/auth\/signup$/, (db, body) => {
    const email = normalize(body.email)
    const fieldErrors = {}
    if (!emailOk(email)) fieldErrors.email = 'FORMAT'
    if (!body.password || body.password.length < 8) fieldErrors.password = 'TOO_SHORT'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    if (db.accounts[email]?.verified) return fail(409, 'EMAIL_TAKEN', '이미 가입된 이메일이에요')
    db.accounts[email] = { password: body.password, nickname: String(body.nickname ?? '').trim(), verified: false, hasAvatar: false, garmentCount: 0 }
    sendMail(db, 'verify', email)
    save(db)
    return ok({ email }, 201)
  }],

  ['POST', /^\/auth\/email\/verify$/, (db, body) => {
    const t = db.verifyTokens[body.token]
    if (!t) return fail(404, 'NOT_FOUND', '인증 링크를 찾을 수 없어요')
    if (t.expiresAt <= Date.now()) return fail(410, 'TOKEN_EXPIRED', '인증 링크가 만료됐어요', { email: t.email })
    const acc = db.accounts[t.email]
    acc.verified = true
    delete db.verifyTokens[body.token]
    db.sessionEmail = t.email
    save(db)
    return ok(userOf(db, t.email))
  }],

  ['POST', /^\/auth\/email\/verify\/resend$/, (db, body) => {
    const email = normalize(body.email)
    if (db.accounts[email] && !db.accounts[email].verified) sendMail(db, 'verify', email)
    save(db)
    return ok({}, 202)
  }],

  ['POST', /^\/auth\/password\/forgot$/, (db, body) => {
    const email = normalize(body.email)
    if (!emailOk(email)) return fail(400, 'VALIDATION_ERROR', '이메일 형식을 확인해 주세요', { fieldErrors: { email: 'FORMAT' } })
    // 가입 여부와 관계없이 같은 응답. 가입된 이메일에만 메일이 간다.
    if (db.accounts[email]?.password) sendMail(db, 'reset', email)
    save(db)
    return ok({}, 202)
  }],

  ['GET', /^\/auth\/password\/reset\/([^/]+)$/, (db, _b, [token]) => {
    const t = db.resetTokens[token]
    if (!t || t.used || t.expiresAt <= Date.now()) return fail(410, 'TOKEN_INVALID', '이 링크는 더 이상 사용할 수 없어요')
    return ok({ email: t.email })
  }],

  ['POST', /^\/auth\/password\/reset$/, (db, body) => {
    const t = db.resetTokens[body.token]
    if (!t || t.used || t.expiresAt <= Date.now()) return fail(410, 'TOKEN_INVALID', '이 링크는 더 이상 사용할 수 없어요')
    if (!body.password || body.password.length < 8) return fail(400, 'VALIDATION_ERROR', '비밀번호는 8자 이상으로 입력해 주세요', { fieldErrors: { password: 'TOO_SHORT' } })
    db.accounts[t.email].password = body.password
    t.used = true
    db.fails[t.email] = []
    delete db.locks[t.email]
    save(db)
    return ok({ email: t.email })
  }],

  ['GET', /^\/me\/avatar$/, (db) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const acc = db.accounts[db.sessionEmail]
    if (!acc.hasAvatar) return fail(404, 'NOT_FOUND', '아바타가 없어요')
    return ok(acc.avatar ?? { preset: 'BASE_OUTFIT', status: 'READY' })
  }],

  ['PUT', /^\/me\/avatar$/, (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    // 설계 문서 4.2: 키 140~210, 보정값 −2~+2, 모르는 코드면 400
    const fieldErrors = {}
    const h = body?.body?.heightCm
    if (h != null && !(Number.isInteger(h) && h >= 140 && h <= 210)) fieldErrors['body.heightCm'] = '키는 140~210cm로 입력해 주세요'
    for (const [k, n] of Object.entries(body?.body?.adjustments ?? {})) if (!(Number.isInteger(n) && n >= -2 && n <= 2)) fieldErrors['body.adjustments.' + k] = '보정값은 −2~+2예요'
    if (!['OVAL', 'ROUND', 'LONG', 'SQUARE'].includes(body?.parts?.faceShape)) fieldErrors['parts.faceShape'] = '모르는 얼굴형이에요'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    const acc = db.accounts[db.sessionEmail]
    acc.hasAvatar = true
    acc.avatar = { ...body, status: 'READY', updatedAt: new Date().toISOString() }
    save(db)
    return ok(acc.avatar)
  }],

  ['POST', /^\/sessions$/, (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (!['RECOMMEND', 'PURCHASE'].includes(body.purpose)) return fail(400, 'VALIDATION_ERROR', '세션 목적을 골라 주세요')
    const session = { sessionId: newToken(), purpose: body.purpose }
    db.sessions.push({ ...session, owner: db.sessionEmail })
    save(db)
    return ok(session, 201)
  }],

  ['GET', /^\/sessions\/([^/?]+)$/, (db, _b, [id]) => {
    const s = db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    const { owner: _owner, ...session } = s
    return ok(session)
  }],

  // 설계 문서 4.2 PATCH /api/sessions/{id}: 모든 필드 생략·NULL 가능, 날짜는 오늘(KST) ~ +1년
  ['PATCH', /^\/sessions\/([^/?]+)$/, (db, body, [id]) => {
    const s = db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    const fieldErrors = {}
    if (body.targetDate != null) {
      const off = mockDayOffset(body.targetDate)
      if (off == null || off < 0 || off > 365) fieldErrors.targetDate = '오늘부터 1년 뒤까지 고를 수 있어요'
    }
    if (body.situationCode != null && !MOCK_SITUATIONS.includes(body.situationCode)) fieldErrors.situationCode = '모르는 상황이에요'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    Object.assign(s, body, { status: s.status ?? 'DRAFT', updatedAt: new Date().toISOString() })
    save(db)
    const { owner: _owner, ...session } = s
    return ok(session)
  }],

  // [초안] 날씨 미리보기. 설계 문서 4장에는 아직 없고, 추천 실행 때 서버가 같은 규칙으로 다시 조회한다.
  // D+0~14 예보, D+15~ 평년 기온(강수 없음), 지역이 없으면 날짜의 월로 계절 레이어링만.
  ['GET', /^\/weather(?:\?(.*))?$/, (_db, _b, [query]) => {
    const q = new URLSearchParams(query ?? '')
    const off = mockDayOffset(q.get('date'))
    if (off == null || off < 0 || off > 365) return fail(400, 'VALIDATION_ERROR', '날짜를 확인해 주세요')
    const month = Number(q.get('date').slice(5, 7)) - 1
    const region = q.get('region')
    if (!region) {
      const m = month + 1
      const [season, layers] = m >= 3 && m <= 5 ? ['봄', 2] : m >= 6 && m <= 8 ? ['여름', 1] : m >= 9 && m <= 11 ? ['가을', 2] : ['겨울', 3]
      return ok({ source: 'SEASON', season, layers })
    }
    const NORM = [-2, 0, 6, 13, 18, 22, 25, 26, 21, 14, 7, 0]
    const failForecast = localStorage.getItem('fitme-mock-weather-fail') === '1'
    if (off >= 15 || failForecast) {
      return ok({ source: 'NORMAL', region, minC: NORM[month] - 4, maxC: NORM[month] + 5, reason: off >= 15 ? 'BEYOND_FORECAST' : 'FORECAST_UNAVAILABLE' })
    }
    const rain = [10, 20, 60, 30, 0, 40, 10][off % 7]
    return ok({
      source: 'FORECAST', region,
      minC: NORM[month] - 4 - ((off * 5) % 3), maxC: NORM[month] + 5 + ((off * 7) % 3),
      precipitationProbability: rain, snow: rain >= 50 && (month <= 1 || month === 11),
      attribution: 'Weather data by Open-Meteo.com',
    })
  }],

  ['GET', /^\/share\/([^/]+)$/, (db, _b, [token], headers) => {
    const share = db.shares[token]
    if (!share) return fail(404, 'NOT_FOUND', '공유가 끝났거나 없는 링크예요')
    return ok(shareView(share, headers['X-Voter-Token']))
  }],

  ['PUT', /^\/share\/([^/]+)\/polls\/([^/]+)\/vote$/, (db, body, [token, pollId], headers) => {
    const share = db.shares[token]
    if (!share || share.poll.pollId !== pollId) return fail(404, 'NOT_FOUND', '투표를 찾을 수 없어요')
    if (!share.poll.candidates.some((c) => c.id === body.candidateId)) return fail(400, 'VALIDATION_ERROR', '후보를 다시 골라 주세요')
    const voter = headers['X-Voter-Token']
    if (!voter) return fail(400, 'VALIDATION_ERROR', '투표자 토큰이 없어요')
    share.poll.votes[voter] = body.candidateId
    save(db)
    return ok(shareView(share, voter))
  }],
]

function shareView(share, voter) {
  const { poll } = share
  const myVote = voter ? poll.votes[voter] ?? null : null
  const counts = Object.fromEntries(poll.candidates.map((c) => [c.id, 0]))
  Object.values(poll.votes).forEach((id) => { counts[id] += 1 })
  return {
    ownerNickname: share.ownerNickname,
    occasion: share.occasion,
    poll: {
      pollId: poll.pollId,
      candidates: poll.candidates.map(({ id, outfit: o, items }) => ({ id, outfit: o, items })),
      myVote,
      // Design Ref: result-sharing.md 4-1 — 결과는 투표한 사람에게만 준다.
      result: myVote ? { total: Object.keys(poll.votes).length, counts } : null,
    },
  }
}

export async function handleMockRequest(method, path, body = {}, headers = {}) {
  await new Promise((r) => setTimeout(r, LATENCY_MS))
  const db = load()
  for (const [m, pattern, handler] of routes) {
    const match = m === method && path.match(pattern)
    if (match) return handler(db, body ?? {}, match.slice(1), headers)
  }
  return fail(404, 'NOT_FOUND', `가짜 API에 없는 경로예요: ${method} ${path}`)
}

// 개발용 메일함(MockMailbox)이 쓰는 함수들
export const mockMailbox = {
  list: () => load().mails,
  expire(mail) {
    const db = load()
    const table = mail.kind === 'verify' ? db.verifyTokens : db.resetTokens
    if (table[mail.id]) table[mail.id].expiresAt = Date.now() - 1
    save(db)
  },
  reset() {
    localStorage.removeItem(DB_KEY)
    window.dispatchEvent(new Event('fitme-mock-db'))
  },
}
