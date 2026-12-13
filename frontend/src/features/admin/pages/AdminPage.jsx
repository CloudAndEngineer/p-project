import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMe } from '../../../shared/api/useMe.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { adminApi } from '../api/adminApi.js'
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
  R6: '옷장',
  R0: '옷 넣는 방법',
  Q1: '목록 체크',
  Q2: '한 벌씩 만들기',
  '2-1': '코디 준비 ①',
  '2-2': '코디 준비 ②',
  C3: '코디 결과',
  'poll-new': '투표 만들기',
  poll: '투표 진행 · 결과',
  vote: '친구 투표(방문자)',
  purchase: '구매 고민',
  'A-1': '관리자',
}
const screenName = (id) => SCREEN_NAMES[id] ?? (/^1-\d+$/.test(id) ? `아바타 ${id}` : /^R\d$/.test(id) ? `옷 등록 ${id}` : id)

const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`)
const kpiValue = (k) => (k.value == null ? '—' : k.unit === 'count' ? `${Math.round(k.value * 10) / 10}벌` : pct(k.value))

// 관리자 A-1(PRD v5 7-7 · F-14 · 11-3 · 11-4 · 11-5): 기간 → 제품 KPI 숫자 → 퍼널 표 → 마지막으로 본 화면 Top 5.
// 운영자(/me.role === 'ADMIN')만. 차트 라이브러리 없이 표 + CSS 가로 막대. 하단 탭 없음. 품질 KPI는 넣지 않는다(11-5).
export default function AdminPage() {
  const { data: me } = useMe()
  const [period, setPeriod] = useState('today')
  const isAdmin = me?.role === 'ADMIN'
  const summary = useQuery({
    queryKey: ['admin', 'summary', period],
    queryFn: () => adminApi.summary(period),
    enabled: isAdmin,
    placeholderData: keepPreviousData,
  })
  if (!isAdmin) return <Navigate to="/home" replace />

  const data = summary.data
  const maxEntered = Math.max(1, ...(data?.funnel ?? []).map((s) => s.entered))

  return (
    <Screen gap={18}>
      <div className={styles.head}>
        <Logo size={24} />
        <h1 className={styles.title}>관리자</h1>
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
            이벤트 {data.eventCount}개 · 방문 {data.visitCount}번
          </p>

          <section className={styles.section} aria-labelledby="admin-kpi">
            <h2 id="admin-kpi" className={styles.h2}>제품 KPI</h2>
            <ul className={styles.kpis}>
              {data.kpis.map((k) => (
                <li key={k.key} className={styles.kpi} title={k.define}>
                  <span className={styles.kpiLabel}>{k.label}</span>
                  <b className={styles.kpiValue}>{kpiValue(k)}</b>
                  <span className={styles.kpiMeta}>
                    목표 {k.target}
                    {k.den ? ` · ${k.num != null ? `${k.num}/` : ''}${k.den}` : ' · 데이터 부족'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="admin-funnel">
            <h2 id="admin-funnel" className={styles.h2}>퍼널</h2>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">단계</th>
                    <th scope="col">들어온 수</th>
                    <th scope="col">다음 단계</th>
                    <th scope="col">여기서 끝난 방문</th>
                  </tr>
                </thead>
                <tbody>
                  {data.funnel.map((s) => (
                    <tr key={s.key}>
                      <th scope="row">
                        {s.label}
                        <span className={styles.bar} style={{ width: `${(s.entered / maxEntered) * 100}%` }} aria-hidden="true" />
                      </th>
                      <td>{s.entered}</td>
                      <td>{s.nextRate == null ? '—' : pct(s.nextRate)}</td>
                      <td>{s.endedVisits == null ? '—' : s.endedVisits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={styles.note}>사람은 브라우저 키(visit_key)로 센다. 방문은 30분 동안 이벤트가 없으면 끝난 것으로 본다.</p>
          </section>

          <section className={styles.section} aria-labelledby="admin-last">
            <h2 id="admin-last" className={styles.h2}>마지막으로 본 화면 Top 5</h2>
            {data.lastScreens.length ? (
              <ol className={styles.lastList}>
                {data.lastScreens.map((s) => (
                  <li key={s.screenId} className={styles.lastRow}>
                    <span className={styles.lastName}>
                      {screenName(s.screenId)} <span className={styles.lastId}>{s.screenId}</span>
                    </span>
                    <span className={styles.lastTrack} aria-hidden="true">
                      <span className={styles.lastFill} style={{ width: pct(s.share) }} />
                    </span>
                    <span className={styles.lastNum}>
                      {s.visits}번 · {pct(s.share)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.state}>이 기간에 방문 기록이 없어요</p>
            )}
          </section>
        </>
      )}
    </Screen>
  )
}
