import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { mockMailbox } from '../shared/api/mock/mockServer.js'
import styles from './MockMailbox.module.css'

const KIND_LABEL = { verify: '가입 인증', reset: '비밀번호 재설정' }

// 개발용(가짜 API일 때만): 보낸 메일의 링크를 열어 볼 수 있는 상자. 서비스 화면에는 나오지 않는다.
export function MockMailbox() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [mails, setMails] = useState(() => mockMailbox.list())

  useEffect(() => {
    const refresh = () => setMails(mockMailbox.list())
    window.addEventListener('fitme-mock-db', refresh)
    return () => window.removeEventListener('fitme-mock-db', refresh)
  }, [])

  const openLink = (mail, expired) => {
    if (expired) mockMailbox.expire(mail)
    queryClient.removeQueries({ queryKey: ['resetToken'] })
    setOpen(false)
    navigate(mail.link)
  }

  return (
    <aside aria-label="개발용 메일함" className={styles.box}>
      <button type="button" className={styles.toggle} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        개발용 메일함 {mails.length ? `(${mails.length})` : ''}
      </button>
      {open && (
        <div className={styles.body}>
          <p className={styles.note}>가짜 API가 보낸 메일이에요. 테스트 계정 minji@fitme.app / fitme2026</p>
          {mails.length === 0 && <p className={styles.note}>아직 보낸 메일이 없어요.</p>}
          {mails.map((m) => (
            <div key={m.id} className={styles.mail}>
              <b>{KIND_LABEL[m.kind]}</b> · {m.to}
              <div className={styles.actions}>
                <button type="button" onClick={() => openLink(m, false)}>
                  링크 열기
                </button>
                <button type="button" onClick={() => openLink(m, true)}>
                  만료된 링크로 열기
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className={styles.reset}
            onClick={() => {
              mockMailbox.reset()
              queryClient.clear()
              navigate('/')
            }}
          >
            가짜 데이터 처음으로
          </button>
        </div>
      )}
    </aside>
  )
}
