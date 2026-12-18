import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { fetchMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import styles from './AvatarCheckPage.module.css'

const MIN_SHOW_MS = 1300

// 로그인 직후: 아바타가 있으면 홈, 없으면 아바타 만들기(온보딩)로 보낸다.
export default function AvatarCheckPage() {
  const navigate = useNavigate()
  const { data: me } = useMe()
  const avatar = useQuery({
    queryKey: queryKeys.myAvatar,
    queryFn: async () => {
      const [avatar] = await Promise.all([fetchMyAvatar(), new Promise((r) => setTimeout(r, MIN_SHOW_MS))])
      return avatar
    },
    retry: false,
  })

  useEffect(() => {
    if (avatar.isSuccess) navigate(avatar.data ? '/home' : '/avatar/new', { replace: true })
  }, [avatar.isSuccess, avatar.data, navigate])

  return (
    <Screen align="center" gap={14}>
      <Spinner size="large" />
      <b className={styles.greeting}>{me?.nickname?.trim() ? `${me.nickname.trim()}님, 반가워요` : '반가워요'}</b>
      <span role="status" className={styles.status}>
        {avatar.isError ? '아바타를 확인하지 못했어요. 새로고침해 주세요.' : '내 아바타를 확인하고 있어요…'}
      </span>
    </Screen>
  )
}
