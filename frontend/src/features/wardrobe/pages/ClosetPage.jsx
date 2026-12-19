import { GarmentPhotoSample } from '../../../shared/ui/GarmentPhotoSample.jsx'
import { moveSelection } from '../../../shared/ui/selectionKeys.js'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSaveOutfit, useSavedOutfits } from '../../../shared/api/useSavedOutfits.js'
import { closetMissing, isRegisteredClosetItem } from '../../../shared/model/closet.js'
import { PALETTE, SLOTS, attrsOfType, outfitOf, templateOf, typeLabel, typeOf } from '../../../shared/model/garments.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { useStartRecommend } from '../api/useStartRecommend.js'
import { wardrobeApi } from '../api/wardrobeApi.js'
import { AttrRows, SeasonFormalityRows } from '../components/RegisterSteps.jsx'
import { SavedToast } from '../components/SavedToast.jsx'
import { kindOfType } from '../model/kinds.js'
import { BASE_COLORS, brightnessOf, quickColor } from '../model/quick.js'
import { SEASONS, attrLineOf, garmentTitle } from '../model/draft.js'
import styles from '../components/wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')

const UPDATE_KEY = ['garment-update']

// 고친 값을 목록의 옷에 바로 반영한다(서버가 돌려줄 모양과 같게). 사진 · 출처 표시는 다시 불러올 때 맞춰진다.
function patched(g, body) {
  const next = { ...g }
  if (body.type) {
    next.type = body.type
    next.slot = typeOf(body.type)?.slot ?? g.slot
  }
  if (body.attrs) next.attrs = Object.fromEntries(Object.entries({ ...g.attrs, ...body.attrs }).filter(([, v]) => v != null))
  if (body.color) Object.assign(next, { color: body.color, colorName: body.color.name, colorHex: body.color.hex, colorNeutral: body.color.neutral })
  if (body.seasons) next.seasons = body.seasons
  if (body.formality != null) next.formality = body.formality
  if (body.type || body.attrs) next.needsCheck = false
  return next
}

// 옷장에 있는 옷 → 아바타 미리보기용 초안 모양

// 탭: mine(내 옷) · wish(갖고 싶은 옷) · saved(저장한 코디). ?tab= 으로 바로 연다(홈이 ?tab=saved를 쓴다).
// 예전 state.tab(OWNED · CANDIDATE)도 받는다.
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
// 갖고 싶은 옷은 [내 옷으로 옮기기]만 둔다(갖고 싶은 옷 중심 코디 보기는 두지 않음 — 1-3-1).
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
  const [asking, setAsking] = useState(false) // 옷 지우기 확인
  // [수정]에서 큰 종류 · 작은 종류만 고르고 세부 종류는 아직인 값(저장 전). 세부 종류까지 고르면 저장하고 비운다
  const [kindDraft, setKindDraft] = useState(null) // { garmentId, slot, group, type: null }

  const owned = useQuery({ queryKey: queryKeys.garments('OWNED'), queryFn: () => wardrobeApi.list('OWNED') })
  const wish = useQuery({ queryKey: queryKeys.garments('CANDIDATE'), queryFn: () => wardrobeApi.list('CANDIDATE') })
  const outfits = useSavedOutfits()
  const unsave = useSaveOutfit()
  const registeredOwned = (owned.data?.items ?? []).filter(isRegisteredClosetItem)
  const list = tab === 'mine' ? registeredOwned : (wish.data?.items ?? [])
  const shown = slot === 'ALL' ? list : list.filter((g) => g.slot === slot)
  const open = list.find((g) => g.garmentId === openId) ?? null
  const missing = closetMissing(registeredOwned.map((g) => g.slot))

  useEffect(() => {
    logEvent('closet_viewed', { tab: tab === 'saved' ? 'outfits' : tab })
  }, [tab])

  const setTab = (code) => {
    setParams({ tab: code }, { replace: true, state: location.state })
    setOpenId(null)
    setEditing(false)
  }

  // 속성 고치기: 서버 응답을 기다리지 않고 화면부터 바꾼다(낙관적 업데이트). 실패하면 되돌린다.
  // 연달아 누르면 마지막 저장이 끝난 뒤에 한 번만 다시 불러온다(중간 응답이 방금 누른 값을 덮지 않게).
  const update = useMutation({
    mutationKey: UPDATE_KEY,
    mutationFn: ({ id, body }) => wardrobeApi.update(id, body),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: ['me', 'garments'] })
      const before = queryClient.getQueriesData({ queryKey: ['me', 'garments'] })
      queryClient.setQueriesData({ queryKey: ['me', 'garments'] }, (data) =>
        Array.isArray(data?.items) ? { ...data, items: data.items.map((g) => (g.garmentId === id ? patched(g, body) : g)) } : data,
      )
      return { before }
    },
    onError: (_e, _v, ctx) => {
      ctx?.before.forEach(([key, data]) => queryClient.setQueryData(key, data))
      toast('옷 정보를 저장하지 못했어요. 다시 시도해 주세요.')
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: UPDATE_KEY }) <= 1) queryClient.invalidateQueries({ queryKey: ['me', 'garments'] })
    },
  })
  // 연달아 누를 때 화면이 다시 그려지기 전이어도 방금 고친 값에서 이어 고치도록, 캐시에 있는 최신 값을 쓴다
  const latest = (g) =>
    queryClient.getQueriesData({ queryKey: ['me', 'garments'] }).flatMap(([, d]) => (Array.isArray(d?.items) ? d.items : [])).find((x) => x.garmentId === g.garmentId) ?? g
  const pickSeason = (stale, code) => {
    const g = latest(stale)
    const has = (g.seasons ?? []).includes(code)
    const next = SEASONS.map((s) => s.code).filter((c) => (c === code ? !has : g.seasons?.includes(c)))
    if (!next.length) return toast('계절을 하나 이상 골라 주세요')
    update.mutate({ id: g.garmentId, body: { seasons: next } })
  }
  // [내 옷으로 옮기기](PRD v5 F-05): 속성 · 사진 카드 그대로 내 옷으로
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
  // 옷 빼기: 옷장 · 코디 추천에서 빠진다. 이미 저장한 코디에는 "지운 옷"으로 남는다
  const remove = useMutation({
    mutationFn: (g) => wardrobeApi.remove(g.garmentId),
    onSuccess: (_r, g) => {
      logEvent('garment_deleted', { item_id: g.garmentId, tab })
      queryClient.invalidateQueries({ queryKey: ['me'] })
      setAsking(false)
      setOpenId(null)
      setEditing(false)
      toast('옷장에서 뺐어요')
    },
    onError: () => toast('옷을 빼지 못했어요. 다시 시도해 주세요'),
  })
  const startRecommend = useStartRecommend('closet')
  const startFromToast = useStartRecommend('garment_saved')

  const pickAttr = (stale, key, value) => {
    const g = latest(stale)
    // 종류를 바꾸면 예전 종류의 모양 값(여밈 · 핏 등)은 비운다
    if (key === 'type') {
      if (value === g.type) return
      const cleared = Object.fromEntries(Object.keys(g.attrs ?? {}).map((k) => [k, null]))
      update.mutate({ id: g.garmentId, body: { type: value, attrs: cleared } })
    }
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

  const activeQuery = tab === 'saved' ? outfits : tab === 'wish' ? wish : owned
  const isError = activeQuery.isError
  const loading = activeQuery.isPending
  const isNew = (g) => savedIds.includes(g.garmentId)
  const quickNoPhoto = (g) => g.entry === 'QUICK' && !g.imageUrl
  // 세부 종류를 꼭 골라야 닫을 수 있다(2026-12-19 제안). 고르던 값은 이 옷 · 수정 중일 때만 쓴다
  const kindPending = Boolean(editing && open && kindDraft?.garmentId === open.garmentId)
  const blockedByKind = () => {
    if (!kindPending) return false
    toast('종류를 세부 종류까지 꼭 골라 주세요')
    return true
  }
  const pickKind = (next) => {
    if (next.type) {
      setKindDraft(null)
      pickAttr(open, 'type', next.type)
    } else setKindDraft({ garmentId: open.garmentId, ...next })
  }
  const close = () => {
    if (blockedByKind()) return
    setAsking(false)
    setOpenId(null)
    setEditing(false)
  }
  const addNew = () => navigate('/closet/new', { state: { from: '/closet' } })
  const savedList = outfits.data?.items ?? []

  return (
    <Screen width="wide" gap={14} tabs tone="neutral">
      <div className={styles.closetHead}>
        <h1 className={styles.closetTitle}>옷장</h1>
        <Button size="small" className={styles.addButton} onClick={addNew}>
          <span aria-hidden="true">+</span> 옷 넣기
        </Button>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="옷장 분류" onKeyDown={moveSelection}>
        {[
          ['mine', `내 옷 ${owned.data ? registeredOwned.length : ''}`],
          ['wish', `갖고 싶은 옷 ${wish.data?.items.length ?? ''}`],
          ['saved', `저장한 코디 ${outfits.data?.items?.length ?? ''}`],
        ].map(([code, label]) => (
          <button key={code} type="button" role="tab" id={`closet-tab-${code}`} aria-controls="closet-content" tabIndex={tab === code ? 0 : -1} aria-selected={tab === code} className={cx(styles.tab, tab === code && styles.tabOn)} onClick={() => setTab(code)}>
            {label}
          </button>
        ))}
      </div>
      <div id="closet-content" role="tabpanel" aria-labelledby={`closet-tab-${tab}`} className={styles.closetPanel}>
      {tab !== 'saved' && list.length > 0 && (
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
        <div className={styles.empty}>
          <p role="alert">{tab === 'saved' ? '저장한 코디를 불러오지 못했어요.' : '옷 목록을 불러오지 못했어요.'}</p>
          <Button size="medium" variant="outline" loading={activeQuery.isFetching} onClick={() => activeQuery.refetch()}>다시 불러오기</Button>
        </div>
      ) : tab === 'saved' ? (
        !savedList.length ? (
          <div className={styles.empty}>
            저장한 코디가 없어요. 코디 결과에서 저장할 수 있어요.
          </div>
        ) : (
          <ul className={styles.outfitList}>
            {savedList.map((o) => (
              <li key={o.savedOutfitId}>
                <button type="button" className={styles.outfitCard} onClick={() => openSaved(o)} aria-haspopup="dialog">
                  <AvatarStage outfit={outfitOfSaved(o)} garments={o.garments} look={look} width={84} height={112} radius={8} frame controls={false} className={styles.photoTile} alt="저장한 코디를 입은 아바타" />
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
          {list.length > 0 ? '이 종류의 옷이 없어요.' : tab === 'mine'
            ? '등록한 옷이 없어요. ‘옷 넣기’에서 추가해 주세요.'
            : '쇼핑몰 캡처를 올려 갖고 싶은 옷을 모아 보세요.'}
        </div>
      ) : (
        <ul className={styles.closetGrid}>
          {shown.map((g) => (
            <li key={g.garmentId} className={styles.closetCell}>
              <button type="button" className={cx(styles.closetCard, openId === g.garmentId && styles.closetCardOn)} onClick={() => { setOpenId(g.garmentId); setEditing(false) }} aria-haspopup="dialog">
                <span className={styles.closetImage}>
                  {g.imageUrl ? <img src={g.imageUrl} alt="" /> : quickNoPhoto(g)
                    ? <GarmentPhotoSample type={g.type} slot={g.slot} color={g.colorHex} />
                    : <span className={styles.photoMissing}>등록된 사진 없음</span>}
                  {isNew(g) && !g.needsCheck && <span className={styles.closetPhotoStatus}>새로 넣음</span>}
                  {g.needsCheck && <span className={styles.closetPhotoStatus}>확인 필요</span>}
                </span>
                <span className={styles.closetName}>{garmentTitle(g)}</span>
                {quickNoPhoto(g) && <span className={styles.closetSampleLabel}>참고 이미지</span>}
              </button>
              {tab === 'wish' && (
                <button type="button" className={styles.boughtButton} onClick={() => bought.mutate(g)} disabled={bought.isPending}>
                  내 옷으로 옮기기
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      </div>

      {open && (
        <Sheet title={garmentTitle(open)} subtitle={tab === 'wish' ? '갖고 싶은 옷 · 코디 추천에 쓰지 않아요' : '내 옷'} onClose={close} tall={editing}>
          <div className={styles.detail}>
            <div className={styles.detailHead}>
              <span className={styles.detailImage}>{open.imageUrl ? <img src={open.imageUrl} alt={`${garmentTitle(open)} 사진`} /> : quickNoPhoto(open)
                ? <GarmentPhotoSample type={open.type} slot={open.slot} color={open.colorHex} />
                : <span className={styles.photoMissing}>등록된 사진 없음</span>}</span>
              <span className={styles.detailText}>
                <span className={styles.note}>{attrLineOf(open)}</span>
              </span>
            </div>
            <div className={styles.detailActions}>
              {quickNoPhoto(open) && open.source === 'OWNED' && (
                <Button size="medium" variant="outline" onClick={() => navigate('/closet/new', { state: { from: '/closet', photoFor: { garmentId: open.garmentId, title: garmentTitle(open), type: open.type, slot: open.slot } } })}>
                  내 사진으로 바꾸기
                </Button>
              )}
              <Button size="medium" variant="outline" onClick={() => !blockedByKind() && setEditing(!editing)} aria-expanded={editing}>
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
                <AttrRows
                  key={open.garmentId}
                  type={kindPending ? null : open.type}
                  kind={kindPending ? kindDraft : kindOfType(open.type)}
                  onKind={pickKind}
                  values={open.attrs ?? {}}
                  onPick={(key, value) => pickAttr(open, key, value)}
                />
                <SeasonFormalityRows
                  seasons={open.seasons}
                  formality={open.formality}
                  onSeason={(code) => pickSeason(open, code)}
                  onFormality={(n) => n !== open.formality && update.mutate({ id: open.garmentId, body: { formality: n } })}
                />
                <ColorRows hex={open.colorHex} onPick={(cell) => cell.hex !== open.colorHex && update.mutate({ id: open.garmentId, body: { color: quickColor(cell, 'pick') } })} />
              </>
            )}
            {tab === 'wish' && (
              <Button size="medium" loading={bought.isPending} onClick={() => bought.mutate(open)}>
                내 옷으로 옮기기
              </Button>
            )}
            {/* 수정 중에는 속성 버튼 사이에서 잘못 누르지 않게 숨긴다 */}
            {!editing && (
              <Button size="medium" variant="outline" className={styles.deleteGarment} onClick={() => setAsking(true)}>
                이 옷 빼기
              </Button>
            )}
          </div>
        </Sheet>
      )}
      {open && asking && (
        <ConfirmDialog
          title="이 옷을 뺄까요?"
          body={tab === 'wish' ? '갖고 싶은 옷 목록에서 빠져요.' : '옷장과 코디 추천에서 빠져요. 이미 저장한 코디에는 그대로 남아요.'}
          confirmLabel="빼기"
          loading={remove.isPending}
          onCancel={() => setAsking(false)}
          onConfirm={() => remove.mutate(open)}
        />
      )}

      {openOutfit && (
        <Sheet
          title={[dateText(openOutfit.targetDate ?? openOutfit.savedAt), situationLabel(openOutfit.situationCode)].filter(Boolean).join(' · ')}
          subtitle={`저장할 때 날씨 · ${weatherText(openOutfit.weather)}`}
          onClose={() => setOpenOutfit(null)}
          footer={<Button size="medium" variant="outline" loading={unsave.isPending} onClick={() => unsaveOutfit(openOutfit)}>저장 해제</Button>}
        >
          {/* 저장한 코디 입혀 보기: 남이 보는 화면이 아니라 여기서는 입혀 볼 수 있게 둔다. 작은 칸에 버튼만 두지 않고
              코디 결과 화면과 같은 크기 · 안내(설명 · [입혀 보기] · 예시 모델 고르기)로 보인다 */}
          <AvatarStage outfit={outfitOfSaved(openOutfit)} garments={openOutfit.garments} tryOn look={look} height={296} radius={8} frame light className={styles.outfitStage} alt="저장한 코디를 입은 아바타" />
          <div className={styles.outfitDetail}>
            <ul className={styles.outfitItems}>
              {(openOutfit.garments ?? []).map((g) => (
                <li key={g.garmentId} className={cx(g.deleted && styles.outfitDeleted)}>
                  {/* 사진이 있으면 그 사진, 없으면(빠르게 넣은 옷) 옷장 카드처럼 견본 옷 사진. 지운 옷도 어떤 옷이었는지 보이게 흐리게 둔다 */}
                  <span className={cx(styles.thumb, g.deleted && styles.thumbDeleted)}>
                    {g.imageUrl ? <img src={g.imageUrl} alt="" />
                      : g.type || g.slot ? <GarmentPhotoSample type={g.type} slot={g.slot} color={g.colorHex} />
                      : <span className={styles.photoMissing} aria-label="등록된 사진 없음">—</span>}
                  </span>
                  {g.name ?? typeLabel(g.type)}
                  {g.deleted && <span className={cx(styles.badge, styles.badgeUnknown)}>삭제된 옷</span>}
                </li>
              ))}
            </ul>
          </div>
        </Sheet>
      )}

      {tab === 'mine' && registeredOwned.length > 0 && !loading && !isError && !savedToast && (
        <div className={styles.cta}>
          <Button loading={startRecommend.isPending} inactive={missing.length > 0} onClick={() => startRecommend.mutate()}>
            코디 추천 받기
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

// 옷 수정: 기본색 12개 → 밝기 5칸(빠르게 넣기 · 한 벌씩 만들기와 같은 60칸)
function ColorRows({ hex, onPick }) {
  const current = PALETTE.find((c) => c.hex.toLowerCase() === (hex ?? '').toLowerCase())
  const [base, setBase] = useState(current?.base ?? null)
  const dot = (c, on, onClick) => (
    <button key={c.name} type="button" role="radio" aria-checked={on} aria-label={c.name} title={c.name}
      className={cx(styles.paletteDot, on && styles.paletteDotOn)} style={{ '--dot': c.hex, width: 32, height: 32 }} onClick={onClick} />
  )
  return (
    <>
      <div className={styles.attrRow}>
        <span className={styles.attrLabel}>색</span>
        <div className={styles.chips} role="radiogroup" aria-label="기본색">
          {BASE_COLORS.map((c) => dot(c, c.base === base, () => { setBase(c.base); onPick(c) }))}
        </div>
      </div>
      {base && (
        <div className={styles.attrRow}>
          <span className={styles.attrLabel}>밝기</span>
          <div className={styles.chips} role="radiogroup" aria-label="밝기">
            {brightnessOf(base).map((c) => dot(c, c.hex === current?.hex, () => onPick(c)))}
          </div>
        </div>
      )}
      {current && <span className={styles.note}>지금 색 · {current.name}</span>}
    </>
  )
}
