import { useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { MAX_ATTEMPTS, canUsePhoto, isScanning } from '../model/photoScan.js'
import { Progress, StepHead } from './parts.jsx'
import styles from './avatar.module.css'

// 사진은 MediaPipe로 이 기기의 브라우저 안에서만 분석한다(analyzePhotos.js). 내려받는 것은 분석 모델 파일뿐이다.
const PRIVACY = '사진은 이 기기의 브라우저 안에서만 분석하고 저장하지 않아요'

const KIND = {
  face: {
    slot: 220,
    tips: ['정면', '밝은 곳', '이마 보이게'],
    bad: '모자 · 마스크 · 필터 · 여러 명',
    note: '이 사진으로 피부톤 · 머리 · 안경을 미리 골라 둬요',
    sheet: '얼굴 사진 올리기',
    capture: 'user',
    declined: '다음 화면에서 피부톤 · 머리 · 안경을 직접 고르면 돼요.',
  },
  body: {
    slot: 210,
    tips: ['머리~발끝', '정면 · 팔 살짝 떼기', '몸 선 보이는 옷', '거울 셀카 OK'],
    bad: '두꺼운 외투 · 앉은 자세 · 여러 명',
    note: '이 사진으로 체격 · 체형을 미리 골라 둬요. 키는 사진으로 알 수 없어요',
    sheet: '전신 사진 올리기',
    capture: 'environment',
    declined: '이 화면에서 체격 · 체형을 직접 고르면 돼요.',
  },
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif'

const ISSUES = {
  SIDE: '옆을 보고 있어요',
  MULTI: '여러 명이에요',
  DARK: '너무 어두워요',
  FEET_CUT: '발끝이 잘렸어요',
  LOOSE: '옷이 헐렁해서 정확하지 않을 수 있어요',
}
const STOPPED = {
  model: '분석 도구를 내려받지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
  timeout: '분석이 오래 걸려서 멈췄어요. 다시 시도하거나 다른 사진을 골라 주세요.',
  fail: '이 사진에서 값을 찾지 못했어요. 다시 시도하거나 다른 사진을 골라 주세요.',
}

// 분석 상태 한 줄. 사진을 고른 화면에 그대로 보인다(따로 "분석 중" 화면으로 넘기지 않는다).
function ScanStatus({ kind, scan, onRetry, onAccept }) {
  const { status } = scan
  if (isScanning(scan)) {
    return (
      <p className={styles.scanLine} role="status">
        <Spinner />
        {status === 'retry' ? '분석 도구를 한 번 더 받고 있어요' : scan.slow ? '조금만 더 기다려 주세요. 이 기기 안에서 분석하고 있어요' : '사진을 살펴보고 있어요'}
      </p>
    )
  }
  if (canUsePhoto(scan)) {
    return (
      <p className={styles.scanDone} role="status">
        ✓ {kind === 'face' ? '사진에서 값을 골라 뒀어요. 다음 화면에서 확인해 주세요' : '체격 · 체형을 골라 뒀어요. 아래에서 확인해 주세요'}
      </p>
    )
  }
  if (status === 'exhausted') {
    return (
      <p className={styles.warnBox} role="alert">
        {MAX_ATTEMPTS}번 시도했지만 사진을 쓰지 못했어요. 값을 직접 골라 주세요.
      </p>
    )
  }
  if (status === 'issue') {
    return (
      <div className={styles.warnBox} role="alert">
        {scan.issues.map((c) => ISSUES[c]).filter(Boolean).join(' · ')}. 다른 사진을 고르거나 이대로 쓸 수 있어요 ({scan.fails}/{MAX_ATTEMPTS})
        <Button variant="outline" size="small" onClick={onAccept}>
          이대로 쓰기
        </Button>
      </div>
    )
  }
  if (STOPPED[status]) {
    return (
      <div className={styles.warnBox} role="alert">
        {STOPPED[status]} ({scan.fails}/{MAX_ATTEMPTS})
        <Button variant="outline" size="small" onClick={onRetry}>
          다시 분석하기
        </Button>
      </div>
    )
  }
  return null
}

// 사진 칸 + 안내 + 분석 상태. 고르면 바로 분석한다. 처음 고를 때 한 번만 브라우저 분석 동의를 받는다(얼굴 · 전신 공통).
// withoutPhoto: 동의하지 않거나 카메라를 쓸 수 없을 때 [사진 없이 계속]
export function PhotoPicker({ kind, photo, scan, consent, onConsent, onPick, onRemove, onRetry, onAccept, withoutPhoto }) {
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
      {scan.status !== 'exhausted' && (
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
      )}
      <input ref={cameraRef} type="file" accept={ACCEPT} capture={k.capture} className={styles.hidden} onChange={onFile} data-testid={`${kind}-camera`} />
      <input ref={albumRef} type="file" accept={ACCEPT} className={styles.hidden} onChange={onFile} data-testid={`${kind}-album`} />
      <ScanStatus kind={kind} scan={scan} onRetry={onRetry} onAccept={onAccept} />
      {!photo && scan.status !== 'exhausted' && (
        <div className={styles.section}>
          <div className={styles.tips}>
            {k.tips.map((t) => (
              <span key={t} className={styles.tip}>
                ✓ {t}
              </span>
            ))}
          </div>
          <span className={styles.tipBad}>✕ {k.bad}</span>
          <p className={styles.noteLeft}>{k.note}</p>
        </div>
      )}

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
              <span>얼굴 · 체형 값을 미리 고르는 데만</span>
            </div>
            <div className={styles.consentRow}>
              <b>보관</b>
              <span>이 기기의 브라우저 안에서 분석하고, 사진은 저장하지 않아요</span>
            </div>
            <div className={styles.consentRow}>
              <b>안 하면</b>
              <span>사진 없이 값을 직접 골라 만들어요</span>
            </div>
          </div>
          <details className={styles.noteLeft}>
            <summary>자세히 보기</summary>
            사진은 이 기기의 브라우저 안에서만 분석해요. 서버로 보내지 않고, 분석이 끝나면 지워요. 처음 한 번은 분석 도구(모델 파일)를 내려받아요.
            아바타를 만들 때 참고용으로 사진을 밖으로 보낼지는 마지막 화면에서 사진마다 따로 물어봐요.
          </details>
        </Sheet>
      )}
      {sheet === 'declined' && (
        <Sheet
          title="사진 없이 만들게요"
          onClose={() => setSheet(null)}
          footer={
            <div className={styles.buttons}>
              <Button size="medium" onClick={withoutPhoto}>
                사진 없이 계속
              </Button>
              <button type="button" className={styles.link} onClick={() => setSheet(null)}>
                다시 생각할게요
              </button>
            </div>
          }
        >
          <p className={styles.sheetText}>{k.declined}</p>
          <p className={styles.noteLeft}>사진은 나중에 아바타 다듬기에서도 올릴 수 있어요.</p>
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
              <button type="button" className={styles.link} onClick={withoutPhoto}>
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

// 1-1 얼굴 사진(선택). 아바타 만들기의 첫 화면이다.
export function FacePhotoStep({ picker, onNext, onSkip, nextLabel }) {
  const ready = canUsePhoto(picker.scan)
  return (
    <>
      <Progress step="facePhoto" />
      <StepHead title="얼굴 사진으로 시작할까요?" sub="선택이에요. 사진 없이 값을 직접 골라도 만들 수 있어요" />
      <PhotoPicker kind="face" {...picker} withoutPhoto={onSkip} />
      <p className={styles.privacyLine}>
        <span aria-hidden="true" className={styles.lockIcon} />
        {PRIVACY}
      </p>
      <Spacer />
      <div className={`${styles.footer} ${styles.buttons}`}>
        <Button inactive={!ready} onClick={onNext}>
          {nextLabel}
        </Button>
        {!ready && (
          <button type="button" className={styles.link} onClick={onSkip}>
            사진 없이 직접 고를게요
          </button>
        )}
      </div>
    </>
  )
}
