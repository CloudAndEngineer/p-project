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
// tryOn: 입혀 보지 않은 코디에 [입혀 보기]를 둘지. 진행 중인 투표 화면은 끈다(이미 입힌 코디는 그 사진을 그대로 보인다)
export function CandidateStages({ candidates, look, size, letterOlive = false, tryOn = look != null }) {
  return (
    <div className={styles.cands} style={{ gridTemplateColumns: `repeat(${candidates.length || 2}, minmax(0, 1fr))` }}>
      {candidates.map((c) => (
        <div key={c.letter} className={`${styles.candStage} ${styles.photoCard}`}>
          <AvatarStage outfit={c.outfit} garments={c.garments} tryOn={tryOn} look={look} width="100%" height={size.height} radius={8} frame controls={false} alt={`${c.letter} 코디`} />
          <span className={`${styles.letter} ${letterOlive ? styles.letterOlive : ''}`}>{c.letter}</span>
        </div>
      ))}
    </div>
  )
}

// 받은 의견(친구의 한마디, 소유자만 본다). 머리 줄 = [받은 의견 n ··· 펼치기 ▾] + [↻](새로고침).
// 펼치면 한마디를 말풍선으로 페이지 스크롤에 이어 보여 준다. 새 한마디는 10초마다 자동으로 받는다.
export function FeedbackPanel({ notes, onRefresh, refreshing = false }) {
  const [open, setOpen] = useState(false)
  return (
    <section className={styles.feedback} aria-label="받은 의견">
      <div className={styles.fbCard}>
        <div className={styles.fbHeadRow}>
          <button type="button" className={styles.fbToggle} aria-expanded={open} aria-controls="fb-list" disabled={!notes.length} onClick={() => setOpen((v) => !v)}>
            <span>받은 의견</span>
            <span className={styles.fbCount}>{notes.length}</span>
            <span className={styles.fbChev}>{notes.length ? (open ? '접기 ▴' : '펼치기 ▾') : '아직 없어요'}</span>
          </button>
          {onRefresh && (
            <button type="button" className={styles.fbRefreshIcon} onClick={onRefresh} disabled={refreshing} aria-label="받은 의견 새로고침">
              <span aria-hidden="true" className={refreshing ? styles.spinning : ''}>↻</span>
            </button>
          )}
        </div>
        {open && notes.length > 0 && (
          <ul id="fb-list" className={styles.bubbles}>
            {notes.map((n) => (
              <li key={n.noteId} className={styles.bubble}>
                <p>{n.text}</p>
                <span>{sentAtText(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
