import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { sourceOf, toLook } from '../model/draft.js'
import {
  BANGS,
  BROWS,
  EYES,
  FACE_SHAPES,
  GLASSES,
  GLASSES_COLORS,
  HAIR_COLORS,
  HAIR_LENGTHS,
  HAIR_PERMS,
  HAIR_TIES,
  LIDS,
  MORE_HAIR_COLORS,
  MOUTHS,
  PERSONAL_COLORS,
  SKIN_TONES,
  canTie,
  cutLabel,
  cutsFor,
  labelOf,
} from '../model/options.js'
import { AvatarBust, Chips, Progress, Section, SourceBadge, StepHead, Swatches } from './parts.jsx'
import styles from './avatar.module.css'

// 1-4에서 "확인 필요"를 알릴 얼굴 항목. 퍼스널컬러는 사진 분석이면 늘 확인 필요라 뺀다(avatar.md 1-6).
const CHECK_ITEMS = [
  ['faceShape', '얼굴형'],
  ['skinTone', '피부톤'],
  ['hairLength', '머리 길이'],
  ['hairColor', '머리색'],
  ['glasses', '안경'],
]

// 1-4 얼굴 확인. fade: 처음 한 번만 0.4초 등장(avatar.md 1-10)
export function FaceCheckStep({ draft, dispatch, fromPhoto, editing, fade, onNext, onEdit, onPhoto }) {
  const v = draft.values
  const glassesOn = v.glasses !== 'NONE'
  // 신뢰도 낮은 항목이 하나라도 있을 때만 안내 한 줄(avatar.md 1-3 · PRD v5 7-1)
  const lowItems = CHECK_ITEMS.filter(([k]) => sourceOf(draft, k) === 'CHECK').map(([, label]) => label)
  const title = editing ? '내 아바타예요' : fromPhoto ? '사진으로 만들어 봤어요' : '기본 아바타예요'
  const sub = editing || !fromPhoto ? '바꾸고 싶은 곳이 있으면 눌러 주세요' : undefined
  return (
    <>
      <Progress stage={0} />
      <StepHead title={title} sub={sub} />
      {/* 시안 1-4: 아바타와 안경 토글을 남는 높이의 가운데에 둔다. 토글 = 이름 · 스위치 · 상태 세로 묶음 */}
      <div className={styles.faceRow}>
        <AvatarBust look={toLook(v)} fade={fade} alt="얼굴을 반영한 아바타" />
        <button
          type="button"
          role="switch"
          aria-checked={glassesOn}
          aria-label="안경"
          className={styles.toggle}
          onClick={() => dispatch({ type: 'set', values: { glasses: glassesOn ? 'NONE' : 'ROUND' } })}
        >
          <b>안경</b>
          <span className={styles.toggleTrack} />
          {glassesOn ? '켜짐' : '꺼짐'}
        </button>
      </div>
      {lowItems.length > 0 && <p className={styles.warnBox}>{lowItems.join(' · ')}은(는) 사진으로 알기 어려웠어요. 확인해 주세요</p>}
      <div className={`${styles.footer} ${styles.buttons}`}>
        <Button onClick={onNext}>좋아요, 다음</Button>
        <Button variant="outline" onClick={onEdit}>
          바꾸고 싶은 곳이 있어요
        </Button>
        {editing && (
          <button type="button" className={styles.link} onClick={onPhoto}>
            사진으로 다시 만들기
          </button>
        )}
      </div>
    </>
  )
}

const TABS = [
  ['face', '얼굴'],
  ['hair', '헤어'],
  ['deco', '꾸미기'],
]

// 1-5 편집기: 위에 고정 미리보기, 아래 얼굴 · 헤어 · 꾸미기 탭. 고르면 미리보기가 바로 바뀐다.
// onLater: 오른쪽 위 [나중에 하기](PRD v5 7-0). 처음 만들 때만 준다.
export function EditorStep({ draft, dispatch, initialTab = 'face', onDone, onLater }) {
  const [tab, setTab] = useState(initialTab)
  const [moreColors, setMoreColors] = useState(() => MORE_HAIR_COLORS.some((c) => c.code === draft.values.hairColor))
  const [notice, setNotice] = useState('')
  const v = draft.values
  const set = (values) => dispatch({ type: 'set', values })
  const badge = (key) => <SourceBadge source={sourceOf(draft, key)} />

  // 길이를 바꾸면 그 길이에 없는 컷은 기본으로, 어깨선보다 짧아지면 묶음은 풀기로 돌린다.
  const setLength = (length) => {
    const values = { hairLength: length }
    if (!cutsFor(length).some((c) => c.code === v.hairCut)) {
      values.hairCut = 'BASIC'
      if (v.hairCut !== 'BASIC') setNotice(`${cutLabel(v.hairCut)}은(는) ${labelOf(HAIR_LENGTHS, length)} 길이에 없어 기본으로 바꿨어요`)
    } else setNotice('')
    if (!canTie(length)) values.hairTie = 'DOWN'
    set(values)
  }

  const pcOptions = PERSONAL_COLORS.map((p) => ({ ...p, dots: [p.blush, p.lip] }))
  const tieOk = canTie(v.hairLength)

  return (
    <>
      <div className={styles.editorTop}>
        <div className={styles.editorBar}>
          <button type="button" className={styles.backLink} onClick={onDone}>
            ← 확인 화면
          </button>
          {onLater && (
            <button type="button" className={styles.laterLink} onClick={onLater}>
              나중에 하기
            </button>
          )}
        </div>
        <AvatarBust look={toLook(v)} width={112} height={128} tag="즉시 반영 · 고정" alt="편집 중인 아바타" />
        <div role="tablist" aria-label="편집 항목" className={styles.tabs}>
          {TABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={styles.tab} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'face' && (
        <>
          <Section title="얼굴형" badge={badge('faceShape')}>
            <Chips label="얼굴형" options={FACE_SHAPES} value={v.faceShape} onChange={(c) => set({ faceShape: c })} />
          </Section>
          <Section title="피부톤" sub="호수는 대략적인 밝기" badge={badge('skinTone')}>
            <Swatches label="피부톤" options={SKIN_TONES} value={v.skinTone} onChange={(c) => set({ skinTone: c })} />
          </Section>
          <Section title="퍼스널 컬러" sub={draft.ai.personalColor ? '사진 분석 · 참고용' : '참고용'} badge={badge('personalColor')}>
            <Chips label="퍼스널 컬러" options={pcOptions} value={v.personalColor} onChange={(c) => set({ personalColor: c })} />
            <p className={styles.noteLeft}>고르면 볼터치 · 입술 색이 바로 바뀌어요</p>
          </Section>
        </>
      )}

      {tab === 'hair' && (
        <>
          <Section title="머리 길이" badge={badge('hairLength')}>
            <Chips label="머리 길이" options={HAIR_LENGTHS} value={v.hairLength} onChange={setLength} layout="grid3" tall />
          </Section>
          <Section title="컷 스타일" sub={v.hairLength ? `${labelOf(HAIR_LENGTHS, v.hairLength)} 기준` : undefined} className={styles.indent}>
            {v.hairLength ? (
              <Chips label="컷 스타일" options={cutsFor(v.hairLength)} value={v.hairCut} onChange={(c) => set({ hairCut: c })} />
            ) : (
              <p className={styles.noteLeft}>길이를 고르면 컷을 고를 수 있어요</p>
            )}
            {notice && (
              <p className={styles.toast} role="status">
                {notice}
              </p>
            )}
          </Section>
          <Section title="펌" badge={badge('hairPerm')}>
            <Chips label="펌" options={HAIR_PERMS} value={v.hairPerm} onChange={(c) => set({ hairPerm: c })} />
          </Section>
          <Section title="묶음" badge={badge('hairTie')}>
            <Chips label="묶음" options={HAIR_TIES} value={tieOk ? v.hairTie : 'DOWN'} onChange={(c) => set({ hairTie: c })} disabled={!tieOk} />
            {!tieOk && <p className={styles.noteLeft}>어깨선부터 묶을 수 있어요</p>}
          </Section>
          <Section title="앞머리" badge={badge('bangs')}>
            <Chips label="앞머리" options={BANGS} value={v.bangs} onChange={(c) => set({ bangs: c })} layout="grid2" tall />
          </Section>
          <Section title="머리색" badge={badge('hairColor')}>
            <Swatches label="머리색" options={moreColors ? [...HAIR_COLORS, ...MORE_HAIR_COLORS] : HAIR_COLORS} value={v.hairColor} onChange={(c) => set({ hairColor: c })} />
            <button type="button" className={styles.linkSmall} onClick={() => setMoreColors((m) => !m)} aria-expanded={moreColors}>
              {moreColors ? '접기' : '+ 더 보기'}
            </button>
            {moreColors && <p className={styles.noteLeft}>원하는 색이 없으면 가장 가까운 색을 골라 주세요</p>}
          </Section>
        </>
      )}

      {tab === 'deco' && (
        <>
          <Section title="눈 모양" badge={badge('eyes')}>
            <Chips label="눈 모양" options={EYES} value={v.eyes} onChange={(c) => set({ eyes: c })} layout="grid4" />
          </Section>
          <Section title="쌍꺼풀" badge={badge('lid')}>
            <Chips label="쌍꺼풀" options={LIDS} value={v.lid} onChange={(c) => set({ lid: c })} layout="even" />
          </Section>
          <Section title="눈썹" badge={badge('brows')}>
            <Chips label="눈썹" options={BROWS} value={v.brows} onChange={(c) => set({ brows: c })} layout="grid4" />
          </Section>
          <Section title="입" badge={badge('mouth')}>
            <Chips label="입" options={MOUTHS} value={v.mouth} onChange={(c) => set({ mouth: c })} layout="even" />
          </Section>
          <Section title="안경" badge={badge('glasses')}>
            <Chips label="안경" options={GLASSES} value={v.glasses} onChange={(c) => set({ glasses: c })} />
          </Section>
          {v.glasses !== 'NONE' && (
            <Section title="테 색" className={styles.indent}>
              <Swatches label="테 색" options={GLASSES_COLORS} value={v.glassesColor} onChange={(c) => set({ glassesColor: c })} />
            </Section>
          )}
        </>
      )}
      {/* 세 탭 공통 하단 버튼: 탭과 내용 길이에 상관없이 같은 자리. 하단 탭이 있으면 그 바로 위, 없으면 화면 바닥(안전 영역 포함).
          버튼은 화면에 고정하고, 본문 끝에 같은 높이의 빈 공간을 두어 마지막 옵션까지 스크롤된다. */}
      <div className={styles.editorFooterSpace} aria-hidden="true" />
      <div className={styles.editorFooter}>
        <Button onClick={onDone}>완료</Button>
      </div>
    </>
  )
}
