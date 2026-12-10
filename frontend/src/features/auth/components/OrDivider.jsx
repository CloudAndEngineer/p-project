import styles from './OrDivider.module.css'

export function OrDivider() {
  return (
    <div className={styles.row}>
      <span className={styles.line} />
      또는
      <span className={styles.line} />
    </div>
  )
}
