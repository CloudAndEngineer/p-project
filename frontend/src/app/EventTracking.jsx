import { useEffect } from 'react'
import { setEventUser } from '../shared/api/eventLog.js'
import { useMe } from '../shared/api/useMe.js'
import { useRouteScreenTracking } from '../shared/api/useScreen.js'

// 이벤트 로그 공통 값(F-13): 로그인한 사용자 ID와, 주소로 정해지는 화면의 screen_viewed
export function EventTracking() {
  const { data: me } = useMe()
  useEffect(() => {
    setEventUser(me?.userId ?? null)
  }, [me?.userId])
  useRouteScreenTracking()
  return null
}
