import { useState } from 'react'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { toLook } from '../model/draft.js'
import { ADJUST_PARTS, BONE_TYPES, BUILD_LEVELS, FACE_SHAPES, labelOf, PERSONAL_COLORS, SKIN_TONES } from '../model/options.js'
import { ChipGroup, HeightStepper, SkinSwatches, StepHeader } from './FlowParts.jsx'
import styles from './flow.module.css'

// P1 · 실제와 다른 부위(FR-34 부위 보정). 고른 단계는 −1~+2로 저장한다.
export function AdjustStep({ draft, dispatch, saving, saveError, onNone, onFinish }) {
  const [partIndex, setPartIndex] = useState(1)
  const part = ADJUST_PARTS[partIndex]
  const adj = draft.values.adjustments
  const count = ADJUST_PARTS.filter((p) => adj[p.key]).length
  const options = part.options.map(([label, value]) => ({ code: String(value), label }))
  return (
    <>
      <StepHeader step="4 / 4 · 선택" title="아바타와 실제가 다른 곳이 있나요?" />
      <AvatarStage outfit={BASE_OUTFIT} look={toLook(draft.values)} avatarWidth={58} height={210} radius={20} alt="부위 보정을 반영한 아바타">
        <span className={styles.markRing} style={part.mark} aria-hidden="true" />
        <span className={styles.stagePill}>{count ? `${count}곳 반영됨` : '아직 그대로예요'}</span>
      </AvatarStage>
      <div role="tablist" aria-label="부위" className={styles.tabs}>
        {ADJUST_PARTS.map((p, i) => (
          <button key={p.key} type="button" role="tab" aria-selected={i === partIndex} className={styles.tab} onClick={() => setPartIndex(i)}>
            {p.label}
            {adj[p.key] ? <i className={styles.tabDot} aria-label="고침" /> : null}
          </button>
        ))}
      </div>
      <section className={styles.card} role="tabpanel" aria-label={part.label}>
        <div className={styles.example}>{part.example}</div>
        <ChipGroup
          label={`${part.label} 보정`}
          layout="row"
          size="small"
          options={options}
          value={adj[part.key] ? String(adj[part.key]) : null}
          onChange={(code) => dispatch({ type: 'adjust', part: part.key, value: adj[part.key] === Number(code) ? 0 : Number(code) })}
        />
        <span className={styles.cardSub}>한 번 더 누르면 선택이 풀려요</span>
      </section>
      {saveError && (
        <p role="alert" className={styles.error}>
          아바타를 저장하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" size="medium" inactive={saving} onClick={onNone}>
          없어요
        </Button>
        <Button size="medium" loading={saving} onClick={onFinish}>
          아바타 완성
        </Button>
      </div>
    </>
  )
}

// R · 아바타 완성
export function DoneStep({ draft, onStart, editing }) {
  const v = draft.values
  const tags = [
    `${v.heightCm}cm`,
    labelOf(BUILD_LEVELS, v.buildLevel),
    v.boneType !== 'UNKNOWN' && labelOf(BONE_TYPES, v.boneType),
    labelOf(FACE_SHAPES, v.faceShape),
    labelOf(SKIN_TONES, v.skinTone),
    v.personalColor !== 'UNKNOWN' && labelOf(PERSONAL_COLORS, v.personalColor),
  ].filter(Boolean)
  const adjustTags = ADJUST_PARTS.filter((p) => v.adjustments[p.key]).map((p) => `${p.label} ${p.options.find(([, n]) => n === v.adjustments[p.key])?.[0] ?? ''}`)
  return (
    <>
      <StepHeader step="✓ 저장했어요" done title={editing ? '내 아바타를 바꿨어요' : '내 아바타가 완성됐어요'} />
      <AvatarStage outfit={BASE_OUTFIT} look={toLook(v)} avatarWidth={86} height={340} radius={24} alt="완성한 내 아바타" />
      <ul className={styles.tags} aria-label="아바타 정보">
        {tags.map((t) => (
          <li key={t} className={styles.tag}>
            {t}
          </li>
        ))}
        {adjustTags.map((t) => (
          <li key={t} className={`${styles.tag} ${styles.tagAdjust}`}>
            {t}
          </li>
        ))}
      </ul>
      <Spacer />
      <Button onClick={onStart}>{editing ? '세션 시작으로 돌아가기' : '이 아바타로 시작'}</Button>
    </>
  )
}

// N0 · 사진 없이 바로 직접 입력(FR-34). 분석 없이 기본값에서 시작한다.
export function ManualStep({ draft, dispatch, onNext, editing, onPhoto }) {
  const v = draft.values
  const set = (key) => (value) => dispatch({ type: 'set', key, value })
  return (
    <>
      <StepHeader step={editing ? '내 아바타 바꾸기' : '사진 없이 만들기'} title={editing ? '바꿀 곳을 골라 주세요' : '나와 가까운 걸 골라 주세요'} />
      <AvatarStage outfit={BASE_OUTFIT} look={toLook(v)} avatarWidth={50} height={180} radius={20} alt="고른 값으로 그린 아바타">
        <span className={styles.stagePill}>고를 때마다 바뀌어요</span>
      </AvatarStage>
      <div className={styles.rows}>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>키</span>
          <div className={styles.formField}>
            <HeightStepper compact value={v.heightCm} onChange={set('heightCm')} />
          </div>
        </div>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>체격</span>
          <div className={styles.formField}>
            <ChipGroup label="체격" layout="row" size="small" options={BUILD_LEVELS} value={v.buildLevel} onChange={set('buildLevel')} />
          </div>
        </div>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>골격</span>
          <div className={styles.formField}>
            <ChipGroup label="골격" size="small" options={BONE_TYPES} value={v.boneType} onChange={set('boneType')} />
          </div>
        </div>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>피부톤</span>
          <div className={styles.formField}>
            <SkinSwatches compact options={SKIN_TONES} value={v.skinTone} onChange={set('skinTone')} />
          </div>
        </div>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>얼굴형</span>
          <div className={styles.formField}>
            <ChipGroup label="얼굴형" size="small" options={FACE_SHAPES} value={v.faceShape} onChange={set('faceShape')} />
          </div>
        </div>
        <div className={styles.formRow}>
          <span className={styles.formLabel}>퍼스널 컬러</span>
          <div className={styles.formField}>
            <ChipGroup label="퍼스널 컬러" size="small" options={PERSONAL_COLORS.map((p) => ({ ...p, swatch: null }))} value={v.personalColor} onChange={set('personalColor')} />
          </div>
        </div>
      </div>
      <Spacer />
      <p className={styles.note}>퍼스널 컬러를 모르면 '잘 모르겠어요'로 두세요</p>
      <div className={styles.stack}>
        <Button onClick={onNext}>다음 · 실제와 다른 부위</Button>
        {onPhoto && (
          <Button variant="ghost" size="small" onClick={onPhoto}>
            사진으로 다시 분석할게요
          </Button>
        )}
      </div>
    </>
  )
}
