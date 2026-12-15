import { Spinner } from './Spinner.jsx'
import styles from './Button.module.css'

// variant: primary(올리브 채움) · outline(테두리) · ghost(밑줄 링크 모양) · plain(옅은 글자)
// loading이면 스피너와 함께 누를 수 없고, inactive면 회색으로 눌러도 안 되는 상태를 보여 준다.
export function Button({ variant = 'primary', size = 'large', loading = false, inactive = false, className = '', children, disabled = false, ...rest }) {
  const classes = [styles.button, styles[variant], styles[size], loading ? styles.loading : '', inactive ? styles.inactive : '', className].join(' ')
  return (
    <button type="button" className={classes} disabled={loading || inactive || disabled} aria-busy={loading || undefined} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  )
}
