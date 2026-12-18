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
  '1-1': '아바타 얼굴 사진',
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
  vote: '친구 투표(방문자)',
  purchase: '구매 고민', // 화면은 없앴지만(2026-12-19) 예전 이벤트 기록을 이름으로 보이려고 둔다
  'A-1': '관리자',
}
const screenName = (id) => SCREEN_NAMES[id] ?? (/^1-\d+$/.test(id) ? `아바타 ${id}` : /^R\d$/.test(id) ? `옷 등록 ${id}` : id)

// 분모가 0이거나 값이 없으면 숫자 대신 "–"(docs/design/kpi-benchmark 2-1)
const DASH = '–'
const pct = (v) => (v == null ? DASH : `${Math.round(v * 100)}%`)
const kpiValue = (k) => (k.value == null ? DASH : k.unit === 'count' ? `${Math.round(k.value * 10) / 10}벌` : pct(k.value))
// 7일 창으로 세는 지표: 기간 끝 7일 안에 들어온 사람은 아직 7일이 안 돼 덜 센다(MVP 단순 규칙, docs/design/kpi-benchmark 2-1)
const SEVEN_DAY_KPIS = new Set(['first_week', 'saved_reopened', 'reuse_7d'])

function KpiCard({ k }) {
  return (
    <li className={styles.kpi}>
      <span className={styles.kpiLabel}>{k.label}</span>
      <b className={styles.kpiValue}>{kpiValue(k)}</b>
      <span className={styles.kpiDefine}>
        {k.num != null && k.den ? `${k.num}/${k.den} · ` : k.unit === 'count' && k.den ? `${k.den}명 · ` : ''}
        {k.define}
      </span>
      {/* 목표 · 7일 안내는 카드 끝에 붙여, 정의 길이가 달라도 옆 카드와 같은 높이에 온다 */}
      <span className={styles.kpiFoot}>
        <span className={styles.kpiMeta}>임시 목표 {k.target}</span>
        {SEVEN_DAY_KPIS.has(k.key) && <span className={styles.kpiMeta}>기간 끝 7일은 덜 셈</span>}
      </span>
    </li>
  )
}

// 관리자 A-1(PRD v5 7-7 · F-14 · 11-3 · 11-4 · 11-5): 기간 → 제품 KPI 숫자 → 퍼널 표 → 마지막으로 본 화면 Top 5.
// 이미 운영자 계정으로 로그인해 있으면 관리자 로그인 없이 바로 집계를 연다(2026-12-18 변경, 하단 탭 [관리자 기능]으로 들어올 때).
// 로그인하지 않았거나 일반 계정이면 관리자 로그인(AdminLogin)을 보이고, 거기서 운영자로 로그인하면 집계가 열린다. 차트 라이브러리 없이 표 + CSS 가로 막대. 하단 탭 없음. 품질 KPI는 넣지 않는다(11-5).
// KPI는 MVP 5개만 카드로 펼치고, 나머지는 "다음 단계"로 접는다(11-4). 정의는 휴대폰에서도 보이게 글자로 쓴다.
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
  const kpis = data?.kpis ?? []
  const mvpKpis = kpis.filter((k) => (k.stage ?? 'mvp') === 'mvp')
  const nextKpis = kpis.filter((k) => k.stage === 'next')
  // 처음 한 바퀴 완료율: 퍼널 첫 단계 → 마지막 단계(docs/design/kpi-benchmark 1-1 · 4장). 카드 대신 퍼널 표 맨 아래 줄
  const funnelRows = data?.funnel ?? []
  const loopFirst = funnelRows[0]?.entered ?? 0
  const loopLast = funnelRows.at(-1)?.entered ?? 0
  const loopRate = loopFirst > 0 ? loopLast / loopFirst : null

  return (
    <Screen gap={18}>
      <div className={styles.head}>
        <Logo size={24} />
        <h1 className={styles.title}>관리자</h1>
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
          <p className={styles.meta} aria-busy={summary.isFetching}>
            이벤트 {data.eventCount}개 · 방문 {data.visitCount}번 · 운영자 계정 제외
          </p>

          <section className={styles.section} aria-labelledby="admin-kpi">
            <h2 id="admin-kpi" className={styles.h2}>
              제품 KPI
            </h2>
            <ul className={styles.kpis}>
              {mvpKpis.map((k) => (
                <KpiCard key={k.key} k={k} />
              ))}
            </ul>
            {nextKpis.length > 0 && (
              <details className={styles.next}>
                <summary className={styles.nextSummary}>다음 단계 지표 {nextKpis.length}개</summary>
                <ul className={styles.kpis}>
                  {nextKpis.map((k) => (
                    <KpiCard key={k.key} k={k} />
                  ))}
                </ul>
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
                      <th scope="col">들어온 수</th>
                      <th scope="col" className={styles.rateHead}>
                        다음 단계 비율
                      </th>
                      <th scope="col">여기서 끝난 방문</th>
                    </tr>
                  </thead>
                  <tbody>
                    {funnelRows.map((s) => (
                      <tr key={s.key}>
                        <th scope="row">{s.label}</th>
                        <td>{s.entered}</td>
                        <td className={styles.rateCell}>
                          {/* 값이 없으면(–) 막대는 숨기고 자리만 남겨 "–"가 % 자리에 오게 한다. 0%는 빈 막대로 보인다 */}
                          <span className={styles.rate}>
                            <span className={`${styles.track} ${s.nextRate == null ? styles.trackHidden : ''}`} aria-hidden="true">
                              {s.nextRate != null && <span className={styles.fill} style={{ width: pct(s.nextRate) }} />}
                            </span>
                            <span className={styles.rateNum}>{pct(s.nextRate)}</span>
                          </span>
                        </td>
                        <td>{s.endedVisits == null ? DASH : s.endedVisits}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">처음 한 바퀴 완료율</th>
                      <td colSpan={3}>
                        {loopFirst > 0 ? `${loopLast} / ${loopFirst} = ${pct(loopRate)}` : DASH}
                        {funnelRows.length > 1 && (
                          <span className={styles.loopMeta}>
                            {' '}
                            ({funnelRows[0].label} → {funnelRows.at(-1).label})
                          </span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
            <p className={styles.note}>사람은 브라우저 기준으로 세요(같은 사람이 기기를 바꾸면 두 명). 30분 동안 아무 동작이 없으면 방문 하나가 끝난 것으로 봐요.</p>
          </section>

          <section className={styles.section} aria-labelledby="admin-last">
            <div className={styles.panel}>
              <h2 id="admin-last" className={styles.panelTitle}>
                마지막으로 본 화면 Top 5
              </h2>
              {data.lastScreens.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">화면</th>
                        <th scope="col">끝난 방문</th>
                        <th scope="col" className={styles.rateHead}>
                          비율
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lastScreens.map((s) => (
                        <tr key={s.screenId}>
                          <th scope="row">
                            {/^[A-Z0-9]/.test(s.screenId) ? `${s.screenId} ` : ''}
                            {screenName(s.screenId)}
                          </th>
                          <td>{s.visits}</td>
                          <td className={styles.rateCell}>
                            <span className={styles.rate}>
                              <span className={styles.track} aria-hidden="true">
                                <span className={styles.fill} style={{ width: pct(s.share) }} />
                              </span>
                              <span className={styles.rateNum}>{pct(s.share)}</span>
                            </span>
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
