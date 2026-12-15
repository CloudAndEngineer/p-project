import { useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { DEFAULT_LOOK } from '../../../shared/renderer/look.js'
import { AvatarBust, Progress, StepHead } from './parts.jsx'
import styles from './avatar.module.css'

// 사진은 MediaPipe로 이 기기의 브라우저 안에서만 분석한다(analyzePhotos.js). 내려받는 것은 분석 모델 파일뿐이다.
const PRIVACY = '사진은 이 기기의 브라우저 안에서만 분석하고 저장하지 않아요'

// 1-1 시작: 단계 표시(아직 시작 전) → 가운데 예시 아바타 · 제목 → 아래 [사진으로 만들기] · 링크 · 개인정보 한 줄
export function StartStep({ onPhoto, onNoPhoto }) {
  return (
    <>
      <Progress stage={-1} />
      <div className={styles.startBody}>
        <AvatarBust look={DEFAULT_LOOK} width={150} height={200} alt="아바타 예시" />
        <StepHead title="내 아바타 만들기" />
      </div>
      <div className={styles.buttons}>
        <Button onClick={onPhoto}>사진으로 만들기</Button>
        <button type="button" className={styles.link} onClick={onNoPhoto}>
          사진 없이 직접 고를게요
        </button>
        <p className={styles.privacyLine}>
          <span aria-hidden="true" className={styles.lockIcon} />
          {PRIVACY}
        </p>
      </div>
    </>
  )
}

const KIND = {
  face: {
    stage: 0,
    title: '얼굴 사진을 올려 주세요',
    slot: 190,
    tips: ['정면', '밝은 곳', '이마 보이게'],
    bad: '모자 · 마스크 · 필터 · 여러 명',
    note: '이 사진으로 얼굴형 · 피부톤 · 머리색을 알아봐요',
    sheet: '얼굴 사진 올리기',
    capture: 'user',
    declined: '기본 얼굴로 시작해요. 다음 화면에서 얼굴형 · 피부톤을 직접 고르면 돼요.',
  },
  body: {
    stage: 1,
    title: '전신 사진을 올려 주세요',
    slot: 210,
    tips: ['머리~발끝', '정면 · 팔 살짝 떼기', '몸 선 보이는 옷', '거울 셀카 OK'],
    bad: '두꺼운 외투 · 앉은 자세 · 여러 명',
    note: '이 사진으로 체격 · 체형을 알아봐요 · 키는 다음 단계에서 입력',
    sheet: '전신 사진 올리기',
    capture: 'environment',
    declined: '기본 체형으로 시작해요. 다음 화면에서 체격 · 체형을 직접 고르면 돼요.',
  },
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif'

// 1-2 얼굴 사진 / 1-6 전신 사진. 처음 사진을 고를 때 한 번만 동의를 받는다(두 사진에 함께 적용).
export function PhotoStep({ kind, photo, onPick, onRemove, consent, onConsent, onNext, onSkip }) {
  const k = KIND[kind]
  const [sheet, setSheet] = useState(null) // source · consent · declined · camera
  const cameraRef = useRef(null)
  const albumRef = useRef(null)

  const openSlot = () => setSheet(consent ? 'source' : 'consent')
  const takePhoto = async () => {
    // 카메라 권한이 꺼져 있으면 안내한다(브라우저가 알려 줄 때만).
    try {
      const st = await navigator.permissions?.query({ name: 'camera' })
      if (st?.state === 'denied') return setSheet('camera')
    } catch {
      // 권한 상태를 알 수 없으면 그대로 연다.
    }
    setSheet(null)
    cameraRef.current?.click()
  }
  const fromAlbum = () => {
    setSheet(null)
    albumRef.current?.click()
  }
  const onFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onPick(file)
  }

  return (
    <>
      <Progress stage={k.stage} />
      <StepHead title={k.title} />
      <div className={styles.slot} style={{ height: k.slot }}>
        <button type="button" className={styles.slotPick} onClick={openSlot} aria-label={photo ? '사진 바꾸기' : '사진 올리기'}>
          {photo ? (
            <>
              <img src={photo.url} alt="올린 사진" />
              <span className={styles.slotChange}>바꾸기</span>
            </>
          ) : '+ 사진 올리기'}
        </button>
        {photo && (
          <button type="button" className={styles.slotRemove} aria-label="사진 지우기" onClick={onRemove}>✕</button>
        )}
      </div>
      <input ref={cameraRef} type="file" accept={ACCEPT} capture={k.capture} className={styles.hidden} onChange={onFile} data-testid={`${kind}-camera`} />
      <input ref={albumRef} type="file" accept={ACCEPT} className={styles.hidden} onChange={onFile} data-testid={`${kind}-album`} />
      <div className={styles.section}>
        <b className={styles.sectionTitle}>이런 사진이 잘 나와요</b>
        <div className={styles.tips}>
          {k.tips.map((t) => (
            <span key={t} className={styles.tip}>
              ✓ {t}
            </span>
          ))}
        </div>
        <span className={styles.tipBad}>✕ {k.bad}</span>
      </div>
      <p className={styles.noteLeft}>{k.note}</p>
      <Spacer />
      <div className={`${styles.footer} ${styles.pair}`}>
        <Button variant="outline" onClick={onSkip}>
          건너뛰기
        </Button>
        <Button inactive={!photo} onClick={onNext}>
          다음
        </Button>
      </div>

      {sheet === 'source' && (
        <Sheet
          title={k.sheet}
          onClose={() => setSheet(null)}
          footer={
            <Button variant="neutral" size="medium" onClick={() => setSheet(null)}>
              취소
            </Button>
          }
        >
          <div className={styles.sheetButtons}>
            <Button variant="outline" size="medium" onClick={takePhoto}>
              사진 찍기
            </Button>
            <Button variant="outline" size="medium" onClick={fromAlbum}>
              앨범에서 고르기
            </Button>
          </div>
        </Sheet>
      )}
      {sheet === 'consent' && (
        <Sheet
          title="얼굴 · 전신 사진을 이렇게 써요"
          onClose={() => setSheet(null)}
          footer={
            <div className={styles.pairEven}>
              <Button variant="neutral" size="medium" onClick={() => setSheet('declined')}>
                동의 안 함
              </Button>
              <Button
                size="medium"
                onClick={() => {
                  onConsent()
                  setSheet('source')
                }}
              >
                동의하고 계속
              </Button>
            </div>
          }
        >
          <div className={styles.consentRows}>
            <div className={styles.consentRow}>
              <b>쓰는 곳</b>
              <span>아바타 얼굴 · 체형 분석에만</span>
            </div>
            <div className={styles.consentRow}>
              <b>보관</b>
              <span>이 기기의 브라우저 안에서 분석하고, 사진은 저장하지 않아요</span>
            </div>
            <div className={styles.consentRow}>
              <b>안 하면</b>
              <span>사진 없이 기본 아바타로 만들어요</span>
            </div>
          </div>
          <details className={styles.noteLeft}>
            <summary>자세히 보기</summary>
            사진은 이 기기의 브라우저 안에서만 분석해요. 서버로 보내지 않고, 분석이 끝나면 지워요. 처음 한 번은 분석 도구(모델 파일)를 내려받아요.
            완성 뒤 이 사진으로 실사 내 모델을 만들 때는 사진을 밖으로 보내므로 그때 따로 동의를 받아요.
          </details>
        </Sheet>
      )}
      {sheet === 'declined' && (
        <Sheet
          title="사진 없이 만들게요"
          onClose={() => setSheet(null)}
          footer={
            <div className={styles.buttons}>
              <Button size="medium" onClick={onSkip}>
                사진 없이 계속
              </Button>
              <button type="button" className={styles.link} onClick={() => setSheet(null)}>
                다시 생각할게요
              </button>
            </div>
          }
        >
          <p className={styles.sheetText}>{k.declined}</p>
          <p className={styles.noteLeft}>사진은 나중에 아바타 수정에서도 올릴 수 있어요.</p>
        </Sheet>
      )}
      {sheet === 'camera' && (
        <Sheet
          title="카메라 접근이 꺼져 있어요"
          onClose={() => setSheet(null)}
          footer={
            <div className={styles.buttons}>
              <Button size="medium" onClick={fromAlbum}>
                앨범에서 고르기
              </Button>
              <button type="button" className={styles.link} onClick={onSkip}>
                사진 없이 계속
              </button>
            </div>
          }
        >
          <p className={styles.sheetText}>앨범에서 사진을 고르거나, 설정에서 카메라를 켜 주세요.</p>
          <p className={styles.noteLeft}>브라우저 주소창 옆 사이트 설정에서 카메라 권한을 바꿀 수 있어요.</p>
        </Sheet>
      )}
    </>
  )
}

const ROWS = {
  face: ['얼굴형 확인', '피부톤 확인', '눈·눈썹·입 확인'],
  body: ['몸 윤곽 확인', '어깨·골반 비율 확인', '체형 확인'],
}
// 품질 문제 → 몇 번째 줄에 어떤 말을 보일지
const ISSUES = {
  SIDE: [0, '옆을 보고 있어요'],
  MULTI: [0, '여러 명이에요'],
  DARK: [1, '너무 어두워요'],
  FEET_CUT: [0, '발끝이 잘렸어요'],
  LOOSE: [2, '옷이 헐렁해서 정확하지 않을 수 있어요'],
}

// 1-3 얼굴 분석 중 / 1-7 몸 분석 중. scan.status: busy · retry · issue · timeout · fail · model
// 뒤로 가기·건너뛰기는 없다. 문제가 없으면 화면이 알아서 다음으로 넘어간다.
export function ScanStep({ kind, scan, attempt = 0, onReupload, onProceed, onRetry, onSkip }) {
  const rows = ROWS[kind]
  const busy = scan.status === 'busy' || scan.status === 'retry'
  const stopped = ['timeout', 'fail', 'model'].includes(scan.status)
  const issueAt = {}
  if (scan.status === 'issue')
    for (const code of scan.issues ?? []) if (ISSUES[code]) (issueAt[ISSUES[code][0]] ??= []).push(ISSUES[code][1])
  const doneCount = Math.min(rows.length - 1, Math.floor((scan.elapsed ?? 0) / 1200))

  let title = '사진을 살펴보고 있어요'
  let note = null
  if (scan.status === 'retry') {
    title = '분석을 준비하고 있어요'
    note = '분석 도구를 받는 중에 연결이 끊겨 한 번 더 받고 있어요'
  } else if (scan.status === 'model') {
    title = '분석 도구를 내려받지 못했어요'
    note = '인터넷 연결을 확인하고 다시 시도해 주세요.'
  } else if (scan.status === 'timeout') {
    title = '분석이 오래 걸려요'
    note = '분석을 멈췄어요. 다시 시도하거나 사진 없이 계속해 주세요.'
  } else if (scan.status === 'fail') {
    title = '사진을 분석하지 못했어요'
    note = '다시 분석하거나 사진 없이 계속해 주세요.'
  } else if (scan.status === 'issue') {
    title = '사진을 확인해 주세요'
  } else if ((scan.elapsed ?? 0) >= 8000) {
    note = '조금만 기다려 주세요. 이 기기 안에서 분석하느라 시간이 조금 더 걸려요'
  }

  const rowState = (i) => {
    if (issueAt[i]) return ['issue', '확인 필요']
    if (scan.status === 'issue') return ['done', '완료']
    if (i < doneCount) return ['done', '완료']
    if (stopped) return ['stop', '중단']
    if (i === doneCount && busy) return ['busy', '확인 중']
    return ['todo', '대기']
  }

  return (
    <>
      <Progress stage={kind === 'face' ? 0 : 1} />
      <div className={styles.scanFigure} aria-hidden="true">
        <svg viewBox="0 0 110 140">
          {kind === 'face' ? (
            <path d="M55 12 C80 12 88 34 88 58 C88 88 72 108 55 108 C38 108 22 88 22 58 C22 34 30 12 55 12 Z" fill="none" stroke="var(--color-olive)" strokeWidth="2" strokeDasharray="5 4" />
          ) : (
            <path
              d="M55 6 a11 11 0 1 1 0 22 a11 11 0 1 1 0 -22 M40 34 h30 l8 40 h-8 l-3 60 h-9 l-3 -40 l-3 40 h-9 l-3 -60 h-8 Z"
              fill="none"
              stroke="var(--color-olive)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}
        </svg>
      </div>
  <StepHead title={title} sub={busy ? PRIVACY : scan.status === 'issue' || stopped ? `사진을 바꿔 최대 5번까지 시도할 수 있어요 (${attempt}/5)` : undefined} />
      <ul className={styles.rows} aria-live="polite">
        {scan.status === 'retry' && (
          <li className={styles.row}>
            <div className={styles.rowHead}>
              <span>분석 도구 준비 (처음 한 번)</span>
              <span className={styles.rowState} data-state="busy">
                다시 받는 중 (자동 1회)
              </span>
            </div>
          </li>
        )}
        {rows.map((r, i) => {
          const [st, label] = rowState(i)
          return (
            <li key={r} className={styles.row}>
              <div className={styles.rowHead}>
                <span>{r}</span>
                <span className={styles.rowState} data-state={st}>
                  {label}
                </span>
              </div>
              {issueAt[i] && <span className={styles.issue}>{issueAt[i].join(' · ')}</span>}
            </li>
          )
        })}
      </ul>
      {note && <p id="photo-analysis-note" role={stopped ? "alert" : "status"} className={styles.noteBox}>{note}</p>}
      <Spacer />
      {scan.status === 'issue' && (
        <div className={`${styles.footer} ${styles.pairEven}`}>
          <Button variant="outline" onClick={onReupload}>
            다시 올리기
          </Button>
          <Button onClick={onProceed}>이대로 진행</Button>
        </div>
      )}
      {stopped && attempt < 5 && (
        <div className={`${styles.footer} ${styles.pairEven}`}>
          <Button variant="outline" onClick={onSkip}>
            사진 없이 계속
          </Button>
          <Button aria-describedby={note ? "photo-analysis-note" : undefined} onClick={onRetry}>다시 분석하기</Button>
        </div>
      )}
      {stopped && attempt >= 5 && <p className={styles.noteBox}>5번 시도했지만 분석하지 못했어요. 기본값과 직접 고른 값으로 계속합니다.</p>}
    </>
  )
}
