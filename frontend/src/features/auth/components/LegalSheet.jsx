import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { LEGAL_DOCS } from './legalDocs.js'
import styles from './LegalSheet.module.css'

export function LegalSheet({ doc, onClose }) {
  const { title, sections } = LEGAL_DOCS[doc]
  return (
    <Sheet title={title} subtitle="시행일 2026년 12월 1일" onClose={onClose}>
      {sections.map((s) => (
        <div key={s.h} className={styles.section}>
          <b className={styles.heading}>{s.h}</b>
          <p className={styles.text}>{s.p}</p>
        </div>
      ))}
    </Sheet>
  )
}
