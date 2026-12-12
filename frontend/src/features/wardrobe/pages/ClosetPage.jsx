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
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { decisionLabel, wonLabel } from '../../purchase/model/garment.js'
import { useStartCoordi } from '../../session/hooks/useStartCoordi.js'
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

// 내 옷장(시안 R6): 내 옷 · 구매 후보 전환, 종류 칩, 3열 카드(사진 또는 색을 입힌 평면 템플릿 + 이름), 새로 넣은 옷 표시.
// 카드를 누르면 상세 시트(속성 · 수정). 사진 없이 넣은 옷은 상세에서 [사진 추가]로 같은 옷에 사진을 붙인다.
// 탭마다 등록 버튼이 저장할 곳을 정한다: 내 옷 [+ 옷 추가] → 내 옷, 구매 후보 [+ 구매 후보 추가] → 구매 후보. 두 경로는 같은 등록 화면을 쓴다.
// Design Ref: §4.1 GET /api/me/garments?kind=OWNED|CANDIDATE · PATCH /api/me/garments/{id}
export default function ClosetPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: avatar } = useMyAvatar()
  const look = lookFromAvatar(avatar)

  const [savedIds] = useState(() => location.state?.saved ?? [])
  const [tab, setTab] = useState(() => (location.state?.tab === 'CANDIDATE' ? 'CANDIDATE' : 'OWNED'))
  const [slot, setSlot] = useState('ALL')
  const [openId, setOpenId] = useState(() => location.state?.open ?? null)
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
  const startRecommend = useStartCoordi('/closet')
  // 구매 후보를 열면 기존 구매 고민 흐름의 비교 · 판단 화면으로 간다
  const startWish = useMutation({
    mutationFn: wardrobeApi.startWish,
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/purchase`, { state: { from: 'closet' } }),
    onError: () => toast('구매 비교를 열지 못했어요. 다시 눌러 주세요'),
  })

  const pickAttr = (g, key, value) => {
    if (key === 'type') update.mutate({ id: g.garmentId, body: { type: value } })
    else update.mutate({ id: g.garmentId, body: { attrs: { ...(g.attrs ?? {}), [key]: value } } })
  }

  const loading = owned.isPending || wish.isPending
  const isNew = (g) => savedIds.includes(g.garmentId)
  const quickNoPhoto = (g) => g.entry === 'QUICK' && !g.imageUrl
  // 코디 추천에 쓰는 옷 = 내 옷 전체(구매 후보는 쓰지 않는다)
  const usable = owned.data?.items.length ?? 0
  const close = () => { setOpenId(null); setEditing(false) }

  return (
    <Screen width="wide" gap={14} tabs>
      <div className={styles.closetHead}>
        <h1 className={styles.closetTitle}>옷장</h1>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => navigate(tab === 'CANDIDATE' ? '/closet/new?target=wish' : '/closet/new', { state: { from: '/closet' } })}
        >
          {tab === 'CANDIDATE' ? '+ 구매 후보 추가' : '+ 옷 추가'}
        </button>
      </div>

      <div className={styles.tabs} role="tablist">
        {[
          ['OWNED', `내 옷 ${owned.data?.items.length ?? ''}`],
          ['CANDIDATE', `구매 후보 ${wish.data?.items.length ?? ''}`],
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
          {tab === 'OWNED' ? '아직 넣은 옷이 없어요.' : '아직 구매 후보가 없어요.'}
          <br />
          {tab === 'OWNED' ? '[+ 옷 추가]에서 사진을 올리거나, 사진 없이 빠르게 넣을 수 있어요' : '[+ 구매 후보 추가]에서 상품 사진이나 스크린샷을 골라 저장해 보세요'}
        </div>
      ) : (
        <ul className={styles.closetGrid}>
          {shown.map((g) => (
            <li key={g.garmentId}>
              <button type="button" className={cx(styles.closetCard, openId === g.garmentId && styles.closetCardOn)} onClick={() => { setOpenId(g.garmentId); setEditing(false) }} aria-haspopup="dialog">
                <span className={styles.closetImage}>
                  {g.imageUrl ? <img src={g.imageUrl} alt="" /> : <GarmentIcon type={g.type} slot={g.slot} color={g.colorHex} size={64} />}
                  {isNew(g) && <span className={cx(styles.badge, styles.badgeNew, styles.cornerLeft)}>새로 넣음</span>}
                  {g.needsCheck && <span className={cx(styles.badge, styles.badgeCheck, styles.cornerRight)}>확인</span>}
                  {tab === 'CANDIDATE' && g.candidate?.decision && <span className={cx(styles.badge, styles.badgeUnknown, styles.cornerRight)}>{decisionLabel(g.candidate.decision)}</span>}
                </span>
                <span className={styles.closetName}>{garmentTitle(g)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <Sheet title={garmentTitle(open)} subtitle={tab === 'CANDIDATE' ? '구매 후보' : '내 옷'} onClose={close} tall={editing}>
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
              <Button size="medium" variant="outline" onClick={() => navigate('/closet/new', { state: { from: '/closet', photoFor: { garmentId: open.garmentId, title: garmentTitle(open) } } })}>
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
              <div className={styles.stage}>
                <AvatarStage outfit={previewOutfit([asDraft(open)])} look={look} avatarWidth={54} width="100%" height={196} radius={12} alt={`${typeLabel(open.type)}을 입힌 내 아바타`} />
              </div>
              <AttrRows slot={open.slot} type={open.type} values={open.attrs ?? {}} onPick={(key, value) => pickAttr(open, key, value)} />
            </>
          )}
          {tab === 'CANDIDATE' && (
            <>
              {(open.candidate?.priceKrw != null || open.candidate?.productUrl || open.candidate?.memo) && (
                <span className={styles.note}>
                  {[open.candidate.priceKrw != null && wonLabel(open.candidate.priceKrw), open.candidate.memo].filter(Boolean).join(' · ')}
                  {open.candidate.productUrl && (
                    <>
                      {' '}
                      <a href={open.candidate.productUrl} target="_blank" rel="noopener noreferrer">상품 페이지 ↗</a>
                    </>
                  )}
                </span>
              )}
              <span className={styles.note}>구매 판단 · {decisionLabel(open.candidate?.decision)} — 구매 후보는 일반 코디 추천에 쓰지 않아요</span>
              <Button size="medium" loading={startWish.isPending} onClick={() => startWish.mutate(open.garmentId)}>
                내 옷과 비교하고 구매 판단하기
              </Button>
            </>
          )}
          </div>
        </Sheet>
      )}

      {tab === 'OWNED' && !loading && (
        <div className={styles.cta}>
          <Button loading={startRecommend.isPending} inactive={missing.length > 0} onClick={() => startRecommend.mutate()}>
            내 옷으로 코디 추천 받기 · {usable}벌
          </Button>
          {missing.length > 0 && <span>{missing.join(' · ')}을 넣으면 코디를 추천할 수 있어요</span>}
        </div>
      )}
    </Screen>
  )
}
