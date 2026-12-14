import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { isMockPath } from '../../../shared/api/client.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Alert } from '../../../shared/ui/Alert.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import text from '../../../shared/ui/text.module.css'
import { AVERAGE_HEIGHT, BUILD_LEVELS, GENDERS, HEIGHT_MIN } from '../../avatar/model/options.js'
import { fittingApi, useFittingJob } from '../api/fittingApi.js'
import { CATEGORIES, CATEGORY_OF_SLOT, fileToJpegDataUri, personBodyFromAvatar } from '../model/personBody.js'
import styles from './TryOnLabPage.module.css'

// [제안] 가상 피팅 시제품(docs/research/virtual-fitting.md). 기존 화면과 따로 둔 실험 페이지다.
// ① 아바타 값으로 사람 모델 만들기 → ② 옷 사진 고르기 → ③ 입혀 보기
const PHOTO_IMAGE = /^(https:\/\/|data:image\/(jpeg|png|webp);)/
const PROVIDER_LABEL = { mock: '브라우저 가짜 API', fake: '백엔드 가짜 제공자', fashn: 'FASHN (실제 AI)' }

export default function TryOnLabPage() {
  const navigate = useNavigate()
  const avatar = useMyAvatar()
  const closet = useOwnedCloset()
  const status = useQuery({ queryKey: ['fitting', 'status'], queryFn: fittingApi.status })
  const provider = status.data?.provider

  // 고치기 전에는 저장된 아바타 값을 그대로 쓴다
  const [edited, setEdited] = useState(null)
  const body = edited ?? (avatar.isFetched ? personBodyFromAvatar(avatar.data) : null)

  const [personJobId, setPersonJobId] = useState(null)
  const [garment, setGarment] = useState(null) // { image, category, label }
  const [photoError, setPhotoError] = useState(null)
  const [tryOnJobId, setTryOnJobId] = useState(null)

  const createPerson = useMutation({
    mutationFn: fittingApi.createPersonModel,
    onSuccess: (job) => {
      setPersonJobId(job.jobId)
      setTryOnJobId(null)
    },
  })
  const person = useFittingJob(personJobId)
  const personImage = person.data?.status === 'SUCCEEDED' ? person.data.imageUrl : null

  const createTryOn = useMutation({ mutationFn: fittingApi.createTryOn, onSuccess: (job) => setTryOnJobId(job.jobId) })
  const tryOn = useFittingJob(tryOnJobId)

  const photoGarments = closet.items.filter((g) => g.imageUrl && PHOTO_IMAGE.test(g.imageUrl) && CATEGORY_OF_SLOT[g.slot])

  async function onPickFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPhotoError(null)
    try {
      const image = await fileToJpegDataUri(file)
      setGarment({ image, category: garment?.category ?? 'TOP', label: '올린 사진' })
      setTryOnJobId(null)
    } catch (err) {
      setPhotoError(err.message)
    }
  }

  // 키를 직접 고치지 않았으면 성별을 바꿀 때 그 성별의 평균 키로 따라간다
  const [heightTouched, setHeightTouched] = useState(false)
  const update = (key, value) => {
    if (key === 'heightCm') setHeightTouched(true)
    const next = { ...body, [key]: value }
    if (key === 'gender' && !heightTouched && !avatar.data?.body?.heightCm) next.heightCm = AVERAGE_HEIGHT[value] ?? AVERAGE_HEIGHT.NONE
    setEdited(next)
  }
  const personRunning = createPerson.isPending || person.data?.status === 'RUNNING'
  const tryOnRunning = createTryOn.isPending || tryOn.data?.status === 'RUNNING'

  return (
    <Screen gap={16}>
      <TopBar onBack={() => navigate(-1)} />
      <div className={text.titleBlock}>
        <span className={styles.badge}>실험 · 가상 피팅 시제품</span>
        <h1 className={text.title}>실제처럼 입혀 보기</h1>
        <p className={text.lead}>내 아바타 값으로 사람 모델을 만들고, 내 옷 사진을 입혀 봐요.</p>
      </div>

      {provider && provider !== 'fashn' && (
        <Alert>
          <span>
            지금은 <b>{PROVIDER_LABEL[provider] ?? provider}</b>로 흐름만 보여 줘요. 결과 그림은 실제 합성이 아니에요.
            {isMockPath('/fitting') ? ' 실제 서버에 붙이려면 frontend/.env.local에 VITE_API_MOCK_EXCEPT=/fitting을 넣어요.' : ' 백엔드에 FASHN_API_KEY를 넣으면 실제 AI로 바뀌어요.'}
          </span>
        </Alert>
      )}
      {status.isError && <Alert tone="error">가상 피팅 서버에 연결하지 못했어요. 백엔드(8080)가 켜져 있는지 확인해 주세요.</Alert>}

      {/* ① 사람 모델 */}
      <section className={styles.card} aria-labelledby="step-person">
        <h2 id="step-person" className={styles.step}><span>1</span> 사람 모델</h2>
        {!body ? (
          <Spinner />
        ) : (
          <>
            <p className={styles.hint}>{avatar.data ? '내 아바타 값을 가져왔어요. 바꿔 봐도 돼요.' : '아바타가 없어 기본값으로 채웠어요.'}</p>
            <div className={styles.fields}>
              <label>
                성별
                <select value={body.gender} onChange={(e) => update('gender', e.target.value)}>
                  {GENDERS.map((g) => <option key={g.code} value={g.code}>{g.label}</option>)}
                </select>
              </label>
              <label>
                키(cm)
                <input type="number" min={HEIGHT_MIN} max={210} value={body.heightCm} onChange={(e) => update('heightCm', Number(e.target.value))} />
              </label>
              <label>
                체격
                <select value={body.buildLevel} onChange={(e) => update('buildLevel', e.target.value)}>
                  {BUILD_LEVELS.map((b) => <option key={b.code} value={b.code}>{b.label}</option>)}
                </select>
              </label>
            </div>
            <Button variant={personImage ? 'outline' : 'primary'} loading={personRunning} onClick={() => createPerson.mutate(body)}>
              {personImage ? '사람 모델 다시 만들기' : '사람 모델 만들기'}
            </Button>
          </>
        )}
        {createPerson.isError && <Alert tone="error">{createPerson.error.message}</Alert>}
        <JobImage job={person.data} alt="만든 사람 모델" runningText="사람 모델을 만드는 중이에요" />
      </section>

      {/* ② 옷 */}
      <section className={styles.card} aria-labelledby="step-garment">
        <h2 id="step-garment" className={styles.step}><span>2</span> 입혀 볼 옷</h2>
        <p className={styles.hint}>옷만 나온 사진(바닥에 펼친 사진 · 쇼핑몰 상품 사진)이 가장 잘 돼요.</p>
        <label className={styles.upload}>
          옷 사진 올리기
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickFile} />
        </label>
        {photoError && <Alert tone="error">{photoError}</Alert>}
        {photoGarments.length > 0 && (
          <div className={styles.closet} role="list" aria-label="사진이 있는 내 옷">
            {photoGarments.map((g) => (
              <button
                key={g.garmentId}
                type="button"
                role="listitem"
                className={`${styles.closetItem} ${garment?.image === g.imageUrl ? styles.selected : ''}`}
                onClick={() => {
                  setGarment({ image: g.imageUrl, category: CATEGORY_OF_SLOT[g.slot], label: g.colorName ?? '내 옷' })
                  setTryOnJobId(null)
                }}
              >
                <img src={g.imageUrl} alt={g.colorName ?? '내 옷'} />
              </button>
            ))}
          </div>
        )}
        {garment && (
          <div className={styles.garmentRow}>
            <img className={styles.garmentThumb} src={garment.image} alt={garment.label} />
            <div className={styles.chips} role="radiogroup" aria-label="옷 종류">
              {CATEGORIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  role="radio"
                  aria-checked={garment.category === c.code}
                  className={`${styles.chip} ${garment.category === c.code ? styles.chipOn : ''}`}
                  onClick={() => setGarment({ ...garment, category: c.code })}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ③ 입혀 보기 */}
      <section className={styles.card} aria-labelledby="step-tryon">
        <h2 id="step-tryon" className={styles.step}><span>3</span> 입혀 보기</h2>
        {provider === 'fashn' && (
          <p className={styles.hint}>누르면 사람 모델과 옷 사진이 외부 AI(FASHN)로 보내져요. 학습에 쓰지 않고 결과는 3일 뒤 지워져요.</p>
        )}
        <Button
          inactive={!personImage || !garment}
          loading={tryOnRunning}
          onClick={() => createTryOn.mutate({ personImage, garmentImage: garment.image, category: garment.category })}
        >
          입혀 보기
        </Button>
        {(!personImage || !garment) && <p className={styles.hint}>{!personImage ? '먼저 사람 모델을 만들어 주세요.' : '입혀 볼 옷을 골라 주세요.'}</p>}
        {createTryOn.isError && <Alert tone="error">{createTryOn.error.message}</Alert>}
        <JobImage job={tryOn.data} alt="옷을 입힌 결과" runningText="옷을 입히는 중이에요" />
      </section>
    </Screen>
  )
}

function JobImage({ job, alt, runningText }) {
  if (!job) return null
  if (job.status === 'RUNNING') {
    return (
      <div className={styles.waiting} role="status">
        <Spinner /> {runningText} · {Math.round(job.elapsedMs / 1000)}초
      </div>
    )
  }
  if (job.status === 'FAILED') return <Alert tone="error">{job.error?.message ?? '실패했어요'}</Alert>
  return (
    <figure className={styles.result}>
      <img src={job.imageUrl} alt={alt} />
      <figcaption>{(job.elapsedMs / 1000).toFixed(1)}초 · {PROVIDER_LABEL[job.provider] ?? job.provider}</figcaption>
    </figure>
  )
}
