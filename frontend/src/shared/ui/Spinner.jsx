import styles from './Spinner.module.css'

export function Spinner({ size = 'small' }) {
  return <span aria-hidden="true" className={size === 'large' ? styles.large : styles.small} />
}
