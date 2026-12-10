import { Logo } from './Logo.jsx'
import styles from './StatusHeader.module.css'

// 결과 안내 화면 머리: 로고 · 둥근 아이콘 · 제목 · 설명
// icon: mail(편지) · done(체크) · warn(느낌표)
export function StatusHeader({ icon, title, titleRole, withLogo = true, logoTop = true, children }) {
  return (
    <>
      {withLogo && <Logo className={logoTop ? styles.logo : ''} />}
      <div aria-hidden="true" className={`${styles.icon} ${styles[icon]}`}>
        {icon === 'mail' && <MailGlyph />}
        {icon === 'done' && '✓'}
        {icon === 'warn' && '!'}
      </div>
      <h1 role={titleRole} className={styles.title}>
        {title}
      </h1>
      {children}
    </>
  )
}

function MailGlyph() {
  return (
    <div className={styles.envelope}>
      <div className={styles.flap} />
    </div>
  )
}

// "받는 주소" 같은 한 줄 정보 상자
export function InfoBox({ label, value }) {
  return (
    <div className={styles.infoBox}>
      <span className={styles.infoLabel}>{label}</span>
      <b className={styles.infoValue}>{value}</b>
    </div>
  )
}
