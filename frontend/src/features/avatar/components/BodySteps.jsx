import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { effectiveHeight, sourceOf } from '../model/draft.js'
import { BONE_TYPES, BUILD_LEVELS, GENDERS, HEIGHT_MAX, HEIGHT_MIN } from '../model/options.js'
import { canUsePhoto, isScanning } from '../model/photoScan.js'
import { PhotoPicker } from './PhotoSteps.jsx'
import { Chips, Progress, Section, StepHead, ValueBadge } from './parts.jsx'
import styles from './avatar.module.css'

const clampH = (n) => Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, n))

// 키: 숫자 입력 + 5줄 휠(마우스 휠·끌기, 1cm씩)
function HeightPicker({ value, onChange }) {
  // 입력 중인 글자(없으면 지금 값을 보여 준다)
  const [text, setText] = useState(null)
  const [error, setError] = useState('')
  const wheelRef = useRef(null)
  const drag = useRef(null)

  // 휠은 페이지 스크롤을 막아야 해서 passive가 아닌 리스너로 단다.
  useEffect(() => {
    const el = wheelRef.current
    const onWheel = (e) => {
      e.preventDefault()
      onChange(clampH(value + (e.deltaY > 0 ? 1 : -1)))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [value, onChange])

  const typed = (s) => {
    setText(s)
    const n = Number(s)
    if (s && Number.isInteger(n) && n >= HEIGHT_MIN && n <= HEIGHT_MAX) {
      setError('')
      onChange(n)
    } else setError(`${HEIGHT_MIN}~${HEIGHT_MAX}cm 사이로 입력해 주세요`)
  }
  const blur = () => {
    const n = Number(text)
    // 숫자가 아니면 원래 값으로, 범위를 벗어나면 가까운 끝값으로
    if (text && !Number.isNaN(n)) onChange(clampH(Math.round(n)))
    setText(null)
    setError('')
  }

  return (
    <>
      <div className={styles.heightRow}>
        <input
          className={styles.heightInput}
          inputMode="numeric"
          aria-label="키(cm)"
          aria-invalid={Boolean(error)}
          value={text ?? String(value)}
          onChange={(e) => typed(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
          onBlur={blur}
        />
        <span>cm</span>
        <div
          ref={wheelRef}
          className={styles.wheel}
          role="spinbutton"
          tabIndex={0}
          aria-label="키 휠"
          aria-valuemin={HEIGHT_MIN}
          aria-valuemax={HEIGHT_MAX}
          aria-valuenow={value}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') onChange(clampH(value - 1))
            if (e.key === 'ArrowDown') onChange(clampH(value + 1))
          }}
          onPointerDown={(e) => {
            drag.current = { y: e.clientY, v: value }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            onChange(clampH(drag.current.v + Math.round((drag.current.y - e.clientY) / 12)))
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {[-2, -1, 0, 1, 2].map((d) => {
            const n = value + d
            return (
              <span key={d} data-on={d === 0}>
                {n >= HEIGHT_MIN && n <= HEIGHT_MAX ? n : ''}
              </span>
            )
          })}
        </div>
      </div>
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </>
  )
}

// 1-8 몸 정보: 성별 · 키는 직접 입력하고, 체격 · 체형은 직접 고르거나 전신 사진으로 채운다(선택). 사진으로 채운 값도 칩으로 고친다.
export function BodyStep({ draft, dispatch, picker, shapeText, onNext, nextLabel }) {
  const v = draft.values
  // 체격 · 체형은 기본으로 접어 둔다. [사진으로 채우기]가 주 버튼, [직접 고르기]를 누르면 칩이 펼쳐진다(2026-12-18 결정).
  // 사진으로 값이 채워졌으면 칩을 펼쳐 고칠 수 있게 한다.
  const [mode, setMode] = useState(() => (picker.photo ? 'photo' : null))
  const photoOpen = mode === 'photo'
  const chipsOpen = mode === 'manual' || canUsePhoto(picker.scan)
  const set = (values) => dispatch({ type: 'set', values })
  const h = effectiveHeight(v)
  const guessed = ['buildLevel', 'boneType'].some((k) => sourceOf(draft, k) === 'CHECK')
  return (
    <>
      <Progress step="body" />
      <StepHead title="몸 정보를 알려 주세요" sub="여기서 정한 값으로 아바타를 만들어요" />

      {/* 키를 직접 고치지 않았으면 성별을 바꿀 때 평균 키(여성 161 · 남성 175)도 바뀐다. 성별을 고르기 전에는 키 칸을 열지 않는다. */}
      <Section title="성별" sub="기본 남성 · 바꿀 수 있어요">
        <Chips label="성별" options={GENDERS} value={v.gender} layout="even" onChange={(c) => set({ gender: c })} />
      </Section>

      <Section title="키" sub="직접 입력" badge={<ValueBadge draft={draft} k="heightCm" defaultText="기본값 · 20대 초반 평균" />}>
        {v.gender ? (
          <HeightPicker value={h} onChange={(n) => set({ heightCm: n })} />
        ) : (
          <p className={styles.noteLeft}>성별을 고르면 키를 정할 수 있어요</p>
        )}
      </Section>

      <div className={styles.photoBox}>
        <div className={styles.sectionHead}>
          <b className={styles.sectionTitle}>
            체격 · 체형
            <small>직접 고르거나 전신 사진으로 채워요</small>
          </b>
          {mode !== null && (
            <button type="button" className={styles.reselect} onClick={() => setMode(null)}>
              방법 다시 고르기
            </button>
          )}
        </div>
        {mode === null && (
          <div className={styles.choiceRow}>
            <button type="button" className={styles.choiceCard} onClick={() => setMode('photo')}>
              <b>사진으로 채우기</b>
              <span>전신 사진 한 장으로 골라요</span>
            </button>
            <button type="button" className={styles.choiceCard} onClick={() => setMode('manual')}>
              <b>직접 고르기</b>
              <span>체격 · 체형을 칩으로 골라요</span>
            </button>
          </div>
        )}
        {photoOpen && <PhotoPicker kind="body" {...picker} withoutPhoto={() => setMode('manual')} />}
        {photoOpen && canUsePhoto(picker.scan) && shapeText && <p className={styles.noteLeft}>{shapeText}</p>}
      </div>

      {guessed && (
        <p className={styles.warnBox} role="status">
          사진으로 어림한 값이라 실제와 다를 수 있어요. 체격 · 체형이 맞는지 확인해 주세요
        </p>
      )}
      {chipsOpen && (
        <>
          <Section title="체격" badge={<ValueBadge draft={draft} k="buildLevel" defaultText="기본값 · 중간형" />}>
            <Chips label="체격" options={BUILD_LEVELS} value={v.buildLevel} onChange={(c) => set({ buildLevel: c })} layout="grid2" />
          </Section>

          <Section title="체형" sub="골격" badge={<ValueBadge draft={draft} k="boneType" />}>
            <div role="radiogroup" aria-label="체형" className={styles.buttons}>
              {BONE_TYPES.map((o) => (
                <button key={o.code} type="button" role="radio" aria-checked={v.boneType === o.code} className={styles.rowChip} onClick={() => set({ boneType: o.code })}>
                  <b>{o.label}</b>
                  <span>{o.desc}</span>
                </button>
              ))}
            </div>
          </Section>
        </>
      )}

      <Spacer />
      <div className={styles.footer}>
        {!v.gender && <p className={styles.noteLeft}>성별을 고르면 다음으로 넘어가요</p>}
        <Button inactive={isScanning(picker.scan) || !v.gender} onClick={onNext}>
          {nextLabel}
        </Button>
      </div>
    </>
  )
}
