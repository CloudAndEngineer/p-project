import { Link, useLocation } from 'react-router-dom'
import { useMe } from '../api/useMe.js'
import styles from './TabBar.module.css'

// 로그인 뒤 화면의 하단 탭(홈 · 코디 · 옷장 · 내 아바타, 운영자 계정이면 관리자 기능까지 5칸). 지금 화면이 속한 탭을 주소로 정한다(홈 카드로 들어와도, 주소를 직접 쳐도, 새로고침해도 같다).
//  - 코디: 코디 탭 · 추천 단계 · 결과 · 내 투표 상세   - 옷장: 옷장 · 옷 등록 · 구매 후보 비교
//  - 내 아바타: 아바타 보기 · 수정                       - 친구가 여는 투표 링크(/s/…)와 로그인 · 온보딩에는 두지 않는다.
const ICON = {
  home: <path d="M3.5 10.6 12 3.5l8.5 7.1v8.8a1.3 1.3 0 0 1-1.3 1.3h-4.3v-6.1H9.1v6.1H4.8a1.3 1.3 0 0 1-1.3-1.3z" />,
  coordi: (
    <>
      <path d="m8.2 4-5 3.4 2 4 2-.9v9.4h9.6v-9.4l2 .9 2-4-5-3.4c-.8 1.2-2.2 1.9-3.8 1.9S9 5.2 8.2 4Z" />
      <path d="M10.1 13.5l1.3 1.3 2.6-2.7" />
    </>
  ),
  closet: (
    <>
      <rect x="4.2" y="3.7" width="15.6" height="15.7" rx="1.5" />
      <path d="M12 3.7v15.7M9 10.4v2.8m6-2.8v2.8M6.8 19.4v1.9m10.4-1.9v1.9" />
    </>
  ),
  avatar: (
    <>
      <circle cx="12" cy="12" r="8.8" />
      <circle cx="12" cy="9.2" r="2.6" />
      <path d="M6.9 17.7c.8-2.2 2.8-3.5 5.1-3.5s4.3 1.3 5.1 3.5" />
    </>
  ),
  // 관리자 기능(A-1): 막대 그래프
  admin: (
    <>
      <path d="M4 20.2h16" />
      <rect x="5.6" y="12.4" width="3.2" height="5.4" rx=".6" />
      <rect x="10.4" y="8.2" width="3.2" height="9.6" rx=".6" />
      <rect x="15.2" y="4.4" width="3.2" height="13.4" rx=".6" />
    </>
  ),
  // 옷 등록 방법 카드(촬영 · 갤러리 · 빠르게 넣기)
  camera: (
    <>
      <path d="M4 8.6A1.6 1.6 0 0 1 5.6 7h2.2l1.5-2.2h5.4L16.2 7h2.2A1.6 1.6 0 0 1 20 8.6v9a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 17.6z" />
      <circle cx="12" cy="12.9" r="3.3" />
    </>
  ),
  gallery: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.8" />
      <circle cx="9" cy="9.8" r="1.5" />
      <path d="m4.6 17.2 4.6-4.6 3.4 3.4 2.4-2.4 4.4 4.4" />
    </>
  ),
  bolt: (
    <path d="M13.2 3.2 5.6 13.4h6l-.8 7.4 7.6-10.2h-6z" />
  ),
}

const SELECTED_ICON = {
  home: <path d="M2.7 10.4 11.1 3.3a1.4 1.4 0 0 1 1.8 0l8.4 7.1v8.9a2 2 0 0 1-2 2h-4.8v-6.4h-5v6.4H4.7a2 2 0 0 1-2-2z" />,
  coordi: <path fillRule="evenodd" d="M8.4 3.2 2.6 7.1a1 1 0 0 0-.3 1.2l1.8 3.6a1 1 0 0 0 1.3.5l1.1-.5V19a1.8 1.8 0 0 0 1.8 1.8h7.4a1.8 1.8 0 0 0 1.8-1.8v-7.1l1.1.5a1 1 0 0 0 1.3-.5l1.8-3.6a1 1 0 0 0-.3-1.2l-5.8-3.9c-.9 1.4-2.2 2.1-3.6 2.1s-2.7-.7-3.6-2.1Zm5.2 8.8-2.1 2.1-1.1-1.1a.8.8 0 0 0-1.1 1.1l1.7 1.7a.8.8 0 0 0 1.1 0l2.6-2.7a.8.8 0 0 0-1.1-1.1Z" />,
  closet: <path fillRule="evenodd" d="M5.6 3h12.8a2.2 2.2 0 0 1 2.2 2.2V18c0 1.1-.7 2-1.7 2.2v1.1h-1.7v-1.1H6.8v1.1H5.1v-1.1A2.2 2.2 0 0 1 3.4 18V5.2A2.2 2.2 0 0 1 5.6 3Zm5.7 2v13.3h1.4V5zm-2.9 5v3.6H9.9V10zm5.7 0v3.6h1.5V10z" />,
  avatar: <path fillRule="evenodd" d="M12 2.3a9.7 9.7 0 1 0 0 19.4 9.7 9.7 0 0 0 0-19.4Zm0 3.9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 7.6c-2.4 0-4.5 1.5-5.4 3.5a7.6 7.6 0 0 0 10.8 0 6 6 0 0 0-5.4-3.5Z" />,
}

const TABS = [
  { to: '/home', label: '홈', icon: 'home' },
  { to: '/coordi', label: '코디', icon: 'coordi' },
  { to: '/closet', label: '옷장', icon: 'closet' },
  { to: '/avatar', label: '내 아바타', icon: 'avatar' },
  // 관리자 화면 바로 가기. 운영자(role ADMIN)로 로그인했을 때만 보인다(2026-12-18 변경, PRD 7-0). 일반 사용자는 4칸
  { to: '/admin', label: '관리자 기능', icon: 'admin', adminOnly: true },
]

// 탭과 같은 선 아이콘(홈 카드 · 옷 등록 카드에서 재사용). name: home · closet · coordi · avatar · camera · gallery · bolt
export function TabIcon({ name, size = 24, className = '', selected = false }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`${selected ? styles.solidIcon : styles.icon} ${className}`}>
      {selected ? (SELECTED_ICON[name] ?? ICON[name]) : ICON[name]}
    </svg>
  )
}

function tabOf(pathname) {
  if (pathname.startsWith('/home')) return '/home'
  if (pathname.startsWith('/closet') || /^\/sessions\/[^/]+\/purchase/.test(pathname)) return '/closet'
  if (pathname.startsWith('/coordi') || pathname.startsWith('/sessions')) return '/coordi'
  if (pathname.startsWith('/avatar')) return '/avatar'
  if (pathname.startsWith('/admin')) return '/admin'
  return null
}

// 단계 화면에는 탭이 없으므로(PRD v5 7-0) 떠날 때 묻는 확인 창도 두지 않는다.
export function TabBar() {
  const { pathname } = useLocation()
  const active = tabOf(pathname)
  const { data: me } = useMe()
  const tabs = TABS.filter((t) => !t.adminOnly || me?.role === 'ADMIN')
  return (
    <nav className={styles.bar} aria-label="주요 메뉴">
      <div className={styles.inner}>
        {tabs.map((t) => (
          <Link key={t.to} to={t.to} aria-current={active === t.to ? 'page' : undefined} className={`${styles.tab} ${active === t.to ? styles.on : ''}`}>
            <TabIcon name={t.icon} selected={active === t.to} className={styles.navIcon} />
            <span className={styles.label}>{t.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}
