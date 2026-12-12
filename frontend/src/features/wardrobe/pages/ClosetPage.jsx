import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { SLOTS, attrsOfType, typeLabel } from '../../../shared/model/garments.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { GarmentIcon } from '../components/GarmentIcon.jsx'
import { AttrRows } from '../components/RegisterSteps.jsx'
import { previewOutfit } from '../model/preview.js'
import { attrLineOf, garmentTitle } from '../model/draft.js'
import styles from '../components/wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')

// 옷장에 있는 옷 → 아바타 미리보기용 초안 모양
const asDraft = (g) => ({ slot: g.slot, type: g.type, color: { hex: g.colorHex }, color2: g.color2, attrs: Object.fromEntries(Object.entries(g.attrs ?? {}).map(([k, v]) => [k, { v, conf: 1 }])) })

// 코디 추천을 받으려면: 상의 + 하의(또는 원피스) + 신발 (시안 R6)
function readiness(items) {
  const has = (slot) => items.some((g) => g.slot === slot)
  const missing = []
  if (!has('ONEPIECE')) {
    if (!has('TOP')) missing.push('상의')
    if (!has('BOTTOM')) missing.push('하의')
  }
  if (!has('SHOES')) missing.push('신발')
  return missing
}

// 내 옷장(시안 R6): 내 옷 · 갖고 싶은 옷 탭, 종류 칩, 새로 넣은 옷 표시, 옷 고치기
// Design Ref: §4.1 GET /api/me/garments?kind=OWNED|CANDIDATE · PATCH /api/me/garments/{id}
export default function ClosetPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const [savedIds] = useState(() => location.state?.saved ?? [])
  const [banner, setBanner] = useState(savedIds.length > 0)
  const [tab, setTab] = useState('OWNED')
  const [slot, setSlot] = useState('ALL')
  const [openId, setOpenId] = useState(null)
  const [editing, setEditing] = useState(false)

  const owned = useQuery({ queryKey: queryKeys.garments('OWNED'), queryFn: () => wardrobeApi.list('OWNED') })
  const wish = useQuery({ queryKey: queryKeys.garments('CANDIDATE'), queryFn: () => wardrobeApi.list('CANDIDATE') })
  const list = (tab === 'OWNED' ? owned.data?.items : wish.data?.items) ?? []
  const shown = slot === 'ALL' ? list : list.filter((g) => g.slot === slot)
  const open = list.find((g) => g.garmentId === openId) ?? null
  const missing = readiness(owned.data?.items ?? [])

  const update = useMutation({
    mutationFn: ({ id, body }) => wardrobeApi.update(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'garments'] }),
    onError: () => toast('고치지 못했어요. 다시 눌러 주세요'),
  })
  const startRecommend = useMutation({
    mutationFn: wardrobeApi.startRecommend,
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/input`),
    onError: () => toast('코디 추천을 시작하지 못했어요'),
  })
  const startWish = useMutation({
    mutationFn: wardrobeApi.startWish,
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/purchase`),
    onError: () => toast('코디를 보지 못했어요. 다시 눌러 주세요'),
  })

  const pickAttr = (g, key, value) => {
    if (key === 'type') update.mutate({ id: g.garmentId, body: { type: value } })
    else update.mutate({ id: g.garmentId, body: { attrs: { ...(g.attrs ?? {}), [key]: value } } })
  }

  const loading = owned.isPending || wish.isPending
  const isNew = (g) => savedIds.includes(g.garmentId)

  return (
    <Screen gap={14}>
      <TopBar onBack={() => navigate('/sessions/new')} backLabel="세션 시작으로" />
      <div className={styles.closetHead}>
        <h1 className={styles.closetTitle}>내 옷장</h1>
        <button type="button" className={styles.addButton} onClick={() => navigate('/closet/new')}>
          + 옷 넣기
        </button>
      </div>

      {banner && (
        <div className={styles.saved} role="status">
          <span>✓ {savedIds.length}벌을 옷장에 넣었어요</span>
          <div className={styles.savedLinks}>
            <button type="button" onClick={() => setBanner(false)}>옷장 보기</button>
            <button type="button" onClick={() => startRecommend.mutate()}>코디 추천 받기</button>
          </div>
        </div>
      )}

      <div className={styles.tabs} role="tablist">
        {[
          ['OWNED', `내 옷 ${owned.data?.items.length ?? ''}`],
          ['CANDIDATE', `갖고 싶은 옷 ${wish.data?.items.length ?? ''}`],
        ].map(([code, label]) => (
          <button key={code} type="button" role="tab" aria-selected={tab === code} className={cx(styles.tab, tab === code && styles.tabOn)} onClick={() => { setTab(code); setOpenId(null); setEditing(false) }}>
            {label}
          </button>
        ))}
      </div>
      <div className={styles.chips}>
        {[{ code: 'ALL', label: '전체' }, ...SLOTS].map((s) => (
          <button key={s.code} type="button" className={cx(styles.chip, styles.chipSmall, slot === s.code && styles.chipOn)} onClick={() => setSlot(s.code)} aria-pressed={slot === s.code}>
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner size="large" />
      ) : owned.isError || wish.isError ? (
        <p role="alert" className={styles.empty}>옷장을 불러오지 못했어요.</p>
      ) : !shown.length ? (
        <div className={styles.empty}>
          {tab === 'OWNED' ? '아직 넣은 옷이 없어요.' : '갖고 싶은 옷이 없어요.'}
          <br />
          {tab === 'OWNED' ? '옷 사진을 올리면 한 번에 여러 벌을 넣을 수 있어요' : '쇼핑몰 스크린샷을 올리면 여기에 모여요'}
        </div>
      ) : (
        <div className={styles.closetGrid}>
          {shown.map((g) => (
            <button key={g.garmentId} type="button" className={cx(styles.closetCard, openId === g.garmentId && styles.closetCardOn)} onClick={() => { setOpenId(openId === g.garmentId ? null : g.garmentId); setEditing(false) }} aria-expanded={openId === g.garmentId}>
              {isNew(g) && <span className={cx(styles.badge, styles.badgeNew, styles.cornerLeft)}>새로 넣음</span>}
              {g.needsCheck && <span className={cx(styles.badge, styles.badgeCheck, styles.cornerRight)}>확인</span>}
              <span className={styles.closetImage}>{g.imageUrl ? <img src={g.imageUrl} alt="" /> : <GarmentIcon type={g.type} slot={g.slot} color={g.colorHex} size={56} />}</span>
              <span className={styles.closetName}>{garmentTitle(g)}</span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className={styles.detail}>
          <div className={styles.detailHead}>
            <b>{garmentTitle(open)}</b>
            <button type="button" className={styles.small} onClick={() => setEditing(!editing)} aria-expanded={editing}>
              {editing ? '닫기' : '수정'}
            </button>
          </div>
          <span className={styles.note}>{attrLineOf(open)}</span>
          {open.needsCheck && <span className={styles.note}><span className={cx(styles.badge, styles.badgeCheck)}>확인 필요</span>넣을 때 확인하지 않은 값이 있어요. [수정]에서 고쳐 주세요</span>}
          {attrsOfType(open.type).some((s) => !open.attrs?.[s.key]) && (
            <span className={styles.unknown}>
              <span className={cx(styles.badge, styles.badgeUnknown)}>모름</span>
              {attrsOfType(open.type).filter((s) => !open.attrs?.[s.key]).map((s) => s.label).join(' · ')} — 기본 모양으로 그려요
            </span>
          )}
          {editing && (
            <>
              <div className={styles.stage}>
                <AvatarStage outfit={previewOutfit([asDraft(open)])} look={look} avatarWidth={54} width="100%" height={196} radius={12} alt={`${typeLabel(open.type)}을 입힌 내 아바타`} />
              </div>
              <AttrRows slot={open.slot} type={open.type} values={open.attrs ?? {}} onPick={(key, value) => pickAttr(open, key, value)} />
            </>
          )}
          {tab === 'CANDIDATE' && (
            <Button size="medium" loading={startWish.isPending} onClick={() => startWish.mutate(open.garmentId)}>
              이 옷으로 코디 보기
            </Button>
          )}
        </div>
      )}

      {tab === 'OWNED' && !loading && (
        <div className={styles.cta}>
          <Button loading={startRecommend.isPending} inactive={missing.length > 0} onClick={() => startRecommend.mutate()}>
            내 옷으로 코디 추천 받기
          </Button>
          {missing.length > 0 && <span>{missing.join(' · ')}을 넣으면 코디를 추천할 수 있어요</span>}
        </div>
      )}
    </Screen>
  )
}
