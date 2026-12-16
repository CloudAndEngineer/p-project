import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../shared/api/client.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useLogout, useMe } from '../../../shared/api/useMe.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSetPhotoConsent } from '../../../shared/api/usePhotoConsent.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { clearDeviceDrafts } from '../../../shared/storage/drafts.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { draftFromAvatar, effectiveHeight } from '../model/draft.js'
import { BONE_TYPES, BUILD_LEVELS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, labelOf, MORE_HAIR_COLORS, PERSONAL_COLORS, SKIN_TONES } from '../model/options.js'
import { usePersonModel } from '../model/usePersonModel.js'
import styles from './MyAvatarPage.module.css'

const updatedText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일에 저장`
}

// 값 출처(PRD v5 7-0 H2: 사진 · 직접 · 기본값). 저장 코드(avatar.md 1-3 valueSources): AI · CHECK → 사진, EDITED → 직접, DEFAULT → 기본값
const SOURCE_TEXT = { AI: '사진', CHECK: '사진', EDITED: '직접', USER: '직접', DEFAULT: '기본값' }

// H2에 보여 줄 값(1-4 · 1-8에서 고른 것)
const ROWS = [
  { key: 'skinTone', label: '피부톤', text: (v) => labelOf(SKIN_TONES, v.skinTone) },
  { key: 'personalColor', label: '퍼스널컬러', text: (v) => labelOf(PERSONAL_COLORS, v.personalColor) },
  { key: 'hairLength', label: '머리 길이', text: (v) => labelOf(HAIR_LENGTHS, v.hairLength) || '기본 길이' },
  { key: 'hairColor', label: '머리색', text: (v) => labelOf([...HAIR_COLORS, ...MORE_HAIR_COLORS], v.hairColor) },
  { key: 'glasses', label: '안경', text: (v) => labelOf(GLASSES, v.glasses) },
  { key: 'heightCm', label: '키', text: (v) => `${effectiveHeight(v)}cm` },
  { key: 'buildLevel', label: '체격', text: (v) => labelOf(BUILD_LEVELS, v.buildLevel) },
  { key: 'boneType', label: '체형', text: (v) => labelOf(BONE_TYPES, v.boneType) },
]

function ValueList({ avatar }) {
  const { values } = draftFromAvatar(avatar)
  const sources = avatar.valueSources ?? {}
  return (
    <dl className={styles.values}>
      {ROWS.map((r) => {
        const src = SOURCE_TEXT[sources[r.key]] ?? '기본값'
        return (
          <div key={r.key} className={styles.valueRow}>
            <dt>{r.label}</dt>
            <dd>
              {r.text(values) || '—'}
              <span className={`${styles.badge} ${src === '사진' ? styles.badgePhoto : src === '직접' ? styles.badgeUser : ''}`}>{src}</span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

// 사진 이용 동의 설명(N-01). 상태와 설명을 나눠 보여 준다. 처리 경로는 코드에서 확인한 것만 쓴다:
// 아바타 분석 = analyzePhotos.js(이 기기 MediaPipe, 업로드 없음) · 실사 내 모델 = personModel.js(1-10 [아바타 만들기]) → /fitting(FitMe 서버 → FASHN)
// 착장 미리보기 = TryOnPreview.jsx(개발 서버 /__fitme/try-on → FASHN). 외부 서비스의 보관 기간은 확인 전이라 쓰지 않는다.
const STATES = [
  { key: 'before', label: '동의 전', text: '사진 없이 골라서 아바타 만들기 · 다듬기, 실사 내 모델(사진 없이)' },
  { key: 'agreed', label: '동의 후', text: '위 기능에 더해 얼굴 · 전신 사진으로 아바타 만들기' },
  { key: 'withdrawn', label: '철회 후', text: '동의 전과 같아요. 지금 아바타와 실사 내 모델은 그대로 남아요' },
]

function PhotoUse({ agreed, hasAvatar }) {
  const now = agreed ? ['agreed'] : ['before', 'withdrawn']
  return (
    <div className={styles.use}>
      <b className={styles.useTitle}>쓸 수 있는 기능</b>
      <ul className={styles.stateList}>
        {STATES.map((s) => (
          <li key={s.key} className={now.includes(s.key) ? styles.stateNow : ''}>
            <span className={styles.stateLabel}>
              {s.label}
              {now.includes(s.key) && <span className={styles.nowTag}>지금</span>}
            </span>
            <span>{s.text}</span>
          </li>
        ))}
      </ul>
      <p className={styles.useNote}>
        {agreed ? '철회하면 사진으로 만들 때 다시 물어봐요.' : `다음에 ${hasAvatar ? '[사진으로 다시 만들기]' : '아바타 만들기'}에서 사진 칸을 누를 때 다시 물어봐요.`}
      </p>

      <b className={styles.useTitle}>기능마다 사진을 이렇게 처리해요</b>
      <dl className={styles.paths}>
        <div>
          <dt>
            아바타 사진 분석 <span className={styles.localTag}>이 기기에서만 분석해요</span>
          </dt>
          <dd>얼굴 · 전신 사진을 이 기기의 브라우저에서 분석하고 서버로 보내지 않아요. 저장하는 것은 확인한 값(피부톤 · 체형 등)뿐이에요.</dd>
        </div>
        <div>
          <dt>실사 내 모델</dt>
          <dd>
            사진 없이 만들면 고른 값으로 만든 설명만, 얼굴 · 전신 사진으로 만들면 동의한 사진도 함께 가상 피팅 서비스(FASHN, 해외)로 보내 새로 만들어요. 사진 원본은 FitMe 서버에 저장하지 않아요.
            만든 모델은 FitMe 서버에 저장되고 계정을 삭제하면 지워져요. 사진을 보낼 때마다 따로 동의를 받아요.
          </dd>
        </div>
        <div>
          <dt>실사 착장 미리보기</dt>
          <dd>고른 내 사진과 옷 사진을 가상 피팅 서비스(FASHN, 해외)로 보내 결과를 만들어요. 할 때마다 따로 동의를 받아요.</dd>
        </div>
      </dl>
    </div>
  )
}

// 내 아바타(H2, PRD v5 7-0 · 채택 UI 08): 저장한 아바타와 값마다 출처 · [다듬기](→ 1-4) · [사진으로 다시 만들기](→ 1-1).
// 아래에 사진 이용 동의(철회, N-01) · 로그아웃 · 계정 삭제(F-12). 설정 화면은 따로 두지 않는다(MVP).
export default function MyAvatarPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const avatar = useMyAvatar()
  const consent = useSetPhotoConsent()
  // 실사 내 모델(PRD v5 5-1). 불러오지 못해도 아바타 화면은 그대로 보인다.
  const making = usePersonModel({ enabled: Boolean(avatar.data) })
  const [ask, setAsk] = useState(null) // 'consent' | 'delete'
  const leaveTo = (message) => {
    toast(message)
    navigate('/', { replace: true })
  }
  const logout = useLogout({ onSuccess: () => leaveTo(ask === 'delete' ? '계정을 삭제했어요' : '로그아웃했어요') })

  // 계정 삭제: DELETE /me → 로그아웃과 같은 정리(캐시 · 이 기기 값 삭제) → 첫 화면
  const remove = useMutation({
    mutationFn: () => api.delete('/me'),
    onSuccess: () =>
      logout.mutate(undefined, {
        onError: () => {
          // 세션이 이미 끝났으면 로그아웃 요청이 실패할 수 있다. 그래도 화면은 로그아웃 상태로 만든다.
          clearDeviceDrafts()
          leaveTo('계정을 삭제했어요')
          queryClient.setQueryData(queryKeys.me, null)
        },
      }),
    onError: () => toast('계정을 삭제하지 못했어요. 다시 시도해 주세요'),
  })

  let body
  if (avatar.isPending) {
    body = (
      <div className={styles.center} role="status">
        <Spinner size="large" />
        내 아바타를 불러오고 있어요…
      </div>
    )
  } else if (avatar.isError) {
    body = (
      <div className={styles.center}>
        <p role="alert">아바타를 불러오지 못했어요.</p>
        <Button variant="outline" size="medium" onClick={() => avatar.refetch()}>
          다시 시도
        </Button>
      </div>
    )
  } else if (!avatar.data) {
    body = (
      <div className={styles.preview}>
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(null)} avatarWidth={90} width="100%" height={320} dim={0.35} alt="아직 만들지 않은 아바타" />
        <div className={styles.empty}>
          <b>아직 내 아바타가 없어요</b>
          <span className={styles.sub}>머리 · 피부톤 · 체형을 골라 나를 닮은 아바타를 만들어요</span>
        </div>
        <Button onClick={() => navigate('/avatar/new')}>아바타 만들기</Button>
      </div>
    )
  } else {
    body = (
      <div className={styles.preview}>
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(avatar.data)} width="100%" radius={0} frame className={styles.stage} alt="저장된 내 전신 아바타" />
        <div className={styles.actions}>
          <Button onClick={() => navigate('/avatar/edit')}>아바타 다듬기</Button>
          <Button variant="outline" onClick={() => navigate('/avatar/new')}>
            사진으로 다시 만들기
          </Button>
        </div>
        {making.ready && (
          <section className={styles.model} aria-label="실사 내 모델">
            <span className={styles.modelText}>
              <b>실사 내 모델</b>
              <span className={styles.subLeft} role={making.running ? 'status' : undefined}>
                {making.running
                  ? '새로 만들고 있어요. 다른 화면에 있어도 끝나면 알려 드려요'
                  : making.failed
                    ? `지난번에 만들지 못했어요.${making.model ? ' 지금 모습은 그대로예요' : ''}`
                    : making.model
                      ? '위 사진이 내 모델이에요 · 옷을 입혀 볼 때 써요'
                      : '아직 없어서 위에 예시 모델을 보여 드려요'}
              </span>
              {!making.running && (making.failed || !making.model) && (
                <Button variant="outline" size="small" onClick={() => navigate('/avatar/edit')}>
                  {making.failed ? '다시 만들기' : '만들기'}
                </Button>
              )}
            </span>
          </section>
        )}
        <details className={styles.details}>
          <summary>아바타 설정</summary>
          {avatar.data.updatedAt && <p className={styles.updated}>{updatedText(avatar.data.updatedAt)}</p>}
          <ValueList avatar={avatar.data} />
        </details>
      </div>
    )
  }

  const agreed = me?.photoConsent === true

  return (
    <Screen gap={14} tabs tone="neutral">
      <div className={styles.head}>
        <h1 className={styles.title}>내 아바타</h1>
        {me?.nickname?.trim() && <span className={styles.sub}>{me.nickname.trim()}님</span>}
      </div>
      {body}

      <section className={styles.account} aria-label="계정">
        <div className={styles.accountRow}>
          <span className={styles.accountText}>
            <b>사진 이용 동의</b>
            <span className={`${styles.state} ${agreed ? styles.stateOn : ''}`}>{agreed ? '✓ 동의함' : '동의하지 않음'}</span>
          </span>
          {agreed && (
            <Button variant="outline" size="small" className={styles.rowButton} onClick={() => setAsk('consent')}>
              동의 철회
            </Button>
          )}
        </div>
        <details className={styles.howto}>
          <summary>사진을 어떻게 쓰나요?</summary>
          <PhotoUse agreed={agreed} hasAvatar={Boolean(avatar.data)} />
        </details>
        <button type="button" className={styles.accountLink} onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending && ask !== 'delete' ? '로그아웃 중…' : '로그아웃'}
        </button>
        <button type="button" className={`${styles.accountLink} ${styles.danger}`} onClick={() => setAsk('delete')}>
          계정 삭제
        </button>
      </section>

      {ask === 'consent' && (
        <ConfirmDialog
          title="사진 이용 동의를 철회할까요?"
          body="철회하면 사진으로 아바타를 만들 수 없고, 다음에 사진 칸을 누를 때 다시 물어봐요. 지금 아바타와 실사 내 모델은 그대로 남아요."
          confirmLabel="철회하기"
          loading={consent.isPending}
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            consent.mutate(false, {
              onSuccess: () => {
                setAsk(null)
                toast('사진 이용 동의를 철회했어요')
              },
              onError: () => toast('철회하지 못했어요. 다시 시도해 주세요'),
            })
          }
        />
      )}
      {ask === 'delete' && (
        <ConfirmDialog
          title="계정을 삭제할까요?"
          body="아바타 · 옷장(잘라 낸 옷 사진 포함) · 코디 · 친구 투표 · 저장한 코디가 모두 지워지고 되돌릴 수 없어요."
          confirmLabel="삭제하기"
          loading={remove.isPending || logout.isPending}
          onCancel={() => setAsk(null)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </Screen>
  )
}
