import { Spacer } from '../../../shared/ui/Screen.jsx'
import { BONE_TYPES, BUILD_LEVELS } from '../model/options.js'
import { PhotoFooter, PhotoPicker } from './PhotoSteps.jsx'
import { Chips, Progress, Section, StepHead } from './parts.jsx'
import styles from './avatar.module.css'

// 1-8 몸 정보: 전신 사진(선택)은 아바타에, 체격 · 체형(선택)은 코디 추천에 쓴다. 전신 사진이 없으면 체격 · 체형을 아바타에도 쓴다.
// hasBody: 쓸 수 있는 전신 사진이 있음. 고른 칩을 다시 누르면 풀린다.
export function BodyStep({ draft, dispatch, picker, hasFace, hasBody, onNext, onSkip, nextLabel }) {
  const v = draft.values
  const set = (values) => dispatch({ type: 'set', values })
  return (
    <>
      <Progress step="body" hasFace={hasFace} />
      <StepHead title="몸 정보를 알려 주세요" sub="모두 선택이에요. 건너뛰어도 만들 수 있어요" />

      <Section title="전신 사진" sub="선택">
        <p className={styles.noteLeft}>아바타의 몸 비율을 만들 때 참고해요</p>
        <PhotoPicker kind="body" {...picker} withoutPhoto={picker.onRemove} />
      </Section>

      <div className={styles.bodyChoices}>
        <p className={styles.noteBox}>체격 · 체형을 고르면 {hasBody ? '코디 추천에' : '아바타와 코디 추천에'} 반영해요. 몰라도 괜찮아요</p>
        <Section title="체격" sub="선택">
          <Chips label="체격" options={BUILD_LEVELS} value={v.buildLevel} onChange={(c) => set({ buildLevel: c })} layout="grid2" allowClear />
        </Section>
        <Section title="체형" sub="골격 · 선택">
          <div role="radiogroup" aria-label="체형" className={styles.buttons}>
            {BONE_TYPES.map((o) => {
              const on = v.boneType === o.code
              return (
                <button key={o.code} type="button" role="radio" aria-checked={on} className={styles.rowChip} onClick={() => set({ boneType: on ? null : o.code })}>
                  <b>{o.label}</b>
                  <span>{o.desc}</span>
                </button>
              )
            })}
          </div>
        </Section>
        <p className={styles.noteLeft}>보완하고 싶은 부분은 코디를 준비할 때 따로 고를 수 있어요</p>
      </div>

      <Spacer />
      <PhotoFooter picker={picker} nextLabel={nextLabel} onNext={onNext} onSkip={onSkip} />
    </>
  )
}
