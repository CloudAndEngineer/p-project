// 첫 화면 · 결과 예시(PRD v5 7-0 "빠른 한 바퀴 장치" 01)에 쓰는 예시 옷장 코디. 서버를 부르지 않는 읽기 전용 상수다.
// items는 결과 화면 "입은 옷" 카드 모양(이름 · 종류 · 칸 · 색, 예시 사진은 기본 샘플)이다.
// 착장 조각은 렌더러 템플릿 모양({ kind, color, ... }, shared/model/garments.js templateOf)과 같다.
// photo: 코디를 입은 예시 실사 사진(src/assets/examples). 예시는 고정이라 프런트에 두고, 가상 피팅(FASHN)을 부르지 않는다.
import best from '../../../assets/examples/example-best.webp'
import second from '../../../assets/examples/example-2.webp'
import third from '../../../assets/examples/example-3.webp'

export const EXAMPLE_WEATHER = { text: '12°C · 맑음', source: '예보' }
export const EXAMPLE_SITUATION = '일상'

export const EXAMPLE_FITS = [
  {
    key: 'best',
    label: 'BEST',
    photo: best,
    outfit: {
      top: { kind: 'tee', color: '#F7F4EE' },
      bottom: { kind: 'skirt', color: '#EDE5D8' },
      shoes: { kind: 'boots', color: '#EAE3D6' },
      outer: { kind: 'jacket', color: '#EDE5D8' },
    },
    items: [
      { garmentId: 'ex-1', name: '아이보리 이너 티', type: 'TEE', slot: 'TOP', colorHex: '#F7F4EE', entry: 'QUICK' },
      { garmentId: 'ex-2', name: '트위드 미니스커트', type: 'SKIRT', slot: 'BOTTOM', colorHex: '#EDE5D8', entry: 'QUICK' },
      { garmentId: 'ex-3', name: '트위드 크롭 재킷', type: 'JACKET', slot: 'OUTER', colorHex: '#EDE5D8', entry: 'QUICK' },
      { garmentId: 'ex-4', name: '아이보리 롱부츠', type: 'BOOTS', slot: 'SHOES', colorHex: '#EAE3D6', entry: 'QUICK' },
    ],
    reasons: ['12°C · 재킷 한 겹이면 충분', '아이보리 톤온톤 조합', '일상 격식에 맞음'],
  },
  {
    key: 'second',
    label: '코디 2',
    photo: second,
    outfit: {
      top: { kind: 'tee', color: '#F5F5F3' },
      bottom: { kind: 'straight', color: '#4E6C93', denim: true },
      shoes: { kind: 'sneaker', color: '#F1EFEA' },
      outer: { kind: 'jacket', color: '#1F1F21' },
    },
    items: [
      { garmentId: 'ex-5', name: '흰 반팔 티', type: 'TEE', slot: 'TOP', colorHex: '#F5F5F3', entry: 'QUICK' },
      { garmentId: 'ex-6', name: '데님 팬츠', type: 'DENIM', slot: 'BOTTOM', colorHex: '#4E6C93', entry: 'QUICK' },
      { garmentId: 'ex-7', name: '검정 블루종', type: 'JACKET', slot: 'OUTER', colorHex: '#1F1F21', entry: 'QUICK' },
      { garmentId: 'ex-8', name: '흰 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#F1EFEA', entry: 'QUICK' },
    ],
    reasons: ['아침저녁 쌀쌀해 재킷 한 겹', '흑백 + 데님 깔끔한 조합'],
  },
  {
    key: 'third',
    label: '코디 3',
    photo: third,
    outfit: {
      top: { kind: 'longtee', color: '#F4F2EC' },
      bottom: { kind: 'shorts', color: '#7F9CC2', denim: true },
      shoes: { kind: 'sneaker', color: '#F1EFEA' },
      outer: null,
    },
    items: [
      { garmentId: 'ex-9', name: '아이보리 맨투맨', type: 'LONGTEE', slot: 'TOP', colorHex: '#F4F2EC', entry: 'QUICK' },
      { garmentId: 'ex-10', name: '연청 데님 반바지', type: 'SHORTS', slot: 'BOTTOM', colorHex: '#7F9CC2', entry: 'QUICK' },
      { garmentId: 'ex-11', name: '흰 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#F1EFEA', entry: 'QUICK' },
    ],
    reasons: ['편하게 움직이기 좋음', '흰색 + 연청 밝은 톤'],
  },
]

export const EXAMPLE_BRING = ['얇은 목도리']
export const EXAMPLE_AVOID = ['반팔 티만 입기']

