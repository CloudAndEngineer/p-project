import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useLogout, useMe } from '../../../shared/api/useMe.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { sessionApi } from '../api/sessionApi.js'
import styles from './SessionStartPage.module.css'

const PURPOSES = [
  { value: 'RECOMMEND', label: '코디 추천', desc: '상황과 날씨에 맞는 코디를 추천받아요' },
  { value: 'PURCHASE', label: '구매 고민', desc: '살까 고민되는 옷을 내 옷과 입혀 봐요' },
]

export default function SessionStartPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data: me } = useMe()
  const [purpose, setPurpose] = useState(null)
  const picked = PURPOSES.find((p) => p.value === purpose)

  const start = useMutation({
    mutationFn: () => sessionApi.create(purpose),
    // 코디 추천은 코디 준비 화면으로, 구매 고민은 구매 후보 등록 화면으로 간다.
    onSuccess: (session) => navigate(`/sessions/${session.sessionId}/${purpose === 'RECOMMEND' ? 'input' : 'purchase'}`),
  })

  const logout = useLogout({
    onSuccess: () => {
      toast('로그아웃했어요')
      navigate('/', { replace: true })
    },
  })

  const { data: avatar } = useMyAvatar()
  const avatarSub = me?.garmentCount ? `저장된 아바타 · 옷장 ${me.garmentCount}벌` : '기본 착장 · 옷을 등록해 보세요'

  return (
    <Screen width="wide" gap={16}>
      <div className={styles.header}>
        <Logo />
        <span className={styles.account}>
          <b>{me?.nickname || '핏미 회원'}님</b>
          <button type="button" className={styles.logout} onClick={() => logout.mutate()} disabled={logout.isPending}>
            로그아웃
          </button>
        </span>
      </div>
      <div className={styles.titleBlock}>
        <span className={styles.eyebrow}>세션 시작</span>
        <h1 className={styles.title}>오늘은 무엇을 해 볼까요?</h1>
      </div>
      <div className={styles.avatarCard}>
        <div className={styles.avatarThumb}>
          <FitAvatar outfit={BASE_OUTFIT} look={lookFromAvatar(avatar)} width={26} />
        </div>
        <div className={styles.avatarText}>
          <b className={styles.avatarName}>내 아바타</b>
          <span className={styles.avatarSub}>{avatarSub}</span>
        </div>
        <Button variant="outline" size="small" className={styles.avatarEdit} onClick={() => navigate('/avatar/edit')}>
          바꾸기
        </Button>
      </div>
      <div className={styles.avatarCard}>
        <div className={styles.closetThumb} aria-hidden="true">👕</div>
        <div className={styles.avatarText}>
          <b className={styles.avatarName}>내 옷장</b>
          <span className={styles.avatarSub}>{me?.garmentCount ? `옷 ${me.garmentCount}벌 · 사진으로 더 넣을 수 있어요` : '옷 사진을 올려 옷장을 채워 보세요'}</span>
        </div>
        <Button variant="outline" size="small" className={styles.avatarEdit} onClick={() => navigate('/closet')}>
          열기
        </Button>
      </div>
      <div role="radiogroup" aria-label="세션 목적" className={styles.purposes}>
        {PURPOSES.map((p) => {
          const on = purpose === p.value
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={on}
              className={`${styles.purpose} ${on ? styles.purposeOn : ''}`}
              onClick={() => setPurpose(p.value)}
            >
              <b className={styles.purposeLabel}>{p.label}</b>
              <span className={styles.purposeDesc}>{p.desc}</span>
              {on && (
                <span aria-hidden="true" className={styles.check}>
                  ✓
                </span>
              )}
            </button>
          )
        })}
      </div>
      <Spacer />
      <Button inactive={!purpose} loading={start.isPending} onClick={() => start.mutate()} className={styles.start}>
        {picked ? `‘${picked.label}’ 시작하기` : '목적을 골라 주세요'}
      </Button>
    </Screen>
  )
}
