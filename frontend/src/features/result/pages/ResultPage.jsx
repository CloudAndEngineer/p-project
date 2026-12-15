import { moveSelection } from '../../../shared/ui/selectionKeys.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { useSavedOutfits, useSaveOutfit } from '../../../shared/api/useSavedOutfits.js'
import { leftText } from '../../../shared/model/poll.js'
import { situationLabel } from '../../../shared/model/situations.js'
import { needsUmbrella, rainText, sourceLabel, sourceValue, weatherCase } from '../../../shared/model/weather.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { resultApi } from '../api/resultApi.js'
import { PhotoCards, SideCardDetail, SideCards, WhyPanel } from '../components/OutfitParts.jsx'
import { TryOnPreview } from '../components/TryOnPreview.jsx'
import { FeedbackPanel } from '../components/PollParts.jsx'
import { useSessionPoll } from '../hooks/useSessionPoll.js'
import { fitName, garmentText, outfitOfFit } from '../model/poll.js'
import styles from '../components/result.module.css'

const DROP_MAX = 2 // 이번엔 빼기: 한 번 추천에 2벌(result-sharing.md 3장)

// "○○을/를"
const objectParticle = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 ? '을' : '를'
}

// 날씨 줄: 기온 + 출처(예보 / 평년 / 날씨 미반영). PRD v5 7-4, 7-8 C3 와이어프레임 "12°C · 비 70% · 3mm · 예보"
function weatherLine(w) {
  if (!w) return ''
  if (weatherCase(w) === 'C') return [w.season, '계절 기준', sourceLabel(w)].filter(Boolean).join(' · ')
  const temp = `${w.minC}~${w.maxC}°C`
  return [temp, needsUmbrella(w) ? rainText(w) : '', sourceLabel(w)].filter(Boolean).join(' · ')
}

// 코디가 1~2개일 때 안내(recommendation.md 5-4 "있는 만큼"). 옷장에서 가장 적은 칸을 더 넣으라고 알려 준다.
const FEW_SLOTS = [
  { code: 'TOP', label: '상의' },
  { code: 'BOTTOM', label: '하의' },
  { code: 'SHOES', label: '신발' },
]
function fewFitsHint(count, closetItems) {
  const owned = (slot) => closetItems.filter((g) => g.slot === slot || (slot === 'TOP' && g.slot === 'ONEPIECE')).length
  const least = [...FEW_SLOTS].sort((a, b) => owned(a.code) - owned(b.code))[0]
  return {
    title: `옷이 적어 코디를 ${count}개만 만들었어요`,
    desc: `${least.label}${objectParticle(least.label)} 한두 벌 더 넣으면 다른 조합으로 3개까지 받을 수 있어요.`,
  }
}

const sameItems = (saved, fit) => {
  const a = saved.garments.map((g) => g.garmentId).sort().join()
  const b = fit.items.map((g) => g.garmentId).sort().join()
  return a === b
}

// C3 코디 결과(PRD v5 7-4, result-sharing.md 1~3장). 하단 탭이 보이는 돌아다니는 화면이다(PRD 7-0).
// 추천은 가짜 엔진(shared/api/mock/mockGarments.js)이 문서 규칙을 근사해 만든다.
export default function ResultPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const avatar = useMyAvatar()
  const closet = useOwnedCloset()
  const look = lookFromAvatar(avatar.data)
  const [rank, setRank] = useState(1)
  const [openCard, setOpenCard] = useState(null) // 'carry' | 'avoid'
  const [whyOpen, setWhyOpen] = useState(false)
  const [picked, setPicked] = useState(null) // 탭한 옷(이번엔 빼기)
  const [firstSave, setFirstSave] = useState(false)
  const stageRef = useRef(null)
  const [allowClosetPhotos, setAllowClosetPhotos] = useState(false)

  const session = useQuery({ queryKey: queryKeys.session(sessionId), queryFn: () => resultApi.session(sessionId) })
  // 처음 열 때는 뺀 옷 없이(이번엔 빼기는 이번 추천에만, 다시 열면 원래대로). 같은 화면 안에서는 캐시를 그대로 쓴다.
  const rec = useQuery({ queryKey: queryKeys.recommendations(sessionId), queryFn: () => resultApi.recommend(sessionId, []), retry: false, staleTime: Infinity })
  const { query: pollQuery, poll: p, open, remaining } = useSessionPoll(sessionId)
  const saved = useSavedOutfits()
  const saveOutfit = useSaveOutfit()
  const s = session.data
  const r = rec.data

  // recommendation_viewed: 결과를 처음 보여 줄 때 한 번(PRD 11-2)
  const viewed = useRef(null)
  useEffect(() => {
    if (!r || !s || viewed.current === sessionId) return
    viewed.current = sessionId
    logEvent('recommendation_viewed', { count: r.fits.length, situation: s.situationCode ?? 'DAILY', weather_source: sourceValue(r.weather) })
  }, [r, s, sessionId])

  const redo = useMutation({
    mutationFn: (ids) => resultApi.recommend(sessionId, ids),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.recommendations(sessionId), data)
      setRank(1) // 조건이 바뀐 새 추천이라 BEST부터(recommendation.md 2-2)
      setPicked(null)
      setWhyOpen(false)
    },
    onError: () => toast('코디를 다시 고르지 못했어요. 다시 시도해 주세요.'),
  })

  if (rec.isPending || session.isPending) {
    return (
      <Screen align="center" tabs tone="neutral">
        <Spinner size="large" />
      </Screen>
    )
  }
  if (rec.isError || session.isError) {
    return (
      <Screen align="center" gap={14} tabs tone="neutral">
        <p role="alert" className={styles.error}>코디를 불러오지 못했어요.</p>
        <Button variant="outline" size="medium" onClick={() => (rec.isError ? rec.refetch() : session.refetch())}>
          코디 다시 불러오기
        </Button>
      </Screen>
    )
  }

  const date = s.targetDate ? `${Number(s.targetDate.slice(5, 7))}월 ${Number(s.targetDate.slice(8, 10))}일` : ''
  const meta = [situationLabel(s.situationCode), date].filter(Boolean).join(' · ')
  const header = (
    <header className={styles.resultHeading}>
      <h1>오늘의 코디</h1>
      <p>{[meta, weatherLine(r.weather)].filter(Boolean).join(' · ')}</p>
    </header>
  )

  // 0개: 조건을 몰래 풀지 않는다(recommendation.md 1장)
  if (!r.fits.length) {
    return (
      <Screen width="wide" gap={14} tabs tone="neutral">
        {header}
        <section className={styles.empty} role="status">
          <b>코디를 만들 수 없어요</b>
          <span>상의 + 하의(또는 원피스)와 신발이 1벌 이상 있어야 해요</span>
          {r.excluded?.length > 0 && <span>이번에 뺀 옷: {r.excluded.map((g) => g.name).join(' · ')}</span>}
        </section>
        <Button size="medium" onClick={() => navigate('/closet/new')}>
          옷 넣기
        </Button>
      </Screen>
    )
  }

  const fit = r.fits.find((f) => f.rank === rank) ?? r.fits[0]
  const excludedIds = r.excludedIds ?? []
  const excluded = r.excluded ?? []
  const carry = r.carry ?? []
  const avoid = r.avoid ?? []
  const closetById = new Map(closet.items.map((g) => [g.garmentId, g]))
  const photoItems = fit.items.map((g) => ({
    ...g,
    ...closetById.get(g.garmentId),
    imageUrl: closetById.get(g.garmentId)?.imageUrl ?? g.imageUrl,
  }))
  const hasPhotos = photoItems.some((item) => item.imageUrl)
  // 실사 착장: 코디의 옷을 모두 아바타(기본 모델)에게 입힌다. 등록한 옷 사진은 [옷 사진을 FASHN에 보내 착장에 반영]에 동의했을 때만 보내고,
  // 그 전에는 같은 종류 · 색의 참고 이미지로 입힌다(사진 없이 넣은 옷과 같은 방식).
  const garmentReferences = photoItems
    .map(({ type, slot, colorHex, imageUrl }) => ({ type, slot, color: colorHex, imageUrl: allowClosetPhotos ? imageUrl : undefined }))
  const few = r.fits.length < 3 ? fewFitsHint(r.fits.length, closet.items) : null
  const pickedItem = photoItems.find((g) => g.garmentId === picked) ?? null
  const pickedOwned = closetById.get(picked)
  const isSaved = (saved.data?.items ?? []).some((o) => o.sessionId === sessionId && o.rank === fit.rank && sameItems(o, fit))

  const drop = (g) => {
    logEvent('outfit_item_dropped', { garment_id: g.garmentId, slot: g.slot, nth: excludedIds.length + 1 })
    redo.mutate([...excludedIds, g.garmentId])
  }
  const undo = (id) => {
    logEvent('outfit_item_drop_undone', { garment_id: id })
    redo.mutate(excludedIds.filter((x) => x !== id))
  }
  const toggleSave = () =>
    saveOutfit.mutate(
      { sessionId, rank: fit.rank, saved: isSaved },
      {
        onSuccess: (res) => {
          const rankValue = fit.rank === 1 ? 'BEST' : String(fit.rank)
          if (res.saved) {
            logEvent('outfit_saved', { rank: rankValue, from: 'result' })
            if (res.firstSave) setFirstSave(true)
          } else logEvent('outfit_unsaved', { rank: rankValue, from: 'result' })
        },
        onError: () => toast('저장하지 못했어요. 다시 눌러 주세요'),
      },
    )

  const mainText = !p ? '친구에게 투표 맡기기' : open ? '진행 중인 투표 보기' : '투표 결과 보기'
  const goPoll = () => navigate(p ? `/sessions/${sessionId}/poll` : `/sessions/${sessionId}/poll/new`)

  return (
    <Screen width="wide" gap={12} tabs tone="neutral">
      {header}

      {few && (
        <section className={styles.fewNote} role="status" aria-label="코디 수 안내">
          <div>
            <b>{few.title}</b>
            <span>{few.desc}</span>
          </div>
          <Button variant="neutral" size="small" onClick={() => {
            logEvent('garment_add_opened', { from: 'result_few', count: r.fits.length })
            navigate('/closet/new', { state: { from: `/sessions/${sessionId}/result` } })
          }}>
            옷 넣기
          </Button>
        </section>
      )}

      {/* BEST · 코디 2 · 코디 3: 바꾸면 아바타 옷만 바뀐다(서버를 다시 부르지 않음, NFR-04) */}
      <div role="tablist" aria-label="추천 코디" onKeyDown={moveSelection} className={styles.fitTabs}>
        {r.fits.map((f) => (
          <button
            key={f.fitId}
            type="button"
            role="tab"
            id={`result-tab-${f.rank}`}
            aria-controls="result-stage"
            aria-selected={f.rank === fit.rank}
            tabIndex={f.rank === fit.rank ? 0 : -1}
            className={`${styles.fitTab} ${f.rank === fit.rank ? styles.fitTabOn : ''}`}
            onClick={() => {
              setRank(f.rank)
              setPicked(null)
              setWhyOpen(false)
            }}
          >
            {fitName(f.rank)}
          </button>
        ))}
      </div>
      <div ref={stageRef} role="tabpanel" id="result-stage" aria-labelledby={`result-tab-${fit.rank}`} className={styles.stagePanel}>
        <AvatarStage
        outfit={outfitOfFit({ ...fit, items: photoItems })}
        garmentReferences={garmentReferences}
        look={look}
        height={296}
        radius={8}
        frame
        autoGenerate
        className={styles.stageMain}
        alt={`${fitName(fit.rank)} 착장 미리보기`}
        />
      </div>

      {import.meta.env.DEV && hasPhotos && !allowClosetPhotos && (
        <Button size="small" variant="outline" onClick={() => setAllowClosetPhotos(true)}>
          옷 사진을 FASHN에 보내 착장에 반영
        </Button>
      )}
      <section className={styles.wornItems} aria-labelledby="worn-items">
        <h2 id="worn-items">입은 옷</h2>
        <PhotoCards items={photoItems} picked={picked} onPick={setPicked} />
      </section>
      {pickedItem && (
        <div className={styles.dropBox}>
          {pickedOwned && !pickedItem.imageUrl && (
            <Button size="small" variant="outline" onClick={() => navigate('/closet/new', {
              state: {
                from: `/sessions/${sessionId}/result`,
                photoFor: {
                  garmentId: pickedOwned.garmentId,
                  title: garmentText(pickedItem),
                  type: pickedOwned.type,
                  slot: pickedOwned.slot,
                },
              },
            })}>
              옷 사진 추가
            </Button>
          )}
          {excludedIds.length >= DROP_MAX ? (
            <span className={styles.dropMsg}>이번 추천에선 2벌까지 뺄 수 있어요. 다른 옷을 빼려면 하나를 되돌려 주세요.</span>
          ) : r.dropOk?.[pickedItem.garmentId] ? (
            <Button size="small" loading={redo.isPending} onClick={() => drop(pickedItem)}>
              이번엔 빼고 다시 고르기
            </Button>
          ) : (
            <span className={styles.dropMsg}>
              {garmentText(pickedItem)}
              {objectParticle(garmentText(pickedItem))} 빼면 코디를 3개 만들 수 없어요 · 옷을 더 넣은 뒤 다시 시도해 주세요.
            </span>
          )}
          <Button variant="outline" size="small" onClick={() => setPicked(null)}>
            닫기
          </Button>
        </div>
      )}

      <section className={styles.resultDetails} aria-label="코디 참고 사항">
        {excluded.length > 0 && (
          <div className={styles.excludedItems}>
            <span className={styles.droppedText}>
              이번에 뺀 옷 · {excluded.length}/{DROP_MAX}
            </span>
            <div className={styles.droppedChips}>
              {excluded.map((g) => (
                <button key={g.garmentId} type="button" className={styles.droppedChip} disabled={redo.isPending} aria-label={`${g.name} 되돌리기`} onClick={() => undo(g.garmentId)}>
                  {g.name} ✕
                </button>
              ))}
            </div>
          </div>
        )}
        <SideCards carry={carry} avoid={avoid} open={openCard} onToggle={setOpenCard} />
        {openCard && <SideCardDetail kind={openCard} carry={carry} avoid={avoid} />}
        {r.rainBootsWorn && <span className={styles.infoLine}>내 레인부츠를 신겼어요</span>}
        {(r.notes ?? []).map((note) => <span key={note} className={styles.infoLine}>{note}</span>)}
        <ul className={styles.reasonChips} aria-label="고른 근거">
          {fit.reasons.slice(0, 3).map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
        <button type="button" className={styles.whyToggle} aria-expanded={whyOpen} onClick={() => setWhyOpen((value) => !value)}>
          왜 이 코디예요? <span aria-hidden="true">{whyOpen ? '▴' : '▾'}</span>
        </button>
        {whyOpen && <WhyPanel why={fit.why ?? []} />}
      </section>
      {import.meta.env.DEV && <TryOnPreview key={fit.fitId} garments={photoItems} stageRef={stageRef} />}
      {p && <FeedbackPanel notes={p.notes} />}
      <Spacer />
      <div className={styles.resultDock} aria-label="코디 행동">
        <div className={styles.resultActions}>
          <Button variant={isSaved ? 'outline' : 'primary'} size="medium" loading={saveOutfit.isPending} aria-pressed={isSaved} onClick={toggleSave}>
            {isSaved ? '저장했어요 ✓' : '이 코디 저장'}
          </Button>
          <Button variant="neutral" size="medium" onClick={goPoll} loading={pollQuery.isPending}>
            {mainText}
          </Button>
        </div>
        {(isSaved || (p && open)) && (
          <div className={styles.actionMeta}>
            {firstSave && isSaved && (
              <span className={styles.note} role="status">
                첫 코디를 저장했어요 · 처음 한 바퀴 끝!
                {!p && r.fits.length >= 2 && (
                  <>
                    {' '}
                    <button type="button" className={styles.link} onClick={goPoll}>친구에게 투표 맡기기 →</button>
                  </>
                )}
              </span>
            )}
            {isSaved && <Link className={styles.link} to="/closet?tab=saved">옷장에서 보기</Link>}
            {p && open && <span className={styles.note}>{leftText(remaining)} 남음</span>}
          </div>
        )}
      </div>
    </Screen>
  )
}
