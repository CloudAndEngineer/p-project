import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { sourceOf, toLook } from '../model/draft.js'
import { BONE_TYPES, BUILD_LEVELS, FACE_SHAPES, labelOf, PERSONAL_COLORS, SKIN_TONES } from '../model/options.js'
import { Card, ChipGroup, HeightStepper, SkinSwatches, SourceBadge, StepHeader, SummaryCard } from './FlowParts.jsx'
import styles from './flow.module.css'

const FACE_KEYS = ['faceShape', 'skinTone', 'personalColor']
const BODY_KEYS = ['heightCm', 'buildLevel', 'boneType']
const hasAi = (draft, keys) => keys.some((k) => k in draft.ai)
const editedCount = (draft, keys) => keys.filter((k) => sourceOf(draft, k) === 'EDITED').length

// F2 · 얼굴 결과 확인·수정
export function FaceEditStep({ draft, dispatch, thumb, onConfirm }) {
  const v = draft.values
  const set = (key) => (value) => dispatch({ type: 'set', key, value })
  const pcSource = sourceOf(draft, 'personalColor')
  const tone = SKIN_TONES.find((t) => t.code === v.skinTone)
  const n = editedCount(draft, FACE_KEYS)
  return (
    <>
      <StepHeader step="2 / 4 · 얼굴" thumb={thumb} title={hasAi(draft, FACE_KEYS) ? 'AI 분석 결과예요\n다르면 눌러서 고쳐 주세요' : '나와 가까운 걸\n골라 주세요'} />
      <div className={styles.stack}>
        <Card title="얼굴형" badge={<SourceBadge source={sourceOf(draft, 'faceShape')} note="신뢰 높음" />}>
          <ChipGroup label="얼굴형" options={FACE_SHAPES} value={v.faceShape} onChange={set('faceShape')} />
        </Card>
        <Card title="피부톤" sub={tone ? `${tone.label} · ${tone.desc}` : ''} badge={<SourceBadge source={sourceOf(draft, 'skinTone')} note="조명 보정함" />}>
          <SkinSwatches options={SKIN_TONES} value={v.skinTone} onChange={set('skinTone')} />
          <span className={styles.cardSub}>브랜드마다 조금씩 달라요. 가까운 것을 골라 주세요.</span>
        </Card>
        <Card
          title="퍼스널 컬러"
          badge={<SourceBadge source={'personalColor' in draft.ai && draft.ai.personalColor === 'UNKNOWN' && pcSource === 'AI' ? 'CHECK' : pcSource} note="신뢰 보통" />}
        >
          <ChipGroup label="퍼스널 컬러" layout="grid2" size="small" options={PERSONAL_COLORS} value={v.personalColor} onChange={set('personalColor')} />
        </Card>
      </div>
      <Spacer />
      <p className={styles.note}>{n ? `${n}개 고쳤어요 · 고친 값으로 확정해요` : '맞으면 그대로 확정하세요'}</p>
      <Button onClick={onConfirm}>이대로 확정</Button>
    </>
  )
}

// F3 · 얼굴 확정
export function FaceDoneStep({ draft, thumb, hasBodyPhoto, onEdit, onNext }) {
  const v = draft.values
  return (
    <>
      <StepHeader step="✓ 얼굴 확정" done title="아바타 얼굴에 반영했어요" />
      <AvatarStage outfit={BASE_OUTFIT} look={toLook(v)} avatarWidth={74} height={270} radius={22} alt="얼굴을 반영한 아바타">
        {thumb && <img className={styles.stageThumb} src={thumb} alt="" />}
      </AvatarStage>
      <SummaryCard
        rows={[
          { label: '얼굴형', value: labelOf(FACE_SHAPES, v.faceShape), source: sourceOf(draft, 'faceShape') },
          { label: '피부톤', value: labelOf(SKIN_TONES, v.skinTone), source: sourceOf(draft, 'skinTone') },
          { label: '퍼스널 컬러', value: labelOf(PERSONAL_COLORS, v.personalColor), source: sourceOf(draft, 'personalColor') },
        ]}
      />
      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" size="medium" onClick={onEdit}>
          다시 고치기
        </Button>
        <Button size="medium" onClick={onNext}>
          {hasBodyPhoto ? '전신 분석으로' : '몸 입력으로'}
        </Button>
      </div>
    </>
  )
}

// B1 · 전신 결과 확인·수정. 키는 사진만으로 정확하지 않아 늘 "확인 필요"로 둔다.
export function BodyEditStep({ draft, dispatch, thumb, onConfirm }) {
  const v = draft.values
  const set = (key) => (value) => dispatch({ type: 'set', key, value })
  const heightSource = sourceOf(draft, 'heightCm')
  const heightNeedsCheck = heightSource === 'AI' || heightSource === 'DEFAULT'
  return (
    <>
      <StepHeader step="3 / 4 · 몸" thumb={thumb} title={hasAi(draft, BODY_KEYS) ? 'AI 분석 결과예요\n다르면 고쳐 주세요' : '나와 가까운 걸\n골라 주세요'} />
      <div className={styles.stack}>
        <Card title="키" highlight={heightNeedsCheck} badge={<SourceBadge source={heightNeedsCheck ? 'CHECK' : heightSource} />}>
          <HeightStepper value={v.heightCm} onChange={set('heightCm')} />
          {heightNeedsCheck && <span className={styles.cardSub}>사진만으론 부정확해요. 실제 키로 맞춰 주세요.</span>}
        </Card>
        <Card title="체격" badge={<SourceBadge source={sourceOf(draft, 'buildLevel')} note="신뢰 보통" />}>
          <ChipGroup label="체격" layout="row" options={BUILD_LEVELS} value={v.buildLevel} onChange={set('buildLevel')} />
        </Card>
        <Card title="골격" sub="코디 추천에 써요" badge={<SourceBadge source={sourceOf(draft, 'boneType')} note="신뢰 보통" />}>
          <ChipGroup label="골격" layout="list" size="small" options={BONE_TYPES} value={v.boneType} onChange={set('boneType')} />
        </Card>
      </div>
      <Spacer />
      <Button onClick={onConfirm}>이대로 확정</Button>
    </>
  )
}

// B2 · 몸 확정
export function BodyDoneStep({ draft, onEdit, onNext }) {
  const v = draft.values
  return (
    <>
      <StepHeader step="✓ 몸 확정" done title="아바타 몸에 반영했어요" />
      <AvatarStage outfit={BASE_OUTFIT} look={toLook(v)} avatarWidth={72} height={290} radius={22} alt="몸을 반영한 아바타">
        <span className={styles.heightLine} aria-hidden="true" />
        <span className={styles.heightTag}>{v.heightCm}cm</span>
      </AvatarStage>
      <SummaryCard
        rows={[
          { label: '키', value: `${v.heightCm}cm`, source: sourceOf(draft, 'heightCm') },
          { label: '체격', value: labelOf(BUILD_LEVELS, v.buildLevel), source: sourceOf(draft, 'buildLevel') },
          { label: '골격', value: labelOf(BONE_TYPES, v.boneType), source: sourceOf(draft, 'boneType') },
        ]}
      />
      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" size="medium" onClick={onEdit}>
          다시 고치기
        </Button>
        <Button size="medium" onClick={onNext}>
          다음
        </Button>
      </div>
    </>
  )
}
