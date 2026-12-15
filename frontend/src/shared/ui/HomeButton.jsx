import { useNavigate } from 'react-router-dom'
import { TabIcon } from './TabBar.jsx'
import styles from './TopBar.module.css'

// 하단 탭이 없는 화면(단계 화면 · 투표 만들기 등)의 오른쪽 위 홈 아이콘. 누르면 홈(H1)으로 간다.
// onHome: 하던 값을 남기고 가야 하는 화면은 [나중에 하기]와 같은 처리를 넘긴다(PRD v5 7-0 "단계 화면에서 나가기").
export function HomeButton({ onHome }) {
  const navigate = useNavigate()
  return (
    <button type="button" className={styles.home} aria-label="홈으로" title="홈으로" onClick={onHome ?? (() => navigate('/home'))}>
      <TabIcon name="home" size={24} />
    </button>
  )
}
