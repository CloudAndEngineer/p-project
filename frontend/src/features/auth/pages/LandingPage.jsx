import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { useMe } from '../../../shared/api/useMe.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { authApi } from '../api/authApi.js'
import { ExampleShowcase } from '../components/ExampleShowcase.jsx'
import { signupFromParams, signupQuery } from '../model/signupFrom.js'
import styles from './LandingPage.module.css'

// 3단계: 설문의 사진 제공 부담 · 옷 넣기 수고 · 색 조합 고민에 첫 화면에서 답한다(PRD v5 7-0 첫 화면, 채택 UI 01).
// 문구는 지금 코드와 맞춘다: 코디 최소 조건은 상의 + 하의(또는 원피스) + 신발, 코디는 BEST를 포함해 최대 3개.
// 첫 화면의 3단계 흐름(옷 넣기 → 날씨 · 자리 → 코디 3개). 설명은 붙이지 않는다(2026-12-18 결정, 안 B + A의 간결함)
const FLOW = ['옷을 넣고', '날씨 · 상황을 고르면', '코디 3개가 나와요']
const ROTATE_MS = 4200

// 첫 화면(entry, PRD v5 7-0): 오른쪽 위 [관리자 기능] · [로그인] · 제목 + 한 줄 설명 · 결과 예시(자동으로 넘기는 큰 사진, 눌러 보기, 01) · 3단계 · 사진 안내 · 아래 고정 [시작하기].
// 투표에서 왔으면(?from=vote&ref=…&state=…, 7-5 가입 유도) "○○님 투표에서 왔어요"를 보이고 from · ref를 가입까지 넘긴다.
export default function LandingPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: me } = useMe()
  const origin = signupFromParams(params)
  const fromVote = origin.from === 'vote' && !!origin.ref
  const owner = useQuery({
    queryKey: ['share-owner', origin.ref],
    queryFn: () => authApi.shareOwner(origin.ref),
    enabled: fromVote,
    retry: false,
    staleTime: 5 * 60_000,
  })
  if (me) return <Navigate to="/home" replace />

  const start = () => {
    // 투표 화면은 [나도 코디 추천받기]를 누를 때 signup_started(from = vote)를 이미 남겼다(11-2)
    if (!fromVote) logEvent('signup_started', { from: 'entry' })
    navigate(`/signup${signupQuery(fromVote ? origin : { from: 'entry' })}`)
  }
  const ownerName = owner.data?.ownerNickname?.trim()

  return (
    <Screen gap={22}>
      <div className={styles.top}>
        <Logo size={28} />
        {/* 관리자 기능: /admin(관리자 로그인 → A-1)으로 가는 바로 가기(2026-12-18 확정, PRD 7-0). 로그인 뒤에는 하단 탭에 같은 탭이 있다 */}
        <div className={styles.topActions}>
          <button type="button" className={styles.admin} onClick={() => navigate('/admin')}>
            관리자 기능
          </button>
          <button type="button" className={styles.login} onClick={() => navigate('/login')}>
            로그인
          </button>
        </div>
      </div>

      {fromVote && (
        <p className={styles.fromVote} role="status">
          {ownerName ? `${ownerName}님 투표에서 왔어요` : '친구 투표에서 왔어요'}
        </p>
      )}

      <header className={styles.hero}>
        <h1 className={styles.headline}>
          <span className={styles.rise}>어떤 코디가 좋을까요?</span>
          <span className={styles.rise} style={{ animationDelay: '90ms' }}>
            <mark className={styles.marker}>내 옷장</mark>에서 골라 드려요
          </span>
        </h1>
        <p className={`${styles.lead} ${styles.rise}`} style={{ animationDelay: '180ms' }}>
          날씨와 상황에 맞춰, 가진 옷으로 코디 3개를 골라 드려요.
        </p>
      </header>

      <div className={styles.rise} style={{ animationDelay: '260ms' }}>
        <ExampleShowcase rotateMs={ROTATE_MS} onOpen={(key) => navigate(key ? `/example?fit=${key}` : '/example')} />
      </div>

      <section aria-label="이렇게 시작해요" className={styles.flow}>
        <ol className={styles.flowList}>
          {FLOW.map((t, i) => (
            <li key={t} className={`${styles.flowItem} ${styles.rise}`} style={{ animationDelay: `${360 + i * 90}ms` }}>
              <span className={styles.flowNum} aria-hidden="true">{i + 1}</span>
              <b>{t}</b>
            </li>
          ))}
        </ol>
        <p className={styles.flowNote}>사진 없이도 시작할 수 있어요</p>
      </section>

      <div className={styles.actions}>
        <p className={styles.privacy}>내 사진은 아바타를 만들 때와 입혀 볼 때만 외부 AI로 보내요. 옷 사진은 내 서버에만 저장해요.</p>
        <Button onClick={start}>시작하기</Button>
      </div>
    </Screen>
  )
}
