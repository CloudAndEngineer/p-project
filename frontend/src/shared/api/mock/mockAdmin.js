// 관리자 A-1 집계(PRD v5 7-7 · F-14 · 11-3 퍼널 · 11-4 제품 KPI · 11-5). 가짜 API의 GET /admin/summary가 쓴다.
// 실제 서버는 event_log를 SQL로 읽고 Java에서 센다. 여기서는 가짜 DB의 events(POST /events로 쌓인 것)를 브라우저에서 센다.
// 사람 단위는 계정(로그인 전은 visit_key, peopleOf)으로 센다. 방문 = 같은 visit_key에서 30분 넘게 이벤트가 없으면 끝(11-2).
// 운영자 계정은 숫자에서 뺀다(11-4 · docs/design/kpi-benchmark 2-1): 운영자 user_id가 찍힌 visit_key의 이벤트(로그인 전 포함) · 운영자의 옷장 · 투표.
// KPI는 12개를 모두 세고 stage(mvp 5개 · next 7개)로 나눈다. 화면은 next를 접어 둔다. 백엔드 AdminController와 같은 규칙.
import { isClosetReady } from '../../model/closet.js'

const MIN = 60_000
const DAY = 24 * 60 * MIN
const VISIT_GAP_MS = 30 * MIN

export const ADMIN_PERIODS = ['today', '7d', '30d']

// 관리자 화면에 숫자 카드로 펼치는 MVP KPI 5개(PRD 11-4)
export const MVP_KPIS = ['entry_bounce', 'avatar_done', 'closet_ready', 'first_coordi', 'reuse_7d']
// [제안] 접어 둔 지표를 카드로 올리는 기준(PRD 11-4). candidate 올릴 후보 · quality 기능 품질이라 올리지 않음 · 나머지는 watch 지켜보는 지표
const NEXT_GROUPS = { poll_joined: 'candidate', color_yes: 'quality', three_results: 'quality' }

const adminEmails = (db) => new Set(Object.entries(db.accounts ?? {}).filter(([, a]) => a.role === 'ADMIN').map(([email]) => email))
const adminUserIds = (db) => new Set(Object.values(db.accounts ?? {}).filter((a) => a.role === 'ADMIN').map((a) => a.userId))

function periodStart(period, now) {
  if (period === '7d') return now - 7 * DAY
  if (period === '30d') return now - 30 * DAY
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const timeOf = (e) => Date.parse(e.occurred_at) || 0
const ratio = (num, den) => (den > 0 ? num / den : null)
const lower = (v) => String(v ?? '').toLowerCase()
const isScreen = (e, id) => e.name === 'screen_viewed' && e.screen_id === id

// 같은 visit_key의 이벤트를 시간순으로 모아 30분 공백마다 방문을 나눈다
function visitsOf(events) {
  const visits = []
  for (const [key, list] of groupBy(events, (e) => e.visit_key)) {
    let cur = null
    for (const e of list) {
      if (!cur || timeOf(e) - cur.end > VISIT_GAP_MS) {
        cur = { key, events: [], end: timeOf(e) }
        visits.push(cur)
      }
      cur.events.push(e)
      cur.end = timeOf(e)
    }
  }
  return visits
}

const byTime = (a, b) => timeOf(a) - timeOf(b)
function groupBy(events, keyOf) {
  const map = new Map()
  for (const e of [...events].sort(byTime)) {
    const key = keyOf(e)
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(e)
  }
  return map
}

// 사람별 이벤트 목록, 시간순. 로그인한 이벤트는 계정으로 묶는다(기기가 달라도 한 사람).
// 로그인 전 이벤트는 그 브라우저에서 다음에 로그인한(또는 가입을 신청한) 계정, 뒤에 없으면 바로 앞 계정의 것으로 본다.
// 계정이 한 번도 없던 브라우저는 visit_key 하나가 한 사람이다. 백엔드 AdminController.peopleOf와 같다
export function peopleOf(events) {
  const owner = new Map()
  for (const list of groupBy(events, (e) => e.visit_key).values()) {
    let account = null
    for (const e of [...list].reverse()) {
      account = e.user_id ?? account
      if (account != null) owner.set(e, `user:${account}`)
    }
    let last = null
    for (const e of list) {
      last = e.user_id ?? last
      if (!owner.has(e)) owner.set(e, last != null ? `user:${last}` : `visit:${e.visit_key}`)
    }
  }
  return groupBy(events, (e) => owner.get(e))
}

// 옷장 최소 조건: garment_saved를 남긴 사용자의 지금 옷장이 조건을 채웠는지(가짜 API 판정, SHELL 브리프 13).
// 기간 안 이벤트가 아니라 지금 옷장 상태로 본다(옷을 지우면 지난 기간 숫자도 바뀜, MVP에서 받아들임)
function closetReadyOf(db) {
  const readyIds = new Set()
  for (const [email, acc] of Object.entries(db.accounts)) {
    if (acc.role === 'ADMIN') continue
    const slots = db.garments.filter((g) => g.owner === email && g.source === 'OWNED' && !g.deletedAt).map((g) => g.slot)
    if (isClosetReady(slots)) readyIds.add(acc.userId)
  }
  return (e) => e.name === 'garment_saved' && e.user_id != null && readyIds.has(e.user_id)
}

// 집계에 쓰는 이벤트 조건. 백엔드 AdminController와 같다
// 로그인하지 않고 첫 화면을 봄: 로그인한 사람이 주소를 열면 바로 홈으로 가므로 세지 않는다
const entrySeen = (e) => isScreen(e, 'entry') && e.user_id == null
// 아바타 처음 만들기 시작: 다시 만들기(mode = edit)는 완성 이벤트를 남기지 않아 뺀다
const avatarStarted = (e) => isScreen(e, '1-1') && e.props?.mode !== 'edit'
// 코디를 1개 이상 봄: 옷이 모자라 0개가 나온 화면은 코디 결과로 세지 않는다
const coordiShown = (e) => e.name === 'recommendation_viewed' && e.props?.count !== 0
// 코디 결과 기록을 세션마다 처음 한 번만 남긴다. 화면은 입어 보기에서 돌아오거나 예전 결과를 다시 열 때도 남긴다.
// session_id가 없는 예전 기록은 기록 하나를 세션 하나로 본다
function firstViewPerSession(list) {
  const seen = new Set()
  return list.filter((e) => {
    if (e.name !== 'recommendation_viewed') return false
    const id = e.props?.session_id
    if (id == null) return true
    if (seen.has(String(id))) return false
    seen.add(String(id))
    return true
  })
}
// 이어 하기 시트에 답함: 만드는 중의 [저장 없이 나가기](by = quit)와 다시 만들기는 뺀다
const avatarResumeAnswered = (e) => (e.name === 'avatar_draft_resumed' || (e.name === 'avatar_draft_discarded' && e.props?.by !== 'quit')) && e.props?.mode !== 'edit'

// 퍼널 단계(11-3)
function funnelSteps(db) {
  const closetReady = closetReadyOf(db)
  return [
    { key: 'entry', label: '첫 화면', test: entrySeen },
    { key: 'signup', label: '가입 완료', test: (e) => e.name === 'signup_completed' },
    { key: '1-1', label: '아바타 만들기 시작', test: avatarStarted },
    { key: '1-10', label: '아바타 입력 완료', test: (e) => e.name === 'avatar_completed' },
    { key: 'closet', label: '상의 · 하의 · 신발 등록', test: closetReady },
    { key: '2-1', label: '코디 추천 시작', test: (e) => isScreen(e, '2-1') },
    { key: 'C3', label: '코디 결과 보기', test: coordiShown },
    { key: 'done', label: '코디 저장 · 투표 열기', test: (e) => e.name === 'outfit_saved' || e.name === 'poll_opened' },
  ]
}

const median = (nums) => {
  if (!nums.length) return null
  const s = [...nums].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// 사람 중 조건 A를 만족한 사람 → 그중 B를 만족한 비율
function personRatio(people, hasA, hasB) {
  let den = 0
  let num = 0
  for (const list of people.values()) {
    if (!hasA(list)) continue
    den += 1
    if (hasB(list)) num += 1
  }
  return { value: ratio(num, den), num, den }
}

const firstTime = (list, test) => {
  const e = list.find(test)
  return e ? timeOf(e) : null
}

function productKpis(db, events, visits, start, now) {
  const people = peopleOf(events)
  const has = (test) => (list) => list.some(test)
  const closetReady = closetReadyOf(db)
  const views = (id) => (e) => isScreen(e, id)

  // 첫 화면 이탈률: entry를 본 방문 중 entry만 보고 끝난 방문
  const entryVisits = visits.filter((v) => v.events.some(entrySeen))
  const bounced = entryVisits.filter((v) => v.events.filter((e) => e.name === 'screen_viewed').every((e) => e.screen_id === 'entry'))

  // 첫 주 옷장 수: 가입한 사람이 가입 7일 안에 넣은 내 옷 수의 중앙값
  const firstWeek = []
  for (const list of people.values()) {
    const t = firstTime(list, (e) => e.name === 'signup_completed')
    if (t == null) continue
    const n = list
      .filter((e) => e.name === 'garment_saved' && lower(e.props?.to || 'mine') === 'mine' && timeOf(e) >= t && timeOf(e) <= t + 7 * DAY)
      .reduce((sum, e) => sum + (Number(e.props?.count) || 1), 0)
    firstWeek.push(n)
  }

  // 색 확인 [맞아요]: R3 ① 응답 중 맞아요(나머지도 모두 맞아요 포함)
  const answers = events.filter((e) => e.name === 'color_check_answered')
  const yes = answers.filter((e) => ['ok', 'all_same'].includes(e.props?.answer))

  // 추천 3개 충족률
  const recos = firstViewPerSession(events)
  const resultCount = (e) => Number(e.props?.count ?? e.props?.result_count ?? e.props?.results)
  const three = recos.filter((e) => resultCount(e) === 3)

  // 공유 참여율: 이 기간에 마감된 투표 중 방문자 투표가 1건 이상(운영자가 연 투표는 뺀다, docs/design/kpi-benchmark 3장).
  // 아직 열려 있는 투표는 세지 않는다. 마감 시각이 지났는데 아직 OPEN인 투표는 closesAt으로 본다
  const admins = adminEmails(db)
  const ownerOf = (p) => p.owner ?? (db.sessions ?? []).find((s) => s.sessionId === p.sessionId)?.owner
  const polls = Object.values(db.polls ?? {}).filter((p) => {
    const t = Date.parse((p.status === 'CLOSED' && p.closedAt) || p.closesAt)
    return t >= start && t <= now && !admins.has(ownerOf(p))
  })
  const votedPolls = polls.filter((p) => Object.keys(p.votes ?? {}).length > 0)

  // 7일 안에 B가 A 뒤에 있는지
  const within7 = (testA, testB) => (list) => {
    const a = list.filter(testA)
    return a.some((ea) => list.some((eb) => eb !== ea && testB(eb) && timeOf(eb) > timeOf(ea) && timeOf(eb) <= timeOf(ea) + 7 * DAY))
  }
  // 7일 재사용률: 첫 C3 뒤 24시간 ~ 7일 사이에 다른 코디 세션의 결과를 처음 본 사람(docs/design/kpi-benchmark 3장).
  // 같은 날 다시 보기와 예전 결과를 다시 연 것은 세지 않는다
  const reused = (list) => {
    const shown = firstViewPerSession(list).filter(coordiShown)
    if (!shown.length) return false
    const first = timeOf(shown[0])
    return shown.some((e) => timeOf(e) >= first + DAY && timeOf(e) <= first + 7 * DAY)
  }
  // 아바타 이어 하기: 이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 1-10까지 간 사람
  const resumedThenDone = (list) => {
    const t = firstTime(list, (e) => e.name === 'avatar_draft_resumed' && avatarResumeAnswered(e))
    return t != null && list.some((e) => e.name === 'avatar_completed' && timeOf(e) > t)
  }

  const rows = [
    { key: 'entry_bounce', label: '첫 화면 이탈률', define: '첫 화면만 보고 나간 방문 비율', target: '50% 이하', ...{ value: ratio(bounced.length, entryVisits.length), num: bounced.length, den: entryVisits.length } },
    { key: 'avatar_done', label: '아바타 입력 완료율', define: '아바타 만들기를 시작한 사람 중 마지막 [아바타 만들기]까지 누른 비율', target: '70% 이상', ...personRatio(people, has(avatarStarted), has((e) => e.name === 'avatar_completed')) },
    { key: 'closet_ready', label: '상의 · 하의 · 신발 등록률', define: '옷 넣기를 연 사람 중 상의 · 하의(또는 원피스) · 신발을 채운 비율', target: '70% 이상', ...personRatio(people, has(views('R0')), has(closetReady)) },
    { key: 'first_week', label: '첫 주 옷장 수', define: '가입 7일 안에 넣은 내 옷 수 중앙값', target: '10벌 이상', unit: 'count', value: median(firstWeek), num: null, den: firstWeek.length },
    { key: 'first_coordi', label: '첫 코디 도달률', define: '가입한 사람 중 코디 결과를 본 비율', target: null, ...personRatio(people, has((e) => e.name === 'signup_completed'), has(coordiShown)) },
    { key: 'color_yes', label: '색 확인 [맞아요] 비율', define: '색 확인에서 [맞아요]를 누른 비율', target: '70% 이상', value: ratio(yes.length, answers.length), num: yes.length, den: answers.length },
    { key: 'three_results', label: '추천 3개 충족률', define: '코디 세션 중 코디가 3개 나온 비율', target: '90% 이상', value: ratio(three.length, recos.length), num: three.length, den: recos.length },
    { key: 'drop_used', label: '이번엔 빼기 사용 비율', define: '코디 결과를 본 사람 중 이번엔 빼기를 한 번 이상 쓴 비율', target: '30% 이하', ...personRatio(people, has(coordiShown), has((e) => e.name === 'outfit_item_dropped')) },
    { key: 'poll_joined', label: '공유 참여율', define: '마감된 투표 중 방문자 투표가 1건 이상인 비율', target: '50% 이상', value: ratio(votedPolls.length, polls.length), num: votedPolls.length, den: polls.length },
    { key: 'saved_reopened', label: '저장한 코디 다시 보기 비율', define: '코디를 저장한 사람 중 7일 안에 저장한 코디를 연 비율', target: '30% 이상', ...personRatio(people, has((e) => e.name === 'outfit_saved'), within7((e) => e.name === 'outfit_saved', (e) => e.name === 'saved_outfit_opened')) },
    { key: 'avatar_resume', label: '아바타 이어 하기 비율', define: '이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 입력을 마친 비율', target: '50% 이상', ...personRatio(people, has(avatarResumeAnswered), resumedThenDone) },
    { key: 'reuse_7d', label: '7일 재사용률', define: '코디 결과를 처음 본 뒤 24시간 ~ 7일 사이에 새 코디를 받은 비율', target: '30% 이상', ...personRatio(people, has(coordiShown), reused) },
  ]
  return rows.map((r) => {
    const mvp = MVP_KPIS.includes(r.key)
    return { unit: 'ratio', ...r, stage: mvp ? 'mvp' : 'next', group: mvp ? null : (NEXT_GROUPS[r.key] ?? 'watch') }
  })
}

// from 단계에 온 사람 중 to 단계에도 온 사람 수
const reachedBoth = (people, from, to) => [...people.values()].filter((list) => list.some(from.test) && list.some(to.test)).length

// 이 단계에 온 사람 중 그 뒤 단계에 한 번이라도 온 사람 수. 바로 다음 단계를 건너뛴 사람을 빠진 사람으로 세지 않는다
const reachedAfter = (people, from, later) => [...people.values()].filter((list) => list.some(from.test) && list.some((e) => later.some((s) => s.test(e)))).length

// 처음 한 바퀴 완료율: 첫 단계에 온 사람 중 마지막 단계에도 온 사람
function loop(steps, people) {
  const den = reachedBoth(people, steps[0], steps[0])
  const num = reachedBoth(people, steps[0], steps.at(-1))
  return { value: ratio(num, den), num, den }
}

// 단계를 건너뛰는 사람이 있어 다음 단계 사람 수가 더 많을 수 있다.
// 그래서 다음 단계 비율은 이 단계에 온 사람 중 그 뒤 단계에 온 사람(nextCount)으로 센다(0~100%).
function funnel(steps, people) {
  return steps.map((s, i) => {
    const entered = reachedBoth(people, s, s)
    const isLast = i === steps.length - 1
    const nextCount = isLast ? null : reachedAfter(people, s, steps.slice(i + 1))
    return {
      key: s.key,
      label: s.label,
      entered,
      nextCount,
      nextRate: isLast ? null : ratio(nextCount, entered),
    }
  })
}

function lastScreens(visits) {
  const counts = new Map()
  let total = 0
  for (const v of visits) {
    const last = v.events.filter((e) => e.name === 'screen_viewed').at(-1)
    if (!last?.screen_id) continue
    total += 1
    counts.set(last.screen_id, (counts.get(last.screen_id) ?? 0) + 1)
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([screenId, visitsEnded]) => ({ screenId, visits: visitsEnded, total, share: ratio(visitsEnded, total) }))
}

export function adminSummary(db, period, now = Date.now()) {
  const start = periodStart(period, now)
  // 운영자 계정이 한 번이라도 쓴 브라우저 키는 로그인 전 이벤트까지 뺀다
  const adminIds = adminUserIds(db)
  const adminKeys = new Set((db.events ?? []).filter((e) => e.user_id != null && adminIds.has(e.user_id)).map((e) => e.visit_key))
  const events = (db.events ?? []).filter((e) => {
    const t = timeOf(e)
    return t >= start && t <= now && e.visit_key && !adminKeys.has(e.visit_key)
  })
  const visits = visitsOf(events)
  const steps = funnelSteps(db)
  const people = peopleOf(events)
  return {
    period,
    from: new Date(start).toISOString(),
    to: new Date(now).toISOString(),
    eventCount: events.length,
    visitCount: visits.length,
    kpis: productKpis(db, events, visits, start, now),
    funnel: funnel(steps, people),
    loop: loop(steps, people),
    lastScreens: lastScreens(visits),
  }
}
