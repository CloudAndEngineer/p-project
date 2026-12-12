import { useEffect, useRef } from 'react'
import { Button } from './Button.jsx'
import styles from './Sheet.module.css'

// 아래에서 올라오는 시트(약관, 날짜·지역 고르기 등). 열리면 닫기 버튼에 초점, 닫으면 연 요소로 초점을 돌려준다.
// footer를 주면 기본 "확인하고 닫기" 버튼 대신 그것을 아래에 둔다.
export function Sheet({ title, subtitle, onClose, footer, tall = false, children }) {
  const closeRef = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [onClose])
  return (
    <div className={styles.layer}>
      <div className={styles.backdrop} onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`${styles.sheet} ${tall ? styles.tall : ''}`}>
        <div className={styles.head}>
          <div className={styles.heading}>
            <b className={styles.title}>{title}</b>
            {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="닫기" className={styles.close}>
            ✕
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        <div className={styles.foot}>
          {footer ?? (
            <Button size="medium" onClick={onClose} className={styles.footButton}>
              확인하고 닫기
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
