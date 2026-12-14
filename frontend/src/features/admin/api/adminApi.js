import { api } from '../../../shared/api/client.js'

// 관리자 A-1(PRD v5 7-7 · F-14 · 11-5). 서버가 이벤트 로그를 집계해 돌려준다.
// [초안] GET /admin/summary?period=today|7d|30d →
//   { period, from, to, eventCount, visitCount,
//     kpis: [{ key, label, define, target, unit: 'ratio'|'count', value: number|null, num, den }],
//     funnel: [{ key, label, entered, nextRate: number|null, endedVisits: number|null }],
//     lastScreens: [{ screenId, visits, share }] }
export const adminApi = {
  summary: (period) => api.get(`/admin/summary?period=${encodeURIComponent(period)}`),
}
