import styles from './Logo.module.css'

export function Logo({ size = 20, className = '' }) {
  return (
    <span className={`${styles.logo} ${className}`} style={{ fontSize: size }}>
      Fit<span className={styles.accent}>Me</span>
    </span>
  )
}
