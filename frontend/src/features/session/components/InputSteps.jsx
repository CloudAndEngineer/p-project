import { moveSelection } from '../../../shared/ui/selectionKeys.js'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { rainText, sourceLabel } from '../../../shared/model/weather.js'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { sessionApi } from '../api/sessionApi.js'
import { addDays, dateLabel, dotDate, isoDate, MAX_DAYS, SITUATIONS } from '../model/occasion.js'
import { regionCode, regionShort } from '../model/regions.js'
import { WISH_PARTS, wishLabel, wishTip } from '../model/styleWish.js'
import { CalendarSheet, RegionSheet } from './Sheets.jsx'
import styles from './input.module.css'

const STEPS = ['어떤 날', '보완', '코디']

export function StepProgress({ current }) {
  return (
    <ol className={styles.progress} aria-label={`코디 준비 ${current + 1}/3`}>
      {STEPS.map((s, i) => (
        <li
          key={s}
          className={`${styles.progressStep} ${i < current ? styles.progressDone : ''} ${i === current ? styles.progressCurrent : ''}`}
          aria-current={i === current ? 'step' : undefined}
          style={{ listStyle: 'none' }}
        >
          {i + 1} {s}
        </li>
      ))}
    </ol>
  )
}

// ADR-001: D+0~14 예보, D+15~ 또는 예보 장애면 평년 기온, 지역이 전혀 없으면 계절 레이어링만.
function WeatherCard({ today, dayOffset, region, regionSource }) {
  const date = addDays(today, dayOffset ?? 0)
  const code = region ? regionCode(region) : null
  const wx = useQuery({ queryKey: queryKeys.weather(isoDate(date), code), queryFn: () => sessionApi.weather(isoDate(date), code), staleTime: 10 * 60_000 })
  const day = dayOffset == null ? '오늘' : dateLabel(date, today)
  const w = wx.data

  if (wx.isPending) return <div className={styles.weather} aria-busy="true"><span className={styles.weatherNote}>날씨를 불러오고 있어요…</span></div>
  if (wx.isError || !w) return <div className={styles.weather}><span className={styles.weatherNote}>날씨를 불러오지 못했어요. 그래도 다음으로 갈 수 있어요.</span></div>

  if (w.source === 'SEASON') {
    const layers = { 1: '한 겹', 2: '이너 + 겉옷', 3: '이너 + 중간층 + 겉옷' }[w.layers]
    return (
      <section className={`${styles.weather} ${styles.weatherSeason}`} aria-label="날씨">
        <b className={styles.weatherTitle}>{day} · 계절 기준 추천</b>
        <div className={styles.weatherMain}>
          <span className={`${styles.weatherTag} ${styles.tagSeason}`}>{sourceLabel(w)}</span>
          <b>
            {w.season} · {w.layers}단 레이어링 ({layers})
          </b>
        </div>
        <span className={styles.weatherNote}>지역이 없어 기온 대신 {date.getMonth() + 1}월의 계절로 겹쳐 입기 단계만 정해요. 지역을 고르면 날씨를 반영해요.</span>
      </section>
    )
  }
  const where = regionShort(region) + (regionSource === 'RECENT' ? ' (최근 지역)' : '')
  const normal = w.source === 'NORMAL'
  return (
    <section className={styles.weather} aria-label="날씨">
      <b className={styles.weatherTitle}>
        {day} 날씨 반영 · {where}
      </b>
      <div className={styles.weatherMain}>
        <span className={`${styles.weatherTag} ${normal ? styles.tagNormal : styles.tagForecast}`}>{sourceLabel(w)}</span>
        <b>
          {w.minC}° / {w.maxC}°
        </b>
        {/* 강수 확률과 강수량을 함께(weather.md 1장): "비 70% · 3mm", 적설이 있으면 "눈" */}
        {!normal && <span className={styles.hint}>{rainText(w)}</span>}
      </div>
      {normal && (
        <span className={styles.weatherNote}>
          {w.reason === 'FORECAST_UNAVAILABLE' ? '예보를 불러오지 못해 평년 기온으로 보여 줘요. ' : '15일 뒤부터는 평년 기온으로 반영해요. '}
          비·눈 예보는 반영 안 돼요
        </span>
      )}
      {!normal && (
        <a className={styles.attribution} href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          {w.attribution ?? 'Weather data by Open-Meteo.com'}
        </a>
      )}
    </section>
  )
}

// ① 어떤 날 입을 옷인가요? 세 항목 모두 선택 사항이다.
export function OccasionStep({ today, input, setInput, recent, onConfirmRegion, onSkip, onNext }) {
  const [sheet, setSheet] = useState(null)
  const { situation, dayOffset, region } = input
  const set = (patch) => setInput((s) => ({ ...s, ...patch }))
  const picked = SITUATIONS.find((s) => s.code === situation)
  const usedRegion = region ?? recent[0] ?? null
  const regionSource = region ? 'PICKED' : recent[0] ? 'RECENT' : 'NONE'
  const calendarPicked = dayOffset != null && dayOffset > 1
  const none = !situation && dayOffset == null && !region

  return (
    <>
      <StepProgress current={0} />
      <div className={styles.heading}>
        <h1 className={styles.title}>어떤 날 입을 옷인가요?</h1>
      </div>

      <section className={styles.section} aria-labelledby="sit-label">
        <span id="sit-label" className={styles.label}>
          상황 <span className={styles.optional}>(선택)</span>
        </span>
        <div role="radiogroup" aria-labelledby="sit-label" onKeyDown={moveSelection} className={styles.situations}>
          {SITUATIONS.map((s, i) => (
            <button key={s.code} type="button" role="radio" tabIndex={situation ? (situation === s.code ? 0 : -1) : (i === 0 ? 0 : -1)} aria-checked={situation === s.code} className={styles.chip} onClick={() => set({ situation: situation === s.code ? null : s.code })}>
              {s.label}
            </button>
          ))}
        </div>
        {picked?.guide && (
          <p className={styles.guide}>
            <b aria-hidden="true">ⓘ</b>
            {picked.guide}
          </p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="date-label">
        <span id="date-label" className={styles.label}>
          날짜 <span className={styles.optional}>(선택) · 오늘 ~ {dotDate(addDays(today, MAX_DAYS))}</span>
        </span>
        <div className={styles.pills}>
          {[
            [0, '오늘'],
            [1, '내일'],
          ].map(([v, label]) => (
            <button key={v} type="button" className={styles.pill} aria-pressed={dayOffset === v} onClick={() => set({ dayOffset: dayOffset === v ? null : v })}>
              {label}
            </button>
          ))}
          <button type="button" className={styles.pill} aria-pressed={calendarPicked} onClick={() => setSheet('calendar')}>
            {calendarPicked ? `달력: ${addDays(today, dayOffset).getMonth() + 1}/${addDays(today, dayOffset).getDate()}` : '달력에서 선택'}
          </button>
        </div>
        <span className={styles.hint}>
          {dayOffset == null ? `기본: 오늘` : `${dateLabel(addDays(today, dayOffset), today)}${dayOffset === 0 ? ' · 오늘' : ` · D+${dayOffset}`}`}
        </span>
      </section>

      <section className={styles.section} aria-labelledby="region-label">
        <span id="region-label" className={styles.label}>
          지역 <span className={styles.optional}>(선택)</span>
        </span>
        <div className={styles.field}>
          <button type="button" className={styles.fieldButton} aria-haspopup="dialog" onClick={() => setSheet('region')}>
            <span className={region ? '' : styles.placeholder}>{region ? regionCode(region) : '지역 선택'}</span>
            <span aria-hidden="true">›</span>
          </button>
          {region && (
            <button type="button" className={styles.clear} aria-label="지역 지우기" onClick={() => set({ region: null })}>
              ✕
            </button>
          )}
        </div>
      </section>

      <WeatherCard today={today} dayOffset={dayOffset} region={usedRegion} regionSource={regionSource} />

      <Spacer />
      {none && <p className={styles.footNote}>{recent.length ? '안 고르면 일상 · 오늘 · 최근 지역 날씨로 추천해요' : '안 고르면 일상 · 오늘 · 계절 기준으로 추천해요'}</p>}
      <div className={styles.buttons}>
        <Button variant="outline" size="medium" onClick={onSkip}>
          건너뛰기
        </Button>
        <Button size="medium" onClick={onNext}>
          다음
        </Button>
      </div>

      {sheet === 'calendar' && (
        <CalendarSheet
          today={today}
          value={dayOffset}
          onClose={() => setSheet(null)}
          onPick={(off) => {
            set({ dayOffset: off })
            setSheet(null)
          }}
        />
      )}
      {sheet === 'region' && (
        <RegionSheet
          value={region}
          recent={recent}
          onClose={() => setSheet(null)}
          onConfirm={(r) => {
            onConfirmRegion(r)
            setSheet(null)
          }}
        />
      )}
    </>
  )
}

// ② 어떻게 보이고 싶나요? 아바타는 그대로 두고 옷으로 보완할 곳만 고른다.
// 지난번 [적용하기]로 저장한 칩이 선택된 채로 시작한다(recommendation.md 4-2, PRD v5 7-3).
export function StyleWishStep({ look, wish, setWish, saving, saveError, onSkip, onApply }) {
  const [active, setActive] = useState('LEGS')
  const part = WISH_PARTS.find((p) => p.part === active)
  const chosen = Object.entries(wish)
  const remove = (p) =>
    setWish((w) => {
      const next = { ...w }
      delete next[p]
      return next
    })

  return (
    <>
      <StepProgress current={1} />
      <div className={styles.heading}>
        <h1 className={styles.title}>어떻게 보이고 싶나요?</h1>
        <span className={styles.sub}>아바타 몸은 그대로 두고, 옷으로 보완할 곳만 골라요</span>
      </div>
      {/* 머리부터 신발까지: 판 높이에 맞춰 아바타 크기를 정하고 가운데에(칩을 골라도 아바타는 그대로) */}
      <AvatarStage outfit={BASE_OUTFIT} look={look} width="100%" height={300} radius={8} frame reuseLatest alt="내 아바타" />

      <ul className={styles.summary} aria-label="고른 곳">
        <li>{chosen.length ? `고른 곳 ${chosen.length}개` : '고른 곳이 없어요'}</li>
        {chosen.map(([p, d]) => (
          <li key={p} className={styles.summaryChip}>
            {wishLabel(p, d)}
            <button type="button" className={styles.summaryRemove} aria-label={`${wishLabel(p, d)} 지우기`} onClick={() => remove(p)}>
              ✕
            </button>
          </li>
        ))}
      </ul>

      <div role="tablist" aria-label="부위" onKeyDown={moveSelection} className={styles.parts}>
        {WISH_PARTS.map((p) => (
          <button
            key={p.part}
            type="button"
            role="tab"
            aria-selected={active === p.part} tabIndex={active === p.part ? 0 : -1}
            className={`${styles.part} ${wish[p.part] ? styles.partChosen : ''}`}
            onClick={() => setActive(p.part)}
            aria-label={wish[p.part] ? `${p.label} (고름)` : p.label}
          >
            {wish[p.part] && <span className={styles.partCheck} aria-hidden="true">✓</span>}
            {p.label}
          </button>
        ))}
      </div>

      <section className={styles.dirCard} role="tabpanel" aria-label={part.label}>
        <b className={styles.dirTitle}>
          {part.label} <span>어떻게 보이고 싶나요?</span>
        </b>
        <div role="radiogroup" aria-label={`${part.label} 방향`} className={styles.pills}>
          {part.dirs.map(([code, label]) => (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={wish[part.part] === code}
              className={styles.pill}
              onClick={() => (wish[part.part] === code ? remove(part.part) : setWish((w) => ({ ...w, [part.part]: code })))}
            >
              {wish[part.part] === code && <span aria-hidden="true">✓ </span>}
              {label}
            </button>
          ))}
        </div>
        {wish[part.part] ? (
          <p className={styles.tip} aria-live="polite">
            <b>추천에 이렇게 반영해요</b>
            {wishTip(part.part, wish[part.part])}
          </p>
        ) : (
          <span className={styles.hint}>부위마다 하나만 고를 수 있어요</span>
        )}
      </section>

      {saveError && (
        <p id="wish-save-error" role="alert" className={styles.error}>
          코디 조건을 저장하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" size="medium" inactive={saving} onClick={onSkip}>
          건너뛰기
        </Button>
        <Button size="medium" loading={saving} aria-describedby={saveError ? "wish-save-error" : undefined} onClick={onApply}>
          적용하기
        </Button>
      </div>
    </>
  )
}
