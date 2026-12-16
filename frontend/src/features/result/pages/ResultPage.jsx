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
import { needsUmbrella, rainText, sourceValue, weatherCase } from '../../../shared/model/weather.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import { fittingApi } from '../../avatar/api/fittingApi.js'
import { resultApi } from '../api/resultApi.js'
import { MyModelStage } from '../components/MyModelStage.jsx'
import { CarryAvoid, PhotoCards, WhyPanel } from '../components/OutfitParts.jsx'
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

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const deg = (v) => `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))}°`

const dateText = (iso) => {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return `${m}월 ${d}일(${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`
}
// "대구광역시" → "대구", "경기도 수원시" → "수원시"
const regionText = (code) => {
  if (!code) return ''
  const parts = code.split(' ')
  return parts.length > 1 ? parts[parts.length - 1] : parts[0].replace(/(특별자치시|특별자치도|특별시|광역시|도)$/, '')
}

// 제목: "일상에 입을 코디". 상황이 없으면 "추천 코디"
const resultTitle = (s) => (s?.situationCode ? `${situationLabel(s.situationCode)}에 입을 코디` : '추천 코디')

// 제목 아래 칩: 착용일 · 날씨(지역 · 최저/최고) · 기준(예보/평년/계절) · 비. 값이 없는 칩은 그리지 않는다.
function metaChips(s, w) {
  const chips = []
  const date = dateText(s?.targetDate)
  if (date) chips.push({ key: 'date', icon: 'date', text: date })
  if (weatherCase(w) === 'C') {
    chips.push({ key: 'temp', icon: 'temp', text: `${w?.season ? `${w.season} · ` : ''}계절 기준` })
    chips.push({ key: 'source', text: '지역이 없어 날씨 미반영', muted: true })
  } else if (typeof w?.minC === 'number' && typeof w?.maxC === 'number') {
    const where = regionText(s?.regionCode)
    chips.push({ key: 'temp', icon: 'temp', text: `${where ? `${where} · ` : ''}최저 ${deg(w.minC)} / 최고 ${deg(w.maxC)}` })
    chips.push({ key: 'source', text: weatherCase(w) === 'B' ? '평년 기온' : '예보', muted: true })
  }
  if (needsUmbrella(w)) chips.push({ key: 'rain', icon: 'rain', text: rainText(w) })
  return chips
}

function ChipIcon({ name }) {
  const common = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (name === 'date') return <svg {...common}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
  if (name === 'temp') return <svg {...common}><path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" /></svg>
  if (name === 'rain') return <svg {...common}><path d="M7 15a5 5 0 1 1 9.9-1H18a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6ZM9 21l-1 2M13 21l-1 2" /></svg>
  return null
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
  const [whyOpen, setWhyOpen] = useState(false)
  const [picked, setPicked] = useState(null) // 탭한 옷(이번엔 빼기)
  // 첫 저장 안내는 그 저장을 한 코디(fitId)에만, 그 화면에서만 보인다(탭 전환 · 해제 후 재저장 · 다시 열기에는 안 보임)
  const [firstSaveFit, setFirstSaveFit] = useState(null)
  const stageRef = useRef(null)
  const [allowClosetPhotos, setAllowClosetPhotos] = useState(false)
  // 내 아바타 → [모델 만들기]로 만든 실사 내 모델. 있으면 큰 판에 2D 아바타 대신 세우고 백엔드로 코디를 입힌다
  const fitting = useQuery({ queryKey: queryKeys.fitting, queryFn: fittingApi.status, retry: false })
  const myModel = fitting.data?.model ?? null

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

  const chips = metaChips(s, r.weather)
  const header = (
    <header className={styles.resultHeading}>
      <h1>{resultTitle(s)}</h1>
      {chips.length > 0 && (
        <ul className={styles.metaChips} aria-label="코디 조건">
          {chips.map((c) => (
            <li key={c.key} className={c.muted ? styles.metaChipMuted : styles.metaChip}>
              {c.icon && <ChipIcon name={c.icon} />}
              {c.text}
            </li>
          ))}
        </ul>
      )}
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
  // 모자란 정보 안내. '지역이 없어 계절 기준'은 제목 아래 칩에 있어 반복하지 않고, '체형을 몰라 공통 규칙으로' 안내는 보여 주지 않는다
  const notes = [...(r.rainBootsWorn ? ['내 레인부츠를 신겼어요'] : []), ...(r.notes ?? []).filter((note) => !note.startsWith('지역이 없어') && !note.startsWith('체형을 몰라'))]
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
            if (res.firstSave) setFirstSaveFit(fit.fitId)
          } else {
            logEvent('outfit_unsaved', { rank: rankValue, from: 'result' })
            setFirstSaveFit(null)
          }
        },
        onError: () => toast('저장하지 못했어요. 다시 눌러 주세요'),
      },
    )

  const mainText = !p ? '친구에게 투표 맡기기' : open ? '진행 중인 투표 보기' : '투표 결과 보기'
  // 투표는 코디가 2개 이상이고 아직 연 투표가 없을 때만 새로 열 수 있다
  const canPoll = !p && r.fits.length >= 2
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
        {myModel ? (
          <MyModelStage model={myModel} items={photoItems} height={296} radius={8} className={styles.stageMain} alt={`${fitName(fit.rank)} 착장 미리보기`} />
        ) : (
        <AvatarStage
        outfit={outfitOfFit({ ...fit, items: photoItems })}
        garmentReferences={garmentReferences}
        look={look}
        height={296}
        radius={8}
        frame
        autoGenerate
        light
        className={styles.stageMain}
        alt={`${fitName(fit.rank)} 착장 미리보기`}
        />
        )}
      </div>

      {/* 아바타 바로 아래: 입은 옷(탭하면 이번엔 빼기) */}
      <section className={styles.wornItems} aria-labelledby="worn-items">
        <h2 id="worn-items">입은 옷</h2>
        <PhotoCards items={photoItems} picked={picked} onPick={setPicked} />
      </section>
      {/* 입은 옷 바로 아래: 이번에 뺀 옷. 항목의 ✕를 누르면 뺀 목록에서 빠지고(다시 넣기) 코디를 다시 고른다 */}
      {excluded.length > 0 && (
        <section className={styles.excludedBox} aria-label="이번에 뺀 옷">
          <span className={styles.excludedHead}>
            <b>이번에 뺀 옷</b>
            <span>
              {excluded.length}/{DROP_MAX}벌
            </span>
          </span>
          <ul className={styles.excludedChips}>
            {excluded.map((g) => (
              <li key={g.garmentId}>
                <span>{garmentText(g)}</span>
                <button type="button" disabled={redo.isPending} aria-label={`${garmentText(g)} 다시 넣기`} onClick={() => undo(g.garmentId)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pickedItem && (
        <div className={styles.dropBox}>
          {excludedIds.length >= DROP_MAX ? (
            <div className={styles.dropNotice} role="status">
              <b>이번 추천에선 2벌까지 뺄 수 있어요</b>
            </div>
          ) : r.dropOk?.[pickedItem.garmentId] ? (
            <Button size="medium" loading={redo.isPending} onClick={() => drop(pickedItem)}>
              이번엔 빼고 다시 고르기
            </Button>
          ) : (
            <div className={styles.dropNotice} role="status">
              <b>
                {garmentText(pickedItem)}
                {objectParticle(garmentText(pickedItem))} 빼면 코디를 3개 만들 수 없어요
              </b>
              <span>옷장에 옷을 더 넣은 뒤 다시 시도해 주세요.</span>
            </div>
          )}
          <span className={styles.dropHint}>카드를 한 번 더 누르면 선택이 풀려요</span>
        </div>
      )}

      {/* 입은 옷 아래: [왜 이 코디예요?] 카드(눈에 띄는 버튼) + 핵심 이유 한 줄. 펼치면 날씨 / 상황 / 원하는 핏 */}
      <section className={`${styles.whyBox} ${whyOpen ? styles.whyBoxOpen : ''}`} aria-label="추천 이유">
        <button type="button" className={styles.whyButton} aria-expanded={whyOpen} aria-controls="why-panel" onClick={() => setWhyOpen((value) => !value)}>
          <span className={styles.whyIcon} aria-hidden="true">?</span>
          <span className={styles.whyTexts}>
            <b>왜 이 코디예요?</b>
            {!whyOpen && <span>{fit.reasons.slice(0, 3).join(' · ')}</span>}
          </span>
          <span className={styles.whyState}>{whyOpen ? '접기 ▴' : '펼치기 ▾'}</span>
        </button>
        {whyOpen && (
          <div id="why-panel" className={styles.whyBody}>
            <WhyPanel why={fit.why ?? []} fit={fit} weather={r.weather} hasWish={(s.concernChips ?? []).length > 0} />
          </div>
        )}
      </section>

      {import.meta.env.DEV && !myModel && hasPhotos && !allowClosetPhotos && (
        <Button size="small" variant="outline" onClick={() => setAllowClosetPhotos(true)}>
          옷 사진을 FASHN에 보내 착장에 반영
        </Button>
      )}
      <section className={styles.resultDetails} aria-label="코디 참고 사항">
        <CarryAvoid carry={carry} avoid={avoid} weather={r.weather} />
        {/* 모자란 정보 안내(겉옷 없음 등)만 한 줄씩. '추천에 반영한 조건' 카드는 두지 않는다(원하는 핏은 [왜 이 코디예요?]에 있음) */}
        {notes.map((note) => (
          <p key={note} className={styles.conditionNote}>
            {note}
          </p>
        ))}
      </section>
      {p && <FeedbackPanel notes={p.notes} onRefresh={() => pollQuery.refetch()} refreshing={pollQuery.isFetching} />}
      <Spacer />
      <div className={styles.resultDock} aria-label="코디 행동">
        {firstSaveFit === fit.fitId && isSaved && (
          <div className={styles.firstSaveNote} role="status">
            <b>첫 코디를 저장했어요</b>
            {canPoll && <span>어떤 코디가 좋을지 고민되면 친구에게 물어보세요</span>}
          </div>
        )}
        <div className={styles.resultActions}>
          <Button variant={isSaved ? 'outline' : 'primary'} size="medium" loading={saveOutfit.isPending} aria-pressed={isSaved} onClick={toggleSave}>
            {saveOutfit.isPending ? (isSaved ? '해제하는 중…' : '저장하는 중…') : isSaved ? '저장했어요 ✓' : '이 코디 저장'}
          </Button>
          <Button variant="neutral" size="medium" onClick={goPoll} loading={pollQuery.isPending}>
            {mainText}
          </Button>
        </div>
        {(isSaved || (p && open)) && (
          <div className={styles.actionMeta}>
            {isSaved && (
              <span className={styles.savedLine}>
                저장했어요 · <Link className={styles.link} to="/closet?tab=saved">옷장에서 보기</Link>
                <span className={styles.savedHint}>한 번 더 누르면 저장이 해제돼요</span>
              </span>
            )}
            {p && open && <span className={styles.note}>{leftText(remaining)} 남음</span>}
          </div>
        )}
      </div>
    </Screen>
  )
}
