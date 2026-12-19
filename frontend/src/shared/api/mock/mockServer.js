// 백엔드가 준비되기 전까지 쓰는 브라우저 안의 가짜 API (VITE_API_MOCK=true).
// 로그인 방식은 D-06에서 아직 정하지 않았다. 아래 /auth 경로와 오류 코드는 시안 흐름을 따른 초안이다.
// 데이터는 localStorage에 두어, 메일 링크를 열거나 새로고침해도 이어진다.

import { clearMockImages, mockImagesReady, packImages, unpackImages } from './mockImages.js'
import { isAttrValue } from '../../model/garments.js'
import { ADMIN_PERIODS, adminSummary } from './mockAdmin.js'
import { applyTagEdit, garmentView, isCropImage, isMockColor, isMockType, newCandidate, newRegistered, recommendForSession, runMockTagging, seedGarments, validateRegistered } from './mockGarments.js'
import { NOTE_MAX, NOTES_PER_VOTER, outfitOfFit, ownerPollView, pollInputErrors, refreshPoll, seedPolls, visitorPollView, voteInputError } from './mockPolls.js'
import { seedDemoSessions } from './mockSessions.js'
import SAMPLE_MODEL from '../../../assets/avatar/sample-model.jpg'
import SAMPLE_MODEL_MALE from '../../../assets/avatar/sample-model-male.jpg'

const DB_KEY = 'fitme-mock-db'
// 운영자 시드 계정(관리자 A-1). README에 적어 둔다.
const ADMIN_EMAIL = 'admin@fitme.app'
const ADMIN_ACCOUNT = { userId: 2, password: 'fitme2026', nickname: '운영자', verified: true, hasAvatar: true, garmentCount: 0, role: 'ADMIN', photoConsent: false }
const nextUserId = (db) => Math.max(0, ...Object.values(db.accounts).map((a) => a.userId ?? 0)) + 1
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
      'minji@fitme.app': { userId: 1, password: 'fitme2026', nickname: '민지', verified: true, hasAvatar: true, garmentCount: 12 },
      // 운영자(PRD v5 F-14 · 11-5: app_user 역할 값으로 구분)
      [ADMIN_EMAIL]: { ...ADMIN_ACCOUNT },
    },
    sessionEmail: null,
    fails: {},
    locks: {},
    mails: [],
    verifyTokens: {},
    resetTokens: {},
    sessions: [],
    garments: seedGarments(['minji@fitme.app']),
    jobs: {},
    ...seedPolls(),
  }
  seedDemoSessions(db, 'minji@fitme.app')
  return db
}

function renameOldDenim(db) {
  const fix = (v) => {
    if (typeof v === 'string') return v.includes('청바지색') ? v.replaceAll('청바지색 청바지', '청바지').replaceAll('청바지색', '기본 청') : v
    if (Array.isArray(v)) return v.map(fix)
    if (v && typeof v === 'object') {
      for (const k of Object.keys(v)) if (k !== 'imageUrl') v[k] = fix(v[k])
    }
    return v
  }
  return fix(db)
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const db = unpackImages(raw)
      // 옷장이 생기기 전에 만든 가짜 DB면 옷장 12벌을 채운다
      if (!db.garments) Object.assign(db, { garments: seedGarments(Object.keys(db.accounts)), jobs: {} })
      // 사진도 '빠르게 넣기' 표시도 없던 예시 옷은 옷장에서 숨겨졌는데 추천에는 쓰였다 → 빠르게 넣은 옷으로 바꿔 옷장에 보이게 한다
      for (const g of db.garments) {
        if (g.source === 'OWNED' && g.tagStatus === 'DONE' && !g.imageUrl && !g.entry) g.entry = 'QUICK'
      }
      // 예전에 전신 사진 원본을 그대로 저장한 내 모델은 지운다(이제는 사진을 참고해 새로 만든다, #53)
      for (const [email, model] of Object.entries(db.fittingModels ?? {})) if (model.source === 'PHOTO') delete db.fittingModels[email]
      // 친구 투표 v6 이전의 공유 데이터면 예시 투표로 바꾼다
      if (!db.polls) Object.assign(db, seedPolls())
      // 최근 코디 목록(코디 탭)을 보여 줄 예시 세션이 없던 가짜 DB면 채운다
      if (!db.demoSessions) seedDemoSessions(db, 'minji@fitme.app')
      // 계정 번호를 고정한다(계정 삭제 뒤에도 이벤트의 user_id가 바뀌지 않게). 운영자 계정이 없던 가짜 DB면 넣는다.
      Object.keys(db.accounts).forEach((email, i) => {
        db.accounts[email].userId ??= i + 1
      })
      if (!db.accounts[ADMIN_EMAIL]) db.accounts[ADMIN_EMAIL] = { ...ADMIN_ACCOUNT, userId: nextUserId(db) }
      // 카카오 로그인은 MVP 밖(PRD v5 부록 B)
      delete db.accounts['minji@kakao.com']
      if (db.sessionEmail && !db.accounts[db.sessionEmail]) db.sessionEmail = null
      // 색 이름 '청바지색'을 '기본 청'으로 바꾸기 전에 만든 가짜 DB면 저장된 이름 · 문구도 바꾼다(청바지는 '청바지'로만 부른다)
      return renameOldDenim(db)
    }
  } catch {
    // 손상된 값이면 새로 만든다.
  }
  return seed()
}

function save(db) {
  localStorage.setItem(DB_KEY, packImages(db))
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
  const garmentCount = db.garments.filter((g) => g.owner === email && g.source === 'OWNED' && !g.deletedAt).length
  return { userId: acc.userId ?? Object.keys(db.accounts).indexOf(email) + 1, email, nickname: acc.nickname, role: acc.role ?? 'USER', hasAvatar: acc.hasAvatar, garmentCount, photoConsent: acc.photoConsent === true }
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
  // 이벤트 로그(F-13 · 11-2). 로그인 전에도 받는다. 최근 5000개만 둔다. 개인 정보는 받지 않는다(화면이 넣지 않음).
  ['POST', /^\/events$/, (db, body) => {
    if (typeof body?.name !== 'string' || !/^[a-z]+(_[a-z]+)+$/.test(body.name)) return fail(400, 'VALIDATION_ERROR', '이벤트 이름은 대상_동작 snake_case예요')
    // user_id는 화면이 보낸 값이 아니라 로그인한 계정으로 남긴다(백엔드 EventController와 같다)
    db.events = [...(db.events ?? []), { name: body.name, occurred_at: body.occurred_at, visit_key: body.visit_key, user_id: db.accounts[db.sessionEmail]?.userId ?? null, screen_id: body.screen_id ?? null, props: body.props ?? {} }].slice(-5000)
    save(db)
    return ok({ ok: true }, 201)
  }],
  ['GET', /^\/me$/, (db) => (db.sessionEmail ? ok(userOf(db, db.sessionEmail)) : fail(401, 'UNAUTHENTICATED', '로그인이 필요해요'))],

  // 사진 이용 동의(PRD v5 N-01: 계정당 한 번, 철회 가능). 동의 기록은 계정에 둔다. [초안] 경로는 설계 문서 4장에 아직 없다.
  ['PUT', /^\/me\/photo-consent$/, (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (typeof body.agreed !== 'boolean') return fail(400, 'VALIDATION_ERROR', '동의 여부를 보내 주세요')
    const acc = db.accounts[db.sessionEmail]
    acc.photoConsent = body.agreed
    acc.photoConsentAt = new Date().toISOString()
    save(db)
    return ok(userOf(db, db.sessionEmail))
  }],

  // 계정 삭제(PRD v5 F-12): 계정 · 아바타 · 옷장(잘라 낸 사진 포함) · 세션 · 투표 · 저장한 코디를 모두 지우고 로그아웃 상태로.
  // 이벤트 로그는 user_id 숫자만 남아 집계에 쓴다(개인 정보 없음).
  ['DELETE', /^\/me$/, (db) => {
    const email = db.sessionEmail
    if (!email) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const sessionIds = new Set(db.sessions.filter((s) => s.owner === email).map((s) => s.sessionId))
    db.sessions = db.sessions.filter((s) => s.owner !== email)
    db.garments = db.garments.filter((g) => g.owner !== email)
    for (const [id, job] of Object.entries(db.jobs ?? {})) if (job.owner === email) delete db.jobs[id]
    if (db.fittingModels) delete db.fittingModels[email]
    for (const [id, job] of Object.entries(db.fittingJobs ?? {})) if (job.owner === email) delete db.fittingJobs[id]
    for (const [id, poll] of Object.entries(db.polls ?? {})) {
      if (poll.owner !== email && !sessionIds.has(poll.sessionId)) continue
      delete db.shares[poll.shareToken]
      delete db.polls[id]
    }
    if (Array.isArray(db.savedOutfits)) db.savedOutfits = db.savedOutfits.filter((o) => o.owner !== email && !sessionIds.has(o.sessionId))
    else if (db.savedOutfits) for (const [id, o] of Object.entries(db.savedOutfits)) if (o.owner === email || sessionIds.has(o.sessionId)) delete db.savedOutfits[id]
    for (const t of [db.verifyTokens, db.resetTokens]) for (const [k, v] of Object.entries(t)) if (v.email === email) delete t[k]
    db.mails = db.mails.filter((m) => m.to !== email)
    delete db.fails[email]
    delete db.locks[email]
    // 이용 기록은 계정 번호만 지운다(백엔드 EventStore.forgetUser와 같다)
    const goneId = db.accounts[email].userId
    db.events = (db.events ?? []).map((e) => (e.user_id === goneId ? { ...e, user_id: null } : e))
    delete db.accounts[email]
    db.sessionEmail = null
    save(db)
    return ok({}, 200)
  }],

  // 관리자 A-1 집계(PRD v5 7-7 · F-14 · 11-5). 운영자만. [초안] 응답 모양은 구조 설계 문서 v5 갱신 때 확정한다.
  ['GET', /^\/admin\/summary(?:\?(.*))?$/, (db, _b, [query]) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (db.accounts[db.sessionEmail].role !== 'ADMIN') return fail(403, 'FORBIDDEN', '운영자만 볼 수 있어요')
    const period = new URLSearchParams(query ?? '').get('period') ?? 'today'
    if (!ADMIN_PERIODS.includes(period)) return fail(400, 'VALIDATION_ERROR', '기간은 today · 7d · 30d 중 하나예요')
    return ok(adminSummary(db, period))
  }],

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

  // 소셜 로그인은 Google만(카카오는 PRD v5 부록 B 구현 검토). 가짜 API는 테스트 계정으로 로그인한다.
  ['POST', /^\/auth\/oauth\/google$/, (db) => {
    db.sessionEmail = 'minji@fitme.app'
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
    db.accounts[email] = { userId: db.accounts[email]?.userId ?? nextUserId(db), password: body.password, nickname: String(body.nickname ?? '').trim(), verified: false, hasAvatar: false, garmentCount: 0, photoConsent: false }
    sendMail(db, 'verify', email)
    // 가입 신청: 가입을 시작한 브라우저와 계정을 잇는다(백엔드 EventStore.signupRequested와 같다)
    if (body.visitKey) db.events = [...(db.events ?? []), { name: 'signup_requested', occurred_at: new Date().toISOString(), visit_key: body.visitKey, user_id: db.accounts[email].userId, screen_id: 'signup', props: {} }]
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
    // 인증만 하고 로그인하지 않는다(백엔드와 같음, 2026-12-19). 가입 완료 이벤트는 서버가 남긴다
    const from = ['entry', 'example', 'vote'].includes(body.from) ? body.from : 'entry'
    if (body.visitKey) db.events = [...(db.events ?? []), { name: 'signup_completed', occurred_at: new Date().toISOString(), visit_key: body.visitKey, user_id: acc.userId, screen_id: 'verify', props: { from } }]
    save(db)
    return ok({ email: t.email, nickname: acc.nickname })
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
    // 성별만 필수다(avatar.md 1-8). 키는 받지 않는다
    if (!['FEMALE', 'MALE'].includes(body?.gender)) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors: { gender: '성별을 골라 주세요' } })
    const acc = db.accounts[db.sessionEmail]
    acc.hasAvatar = true
    acc.avatar = { ...body, status: 'READY', updatedAt: new Date().toISOString() }
    save(db)
    return ok(acc.avatar)
  }],

  // 실사 내 모델(PRD v5 5-1, 백엔드 fitting 모듈). 가짜 제공자: 크레딧 없이 3초 뒤에 결과를 돌려준다.
  ['GET', /^\/fitting\/status$/, async (db) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const personJob = await mockLatestPersonJob(db) // 끝났으면 내 모델까지 저장한다(서버가 화면과 상관없이 저장하는 것과 같다)
    save(db)
    return ok({ provider: 'fake', dailyLimit: MOCK_TRY_ON_LIMIT, usedToday: mockFittingUsedToday(db, 'TRY_ON'), modelDailyLimit: MOCK_MODEL_LIMIT, modelUsedToday: mockFittingUsedToday(db, 'PERSON_MODEL'), model: db.fittingModels?.[db.sessionEmail] ?? null, personJob })
  }],
  ['POST', /^\/fitting\/person-models$/, async (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (!db.accounts[db.sessionEmail].hasAvatar) return fail(409, 'AVATAR_REQUIRED', '먼저 아바타를 만들어 주세요')
    if ((await mockLatestPersonJob(db))?.status === 'RUNNING') return fail(409, 'MODEL_IN_PROGRESS', '아바타를 이미 만들고 있어요. 끝나면 다시 만들 수 있어요')
    if (mockFittingUsedToday(db, 'PERSON_MODEL') >= MOCK_MODEL_LIMIT) return fail(429, 'DAILY_LIMIT', '오늘 아바타를 만들 수 있는 횟수를 다 썼어요. 내일 다시 만들 수 있어요', { dailyLimit: MOCK_MODEL_LIMIT, kind: 'PERSON_MODEL' })
    if (body.faceReference != null && !/^data:image\/(jpeg|png|webp);base64,/.test(body.faceReference)) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors: { faceReference: 'IMAGE_FORMAT' } })
    if (body.imageReference != null && !/^data:image\/(jpeg|png|webp);base64,/.test(body.imageReference)) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors: { imageReference: 'IMAGE_FORMAT' } })
    // 보낸 사진마다 동의 표시가 있어야 한다(백엔드와 같음, 이슈 #56 A3)
    const consent = body.photoConsent ?? {}
    const agreed = Array.isArray(consent.photos) && consent.version ? consent.photos : []
    const fieldErrors = {}
    if (body.faceReference && !agreed.includes('FACE')) fieldErrors.faceReference = 'CONSENT_REQUIRED'
    if (body.imageReference && !agreed.includes('BODY')) fieldErrors.imageReference = 'CONSENT_REQUIRED'
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    const sentPhotos = [body.faceReference && 'FACE', body.imageReference && 'BODY'].filter(Boolean)
    const jobId = `fit-${newToken()}`
    db.fittingJobs = { ...(db.fittingJobs ?? {}), [jobId]: { owner: db.sessionEmail, kind: 'PERSON_MODEL', face: Boolean(body.faceReference), body: Boolean(body.imageReference), sentPhotos: sentPhotos.length ? sentPhotos : null, consentVersion: sentPhotos.length ? consent.version : null, createdAt: Date.now() } }
    save(db)
    return ok(mockFittingJobView(db, jobId), 202)
  }],
  ['DELETE', /^\/fitting\/model$/, (db) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (db.fittingModels) delete db.fittingModels[db.sessionEmail]
    save(db)
    return ok(null, 204)
  }],
  // 코디 한 벌을 한 번에(가짜): 내 모델(없으면 예시 모델) 위에 사진 있는 옷들을 자리에 맞춰 겹친 그림(실제로 입힌 결과가 아니다). 하루 횟수는 1회
  ['POST', /^\/fitting\/outfit-try-ons$/, async (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const email = db.sessionEmail
    const base = mockTryOnBase(db, email, body.sampleModel)
    const picked = mockOutfitLayers(db, email, body.garmentIds)
    if (picked.error) return picked.error
    const samples = body.sampleImages && typeof body.sampleImages === 'object' ? body.sampleImages : {}
    const layers = []
    for (const l of picked.layers) {
      // 사진 없는 옷은 화면이 보낸 견본 옷 사진으로 입힌다(백엔드와 같음)
      if (l.sample) {
        const src = samples[String(l.garmentId)]
        if (typeof src !== 'string' || !src.startsWith('data:image/')) return fail(409, 'GARMENT_PHOTO_REQUIRED', '사진을 붙이면 입혀 볼 수 있어요')
        layers.push({ ...l, src })
      } else layers.push(l)
    }
    const outfitKey = mockOutfitKey(picked.layers)
    const modelKey = mockModelKey(base)
    if (!body.precise) {
      const reused = mockReusableOutfitJob(db, email, outfitKey, modelKey)
      if (reused) return ok(mockFittingJobView(db, reused), 202)
    }
    if (mockFittingUsedToday(db, 'TRY_ON') >= MOCK_TRY_ON_LIMIT) return fail(429, 'DAILY_LIMIT', '오늘 입혀 보기를 모두 썼어요. 내일 다시 할 수 있어요', { dailyLimit: MOCK_TRY_ON_LIMIT, kind: 'TRY_ON' })
    const order = ['BOTTOM', 'TOP', 'ONEPIECE', 'SHOES', 'OUTER']
    layers.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))
    const jobId = `fit-${newToken()}`
    const image = base === SAMPLE_MODEL || base === SAMPLE_MODEL_MALE ? await mockImageData(base) : base
    db.fittingJobs = { ...(db.fittingJobs ?? {}), [jobId]: { owner: email, kind: 'TRY_ON', createdAt: Date.now(), base: image, layers, precise: Boolean(body.precise), outfitKey, modelKey } }
    save(db)
    return ok(mockFittingJobView(db, jobId), 202)
  }],
  // 이 코디를 지금 내 모델에 입힌 결과(크레딧을 쓰지 않음). 없으면 job null
  ['GET', /^\/fitting\/outfit-try-ons\?(.*)$/, (db, _b, [query]) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const email = db.sessionEmail
    const ids = (new URLSearchParams(query).get('garmentIds') ?? '').split(',').filter(Boolean)
    const picked = mockOutfitLayers(db, email, ids)
    if (picked.error) return picked.error
    const base = mockTryOnBase(db, email, new URLSearchParams(query).get('sampleModel'))
    const jobId = mockReusableOutfitJob(db, email, mockOutfitKey(picked.layers), mockModelKey(base))
    return ok({ job: jobId ? mockFittingJobView(db, jobId) : null })
  }],
  ['GET', /^\/fitting\/jobs\/([^/]+)$/, async (db, _b, [jobId]) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const job = db.fittingJobs?.[jobId]
    if (!job || job.owner !== db.sessionEmail) return fail(404, 'NOT_FOUND', '작업을 찾을 수 없어요')
    const view = mockFittingJobView(db, jobId, await mockModelImage())
    save(db)
    return ok(view)
  }],

  ['POST', /^\/sessions$/, (db, body) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    if (body.purpose !== 'RECOMMEND') return fail(400, 'VALIDATION_ERROR', '세션 목적을 골라 주세요')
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

  // 코디 추천(가짜 엔진, recommendation.md). body.excludedIds = 이번엔 뺀 옷(F-09, 최대 2벌).
  // excludedIds를 보내면 그 조건으로 다시 고르고, 안 보내면 저장된 결과를 준다. 결과 화면은 처음 열 때 []를 보내 원래대로 돌린다("이번 추천에만").
  ['POST', /^\/sessions\/([^/?]+)\/recommendations$/, (db, body, [id]) => {
    const s = db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)
    if (!s) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없어요')
    if (s.purpose === 'RECOMMEND') {
      const asked = Array.isArray(body.excludedIds) ? [...new Set(body.excludedIds.map(Number).filter(Number.isFinite))] : null
      if (asked && asked.length > 2) return fail(400, 'VALIDATION_ERROR', '이번 추천에선 2벌까지 뺄 수 있어요')
      const want = asked ?? s.excludedIds ?? []
      if (!s.fits || !s.reco || JSON.stringify(want) !== JSON.stringify(s.excludedIds ?? [])) {
        const owned = db.garments.filter((g) => g.owner === db.sessionEmail && g.source === 'OWNED' && g.tagStatus === 'DONE' && !g.deleted && !g.deletedAt)
        const { fits, ...reco } = recommendForSession(s, owned, { weather: sessionWeather(s), excludedIds: want, avatar: db.accounts[db.sessionEmail]?.avatar })
        // 빼고 나서 3개가 안 되면 빼지 않는다(2-2). 화면은 dropOk로 미리 막는다.
        if (asked?.length && asked.length > (s.excludedIds ?? []).length && fits.length < 3) return fail(409, 'DROP_TOO_FEW', '이 옷을 빼면 코디를 3개 만들 수 없어요')
        Object.assign(s, { fits, reco, excludedIds: want })
        s.recommendedAt ??= new Date().toISOString()
        save(db)
      }
      return ok({ fits: s.fits, ...s.reco, excludedIds: s.excludedIds })
    }
    // 예전 구매 고민 세션(구매 고민은 2026-12-19에 없앴다)
    return fail(409, 'PURCHASE_REMOVED', '구매 고민은 더 이상 쓰지 않아요')
  }],

  // 옷 등록(설계 문서 4.2). 실제 API는 multipart 사진이고, 가짜 API는 줄인 사진(data URL)을 받는다.
  // kind=REGISTER: 옷장 등록. 사진 분석은 브라우저 안에서 끝났으므로 잘라 낸 사진 + 속성을 받아 바로 저장한다(작업 없음).
  // kind=CANDIDATE: 갖고 싶은 옷 후보(예전 구매 고민 화면이 쓰던 등록). 태깅 작업을 만든다.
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
    const items = db.garments.filter((g) => g.owner === db.sessionEmail && (!kind || g.source === kind) && g.tagStatus === 'DONE' && !g.deletedAt)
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
    if (body.image != null && !isCropImage(body.image)) fieldErrors.image = '옷 사진을 확인해 주세요' // 잘라 낸 PNG만(N-07)
    if (Object.keys(fieldErrors).length) return fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors })
    applyTagEdit(g, body)
    save(db)
    return ok(garmentView(g))
  }],

  // 옷 지우기: 지운 표시만(저장한 코디에는 "지운 옷"으로 남는다)
  ['DELETE', /^\/me\/garments\/(\d+)$/, (db, _b, [id]) => {
    const g = myGarment(db, id)
    if (!g) return fail(404, 'NOT_FOUND', '옷을 찾을 수 없어요')
    g.deletedAt = new Date().toISOString()
    save(db)
    return ok(null, 204)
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
    const w = mockWeather(q.get('date'), q.get('region'))
    return w ? ok(w) : fail(400, 'VALIDATION_ERROR', '날짜를 확인해 주세요')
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
        return { letter: 'ABC'[i], fitId, best: fit.rank === 1, outfit: outfitOfFit(fit), garments: fit.items }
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

  // ── 저장한 코디(F-15). 계약은 shared/api/useSavedOutfits.js 머리 주석 ──
  ['GET', /^\/me\/saved-outfits$/, (db) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    const alive = new Set(db.garments.filter((g) => g.owner === db.sessionEmail && !g.deleted && !g.deletedAt).map((g) => g.garmentId))
    const items = (db.savedOutfits ?? [])
      .filter((o) => o.owner === db.sessionEmail)
      .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
      .map(({ owner: _owner, ...o }) => ({ ...o, garments: o.garments.map((g) => ({ ...g, deleted: !alive.has(g.garmentId) })) }))
    return ok({ items })
  }],

  ['PUT', /^\/sessions\/([^/?]+)\/fits\/(\d)\/save$/, (db, _b, [id, rank]) => {
    const s = mySession(db, id)
    const fit = s?.fits?.find((f) => f.rank === Number(rank))
    if (!fit) return fail(404, 'NOT_FOUND', '코디를 찾을 수 없어요')
    const acc = db.accounts[db.sessionEmail]
    const firstSave = !acc.savedOutfitOnce
    acc.savedOutfitOnce = true
    const now = new Date().toISOString()
    // 같은 코디(세션 · 순위)를 다시 저장하면 지금 보이는 코디로 바꾼다
    db.savedOutfits = [...(db.savedOutfits ?? []).filter((o) => !(o.owner === db.sessionEmail && o.sessionId === id && o.rank === fit.rank)), { ...savedOutfitCopy(s, fit, now), owner: db.sessionEmail }]
    save(db)
    return ok({ saved: true, savedAt: now, firstSave })
  }],

  ['DELETE', /^\/sessions\/([^/?]+)\/fits\/(\d)\/save$/, (db, _b, [id, rank]) => {
    if (!db.sessionEmail) return fail(401, 'UNAUTHENTICATED', '로그인이 필요해요')
    db.savedOutfits = (db.savedOutfits ?? []).filter((o) => !(o.owner === db.sessionEmail && o.sessionId === id && o.rank === Number(rank)))
    save(db)
    return ok({ saved: false })
  }],

  // ── 친구 투표 · 방문자 (로그인 없음, X-Voter-Token) ──
  ['GET', /^\/share\/([^/]+)$/, (db, _b, [token], headers) => {
    const poll = pollOfShare(db, token)
    if (!poll) return fail(404, 'NOT_FOUND', '공유가 끝났거나 없는 링크예요')
    if (refreshPoll(poll)) save(db)
    // 주인이 자기 링크를 열면 투표 대신 내 투표 화면으로 안내한다(로그아웃한 채 열면 알 수 없어 방문자로 본다)
    const mine = db.sessionEmail != null && poll.owner === db.sessionEmail
    return ok({ ...visitorPollView(poll, headers['X-Voter-Token']), ...(mine && { mine: true, sessionId: poll.sessionId }) })
  }],

  ['PUT', /^\/share\/([^/]+)\/polls\/([^/]+)\/vote$/, (db, body, [token, pollId], headers) => {
    const poll = pollOfShare(db, token)
    if (!poll || poll.pollId !== pollId) return fail(404, 'NOT_FOUND', '투표를 찾을 수 없어요')
    // 주인의 표는 방문자 의견이 아니라 공유 참여율(관리자 KPI)도 부풀린다
    if (db.sessionEmail != null && poll.owner === db.sessionEmail) return fail(403, 'OWN_POLL', '내가 연 투표에는 표를 낼 수 없어요')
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
  const g = db.garments.find((x) => x.garmentId === Number(id) && x.owner === db.sessionEmail && !x.deletedAt)
  return g && (!source || g.source === source) ? g : null
}

const mySession = (db, id) => db.sessions.find((x) => x.sessionId === id && x.owner === db.sessionEmail)

// 날씨(weather.md 1장 · ADR-001): D+0~14 예보(강수 확률 · 강수량 · 적설), D+15~ 또는 예보 장애면 평년(최저 · 최고만),
// 지역이 없으면 날짜의 월로 계절 레이어링만. 예보는 FIXTURE처럼 날짜마다 정해 둔 값이고, 경계값 날짜를 넣었다(PRD v5 F-08).
const NORM = [-2, 0, 6, 13, 18, 22, 25, 26, 21, 14, 7, 0]
const RAIN_FIXTURE = [
  [10, 0], // D+0 맑음
  [60, 1], // D+1 경계: 비·눈 날(60% · 1mm) → 흰 신발 빼기 + 우산
  [60, 0.5], // D+2 경계: 우산만(60% · 0.5mm), 옷은 그대로
  [30, 0],
  [70, 3], // D+4 비 70% · 3mm
  [80, 8], // D+5 큰비(5mm 이상) → 레인부츠 · 장화 카드. 겨울이면 눈
  [40, 0.2],
]
function mockWeather(date, region) {
  const off = mockDayOffset(date)
  if (off == null || off < 0 || off > 365) return null
  const month = Number(date.slice(5, 7)) - 1
  if (!region) {
    const m = month + 1
    const [season, layers] = m >= 3 && m <= 5 ? ['봄', 2] : m >= 6 && m <= 8 ? ['여름', 1] : m >= 9 && m <= 11 ? ['가을', 2] : ['겨울', 3]
    return { source: 'SEASON', season, layers }
  }
  const failForecast = localStorage.getItem('fitme-mock-weather-fail') === '1'
  if (off >= 15 || failForecast) {
    return { source: 'NORMAL', region, minC: NORM[month] - 4, maxC: NORM[month] + 5, reason: off >= 15 ? 'BEYOND_FORECAST' : 'FORECAST_UNAVAILABLE' }
  }
  const [prob, mm] = RAIN_FIXTURE[off % 7]
  const winter = month <= 1 || month === 11
  return {
    source: 'FORECAST', region,
    minC: NORM[month] - 4 - ((off * 5) % 3), maxC: NORM[month] + 5 + ((off * 7) % 3),
    precipitationProbability: prob, precipitationMm: mm, snowfallCm: winter && off % 7 === 5 ? 3 : 0,
    attribution: 'Weather data by Open-Meteo.com',
  }
}
const kstToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
// 세션의 날씨: 날짜가 없으면 오늘. 지난 날짜(예시 세션)는 계절 기준으로
const sessionWeather = (s) => mockWeather(s.targetDate ?? kstToday(), s.regionCode) ?? mockWeather(kstToday(), null)

// 저장한 코디(F-15): 저장할 때의 옷 · 날씨 · 상황 · 날짜를 그대로 복사해 둔다. 지운 옷은 deleted로 보인다.
function savedOutfitCopy(s, fit, now) {
  const w = s.reco?.weather ?? sessionWeather(s)
  return {
    savedOutfitId: `so-${s.sessionId}-${fit.rank}`,
    sessionId: s.sessionId,
    rank: fit.rank,
    savedAt: now,
    situationCode: s.situationCode ?? 'DAILY',
    targetDate: s.targetDate ?? kstToday(),
    weather: w && w.source !== 'SEASON' ? { tempMin: w.minC, tempMax: w.maxC, source: w.source } : { tempMin: null, tempMax: null, source: 'NONE' },
    garments: fit.items.map((g) => ({ garmentId: g.garmentId, name: g.name, slot: g.slot, type: g.type, colorName: g.colorName, colorHex: g.colorHex, color2: g.color2 ?? null, attrs: g.attrs ?? {}, imageUrl: g.imageUrl ?? null, template: g.template })),
  }
}
// ── 실사 내 모델(가짜 제공자)
// 하루 횟수는 입혀 보기 20 · 아바타 만들기 3을 따로 센다(백엔드와 같음, 이슈 #56 A5). 가짜 작업은 실패하지 않는다
const MOCK_TRY_ON_LIMIT = 20
const MOCK_MODEL_LIMIT = 3
const MOCK_FITTING_MS = 3000
const mockFittingUsedToday = (db, kind) => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return Object.values(db.fittingJobs ?? {}).filter((j) => j.owner === db.sessionEmail && j.kind === kind && j.createdAt >= start.getTime()).length
}
// 가짜 내 모델: 예시 모델 사진(팀이 FASHN으로 만든 가상 인물)을 가짜 DB(localStorage)에 넣을 수 있게 작게 줄여 쓴다(크레딧 없음).
// 2D 그림은 쓰지 않는다(2026-12-16). 그림을 못 만들면(테스트 환경 등) 사진 주소를 그대로 쓴다.
const mockImageJobs = new Map()
const mockModelImage = () => mockImageData(SAMPLE_MODEL)
// 사진 주소 → 작게 줄인 data URL(가짜 입혀 보기 SVG 안에서도 보이게). 주소마다 한 번만 만든다
function mockImageData(src) {
  if (typeof document === 'undefined') return Promise.resolve(src)
  if (!mockImageJobs.has(src)) mockImageJobs.set(src, new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 720 / image.naturalHeight)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.naturalWidth * scale)
      canvas.height = Math.round(image.naturalHeight * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.onerror = () => resolve(src)
    image.src = src
  }))
  return mockImageJobs.get(src)
}
// 가짜 입혀 보기 그림: 내 모델 위에 옷 사진을 자리에 맞춰 겹친다
const TRY_ON_BOX = { TOP: [62, 92, 76, 80], ONEPIECE: [60, 92, 80, 130], BOTTOM: [66, 170, 68, 90], SHOES: [70, 262, 60, 30], OUTER: [52, 88, 96, 96] }
// 코디 옷 확인(내 옷 · 슬롯마다 한 벌). sample: 사진이 없어 견본 옷 사진으로 입힐 옷
function mockOutfitLayers(db, email, garmentIds) {
  const ids = Array.isArray(garmentIds) ? garmentIds : []
  if (ids.length === 0 || ids.length > 5) return { error: fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors: { garmentIds: 'REQUIRED' } }) }
  const layers = []
  for (const id of ids) {
    const g = db.garments.find((x) => String(x.garmentId) === String(id) && x.owner === email)
    if (!g) return { error: fail(404, 'NOT_FOUND', '옷을 찾을 수 없어요') }
    if (layers.some((l) => l.slot === g.slot)) return { error: fail(400, 'VALIDATION_ERROR', '입력값을 확인해 주세요', { fieldErrors: { garmentIds: 'SAME_SLOT' } }) }
    layers.push({ slot: g.slot, garmentId: g.garmentId, sample: !g.imageUrl })
  }
  return { layers }
}
const mockOutfitKey = (layers) => [...layers].sort((a, b) => Number(a.garmentId) - Number(b.garmentId)).map((l) => `${l.garmentId}${l.sample ? 's' : 'p'}`).join('-')
// 입힐 사람(백엔드와 같음): 내 모델, 없으면 고른 예시 모델(FEMALE · MALE, 기본 FEMALE)
const mockTryOnBase = (db, email, sampleModel) => db.fittingModels?.[email]?.imageUrl ?? (sampleModel === 'MALE' ? SAMPLE_MODEL_MALE : SAMPLE_MODEL)
const mockModelKey = (imageUrl) => `${imageUrl.length}:${imageUrl.slice(-40)}`
function mockReusableOutfitJob(db, email, outfitKey, modelKey) {
  const mine = Object.entries(db.fittingJobs ?? {}).filter(([, j]) => j.owner === email && j.kind === 'TRY_ON' && j.outfitKey === outfitKey && j.modelKey === modelKey)
  if (!mine.length) return null
  return mine.reduce((a, b) => (b[1].createdAt > a[1].createdAt ? b : a))[0]
}
function mockTryOnSvg(db, job) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  const parts = job.layers.map((l) => {
    const g = db.garments.find((x) => String(x.garmentId) === String(l.garmentId))
    const [x, y, w, h] = TRY_ON_BOX[l.slot] ?? TRY_ON_BOX.TOP
    const src = l.src ?? g?.imageUrl
    return src ? `<image href="${esc(src)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" opacity="0.92"/>` : ''
  })
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><image href="${esc(job.base)}" width="200" height="300" preserveAspectRatio="xMidYMid slice"/>${parts.join('')}<text x="100" y="14" font-size="10" text-anchor="middle" fill="#555">가짜 입혀 보기 · ${job.layers.length}벌 한 번에${job.precise ? ' · 고화질' : ''}</text></svg>`,
    )
  )
}
function mockFittingJobView(db, jobId, modelImage = null) {
  const job = db.fittingJobs[jobId]
  const elapsedMs = Date.now() - job.createdAt
  const done = elapsedMs >= MOCK_FITTING_MS
  if (job.kind === 'TRY_ON') {
    return { jobId, kind: job.kind, status: done ? 'SUCCEEDED' : 'RUNNING', provider: 'fake', imageUrl: done ? mockTryOnSvg(db, job) : null, elapsedMs, credits: 0, error: null }
  }
  if (done && !job.imageUrl) {
    job.imageUrl = modelImage ?? SAMPLE_MODEL
    db.fittingModels = { ...(db.fittingModels ?? {}), [job.owner]: { imageUrl: job.imageUrl, source: 'GENERATED' } }
  }
  return { jobId, kind: job.kind, status: done ? 'SUCCEEDED' : 'RUNNING', provider: 'fake', imageUrl: done ? job.imageUrl : null, elapsedMs, credits: 0, error: null }
}
async function mockLatestPersonJob(db) {
  const mine = Object.entries(db.fittingJobs ?? {}).filter(([, j]) => j.owner === db.sessionEmail && j.kind === 'PERSON_MODEL')
  if (!mine.length) return null
  const [jobId] = mine.reduce((a, b) => (b[1].createdAt > a[1].createdAt ? b : a))
  return mockFittingJobView(db, jobId, await mockModelImage())
}
const pollOfSession = (db, sessionId) => Object.values(db.polls).find((p) => p.sessionId === sessionId) ?? null
const pollOfShare = (db, token) => (Object.hasOwn(db.shares, token) ? db.polls[db.shares[token]] ?? null : null)

export async function handleMockRequest(method, path, body = {}, headers = {}) {
  await new Promise((r) => setTimeout(r, LATENCY_MS))
  await mockImagesReady(localStorage.getItem(DB_KEY))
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
    clearMockImages()
    window.dispatchEvent(new Event('fitme-mock-db'))
  },
}
