import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMe } from '../../../shared/api/useMe.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSavedOutfits } from '../../../shared/api/useSavedOutfits.js'
import { closetNeeds, isRegisteredClosetItem } from '../../../shared/model/closet.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { useDeviceDrafts } from '../../../shared/storage/useDrafts.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TabIcon } from '../../../shared/ui/TabBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useNow } from '../../../shared/ui/useNow.js'
import { homeApi } from '../api/homeApi.js'
import { closedPollsOf, dayText } from '../model/closedPolls.js'
import styles from './HomePage.module.css'

// 최소 조건 자리 수(상의 · 하의 · 신발). 모두 비었으면 옷장이 빈 것으로 보고 설명을 다르게 쓴다.
const NEED_COUNT = closetNeeds([]).length

const BLANK = '\u00a0' // 불러오는 동안 카드 높이가 바뀌지 않게 자리만 둔다
const countText = (n, unit) => (n ? `${n}${unit}` : '아직 없어요')

// 큰 버튼 하나(PRD v5 7-0 H1, 채택 UI 08): 옷과 코디만 맡는다. 순서와 이유의 기준은 PRD 7-0 "홈 큰 버튼" 표.
function bigAction({ garmentDraft, closet }) {
  if (closet.ready) return { key: 'coordi', title: '코디 추천 받기', desc: null }
  if (garmentDraft) return { key: 'garment', title: '넣던 옷 이어서 넣기', desc: '넣던 옷을 멈춘 곳부터 이어서 넣어요', to: '/closet/new?resume=1' }
  // 못 불러온 옷장을 빈 옷장으로 보고 옷을 넣으라고 하지 않는다
  if (!closet.data) return { key: 'retry', title: '다시 시도', desc: '옷장을 불러오지 못했어요' }
  // 원피스는 상의와 하의를 함께 채우므로 하의가 없을 때 같이 알린다
  const needs = closet.missing.map((n) => (n === '하의' ? '하의(또는 원피스)' : n)).join(' · ')
  const desc = closet.missing.length === NEED_COUNT ? `${needs}만 있으면 돼요` : `${needs}만 더 넣으면 돼요`
  return { key: 'closet', title: '내 옷장 채우고 코디 받기', desc, to: '/closet/new' }
}

// 아바타 사진 카드: 늘 같은 자리에 두고 문구와 가는 곳만 바꾼다. 남긴 값은 [저장하고 나가기]를 눌렀을 때만 있다.
function avatarCard({ avatarDraft, avatar }) {
  const hasAvatar = Boolean(avatar.data)
  if (avatarDraft) return { title: '아바타 이어 만들기', desc: '멈춘 곳부터 이어서 만들어요', to: `/avatar/${hasAvatar ? 'edit' : 'new'}?resume=1` }
  // 불러오지 못했을 때도 새로 만들라고 하지 않고 내 아바타 탭(다시 시도가 있음)으로 보낸다
  if (hasAvatar || avatar.isError) return { title: '내 아바타', desc: '이 모습으로 코디를 입혀 봐요', to: '/avatar' }
  return { title: '아바타 만들기', desc: '내 모습에 코디를 입혀 볼 수 있어요', to: '/avatar/new' }
}

// 홈(H1, PRD v5 7-0): 위에서부터 마감된 투표 결과 카드 · 큰 버튼 하나 · 아바타 사진 카드 · 옷장 · 저장한 코디 입구.
// 구매 고민 기능은 없앴고(2026-12-19 제안), 그 자리에 같은 모양의 저장한 코디 입구(옷장의 저장한 코디 탭)를 둔다.
// 저장한 코디 목록(최근 2개)은 이 입구와 겹쳐서 홈에 두지 않는다(2026-12-19 제안).
// 로그인하면 누구나 여기로 온다. 아바타가 없어도 1-1로 보내지 않고 사진 카드에서 만들기를 안내한다.
// "처음 한 바퀴" 카드는 문서 상태가 제안이라 두지 않는다. 세션 기반 "최근 코디" 목록은 Post-MVP(부록 B)라 뺐다.
export default function HomePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const now = useNow(60_000)
  const { data: me } = useMe()
  const avatar = useMyAvatar()
  const drafts = useDeviceDrafts()
  const closet = useOwnedCloset()
  const saved = useSavedOutfits()
  const sessions = useQuery({ queryKey: queryKeys.mySessions, queryFn: homeApi.sessions, refetchOnMount: 'always' })

  const startCoordi = useMutation({
    mutationFn: () => homeApi.createSession('RECOMMEND'),
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/input`, { state: { from: '/home' } }),
    onError: () => toast('코디 추천을 시작하지 못했어요. 다시 눌러 주세요'),
  })

  const nickname = me?.nickname?.trim()
  const look = lookFromAvatar(avatar.data)
  const loading = !drafts.ready || closet.isPending || avatar.isPending
  const action = loading ? null : bigAction({ garmentDraft: drafts.garment, closet })
  const avatarEntry = loading ? null : avatarCard({ avatarDraft: drafts.avatar, avatar })

  const onBig = () => {
    if (!action) return
    if (action.to) navigate(action.to, { state: { from: '/home' } })
    else if (action.key === 'retry') closet.refetch()
    else startCoordi.mutate()
  }

  // 마감된 투표(최근 7일, 최근 것부터). 카드는 가장 최근 것 하나, 나머지는 목록 화면에서 본다
  const closedPolls = closedPollsOf(sessions.data?.items, now)
  const closedPoll = closedPolls[0]

  const busy = startCoordi.isPending || (action?.key === 'retry' && closet.isFetching)

  // 입구 카드 아래 줄: 이름을 풀어 쓴 설명 대신 지금 몇 벌 · 몇 개인지 보인다(하단 탭과 겹치지 않는 정보). 못 불러오면 비워 둔다
  const closetCount = closet.data ? countText(closet.items.filter(isRegisteredClosetItem).length, '벌') : BLANK
  // 옷이 충분해 큰 버튼이 코디 추천이면, 넣던 옷은 여기서 알린다(옷장 [+ 옷 넣기]에서 이어 한다)
  const closetLine = drafts.garment && action?.key === 'coordi' ? '넣던 옷 있어요' : closetCount
  const savedCount = saved.data ? countText(saved.data.items.length, '개') : BLANK

  return (
    <Screen gap={16} tabs tone="neutral">
      <div className={styles.header}>
        <Logo size={24} />
      </div>
      <div className={styles.hello}>
        {nickname && <span className={styles.name}>{nickname}님, 안녕하세요</span>}
        <h1 className={styles.title}>어떤 코디가 좋을까요?</h1>
      </div>

      {closedPoll && (
        <button type="button" className={styles.pollCard} onClick={() => navigate(`/sessions/${closedPoll.sessionId}/poll`, { state: { from: '/home' } })}>
          <span className={styles.pollBadge}>투표 마감</span>
          <span className={styles.rowText}>
            <b className={styles.rowTitle}>친구 투표 결과가 나왔어요</b>
            <span className={styles.rowMeta}>
              {closedPoll.situationCode ? `${situationLabel(closedPoll.situationCode)} 코디 · ` : ''}
              {dayText(closedPoll.closedAt)} 마감
            </span>
          </span>
          <span className={styles.chev} aria-hidden="true">결과 보기 ›</span>
        </button>
      )}
      {closedPolls.length > 1 && (
        <button type="button" className={styles.morePolls} onClick={() => navigate('/polls', { state: { from: '/home' } })}>
          투표 결과 {closedPolls.length - 1}개 더 보기 ›
        </button>
      )}

      <div className={styles.primaryAction}>
        <Button onClick={onBig} loading={busy} disabled={!action} className={styles.recommendButton}>
          {action?.title ?? '옷장 불러오는 중'}
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12h15m-6-6 6 6-6 6" />
          </svg>
        </Button>
        {action?.desc && <p className={styles.actionHint} role={action.key === 'retry' ? 'alert' : undefined}>{action.desc}</p>}
      </div>

      {avatarEntry && (
        <button type="button" className={styles.row} onClick={() => navigate(avatarEntry.to, { state: { from: '/home' } })}>
          <AvatarStage outfit={BASE_OUTFIT} look={look} width={60} height={80} radius={8} frame controls={false} className={styles.photoTile} alt="" />
          <span className={styles.rowText}>
            <b className={styles.rowTitle}>{avatarEntry.title}</b>
            <span className={styles.rowMeta}>{avatarEntry.desc}</span>
          </span>
          <span className={styles.chev} aria-hidden="true">›</span>
        </button>
      )}

      {/* 옷장 · 저장한 코디 입구 */}
      <div className={styles.entries}>
        <button type="button" className={styles.entry} onClick={() => navigate('/closet')}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="closet" size={22} /></span>
          <span className={styles.entryText}><b className={styles.entryLabel}>옷장</b><span className={styles.entryDesc}>{closetLine}</span></span>
        </button>
        <button type="button" className={styles.entry} onClick={() => navigate('/closet?tab=saved')}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="coordi" size={22} /></span>
          <span className={styles.entryText}><b className={styles.entryLabel}>저장한 코디</b><span className={styles.entryDesc}>{savedCount}</span></span>
        </button>
      </div>
    </Screen>
  )
}
