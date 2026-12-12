import { ErrorDot } from './TextField.jsx'
import styles from './Alert.module.css'

// tone: info(안내) · error(오류)
export function Alert({ tone = 'info', id, children }) {
  if (tone === 'error') {
    return (
      <div id={id} role="alert" className={styles.error}>
        <span className={styles.icon}>
          <ErrorDot size={17} />
        </span>
        <div className={styles.body}>{children}</div>
      </div>
    )
  }
  return (
    <div id={id} role="status" className={styles.info}>
      <span aria-hidden="true" className={styles.infoDot}>
        i
      </span>
      {children}
    </div>
  )
}
