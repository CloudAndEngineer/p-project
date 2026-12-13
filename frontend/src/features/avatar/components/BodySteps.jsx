import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { effectiveHeight, sourceOf, toLook } from '../model/draft.js'
import { ADJUST_PARTS, BONE_TYPES, BUILD_LEVELS, GENDERS, HEIGHT_MAX, HEIGHT_MIN } from '../model/options.js'
import { AvatarFull, Chips, Progress, Section, SourceBadge, StepHead } from './parts.jsx'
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

// 1-8 몸 결과
export function BodyStep({ draft, dispatch, fromPhoto, bodyPhoto, shapeText, onConfirm, onSkip }) {
  const v = draft.values
  const set = (values) => dispatch({ type: 'set', values })
  const h = effectiveHeight(v)
  const hSource = sourceOf(draft, 'heightCm')
  const heightBadge = hSource === 'DEFAULT' ? <SourceBadge source="DEFAULT" text="기본값 · 20대 초반 평균" /> : <SourceBadge source={hSource} />
  const midBadge = (key) => (sourceOf(draft, key) === 'DEFAULT' ? <SourceBadge source="DEFAULT" text="기본값 · 중간형" /> : <SourceBadge source={sourceOf(draft, key)} />)
  return (
    <>
      <Progress stage={1} />
      <StepHead title={fromPhoto ? '사진으로 몸을 만들어 봤어요' : '기본 몸이에요'} sub={fromPhoto ? undefined : '바꾸고 싶은 곳이 있으면 눌러 주세요'} />
      {/* 시안 1-8: 본문 폭 미리보기(왼쪽 눈금 · 가운데 아바타 · 오른쪽 위 꼬리표 · 오른쪽 아래 원본 사진) */}
      <AvatarFull look={toLook(v)} height={300} width="100%" ruler heightCm={h} tag="즉시 반영 · 고정" alt="몸을 반영한 아바타">
        {bodyPhoto && (
          <div className={styles.origin}>
            <img src={bodyPhoto.url} alt="올린 전신 사진" />
            원본 / 비교용
          </div>
        )}
      </AvatarFull>

      {/* 키를 직접 고치지 않았으면 성별을 바꿀 때 평균 키(여성 161 · 남성 175 · 입력하지 않음 168)도 바뀐다. */}
      <Section title="성별">
        <Chips
          label="성별"
          options={GENDERS}
          value={v.gender}
          layout="even"
          onChange={(c) => set({ gender: c })}
        />
        <p className={styles.noteLeft}>아바타 기본 몸과 평균 키를 정하는 데만 써요</p>
      </Section>

      <Section title="키" badge={heightBadge}>
        <HeightPicker value={h} onChange={(n) => set({ heightCm: n })} />
        <p className={styles.noteLeft}>사진으로는 키를 알 수 없어요. 옷 기장 추천에 써요</p>
      </Section>

      {fromPhoto && shapeText && (
        <div className={styles.readOnly}>
          <SourceBadge source="AI" />
          {shapeText} <span className={styles.noteLeft}>(읽기 전용)</span>
        </div>
      )}

      <Section title="체격" sub="체중 반영" badge={midBadge('buildLevel')}>
        <Chips label="체격" options={BUILD_LEVELS} value={v.buildLevel} onChange={(c) => set({ buildLevel: c })} layout="grid2" />
      </Section>

      <Section title="체형" sub="골격 반영" badge={<SourceBadge source={sourceOf(draft, 'boneType')} />}>
        {draft.check.boneType && sourceOf(draft, 'boneType') === 'CHECK' && <p className={styles.warnBox}>옷 때문에 체형을 알기 어려웠어요. 골라 주세요</p>}
        <div role="radiogroup" aria-label="체형" className={styles.buttons}>
          {BONE_TYPES.map((o) => (
            <button key={o.code} type="button" role="radio" aria-checked={v.boneType === o.code} className={styles.rowChip} onClick={() => set({ boneType: o.code })}>
              <b>{o.label}</b>
              <span>{o.desc}</span>
            </button>
          ))}
        </div>
      </Section>

      <Spacer />
      <div className={`${styles.footer} ${styles.buttons}`}>
        <Button onClick={onConfirm}>이 몸으로 확정</Button>
        <button type="button" className={styles.link} onClick={onSkip}>
          건너뛰기
        </button>
      </div>
    </>
  )
}

// 1-9 내 몸과 다른 곳
export function AdjustStep({ draft, dispatch, saving, saveError, onSkip, onFinish }) {
  const v = draft.values
  const [active, setActive] = useState('shoulder')
  const part = ADJUST_PARTS.find((p) => p.key === active)
  const chosen = ADJUST_PARTS.filter((p) => v.adjustments[p.key])
  const setPart = (key, value) => dispatch({ type: 'adjust', part: key, value })
  const marks = part ? [{ key: part.key, style: part.mark }] : []
  return (
    <>
      <Progress stage={2} />
      <StepHead title="아바타가 내 몸과 다른 곳이 있나요?" sub="없으면 건너뛰어도 돼요" />
      <AvatarFull look={toLook(v)} height={260} width="100%" tag="즉시 변형 · 기본 옷" tagAt="left" marks={marks} alt="부위 보정을 반영한 아바타" />

      <div className={styles.summary} aria-live="polite">
        {chosen.length === 0
          ? '고른 곳이 없어요'
          : chosen.map((p) => (
              <span key={p.key} className={styles.summaryChip}>
                {p.label} {v.adjustments[p.key] > 0 ? p.up[1] : p.down[1]}
                <button type="button" aria-label={`${p.label} 보정 지우기`} onClick={() => setPart(p.key, 0)}>
                  ✕
                </button>
              </span>
            ))}
      </div>

      <div className={styles.grid4}>
        {ADJUST_PARTS.map((p) => (
          <button key={p.key} type="button" aria-pressed={active === p.key} data-set={Boolean(v.adjustments[p.key])} className={styles.partChip} onClick={() => setActive(p.key)}>
            {p.label}
            {p.sub && <small>{p.sub}</small>}
          </button>
        ))}
      </div>
      <p className={styles.noteLeft}>허리 = 배를 포함한 허리 둘레</p>

      {part && (
        <div className={styles.partCard}>
          <b className={styles.sectionTitle}>{part.label} 실제로는 어떤가요?</b>
          <div className={styles.pairEven}>
            {[
              [1, part.up[0]],
              [-1, part.down[0]],
            ].map(([n, label]) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={v.adjustments[part.key] === n}
                className={styles.chip}
                onClick={() => setPart(part.key, v.adjustments[part.key] === n ? 0 : n)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={styles.note}>좌우 차이나 자세는 아직 아바타에 반영할 수 없어요</p>
      {saveError && (
        <p className={styles.error} role="alert">
          저장하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <Spacer />
      <div className={`${styles.footer} ${styles.pair}`}>
        <Button variant="outline" onClick={onSkip} inactive={saving}>
          건너뛰기
        </Button>
        <Button onClick={onFinish} loading={saving}>
          아바타 완성
        </Button>
      </div>
    </>
  )
}

