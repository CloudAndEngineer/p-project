import { GarmentPhotoSample } from '../../../shared/ui/GarmentPhotoSample.jsx'
import { useState } from 'react'
import { slotLabel } from '../../../shared/model/garments.js'
import { dayAverage, isRainDay, rainText, weatherCase } from '../../../shared/model/weather.js'
import { garmentText } from '../model/poll.js'
import styles from './result.module.css'

function GarmentPhoto({ garment }) {
  const url = garment.imageUrl
  const [failedUrl, setFailedUrl] = useState(null)
  return (
    <span className={styles.photoBox}>
      {url && url !== failedUrl
        ? <img src={url} alt="" onError={() => setFailedUrl(url)} />
        : !url && garment.entry === 'QUICK'
          ? <GarmentPhotoSample type={garment.type} slot={garment.slot} color={garment.colorHex} />
          : <span className={styles.photoMissing}>{url ? '사진을 불러올 수 없어요' : '등록된 사진 없음'}</span>}
    </span>
  )
}

const bought = (g) => g.candidate?.decision === 'BOUGHT'

// 입은 옷 사진 카드(상의 또는 원피스 · 하의 · 아우터 · 신발). 등록한 옷 사진을 보여 준다. 탭하면 이번엔 빼기.
// result-sharing.md 1장 · 3장
export function PhotoCards({ items, picked, onPick }) {
  const order = ['TOP', 'ONEPIECE', 'BOTTOM', 'OUTER', 'SHOES']
  const sorted = [...items].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))
  return (
    <ul className={styles.photoCards} aria-label="입은 옷">
      {sorted.map((g) => (
        <li key={g.garmentId}>
          <button
            type="button"
            className={`${styles.photoCard} ${picked === g.garmentId ? styles.photoCardOn : ''}`}
            aria-pressed={picked === g.garmentId}
            aria-label={`${slotLabel(g.slot)} ${garmentText(g)}${bought(g) ? ', 산 옷' : ''}`}
            onClick={() => onPick(picked === g.garmentId ? null : g.garmentId)}
          >
            <GarmentPhoto garment={g} />
            <span className={styles.photoName}>{garmentText(g)}</span>
            {bought(g) && <span className={styles.boughtTag}>산 옷</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

// 같은 이유가 여러 칸에 반복되면 한 번만(예: 목도리 · 장갑 모두 "평년 최저 -4.8°")
const uniq = (list) => [...new Set(list.filter(Boolean))]

const CARRY_ICON = {
  SCARF: <path d="M7 3h10v6a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V3ZM10 12v9l2-1.5 2 1.5v-9" />,
  GLOVES: <path d="M8 21v-5l-2.5-3.5a1.5 1.5 0 0 1 2.4-1.8L9 12V5.5a1.5 1.5 0 0 1 3 0V10V4a1.5 1.5 0 0 1 3 0v6-4.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5H8Z" />,
  UMBRELLA: <path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9ZM12 12v7a2 2 0 0 1-4 0" />,
  RAIN_BOOTS: <path d="M7 3h7v11l5 2.5V21H7V3Z" />,
}
function CarryIcon({ code }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {CARRY_ICON[code] ?? <circle cx="12" cy="12" r="4" />}
    </svg>
  )
}


// 카드 머리 아이콘: 추위는 온도계(눈 · 결빙을 뜻하지 않게), 비는 우산
function GroupIcon({ name }) {
  const paths = {
    cold: <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0ZM12 10v7" />,
    rain: <path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9ZM12 12v7a2 2 0 0 1-4 0" />,
    plus: <path d="M12 5v14M5 12h14" />,
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

// 챙기세요: 눈 · 비 오는 날만 우산(· 장화) 카드("비 소식이 있어요" / "눈 소식이 있어요").
// 피하는 게 좋아요: 항목 칩 + 이유. 빈 카드는 숨기고, 둘 다 비면 그리지 않는다.
export function CarryAvoid({ carry = [], avoid = [], weather = null }) {
  // 추위 준비물(목도리 · 장갑)은 보여 주지 않는다. 기온은 제목 아래 칩과 [왜 이 코디예요?]에 있다.
  // 눈 · 비 오는 날만 우산(· 장화) 카드를 보인다.
  const rain = carry.filter((c) => c.code === 'UMBRELLA' || c.code === 'RAIN_BOOTS')
  const snow = (weather?.snowfallCm ?? 0) > 0
  const groups = [
    rain.length && {
      key: 'rain',
      tone: styles.carryRain,
      icon: 'rain',
      title: snow ? '눈 소식이 있어요' : '비 소식이 있어요',
      lead: uniq(rain.map((c) => c.condition)).join(' · '),
      items: rain,
    },
  ].filter(Boolean)
  if (!groups.length && !avoid.length) return null
  return (
    <div className={styles.tipCards}>
      {groups.map((g) => (
        <section key={g.key} className={`${styles.carryCard} ${g.tone}`} aria-label={`${g.title} · 챙기세요`}>
          <div className={styles.carryHead}>
            <span className={styles.carryBadge} aria-hidden="true">
              <GroupIcon name={g.icon} />
            </span>
            <span className={styles.carryTitles}>
              <b>{g.title}</b>
              {g.lead && <span className={styles.carryLead}>{g.lead}</span>}
            </span>
          </div>
          <ul className={styles.carryItems}>
            {g.items.map((c) => (
              <li key={c.code}>
                <CarryIcon code={c.code} />
                {c.label}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {avoid.length > 0 && (
        <section className={`${styles.tipCard} ${styles.tipAvoid}`} aria-label="피하는 게 좋아요">
          <b className={styles.tipTitle}>
            <span aria-hidden="true">−</span> 피하는 게 좋아요
          </b>
          <ul className={styles.tipItems}>
            {avoid.map((a) => <li key={a.garmentId ?? a.label}>{a.label}</li>)}
          </ul>
          {uniq(avoid.map((a) => [a.reason, a.instead ? `대신 ${a.instead}` : ''].filter(Boolean).join(' · '))).map((t) => (
            <span key={t} className={styles.tipWhy}>{t}</span>
          ))}
        </section>
      )}
    </div>
  )
}

const split = (text) => {
  const [cond, ...rest] = String(text ?? '').split(' → ')
  return { cond: cond.trim(), result: rest.join(' → ').trim() }
}
const slotItem = (fit, slots) => fit.items.find((g) => slots.includes(g.slot))

// 하루 평균 기온 구간(Engine.band · mockGarments와 같은 기준). 겉옷이 꼭 필요한지도 함께.
function bandOf(avg) {
  if (avg >= 23) return { text: '얇게 입는 날', required: false }
  if (avg >= 17) return { text: '긴팔 한 겹이면 되는 날', required: false }
  if (avg >= 10) return { text: '가벼운 겉옷이 필요한 날', required: true }
  if (avg >= 4) return { text: '코트 · 니트가 필요한 날', required: true }
  return { text: '두꺼운 겉옷이 필요한 날', required: true }
}

// 날씨 한 줄. 펼침과 접힘에 같은 말을 쓴다(2026-12-17 짧게). 비 소식이면 뺀 신발을 덧붙인다.
function weatherLine(w, fit) {
  if (!w || weatherCase(w) === 'C') {
    const layers = w?.layers
    if (!layers) return null
    const text = `지역 없이 ${w.season ? `${w.season} ` : ''}계절 기준, ${layers}단 겹쳐 입기`
    return { short: `${w.season ?? '계절'} 기준`, text }
  }
  const avg = dayAverage(w)
  if (avg == null) return null
  const band = bandOf(avg)
  const outer = slotItem(fit, ['OUTER'])
  const outerText = outer && band.required ? ` · 겉옷 ${garmentText(outer)}` : ''
  const rainNote = isRainDay(w) ? ` · ${rainText(w)} 소식이라 흰 신발·스웨이드 뺌` : ''
  return { short: band.text, text: `하루 평균 ${Math.round(avg)}°, ${band.text}${outerText}${rainNote}` }
}

// [왜 이 코디예요?] 줄. 접힌 한 줄(short)과 펼친 줄(text)을 같이 만든다. 날씨 · 상황 · 원하는 핏만 쓴다.
// 체형 줄은 체형 기본 규칙(B안 내부 결정, recommendation.md 5-3)이 실제로 맞거나 피했을 때만 보인다(백엔드 why kind '체형').
export function whyRows(why, fit, weather = null, hasWish = false) {
  const byKind = (kind) => why.filter((w) => w.kind === kind)
  const rows = []
  const wl = weatherLine(weather, fit)
  const weatherText = wl?.text ?? byKind('날씨')[0]?.text
  if (weatherText) rows.push({ key: 'weather', label: '날씨', text: weatherText, short: wl?.short ?? weatherText })
  const situation = byKind('상황')[0]
  if (situation) {
    const { cond, result } = split(situation.text)
    const names = [slotItem(fit, ['TOP', 'ONEPIECE']), slotItem(fit, ['BOTTOM'])].filter(Boolean).map(garmentText)
    rows.push({ key: 'situation', label: '상황', text: result && names.length ? `${cond} 자리 · ${names.join(' · ')}` : situation.text, short: `${cond} 자리` })
  }
  const wishes = byKind('보완')
  if (wishes.length) {
    wishes.forEach((w, i) => {
      const { cond, result } = split(w.text)
      rows.push({ key: `wish-${i}`, label: '원하는 핏', text: result ? `${cond} · ${result}` : w.text, short: cond })
    })
  } else if (hasWish) {
    rows.push({ key: 'wish', label: '원하는 핏', text: '고른 핏에 맞는 옷이 이 코디에는 없어요', short: '맞는 옷 없음' })
  }
  const body = byKind('체형')[0]
  if (body) rows.push({ key: 'body', label: '체형', text: body.text, short: body.text })
  return rows
}

export function WhyPanel({ why, fit, weather = null, hasWish = false }) {
  const rows = whyRows(why, fit, weather, hasWish)
  return (
    <div className={styles.whyPanel}>
      <ol className={styles.whyList}>
        {rows.map((r) => (
          <li key={r.key} className={styles.whyItem}>
            <span className={styles.whyTag}>{r.label}</span>
            <p>{r.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
