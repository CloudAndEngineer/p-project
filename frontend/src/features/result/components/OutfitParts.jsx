import { GarmentPhotoSample } from '../../../shared/ui/GarmentPhotoSample.jsx'
import { useState } from 'react'
import { slotLabel } from '../../../shared/model/garments.js'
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

// 아바타 옆 카드: 챙기세요 · 피하는 게 좋아요. 묶음마다 최대 3개, 비면 회색 문구. 펼치기는 한 번에 하나(result-sharing.md 1장)
export function SideCards({ carry, avoid, open, onToggle }) {
  const groups = [
    { key: 'carry', title: '챙기세요', list: carry, empty: '챙길 것 없어요' },
    { key: 'avoid', title: '피하는 게 좋아요', list: avoid, empty: '오늘은 없어요' },
  ]
  return (
    <div className={styles.sideCards}>
      {groups.map((gr) => (
        <button
          key={gr.key}
          type="button"
          className={`${styles.sideCard} ${gr.list.length ? '' : styles.sideCardEmpty} ${open === gr.key ? styles.sideCardOn : ''}`}
          aria-expanded={gr.list.length ? open === gr.key : undefined}
          disabled={!gr.list.length}
          onClick={() => onToggle(open === gr.key ? null : gr.key)}
        >
          <b>{gr.title}</b>
          <span>{gr.list.length ? gr.list.map((x) => x.label).join(' · ') : gr.empty}</span>
        </button>
      ))}
    </div>
  )
}

// 펼친 카드: 아바타 아래 전체 폭. 챙기세요는 조건 + "옷장에 넣지 않아 아바타에 그리지 않아요", 피하는 게 좋아요는 이유 + 대신 고른 옷
export function SideCardDetail({ kind, carry, avoid }) {
  if (kind === 'carry') {
    return (
      <section className={styles.cardDetail} aria-label="챙기세요">
        {carry.map((c) => (
          <div key={c.code} className={styles.cardDetailRow}>
            <b>{c.label}</b>
            <span>{c.condition}</span>
          </div>
        ))}
        <span className={styles.cardDetailNote}>옷장에 넣지 않아 아바타에 그리지 않아요</span>
      </section>
    )
  }
  return (
    <section className={styles.cardDetail} aria-label="피하는 게 좋아요">
      {avoid.map((a) => (
        <div key={a.garmentId ?? a.label} className={styles.cardDetailRow}>
          <b>{a.label}</b>
          <span>
            {a.reason}
            {a.instead ? ` · 대신 ${a.instead}` : ''}
          </span>
        </div>
      ))}
    </section>
  )
}

// [왜 이 코디예요?] 펼침: 날씨 · 상황 · 보완 · 색 · 옷장 순 한 줄씩(result-sharing.md 2장). 숫자 점수는 보여 주지 않는다.
export function WhyPanel({ why }) {
  return (
    <ul className={styles.why}>
      {why.map((w, i) => (
        <li key={i}>
          <span className={styles.whyKind}>{w.kind}</span>
          {w.text}
        </li>
      ))}
    </ul>
  )
}
