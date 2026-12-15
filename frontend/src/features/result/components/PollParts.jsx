import { HomeButton } from '../../../shared/ui/HomeButton.jsx'
import { useState } from 'react'
import { sentAtText } from '../../../shared/model/poll.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import styles from './result.module.css'

export function TitleRow({ onBack, backLabel, children }) {
  return (
    <div className={styles.titleRow}>
      <button type="button" className={styles.back} onClick={onBack} aria-label={backLabel}>
        ‹
      </button>
      <h1 className={styles.title}>{children}</h1>
      <span className={styles.titleHome}>
        <HomeButton />
      </span>
    </div>
  )
}

// 후보 착장 판 여러 개(진행 중 · 투표 준비 미리보기)
export function CandidateStages({ candidates, look, size, letterOlive = false }) {
  return (
    <div className={styles.cands} style={{ gridTemplateColumns: `repeat(${candidates.length || 2}, minmax(0, 1fr))` }}>
      {candidates.map((c) => (
        <div key={c.letter} className={`${styles.candStage} ${styles.photoCard}`}>
          <AvatarStage outfit={c.outfit} look={look} width="100%" height={size.height} radius={8} frame controls={false} alt={`${c.letter} 코디`} />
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

