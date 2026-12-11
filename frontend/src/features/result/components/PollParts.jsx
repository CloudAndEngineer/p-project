import { useEffect, useRef, useState } from 'react'
import { sentAtText } from '../../../shared/model/poll.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import styles from './result.module.css'

export function TitleRow({ onBack, backLabel, children }) {
  return (
    <div className={styles.titleRow}>
      <button type="button" className={styles.back} onClick={onBack} aria-label={backLabel}>
        ‹
      </button>
      <h1 className={styles.title}>{children}</h1>
    </div>
  )
}

// 후보 착장 판 여러 개(진행 중 · 투표 준비 미리보기)
export function CandidateStages({ candidates, look, size, letterOlive = false }) {
  return (
    <div className={styles.cands} style={{ gridTemplateColumns: `repeat(${candidates.length || 2}, minmax(0, 1fr))` }}>
      {candidates.map((c) => (
        <div key={c.letter} className={styles.candStage} style={{ height: size.height }}>
          <div>
            <FitAvatar outfit={c.outfit} look={look} width={size.width} alt={`${c.letter} 코디`} />
          </div>
          <span className={`${styles.letter} ${letterOlive ? styles.letterOlive : ''}`}>{c.letter}</span>
        </div>
      ))}
    </div>
  )
}

// 받은 의견(친구의 한마디). 접혀 있으면 최근 하나만 한 줄로 보여 준다. 펼치면 최근 2개, 더 보기로 전부.
export function FeedbackPanel({ notes }) {
  const [open, setOpen] = useState(false)
  const [all, setAll] = useState(false)
  const shown = all ? notes : notes.slice(0, 2)
  return (
    <section className={styles.feedback} aria-label="받은 의견">
      <div className={styles.fbCard}>
        <button type="button" className={styles.fbToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span>받은 의견</span>
          <span className={styles.fbCount}>{notes.length}</span>
          <span className={styles.fbChev}>{open ? '접기 ▴' : '펼치기 ▾'}</span>
        </button>
        {!open && notes.length > 0 && <div className={styles.fbPeek}>최근 · {notes[0].text}</div>}
        {open && (
          <div className={styles.fbList}>
            {shown.map((n) => (
              <div key={n.noteId} className={styles.fbItem}>
                {n.text}
                <span>{sentAtText(n.createdAt)}</span>
              </div>
            ))}
            {!notes.length && <span className={styles.fbEmpty}>아직 받은 의견이 없어요.</span>}
            {notes.length > 2 && (
              <button type="button" className={styles.fbMore} onClick={() => setAll((v) => !v)}>
                {all ? '최근 2개만 보기' : `${notes.length - 2}개 더 보기`}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

// 되돌릴 수 없는 동작 확인(지금 마감)
export function ConfirmDialog({ title, body, confirmLabel, loading, onCancel, onConfirm }) {
  const cancelRef = useRef(null)
  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div className={styles.backdrop}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body" className={styles.dialog}>
        <div className={styles.dialogText}>
          <b id="confirm-title">{title}</b>
          <span id="confirm-body">{body}</span>
        </div>
        <div className={styles.dialogButtons}>
          <Button ref={cancelRef} variant="neutral" size="small" onClick={onCancel}>
            취소
          </Button>
          <Button size="small" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
