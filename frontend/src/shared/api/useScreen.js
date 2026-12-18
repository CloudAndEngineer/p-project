import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { trackScreen } from './eventLog.js'

// 화면 ID(PRD v5 7장, 팀 UI 설계 문서 기준). 주소 하나가 여러 단계를 보여 주는 화면(아바타 1-1~1-10,
// 옷 등록 R0~R5 · Q1 · Q2, 코디 준비 ① · ②, 코디 탭)은 null을 돌려주고, 그 화면이 useScreenView(단계 ID)를 부른다.
export function screenIdOfPath(pathname) {
  if (pathname === '/') return 'entry'
  if (pathname === '/example') return 'entry-example'
  if (pathname === '/login') return 'login'
  if (pathname.startsWith('/signup') || pathname === '/verify') return 'signup'
  if (pathname.startsWith('/password')) return 'password'
  if (pathname === '/home') return 'H1'
  if (pathname === '/polls') return 'poll-list'
  if (pathname === '/avatar') return 'H2'
  if (pathname === '/closet') return 'R6'
  if (pathname === '/admin') return 'A-1'
  if (pathname.startsWith('/s/')) return 'vote'
  if (/^\/sessions\/[^/]+\/result$/.test(pathname)) return 'C3'
  if (/^\/sessions\/[^/]+\/poll\/new$/.test(pathname)) return 'poll-new'
  if (/^\/sessions\/[^/]+\/poll$/.test(pathname)) return 'poll'
  return null
}

// 앱 전체에서 한 번: 주소가 바뀌면 화면 ID가 정해진 화면의 screen_viewed를 남긴다.
export function useRouteScreenTracking() {
  const { pathname } = useLocation()
  useEffect(() => {
    trackScreen(screenIdOfPath(pathname))
  }, [pathname])
}

// 단계 화면: 단계가 바뀔 때마다 그 단계의 화면 ID로 screen_viewed를 남긴다. 예) useScreenView(`1-${n}`)
// mode: 같은 화면을 다른 목적으로 열 때 남기는 값. 아바타 다시 만들기는 'edit'(처음 만들기 퍼널에서 뺀다)
export function useScreenView(id, mode) {
  useEffect(() => {
    trackScreen(id, mode ? { mode } : undefined)
  }, [id, mode])
}
