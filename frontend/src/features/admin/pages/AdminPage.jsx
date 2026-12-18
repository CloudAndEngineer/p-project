import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useLogout, useMe } from '../../../shared/api/useMe.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { adminApi } from '../api/adminApi.js'
import { AdminLogin } from '../components/AdminLogin.jsx'
import { EARLY, goalStatus, isSmall, rateRange, SEVEN_DAY_KPIS, SMALL_SAMPLE } from '../model/goal.js'
import styles from './AdminPage.module.css'

const PERIODS = [
  ['today', '오늘'],
  ['7d', '7일'],
  ['30d', '30일'],
]

// 화면 ID → 이름(PRD v5 7장)
const SCREEN_NAMES = {
  entry: '첫 화면',
  'entry-example': '결과 예시',
  login: '로그인',
  signup: '회원가입',
  password: '비밀번호 재설정',
  H1: '홈',
  H2: '내 아바타',
  '1-1': '아바타 만들기 시작',
  '1-4': '아바타 얼굴 값 확인',
  '1-8': '아바타 몸 정보',
  '1-10': '아바타 최종 확인',
  R6: '옷장',
  R0: '옷 넣는 방법',
  R1: '등록 방법',
  R2: '옷 찾기',
  R3: '색 확인',
  R4: '요약',
  R5: '겹치는 옷',
  Q1: '목록 체크',
  Q2: '한 벌씩 만들기',
  '2-1': '코디 준비 ①',
  '2-2': '코디 준비 ②',
  C3: '코디 결과',
  'poll-new': '투표 만들기',
  poll: '투표 진행 · 결과',
  'poll-list': '투표 결과 목록',
  vote: '친구 투표(방문자)',
  purchase: '구매 고민', // 화면은 없앴지만(2026-12-19) 예전 이벤트 기록을 이름으로 보이려고 둔다
  'A-1': '관리자',
}
// 이름만 보인다. 표에 없는 단계 화면은 이름이 겹치지 않게 화면 코드를 붙인다
const screenName = (id) => SCREEN_NAMES[id] ?? (/^1-\d+$/.test(id) ? `아바타 만들기 (${id})` : /^R\d$/.test(id) ? `옷 등록 (${id})` : id)

// 분모가 0이거나 값이 없으면 숫자 대신 "–"(docs/design/kpi-benchmark 2-1)
const DASH = '–'
const pct = (v) => (v == null ? DASH : `${Math.round(v * 100)}%`)
const kpiValue = (k) => (k.value == null ? DASH : k.unit === 'count' ? `${Math.round(k.value * 10) / 10}벌` : pct(k.value))

// 비율 칸: 가로 막대 + %. 값이 없으면(–) 막대는 숨기고 자리만 남겨 "–"가 % 자리에 오게 한다. 0%는 빈 막대로 보인다
function Rate({ value, small = false, children }) {
  return (
    <>
      <span className={`${styles.rate} ${small ? styles.rateSmall : ''}`}>
        <span className={`${styles.track} ${value == null ? styles.trackHidden : ''}`} aria-hidden="true">
          {value != null && <span className={styles.fill} style={{ width: pct(value) }} />}
        </span>
        <span className={styles.rateNum}>{pct(value)}</span>
      </span>
      {children && <span className={styles.rateMeta}>{children}</span>}
    </>
  )
}

// [제안] 접어 둔 지표를 올리는 기준으로 나눈다(PRD v5 11-4). 나누는 값(group)은 서버가 준다.
// 올리고 내리는 것은 팀 회의에서 정하고 서버의 MVP_KPIS를 바꾼다. 화면이 저절로 바꾸지 않는다(기간을 바꿀 때마다 카드가 달라지면 비교할 수 없다)
const NEXT_GROUPS = [
  ['candidate', '카드로 올릴 후보', `30일 기록이 ${SMALL_SAMPLE}개 모이면 회의에서 정해요`],
  ['watch', '지켜보는 지표', '참고로만 봐요'],
  ['quality', '기능 품질', '기능이 잘 도는지 봐요'],
]
// 후보의 기록이 기준을 채웠는지. 30일 보기로 정한 기준이라 30일 보기에서만 보인다(다른 기간의 기록 수와 섞이지 않게)
const candidateStatus = (k) => (k.den >= SMALL_SAMPLE ? '회의에서 정할 수 있음' : `기록 ${k.den ?? 0}/${SMALL_SAMPLE}`)

function SmallNotice() {
  return <p className={styles.notice}>흐린 숫자는 {SMALL_SAMPLE}명(번)보다 적은 기록으로 계산했어요. 참고만 해 주세요.</p>
}

// 지표 하나: 이름 · 숫자(분수) · 목표. 달성 · 미달은 판단할 수 있을 때만 적는다. 정의와 범위는 묶음마다 하나 있는 "지표 설명"에 모은다 [제안]
// row: 접어 둔 지표는 카드 대신 한 줄로 보여 카드 5개보다 덜 눈에 띄게 한다
function Kpi({ k, period, row = false }) {
  const status = goalStatus(k)
  const verdict = status === '목표 달성' ? '달성' : status === '목표 미달' ? '미달' : null
  return (
    <li className={row ? styles.kpiRow : styles.kpi}>
      <span className={styles.kpiLabel}>{k.label}</span>
      <span className={styles.kpiNumber}>
        <b className={`${styles.kpiValue} ${isSmall(k.den) ? styles.kpiValueSmall : ''}`}>{kpiValue(k)}</b>
        <span className={styles.kpiMeta}>{!k.den ? '기록 없음' : k.num != null ? `${k.num}/${k.den}` : `${k.den}명`}</span>
      </span>
      <span className={styles.kpiMeta}>
        목표 {k.target ?? '미정'}
        {verdict && <b className={styles.verdict}> · {verdict}</b>}
        {k.group === 'candidate' && period === '30d' && ` · ${candidateStatus(k)}`}
      </span>
    </li>
  )
}

// 지표 설명: 정의, 우연을 감안한 범위, 판단하지 않은 이유
function KpiNotes({ rows }) {
  return (
    <details className={styles.more}>
      <summary>지표 설명</summary>
      <ul>
        {rows.map((k) => {
          const range = k.unit === 'count' ? null : rateRange(k.num, k.den)
          return (
            <li key={k.key}>
              <b>{k.label}</b>: {k.define}
              {SEVEN_DAY_KPIS.has(k.key) && '. 최근 7일에 온 사람은 덜 세어져요'}
              {range && `. 우연을 감안하면 ${pct(range.low)}~${pct(range.high)}`}
              {goalStatus(k) === EARLY && '. 아직 판단하기 일러요'}
            </li>
          )
        })}
      </ul>
    </details>
  )
}

// 관리자 A-1(PRD v5 7-7 · F-14 · 11-3 · 11-4 · 11-5): 기간 → 요약(처음 한 바퀴 완료율 · 방문 · 가입 뒤 가장 많이 빠지는 단계) → 제품 KPI 숫자 → 퍼널 표 → 마지막으로 본 화면(많은 순, 최대 5개. 화면 종류가 적으면 5개보다 적다).
// 이미 운영자 계정으로 로그인해 있으면 관리자 로그인 없이 바로 집계를 연다(2026-12-18 변경, 하단 탭 [관리자 기능]으로 들어올 때).
// 로그인하지 않았거나 일반 계정이면 관리자 로그인(AdminLogin)을 보이고, 거기서 운영자로 로그인하면 집계가 열린다. 차트 라이브러리 없이 표 + CSS 가로 막대. 하단 탭 없음. 품질 KPI는 넣지 않는다(11-5).
// KPI는 MVP 5개만 카드로 펼치고, 나머지는 "지표 더 보기"로 접어 후보 · 지켜보는 지표 · 기능 품질로 나눈다(11-4).
export default function AdminPage() {
  const { data: me, isPending } = useMe()
  // 로그인 상태를 확인하는 동안에는 로그인 화면을 잠깐 보였다 바꾸지 않도록 기다린다
  if (isPending) {
    return (
      <Screen align="center">
        <Spinner size="large" />
      </Screen>
    )
  }
  // 운영자가 아니면(로그인 안 함 · 일반 계정 · 다른 곳에서 로그아웃) 관리자 로그인. 운영자로 로그인하면 me가 바뀌어 바로 집계로 넘어간다
  if (me?.role !== 'ADMIN') return <AdminLogin />
  return <AdminDashboard />
}

function AdminDashboard() {
  const navigate = useNavigate()
  const logout = useLogout({ onSuccess: () => navigate('/', { replace: true }) })
  // 기본 기간은 7일: 파일럿은 사람이 적어 "오늘"은 대부분 비고, 다음 판 우선순위는 주 단위로 본다(이슈 #68 팀 결정)
  const [period, setPeriod] = useState('7d')
  const summary = useQuery({
    queryKey: ['admin', 'summary', period],
    queryFn: () => adminApi.summary(period),
    placeholderData: keepPreviousData,
  })

  const data = summary.data
  // 기간을 바꾸는 동안에는 이전 기간의 숫자가 보이므로, 고른 기간이 아니라 보이는 숫자의 기간을 쓴다
  const shownPeriod = data?.period
  const kpis = data?.kpis ?? []
  const mvpKpis = kpis.filter((k) => (k.stage ?? 'mvp') === 'mvp')
  const nextKpis = kpis.filter((k) => k.stage === 'next')
  const funnelRows = data?.funnel ?? []
  // 처음 한 바퀴 완료율: 첫 단계에 온 사람 중 마지막 단계에도 온 사람(docs/design/kpi-benchmark 1-1 · 4장). 맨 위 요약에 둔다 [제안]
  const loop = data?.loop
  const lastScreens = data?.lastScreens ?? []
  // 가입 뒤 가장 많이 빠지는 단계: 표의 "다음 단계로 간 비율"이 가장 낮은 단계(같으면 사람이 많은 쪽).
  // 첫 화면은 뺀다. 구경만 하는 사람이 많아 자주 뽑히고, "첫 화면 이탈률" 카드가 같은 내용을 보인다.
  // 표본이 적어도 고르고 "참고만"을 붙인다. 파일럿에서는 뒤쪽 단계가 30명을 넘기 어렵다 [제안]
  const lowest = funnelRows.filter((s) => s.key !== 'entry' && s.nextRate != null).sort((a, b) => a.nextRate - b.nextRate || b.entered - a.entered)[0]
  const worst = lowest?.nextRate < 1 ? lowest : null
  const hasSmall = [loop?.den, ...mvpKpis.map((k) => k.den), ...funnelRows.map((s) => s.entered), lastScreens[0]?.total].some(isSmall)

  return (
    <Screen gap={18}>
      <div className={styles.head}>
        <Logo size={24} />
        <h1 className={styles.title}>관리자</h1>
        {/* 하단 탭이 없는 화면이라 홈으로 가는 길을 여기 둔다 [제안] */}
        <Button variant="outline" size="small" className={styles.toHome} onClick={() => navigate('/home')}>
          홈으로
        </Button>
        <Button variant="outline" size="small" className={styles.logout} loading={logout.isPending} onClick={() => logout.mutate()}>
          로그아웃
        </Button>
      </div>

      <div className={styles.periods} role="radiogroup" aria-label="기간">
        {PERIODS.map(([code, label]) => (
          <button key={code} type="button" role="radio" aria-checked={period === code} className={`${styles.period} ${period === code ? styles.periodOn : ''}`} onClick={() => setPeriod(code)}>
            {label}
          </button>
        ))}
      </div>

      {summary.isPending ? (
        <div className={styles.state} role="status">
          <Spinner />
        </div>
      ) : summary.isError ? (
        <div className={styles.state}>
          <p role="alert">집계를 불러오지 못했어요.</p>
          <Button variant="outline" size="small" onClick={() => summary.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <>
          {hasSmall && <SmallNotice />}

          {/* 요약: 끝까지 갔나 · 몇 번 들어왔나 · 어디서 많이 나갔나(docs/design/kpi-benchmark 1-1) [제안] */}
          <section className={styles.panel} aria-labelledby="admin-summary" aria-busy={summary.isFetching}>
            <h2 id="admin-summary" className={styles.panelTitle}>
              요약
              <span className={styles.titleMeta}>운영자 계정 제외</span>
            </h2>
            <dl className={styles.summary}>
              <div className={styles.loop}>
                <dt>처음 한 바퀴 완료율</dt>
                <dd>
                  <b className={isSmall(loop?.den) ? styles.faint : undefined}>{pct(loop?.value)}</b>
                  <span>{loop?.den > 0 ? `${loop.den}명 중 ${loop.num}명` : '기록 없음'}</span>
                </dd>
                {/* 막대의 양 끝이 시작 단계와 끝 단계다 */}
                {funnelRows.length > 1 && (
                  <dd className={styles.loopBar}>
                    <span className={`${styles.track} ${isSmall(loop?.den) ? styles.trackSmall : ''}`} aria-hidden="true">
                      {loop?.value != null && <span className={styles.fill} style={{ width: pct(loop.value) }} />}
                    </span>
                    <span className={styles.loopEnds}>
                      <span>{funnelRows[0].label}</span>
                      <span>{funnelRows.at(-1).label}</span>
                    </span>
                  </dd>
                )}
              </div>
              <div className={styles.fact}>
                <dt>방문</dt>
                <dd>
                  <b>{data.visitCount}번</b>
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>가입 뒤 가장 많이 빠지는 단계</dt>
                <dd>
                  {worst ? (
                    <>
                      <b className={isSmall(worst.entered) ? styles.faint : undefined}>{worst.label}</b>
                      <span>
                        다음 단계로 간 비율이 {pct(worst.nextRate)}로 가장 낮음{isSmall(worst.entered) && ' · 참고만'}
                      </span>
                    </>
                  ) : (
                    <>
                      <b className={styles.faint}>{DASH}</b>
                      <span>{lowest ? '빠진 사람 없음' : '기록 없음'}</span>
                    </>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className={styles.section} aria-labelledby="admin-kpi">
            <h2 id="admin-kpi" className={styles.h2}>
              제품 KPI
              <span className={styles.titleMeta}>목표는 임시 값</span>
            </h2>
            <ul className={styles.kpis}>
              {mvpKpis.map((k) => (
                <Kpi key={k.key} k={k} />
              ))}
            </ul>
            <KpiNotes rows={mvpKpis} />
            {nextKpis.length > 0 && (
              <details className={styles.next}>
                <summary className={styles.nextSummary}>지표 더 보기 {nextKpis.length}개</summary>
                {/* 흐린 숫자가 접힌 지표에만 있으면 위쪽 대신 여기서 알린다 */}
                {!hasSmall && nextKpis.some((k) => isSmall(k.den)) && <SmallNotice />}
                {NEXT_GROUPS.map(([group, title, help]) => {
                  const rows = nextKpis.filter((k) => (k.group ?? 'watch') === group)
                  return (
                    rows.length > 0 && (
                      <section key={group} className={styles.group} aria-labelledby={`admin-${group}`}>
                        <h3 id={`admin-${group}`}>
                          {title}
                          <span className={styles.titleMeta}>{help}</span>
                        </h3>
                        <ul className={styles.kpiRows}>
                          {rows.map((k) => (
                            <Kpi key={k.key} k={k} period={shownPeriod} row />
                          ))}
                        </ul>
                      </section>
                    )
                  )
                })}
                <KpiNotes rows={nextKpis} />
              </details>
            )}
          </section>

          <section className={styles.section} aria-labelledby="admin-funnel">
            <div className={styles.panel}>
              <h2 id="admin-funnel" className={styles.panelTitle}>
                퍼널 · 이탈
              </h2>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">단계</th>
                      <th scope="col">들어온 수(명)</th>
                      <th scope="col" className={styles.rateHead}>
                        다음 단계로 간 비율
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {funnelRows.map((s) => (
                      <tr key={s.key}>
                        <th scope="row">
                          {s.label}
                          {s === worst && <span className={`${styles.mostEnded} ${isSmall(s.entered) ? styles.mostEndedSmall : ''}`}>가입 뒤 가장 많이 빠짐{isSmall(s.entered) && ' · 참고만'}</span>}
                        </th>
                        <td>{s.entered}</td>
                        <td className={styles.rateCell}>
                          <Rate value={s.nextRate} small={isSmall(s.entered)}>
                            {s.nextRate != null && `${s.entered}명 중 ${s.nextCount}명`}
                          </Rate>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <details className={styles.more}>
              <summary>어떻게 세나요?</summary>
              <ul>
                <li>로그인한 사람은 계정 하나를 한 명으로 세요. 휴대폰과 PC를 함께 써도 한 명이에요.</li>
                <li>로그인하지 않은 사람은 브라우저 하나를 한 명으로 세요. 나중에 가입하거나 로그인하면 그 계정과 이어요.</li>
                <li>방문은 브라우저마다 세요. 30분 동안 아무 동작이 없으면 방문 하나가 끝난 것으로 봐요.</li>
                <li>처음 한 바퀴 완료율은 첫 화면에 온 사람 중 코디를 저장하거나 투표를 연 사람의 비율이에요.</li>
                <li>단계를 건너뛰는 사람이 있어 아래 단계의 사람이 더 많을 수 있어요. 다음 단계로 간 비율은 이 단계에 온 사람 중 그 뒤 단계에 한 번이라도 온 사람의 비율이에요.</li>
                <li>아바타 입력 완료는 [아바타 만들기]를 누른 사람이에요. 사진이 잘 만들어졌는지는 세지 않아요.</li>
                <li>상의 · 하의 · 신발 등록은 코디 추천에 필요한 옷을 모두 갖춘 사람이에요. 원피스는 상의와 하의를 대신해요. 이 기간에 옷을 넣은 사람만 세요.</li>
                <li>가입 뒤 가장 많이 빠지는 단계는 첫 화면을 빼고, 다음 단계로 간 비율이 가장 낮은 단계예요. 첫 화면에서 나간 사람은 "첫 화면 이탈률"에서 봐요. 그 단계에 온 사람이 {SMALL_SAMPLE}명보다 적으면 우연일 수 있어 "참고만"을 붙여요.</li>
              </ul>
            </details>
          </section>

          <section className={styles.section} aria-labelledby="admin-last">
            <div className={styles.panel}>
              <h2 id="admin-last" className={styles.panelTitle}>
                마지막으로 본 화면
                {lastScreens.length > 0 && <span className={styles.titleMeta}>많은 순, 최대 5개</span>}
              </h2>
              {lastScreens.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">화면</th>
                        <th scope="col">끝난 방문(번)</th>
                        <th scope="col" className={styles.rateHead}>
                          비율
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lastScreens.map((s) => (
                        <tr key={s.screenId}>
                          <th scope="row">{screenName(s.screenId)}</th>
                          <td>{s.visits}</td>
                          <td className={styles.rateCell}>
                            <Rate value={s.share} small={isSmall(s.total)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className={styles.empty}>이 기간에 방문 기록이 없어요</p>
              )}
            </div>
          </section>
        </>
      )}
    </Screen>
  )
}
