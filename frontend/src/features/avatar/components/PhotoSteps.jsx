import { useId } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { labelOf, SKIN_TONES, FACE_SHAPES, BUILD_LEVELS } from '../model/options.js'
import { PhotoOverlay, StepHeader } from './FlowParts.jsx'
import styles from './flow.module.css'

function PhotoSlot({ name, hint, photo, onPick }) {
  const id = useId()
  return (
    <div className={styles.photoSlot}>
      <label htmlFor={id} className={`${styles.photoPick} ${photo ? styles.photoPickFilled : ''}`}>
        <input id={id} className={styles.photoInput} type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
        {photo ? (
          <>
            <img className={styles.photoImg} src={photo.url} alt={`선택한 ${name}`} />
            <span className={styles.photoCheck} aria-hidden="true">
              ✓
            </span>
          </>
        ) : (
          <>
            <span className={styles.photoPlus} aria-hidden="true">
              +
            </span>
            <span>{name} 고르기</span>
          </>
        )}
      </label>
      <b className={styles.photoName}>{name}</b>
      <span className={styles.photoHint}>{hint}</span>
    </div>
  )
}

// A0 · 사진 넣기. 사진 이용 동의(FR-02) 뒤에만 분석을 시작한다.
export function PhotoStep({ photos, onPick, consent, onConsent, onAnalyze, onManual }) {
  const hasPhoto = Boolean(photos.face || photos.body)
  return (
    <>
      <StepHeader step="1 / 4 · 내 아바타 만들기" title={'사진 2장이면\n나와 닮은 아바타가 돼요'} />
      <div className={styles.photos}>
        <PhotoSlot name="얼굴 사진" hint="정면 · 자연광 · 화장 연하게" photo={photos.face} onPick={(f) => onPick('face', f)} />
        <PhotoSlot name="전신 사진" hint="머리~발끝 · 몸에 붙는 옷" photo={photos.body} onPick={(f) => onPick('body', f)} />
      </div>
      <label className={styles.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => onConsent(e.target.checked)} />
        <span>
          <b>사진 분석에 동의해요</b>
          <br />
          사진은 이 기기 안에서만 분석하고 서버로 보내지 않아요. 아바타를 만들면 바로 지워요. 분석 결과는 다음 화면에서 고칠 수 있어요.
        </span>
      </label>
      <Spacer />
      <div className={styles.stack}>
        <Button inactive={!consent || !hasPhoto} onClick={onAnalyze}>
          분석 시작
        </Button>
        {(!consent || !hasPhoto) && (
          <p className={styles.note}>{!hasPhoto ? '사진을 한 장 이상 골라 주세요' : '사진 분석에 동의해야 시작할 수 있어요'}</p>
        )}
        <Button variant="ghost" size="small" onClick={onManual}>
          사진 없이 직접 입력할게요
        </Button>
      </div>
    </>
  )
}

function ScanBadge({ status, okText }) {
  const cls = status === 'ok' ? styles.scanBadgeOk : status === 'fail' ? styles.scanBadgeFail : ''
  const text = status === 'ok' ? okText : status === 'fail' ? '분석 실패 · 기본값' : 'MediaPipe 분석 중…'
  return (
    <span className={`${styles.scanBadge} ${cls}`} role="status">
      {text}
    </span>
  )
}

const pct = (v) => `${(v * 100).toFixed(2)}%`

// F1 · 얼굴 분석 중
export function FaceScanStep({ photo, scan, onNext }) {
  const r = scan.result
  const v = r?.values
  const done = scan.status !== 'busy'
  return (
    <>
      <StepHeader step="2 / 4 · 얼굴" title="얼굴을 살펴보고 있어요" />
      <PhotoOverlay
        src={photo.url}
        aspect={r?.aspect ?? scan.aspect}
        height={320}
        lines={r?.overlay.lines}
        dashed
        dots={r?.overlay.points}
        badge={<ScanBadge status={scan.status} okText="MediaPipe · 478점" />}
      >
        {r?.overlay.cheeks.map(([x, y], i) => (
          <span key={i} className={styles.scanRing} style={{ left: pct(x), top: pct(y) }} />
        ))}
        {r && (
          <span className={styles.skinMeasured}>
            <i style={{ background: r.metrics.skinHex }} />
            <span>볼 피부색 측정</span>
          </span>
        )}
      </PhotoOverlay>
      <div className={styles.metrics}>
        <div className={styles.metric}>
          <span>얼굴형{r ? ` · 길이/폭 ${r.metrics.ratio.toFixed(2)}` : ''}</span>
          <b className={styles.metricDone}>{v ? labelOf(FACE_SHAPES, v.faceShape) : done ? '기본값' : '진행 중…'}</b>
        </div>
        <div className={styles.metric}>
          <span>피부톤{r ? ` · ITA ${Math.round(r.metrics.ita)}°` : ''}</span>
          <b className={styles.metricDone}>{v ? labelOf(SKIN_TONES, v.skinTone) : done ? '기본값' : '진행 중…'}</b>
        </div>
        <div className={styles.metric}>
          <span>퍼스널 컬러 · 머리색 대비</span>
          <b>{v ? (v.personalColor === 'UNKNOWN' ? '확인 필요' : '완료') : done ? '기본값' : '진행 중…'}</b>
        </div>
      </div>
      {scan.status === 'fail' && <p className={styles.error}>얼굴을 찾지 못했어요. 기본값으로 시작하고 다음 화면에서 고칠 수 있어요.</p>}
      <Spacer />
      <p className={styles.note}>조명이 노랗거나 어두우면 피부톤이 다르게 나올 수 있어요.</p>
      <Button inactive={!done} onClick={onNext}>
        {done ? '결과 확인하기' : '분석하고 있어요'}
      </Button>
    </>
  )
}

// B0 · 전신 분석 중
export function BodyScanStep({ photo, scan, onNext }) {
  const r = scan.result
  const m = r?.metrics
  const done = scan.status !== 'busy'
  return (
    <>
      <StepHeader step="3 / 4 · 몸" title="몸의 비율을 재고 있어요" />
      <PhotoOverlay
        src={photo.url}
        aspect={r?.aspect ?? scan.aspect}
        height={340}
        lines={r ? [...r.overlay.bones, [[0.06, r.overlay.topY], [0.06, r.overlay.bottomY]]] : []}
        extraLines={r?.overlay.rows.map(([, l]) => l)}
        badge={<ScanBadge status={scan.status} okText="MediaPipe · 33점" />}
      >
        {r?.overlay.rows.map(([t, l]) => (
          <span key={t} className={styles.rowLabel} style={{ left: pct(l[1][0]), top: pct(l[1][1]) }}>
            {t}
          </span>
        ))}
      </PhotoOverlay>
      <div className={styles.metrics}>
        {m ? (
          <>
            <div className={styles.metric}>
              <span>머리 대비 키</span>
              <b>
                {m.headsTall.toFixed(1)}등신 → 약 {r.values.heightCm}cm
              </b>
            </div>
            <div className={styles.metric}>
              <span>어깨 폭 / 키</span>
              <b>{Math.round(m.shoulderR * 100)}%</b>
            </div>
            <div className={styles.metric}>
              <span>허리 / 어깨</span>
              <b>{Math.round(m.waistR * 100)}%</b>
            </div>
            <div className={styles.metric}>
              <span>체격</span>
              <b>{labelOf(BUILD_LEVELS, r.values.buildLevel)}</b>
            </div>
          </>
        ) : (
          <div className={styles.metric}>
            <span>상태</span>
            <b>{done ? '기본값 사용' : '분석 중…'}</b>
          </div>
        )}
      </div>
      {scan.status === 'fail' && <p className={styles.error}>몸을 찾지 못했어요. 기본값으로 시작하고 다음 화면에서 고칠 수 있어요.</p>}
      <Spacer />
      <p className={styles.note}>사진만으로는 실제 키를 알 수 없어요. 다음 화면에서 꼭 확인해 주세요.</p>
      <Button inactive={!done} onClick={onNext}>
        {done ? '결과 확인하기' : '분석하고 있어요'}
      </Button>
    </>
  )
}
