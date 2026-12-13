import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from './ConfirmDialog.jsx'
import { activeLeaveGuard } from './leaveGuard.js'
import styles from './TabBar.module.css'

// 로그인 뒤 화면의 하단 탭. 지금 화면이 속한 탭을 주소로 정한다(홈 카드로 들어와도, 주소를 직접 쳐도, 새로고침해도 같다).
//  - 코디: 코디 탭 · 추천 단계 · 결과 · 내 투표 상세   - 옷장: 옷장 · 옷 등록 · 구매 후보 비교
//  - 내 아바타: 아바타 보기 · 수정                       - 친구가 여는 투표 링크(/s/…)와 로그인 · 온보딩에는 두지 않는다.
const ICON = {
  home: (
    <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
  ),
  closet: (
    <>
      <path d="M12 7.2V6.6a1.9 1.9 0 1 1 1.9 1.9" />
      <path d="M12 8.4 3.6 14.6a1.3 1.3 0 0 0 .8 2.4h15.2a1.3 1.3 0 0 0 .8-2.4z" />
    </>
  ),
  coordi: (
    <path d="M9 4h6l1.2 1.6L21 7.6l-1.6 4-2.4-.8V20H7v-9.2l-2.4.8L3 7.6l4.8-2z" />
  ),
  avatar: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.8 20.4a7.2 7.2 0 0 1 14.4 0" />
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

const TABS = [
  { to: '/home', label: '홈', icon: 'home' },
  { to: '/closet', label: '옷장', icon: 'closet' },
  { to: '/coordi', label: '코디', icon: 'coordi' },
  { to: '/avatar', label: '내 아바타', icon: 'avatar' },
]

// 탭과 같은 선 아이콘(홈 카드 · 옷 등록 카드에서 재사용). name: home · closet · coordi · avatar · camera · gallery · bolt
export function TabIcon({ name, size = 24, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`${styles.icon} ${className}`}>
      {ICON[name]}
    </svg>
  )
}

function tabOf(pathname) {
  if (pathname.startsWith('/home')) return '/home'
  if (pathname.startsWith('/closet') || /^\/sessions\/[^/]+\/purchase/.test(pathname)) return '/closet'
  if (pathname.startsWith('/coordi') || pathname.startsWith('/sessions')) return '/coordi'
  if (pathname.startsWith('/avatar')) return '/avatar'
  return null
}

export function TabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = tabOf(pathname)
  // 저장하지 않은 입력이 있으면 바로 옮기지 않고 확인 모달을 연다. 모달이 열린 동안 화면 · 활성 탭은 그대로다.
  const [pending, setPending] = useState(null) // { to, guard }
  const onTab = (e, to) => {
    if (pathname === to) return
    const guard = activeLeaveGuard()
    if (!guard) return
    e.preventDefault()
    setPending({ to, guard })
  }
  return (
    <>
    <nav className={styles.bar} aria-label="주요 메뉴">
      <div className={styles.inner}>
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} aria-current={active === t.to ? 'page' : undefined} className={`${styles.tab} ${active === t.to ? styles.on : ''}`}
            onClick={(e) => onTab(e, t.to)}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className={styles.icon}>
              {ICON[t.icon]}
            </svg>
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
    </nav>
    {pending && (
      <ConfirmDialog
        title={pending.guard.title}
        body={pending.guard.body}
        cancelLabel={pending.guard.stay}
        cancelVariant="primary"
        confirmLabel={pending.guard.leave}
        confirmVariant="outline"
        stacked
        onCancel={() => setPending(null)}
        onConfirm={() => {
          // 이번 입력은 화면이 닫히면서 정리된다(저장하지 않은 사진 주소도 화면이 지운다)
          const { to } = pending
          setPending(null)
          navigate(to)
        }}
      />
    )}
    </>
  )
}
