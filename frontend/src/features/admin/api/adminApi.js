import { api } from '../../../shared/api/client.js'

// 관리자 A-1(PRD v5 7-7 · F-14 · 11-5). 서버가 이벤트 로그를 집계해 돌려준다.
// [초안] GET /admin/summary?period=today|7d|30d →
//   { period, from, to, eventCount, visitCount,
//     kpis: [{ key, label, define, target: string|null, unit: 'ratio'|'count', value: number|null, num, den,
//             stage: 'mvp'|'next', group: null|'candidate'|'watch'|'quality' }],  // group = 접어 둔 지표를 카드로 올리는 기준(PRD 11-4)
//     funnel: [{ key, label, entered, nextCount: number|null, nextRate: number|null, endedVisits: number|null }],  // nextCount = 이 단계에 온 사람 중 다음 단계에도 온 사람
//     loop: { value: number|null, num, den },  // 처음 한 바퀴 완료율
//     lastScreens: [{ screenId, visits, total, share }] }
export const adminApi = {
  summary: (period) => api.get(`/admin/summary?period=${encodeURIComponent(period)}`),
}
