import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSaveOutfit, useSavedOutfits } from '../../../shared/api/useSavedOutfits.js'
import { closetMissing } from '../../../shared/model/closet.js'
import { SLOTS, attrsOfType, outfitOf, templateOf, typeLabel } from '../../../shared/model/garments.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useStartRecommend } from '../api/useStartRecommend.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { GarmentIcon } from '../components/GarmentIcon.jsx'
import { AttrRows } from '../components/RegisterSteps.jsx'
import { SavedToast } from '../components/SavedToast.jsx'
import { previewOutfit } from '../model/preview.js'
import { attrLineOf, garmentTitle } from '../model/draft.js'
import styles from '../components/wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')

// 옷장에 있는 옷 → 아바타 미리보기용 초안 모양
const asDraft = (g) => ({ slot: g.slot, type: g.type, color: { hex: g.colorHex }, color2: g.color2, attrs: Object.fromEntries(Object.entries(g.attrs ?? {}).map(([k, v]) => [k, { v, conf: 1 }])) })

// 탭: mine(내 옷) · wish(갖고 싶은 옷) · saved(저장한 코디). ?tab= 으로 바로 연다(홈이 ?tab=saved를 쓴다).
// 예전 state.tab(OWNED · CANDIDATE)도 받는다(구매 고민 화면이 쓴다).
const TABS = ['mine', 'wish', 'saved']
const LEGACY_TAB = { OWNED: 'mine', CANDIDATE: 'wish' }
const tabOf = (params, state) => {
  const q = params.get('tab')
  if (TABS.includes(q)) return q
  return LEGACY_TAB[state?.tab] ?? (TABS.includes(state?.tab) ? state.tab : 'mine')
}

// 저장한 코디 날짜 · 날씨 한 줄(저장할 때 값 그대로, 다시 계산하지 않음 — PRD v5 F-15)
const dateText = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`
}
const weatherText = (w) => (w && w.source !== 'NONE' && w.tempMin != null ? `${Math.round(w.tempMin)}~${Math.round(w.tempMax)}°` : '날씨 없음')
const outfitOfSaved = (o) => outfitOf((o.garments ?? []).map((g) => ({ slot: g.slot, template: templateOf(g.type, g.colorHex, g.attrs ?? {}, g.color2) })), BASE_OUTFIT)

// 옷장(R6, wardrobe.md 1-1 R6 · PRD v5 7-2): 내 옷 / 갖고 싶은 옷 / 저장한 코디 탭, 종류 칩(저장한 코디 탭에는 없음),
// 카드 = 잘라 낸 사진(빠르게 넣은 옷은 템플릿 그림 + "빠르게 넣음"). 카드를 누르면 상세 시트(속성 · 수정 · 사진 추가).
// 갖고 싶은 옷은 [샀어요 · 내 옷으로 옮기기]만 둔다(갖고 싶은 옷 중심 코디 보기는 두지 않음 — 1-3-1).
export default function ClosetPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const [savedIds] = useState(() => location.state?.saved ?? [])
  const [savedToast, setSavedToast] = useState(() => location.state?.savedToast ?? null)
  const tab = tabOf(params, location.state)
  const [slot, setSlot] = useState('ALL')
  const [openId, setOpenId] = useState(() => location.state?.open ?? null)
  const [openOutfit, setOpenOutfit] = useState(null)
  const [editing, setEditing] = useState(false)

  const owned = useQuery({ queryKey: queryKeys.garments('OWNED'), queryFn: () => wardrobeApi.list('OWNED') })
  const wish = useQuery({ queryKey: queryKeys.garments('CANDIDATE'), queryFn: () => wardrobeApi.list('CANDIDATE') })
  const outfits = useSavedOutfits()
  const unsave = useSaveOutfit()
  const list = (tab === 'mine' ? owned.data?.items : tab === 'wish' ? wish.data?.items : null) ?? []
  const shown = slot === 'ALL' ? list : list.filter((g) => g.slot === slot)
  const open = list.find((g) => g.garmentId === openId) ?? null
  const missing = closetMissing((owned.data?.items ?? []).map((g) => g.slot))

  useEffect(() => {
    logEvent('closet_viewed', { tab: tab === 'saved' ? 'outfits' : tab })
  }, [tab])

  const setTab = (code) => {
    setParams({ tab: code }, { replace: true, state: location.state })
    setOpenId(null)
    setEditing(false)
  }

  const update = useMutation({
    mutationFn: ({ id, body }) => wardrobeApi.update(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'garments'] }),
    onError: () => toast('고치지 못했어요. 다시 눌러 주세요'),
  })
  // [샀어요 · 내 옷으로 옮기기](PRD v5 F-05): 속성 · 사진 카드 그대로 내 옷으로
  const bought = useMutation({
    mutationFn: (g) => wardrobeApi.markBought(g.garmentId),
    onSuccess: (_r, g) => {
      logEvent('wish_bought', { item_id: g.garmentId, via: 'button' })
      queryClient.invalidateQueries({ queryKey: ['me'] })
      setOpenId(null)
      toast('내 옷으로 옮겼어요 · 다음 코디 추천부터 써요')
    },
    onError: () => toast('옮기지 못했어요. 다시 눌러 주세요'),
  })
  const startRecommend = useStartRecommend('closet')
  const startFromToast = useStartRecommend('garment_saved')

  const pickAttr = (g, key, value) => {
    if (key === 'type') update.mutate({ id: g.garmentId, body: { type: value } })
    // 예전에 저장된 없앤 속성(소매 · 카라 등)은 보내지 않는다(저장 검증에서 거절됨)
    else {
      const keys = new Set(attrsOfType(g.type).map((s) => s.key))
      const kept = Object.fromEntries(Object.entries(g.attrs ?? {}).filter(([k]) => keys.has(k)))
      update.mutate({ id: g.garmentId, body: { attrs: { ...kept, [key]: value } } })
    }
  }

  const openSaved = (o) => {
    logEvent('saved_outfit_opened', { outfit_id: o.savedOutfitId, from: 'closet' })
    setOpenOutfit(o)
  }
  const unsaveOutfit = (o) => {
    unsave.mutate(
      { sessionId: o.sessionId, rank: o.rank, saved: true },
      {
        onSuccess: () => {
          logEvent('outfit_unsaved', { outfit_id: o.savedOutfitId, rank: o.rank, from: 'closet' })
          setOpenOutfit(null)
          toast('저장을 해제했어요')
        },
        onError: () => toast('저장을 해제하지 못했어요. 다시 눌러 주세요'),
      },
    )
  }

  const loading = tab === 'saved' ? outfits.isPending : owned.isPending || wish.isPending
  const isError = tab === 'saved' ? outfits.isError : owned.isError || wish.isError
  const isNew = (g) => savedIds.includes(g.garmentId)
  const quickNoPhoto = (g) => g.entry === 'QUICK' && !g.imageUrl
  const usable = owned.data?.items.length ?? 0
  const close = () => {
    setOpenId(null)
    setEditing(false)
  }
  const addNew = () => navigate('/closet/new', { state: { from: '/closet' } })
  const savedList = outfits.data?.items ?? []

  return (
    <Screen width="wide" gap={14} tabs>
      <div className={styles.closetHead}>
        <h1 className={styles.closetTitle}>옷장</h1>
        <button type="button" className={styles.addButton} onClick={addNew}>+ 옷 넣기</button>
      </div>

      <div className={styles.tabs} role="tablist">
        {[
          ['mine', `내 옷 ${owned.data?.items.length ?? ''}`],
          ['wish', `갖고 싶은 옷 ${wish.data?.items.length ?? ''}`],
          ['saved', `저장한 코디 ${outfits.data?.items?.length ?? ''}`],
        ].map(([code, label]) => (
          <button key={code} type="button" role="tab" aria-selected={tab === code} className={cx(styles.tab, tab === code && styles.tabOn)} onClick={() => setTab(code)}>
            {label}
          </button>
        ))}
      </div>
      {tab !== 'saved' && (
        <div className={styles.chips}>
          {[{ code: 'ALL', label: '전체' }, ...SLOTS].map((s) => (
            <button key={s.code} type="button" className={cx(styles.chip, styles.chipSmall, slot === s.code && styles.chipOn)} onClick={() => setSlot(s.code)} aria-pressed={slot === s.code}>
              {s.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Spinner size="large" />
      ) : isError ? (
        <p role="alert" className={styles.empty}>{tab === 'saved' ? '저장한 코디를 불러오지 못했어요.' : '옷장을 불러오지 못했어요.'}</p>
      ) : tab === 'saved' ? (
        !savedList.length ? (
          <div className={styles.empty}>
            아직 저장한 코디가 없어요.
            <br />
            코디 결과에서 [이 코디 저장]을 누르면 여기에 모여요
          </div>
        ) : (
          <ul className={styles.outfitList}>
            {savedList.map((o) => (
              <li key={o.savedOutfitId}>
                <button type="button" className={styles.outfitCard} onClick={() => openSaved(o)} aria-haspopup="dialog">
                  <AvatarStage outfit={outfitOfSaved(o)} look={look} avatarWidth={40} width={72} height={112} radius={10} alt="저장한 코디를 입은 아바타" />
                  <span className={styles.outfitText}>
                    <b>{[dateText(o.targetDate ?? o.savedAt), situationLabel(o.situationCode), weatherText(o.weather)].filter(Boolean).join(' · ')}</b>
                    <span className={styles.note}>{(o.garments ?? []).map((g) => g.name ?? typeLabel(g.type)).join(' · ')}</span>
                    {(o.garments ?? []).some((g) => g.deleted) && <span className={cx(styles.badge, styles.badgeUnknown)}>삭제된 옷 포함</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : !shown.length ? (
        <div className={styles.empty}>
          {tab === 'mine' ? '아직 넣은 옷이 없어요.' : '아직 갖고 싶은 옷이 없어요.'}
          <br />
          {tab === 'mine' ? '[+ 옷 넣기]에서 사진 없이 빠르게 넣거나, 사진으로 넣을 수 있어요' : '쇼핑몰 스크린샷을 [+ 옷 넣기] › 사진으로 넣기로 올리면 여기에 모여요'}
        </div>
      ) : (
        <ul className={styles.closetGrid}>
          {shown.map((g) => (
            <li key={g.garmentId} className={styles.closetCell}>
              <button type="button" className={cx(styles.closetCard, openId === g.garmentId && styles.closetCardOn)} onClick={() => { setOpenId(g.garmentId); setEditing(false) }} aria-haspopup="dialog">
                <span className={styles.closetImage}>
                  {g.imageUrl ? <img src={g.imageUrl} alt="" /> : <GarmentIcon type={g.type} slot={g.slot} color={g.colorHex} size={64} />}
                  {isNew(g) && <span className={cx(styles.badge, styles.badgeNew, styles.cornerLeft)}>새로 넣음</span>}
                  {g.needsCheck && <span className={cx(styles.badge, styles.badgeCheck, styles.cornerRight)}>확인</span>}
                </span>
                <span className={styles.closetName}>{garmentTitle(g)}</span>
                {quickNoPhoto(g) && <span className={styles.quickMark}>⚡ 빠르게 넣음</span>}
              </button>
              {tab === 'wish' && (
                <button type="button" className={styles.boughtButton} onClick={() => bought.mutate(g)} disabled={bought.isPending}>
                  샀어요 · 내 옷으로 옮기기
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && (
        <Sheet title={garmentTitle(open)} subtitle={tab === 'wish' ? '갖고 싶은 옷 · 코디 추천에 쓰지 않아요' : '내 옷'} onClose={close} tall={editing}>
          <div className={styles.detail}>
            <div className={styles.detailHead}>
              <span className={styles.detailImage}>{open.imageUrl ? <img src={open.imageUrl} alt={`${garmentTitle(open)} 사진`} /> : <GarmentIcon type={open.type} slot={open.slot} color={open.colorHex} size={72} />}</span>
              <span className={styles.detailText}>
                <span className={styles.note}>{attrLineOf(open)}</span>
                {quickNoPhoto(open) && <span className={styles.quickMark}>⚡ 빠르게 넣음 · 사진 없이 넣은 옷이에요</span>}
              </span>
            </div>
            <div className={styles.detailActions}>
              {quickNoPhoto(open) && (
                <Button size="medium" variant="outline" onClick={() => navigate('/closet/new', { state: { from: '/closet', photoFor: { garmentId: open.garmentId, title: garmentTitle(open), type: open.type, slot: open.slot } } })}>
                  사진 추가
                </Button>
              )}
              <Button size="medium" variant="outline" onClick={() => setEditing(!editing)} aria-expanded={editing}>
                {editing ? '수정 닫기' : '수정'}
              </Button>
            </div>
            {open.needsCheck && <span className={styles.note}><span className={cx(styles.badge, styles.badgeCheck)}>확인 필요</span>넣을 때 확인하지 않은 값이 있어요. [수정]에서 고쳐 주세요</span>}
            {attrsOfType(open.type).some((s) => !open.attrs?.[s.key]) && (
              <span className={styles.unknown}>
                <span className={cx(styles.badge, styles.badgeUnknown)}>모름</span>
                {attrsOfType(open.type).filter((s) => !open.attrs?.[s.key]).map((s) => s.label).join(' · ')} — 기본 모양으로 그려요
              </span>
            )}
            {editing && (
              <>
                {tab === 'mine' && (
                  <div className={styles.stage}>
                    <AvatarStage outfit={previewOutfit([asDraft(open)])} look={look} avatarWidth={54} width="100%" height={196} radius={12} alt={`${typeLabel(open.type)}을 입힌 내 아바타`} />
                  </div>
                )}
                <AttrRows slot={open.slot} type={open.type} values={open.attrs ?? {}} onPick={(key, value) => pickAttr(open, key, value)} />
              </>
            )}
            {tab === 'wish' && (
              <Button size="medium" loading={bought.isPending} onClick={() => bought.mutate(open)}>
                샀어요 · 내 옷으로 옮기기
              </Button>
            )}
          </div>
        </Sheet>
      )}

      {openOutfit && (
        <Sheet
          title={[dateText(openOutfit.targetDate ?? openOutfit.savedAt), situationLabel(openOutfit.situationCode)].filter(Boolean).join(' · ')}
          subtitle={`저장할 때 날씨 · ${weatherText(openOutfit.weather)}`}
          onClose={() => setOpenOutfit(null)}
          footer={<Button size="medium" variant="outline" loading={unsave.isPending} onClick={() => unsaveOutfit(openOutfit)}>저장 해제</Button>}
        >
          <div className={styles.outfitDetail}>
            <AvatarStage outfit={outfitOfSaved(openOutfit)} look={look} avatarWidth={60} width={120} height={200} radius={12} alt="저장한 코디를 입은 아바타" />
            <ul className={styles.outfitItems}>
              {(openOutfit.garments ?? []).map((g) => (
                <li key={g.garmentId} className={cx(g.deleted && styles.outfitDeleted)}>
                  <span className={styles.thumb}>{g.imageUrl && !g.deleted ? <img src={g.imageUrl} alt="" /> : <GarmentIcon type={g.type} slot={g.slot} color={g.colorHex} size={32} />}</span>
                  {g.name ?? typeLabel(g.type)}
                  {g.deleted && <span className={cx(styles.badge, styles.badgeUnknown)}>삭제된 옷</span>}
                </li>
              ))}
            </ul>
          </div>
        </Sheet>
      )}

      {tab === 'mine' && !loading && !savedToast && (
        <div className={styles.cta}>
          <Button loading={startRecommend.isPending} inactive={missing.length > 0} onClick={() => startRecommend.mutate()}>
            내 옷으로 코디 추천 받기 · {usable}벌
          </Button>
          {missing.length > 0 && <span>{missing.join(' · ')}을 넣으면 코디를 추천할 수 있어요</span>}
        </div>
      )}

      {/* 빠르게 넣기(Q1 · Q2) 저장 뒤 토스트(wardrobe.md 1-1, PRD v5 7-0 "03 저장") */}
      {savedToast && (
        <SavedToast
          count={savedToast.count}
          ready={savedToast.ready}
          firstReady={savedToast.firstReady}
          missing={savedToast.missing}
          starting={startFromToast.isPending}
          onRecommend={() => startFromToast.mutate()}
          onMore={addNew}
          onClose={() => setSavedToast(null)}
        />
      )}
    </Screen>
  )
}
