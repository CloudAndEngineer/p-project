import { useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMe } from '../../../shared/api/useMe.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { AVATAR_VIEWBOX, avatarHeight } from '../../../shared/renderer/buildAvatarSvg.js'
import { FitAvatar } from '../../../shared/renderer/FitAvatar.jsx'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TabIcon } from '../../../shared/ui/TabBar.jsx'
import { useNow } from '../../../shared/ui/useNow.js'
import { coordiApi, pollStateOf } from '../../coordi/api/coordiApi.js'
import { outfitOfFit } from '../../result/model/poll.js'
import { useStartCoordi } from '../../session/hooks/useStartCoordi.js'
import styles from './HomePage.module.css'

const RECENT_MAX = 2
const dayText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`
}

// 카드 안 아바타: 칸 높이에 맞춰 폭을 정한다(머리부터 신발까지, 비율 그대로)
function FitInBox({ look, dim }) {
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
    <span ref={box} className={styles.tileArt} style={{ opacity: dim ? 0.35 : 1 }} aria-hidden="true">
      {w > 0 && <FitAvatar outfit={BASE_OUTFIT} look={look} width={w} alt="" />}
    </span>
  )
}

// 최근 코디 한 줄: 착장 썸네일 · 상황 · 추천 날짜 · (투표를 연 코디만) 투표 상태
function RecentRow({ item, look, now, onOpen }) {
  const state = pollStateOf(item.poll, now)
  const title = item.situationCode ? situationLabel(item.situationCode) : '코디 추천'
  const day = dayText(item.recommendedAt)
  const label = state === 'OPEN' ? '투표 중' : state === 'CLOSED' ? '투표 마감' : null
  return (
    <li>
      <button type="button" className={styles.recent} onClick={onOpen} aria-label={`${title}, ${day} 추천받은 코디${label ? `, ${label}` : ''}`}>
        <AvatarStage outfit={outfitOfFit(item.bestFit)} look={look} avatarWidth={30} width={56} height={76} radius={10} fit alt="" />
        <span className={styles.recentText}>
          <b className={styles.recentTitle}>{title}</b>
          <span className={styles.recentMeta}>{day} 추천</span>
        </span>
        {label && <span className={`${styles.badge} ${state === 'OPEN' ? styles.badgeOpen : styles.badgeClosed}`}>{label}</span>}
        <span className={styles.chev} aria-hidden="true">›</span>
      </button>
    </li>
  )
}

// 로그인 뒤 홈: 바로가기 카드 4개 — 코디 추천받기(가로, 가장 큼) · 옷 등록하기(가로, 더 낮게) · 옷장 바로가기 | 내 아바타 보기(작은 카드 나란히) + 최근 코디(최신 2개).
// 아바타 확인 · 수정은 하단 [내 아바타] 탭. 아바타가 없으면 왼쪽 카드가 [아바타 만들기]가 된다.
// 홈에서는 날씨 · 위치를 조회하지 않는다. 구매 후보 등록은 옷장의 [+ 구매 후보 추가]에서 한다.
// 최근 코디는 코디 탭과 같은 목록(GET /sessions, 추천받은 최신순)과 같은 투표 상태 판정(pollStateOf)을 쓴다.
export default function HomePage() {
  const navigate = useNavigate()
  const now = useNow(30_000)
  const { data: me } = useMe()
  const avatar = useMyAvatar()
  const start = useStartCoordi('/home')
  const recent = useQuery({ queryKey: queryKeys.mySessions, queryFn: coordiApi.recent, refetchOnMount: 'always' })
  const nickname = me?.nickname?.trim()
  const noAvatar = avatar.isSuccess && !avatar.data
  const look = lookFromAvatar(avatar.data)
  const items = (recent.data?.items ?? []).slice(0, RECENT_MAX)

  let list
  if (recent.isPending) list = <div className={styles.recentState} role="status"><Spinner /></div>
  else if (recent.isError) list = <p className={styles.recentState} role="alert">최근 코디를 불러오지 못했어요.</p>
  else if (!items.length) list = <p className={styles.recentState}>추천받은 코디가 여기에 표시돼요</p>
  else {
    list = (
      <ul className={styles.recentList}>
        {items.map((item) => (
          <RecentRow key={item.sessionId} item={item} look={look} now={now} onOpen={() => navigate(`/sessions/${item.sessionId}/result`, { state: { from: '/home' } })} />
        ))}
      </ul>
    )
  }

  return (
    <Screen gap={16} tabs>
      <div className={styles.header}>
        <Logo size={24} />
      </div>
      <div className={styles.hello}>
        {nickname && <span className={styles.name}>{nickname}님, 안녕하세요</span>}
        <h1 className={styles.title}>오늘 뭐 입을까?</h1>
      </div>

      <div className={styles.tiles}>
        {noAvatar ? (
          <button type="button" className={`${styles.tile} ${styles.tileCoordi}`} onClick={() => navigate('/avatar/new')}>
            <span className={styles.tileText}>
              <b className={styles.tileTitle}>아바타 만들기</b>
              <span className={styles.tileDesc}>코디를 입어 볼 내 아바타부터</span>
            </span>
            <FitInBox look={look} dim />
          </button>
        ) : (
          <button type="button" className={`${styles.tile} ${styles.tileCoordi}`} onClick={() => start.mutate()} disabled={start.isPending} aria-busy={start.isPending}>
            <span className={styles.tileText}>
              <b className={styles.tileTitle}>코디 추천받기</b>
              <span className={styles.tileDesc}>상황에 맞는 코디를 미리 입어봐요</span>
            </span>
            {avatar.data ? <FitInBox look={look} /> : <span className={styles.tileArt}><Spinner /></span>}
          </button>
        )}
        <button type="button" className={`${styles.tile} ${styles.tileCloset}`} onClick={() => navigate('/closet/new', { state: { from: '/home' } })}>
          <span className={styles.tileIcon} aria-hidden="true">
            <TabIcon name="camera" size={26} />
          </span>
          <span className={styles.tileText}>
            <b className={styles.tileTitle}>옷 등록하기</b>
            <span className={styles.tileDesc}>사진 없이도 넣을 수 있어요</span>
          </span>
          <span className={styles.tileChev} aria-hidden="true">›</span>
        </button>
        {/* 작은 바로가기 두 장: 하단 탭과 같은 화면을 연다. 좁으면 한 열로 쌓인다 */}
        <div className={styles.shortcuts}>
          <button type="button" className={styles.shortcut} onClick={() => navigate('/closet', { state: { tab: 'OWNED' } })}>
            <span className={styles.shortcutIcon} aria-hidden="true"><TabIcon name="closet" size={22} /></span>
            <b className={styles.shortcutLabel}>옷장 바로가기</b>
          </button>
          <button type="button" className={styles.shortcut} onClick={() => navigate('/avatar')}>
            <span className={styles.shortcutIcon} aria-hidden="true"><TabIcon name="avatar" size={22} /></span>
            <b className={styles.shortcutLabel}>내 아바타 보기</b>
          </button>
        </div>
      </div>

      <section className={styles.recentBox} aria-labelledby="home-recent">
        <div className={styles.recentHead}>
          <h2 id="home-recent" className={styles.recentH}>최근 코디</h2>
          <button type="button" className={styles.more} onClick={() => navigate('/coordi')}>전체 보기</button>
        </div>
        {list}
      </section>
    </Screen>
  )
}
