import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { sourceOf } from '../model/draft.js'
import { BANGS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, MORE_HAIR_COLORS, PERSONAL_COLORS, SKIN_TONES } from '../model/options.js'
import { Chips, Progress, Section, StepHead, Swatches, ValueBadge } from './parts.jsx'
import styles from './avatar.module.css'

// "확인 필요"를 위에서 한 번에 알릴 항목. 퍼스널컬러는 사진 분석이면 늘 확인 필요라 뺀다(avatar.md 1-6).
const CHECK_ITEMS = [
  ['skinTone', '피부톤'],
  ['hairLength', '머리 길이'],
  ['hairColor', '머리색'],
  ['glasses', '안경'],
]

const PC_OPTIONS = PERSONAL_COLORS.map((p) => ({ ...p, dots: [p.blush, p.lip] }))

// 1-4 얼굴 값 확인: 사진에서 고른 값을 칩으로 바로 보여 주고 고치게 한다. 내 모델 설명문 · 추천에 쓰는 값만 둔다.
export function FaceCheckStep({ draft, dispatch, photo, fromPhoto, onNext, nextLabel, onPhoto }) {
  const v = draft.values
  const set = (values) => dispatch({ type: 'set', values })
  const [moreColors, setMoreColors] = useState(() => MORE_HAIR_COLORS.some((c) => c.code === v.hairColor))
  const badge = (key) => <ValueBadge draft={draft} k={key} />
  const lowItems = CHECK_ITEMS.filter(([k]) => sourceOf(draft, k) === 'CHECK').map(([, label]) => label)
  return (
    <>
      <Progress step="faceCheck" />
      <StepHead title={fromPhoto ? '사진에서 고른 값이에요' : '얼굴 값을 골라 주세요'} sub={fromPhoto ? '내 모습과 다르면 눌러서 바꿔 주세요. 여기서 정한 값으로 아바타를 만들어요' : '여기서 정한 값으로 아바타를 만들어요'} />
      {photo && <img className={styles.checkPhoto} src={photo.url} alt="비교할 내 얼굴 사진" />}
      {lowItems.length > 0 && (
        <p className={styles.warnBox} role="status">
          {lowItems.join(' · ')}은(는) 사진으로 알기 어려웠어요. 맞는지 확인해 주세요
        </p>
      )}
      <Section title="피부톤" sub="호수는 대략적인 밝기" badge={badge('skinTone')}>
        <Swatches label="피부톤" options={SKIN_TONES} value={v.skinTone} onChange={(c) => set({ skinTone: c })} />
      </Section>
      <Section title="머리 길이" badge={badge('hairLength')}>
        <Chips label="머리 길이" options={HAIR_LENGTHS} value={v.hairLength} onChange={(c) => set({ hairLength: c })} layout="grid3" tall />
        {!v.hairLength && <p className={styles.noteLeft}>고르지 않으면 성별에 맞춘 기본 길이로 만들어요</p>}
      </Section>
      <Section title="머리색" badge={badge('hairColor')}>
        <Swatches label="머리색" options={moreColors ? [...HAIR_COLORS, ...MORE_HAIR_COLORS] : HAIR_COLORS} value={v.hairColor} onChange={(c) => set({ hairColor: c })} />
        <button type="button" className={styles.linkSmall} onClick={() => setMoreColors((m) => !m)} aria-expanded={moreColors}>
          {moreColors ? '접기' : '+ 더 보기'}
        </button>
      </Section>
      <Section title="앞머리" badge={badge('bangs')}>
        <Chips label="앞머리" options={BANGS} value={v.bangs} onChange={(c) => set({ bangs: c })} layout="grid2" tall />
      </Section>
      <Section title="안경" badge={badge('glasses')}>
        <Chips label="안경" options={GLASSES} value={v.glasses} onChange={(c) => set({ glasses: c })} />
      </Section>
      <Section title="퍼스널 컬러" sub="코디 추천 참고용" badge={badge('personalColor')}>
        <Chips label="퍼스널 컬러" options={PC_OPTIONS} value={v.personalColor} onChange={(c) => set({ personalColor: c })} />
      </Section>
      <Spacer />
      <div className={`${styles.footer} ${styles.buttons}`}>
        <Button onClick={onNext}>{nextLabel}</Button>
        {onPhoto && (
          <button type="button" className={styles.link} onClick={onPhoto}>
            얼굴 사진으로 채우기
          </button>
        )}
      </div>
    </>
  )
}
