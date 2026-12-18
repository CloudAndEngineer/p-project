import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useSampleModel } from '../../../shared/renderer/usePersonImage.js'
import { SampleModelPicker } from '../../../shared/ui/SampleModelPicker.jsx'
import { BANGS, BONE_TYPES, BUILD_LEVELS, GENDERS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, MORE_HAIR_COLORS, SKIN_TONES, labelOf } from '../model/options.js'
import { HairGlassesFields } from './FaceSteps.jsx'
import { Progress, StepHead, ValueBadge } from './parts.jsx'
import styles from './avatar.module.css'

const SKIN_ROW = ['skinTone', '피부톤', (v) => labelOf(SKIN_TONES, v.skinTone)]
const HAIR_ROWS = [
  ['hairLength', '머리 길이', (v) => labelOf(HAIR_LENGTHS, v.hairLength) || '성별 기본'],
  ['hairColor', '머리색', (v) => labelOf([...HAIR_COLORS, ...MORE_HAIR_COLORS], v.hairColor)],
  ['bangs', '앞머리', (v) => labelOf(BANGS, v.bangs)],
  ['glasses', '안경', (v) => labelOf(GLASSES, v.glasses)],
]
const BODY_ROWS = [
  ['buildLevel', '체격', (v) => labelOf(BUILD_LEVELS, v.buildLevel) || '고르지 않음'],
  ['boneType', '체형', (v) => labelOf(BONE_TYPES, v.boneType) || '고르지 않음'],
]
const PHOTO_LABEL = { face: '얼굴 사진', body: '전신 사진' }
// 다시 눌러도 오늘은 만들 수 없는 실패: 하루 횟수를 다 씀 · 서비스를 쓸 수 없음(키 · 크레딧). 이때는 예시 모델로 이어 간다(avatar.md 1-11).
const BLOCKED = {
  DAILY_LIMIT: '오늘 아바타를 만들 수 있는 횟수를 다 썼어요. 내일 다시 만들 수 있어요.',
  AI_UNAVAILABLE: '지금은 아바타를 만들 수 없어요. 잠시 뒤에 다시 만들어 주세요.',
}

// photoText: 사진이 보여 주는 부분(값 대신 어떤 사진을 참고하는지)
function Summary({ title, sub, rows = [], draft, photos, photoText, note, onEdit, children }) {
  return (
    <section className={styles.summaryCard} aria-label={title}>
      <div className={styles.sectionHead}>
        <b className={styles.sectionTitle}>
          {title}
          {sub && <small>{sub}</small>}
        </b>
        <Button variant="outline" size="small" onClick={onEdit} aria-label={`${title} 수정`}>
          수정
        </Button>
      </div>
      {(photoText || rows.length > 0) && <dl className={styles.summaryRows}>
        {photoText && (
          <div>
            <dt>{photoText[0]}</dt>
            <dd>
              {photoText[1]}
              <span className={`${styles.badge} ${styles.badgePhoto}`}>사진 참고</span>
            </dd>
          </div>
        )}
        {rows.map(([key, label, text]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              {text(draft.values)}
              <ValueBadge draft={draft} k={key} photos={photos} />
            </dd>
          </div>
        ))}
      </dl>}
      {note && <p className={styles.noteLeft}>{note}</p>}
      {children}
    </section>
  )
}

// 얼굴 사진이 있을 때: 직접 고친 값만 사진 대신 설명문에 넣는다
function FixHair({ draft, dispatch }) {
  const [open, setOpen] = useState(() => Object.keys(draft.fixed).length > 0)
  const shown = Object.fromEntries(HAIR_ROWS.map(([k]) => [k, draft.fixed[k] ? draft.values[k] : null]))
  return (
    <>
      <button type="button" className={styles.linkSmall} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        머리카락 · 안경 직접 고치기
      </button>
      {open && (
        <div className={styles.fixFields}>
          <p className={styles.noteLeft}>고른 것만 사진 대신 써요. 다시 누르면 사진대로 만들어요</p>
          <HairGlassesFields values={shown} onChange={(values) => dispatch({ type: 'fix', values })} optional />
        </div>
      )}
    </>
  )
}

// 1-10 최종 확인 → 만드는 중 · 완성 · 실패.
// [아바타 만들기]를 눌러야 처음으로 외부(FASHN)에 보낸다(PRD v5 5-1 · F-18 · F-20).
// photos: 동의했고 쓸 수 있는 사진 { face, body }. lostBody: 이어 하기로 전신 사진이 사라진 경우
export function ConfirmStep({ draft, dispatch, photos, lostBody, started, making, model, sending, error, errorCode, onEdit, onCreate, onSaveOnly, onRetryEdit, closet }) {
  const sampleModel = useSampleModel()
  const kinds = ['face', 'body'].filter((k) => photos[k])
  const hasFace = Boolean(photos.face)
  const failed = started && !making.running && making.failed

  if (started && !failed) {
    const done = !making.running && model
    return (
      <>
        <Progress step="confirm" hasFace={hasFace} done={Boolean(done)} />
        <StepHead title={done ? '아바타가 완성됐어요' : '아바타를 만들고 있어요'} sub={done ? '옷을 입혀 볼 때 이 모습을 써요' : '사진을 참고하면 1분쯤, 값으로만 만들면 15초쯤 걸려요'} />
        {done ? (
          <img className={styles.modelImage} src={model.imageUrl} alt="완성한 내 아바타" />
        ) : (
          <div className={styles.modelBusy} role="status">
            <Spinner />
            이 화면을 떠나도 계속 만들고, 끝나면 알려 드려요
          </div>
        )}
        <Spacer />
        <div className={`${styles.footer} ${styles.buttons}`}>
          <Button loading={closet.pending} onClick={closet.onGo}>
            {closet.ready ? '코디 준비하기' : done ? '옷 넣기' : '기다리는 동안 옷 넣기'}
          </Button>
          {done && (
            <button type="button" className={styles.link} onClick={onRetryEdit}>
              값을 고쳐 다시 만들기
            </button>
          )}
        </div>
      </>
    )
  }

  const message = error ?? (failed ? making.job?.error?.message ?? '아바타를 만들지 못했어요. 다시 시도해 주세요' : null)
  const blocked = BLOCKED[errorCode] ?? null
  if (blocked) {
    // 값은 이미 저장됐다. 내 모델이 있으면 그대로, 없으면 예시 모델로 옷 넣기 · 코디를 이어 간다.
    return (
      <>
        <Progress step="confirm" hasFace={hasFace} />
        <StepHead title="지금은 아바타를 만들 수 없어요" sub={blocked} />
        {model ? (
          <img className={styles.modelImage} src={model.imageUrl} alt="지금 내 아바타" />
        ) : (
          <figure className={styles.sampleFigure}>
            <img className={styles.modelImage} src={sampleModel.src} alt="예시 모델" />
            <figcaption>그동안은 예시 모델로 보여 드려요. 내 모습이 아니에요</figcaption>
            <SampleModelPicker value={sampleModel.gender} />
          </figure>
        )}
        <p className={styles.noteLeft}>고른 값은 저장했어요. 나중에 내 아바타 화면에서 다시 만들 수 있어요.</p>
        <Spacer />
        <div className={`${styles.footer} ${styles.buttons}`}>
          <Button loading={closet.pending} onClick={closet.onGo}>
            {closet.ready ? '코디 준비하기' : '옷 넣기'}
          </Button>
        </div>
      </>
    )
  }
  return (
    <>
      <Progress step="confirm" hasFace={hasFace} />
      <StepHead title="이대로 만들까요?" sub={kinds.length ? '이 사진과 아래 값으로 만들어요' : '아래 값으로 만들어요'} />
      {kinds.length > 0 && (
        <div className={styles.usedPhotos}>
          {kinds.map((k) => (
            <button key={k} type="button" onClick={() => onEdit(k === 'face' ? 'start' : 'body')} aria-label={`${PHOTO_LABEL[k]} 바꾸기`}>
              <img src={photos[k].url} alt="" />
              {PHOTO_LABEL[k]}
            </button>
          ))}
        </div>
      )}
      {lostBody && (
        <p className={styles.noteBox}>
          전에 올린 전신 사진은 저장하지 않았어요.{' '}
          <button type="button" className={styles.inlineLink} onClick={() => onEdit('body')}>
            전신 사진 다시 올리기
          </button>
        </p>
      )}
      <Summary title="성별" sub={labelOf(GENDERS, draft.values.gender) || '고르지 않음'} onEdit={() => onEdit('start')} />
      {hasFace ? (
        <Summary title="얼굴" photoText={['얼굴 · 머리카락 · 안경', '얼굴 사진']} rows={HAIR_ROWS.filter(([k]) => draft.fixed[k])} draft={draft} photos={photos} onEdit={() => onEdit('start')}>
          <FixHair draft={draft} dispatch={dispatch} />
        </Summary>
      ) : (
        <Summary title="얼굴" rows={[SKIN_ROW, ...HAIR_ROWS]} draft={draft} onEdit={() => onEdit('faceCheck')} />
      )}
      <Summary
        title="몸"
        photoText={photos.body && ['몸 비율', '전신 사진']}
        rows={BODY_ROWS}
        draft={draft}
        note={photos.body && '체격 · 체형은 코디 추천에만 써요'}
        onEdit={() => onEdit('body')}
      />

      {making.running && !started && <p className={styles.noteBox}>아바타를 이미 만들고 있어요. 끝나면 다시 만들 수 있어요.</p>}
      {message && (
        <p className={styles.warnBox} role="alert">
          {message}
          {model && ' 지금 아바타는 그대로 남아 있어요.'}
        </p>
      )}
      {!draft.values.gender && (
        <p className={styles.warnBox} role="alert">
          성별을 골라야 만들 수 있어요.{' '}
          <button type="button" className={styles.inlineLink} onClick={() => onEdit('start')}>
            성별 고르기
          </button>
        </p>
      )}
      <Spacer />
      <div className={`${styles.footer} ${styles.buttons}`}>
        <p className={styles.privacyLine}>FASHN(해외)에서 만들어요</p>
        <Button loading={sending} inactive={making.running || !draft.values.gender} onClick={onCreate}>
          {sending ? '보내는 중' : message ? '다시 만들기' : '아바타 만들기'}
        </Button>
        {onSaveOnly && (
          <button type="button" className={styles.link} disabled={sending || !draft.values.gender} onClick={onSaveOnly}>
            지금 아바타는 그대로 두고 값만 저장
          </button>
        )}
        {message && !onSaveOnly && (
          <button type="button" className={styles.link} onClick={closet.onGo}>
            나중에 만들고 {closet.ready ? '코디 준비하기' : '옷 넣기'}
          </button>
        )}
      </div>
    </>
  )
}
