import { candidateName, NEITHER, neitherLabel } from '../model/poll.js'
import { AvatarStage } from './AvatarStage.jsx'
import styles from './PollResult.module.css'

// 투표 결과: 결론 한 줄 → 후보 코디 카드(나란히, 착장 · 이름 · 득표 수) → '아쉬워요' 한 줄.
// 소유자 마감 화면 · 방문자 투표 뒤 화면 · 방문자 마감 화면이 함께 쓴다(result-sharing.md 4-1).
// 비율(%)은 보여 주지 않고 표 수만. 'AI 추천'(BEST)은 추천 결과 그대로 두고 투표 결과로 바꾸지 않는다.
// '최다 득표'와 '내 선택'은 따로 표시한다.

function ranked(poll) {
  const { counts, total } = poll.result
  const items = [
    ...poll.candidates.map((c) => ({ key: c.letter, name: candidateName(c.letter), n: counts[c.letter] ?? 0, cand: c })),
    { key: NEITHER, name: `‘${neitherLabel(poll.candidates.length)}’`, n: counts[NEITHER] ?? 0, cand: null },
  ]
  const max = total ? Math.max(...items.map((x) => x.n)) : 0
  const tops = total ? items.filter((x) => x.n === max).map((x) => x.key) : []
  return { items, tops, total }
}

// 결론 문장. 진행 중이면 '현재 … 앞서고 있어요', 마감이면 '… 가장 많은 표를 받았어요'.
function conclusion({ items, tops, total }, closed) {
  if (!total) return { title: '아직 받은 표가 없어요', sub: closed ? '투표가 마감될 때까지 표가 없었어요' : '첫 표가 들어오면 여기에 보여요' }
  const names = items.filter((x) => tops.includes(x.key)).map((x) => x.name)
  if (tops.length > 1) {
    const joined = `${names.slice(0, -1).join(', ')}와 ${names[names.length - 1]}`
    return { title: closed ? `${joined}가 공동 1위예요` : `현재 ${joined}가 같은 표예요` }
  }
  if (tops[0] === NEITHER) return { title: closed ? `${names[0]}가 가장 많았어요` : `현재 ${names[0]}가 가장 많아요` }
  return { title: closed ? `${names[0]}가 가장 많은 표를 받았어요` : `현재 ${names[0]}가 앞서고 있어요` }
}

export function PollResult({ poll, closed, myChoice = null, look }) {
  const r = ranked(poll)
  const head = conclusion(r, closed)
  const cands = r.items.filter((x) => x.cand)
  const none = r.items.find((x) => x.key === NEITHER)
  const topLabel = closed ? '최다 득표' : '앞서는 중'
  const stageHeight = cands.length === 3 ? 150 : 200

  return (
    <section className={styles.result} aria-label={closed ? '최종 결과' : '지금까지 결과'}>
      <div role="status" className={styles.head}>
        <b className={`${styles.title} ${r.total ? '' : styles.titleEmpty}`}>{head.title}</b>
        {head.sub && <span className={styles.sub}>{head.sub}</span>}
      </div>

      <ul className={styles.cards} style={{ gridTemplateColumns: `repeat(${cands.length}, minmax(0, 1fr))` }} aria-label="후보별 득표">
        {cands.map((x) => {
          const top = r.tops.includes(x.key)
          const mine = myChoice === x.key
          return (
            <li key={x.key} className={`${styles.card} ${top ? styles.cardTop : ''}`} aria-label={`${x.name} ${x.n}표${top ? `, ${topLabel}` : ''}${mine ? ', 내 선택' : ''}`}>
              {top && (
                <span className={styles.ribbon} aria-hidden="true">
                  {topLabel}
                </span>
              )}
              <div className={styles.stage}>
                <AvatarStage outfit={x.cand.outfit} garments={x.cand.garments} tryOn={look != null} look={look} width="100%" height={stageHeight} radius={8} frame light controls={false} alt="" />
                <span className={`${styles.letter} ${top ? styles.letterTop : ''}`}>{x.key}</span>
                {x.cand.best && <span className={styles.ai}>AI 추천</span>}
              </div>
              <span className={styles.name}>{x.name}</span>
              <b className={styles.votes}>{x.n}표</b>
              <span className={styles.tags}>{mine && <span className={styles.tagMine}>✓ 내 선택</span>}</span>
            </li>
          )
        })}
      </ul>

      <div className={`${styles.none} ${r.tops.includes(NEITHER) ? styles.noneTop : ''}`} aria-label={`${none.name} ${none.n}표`}>
        <span className={styles.noneName}>
          <span className={styles.noneIcon} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M8.5 15.5c1.8-1.4 5.2-1.4 7 0M9 9.5h.01M15 9.5h.01" />
            </svg>
          </span>
          {none.name.replace(/[‘’]/g, '')}
          {r.tops.includes(NEITHER) && <span className={styles.tagTop}>{topLabel}</span>}
          {myChoice === NEITHER && <span className={styles.tagMine}>✓ 내 선택</span>}
        </span>
        <b className={styles.votes}>{none.n}표</b>
      </div>
    </section>
  )
}
