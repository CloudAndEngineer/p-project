// 백엔드가 준비되기 전까지 쓰는 브라우저 안의 가짜 API (VITE_API_MOCK=true).
// 로그인 방식은 D-06에서 아직 정하지 않았다. 아래 /auth 경로와 오류 코드는 시안 흐름을 따른 초안이다.
// 데이터는 localStorage에 두어, 메일 링크를 열거나 새로고침해도 이어진다.

import { isAttrValue } from '../../model/garments.js'
import { applyTagEdit, garmentView, isMockColor, isMockType, newCandidate, newRegistered, recommendForCandidate, recommendForSession, runMockTagging, seedGarments, validateRegistered } from './mockGarments.js'
import { NOTE_MAX, NOTES_PER_VOTER, outfitOfFit, ownerPollView, pollInputErrors, refreshPoll, seedPolls, visitorPollView, voteInputError } from './mockPolls.js'
import { seedDemoSessions } from './mockSessions.js'

const DB_KEY = 'fitme-mock-db'
const MIN = 60_000
const LATENCY_MS = 900

const FAIL_WINDOW_MS = 15 * MIN // 같은 이메일로 15분 안에
const FAIL_LIMIT = 5 // 5번 틀리면
const LOCK_MS = 5 * MIN // 5분 동안 이메일 로그인 제한
const VERIFY_TTL_MS = 24 * 60 * MIN // 인증 링크 24시간
const RESET_TTL_MS = 30 * MIN // 재설정 링크 30분, 1회용

function seed() {
  const db = {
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
    garments: seedGarments(['minji@fitme.app', 'minji@kakao.com']),
    jobs: {},
    ...seedPolls(),
  }
  seedDemoSessions(db, 'minji@fitme.app')
  return db
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const db = JSON.parse(raw)
      // 옷장이 생기기 전에 만든 가짜 DB면 옷장 12벌을 채운다
      if (!db.garments) Object.assign(db, { garments: seedGarments(Object.keys(db.accounts)), jobs: {} })
      // 친구 투표 v6 이전의 공유 데이터면 예시 투표로 바꾼다
      if (!db.polls) Object.assign(db, seedPolls())
      // 최근 코디 목록(코디 탭)을 보여 줄 예시 세션이 없던 가짜 DB면 채운다
      if (!db.demoSessions) seedDemoSessions(db, 'minji@fitme.app')
      return db
    }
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
  const garmentCount = db.garments.filter((g) => g.owner === email && g.source === 'OWNED').length
  return { email, nickname: acc.nickname, hasAvatar: acc.hasAvatar, garmentCount }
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
    if (!['OVAL', 'ROUND', 'LONG', 'SQUARE', 'INVERTED_TRIANGLE'].includes(body?.parts?.faceShape)) fieldErrors['parts.faceShape'] = '모르는 얼굴형이에요'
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
    const session = { sessionId: newToken(), purpose: body.purpose, createdAt: new Date().toISOString() }
    db.sessions.push({ ...session, owner: db.sessionEmail })
    save(db)
    return ok(session, 201)
  }],

  // 내 세션 목록(설계 문서 4.1 GET /api/sessions). 코디 탭의 "최근 코디"가 쓴다.
  // [초안] 응답 모양은 설계 문서에 아직 없다. 추천을 받은 코디 세션만, 추천받은 시각 최신순으로 준다.
  ['GET', /^\/sessions$/, (db) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    let changed = false
    const items = db.sessions
      .filter((s) => s.owner === db.sessionEmail && s.purpose === 'RECOMMEND' && s.fits?.length)
      .map((s) => {
        const poll = pollOfSession(db, s.sessionId)
        if (poll && refreshPoll(poll)) changed = true
        return {
          sessionId: s.sessionId,
          situationCode: s.situationCode ?? null,
          targetDate: s.targetDate ?? null,
          recommendedAt: s.recommendedAt ?? s.updatedAt ?? s.createdAt ?? null,
          bestFit: s.fits.find((f) => f.rank === 1) ?? s.fits[0],
          poll: poll && { pollId: poll.pollId, status: poll.status, closesAt: poll.closesAt, closedAt: poll.closedAt },
        }
      })
      .sort((a, b) => Date.parse(b.recommendedAt ?? 0) - Date.parse(a.recommendedAt ?? 0))
    if (changed) save(db)
    return ok({ items })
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
    // 구매 고민 세션의 대상 후보는 내 구매 후보여야 한다(style_session.candidate_garment_id)
    if (body.candidateGarmentId != null && !myGarment(db, body.candidateGarmentId, 'CANDIDATE')) fieldErrors.candidateGarmentId = '구매 후보를 찾을 수 없어요'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    // 입력이 바뀌면 추천을 다시 만든다. 투표를 연 세션은 투표 후보가 핏을 가리키므로 그대로 둔다.
    const inputs = ['situationCode', 'targetDate', 'regionCode', 'concernChips']
    if (inputs.some((k) => k in body && JSON.stringify(body[k]) !== JSON.stringify(s[k])) && !pollOfSession(db, id)) {
      delete s.fits
      delete s.recommendedAt
    }
    Object.assign(s, body, { status: s.status ?? 'DRAFT', updatedAt: new Date().toISOString() })
    save(db)
    const { owner: _owner, ...session } = s
    return ok(session)
  }],

  // 구매 고민 추천(9-4). 코디 추천 엔진은 아직 없다.
  ['POST', /^\/sessions\/([^/?]+)\/recommendations$/, (db, _b, [id]) => {
    const s = db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    if (s.purpose === 'RECOMMEND') {
      if (!s.fits) {
        s.fits = recommendForSession(s, db.garments.filter((g) => g.owner === db.sessionEmail && g.source === 'OWNED'))
        s.recommendedAt = new Date().toISOString()
        save(db)
      }
      return ok({ fits: s.fits })
    }
    const cand = myGarment(db, s.candidateGarmentId, 'CANDIDATE') ?? myGarment(db, s.candidateGarmentId, 'OWNED')
    if (!cand || cand.tagStatus !== 'DONE') return fail(409, 'CONFLICT', '구매 후보를 먼저 확인해 주세요')
    const owned = db.garments.filter((g) => g.owner === db.sessionEmail && g.source === 'OWNED' && g !== cand)
    return ok({ candidate: garmentView(cand), ...recommendForCandidate(cand, owned) })
  }],

  // 옷 등록(설계 문서 4.2). 실제 API는 multipart 사진이고, 가짜 API는 줄인 사진(data URL)을 받는다.
  // kind=REGISTER: 옷장 등록. 사진 분석은 브라우저 안에서 끝났으므로 잘라 낸 사진 + 속성을 받아 바로 저장한다(작업 없음).
  // kind=CANDIDATE: 구매 고민 후보. 태깅 작업을 만든다.
  ['POST', /^\/me\/garments$/, (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (body.kind === 'REGISTER') {
      const items = Array.isArray(body.items) ? body.items : []
      if (!items.length || items.length > 30) return fail(400, 'VALIDATION_ERROR', '넣을 옷을 골라 주세요')
      const errors = items.map(validateRegistered)
      const bad = errors.findIndex(Boolean)
      if (bad >= 0) return fail(400, 'VALIDATION_ERROR', errors[bad], { fieldErrors: { [`items[${bad}]`]: errors[bad] } })
      // 같은 clientRef로 이미 저장한 옷은 다시 만들지 않고 그 옷을 돌려준다(응답을 못 받고 다시 보낸 경우)
      const done = (it) => it.clientRef && db.garments.find((g) => g.owner === db.sessionEmail && g.clientRef === it.clientRef)
      let id = Math.max(0, ...db.garments.map((g) => g.garmentId))
      const saved = items.filter((it) => !done(it)).map((it) => newRegistered(++id, db.sessionEmail, it))
      const again = items.map(done).filter(Boolean)
      // 개발용: localStorage 'fitme-mock-save-fail'에 숫자 n을 넣으면 다음 n번의 저장 요청이 실패한다
      const failLeft = Number(localStorage.getItem('fitme-mock-save-fail') ?? 0)
      if (failLeft > 0 && saved.length) {
        localStorage.setItem('fitme-mock-save-fail', String(failLeft - 1))
        return fail(503, 'INTERNAL_ERROR', '잠시 뒤 다시 시도해 주세요')
      }
      db.garments.push(...saved)
      try {
        save(db)
      } catch {
        if (saved.length) db.garments.splice(-saved.length)
        return fail(507, 'STORAGE_FULL', '가짜 저장소가 꽉 찼어요. 개발용 데이터를 지워 주세요')
      }
      return ok({ items: [...again, ...saved].map(garmentView) }, 201)
    }
    if (body.kind !== 'CANDIDATE') return fail(400, 'VALIDATION_ERROR', '등록 종류를 확인해 주세요')
    if (!/^data:image\//.test(body.image ?? '')) return fail(400, 'VALIDATION_ERROR', '상품 사진을 올려 주세요', { fieldErrors: { image: '상품 사진을 올려 주세요' } })
    if (body.image.length > 1_500_000) return fail(413, 'PAYLOAD_TOO_LARGE', '사진이 너무 커요')
    const fieldErrors = {}
    if (body.productUrl && !/^https?:\/\/\S+$/.test(body.productUrl)) fieldErrors.productUrl = 'http로 시작하는 주소를 넣어 주세요'
    if (body.priceKrw != null && !(Number.isInteger(body.priceKrw) && body.priceKrw >= 0 && body.priceKrw <= 100_000_000)) fieldErrors.priceKrw = '가격을 확인해 주세요'
    if ((body.memo ?? '').length > 200) fieldErrors.memo = '메모는 200자까지 쓸 수 있어요'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    const garmentId = Math.max(0, ...db.garments.map((g) => g.garmentId)) + 1
    db.garments.push(newCandidate(garmentId, db.sessionEmail, body))
    const jobId = newToken()
    db.jobs[jobId] = { jobId, garmentId, owner: db.sessionEmail, readyAt: Date.now() + 2500, failed: localStorage.getItem('fitme-mock-tag-fail') === '1' }
    save(db)
    return ok({ items: [{ garmentId, jobId, tagStatus: 'PENDING' }] }, 202)
  }],

  ['GET', /^\/me\/garments(?:\?(.*))?$/, (db, _b, [query]) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const kind = new URLSearchParams(query ?? '').get('kind')
    const items = db.garments.filter((g) => g.owner === db.sessionEmail && (!kind || g.source === kind) && g.tagStatus === 'DONE')
    return ok({ items: items.reverse().map(garmentView) })
  }],

  ['GET', /^\/me\/garments\/(\d+)$/, (db, _b, [id]) => {
    const g = myGarment(db, id)
    return g ? ok(garmentView(g)) : fail(404, 'NOT_FOUND', '옷을 찾을 수 없어요')
  }],

  ['PATCH', /^\/me\/garments\/(\d+)$/, (db, body, [id]) => {
    const g = myGarment(db, id)
    if (!g) return fail(404, 'NOT_FOUND', '옷을 찾을 수 없어요')
    const fieldErrors = {}
    if (body.type != null && !isMockType(body.type)) fieldErrors.type = '모르는 종류예요'
    if (body.colorName != null && !isMockColor(body.colorName)) fieldErrors.colorName = '모르는 색이에요'
    if (body.seasons != null && !(Array.isArray(body.seasons) && body.seasons.length && body.seasons.every((s) => ['SPRING', 'SUMMER', 'FALL', 'WINTER'].includes(s)))) fieldErrors.seasons = '계절을 하나 이상 골라 주세요'
    if (body.formality != null && !(Number.isInteger(body.formality) && body.formality >= 1 && body.formality <= 5)) fieldErrors.formality = '격식은 1~5예요'
    if (body.color != null && !(/^#[0-9A-Fa-f]{6}$/.test(body.color.hex ?? '') && body.color.name)) fieldErrors.color = '색을 확인해 주세요'
    if (body.attrs != null && Object.entries(body.attrs).some(([k, v]) => v != null && !isAttrValue(body.type ?? g.type, k, v))) fieldErrors.attrs = '속성 값을 확인해 주세요'
    // 사진 추가: 빠르게 넣은 옷에 잘라 낸 사진을 붙인다(같은 옷 id 유지)
    if (body.image != null && (!/^data:image\/(png|jpeg|webp);base64,/.test(body.image) || body.image.length > 600_000)) fieldErrors.image = '옷 사진을 확인해 주세요'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    applyTagEdit(g, body)
    save(db)
    return ok(garmentView(g))
  }],

  // 구매 판단(FR-43). BOUGHT면 내 옷으로 옮겨 일반 추천 후보가 된다.
  ['PATCH', /^\/me\/garments\/(\d+)\/purchase$/, (db, body, [id]) => {
    const g = myGarment(db, id, 'CANDIDATE')
    if (!g) return fail(404, 'NOT_FOUND', '구매 후보를 찾을 수 없어요')
    if (!['BUY', 'HOLD', 'SKIP', 'BOUGHT'].includes(body.decision)) return fail(400, 'VALIDATION_ERROR', '판단을 골라 주세요')
    g.candidate = { ...g.candidate, decision: body.decision, decidedAt: new Date().toISOString() }
    if (body.decision === 'BOUGHT') g.source = 'OWNED'
    save(db)
    return ok(garmentView(g))
  }],

  // 작업 상태(NFR-15). 1.5초 간격 폴링을 받는다. 시간이 되면 태깅을 끝낸다.
  ['GET', /^\/jobs\/([^/]+)$/, async (db, _b, [id]) => {
    const job = db.jobs[id]
    if (!job || job.owner !== db.sessionEmail) return fail(404, 'NOT_FOUND', '작업을 찾을 수 없어요')
    const g = myGarment(db, job.garmentId)
    if (!g) return fail(404, 'NOT_FOUND', '옷을 찾을 수 없어요')
    const base = { jobId: id, garmentId: job.garmentId }
    if (Date.now() < job.readyAt) return ok({ ...base, status: 'RUNNING', step: 'TAGGING', error: null })
    if (job.failed) return ok({ ...base, status: 'FAILED', step: 'TAGGING', error: { code: 'TAGGING_FAILED', message: '옷을 읽지 못했어요' } })
    if (g.tagStatus !== 'DONE') {
      await runMockTagging(g)
      save(db)
    }
    return ok({ ...base, status: 'SUCCEEDED', step: 'DONE', error: null })
  }],

  ['POST', /^\/jobs\/([^/]+)\/retry$/, (db, _b, [id]) => {
    const job = db.jobs[id]
    if (!job || job.owner !== db.sessionEmail) return fail(404, 'NOT_FOUND', '작업을 찾을 수 없어요')
    Object.assign(job, { readyAt: Date.now() + 2500, failed: localStorage.getItem('fitme-mock-tag-fail') === '1' })
    save(db)
    return ok({ jobId: id, garmentId: job.garmentId, status: 'QUEUED', step: 'TAGGING', error: null })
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

  // ── 친구 투표 · 소유자 (시안 v6) ──
  ['GET', /^\/sessions\/([^/?]+)\/poll$/, (db, _b, [id]) => {
    const s = mySession(db, id)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    const poll = pollOfSession(db, id)
    if (!poll) return ok({ poll: null })
    if (refreshPoll(poll)) save(db)
    return ok({ poll: ownerPollView(poll) })
  }],

  // 투표는 코디 세션당 한 번만 열 수 있다(마감 뒤 다시 열 수 없음)
  ['POST', /^\/sessions\/([^/?]+)\/polls$/, (db, body, [id]) => {
    const s = mySession(db, id)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    if (!s.fits?.length) return fail(409, 'CONFLICT', '코디 추천을 먼저 받아 주세요')
    if (pollOfSession(db, id)) return fail(409, 'POLL_EXISTS', '이 코디 세션의 투표는 이미 열었어요')
    const fieldErrors = pollInputErrors(body, s.fits)
    if (fieldErrors) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    const pollId = 'p' + newToken().slice(0, 8)
    const shareToken = newToken().slice(0, 8)
    db.polls[pollId] = {
      pollId, sessionId: id, owner: db.sessionEmail, ownerNickname: db.accounts[db.sessionEmail].nickname, shareToken,
      question: body.question.trim(), status: 'OPEN', createdAt: new Date().toISOString(), closesAt: new Date(Date.parse(body.closesAt)).toISOString(), closedAt: null,
      candidates: body.fitIds.map((fitId, i) => {
        const fit = s.fits.find((x) => x.fitId === fitId)
        return { letter: 'ABC'[i], fitId, best: fit.rank === 1, outfit: outfitOfFit(fit) }
      }),
      votes: {}, notes: [], notesSent: {},
    }
    db.shares[shareToken] = pollId
    save(db)
    return ok({ poll: ownerPollView(db.polls[pollId]) }, 201)
  }],

  ['PATCH', /^\/sessions\/([^/?]+)\/polls\/([^/?]+)$/, (db, body, [id, pollId]) => {
    const poll = mySession(db, id) && db.polls[pollId]
    if (!poll || poll.sessionId !== id) return fail(404, 'NOT_FOUND', '투표를 찾을 수 없어요')
    if (body.status !== 'CLOSED') return fail(400, 'VALIDATION_ERROR', '투표는 마감만 할 수 있어요')
    refreshPoll(poll)
    if (poll.status === 'OPEN') Object.assign(poll, { status: 'CLOSED', closedAt: new Date().toISOString() })
    save(db)
    return ok({ poll: ownerPollView(poll) })
  }],

  // ── 친구 투표 · 방문자 (로그인 없음, X-Voter-Token) ──
  ['GET', /^\/share\/([^/]+)$/, (db, _b, [token], headers) => {
    const poll = pollOfShare(db, token)
    if (!poll) return fail(404, 'NOT_FOUND', '공유가 끝났거나 없는 링크예요')
    if (refreshPoll(poll)) save(db)
    return ok(visitorPollView(poll, headers['X-Voter-Token']))
  }],

  ['PUT', /^\/share\/([^/]+)\/polls\/([^/]+)\/vote$/, (db, body, [token, pollId], headers) => {
    const poll = pollOfShare(db, token)
    if (!poll || poll.pollId !== pollId) return fail(404, 'NOT_FOUND', '투표를 찾을 수 없어요')
    const voter = headers['X-Voter-Token']
    if (!voter) return fail(400, 'VALIDATION_ERROR', '투표자 토큰이 없어요')
    if (refreshPoll(poll) || poll.status !== 'OPEN') {
      save(db)
      return fail(409, 'POLL_CLOSED', '투표가 마감됐어요')
    }
    const error = voteInputError(body, poll)
    if (error) return fail(400, 'VALIDATION_ERROR', error)
    // 같은 브라우저(토큰)는 1표. 다시 내면 이전 표가 바뀐다.
    poll.votes[voter] = { choice: body.choice, reasonCodes: body.reasonCodes ?? [], updatedAt: new Date().toISOString() }
    save(db)
    return ok(visitorPollView(poll, voter))
  }],

  // 한마디: 투표마다 3번까지, 소유자에게만 간다. 지워도 횟수는 돌아오지 않는다.
  ['POST', /^\/share\/([^/]+)\/polls\/([^/]+)\/notes$/, (db, body, [token, pollId], headers) => {
    const poll = pollOfShare(db, token)
    if (!poll || poll.pollId !== pollId) return fail(404, 'NOT_FOUND', '투표를 찾을 수 없어요')
    const voter = headers['X-Voter-Token']
    if (!voter || !poll.votes[voter]) return fail(403, 'VOTE_REQUIRED', '투표한 뒤에 한마디를 보낼 수 있어요')
    if (refreshPoll(poll) || poll.status !== 'OPEN') {
      save(db)
      return fail(409, 'POLL_CLOSED', '투표가 마감됐어요')
    }
    const text = String(body.text ?? '').trim()
    if (!text || text.length > NOTE_MAX) return fail(400, 'VALIDATION_ERROR', `한마디는 1~${NOTE_MAX}자로 써 주세요`)
    if ((poll.notesSent[voter] ?? 0) >= NOTES_PER_VOTER) return fail(409, 'NOTE_LIMIT', '한마디는 투표마다 3번까지 보낼 수 있어요')
    poll.notes.push({ noteId: 'n' + newToken().slice(0, 8), voter, text, createdAt: new Date().toISOString() })
    poll.notesSent[voter] = (poll.notesSent[voter] ?? 0) + 1
    save(db)
    return ok(visitorPollView(poll, voter), 201)
  }],

  ['DELETE', /^\/share\/([^/]+)\/polls\/([^/]+)\/notes\/([^/]+)$/, (db, _b, [token, pollId, noteId], headers) => {
    const poll = pollOfShare(db, token)
    const voter = headers['X-Voter-Token']
    const note = poll?.pollId === pollId && poll.notes.find((n) => n.noteId === noteId && n.voter === voter)
    if (!note) return fail(404, 'NOT_FOUND', '한마디를 찾을 수 없어요')
    if (refreshPoll(poll) || poll.status !== 'OPEN') {
      save(db)
      return fail(409, 'POLL_CLOSED', '마감된 투표의 한마디는 지울 수 없어요')
    }
    poll.notes = poll.notes.filter((n) => n !== note)
    save(db)
    return ok(visitorPollView(poll, voter))
  }],
]

function myGarment(db, id, source) {
  const g = db.garments.find((x) => x.garmentId === Number(id) && x.owner === db.sessionEmail)
  return g && (!source || g.source === source) ? g : null
}

const mySession = (db, id) => db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)
const pollOfSession = (db, sessionId) => Object.values(db.polls).find((p) => p.sessionId === sessionId) ?? null
const pollOfShare = (db, token) => (Object.hasOwn(db.shares, token) ? db.polls[db.shares[token]] ?? null : null)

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
