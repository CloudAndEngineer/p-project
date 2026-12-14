// 첫 화면 · 결과 예시(PRD v5 7-0 "빠른 한 바퀴 장치" 01)에 쓰는 예시 옷장 코디. 서버를 부르지 않는 읽기 전용 상수다.
// 착장 조각은 렌더러 템플릿 모양({ kind, color, ... }, shared/model/garments.js templateOf)과 같다.
export const EXAMPLE_WEATHER = { text: '12°C · 맑음', source: '예보' }
export const EXAMPLE_SITUATION = '일상'

export const EXAMPLE_FITS = [
  {
    key: 'best',
    label: 'BEST',
    outfit: {
      top: { kind: 'knit', color: '#D9C7A7' },
      bottom: { kind: 'straight', color: '#3F4146' },
      shoes: { kind: 'loafer', color: '#5A3B28' },
      outer: null,
    },
    items: ['베이지 니트', '차콜 슬랙스', '브라운 로퍼'],
    reasons: ['12°C · 한 겹이면 충분', '베이지 + 차콜 무난한 조합', '일상 격식에 맞음'],
  },
  {
    key: 'second',
    label: '코디 2',
    outfit: {
      top: { kind: 'shirt', color: '#F3F1EA' },
      bottom: { kind: 'straight', color: '#4E6C93', denim: true },
      shoes: { kind: 'sneaker', color: '#F1EFEA' },
      outer: { kind: 'jacket', color: '#2F3A55' },
    },
    items: ['흰 셔츠', '데님 팬츠', '네이비 재킷', '흰 스니커즈'],
    reasons: ['아침저녁 쌀쌀해 재킷 한 겹', '흰색 + 네이비 깔끔한 조합'],
  },
  {
    key: 'third',
    label: '코디 3',
    outfit: {
      top: { kind: 'longtee', color: '#9A9C9E' },
      bottom: { kind: 'wide', color: '#2B2B2B' },
      shoes: { kind: 'sneaker', color: '#2B2B2B' },
      outer: null,
    },
    items: ['회색 맨투맨', '검정 와이드 팬츠', '검정 스니커즈'],
    reasons: ['편하게 움직이기 좋음', '무채색 톤 맞춤'],
  },
]

export const EXAMPLE_BRING = ['얇은 목도리']
export const EXAMPLE_AVOID = ['반팔 티만 입기']
