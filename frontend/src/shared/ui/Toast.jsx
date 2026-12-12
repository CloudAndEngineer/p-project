import { useCallback, useRef, useState } from 'react'
import { ToastContext } from './toastContext.js'
import styles from './Toast.module.css'

export function ToastProvider({ children }) {
  const [message, setMessage] = useState('')
  const timer = useRef(null)
  const show = useCallback((text) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 2400)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className={styles.region}>
        {message && (
          <div className={styles.toast}>
            <span aria-hidden="true" className={styles.check}>
              ✓
            </span>
            {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
