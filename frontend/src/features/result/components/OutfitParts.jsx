import { slotLabel } from '../../../shared/model/garments.js'
import { garmentText } from '../model/poll.js'
import styles from './result.module.css'

// 옷 사진이 없을 때(빠르게 넣은 옷) 그리는 템플릿 그림. 자리마다 단순한 실루엣에 옷 색을 칠한다.
const SHAPES = {
  TOP: 'M14 10 L24 6 Q32 11 40 6 L50 10 L58 22 L50 27 L47 22 L47 56 L17 56 L17 22 L14 27 L6 22 Z',
  OUTER: 'M14 8 L25 5 L32 14 L39 5 L50 8 L58 22 L58 58 L41 58 L41 20 L32 30 L23 20 L23 58 L6 58 L6 22 Z',
  BOTTOM: 'M18 6 L46 6 L49 58 L36 58 L32 22 L28 58 L15 58 Z',
  ONEPIECE: 'M24 4 L40 4 L42 18 L52 58 L12 58 L22 18 Z',
  SHOES: 'M8 36 L26 36 L30 42 L56 46 Q58 54 52 54 L10 54 Q6 54 8 46 Z',
}
export function PieceArt({ slot, color, size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d={SHAPES[slot] ?? SHAPES.TOP} fill={color ?? '#9A9A98'} stroke="rgba(0,0,0,0.18)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}

const bought = (g) => g.candidate?.decision === 'BOUGHT'

// 입은 옷 사진 카드(상의 또는 원피스 · 하의 · 아우터 · 신발). 잘라 낸 사진, 빠르게 넣은 옷은 템플릿 그림. 탭하면 이번엔 빼기.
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
            <span className={styles.photoBox}>{g.imageUrl ? <img src={g.imageUrl} alt="" /> : <PieceArt slot={g.slot} color={g.colorHex} />}</span>
            <span className={styles.photoSlot}>{slotLabel(g.slot)}</span>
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
