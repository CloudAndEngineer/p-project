import { useState } from 'react'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { COLORS, decisionLabel, FORMALITY, garmentName, outfitOf, pieceOf, SEASONS, SLOTS, TYPES, typeOf } from '../model/garment.js'
import { PhotoError, shrinkPhoto } from '../model/photo.js'
import styles from './purchase.module.css'

const STEPS = ['후보 등록', '확인', '비교']

export function PurchaseProgress({ current }) {
  return (
    <ol className={styles.progress} aria-label={`구매 고민 ${current + 1}/3`}>
      {STEPS.map((s, i) => (
        <li
          key={s}
          className={`${styles.progressStep} ${i < current ? styles.progressDone : ''} ${i === current ? styles.progressCurrent : ''}`}
          aria-current={i === current ? 'step' : undefined}
        >
          {i + 1} {s}
        </li>
      ))}
    </ol>
  )
}

const EMPTY_FORM = { image: null, productUrl: '', price: '', memo: '' }

// ① 후보 등록 (FR-41): 상품 사진은 필수, 링크 · 가격 · 메모는 선택. 링크는 저장만 한다(D-22).
export function RegisterStep({ candidates, onRegister, registering, serverErrors, onReopen, reopening }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [photoError, setPhotoError] = useState(null)
  const [reading, setReading] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 사진을 다시 골라도 바뀌게
    if (!file) return
    setPhotoError(null)
    setReading(true)
    try {
      const image = await shrinkPhoto(file)
      setForm((f) => ({ ...f, image }))
    } catch (err) {
      setPhotoError(err instanceof PhotoError ? err.message : '사진을 읽지 못했어요')
    } finally {
      setReading(false)
    }
  }

  const priceDigits = form.price.replace(/[^\d]/g, '')
  const linkBad = form.productUrl.trim() && !/^https?:\/\/\S+$/.test(form.productUrl.trim())
  const fieldErrors = serverErrors ?? {}
  const submit = () =>
    onRegister({
      image: form.image,
      productUrl: form.productUrl.trim() || null,
      priceKrw: priceDigits ? Number(priceDigits) : null,
      memo: form.memo.trim() || null,
    })

  return (
    <>
      <PurchaseProgress current={0} />
      <div className={styles.heading}>
        <h1 className={styles.title}>사고 싶은 옷을 올려 주세요</h1>
        <span className={styles.sub}>쇼핑몰 상품 사진이나 캡처도 괜찮아요. 내 아바타에 입혀 보고 가진 옷과 맞춰 볼게요.</span>
      </div>

      {form.image ? (
        <div className={styles.picked}>
          <img src={form.image} alt="고른 상품 사진" className={styles.pickedImg} />
          <div className={styles.pickedText}>
            <b>사진을 골랐어요</b>
            <span className={styles.hint}>배경은 지우고 옷 부분만 남겨요</span>
            <label className={styles.pill}>
              다른 사진
              <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className={styles.hidden} onChange={pick} />
            </label>
          </div>
        </div>
      ) : (
        <label className={styles.drop}>
          {reading ? <Spinner /> : <svg aria-hidden="true" className={styles.dropIcon} width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>}
          {reading ? '사진을 읽고 있어요…' : '상품 사진 고르기'}
          <span className={styles.dropSub}>옷 한 벌이 잘 보이는 사진 · 10MB까지</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className={styles.hidden} onChange={pick} aria-describedby="photo-error" />
        </label>
      )}
      {(photoError || fieldErrors.image) && (
        <p id="photo-error" role="alert" className={styles.error}>
          {photoError || fieldErrors.image}
        </p>
      )}

      <div className={styles.section}>
        <span className={styles.label}>
          상품 정보 <span className={styles.optional}>선택</span>
        </span>
        <label className={styles.fieldLabel}>
          상품 링크
          <input
            className={styles.input}
            inputMode="url"
            placeholder="https://"
            value={form.productUrl}
            onChange={set('productUrl')}
            aria-invalid={Boolean(linkBad || fieldErrors.productUrl) || undefined}
          />
          {(linkBad || fieldErrors.productUrl) && <span className={styles.error}>{fieldErrors.productUrl ?? 'http로 시작하는 주소를 넣어 주세요'}</span>}
        </label>
        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel}>
            가격(원)
            <input
              className={styles.input}
              inputMode="numeric"
              placeholder="39,000"
              value={priceDigits ? Number(priceDigits).toLocaleString('ko-KR') : ''}
              onChange={set('price')}
              maxLength={13}
              aria-invalid={Boolean(fieldErrors.priceKrw) || undefined}
            />
          </label>
        </div>
        <label className={styles.fieldLabel}>
          메모
          <textarea className={`${styles.input} ${styles.textarea}`} maxLength={200} placeholder="예) 세일 끝나기 전에 정하기" value={form.memo} onChange={set('memo')} />
        </label>
        <div className={styles.note}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" style={{ flex: 'none', marginTop: 2 }}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
          <span>링크만으로는 등록할 수 없어요. 링크는 저장만 하고 상품 정보를 가져오지 않아요. 구매 후보는 내 옷장과 따로 보관하고, 코디 추천에는 쓰지 않아요.</span>
        </div>
      </div>

      {candidates.length > 0 && (
        <div className={styles.section}>
          <span className={styles.label}>지난 구매 후보</span>
          <div className={styles.history}>
            {candidates.map((g) => (
              <button key={g.garmentId} type="button" className={styles.historyItem} onClick={() => onReopen(g.garmentId)} disabled={reopening}>
                <img src={g.imageUrl} alt="" className={styles.historyImg} />
                <span>{garmentName(g)}</span>
                <span className={`${styles.decisionTag} ${g.candidate?.decision ? styles.decisionOn : ''}`}>{decisionLabel(g.candidate?.decision)}</span>
              </button>
            ))}
          </div>
          <span className={styles.hint}>누르면 그 옷으로 다시 비교하고 판단을 바꿀 수 있어요</span>
        </div>
      )}

      <Spacer />
      <Button inactive={!form.image || Boolean(linkBad) || reading} loading={registering} onClick={submit}>
        {form.image ? '등록하고 입혀 보기' : '상품 사진을 골라 주세요'}
      </Button>
    </>
  )
}

// 태깅 작업 기다리기 (NFR-15: GET /api/jobs/{id} 1.5초 폴링)
export function TaggingStep({ image, failed, onRetry, retrying, onCancel }) {
  return (
    <>
      <PurchaseProgress current={0} />
      <div className={styles.waiting} role="status" aria-live="polite">
        {image && <img src={image} alt="" className={styles.waitingImg} />}
        {failed ? (
          <>
            <b>옷을 읽지 못했어요</b>
            <span className={styles.hint}>사진은 그대로 있어요. 다시 시도하거나 다른 사진을 올려 주세요.</span>
          </>
        ) : (
          <>
            <Spinner size="large" />
            <b>옷을 정리하고 있어요…</b>
            <span className={styles.hint}>배경을 지우고 종류와 색을 읽어요. 보통 3~5초 걸려요.</span>
          </>
        )}
      </div>
      <Spacer />
      {failed && (
        <div className={styles.buttons}>
          <Button variant="outline" onClick={onCancel}>
            다른 사진
          </Button>
          <Button loading={retrying} onClick={onRetry}>
            다시 시도
          </Button>
        </div>
      )}
    </>
  )
}

const SOURCE_BADGE = {
  AI: ['AI 추정', styles.badgeAi],
  AI_CHECK: ['확인 필요', styles.badgeCheck],
  USER: ['내가 고침', styles.badgeEdited],
}

function Badge({ source }) {
  const [label, cls] = SOURCE_BADGE[source] ?? SOURCE_BADGE.AI
  return <span className={`${styles.badge} ${cls}`}>{label}</span>
}

// ② 확인 (FR-38): 자동 태깅 값 중 틀린 것만 고친다. 고친 값은 아바타에 바로 반영한다.
export function ConfirmStep({ garment, look, onBack, onConfirm, saving, saveError }) {
  const [tags, setTags] = useState({ type: garment.type, colorName: garment.colorName, seasons: garment.seasons, formality: garment.formality })
  const [touched, setTouched] = useState({})
  const vs = garment.valueSources ?? {}
  const src = (k, key) => (touched[k] ? 'USER' : vs[key])
  const set = (k, v) => {
    setTags((t) => ({ ...t, [k]: v }))
    setTouched((t) => ({ ...t, [k]: true }))
  }
  const type = typeOf(tags.type)
  const slot = type?.slot ?? 'TOP'
  const piece = pieceOf(tags)
  const outfit = outfitOf(piece ? [{ slot, template: piece }] : [], BASE_OUTFIT)
  const toggleSeason = (code) => {
    const next = tags.seasons.includes(code) ? tags.seasons.filter((s) => s !== code) : [...tags.seasons, code]
    set('seasons', SEASONS.map((s) => s.code).filter((c) => next.includes(c)))
  }
  const needsCheck = !touched.type && vs.type === 'AI_CHECK'

  return (
    <>
      <PurchaseProgress current={1} />
      <div className={styles.heading}>
        <h1 className={styles.title}>이 옷이 맞나요?</h1>
        <span className={styles.sub}>사진에서 읽은 값이에요. 틀린 곳만 고쳐 주세요.</span>
      </div>
      <div className={styles.previewRow}>
        <div className={styles.photoCard} style={{ height: 230 }}>
          <img src={garment.imageUrl} alt="구매 후보 상품 사진" />
          <span className={styles.stageTag}>실제 사진</span>
        </div>
        <AvatarStage outfit={outfit} look={look} width="100%" height={230} radius={8} frame controls={false} className={styles.photoTile} alt="구매 후보를 입은 내 아바타">
          <span className={`${styles.stageTag} ${styles.stageTagStrong}`}>내 아바타에 입히면</span>
        </AvatarStage>
      </div>

      <section className={`${styles.tagCard} ${needsCheck ? styles.tagCardCheck : ''}`} aria-label="종류">
        <span className={styles.label}>
          종류 <Badge source={src('type', 'type')} />
        </span>
        {needsCheck && <span className={styles.hint}>사진만으로는 종류가 확실하지 않아요. 맞는 종류를 눌러 주세요.</span>}
        <div role="radiogroup" aria-label="옷 자리" className={styles.pills}>
          {SLOTS.map((s) => (
            <button
              key={s.code}
              type="button"
              role="radio"
              aria-checked={slot === s.code}
              className={styles.pill}
              onClick={() => slot !== s.code && set('type', TYPES.find((t) => t.slot === s.code).code)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="세부 종류" className={styles.pills}>
          {TYPES.filter((t) => t.slot === slot).map((t) => (
            <button key={t.code} type="button" role="radio" aria-checked={tags.type === t.code} className={styles.pill} onClick={() => set('type', t.code)}>
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.tagCard} aria-label="색">
        <span className={styles.label}>
          색 <Badge source={src('colorName', 'color')} />
        </span>
        <div role="radiogroup" aria-label="색" className={styles.swatches}>
          {COLORS.map((c) => (
            <button key={c.name} type="button" role="radio" aria-checked={tags.colorName === c.name} className={styles.swatch} onClick={() => set('colorName', c.name)}>
              <span className={styles.swatchDot} style={{ background: c.hex }} />
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.tagCard} aria-label="계절">
        <span className={styles.label}>
          입는 계절 <Badge source={src('seasons', 'seasons')} />
        </span>
        <div className={styles.pills}>
          {SEASONS.map((s) => (
            <button key={s.code} type="button" aria-pressed={tags.seasons.includes(s.code)} className={styles.pill} onClick={() => toggleSeason(s.code)}>
              {s.label}
            </button>
          ))}
        </div>
        {tags.seasons.length === 0 && <span className={styles.error}>계절을 하나 이상 골라 주세요</span>}
      </section>

      <section className={styles.tagCard} aria-label="격식">
        <span className={styles.label}>
          격식 <Badge source={src('formality', 'formality')} />
        </span>
        <div role="radiogroup" aria-label="격식" className={styles.pills}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={tags.formality === n} className={styles.pill} onClick={() => set('formality', n)}>
              {FORMALITY[n]}
            </button>
          ))}
        </div>
      </section>

      {saveError && (
        <p role="alert" className={styles.error}>
          저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" onClick={onBack} disabled={saving}>
          다시 올리기
        </Button>
        <Button inactive={tags.seasons.length === 0} loading={saving} onClick={() => onConfirm(tags)}>
          가진 옷과 맞춰 보기
        </Button>
      </div>
    </>
  )
}
