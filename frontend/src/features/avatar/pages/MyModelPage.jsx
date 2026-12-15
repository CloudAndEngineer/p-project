import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { fittingApi } from '../api/fittingApi.js'
import { createMyModel } from '../model/personModel.js'
import styles from './MyModelPage.module.css'

// 실사 내 모델 만들기(PRD v5 5-1 · F-18). 내 아바타 화면의 진입 버튼으로만 들어온다.
// 순서: ① 준비할 사진 → ② 좋은 예 · 피할 예 → ③ 사진 고르기 → ④ 확인(다시 고르기) → 만드는 중 · 실패 · 완료.
// 사진 기준은 docs/research/virtual-fitting.md 4-4(전신 사진 품질 기준)와 analyzePhotos.js가 실제로 확인하는 항목만 쓴다.
// 사진 품질 확인(이 기기 MediaPipe)은 동의한 뒤 [내 모델 만들기]를 누를 때 한다.

const KINDS = {
  body: {
    title: '전신 사진',
    sub: '내 모습 그대로 · 바로 저장돼요',
    sent: '전신 사진을 FitMe 서버에 내 모델로 저장해요. 옷을 입혀 볼 때 이 사진을 가상 피팅 서비스(FASHN, 해외)로 보내요.',
    consent: '전신 사진을 FitMe 서버에 내 모델로 저장하고, 옷을 입혀 볼 때 해외 가상 피팅 서비스(FASHN)로 보내는 데 동의해요.',
  },
  face: {
    title: '얼굴 사진',
    sub: '얼굴 · 머리는 사진, 몸 · 키는 고른 값으로',
    sent: '얼굴 사진과 고른 값(성별 · 키 · 체격 등)으로 만든 설명을 가상 피팅 서비스(FASHN, 해외)로 보내 새로 만들어요. 30~40초쯤 걸려요.',
    consent: '얼굴 사진을 해외 가상 피팅 서비스(FASHN)로 보내 내 모델을 만드는 데 동의해요.',
  },
  none: {
    title: '사진 없이',
    sub: '고른 값으로만 만들어요',
    sent: '사진은 보내지 않아요. 고른 값(성별 · 키 · 체격 · 피부 · 머리)으로 만든 설명만 가상 피팅 서비스(FASHN, 해외)로 보내 새로 만들어요.',
    consent: null,
  },
}

// 좋은 예 · 피할 예. block: 고른 사진이 이 문제면 만들지 않고 다시 고르게 한다(analyzePhotos.js가 확인하는 것만 true).
const GUIDE = {
  body: {
    good: ['정면으로 혼자 선 사진', '머리부터 발끝까지 다 보이게', '밝은 곳에서', '몸에 붙는 옷을 입고'],
    avoid: [
      { text: '사람이 안 보이는 사진', block: true },
      { text: '발끝이 잘린 사진', block: true },
      { text: '여러 명이 나온 사진', block: false },
      { text: '너무 작거나 흐린 사진', block: false },
    ],
    keep: ['배경 · 조명 · 표정 · 자세는 결과에 그대로 남아요', '헐렁한 옷이나 두꺼운 외투는 몸선이 덜 맞을 수 있어요'],
  },
  face: {
    good: ['정면을 본 얼굴', '혼자 나온 사진', '밝은 곳에서'],
    avoid: [
      { text: '얼굴이 안 보이는 사진', block: true },
      { text: '여러 명이 나온 사진', block: true },
      { text: '옆을 본 얼굴', block: false },
    ],
    keep: ['몸 · 키는 사진이 아니라 고른 값을 따라요', '같은 사진이어도 만들 때마다 생김새가 조금 달라요'],
  },
}

const BLOCK_TEXT = {
  BODY_NOT_FOUND: '사진에서 사람을 찾지 못했어요. 머리부터 발끝까지 보이는 사진을 다시 골라 주세요.',
  FEET_CUT: '발끝이 잘린 사진이에요. 하의 · 신발까지 입혀 보려면 발끝까지 보이는 사진을 골라 주세요.',
  FACE_NOT_FOUND: '사진에서 얼굴을 찾지 못했어요. 정면 얼굴이 보이는 사진을 다시 골라 주세요.',
  MULTI: '여러 명이 나온 사진이에요. 혼자 나온 사진을 골라 주세요.',
}
const BLOCKING = { body: ['FEET_CUT'], face: ['MULTI'] }

function Example({ good, cut = false, two = false }) {
  // 단순한 그림: 틀 안의 사람 모양. 잘림 · 여러 명은 피할 예.
  const figure = (x) => (
    <g key={x} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <circle cx={x} cy="16" r="6" />
      <path d={`M${x} 22v22M${x - 11} 30h22M${x} 44l-8 18M${x} 44l8 18`} />
    </g>
  )
  return (
    <svg viewBox="0 0 64 72" className={`${styles.exampleArt} ${good ? styles.artGood : styles.artBad}`} aria-hidden="true">
      <defs>
        <clipPath id={`frame-${cut ? 'c' : two ? 't' : 'g'}`}>
          <rect x="2" y="2" width="60" height="68" rx="6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#frame-${cut ? 'c' : two ? 't' : 'g'})`}>
        <g transform={cut ? 'translate(0 22)' : undefined}>{two ? [figure(22), figure(44)] : figure(32)}</g>
      </g>
      <rect x="2" y="2" width="60" height="68" rx="6" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
    </svg>
  )
}

function Steps({ current }) {
  const names = ['준비할 사진', '좋은 예 · 피할 예', '사진 고르기', '확인 · 다시 고르기']
  return (
    <div className={styles.steps} aria-label={`${current + 1}/4단계 ${names[current]}`}>
      <span className={styles.stepCount}>
        {current + 1}/4 · {names[current]}
      </span>
      <span className={styles.stepBar} aria-hidden="true">
        {names.map((n, i) => (
          <i key={n} className={i <= current ? styles.stepOn : ''} />
        ))}
      </span>
    </div>
  )
}

export default function MyModelPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const avatar = useMyAvatar()
  const fitting = useQuery({ queryKey: queryKeys.fitting, queryFn: fittingApi.status, retry: false })
  const current = fitting.data?.model ?? null

  const [step, setStep] = useState('prepare') // prepare · guide · confirm · busy · error · done
  const [kind, setKind] = useState('body')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState(null) // { text, repick }
  const [result, setResult] = useState(null)
  const fileRef = useRef(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const info = KINDS[kind]
  const back = () => {
    if (step === 'guide') setStep('prepare')
    else if (step === 'confirm') setStep(kind === 'none' ? 'prepare' : 'guide')
    else if (step === 'error') setStep('confirm')
    else navigate('/avatar')
  }
  const openPicker = () => fileRef.current?.click()
  const onFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      setError({ text: 'JPG · PNG 사진을 골라 주세요.', repick: true })
      setStep('error')
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setAgreed(false)
    setStep('confirm')
  }

  const run = async () => {
    setError(null)
    setStep('busy')
    try {
      if (kind !== 'none') {
        // 이 기기에서 사진 상태만 확인한다(서버로 보내지 않음). 확인 도구를 못 받으면 막지 않고 그대로 만든다.
        let issues = []
        try {
          const mod = await import('../analysis/analyzePhotos.js')
          const r = await (kind === 'face' ? mod.analyzeFace(file) : mod.analyzeBody(file))
          issues = r?.issues ?? []
        } catch (e) {
          if (e?.message === 'BODY_NOT_FOUND' || e?.message === 'FACE_NOT_FOUND') issues = [e.message]
        }
        const blocked = issues.find((c) => c === 'BODY_NOT_FOUND' || c === 'FACE_NOT_FOUND' || BLOCKING[kind].includes(c))
        if (blocked) {
          if (!alive.current) return
          setError({ text: BLOCK_TEXT[blocked], repick: true })
          setStep('error')
          return
        }
      }
      const input = kind === 'body' ? { body: file, face: null } : kind === 'face' ? { face: file, body: null } : { face: null, body: null }
      const model = await createMyModel(input, () => alive.current)
      if (!model || !alive.current) return
      queryClient.setQueryData(queryKeys.fitting, (s) => (s ? { ...s, model } : s))
      queryClient.invalidateQueries({ queryKey: queryKeys.fitting })
      logEvent('person_model_created', { photo_case: kind === 'body' ? 'body' : kind === 'face' ? 'face' : 'none' })
      setResult(model)
      setStep('done')
    } catch (e) {
      if (!alive.current) return
      setError({ text: e?.message || '내 모델을 만들지 못했어요. 다시 시도해 주세요.', repick: false })
      setStep('error')
    }
  }

  const stepIndex = { prepare: 0, guide: 1, confirm: 3, error: 3 }[step]
  const input = <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />

  if (!avatar.isPending && !avatar.data) {
    return (
      <Screen gap={14}>
        <TopBar onBack={() => navigate('/avatar')} backLabel="내 아바타로" />
        <div className={styles.center}>
          <b>먼저 아바타를 만들어 주세요</b>
          <span>실사 내 모델은 아바타 값(키 · 체격 등)을 함께 써요.</span>
          <Button onClick={() => navigate('/avatar/new')}>아바타 만들기</Button>
        </div>
      </Screen>
    )
  }

  return (
    <Screen gap={16}>
      <TopBar onBack={step === 'busy' ? undefined : back} backLabel="뒤로" />
      {input}
      <div className={styles.head}>
        <h1 className={styles.title}>{step === 'done' ? '내 모델을 저장했어요' : '실사 내 모델 만들기'}</h1>
        {stepIndex != null && <Steps current={stepIndex} />}
      </div>

      {step === 'prepare' && (
        <>
          <p className={styles.lead}>옷을 입혀 볼 때 쓰는 사람 이미지예요. 어떤 사진으로 만들지 골라 주세요.</p>
          <div role="radiogroup" aria-label="만드는 방법" className={styles.kinds}>
            {Object.entries(KINDS).map(([k, v]) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={styles.kind} onClick={() => setKind(k)}>
                <span className={styles.radio} aria-hidden="true">
                  {kind === k ? '●' : ''}
                </span>
                <span className={styles.kindText}>
                  <b>
                    {v.title}
                    {k === 'body' && <span className={styles.tag}>추천</span>}
                  </b>
                  <span>{v.sub}</span>
                </span>
              </button>
            ))}
          </div>
          <p className={styles.note}>{info.sent}</p>
          <Spacer />
          <Button onClick={() => setStep(kind === 'none' ? 'confirm' : 'guide')}>{kind === 'none' ? '다음' : '사진 준비 보기'}</Button>
        </>
      )}

      {step === 'guide' && (
        <>
          <p className={styles.lead}>{info.title}은 이렇게 골라 주세요.</p>
          <div className={styles.examples}>
            <figure className={styles.example}>
              <Example good />
              <figcaption>
                <span className={styles.good}>✓ 좋은 예</span>
              </figcaption>
            </figure>
            {kind === 'body' && (
              <figure className={styles.example}>
                <Example cut />
                <figcaption>
                  <span className={styles.bad}>✕ 발끝 잘림</span>
                </figcaption>
              </figure>
            )}
            <figure className={styles.example}>
              <Example two />
              <figcaption>
                <span className={styles.bad}>✕ 여러 명</span>
              </figcaption>
            </figure>
          </div>
          <section className={styles.box} aria-label="좋은 예">
            <b className={styles.good}>✓ 좋은 예</b>
            <ul>
              {GUIDE[kind].good.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
          <section className={styles.box} aria-label="피할 예">
            <b className={styles.bad}>✕ 피할 예</b>
            <ul>
              {GUIDE[kind].avoid.map((a) => (
                <li key={a.text}>
                  {a.text}
                  {a.block && <span className={styles.tagBad}>다시 골라야 해요</span>}
                </li>
              ))}
            </ul>
          </section>
          <section className={styles.box} aria-label="알아 두기">
            <b>ⓘ 알아 두기</b>
            <ul>
              {GUIDE[kind].keep.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
          <Spacer />
          <Button onClick={openPicker}>{info.title} 고르기</Button>
        </>
      )}

      {step === 'confirm' && (
        <>
          {kind !== 'none' && preview && (
            <figure className={styles.preview}>
              <img src={preview} alt={`고른 ${info.title}`} />
            </figure>
          )}
          <p className={styles.note}>{info.sent}</p>
          {info.consent && (
            <label className={styles.consent}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                <b>[필수]</b> {info.consent} 보내기 전에 이 기기에서 사진 상태(사람 · 발끝 · 여러 명)를 확인해요.
              </span>
            </label>
          )}
          <Spacer />
          <div className={styles.buttons}>
            {kind !== 'none' && (
              <Button variant="outline" onClick={openPicker}>
                다른 사진 고르기
              </Button>
            )}
            <Button inactive={Boolean(info.consent) && !agreed} onClick={run}>
              {current?.imageUrl ? '이 사진으로 다시 만들기' : '내 모델 만들기'}
            </Button>
          </div>
          {kind !== 'none' && info.consent && !agreed && <p className={styles.hint}>동의해야 만들 수 있어요</p>}
        </>
      )}

      {step === 'busy' && (
        <div className={styles.center} role="status">
          <Spinner size="large" />
          <b>{kind === 'body' ? '사진을 확인하고 내 모델로 저장하고 있어요…' : '내 모델을 만들고 있어요… 30~40초쯤 걸려요'}</b>
          <span>이 화면을 떠나면 기다리기를 멈춰요. 끝날 때까지 이 화면에 있어 주세요.</span>
        </div>
      )}

      {step === 'error' && (
        <>
          <p className={styles.warn} role="alert">
            {error?.text}
          </p>
          <Spacer />
          <div className={styles.buttons}>
            {kind !== 'none' && (
              <Button variant={error?.repick ? 'primary' : 'outline'} onClick={openPicker}>
                다른 사진 고르기
              </Button>
            )}
            {!error?.repick && <Button onClick={run}>다시 시도</Button>}
          </div>
        </>
      )}

      {step === 'done' && (
        <>
          {result?.imageUrl && (
            <figure className={styles.preview}>
              <img src={result.imageUrl} alt="실사 내 모델" />
            </figure>
          )}
          <p className={styles.note}>옷을 입혀 볼 때 이 모습을 써요. 다시 만들면 지금 모델은 새 모델로 바뀌어요.</p>
          <Spacer />
          <div className={styles.buttons}>
            <Button
              variant="outline"
              onClick={() => {
                setFile(null)
                setStep('prepare')
              }}
            >
              다시 만들기
            </Button>
            <Button onClick={() => navigate('/avatar')}>내 아바타로 돌아가기</Button>
          </div>
        </>
      )}
    </Screen>
  )
}
