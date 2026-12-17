// 홈과 투표 목록이 같이 쓰는 규칙: 마감된 투표 중 최근 CLOSED_POLL_DAYS일 안의 것만, 최근 것부터.
export const CLOSED_POLL_DAYS = 7

export const dayText = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`
}

export function closedPollsOf(items, now) {
  return (items ?? [])
    .filter((s) => s.poll?.status === 'CLOSED')
    .map((s) => ({ ...s, closedAt: s.poll.closedAt ?? s.poll.closesAt }))
    .filter((s) => now - Date.parse(s.closedAt) <= CLOSED_POLL_DAYS * 86400000)
    .sort((a, b) => Date.parse(b.closedAt) - Date.parse(a.closedAt))
}
