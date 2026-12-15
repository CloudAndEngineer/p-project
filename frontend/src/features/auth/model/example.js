// 첫 화면 · 결과 예시(PRD v5 7-0 "빠른 한 바퀴 장치" 01)에 쓰는 예시 옷장 코디. 서버를 부르지 않는 읽기 전용 상수다.
// items는 결과 화면 "입은 옷" 카드 모양(이름 · 종류 · 칸 · 색, 예시 사진은 기본 샘플)이다.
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
    items: [
      { garmentId: 'ex-1', name: '베이지 니트', type: 'KNIT', slot: 'TOP', colorHex: '#D9C7A7', entry: 'QUICK' },
      { garmentId: 'ex-2', name: '차콜 슬랙스', type: 'SLACKS', slot: 'BOTTOM', colorHex: '#3F4146', entry: 'QUICK' },
      { garmentId: 'ex-3', name: '브라운 로퍼', type: 'LOAFERS', slot: 'SHOES', colorHex: '#5A3B28', entry: 'QUICK' },
    ],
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
    items: [
      { garmentId: 'ex-4', name: '흰 셔츠', type: 'SHIRT', slot: 'TOP', colorHex: '#F3F1EA', entry: 'QUICK' },
      { garmentId: 'ex-5', name: '데님 팬츠', type: 'DENIM', slot: 'BOTTOM', colorHex: '#4E6C93', entry: 'QUICK' },
      { garmentId: 'ex-6', name: '네이비 재킷', type: 'JACKET', slot: 'OUTER', colorHex: '#2F3A55', entry: 'QUICK' },
      { garmentId: 'ex-7', name: '흰 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#F1EFEA', entry: 'QUICK' },
    ],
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
    items: [
      { garmentId: 'ex-8', name: '회색 맨투맨', type: 'LONGTEE', slot: 'TOP', colorHex: '#9A9C9E', entry: 'QUICK' },
      { garmentId: 'ex-9', name: '검정 와이드 팬츠', type: 'SLACKS', slot: 'BOTTOM', colorHex: '#2B2B2B', entry: 'QUICK' },
      { garmentId: 'ex-10', name: '검정 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#2B2B2B', entry: 'QUICK' },
    ],
    reasons: ['편하게 움직이기 좋음', '무채색 톤 맞춤'],
  },
]

export const EXAMPLE_BRING = ['얇은 목도리']
export const EXAMPLE_AVOID = ['반팔 티만 입기']

// 실사 예시: 코디의 옷을 같은 종류 · 색의 참고 이미지로 기본 모델에게 입힌다(첫 화면 · 결과 예시가 같은 사진을 함께 쓴다)
export const exampleReferences = (fit) => fit.items.map(({ type, slot, colorHex }) => ({ type, slot, color: colorHex }))
