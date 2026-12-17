import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useSampleModel } from '../../../shared/renderer/usePersonImage.js'
import { SampleModelPicker } from '../../../shared/ui/SampleModelPicker.jsx'
import { effectiveHeight } from '../model/draft.js'
import { BANGS, BONE_TYPES, BUILD_LEVELS, GENDERS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, MORE_HAIR_COLORS, SKIN_TONES, labelOf } from '../model/options.js'
import { Progress, StepHead, ValueBadge } from './parts.jsx'
import styles from './avatar.module.css'

const FACE_ROWS = [
  ['skinTone', '피부톤', (v) => labelOf(SKIN_TONES, v.skinTone)],
  ['hairLength', '머리 길이', (v) => labelOf(HAIR_LENGTHS, v.hairLength) || '성별 기본'],
  ['hairColor', '머리색', (v) => labelOf([...HAIR_COLORS, ...MORE_HAIR_COLORS], v.hairColor)],
  ['bangs', '앞머리', (v) => labelOf(BANGS, v.bangs)],
  ['glasses', '안경', (v) => labelOf(GLASSES, v.glasses)],
]
const BODY_ROWS = [
  ['gender', '성별', (v) => labelOf(GENDERS, v.gender)],
  ['heightCm', '키', (v) => `${effectiveHeight(v)}cm`],
  ['buildLevel', '체격', (v) => labelOf(BUILD_LEVELS, v.buildLevel)],
  ['boneType', '체형', (v) => labelOf(BONE_TYPES, v.boneType)],
]
const PHOTO_NAME = { face: '얼굴 사진', body: '전신 사진' }
// 다시 눌러도 오늘은 만들 수 없는 실패: 하루 횟수를 다 씀 · 서비스를 쓸 수 없음(키 · 크레딧). 이때는 예시 모델로 이어 간다(avatar.md 1-11).
const BLOCKED = {
  DAILY_LIMIT: '오늘 아바타를 만들 수 있는 횟수를 다 썼어요. 내일 다시 만들 수 있어요.',
  AI_UNAVAILABLE: '지금은 아바타를 만들 수 없어요. 잠시 뒤에 다시 만들어 주세요.',
}
const PHOTO_USE = { face: '얼굴 · 머리를 닮게 해요', body: '체형을 닮게 해요' }

function Summary({ title, rows, draft, onEdit }) {
  return (
    <section className={styles.summaryCard} aria-label={title}>
      <div className={styles.sectionHead}>
        <b className={styles.sectionTitle}>{title}</b>
        <Button variant="outline" size="small" onClick={onEdit} aria-label={`${title} 수정`}>
          수정
        </Button>
      </div>
      <dl className={styles.summaryRows}>
        {rows.map(([key, label, text]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              {text(draft.values)}
              <ValueBadge draft={draft} k={key} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// 1-10 최종 확인 → 만드는 중 · 완성 · 실패.
// [아바타 만들기]를 눌러야 처음으로 외부(FASHN)에 보낸다. 사진은 종류마다 동의한 것만 보낸다(PRD v5 5-1 · F-18 · F-20).
// photos: 분석을 마쳐 참고로 쓸 수 있는 사진 { face, body }. lostPhotos: 이어 하기로 사진이 사라진 경우
export function ConfirmStep({ draft, photos, lostPhotos, started, making, model, sending, error, errorCode, onEdit, onCreate, onSaveOnly, onRetryEdit, closet }) {
  const sampleModel = useSampleModel()
  const [agreed, setAgreed] = useState({ face: false, body: false })
  const kinds = ['face', 'body'].filter((k) => photos[k])
  const create = () => onCreate({ face: agreed.face, body: agreed.body })
  const failed = started && !making.running && making.failed

  if (started && !failed) {
    const done = !making.running && model
    return (
      <>
        <Progress step="confirm" done={Boolean(done)} />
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
        <Progress step="confirm" />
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
      <Progress step="confirm" />
      <StepHead title="이대로 만들까요?" sub="아래 값으로 설명문을 만들어 아바타를 그려요" />
      <Summary title="얼굴" rows={FACE_ROWS} draft={draft} onEdit={() => onEdit('faceCheck')} />
      <Summary title="몸" rows={BODY_ROWS} draft={draft} onEdit={() => onEdit('body')} />

      <section className={styles.modelCard} aria-label="사진 보내기 동의">
        <b className={styles.sectionTitle}>
          사진 보내기 <small>선택</small>
        </b>
        {kinds.length > 0 ? (
          <>
            <p className={styles.noteLeft}>체크한 사진만 해외 서비스(FASHN)로 보내 아바타를 만들어요. 체크하지 않아도 만들 수 있어요.</p>
            {kinds.map((k) => (
              <label key={k} className={styles.modelConsent}>
                <input type="checkbox" checked={agreed[k]} disabled={sending} onChange={(e) => setAgreed((a) => ({ ...a, [k]: e.target.checked }))} />
                <img src={photos[k].url} alt="" />
                <span>
                  <b>{PHOTO_NAME[k]} 보내기</b>
                  <small>{PHOTO_USE[k]}</small>
                </span>
              </label>
            ))}
          </>
        ) : (
          <p className={styles.noteLeft}>사진은 보내지 않고 위 값으로만 만들어요.</p>
        )}
        {lostPhotos && (
          <p className={styles.noteLeft}>
            이어서 만드는 중이라 사진은 남아 있지 않아요.{' '}
            <button type="button" className={styles.inlineLink} onClick={() => onEdit('facePhoto')}>
              얼굴 사진 다시 고르기
            </button>
          </p>
        )}
      </section>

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
          <button type="button" className={styles.inlineLink} onClick={() => onEdit('body')}>
            성별 고르기
          </button>
        </p>
      )}
      <Spacer />
      <div className={`${styles.footer} ${styles.buttons}`}>
        <Button loading={sending} inactive={making.running || !draft.values.gender} onClick={create}>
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
