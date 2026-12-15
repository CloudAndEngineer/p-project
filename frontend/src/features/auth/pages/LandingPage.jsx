import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { useMe } from '../../../shared/api/useMe.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { authApi } from '../api/authApi.js'
import { EXAMPLE_FITS, exampleReferences } from '../model/example.js'
import { signupFromParams, signupQuery } from '../model/signupFrom.js'
import styles from './LandingPage.module.css'

// 3단계: 설문의 사진 제공 부담 · 옷 넣기 수고 · 색 조합 고민에 첫 화면에서 답한다(PRD v5 7-0 첫 화면, 채택 UI 01)
const STEPS = [
  ['사진 없이도 아바타를 만들어요', '얼굴 · 전신 사진은 넣어도, 건너뛰어도 돼요.'],
  ['옷은 목록에서 체크해 넣어요', '상의 · 하의 · 신발 한 벌씩이면 시작해요. 많이 넣을수록 코디가 3개까지 늘어요.'],
  ['코디 3개 + BEST, 친구 투표까지', '고민되는 코디는 친구에게 골라 달라고 해요.'],
]

const exampleLook = lookFromAvatar(null)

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

      {/* 결과 예시: 누르면 가입 전에 읽기 전용 코디 결과(/example)를 본다(01) */}
      <button type="button" className={styles.example} onClick={() => navigate('/example')} aria-label="코디 결과 예시 보기">
        <span className={styles.exampleFigures} aria-hidden="true">
          {EXAMPLE_FITS.map((fit, i) => (
            <span key={fit.key} className={styles.exampleFig}>
              {/* 실사 예시: 코디마다 기본 모델에게 옷을 입힌 사진(개발 서버, 처음 한 번 만들어 다시 쓴다) */}
              <AvatarStage outfit={fit.outfit} garmentReferences={exampleReferences(fit)} look={exampleLook} width="100%" height={176} radius={10} frame autoGenerate controls={false} className={styles.exampleStage} alt="" />
              <b className={i === 0 ? styles.bestTag : styles.figTag}>{fit.label}</b>
            </span>
          ))}
        </span>
        <span className={styles.chips}>
          {EXAMPLE_FITS[0].reasons.map((r) => (
            <span key={r} className={styles.chip}>
              {r}
            </span>
          ))}
        </span>
        <span className={styles.exampleMore}>예시 옷장으로 만든 결과 보기 ›</span>
      </button>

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
        <p className={styles.privacy}>사진 원본은 서버로 보내지 않아요</p>
        <Button onClick={start}>시작하기</Button>
      </div>
    </Screen>
  )
}
