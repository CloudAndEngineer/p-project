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

// 내 아바타(H2, PRD v5 7-0 · 채택 UI 08): 저장한 아바타와 값마다 출처 · [다듬기](→ 1-4) · [사진으로 다시 만들기](→ 1-1).
// 아래에 사진 분석 동의(철회, N-01. 사진 보내기 동의는 만들 때마다 1-10에서 받고 서버에만 기록) · 로그아웃 · 계정 삭제(F-12). 설정 화면은 따로 두지 않는다(MVP).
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
            <b>사진 분석 동의</b>
            <span className={styles.subLeft}>이 기기에서만 분석해요</span>
          </span>
          <span className={styles.rowEnd}>
            <span className={`${styles.state} ${agreed ? styles.stateOn : ''}`}>{agreed ? '✓ 동의함' : '동의 안 함'}</span>
            {agreed && (
              <button type="button" className={`${styles.state} ${styles.stateButton}`} onClick={() => setAsk('consent')}>
                철회
              </button>
            )}
          </span>
        </div>
        <button type="button" className={styles.accountLink} onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending && ask !== 'delete' ? '로그아웃 중…' : '로그아웃'}
        </button>
        <button type="button" className={`${styles.accountLink} ${styles.danger}`} onClick={() => setAsk('delete')}>
          계정 삭제
        </button>
      </section>

      {ask === 'consent' && (
        <ConfirmDialog
          title="사진 분석 동의를 철회할까요?"
          body="사진으로 아바타를 만들 때 다시 물어봐요. 지금 아바타는 그대로 남아요."
          confirmLabel="철회하기"
          loading={consent.isPending}
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            consent.mutate(false, {
              onSuccess: () => {
                setAsk(null)
                toast('사진 분석 동의를 철회했어요')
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
