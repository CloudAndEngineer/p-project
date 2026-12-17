// 관리자 A-1 집계(PRD v5 7-7 · F-14 · 11-3 퍼널 · 11-4 제품 KPI · 11-5). 가짜 API의 GET /admin/summary가 쓴다.
// 실제 서버는 event_log를 SQL로 집계한다. 여기서는 가짜 DB의 events(POST /events로 쌓인 것)를 브라우저에서 센다.
// 사람 단위는 visit_key(브라우저 키, 로그인 전후 같음)로 센다. 방문 = 같은 visit_key에서 30분 넘게 이벤트가 없으면 끝(11-2).
// 운영자 계정은 숫자에서 뺀다(11-4 · docs/design/kpi-benchmark 2-1): 운영자 user_id가 찍힌 visit_key의 이벤트(로그인 전 포함) · 운영자의 옷장 · 투표.
// KPI는 12개를 모두 세고 stage(mvp 5개 · next 7개)로 나눈다. 화면은 next를 접어 둔다. 백엔드 AdminController와 같은 규칙.
import { isClosetReady } from '../../model/closet.js'

const MIN = 60_000
const DAY = 24 * 60 * MIN
const VISIT_GAP_MS = 30 * MIN

export const ADMIN_PERIODS = ['today', '7d', '30d']

// 관리자 화면에 숫자 카드로 펼치는 MVP KPI 5개(PRD 11-4)
export const MVP_KPIS = ['entry_bounce', 'avatar_done', 'closet_ready', 'coordi_entry', 'reuse_7d']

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
  const byKey = new Map()
  for (const e of events) {
    if (!byKey.has(e.visit_key)) byKey.set(e.visit_key, [])
    byKey.get(e.visit_key).push(e)
  }
  const visits = []
  for (const [key, list] of byKey) {
    list.sort((a, b) => timeOf(a) - timeOf(b))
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

// 사람(visit_key)별 이벤트 목록, 시간순
function peopleOf(events) {
  const map = new Map()
  for (const e of [...events].sort((a, b) => timeOf(a) - timeOf(b))) {
    if (!map.has(e.visit_key)) map.set(e.visit_key, [])
    map.get(e.visit_key).push(e)
  }
  return map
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

// 퍼널 단계(11-3)
function funnelSteps(db) {
  const closetReady = closetReadyOf(db)
  return [
    { key: 'entry', label: '첫 화면', test: (e) => isScreen(e, 'entry') },
    { key: 'signup', label: '가입 완료', test: (e) => e.name === 'signup_completed' },
    { key: '1-1', label: '1-1 아바타 시작', test: (e) => isScreen(e, '1-1') },
    { key: '1-10', label: '1-10 아바타 완성', test: (e) => e.name === 'avatar_completed' },
    { key: 'closet', label: '옷장 최소 조건', test: closetReady },
    { key: '2-1', label: '2-1 코디 준비', test: (e) => isScreen(e, '2-1') },
    { key: 'C3', label: 'C3 코디 결과', test: (e) => e.name === 'recommendation_viewed' },
    { key: 'done', label: '저장 · 투표 열기', test: (e) => e.name === 'outfit_saved' || e.name === 'poll_opened' },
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
  const entryVisits = visits.filter((v) => v.events.some(views('entry')))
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
  const yes = answers.filter((e) => ['yes', 'correct', 'match', 'all_same', '맞아요'].includes(lower(e.props?.answer)))

  // 추천 3개 충족률
  const recos = events.filter((e) => e.name === 'recommendation_viewed')
  const resultCount = (e) => Number(e.props?.count ?? e.props?.result_count ?? e.props?.results)
  const three = recos.filter((e) => resultCount(e) === 3)

  // 공유 참여율: 이 기간에 연 투표 중 방문자 투표가 1건 이상(운영자가 연 투표는 뺀다)
  const admins = adminEmails(db)
  const ownerOf = (p) => p.owner ?? (db.sessions ?? []).find((s) => s.sessionId === p.sessionId)?.owner
  const polls = Object.values(db.polls ?? {}).filter((p) => {
    const t = Date.parse(p.createdAt)
    return t >= start && t <= now && !admins.has(ownerOf(p))
  })
  const votedPolls = polls.filter((p) => Object.keys(p.votes ?? {}).length > 0)

  // 7일 안에 B가 A 뒤에 있는지
  const within7 = (testA, testB) => (list) => {
    const a = list.filter(testA)
    return a.some((ea) => list.some((eb) => eb !== ea && testB(eb) && timeOf(eb) > timeOf(ea) && timeOf(eb) <= timeOf(ea) + 7 * DAY))
  }
  // 7일 재사용률: 첫 C3 뒤 24시간 ~ 7일 사이에 다시 C3를 본 사람(docs/design/kpi-benchmark 3장, 같은 날 다시 보기는 세지 않는다)
  const reused = (list) => {
    const first = firstTime(list, (e) => e.name === 'recommendation_viewed')
    return first != null && list.some((e) => e.name === 'recommendation_viewed' && timeOf(e) >= first + DAY && timeOf(e) <= first + 7 * DAY)
  }
  // 아바타 이어 하기: 이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 1-10까지 간 사람
  const resumedThenDone = (list) => {
    const t = firstTime(list, (e) => e.name === 'avatar_draft_resumed')
    return t != null && list.some((e) => e.name === 'avatar_completed' && timeOf(e) > t)
  }

  const rows = [
    { key: 'entry_bounce', label: '첫 화면 이탈률', define: '첫 화면(entry)만 보고 나간 방문 비율', target: '50% 이하', ...{ value: ratio(bounced.length, entryVisits.length), num: bounced.length, den: entryVisits.length } },
    { key: 'avatar_done', label: '아바타 완성률', define: '아바타 만들기(1-1)를 시작한 사람 중 완성(1-10)까지 간 비율', target: '70% 이상', ...personRatio(people, has(views('1-1')), has((e) => e.name === 'avatar_completed')) },
    { key: 'closet_ready', label: '옷장 최소 조건 달성률', define: '옷 넣기(R0)를 연 사람 중 상의 · 하의(또는 원피스) · 신발을 채운 비율', target: '70% 이상', ...personRatio(people, has(views('R0')), has(closetReady)) },
    { key: 'first_week', label: '첫 주 옷장 수', define: '가입 7일 안에 넣은 내 옷 수 중앙값', target: '10벌 이상', unit: 'count', value: median(firstWeek), num: null, den: firstWeek.length },
    { key: 'coordi_entry', label: '코디 준비 진입률', define: '아바타를 완성(1-10)한 사람 중 코디 결과(C3)까지 간 비율', target: '60% 이상', ...personRatio(people, has((e) => e.name === 'avatar_completed'), has((e) => e.name === 'recommendation_viewed')) },
    { key: 'color_yes', label: '색 확인 [맞아요] 비율', define: '색 확인(R3)에서 [맞아요]를 누른 비율', target: '70% 이상', value: ratio(yes.length, answers.length), num: yes.length, den: answers.length },
    { key: 'three_results', label: '추천 3개 충족률', define: '코디 결과(C3) 중 코디가 3개 나온 비율', target: '90% 이상', value: ratio(three.length, recos.length), num: three.length, den: recos.length },
    { key: 'drop_used', label: '이번엔 빼기 사용 비율', define: '코디 결과(C3)를 본 사람 중 이번엔 빼기를 한 번 이상 쓴 비율(낮을수록 좋음)', target: '30% 이하', ...personRatio(people, has((e) => e.name === 'recommendation_viewed'), has((e) => e.name === 'outfit_item_dropped')) },
    { key: 'poll_joined', label: '공유 참여율', define: '열린 투표 중 방문자 투표가 1건 이상인 비율', target: '50% 이상', value: ratio(votedPolls.length, polls.length), num: votedPolls.length, den: polls.length },
    { key: 'saved_reopened', label: '저장한 코디 다시 보기 비율', define: '코디를 저장한 사람 중 7일 안에 저장한 코디를 연 비율', target: '30% 이상', ...personRatio(people, has((e) => e.name === 'outfit_saved'), within7((e) => e.name === 'outfit_saved', (e) => e.name === 'saved_outfit_opened')) },
    { key: 'avatar_resume', label: '아바타 이어 하기 비율', define: '이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 완성(1-10)까지 간 비율', target: '50% 이상', ...personRatio(people, has((e) => e.name === 'avatar_draft_resumed' || e.name === 'avatar_draft_discarded'), resumedThenDone) },
    { key: 'reuse_7d', label: '7일 재사용률', define: '코디 결과(C3)를 처음 본 뒤 24시간 ~ 7일 사이에 다시 본 비율', target: '30% 이상', ...personRatio(people, has((e) => e.name === 'recommendation_viewed'), reused) },
  ]
  return rows.map((r) => ({ unit: 'ratio', ...r, stage: MVP_KPIS.includes(r.key) ? 'mvp' : 'next' }))
}

function funnel(db, events, visits) {
  const steps = funnelSteps(db)
  const people = peopleOf(events)
  const entered = steps.map((s) => [...people.values()].filter((list) => list.some(s.test)).length)
  // 여기서 끝난 방문: 방문 안에서 가장 멀리 간 단계가 이 단계인 방문
  const endedAt = steps.map(() => 0)
  for (const v of visits) {
    let last = -1
    steps.forEach((s, i) => {
      if (v.events.some(s.test)) last = i
    })
    if (last >= 0) endedAt[last] += 1
  }
  return steps.map((s, i) => ({
    key: s.key,
    label: s.label,
    entered: entered[i],
    nextRate: i < steps.length - 1 ? ratio(entered[i + 1], entered[i]) : null,
    endedVisits: i < steps.length - 1 ? endedAt[i] : null,
  }))
}

// 마지막으로 본 화면 Top 5: 방문마다 마지막 screen_viewed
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
    .map(([screenId, visitsEnded]) => ({ screenId, visits: visitsEnded, share: ratio(visitsEnded, total) }))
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
  return {
    period,
    from: new Date(start).toISOString(),
    to: new Date(now).toISOString(),
    eventCount: events.length,
    visitCount: visits.length,
    kpis: productKpis(db, events, visits, start, now),
    funnel: funnel(db, events, visits),
    lastScreens: lastScreens(visits),
  }
}
