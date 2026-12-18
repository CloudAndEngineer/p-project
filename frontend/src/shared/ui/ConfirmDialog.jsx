import { useEffect, useRef } from 'react'
import { Button } from './Button.jsx'
import styles from './ConfirmDialog.module.css'

// FitMe 공통 확인 모달: 어두운 반투명 배경 위 아이보리 패널.
// cancel = 머무르는 쪽(Esc · 처음 초점), confirm = 진행하는 쪽.
//  - 되돌릴 수 없는 동작(투표 마감): cancel "취소"(보조) · confirm "마감하기"(기본)
//  - 등록 그만두기: cancel "계속 등록하기"(기본) · confirm "저장 없이 나가기"(보조), stacked로 위아래 배치
// 초점은 모달 안에서만 돈다(Tab · Shift+Tab).
export function ConfirmDialog({ title, body, cancelLabel = '취소', confirmLabel, onCancel, onConfirm, loading = false, cancelVariant = 'neutral', confirmVariant = 'primary', stacked = false }) {
  const panel = useRef(null)
  const cancelRef = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    cancelRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      } else if (e.key === 'Tab') {
        const items = [...panel.current.querySelectorAll('button:not([disabled])')]
        if (!items.length) return
        const first = items[0], last = items.at(-1)
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (opener?.isConnected) opener.focus?.()
    }
  }, [onCancel])
  const cancel = <Button key="cancel" ref={cancelRef} variant={cancelVariant} size={stacked ? 'medium' : 'small'} onClick={onCancel}>{cancelLabel}</Button>
  const confirm = <Button key="confirm" variant={confirmVariant} size={stacked ? 'medium' : 'small'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
  return (
    <div className={styles.backdrop}>
      <div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body" className={styles.dialog}>
        <div className={styles.text}>
          <b id="confirm-title">{title}</b>
          <span id="confirm-body">{body}</span>
        </div>
        <div className={stacked ? styles.stacked : styles.buttons}>{[cancel, confirm]}</div>
      </div>
    </div>
  )
}
