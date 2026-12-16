import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { useMe } from '../../../shared/api/useMe.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { authApi } from '../api/authApi.js'
import { ExamplePhoto } from '../components/ExamplePhoto.jsx'
import { EXAMPLE_FITS } from '../model/example.js'
import { signupFromParams, signupQuery } from '../model/signupFrom.js'
import styles from './LandingPage.module.css'

// 3단계: 설문의 사진 제공 부담 · 옷 넣기 수고 · 색 조합 고민에 첫 화면에서 답한다(PRD v5 7-0 첫 화면, 채택 UI 01)
const STEPS = [
  ['사진 없이도 아바타를 만들어요', '얼굴 · 전신 사진은 넣어도, 건너뛰어도 돼요.'],
  ['옷은 목록에서 체크해 넣어요', '상의 · 하의 · 신발 한 벌씩이면 시작해요. 많이 넣을수록 코디가 3개까지 늘어요.'],
  ['코디 3개 + BEST, 친구 투표까지', '고민되는 코디는 친구에게 골라 달라고 해요.'],
]

// 첫 화면(entry, PRD v5 7-0): 오른쪽 위 [로그인] · 제목 · 결과 예시(눌러 보기, 01) · 3단계 · 사진 안내 · [시작하기].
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
        <button type="button" className={styles.login} onClick={() => navigate('/login')}>
          로그인
        </button>
      </div>

      {fromVote && (
        <p className={styles.fromVote} role="status">
          {ownerName ? `${ownerName}님 투표에서 왔어요` : '친구 투표에서 왔어요'}
        </p>
      )}

      <h1 className={styles.headline}>
        오늘 뭐 입지?
        <br />
        내 옷장에서 골라 드려요
      </h1>

      {/* 결과 예시: 사진을 누르면 그 코디로, [결과 보기]는 BEST로 읽기 전용 코디 결과(/example)를 연다(01) */}
      <section className={styles.example} aria-label="코디 결과 예시">
        <span className={styles.exampleFigures}>
          {EXAMPLE_FITS.map((fit, i) => (
            <button key={fit.key} type="button" className={styles.exampleFig} onClick={() => navigate(`/example?fit=${fit.key}`)} aria-label={`${fit.label} 코디 예시 보기`}>
              {/* 실사 예시: 코디를 입은 예시 사진(src/assets/examples, 프런트에 고정) */}
              <ExamplePhoto src={fit.photo} height={176} radius={10} className={styles.exampleStage} />
              <b className={i === 0 ? styles.bestTag : styles.figTag} aria-hidden="true">{fit.label}</b>
            </button>
          ))}
        </span>
        <span className={styles.chips}>
          {EXAMPLE_FITS[0].reasons.map((r) => (
            <span key={r} className={styles.chip}>
              {r}
            </span>
          ))}
        </span>
        <button type="button" className={styles.exampleMore} onClick={() => navigate('/example')}>
          예시 옷장으로 만든 결과 보기 ›
        </button>
      </section>

      <ol className={styles.steps}>
        {STEPS.map(([title, desc], i) => (
          <li key={title} className={styles.step}>
            <span className={styles.number}>{i + 1}</span>
            <div className={styles.stepText}>
              <b className={styles.stepTitle}>{title}</b>
              <span className={styles.stepDesc}>{desc}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className={styles.actions}>
        <p className={styles.privacy}>사진은 이 기기에서 분석해요. 아바타를 만들 때 동의한 사진만 보내요</p>
        <Button onClick={start}>시작하기</Button>
      </div>
    </Screen>
  )
}
