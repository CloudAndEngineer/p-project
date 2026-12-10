import { useState } from 'react'
import styles from './TextField.module.css'

// 라벨 + 입력란 + 안내/오류 문구. password면 [보기]/[숨기기] 버튼이 붙는다.
// below: 입력란과 문구 사이에 넣을 요소(예: 비밀번호 찾기 링크)
// error: 문구를 보여 주는 오류 · invalid: 문구 없이 테두리만 빨갛게(아래 공통 오류 상자가 설명할 때)
export function TextField({ id, label, error, invalid = false, hint, password = false, ref, describedBy, below, ...inputProps }) {
  const [shown, setShown] = useState(false)
  const msgId = `${id}-msg`
  const isInvalid = Boolean(error) || invalid
  const message = error || hint
  const type = password ? (shown ? 'text' : 'password') : inputProps.type
  const describers = [message ? msgId : null, describedBy].filter(Boolean).join(' ') || undefined
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.inputWrap}>
        <input
          {...inputProps}
          ref={ref}
          id={id}
          type={type}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describers}
          className={`${styles.input} ${isInvalid ? styles.invalid : ''} ${password ? styles.withToggle : ''}`}
        />
        {password && (
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? '비밀번호 숨기기' : '비밀번호 보기'}
            aria-pressed={shown}
          >
            {shown ? '숨기기' : '보기'}
          </button>
        )}
      </div>
      {below}
      {message && (
        <span id={msgId} role={error ? 'alert' : undefined} className={error ? styles.error : styles.hint}>
          {error && <ErrorDot />}
          {message}
        </span>
      )}
    </div>
  )
}

export function ErrorDot({ size = 15 }) {
  return (
    <span aria-hidden="true" className={styles.dot} style={{ width: size, height: size, fontSize: size - 5 }}>
      !
    </span>
  )
}
