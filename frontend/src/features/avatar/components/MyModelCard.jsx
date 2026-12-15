import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { createMyModel, modelCase } from '../model/personModel.js'
import { effectiveHeight } from '../model/draft.js'
import styles from './avatar.module.css'

// 아바타 값 설명문으로 사람 모델을 만들고, 각 사진은 종류별 동의가 있을 때만 참조로 보낸다.
const SENT_TEXT = {
  NONE: '확인한 성별 · 키 · 체격 · 피부 · 머리 값으로 설명문을 만들어 보내요. 사진은 보내지 않아요.',
  BODY: '전신 사진은 동의할 때만 체형 참고용으로 보내요. 키와 확인한 체격 값도 설명문에 담아요.',
  BOTH: '얼굴·전신 사진은 각각 동의할 때만 참고용으로 보내요. 확인한 값은 설명문에 함께 담아요.',
  FACE: '얼굴 사진은 동의할 때만 얼굴 참고용으로 보내요. 확인한 얼굴·몸 값도 설명문에 담아요.',
}
const PHOTO_NAME = { face: '얼굴 사진', body: '전신 사진' }

export function MyModelCard({ facePhoto = null, bodyPhoto = null, values = null, auto = false, current = null }) {
  const queryClient = useQueryClient()
  const kind = modelCase({ face: facePhoto, body: bodyPhoto })
  const [faceAgreed, setFaceAgreed] = useState(false)
  const [bodyAgreed, setBodyAgreed] = useState(false)
  const [state, setState] = useState({ status: 'idle' })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // withPhotos=false: 사진을 보내지 않고 값으로만(①) 만든다
  const run = useCallback(
    async (withPhotos = true) => {
      const input = { values: values ? { ...values, heightCm: effectiveHeight(values) } : undefined,
        face: withPhotos && faceAgreed ? facePhoto : null, body: withPhotos && bodyAgreed ? bodyPhoto : null }
      const used = modelCase(input)
      setState({ status: 'busy', kind: used })
      try {
        const model = await createMyModel(input, () => alive.current)
        if (!model || !alive.current) return
        queryClient.setQueryData(queryKeys.fitting, (s) => (s ? { ...s, model } : s))
        queryClient.invalidateQueries({ queryKey: queryKeys.fitting })
        logEvent('person_model_created', { photo_case: used.toLowerCase() })
        setState({ status: 'done', imageUrl: model.imageUrl })
      } catch (e) {
        if (alive.current) setState({ status: 'error', message: e?.message || '내 모델을 만들지 못했어요. 다시 시도해 주세요' })
      }
    },
    [facePhoto, bodyPhoto, values, faceAgreed, bodyAgreed, queryClient],
  )

  const started = useRef(false)
  useEffect(() => {
    if (!auto || facePhoto || bodyPhoto || started.current) return
    started.current = true
    run()
  }, [auto, facePhoto, bodyPhoto, run])

  const imageUrl = state.status === 'done' ? state.imageUrl : current?.imageUrl
  const busy = state.status === 'busy'

  return (
    <section className={styles.modelCard} aria-label="실사 내 모델">
      <div className={styles.modelHead}>
        <b>실사 내 모델</b>
        <span className={styles.noteLeft}>옷을 입혀 볼 때 쓰는 사람 이미지예요</span>
      </div>
      {imageUrl && !busy && <img className={styles.modelImage} src={imageUrl} alt="실사 내 모델" />}
      {busy && (
        <div className={styles.modelBusy} role="status">
          <Spinner />
          '확인한 값과 동의한 사진 참조로 내 모델을 만들고 있어요…'
        </div>
      )}
      {state.status === 'error' && (
        <p className={styles.warnBox} role="alert">
          {state.message}
        </p>
      )}
      {state.status === 'done' && <p className={styles.noteLeft}>내 모델을 저장했어요. 옷을 입혀 볼 때 이 모습을 써요.</p>}
      {!busy && state.status !== 'done' && (
        <>
          <p className={styles.noteBox}>{SENT_TEXT[kind]} 가상 피팅 서비스(FASHN, 해외)에서 만들어요.</p>
          {facePhoto && (
            <label className={styles.modelConsent}>
              <input type="checkbox" checked={faceAgreed} onChange={(e) => setFaceAgreed(e.target.checked)} />
              {PHOTO_NAME.face}을 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.
            </label>
          )}
          {bodyPhoto && (
            <label className={styles.modelConsent}>
              <input type="checkbox" checked={bodyAgreed} onChange={(e) => setBodyAgreed(e.target.checked)} />
              {PHOTO_NAME.body}을 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.
            </label>
          )}
          <Button variant="outline" size="medium" onClick={() => run()}>
            {state.status === 'error' ? '다시 시도' : current?.imageUrl ? '내 모델 다시 만들기' : '내 모델 만들기'}
          </Button>
          {(facePhoto || bodyPhoto) && (
            <button type="button" className={styles.linkSmall} onClick={() => run(false)}>
              사진을 보내지 않고 확인한 값으로만 만들기
            </button>
          )}
        </>
      )}
    </section>
  )
}
