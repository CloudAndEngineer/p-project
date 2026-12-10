import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import text from '../../../shared/ui/text.module.css'
import { avatarApi } from '../api/avatarApi.js'
import styles from './AvatarCreatePage.module.css'

const MIN_CREATING_MS = 1800

// 아바타가 없는 사용자: 기본 착장 아바타를 만든다 → 만드는 중 → 완료
export default function AvatarCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const [phase, setPhase] = useState('intro') // intro | creating | done

  const create = useMutation({
    mutationFn: async () => {
      const [result] = await Promise.all([avatarApi.createBase(), new Promise((r) => setTimeout(r, MIN_CREATING_MS))])
      return result
    },
    onMutate: () => setPhase('creating'),
    onSuccess: (avatar) => {
      queryClient.setQueryData(queryKeys.myAvatar, avatar)
      queryClient.setQueryData(queryKeys.me, (u) => (u ? { ...u, hasAvatar: true } : u))
      setPhase('done')
    },
    onError: () => setPhase('intro'),
  })

  if (phase === 'creating') {
    return (
      <Screen align="center" gap={16}>
        <AvatarStage outfit={BASE_OUTFIT} avatarWidth={78} width={180} height={270} dim={0.45} />
        <b role="status" className={styles.creatingTitle}>
          기본 착장 아바타를 만들고 있어요
        </b>
        <div className={styles.progress}>
          <div className={styles.progressBar} />
        </div>
      </Screen>
    )
  }

  if (phase === 'done') {
    return (
      <Screen gap={14} status>
        <div className={styles.doneBody}>
          <AvatarStage outfit={BASE_OUTFIT} avatarWidth={88} width={200} height={300} radius={22} />
          <h1 className={styles.doneTitle}>아바타가 준비됐어요</h1>
          <p className={text.lead}>
            기본 착장으로 시작해요.
            <br />
            옷을 등록하면 내 옷을 입혀 볼 수 있어요.
          </p>
        </div>
        <Spacer />
        <Button onClick={() => navigate('/sessions/new', { replace: true })}>세션 시작</Button>
      </Screen>
    )
  }

  return (
    <Screen gap={16}>
      <div className={styles.header}>
        <Logo />
        <span className={styles.user}>{me?.nickname || '핏미 회원'}님</span>
      </div>
      <div className={text.titleBlock}>
        <span className={styles.badge}>아바타가 아직 없어요</span>
        <h1 className={styles.title}>내 아바타 만들기</h1>
        <p className={styles.desc}>아바타가 있어야 옷을 입혀 볼 수 있어요. 기본 착장 아바타로 바로 시작해요.</p>
      </div>
      <AvatarStage outfit={BASE_OUTFIT} avatarWidth={74} height={250} dim={0.9} className={styles.preview} />
      {create.isError && (
        <p role="alert" className={styles.error}>
          아바타를 만들지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <Spacer />
      <Button onClick={() => create.mutate()}>기본 착장 아바타 만들기</Button>
    </Screen>
  )
}
