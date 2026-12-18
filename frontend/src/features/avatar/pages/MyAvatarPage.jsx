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
import { LegalSheet } from '../../auth/components/LegalSheet.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { draftFromAvatar } from '../model/draft.js'
import { BANGS, BONE_TYPES, BUILD_LEVELS, GLASSES, HAIR_COLORS, HAIR_LENGTHS, labelOf, MORE_HAIR_COLORS, SKIN_TONES } from '../model/options.js'
import { usePersonModel } from '../model/usePersonModel.js'
import styles from './MyAvatarPage.module.css'

const updatedText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일에 저장`
}

// 값 출처(PRD v5 7-0 H2). AI · CHECK는 예전 버전이 사진에서 읽어 저장한 값이다.
// 직접 고른 값(EDITED · USER)과 고르지 않은 값(NONE)은 배지를 달지 않는다(avatar.md 1-3).
const SOURCE = {
  PHOTO: ['사진 참고', styles.badgePhoto],
  AI: ['사진 참고', styles.badgePhoto],
  CHECK: ['사진 참고', styles.badgePhoto],
  DEFAULT: ['기본', styles.badgeDefault],
}

// H2에 보여 줄 값(1-4 · 1-8에서 고른 것)
const FACE_ROWS = [
  { key: 'skinTone', label: '피부톤', text: (v) => labelOf(SKIN_TONES, v.skinTone) },
  { key: 'hairLength', label: '머리 길이', text: (v) => labelOf(HAIR_LENGTHS, v.hairLength) || '기본 길이' },
  { key: 'hairColor', label: '머리색', text: (v) => labelOf([...HAIR_COLORS, ...MORE_HAIR_COLORS], v.hairColor) },
  { key: 'bangs', label: '앞머리', text: (v) => labelOf(BANGS, v.bangs) },
  { key: 'glasses', label: '안경', text: (v) => labelOf(GLASSES, v.glasses) },
]
const BODY_ROWS = [
  { key: 'buildLevel', label: '체격', text: (v) => labelOf(BUILD_LEVELS, v.buildLevel) },
  { key: 'boneType', label: '체형', text: (v) => labelOf(BONE_TYPES, v.boneType) },
]

function ValueList({ avatar }) {
  const { values } = draftFromAvatar(avatar)
  const sources = avatar.valueSources ?? {}
  const row = (r) => ({ label: r.label, text: r.text(values), source: SOURCE[sources[r.key] ?? 'DEFAULT'] })
  const rows = [
    // 얼굴 사진으로 만든 부분은 한 줄로 묶는다
    ...(sources.skinTone === 'PHOTO' ? [{ label: '얼굴', text: '얼굴 사진', source: SOURCE.PHOTO }] : []),
    ...FACE_ROWS.filter((r) => sources[r.key] !== 'PHOTO').map(row),
    ...(sources.bodyPhoto ? [{ label: '몸 비율', text: '전신 사진', source: SOURCE.PHOTO }] : []),
    ...BODY_ROWS.map((r) => (values[r.key] ? row(r) : { label: r.label, text: '고르지 않음' })),
  ]
  return (
    <dl className={styles.values}>
      {rows.map(({ label, text, source }) => (
        <div key={label} className={styles.valueRow}>
          <dt>{label}</dt>
          <dd>
            {text || '—'}
            {source && <span className={`${styles.badge} ${source[1]}`}>{source[0]}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// 내 아바타(H2, PRD v5 7-0 · 채택 UI 08): 저장한 아바타와 값마다 출처 · [아바타 다시 만들기](→ 1-1, 저장된 값에서 시작 · 사진도 다시 넣을 수 있음).
// 아래에 사진 동의(철회 · 다시 동의, N-01. 첫 사진을 올릴 때 받고 서버에 기록) · 로그아웃 · 계정 삭제(F-12). 설정 화면은 따로 두지 않는다(MVP).
// 맨 아래에 작은 [개인정보 처리방침] 링크. 가입한 뒤에도 언제든 다시 볼 수 있게 한다.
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
  const [privacyOpen, setPrivacyOpen] = useState(false)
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
        {/* 아바타를 안 만들었을 때는 예시 모델 사진을 저장된 아바타와 같은 크기로 원본 그대로 보인다. 안내 줄의 [여성 · 남성]으로 바꾼다 */}
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(null)} width="100%" radius={0} frame className={styles.stage} alt="아직 만들지 않은 아바타" />
        <div className={styles.empty}>
          <b>아직 내 아바타가 없어요</b>
        </div>
        <Button onClick={() => navigate('/avatar/new')}>아바타 만들기</Button>
      </div>
    )
  } else {
    body = (
      <div className={styles.preview}>
        <AvatarStage outfit={BASE_OUTFIT} look={lookFromAvatar(avatar.data)} width="100%" radius={0} frame className={styles.stage} alt="저장된 내 전신 아바타" />
        <Button inactive={making.running} onClick={() => navigate('/avatar/edit')}>
          {making.model ? '아바타 다시 만들기' : '내 아바타 만들기'}
        </Button>
        {making.ready && (making.running || making.failed) && (
          <p className={`${styles.makeState} ${making.failed && !making.running ? styles.makeFailed : ''}`} role={making.running ? 'status' : 'alert'}>
            {making.running
              ? '새로 만들고 있어요. 다른 화면에 있어도 끝나면 알려 드려요'
              : `지난번에 만들지 못했어요.${making.model ? ' 지금 모습은 그대로예요' : ' 위 버튼으로 다시 만들어 주세요'}`}
          </p>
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
            <b>사진 동의</b>
            <span className={styles.subLeft}>사진 확인 · 아바타 만들기(해외 전송). 둘 다 필수</span>
          </span>
          <span className={styles.rowEnd}>
            <span className={`${styles.state} ${agreed ? styles.stateOn : ''}`}>{agreed ? '✓ 동의함' : '동의 안 함'}</span>
            {agreed ? (
              <button type="button" className={`${styles.state} ${styles.stateButton}`} onClick={() => setAsk('consent')}>
                철회
              </button>
            ) : (
              <button
                type="button"
                className={`${styles.state} ${styles.stateButton}`}
                disabled={consent.isPending}
                onClick={() => consent.mutate(true, { onSuccess: () => toast('사진 사용에 동의했어요'), onError: () => toast('동의하지 못했어요. 다시 시도해 주세요') })}
              >
                동의하기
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

      <button type="button" className={styles.legalLink} onClick={() => setPrivacyOpen(true)}>
        개인정보 처리방침
      </button>
      {privacyOpen && <LegalSheet doc="privacy" onClose={() => setPrivacyOpen(false)} />}

      {ask === 'consent' && (
        <ConfirmDialog
          title="사진 동의를 철회할까요?"
          body="사진 확인과 해외 전송 동의를 함께 철회해요. 다음에 사진을 올릴 때 다시 물어봐요. 지금 아바타는 그대로 남아요."
          confirmLabel="철회하기"
          loading={consent.isPending}
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            consent.mutate(false, {
              onSuccess: () => {
                setAsk(null)
                toast('사진 동의를 철회했어요')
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
