import { Navigate, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMe } from '../../../shared/api/useMe.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSavedOutfits } from '../../../shared/api/useSavedOutfits.js'
import { outfitOf } from '../../../shared/model/garments.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { useDeviceDrafts } from '../../../shared/storage/useDrafts.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TabIcon } from '../../../shared/ui/TabBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useNow } from '../../../shared/ui/useNow.js'
import { homeApi } from '../api/homeApi.js'
import { closedPollsOf, dayText } from '../model/closedPolls.js'
import styles from './HomePage.module.css'

const SAVED_MAX = 2

// 큰 버튼 하나(PRD v5 7-0 H1, 채택 UI 08). 이어 하기 값이 있으면 이어 하기가 먼저(아바타 → 옷),
// 다음은 옷장 최소 조건 미달이면 [옷 넣기], 채웠으면 [코디 추천 받기].
function bigAction({ drafts, closet, hasAvatar }) {
  if (drafts.avatar) return { key: 'avatar', title: '아바타 이어 만들기', desc: '만들던 아바타를 멈춘 곳부터 이어서 만들어요', to: `/avatar/${hasAvatar ? 'edit' : 'new'}?resume=1` }
  if (drafts.garment) return { key: 'garment', title: '넣던 옷 이어서 넣기', desc: '넣던 옷을 멈춘 곳부터 이어서 넣어요', to: '/closet/new?resume=1' }
  if (!closet.ready) {
    return { key: 'closet', title: '옷 넣기', desc: `코디 추천에 필요한 옷: 상의 · 하의(또는 원피스) · 신발${closet.missing.length ? ` · 남은 것 ${closet.missing.join(' · ')}` : ''}`, to: '/closet/new' }
  }
  return { key: 'coordi', title: '코디 추천 받기', desc: null }
}

// 저장한 코디 한 줄: 작은 아바타 + 상황 · 날짜(PRD v5 F-15). 누르면 옷장 › 저장한 코디 탭
function SavedRow({ item, look, onOpen }) {
  const title = item.situationCode ? situationLabel(item.situationCode) : '저장한 코디'
  const day = dayText(item.targetDate ?? item.savedAt)
  const names = (item.garments ?? []).map((g) => g.name).filter(Boolean).join(' · ')
  return (
    <li>
      <button type="button" className={styles.row} onClick={onOpen} aria-label={`${title}, ${day} 저장한 코디 보기`}>
        <AvatarStage outfit={outfitOf(item.garments ?? [], BASE_OUTFIT)} garments={item.garments} look={look} width={60} height={80} radius={8} frame controls={false} className={styles.photoTile} alt="" />
        <span className={styles.rowText}>
          <b className={styles.rowTitle}>{title}</b>
          <span className={styles.rowMeta}>{day}</span>
          {names && <span className={styles.rowMeta}>{names}</span>}
        </span>
        <span className={styles.chev} aria-hidden="true">›</span>
      </button>
    </li>
  )
}

// 홈(H1, PRD v5 7-0): 위에서부터 마감된 투표 결과 카드 · 큰 버튼 하나 · 저장한 코디 최근 2개 · 옷장과 구매 고민 입구.
// 아바타가 없으면(만들던 값도 없으면) 1-1로 보낸다. 만들던 값이 있으면 [저장하고 나가기]로 나온 것이라 홈에 두고 큰 버튼이 이어 하기가 된다.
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
  const startPurchase = useMutation({
    mutationFn: () => homeApi.createSession('PURCHASE'),
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/purchase`, { state: { from: '/home' } }),
    onError: () => toast('구매 고민을 시작하지 못했어요. 다시 눌러 주세요'),
  })

  if (avatar.isSuccess && !avatar.data && drafts.ready && !drafts.avatar) return <Navigate to="/avatar/new" replace />

  const nickname = me?.nickname?.trim()
  const look = lookFromAvatar(avatar.data)
  const loading = !drafts.ready || closet.isPending || avatar.isPending
  const action = loading ? null : bigAction({ drafts, closet, hasAvatar: Boolean(avatar.data) })

  const onBig = () => {
    if (!action) return
    if (action.to) navigate(action.to, { state: { from: '/home' } })
    else startCoordi.mutate()
  }

  // 마감된 투표(최근 7일, 최근 것부터). 카드는 가장 최근 것 하나, 나머지는 목록 화면에서 본다
  const closedPolls = closedPollsOf(sessions.data?.items, now)
  const closedPoll = closedPolls[0]

  // 저장한 코디: 최근 2개 + 전체 보기. 한 개도 없으면 섹션을 두지 않는다(빈 안내 문구 없음)
  const savedAll = saved.data?.items ?? []
  const savedItems = savedAll.slice(0, SAVED_MAX)
  let savedList
  if (saved.isPending) savedList = <div className={styles.state} role="status"><Spinner /></div>
  else if (saved.isError) savedList = <p className={styles.state} role="alert">저장한 코디를 불러오지 못했어요.</p>
  else if (!savedItems.length) savedList = null
  else {
    savedList = (
      <ul className={styles.list}>
        {savedItems.map((item) => (
          <SavedRow
            key={item.savedOutfitId}
            item={item}
            look={look}
            onOpen={() => {
              logEvent('saved_outfit_opened', { outfit_id: item.savedOutfitId, from: 'home' })
              navigate('/closet?tab=saved')
            }}
          />
        ))}
      </ul>
    )
  }

  const busy = startCoordi.isPending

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
        {action?.desc && <p className={styles.actionHint}>{action.desc}</p>}
      </div>

      {avatar.data && (
        <button type="button" className={styles.row} onClick={() => navigate('/avatar')} aria-label="내 아바타 보기">
          <AvatarStage outfit={BASE_OUTFIT} look={look} width={60} height={80} radius={8} frame controls={false} className={styles.photoTile} alt="" />
          <span className={styles.rowText}>
            <b className={styles.rowTitle}>내 아바타</b>
            <span className={styles.rowMeta}>이 모습으로 코디를 입혀 봐요</span>
          </span>
          <span className={styles.chev} aria-hidden="true">›</span>
        </button>
      )}

      {savedList !== null && (
      <section className={styles.section} aria-labelledby="home-saved">
        <h2 id="home-saved" className={styles.sectionH}>저장한 코디</h2>
        {savedList}
        {savedAll.length > 0 && (
          <button type="button" className={styles.morePolls} onClick={() => navigate('/closet?tab=saved')}>
            저장한 코디 {savedAll.length}개 전체 보기 ›
          </button>
        )}
      </section>
      )}

      {/* 옷장과 구매 고민 입구 */}
      <div className={styles.entries}>
        <button type="button" className={styles.entry} onClick={() => navigate('/closet')}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="closet" size={22} /></span>
          <span className={styles.entryText}><b className={styles.entryLabel}>옷장</b><span className={styles.entryDesc}>가진 옷 보기 · 넣기</span></span>
        </button>
        <button type="button" className={styles.entry} onClick={() => startPurchase.mutate()} disabled={startPurchase.isPending} aria-busy={startPurchase.isPending}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="coordi" size={22} /></span>
          <span className={styles.entryText}><b className={styles.entryLabel}>구매 고민</b><span className={styles.entryDesc}>살지 고민되는 옷 봐 주기</span></span>
        </button>
      </div>
    </Screen>
  )
}
