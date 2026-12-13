import { useLayoutEffect, useRef, useState } from 'react'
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
import { AVATAR_VIEWBOX, avatarHeight } from '../../../shared/renderer/buildAvatarSvg.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { useDeviceDrafts } from '../../../shared/storage/useDrafts.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TabIcon } from '../../../shared/ui/TabBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useNow } from '../../../shared/ui/useNow.js'
import { homeApi } from '../api/homeApi.js'
import styles from './HomePage.module.css'

const SAVED_MAX = 2
const CLOSED_POLL_DAYS = 7 // 마감 뒤 이 기간만 홈에 결과 카드를 둔다
const dayText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`
}

// 큰 버튼 안 아바타: 칸 높이에 맞춰 폭을 정한다(머리부터 신발까지, 비율 그대로)
function FitInBox({ look }) {
  const box = useRef(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return undefined
    const measure = () => setW(Math.max(0, Math.floor((el.clientHeight * AVATAR_VIEWBOX.width) / avatarHeight(look))))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [look])
  return (
    <span ref={box} className={styles.bigArt} aria-hidden="true">
      {w > 0 && <FitAvatar outfit={BASE_OUTFIT} look={look} width={w} alt="" />}
    </span>
  )
}

// 큰 버튼 하나(PRD v5 7-0 H1, 채택 UI 08). 이어 하기 값이 있으면 이어 하기가 먼저(아바타 → 옷),
// 다음은 옷장 최소 조건 미달이면 [옷 넣기], 채웠으면 [오늘 코디 추천 받기].
function bigAction({ drafts, closet }) {
  if (drafts.avatar) return { key: 'avatar', title: '아바타 이어 만들기', desc: '만들던 아바타를 멈춘 곳부터 이어서 만들어요', to: '/avatar/new?resume=1' }
  if (drafts.garment) return { key: 'garment', title: '넣던 옷 이어서 넣기', desc: '넣던 옷을 멈춘 곳부터 이어서 넣어요', to: '/closet/new?resume=1' }
  if (!closet.ready) {
    return { key: 'closet', title: '옷 넣기', desc: `코디 추천에 필요한 옷: 상의 · 하의(또는 원피스) · 신발${closet.missing.length ? ` · 남은 것 ${closet.missing.join(' · ')}` : ''}`, to: '/closet/new' }
  }
  return { key: 'coordi', title: '오늘 코디 추천 받기', desc: '내 옷장에서 상황 · 날씨에 맞는 코디 3개를 골라 드려요' }
}

// 저장한 코디 한 줄: 작은 아바타 + 상황 · 날짜(PRD v5 F-15). 누르면 옷장 › 저장한 코디 탭
function SavedRow({ item, look, onOpen }) {
  const title = item.situationCode ? situationLabel(item.situationCode) : '저장한 코디'
  const day = dayText(item.targetDate ?? item.savedAt)
  const names = (item.garments ?? []).map((g) => g.name).filter(Boolean).join(' · ')
  return (
    <li>
      <button type="button" className={styles.row} onClick={onOpen} aria-label={`${title}, ${day} 저장한 코디 보기`}>
        <AvatarStage outfit={outfitOf(item.garments ?? [], BASE_OUTFIT)} look={look} avatarWidth={30} width={56} height={76} radius={10} fit alt="" />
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
// 아바타가 없으면(만들던 값도 없으면) 1-1로 보낸다. 만들던 값이 있으면 [나중에 하기]로 나온 것이라 홈에 두고 큰 버튼이 이어 하기가 된다.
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
  const loading = !drafts.ready || closet.isPending
  const action = loading ? null : bigAction({ drafts, closet })

  const onBig = () => {
    if (!action) return
    if (action.to) navigate(action.to, { state: { from: '/home' } })
    else startCoordi.mutate()
  }

  // 마감된 투표 중 가장 최근 것(최근 CLOSED_POLL_DAYS일)
  const closedPoll = (sessions.data?.items ?? [])
    .filter((s) => s.poll?.status === 'CLOSED')
    .map((s) => ({ ...s, closedAt: s.poll.closedAt ?? s.poll.closesAt }))
    .filter((s) => now - Date.parse(s.closedAt) <= CLOSED_POLL_DAYS * 86400000)
    .sort((a, b) => Date.parse(b.closedAt) - Date.parse(a.closedAt))[0]

  const savedItems = (saved.data?.items ?? []).slice(0, SAVED_MAX)
  let savedList
  if (saved.isPending) savedList = <div className={styles.state} role="status"><Spinner /></div>
  else if (saved.isError) savedList = <p className={styles.state} role="alert">저장한 코디를 불러오지 못했어요.</p>
  else if (!savedItems.length) savedList = <p className={styles.state}>코디 결과에서 [이 코디 저장]을 누르면 여기에 보여요</p>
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
    <Screen gap={16} tabs>
      <div className={styles.header}>
        <Logo size={24} />
      </div>
      <div className={styles.hello}>
        {nickname && <span className={styles.name}>{nickname}님, 안녕하세요</span>}
        <h1 className={styles.title}>오늘 뭐 입을까?</h1>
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

      <button type="button" className={styles.big} onClick={onBig} disabled={!action || busy} aria-busy={!action || busy}>
        {action ? (
          <span className={styles.bigText}>
            <b className={styles.bigTitle}>{action.title}</b>
            <span className={styles.bigDesc}>{action.desc}</span>
          </span>
        ) : (
          <span className={styles.bigText}>
            <Spinner />
          </span>
        )}
        {avatar.data && <FitInBox look={look} />}
      </button>

      <section className={styles.section} aria-labelledby="home-saved">
        <h2 id="home-saved" className={styles.sectionH}>저장한 코디</h2>
        {savedList}
      </section>

      {/* 옷장과 구매 고민 입구 */}
      <div className={styles.entries}>
        <button type="button" className={styles.entry} onClick={() => navigate('/closet')}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="closet" size={22} /></span>
          <b className={styles.entryLabel}>옷장</b>
        </button>
        <button type="button" className={styles.entry} onClick={() => startPurchase.mutate()} disabled={startPurchase.isPending} aria-busy={startPurchase.isPending}>
          <span className={styles.entryIcon} aria-hidden="true"><TabIcon name="coordi" size={22} /></span>
          <b className={styles.entryLabel}>구매 고민</b>
        </button>
      </div>
    </Screen>
  )
}
