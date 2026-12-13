import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLogout, useMe } from '../../../shared/api/useMe.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import styles from './MyAvatarPage.module.css'

const updatedText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일에 저장`
}

// 헤더 오른쪽 계정 메뉴: 닉네임(없으면 "계정") 버튼 → [로그아웃]. 바깥을 누르거나 Esc로 닫는다.
function AccountMenu({ nickname, onLogout, busy }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const button = useRef(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    box.current?.querySelector('[role=menuitem]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div className={styles.account} ref={box}>
      <button ref={button} type="button" className={styles.accountButton} aria-haspopup="menu" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20.4a7.2 7.2 0 0 1 14.4 0" /></svg>
        {nickname ? `${nickname}님` : '계정'}
        <span className={styles.caret} aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id="account-menu" role="menu" className={styles.menu} aria-label="계정 메뉴">
          <button type="button" role="menuitem" className={styles.menuItem} onClick={onLogout} disabled={busy}>
            {busy ? '로그아웃 중…' : '로그아웃'}
          </button>
        </div>
      )}
    </div>
  )
}

// 내 아바타 탭: 전신 미리보기 + 바로 아래 같은 너비의 [아바타 수정]. 수정은 기존 편집 흐름(/avatar/edit)을 쓰고, 저장하면 여기로 돌아온다.
export default function MyAvatarPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data: me } = useMe()
  const avatar = useMyAvatar()
  const logout = useLogout({
    onSuccess: () => {
      toast('로그아웃했어요')
      navigate('/', { replace: true })
    },
  })

  let body
  if (avatar.isPending) {
    body = (
      <div className={styles.center} role="status">
        <Spinner size="large" />
        내 아바타를 불러오고 있어요…
      </div>
    )
  } else if (avatar.isError) {
    body = (
      <div className={styles.center}>
        <p role="alert">아바타를 불러오지 못했어요.</p>
        <Button variant="outline" size="medium" onClick={() => avatar.refetch()}>
          다시 시도
        </Button>
      </div>
    )
  } else if (!avatar.data) {
    body = (
      <div className={styles.preview}>
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(null)} avatarWidth={90} width="100%" height={320} dim={0.35} alt="아직 만들지 않은 아바타" />
        <div className={styles.empty}>
          <b>아직 내 아바타가 없어요</b>
          <span className={styles.sub}>얼굴형 · 헤어 · 체형을 골라 나를 닮은 아바타를 만들어요</span>
        </div>
        <Button onClick={() => navigate('/avatar/new')}>아바타 만들기</Button>
      </div>
    )
  } else {
    body = (
      <div className={styles.preview}>
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(avatar.data)} avatarWidth={96} width="100%" className={styles.stage} alt="저장된 내 전신 아바타" />
        <Button onClick={() => navigate('/avatar/edit')}>아바타 수정</Button>
        {avatar.data.updatedAt && <span className={styles.sub}>{updatedText(avatar.data.updatedAt)}</span>}
      </div>
    )
  }

  return (
    <Screen width="wide" gap={14} tabs>
      <div className={styles.head}>
        <h1 className={styles.title}>내 아바타</h1>
        <AccountMenu nickname={me?.nickname?.trim()} onLogout={() => logout.mutate()} busy={logout.isPending} />
      </div>
      {body}
    </Screen>
  )
}
