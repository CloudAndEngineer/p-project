import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { BANGS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, MORE_HAIR_COLORS, SKIN_TONES } from '../model/options.js'
import { Chips, Progress, Section, StepHead, Swatches, ValueBadge } from './parts.jsx'
import styles from './avatar.module.css'

// 머리 길이 · 머리색 · 앞머리 · 안경 칩. 1-4와, 얼굴 사진이 있을 때 1-10의 [머리카락 · 안경 직접 고치기]가 함께 쓴다.
// optional: 고른 칩을 다시 누르면 풀린다(사진대로). badge(key): 묶음 오른쪽 배지
export function HairGlassesFields({ values: v, onChange, optional = false, badge = () => null }) {
  const [moreColors, setMoreColors] = useState(() => MORE_HAIR_COLORS.some((c) => c.code === v.hairColor))
  return (
    <>
      <Section title="머리 길이" badge={badge('hairLength')}>
        <Chips label="머리 길이" options={HAIR_LENGTHS} value={v.hairLength} onChange={(c) => onChange({ hairLength: c })} layout="grid3" tall allowClear={optional} />
        {!optional && !v.hairLength && <p className={styles.noteLeft}>고르지 않으면 성별에 맞춘 기본 길이로 만들어요</p>}
      </Section>
      <Section title="머리색" badge={badge('hairColor')}>
        <Swatches label="머리색" options={moreColors ? [...HAIR_COLORS, ...MORE_HAIR_COLORS] : HAIR_COLORS} value={v.hairColor} onChange={(c) => onChange({ hairColor: c })} allowClear={optional} />
        <button type="button" className={styles.linkSmall} onClick={() => setMoreColors((m) => !m)} aria-expanded={moreColors}>
          {moreColors ? '접기' : '+ 더 보기'}
        </button>
      </Section>
      <Section title="앞머리" badge={badge('bangs')}>
        <Chips label="앞머리" options={BANGS} value={v.bangs} onChange={(c) => onChange({ bangs: c })} layout="grid2" tall allowClear={optional} />
      </Section>
      <Section title="안경" badge={badge('glasses')}>
        <Chips label="안경" options={GLASSES} value={v.glasses} onChange={(c) => onChange({ glasses: c })} allowClear={optional} />
      </Section>
    </>
  )
}

// 1-4 얼굴 값: 얼굴 사진이 없을 때만 나온다.
export function FaceCheckStep({ draft, dispatch, onNext, nextLabel, onPhoto }) {
  const set = (values) => dispatch({ type: 'set', values })
  const badge = (key) => <ValueBadge draft={draft} k={key} />
  return (
    <>
      <Progress step="faceCheck" />
      <StepHead title="얼굴 값을 골라 주세요" sub="고른 값과 비슷한 분위기로 만들어요" />
      <p className={styles.noteBox}>
        더 닮게 만들고 싶다면{' '}
        <button type="button" className={styles.inlineLink} onClick={onPhoto}>
          얼굴 사진 올리기
        </button>
      </p>
      <Section title="피부톤" sub="호수는 대략적인 밝기" badge={badge('skinTone')}>
        <Swatches label="피부톤" options={SKIN_TONES} value={draft.values.skinTone} onChange={(c) => set({ skinTone: c })} />
      </Section>
      <HairGlassesFields values={draft.values} onChange={set} badge={badge} />
      <Spacer />
      <div className={styles.footer}>
        <Button onClick={onNext}>{nextLabel}</Button>
      </div>
    </>
  )
}
