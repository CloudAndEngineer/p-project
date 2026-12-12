import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { defaultItems, effectiveHeight, sourceOf, toLook } from '../model/draft.js'
import { BONE_TYPES, BUILD_LEVELS, GLASSES, HAIR_COLORS, MORE_HAIR_COLORS, PERSONAL_COLORS, SKIN_TONES, labelOf } from '../model/options.js'
import { AvatarFull, Progress, StepHead } from './parts.jsx'
import styles from './avatar.module.css'

// 1-10 완성. 모르는 값은 요약 줄에서 뺀다. 기본값으로 둔 항목은 [수정하기]로 그 항목부터 채울 수 있다.
export function DoneStep({ draft, editing, onFix, onNext, onCloset }) {
  const v = draft.values
  const defaults = defaultItems(draft)
  const parts = [
    `${effectiveHeight(v)}cm${sourceOf(draft, 'heightCm') === 'DEFAULT' ? '(평균)' : ''}`,
    labelOf(BUILD_LEVELS, v.buildLevel),
    v.boneType !== 'UNKNOWN' && labelOf(BONE_TYPES, v.boneType),
    v.skinTone !== 'UNKNOWN' && labelOf(SKIN_TONES, v.skinTone),
    v.personalColor !== 'UNKNOWN' && `${labelOf(PERSONAL_COLORS, v.personalColor)}(참고)`,
    labelOf([...HAIR_COLORS, ...MORE_HAIR_COLORS], v.hairColor),
    v.glasses !== 'NONE' && labelOf(GLASSES, v.glasses),
  ].filter(Boolean)
  return (
    <>
      <Progress stage={2} done />
      <AvatarFull look={toLook(v)} height={300} width={210} fade alt="완성한 내 아바타" />
      <StepHead title={editing ? '내 아바타를 바꿨어요' : '내 아바타가 완성됐어요'} />
      <div className={styles.summaryCard}>
        <span>{parts.join(' · ')}</span>
        {defaults.length > 0 && (
          <div className={styles.defaultsBox}>
            <b>
              기본값으로 만든 항목 {defaults.length}개 · {defaults.map((d) => d.label).join(', ')}
            </b>
            <span>[수정하기]를 누르면 이 항목부터 채울 수 있어요</span>
          </div>
        )}
        <Button variant="outline" size="small" onClick={() => onFix(defaults[0]?.where ?? { step: 'editor', tab: 'face' })}>
          수정하기
        </Button>
      </div>
      <Spacer />
      <div className={styles.buttons}>
        <Button onClick={onNext}>코디 준비하기</Button>
        {onCloset && (
          <Button variant="ghost" onClick={onCloset}>
            옷장에 옷 넣기
          </Button>
        )}
      </div>
    </>
  )
}
