import { useState } from 'react'
import { Button } from '../../../shared/ui/Button.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { addDays, daysBetween, dotDate, MAX_DAYS } from '../model/occasion.js'
import { isCity, PROVINCES, regionCode, regionShort, sameRegion, searchRegions, subsOf } from '../model/regions.js'
import styles from './input.module.css'

const DOW = ['일', '월', '화', '수', '목', '금', '토']

// 2-1 날짜 선택 시트. 오늘 ~ 1년 뒤만 고를 수 있고, 제목(연·월)을 누르면 연도·월 목록이 열린다.
// maxDays · subtitle: 쓰는 곳마다 고를 수 있는 날짜가 다르다(코디 준비: 1년, 투표 마감: poll.js POLL_MAX_DAYS)
export function CalendarSheet({ today, value, onPick, onClose, maxDays = MAX_DAYS, subtitle }) {
  const maxMonth = (addDays(today, maxDays).getFullYear() - today.getFullYear()) * 12 + addDays(today, maxDays).getMonth() - today.getMonth()
  const startMonth = value == null ? 0 : (addDays(today, value).getFullYear() - today.getFullYear()) * 12 + addDays(today, value).getMonth() - today.getMonth()
  const [monthOffset, setMonthOffset] = useState(startMonth)
  const [ymOpen, setYmOpen] = useState(false)
  const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1)
  const [ymYear, setYmYear] = useState(first.getFullYear())
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  return (
    <Sheet title="날짜 선택" subtitle={subtitle ?? `오늘부터 1년 뒤(${dotDate(addDays(today, maxDays))})까지 고를 수 있어요`} onClose={onClose} footer={<span className={styles.hint}>제목(연·월)을 누르면 연도와 월을 바로 고를 수 있어요</span>}>
      <div className={styles.calHead}>
        <button type="button" className={styles.calNav} aria-label="이전 달" disabled={monthOffset <= 0} onClick={() => setMonthOffset((m) => m - 1)}>
          ‹
        </button>
        <button
          type="button"
          className={styles.calTitle}
          aria-expanded={ymOpen}
          onClick={() => {
            setYmYear(first.getFullYear())
            setYmOpen((o) => !o)
          }}
        >
          {first.getFullYear()}년 {first.getMonth() + 1}월 {ymOpen ? '▴' : '▾'}
        </button>
        <button type="button" className={styles.calNav} aria-label="다음 달" disabled={monthOffset >= maxMonth} onClick={() => setMonthOffset((m) => m + 1)}>
          ›
        </button>
      </div>
      {ymOpen ? (
        <div className={styles.ym}>
          <div className={styles.ymList} role="group" aria-label="연도">
            {[today.getFullYear(), today.getFullYear() + 1].map((y) => (
              <button key={y} type="button" className={styles.ymItem} aria-pressed={ymYear === y} onClick={() => setYmYear(y)}>
                {y}년
              </button>
            ))}
          </div>
          <div className={styles.ymList} role="group" aria-label="월">
            {Array.from({ length: 12 }, (_, i) => {
              const m = (ymYear - today.getFullYear()) * 12 + i - today.getMonth()
              const ok = m >= 0 && m <= maxMonth
              return (
                <button
                  key={i}
                  type="button"
                  className={styles.ymItem}
                  disabled={!ok}
                  aria-pressed={m === monthOffset}
                  onClick={() => {
                    setMonthOffset(m)
                    setYmOpen(false)
                  }}
                >
                  {i + 1}월
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className={styles.calGrid}>
          {DOW.map((d) => (
            <span key={d} className={styles.calDow} aria-hidden="true">
              {d}
            </span>
          ))}
          {cells.map((n, i) => {
            if (!n) return <span key={`e${i}`} />
            const date = new Date(first.getFullYear(), first.getMonth(), n)
            const off = daysBetween(today, date)
            const ok = off >= 0 && off <= maxDays
            return (
              <button
                key={n}
                type="button"
                className={`${styles.calDay} ${off === 0 ? styles.calToday : ''}`}
                disabled={!ok}
                aria-pressed={value === off}
                aria-label={`${date.getMonth() + 1}월 ${n}일${off === 0 ? ' 오늘' : ''}`}
                onClick={() => onPick(off)}
              >
                {n}
              </button>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}

// 2-1S 지역 시트. 누르면 강조만 하고 [선택]으로 확정한다. 닫으면 확정하지 않은 지역은 버린다.
export function RegionSheet({ value, recent, onConfirm, onClose }) {
  const [pending, setPending] = useState(value)
  const [left, setLeft] = useState(value?.short ?? '경기')
  const [query, setQuery] = useState('')
  const results = searchRegions(query)
  const toggle = (r) => {
    setPending((p) => (sameRegion(p, r) ? null : r))
    setLeft(r.short)
    setQuery('')
  }
  const item = (r, label) => (
    <button key={regionCode(r)} type="button" className={styles.regionItem} aria-pressed={sameRegion(pending, r)} onClick={() => toggle(r)}>
      {label}
    </button>
  )

  return (
    <Sheet
      tall
      title="지역 선택"
      subtitle="특별시·광역시·특별자치시는 시 단위, 도·특별자치도는 시·군 단위"
      onClose={onClose}
      footer={
        <div className={styles.sheetFoot}>
          <span className={`${styles.pending} ${pending ? '' : styles.placeholder}`}>{pending ? regionCode(pending) : '지역을 눌러 고르세요'}</span>
          <Button size="small" inactive={!pending} onClick={() => onConfirm(pending)}>
            선택
          </Button>
        </div>
      }
    >
      <input className={styles.search} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="지역 검색 (예: 수원, 광주)" aria-label="지역 검색" />
      {query.trim() ? (
        <div className={styles.results} role="group" aria-label="검색 결과">
          {results.map((r) => item(r, regionShort(r)))}
          {!results.length && <span className={styles.cityNote}>결과가 없어요</span>}
        </div>
      ) : (
        <>
          {recent.length > 0 && (
            <div className={styles.section}>
              <span className={styles.hint}>최근 선택</span>
              <div className={styles.pills}>
                {recent.map((r) => (
                  <button key={regionCode(r)} type="button" className={styles.pill} aria-pressed={sameRegion(pending, r)} onClick={() => toggle(r)}>
                    {regionShort(r)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={styles.regionLists}>
            <div className={styles.regionLeft} role="group" aria-label="시·도">
              {PROVINCES.map(([short]) =>
                isCity(short) ? (
                  <button
                    key={short}
                    type="button"
                    className={`${styles.regionItem} ${left === short ? styles.regionItemActive : ''}`}
                    aria-pressed={sameRegion(pending, { short, sub: '' })}
                    onClick={() => toggle({ short, sub: '' })}
                  >
                    {short}
                  </button>
                ) : (
                  <button key={short} type="button" className={`${styles.regionItem} ${left === short ? styles.regionItemActive : ''}`} onClick={() => setLeft(short)}>
                    {short} ›
                  </button>
                ),
              )}
            </div>
            <div className={styles.regionRight} role="group" aria-label="시·군">
              {isCity(left) ? (
                <p className={styles.cityNote}>{left}은(는) 시 단위로 날씨를 반영해요. 왼쪽에서 누르면 바로 선택돼요.</p>
              ) : (
                subsOf(left).map((sub) => item({ short: left, sub }, sub))
              )}
            </div>
          </div>
        </>
      )}
    </Sheet>
  )
}
