import { useEffect, useRef, useState } from 'react'
import { garmentText } from '../model/poll.js'
import { Button } from '../../../shared/ui/Button.jsx'
import styles from './result.module.css'

const ROUTE = '/__fitme/try-on'
const TYPES = ['image/jpeg', 'image/png']
const MAX_IMAGE = 4 * 1024 * 1024

const messages = {
  INVALID_IMAGE: 'JPG 또는 PNG 사진을 다시 골라 주세요.',
  TOO_LARGE: '사진 두 장을 각각 4MB 이하로 줄여 주세요.',
  BUSY: '다른 미리보기를 만들고 있어요. 잠시 후 다시 시도해 주세요.',
  NOT_CONFIGURED: '개발 서버에 FASHN 키를 설정해 주세요.',
  PROVIDER_AUTH: 'FASHN 인증에 실패했어요. 서버의 API 키를 확인해 주세요.',
  PROVIDER_CREDITS: 'FASHN 크레딧을 확인해 주세요.',
  TIMEOUT: '응답이 늦어졌어요. 잠시 후 다시 시도해 주세요.',
}

const toDataURL = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(file)
})

export function TryOnPreview({ garments, stageRef, standalone = false }) {
  const [open, setOpen] = useState(standalone)
  const [enabled, setEnabled] = useState(false)
  const [files, setFiles] = useState({})
  const [errors, setErrors] = useState({})
  const [consent, setConsent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [image, setImage] = useState('')
  const request = useRef(null)
  const [garmentId, setGarmentId] = useState('')
  const photographed = garments.filter((garment) => garment.imageUrl)
  const chosen = photographed.find((garment) => String(garment.garmentId) === garmentId)
  const usingClosetPhoto = Boolean(chosen)
  const ready = usingClosetPhoto || Boolean(files.person && files.garment)

  useEffect(() => {
    const controller = new AbortController()
    fetch(ROUTE, { signal: controller.signal })
      .then((response) => response.ok && response.json())
      .then((data) => setEnabled(Boolean(data?.enabled)))
      .catch(() => {})
    return () => {
      controller.abort()
      request.current?.abort()
    }
  }, [])

  const pick = (field, event) => {
    const file = event.target.files?.[0]
    const message = file && (!TYPES.includes(file.type) || file.size > MAX_IMAGE)
      ? '4MB 이하의 JPG 또는 PNG 사진을 골라 주세요.' : ''
    setFiles((last) => ({ ...last, [field]: message ? null : file }))
    setErrors((last) => ({ ...last, [field]: message }))
    setImage('')
    setError('')
    if (message) event.target.value = ''
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!enabled || !consent || !ready || request.current) return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    setImage('')
    try {
      let person, garment
      if (usingClosetPhoto) {
        person = stageRef.current?.querySelector('img')?.getAttribute('src')
        if (!/^data:image\/(jpeg|png);base64,/.test(person ?? '')) {
          setError('코디 아바타가 표시되면 다시 눌러 주세요.')
          return
        }
        const source = await fetch(chosen.imageUrl, { signal: controller.signal })
        if (!source.ok) throw new Error('garment-photo')
        const blob = await source.blob()
        if (!TYPES.includes(blob.type) || blob.size > MAX_IMAGE) {
          setError('등록된 옷 사진을 읽을 수 없어요. 옷장에 사진을 다시 등록해 주세요.')
          return
        }
        garment = await toDataURL(blob)
      } else {
        [person, garment] = await Promise.all([toDataURL(files.person), toDataURL(files.garment)])
      }
      const response = await fetch(ROUTE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ person, garment }),
        signal: controller.signal,
      })
      const result = await response.json()
      if (!response.ok || !result.image) {
        setError(messages[result.code] ?? '착장 이미지를 만들지 못했어요. 사진을 확인하고 다시 시도해 주세요.')
      } else {
        setImage(result.image)
      }
    } catch {
      if (!controller.signal.aborted) setError('미리보기에 연결하지 못했어요. 개발 서버를 확인하고 다시 시도해 주세요.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <section className={styles.tryOn} aria-label="실사 착장 미리보기">
      {!standalone && (
        <button type="button" className={styles.whyToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
          실사 착장 미리보기 <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      )}
      {open && (
        <form onSubmit={submit} className={styles.tryOnForm}>
          <p className={styles.note}>추천에 포함된 옷 사진 한 장을 골라 아바타에 입혀 볼 수 있어요.</p>
          {!enabled && <p className={styles.note}>사용하려면 개발 서버에 FASHN API 키를 설정해 주세요.</p>}
          <fieldset className={styles.tryOnInputs} disabled={!enabled || pending}>
            {photographed.length > 0 && (
              <label className={styles.tryOnField}>
                추천 코디에 있는 옷
                <select value={garmentId} onChange={(event) => {
                  setGarmentId(event.target.value)
                  setConsent(false)
                  setImage('')
                  setError('')
                }}>
                  <option value="">사진 직접 고르기</option>
                  {photographed.map((garment) => <option key={garment.garmentId} value={garment.garmentId}>{garmentText(garment)}</option>)}
                </select>
              </label>
            )}
            {!usingClosetPhoto && Object.entries({ person: '내 전신 사진', garment: '입혀 볼 옷 사진' }).map(([field, label]) => (
              <label key={field} className={styles.tryOnField}>
                {label}
                <input type="file" accept={TYPES.join(',')} onChange={(event) => pick(field, event)} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `try-on-${field}-error` : undefined} />
                {errors[field] && <span id={`try-on-${field}-error`} role="alert" className={styles.error}>{errors[field]}</span>}
              </label>
            ))}
            <label className={styles.tryOnConsent}>
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>[필수] {usingClosetPhoto ? '생성된 아바타와 등록한 옷 사진을 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.' : '고른 두 사진(내 전신 · 옷)을 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.'}</span>
            </label>
          </fieldset>
          <Button type="submit" loading={pending} inactive={!enabled || !consent || !ready}>
            {pending ? '착장 이미지 만드는 중' : '착장 이미지 만들기'}
          </Button>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          {image && <img className={styles.tryOnImage} src={image} alt="선택한 옷을 입혀 생성한 실사 미리보기" />}
        </form>
      )}
    </section>
  )
}
