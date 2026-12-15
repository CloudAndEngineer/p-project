import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { createMyModel, modelCase, sentPhoto } from '../model/personModel.js'
import styles from './avatar.module.css'

// 실사 내 모델(PRD v5 5-1 · F-18). 아바타를 저장한 뒤 FASHN으로 옷을 입혀 볼 사람 이미지를 한 장 만든다.
// 보내는 것은 사진 경우로 정한다(personModel.js). 사진이 나가는 경우는 그 사진을 해외로 보내는 데 동의해야 시작한다
// (사진별 동의, 5-1 [제안]). 사진이 나가지 않는 ①은 auto면 바로 시작한다.
const SENT_TEXT = {
  NONE: '고른 값(성별 · 키 · 체격 · 피부 · 머리)으로 만든 설명만 보내요. 사진은 보내지 않아요.',
  BODY: '전신 사진을 FitMe 서버에 내 모델로 저장해요. 새로 그리지 않고, 옷을 입혀 볼 때 이 사진을 보내요.',
  BOTH: '전신 사진을 FitMe 서버에 내 모델로 저장해요. 새로 그리지 않고, 옷을 입혀 볼 때 이 사진을 보내요. 얼굴 사진은 보내지 않아요.',
  FACE: '얼굴 사진과 고른 값으로 만든 설명을 보내요. 얼굴 · 머리는 사진을, 몸 · 키는 고른 값을 따라요.',
}
const PHOTO_NAME = { face: '얼굴 사진', body: '전신 사진' }

export function MyModelCard({ facePhoto = null, bodyPhoto = null, auto = false, current = null }) {
  const queryClient = useQueryClient()
  const kind = modelCase({ face: facePhoto, body: bodyPhoto })
  const photo = sentPhoto(kind)
  const [agreed, setAgreed] = useState(false)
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
      const input = withPhotos ? { face: facePhoto, body: bodyPhoto } : { face: null, body: null }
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
    [facePhoto, bodyPhoto, queryClient],
  )

  const started = useRef(false)
  useEffect(() => {
    if (!auto || photo || started.current) return
    started.current = true
    run()
  }, [auto, photo, run])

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
          {state.kind === 'BODY' || state.kind === 'BOTH' ? '전신 사진을 내 모델로 저장하고 있어요…' : '내 모델을 만들고 있어요… 30초쯤 걸려요'}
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
          <p className={styles.noteBox}>
            {SENT_TEXT[kind]} {photo === 'body' ? '입혀 볼 때는 가상 피팅 서비스(FASHN, 해외)를 써요.' : '가상 피팅 서비스(FASHN, 해외)에서 만들어요.'}
          </p>
          {photo && (
            <label className={styles.modelConsent}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              {photo === 'body'
                ? '[필수] 전신 사진을 FitMe 서버에 내 모델로 저장하고, 옷을 입혀 볼 때 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.'
                : `[필수] ${PHOTO_NAME[photo]}을 해외 가상 피팅 서비스(FASHN)로 보내 내 모델을 만드는 데 동의해요.`}
            </label>
          )}
          <Button variant="outline" size="medium" inactive={Boolean(photo) && !agreed} onClick={() => run()}>
            {state.status === 'error' ? '다시 시도' : current?.imageUrl ? '내 모델 다시 만들기' : '내 모델 만들기'}
          </Button>
          {photo && (
            <button type="button" className={styles.linkSmall} onClick={() => run(false)}>
              사진은 보내지 않고 고른 값으로만 만들기
            </button>
          )}
        </>
      )}
    </section>
  )
}
