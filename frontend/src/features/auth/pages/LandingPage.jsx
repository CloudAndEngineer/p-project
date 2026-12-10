import { Navigate, useNavigate } from 'react-router-dom'
import { useMe } from '../../../shared/api/useMe.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import styles from './LandingPage.module.css'

const STEPS = [
  ['내 옷 등록하기', '가진 옷을 사진으로 찍어 옷장에 담아요.'],
  ['AI 코디 추천받기', '내 옷과 입을 상황에 맞는 코디를 추천받고, 아바타에 입혀 봐요.'],
  ['친구에게 골라 달라고 하기', '고민되는 코디는 친구에게 골라 달라고 해요.'],
]

export default function LandingPage() {
  const navigate = useNavigate()
  const { data: me } = useMe()
  if (me) return <Navigate to="/home" replace />

  return (
    <Screen width="landing" gap={28}>
      <div className={styles.hero}>
        <div className={styles.intro}>
          <Logo size={56} />
          <h1 className={styles.headline}>내 옷으로, 오늘의 코디를 미리 입어보세요</h1>
          <p className={styles.sub}>옷을 등록하고 아바타에 입혀 보세요. 고민되는 코디는 친구에게 골라 달라고 할 수 있어요.</p>
        </div>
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
      </div>
      <div className={styles.actions}>
        <Button onClick={() => navigate('/signup')}>시작하기</Button>
        <Button variant="plain" size="small" onClick={() => navigate('/login')}>
          이미 계정이 있나요?<b className={styles.loginWord}>로그인</b>
        </Button>
      </div>
    </Screen>
  )
}
