import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { effectiveHeight, sourceOf, toLook } from '../model/draft.js'
import { BONE_TYPES, BUILD_LEVELS, GLASSES, HAIR_COLORS, MORE_HAIR_COLORS, PERSONAL_COLORS, SKIN_TONES, labelOf } from '../model/options.js'
import { MyModelCard } from './MyModelCard.jsx'
import { AvatarFull, Progress, StepHead } from './parts.jsx'
import styles from './avatar.module.css'

// 1-10 완성(PRD v5 7-1, avatar.md 1-3). 요약 줄 + [수정하기](→ 1-5 얼굴 탭). 기본값 항목은 따로 안내하지 않는다.
// 큰 버튼 하나: 옷장 최소 조건을 채웠으면 [코디 준비하기](→ 2-1), 아니면 [옷 넣기](→ R0).
// fade: 처음 한 번만 0.4초 등장. 고친 경우(editing)에는 내 아바타(H2)로 돌아갈 작은 링크를 남긴다.
// 요약 아래에 실사 내 모델(PRD v5 5-1): facePhoto · bodyPhoto는 분석에 쓴 사진 파일. 새로 만든 경우(autoModel)만 사진 없는 ①을 바로 시작한다.
export function DoneStep({ draft, editing, fade, closetReady, closetPending, onFix, onCoordi, onAddClothes, onMyAvatar, starting, facePhoto, bodyPhoto, autoModel }) {
  const v = draft.values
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
      <AvatarFull look={toLook(v)} height={300} width={210} fade={fade} alt="완성한 내 아바타" />
      <StepHead title={editing ? '내 아바타를 바꿨어요' : '내 아바타가 완성됐어요'} />
      <div className={styles.summaryCard}>
        <span>{parts.join(' · ')}</span>
        <Button variant="outline" size="small" onClick={onFix}>
          수정하기
        </Button>
      </div>
      <MyModelCard facePhoto={facePhoto} bodyPhoto={bodyPhoto} values={draft.values} auto={autoModel} />
      <Spacer />
      <div className={styles.buttons}>
        {closetReady ? (
          <Button loading={starting} onClick={onCoordi}>
            코디 준비하기
          </Button>
        ) : (
          <Button loading={closetPending} onClick={onAddClothes}>
            옷 넣기
          </Button>
        )}
        {editing && (
          <button type="button" className={styles.link} onClick={onMyAvatar}>
            내 아바타로 돌아가기
          </button>
        )}
      </div>
    </>
  )
}
