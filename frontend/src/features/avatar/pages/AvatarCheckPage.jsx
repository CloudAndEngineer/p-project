import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { avatarApi } from '../api/avatarApi.js'
import styles from './AvatarCheckPage.module.css'

const MIN_SHOW_MS = 1300

// 로그인 직후: 아바타가 있으면 세션 시작, 없으면 아바타 만들기로 보낸다.
export default function AvatarCheckPage() {
  const navigate = useNavigate()
  const { data: me } = useMe()
  const avatar = useQuery({
    queryKey: queryKeys.myAvatar,
    queryFn: async () => {
      const [result] = await Promise.allSettled([avatarApi.get(), new Promise((r) => setTimeout(r, MIN_SHOW_MS))])
      if (result.status === 'fulfilled') return result.value
      if (result.reason?.code === 'NOT_FOUND') return null
      throw result.reason
    },
    retry: false,
  })

  useEffect(() => {
    if (avatar.isSuccess) navigate(avatar.data ? '/sessions/new' : '/avatar/new', { replace: true })
  }, [avatar.isSuccess, avatar.data, navigate])

  return (
    <Screen align="center" gap={14}>
      <Spinner size="large" />
      <b className={styles.greeting}>{me?.nickname || '핏미 회원'}님, 반가워요</b>
      <span role="status" className={styles.status}>
        {avatar.isError ? '아바타를 확인하지 못했어요. 새로고침해 주세요.' : '내 아바타를 확인하고 있어요…'}
      </span>
    </Screen>
  )
}
