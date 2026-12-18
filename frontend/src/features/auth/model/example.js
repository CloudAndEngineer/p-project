// 첫 화면 · 결과 예시(PRD v5 7-0 "처음 한 바퀴를 줄이는 장치" 01)에 쓰는 예시 옷장 코디. 서버를 부르지 않는 읽기 전용 상수다.
// items는 결과 화면 "입은 옷" 카드 모양(이름 · 종류 · 칸 · 색, 예시 사진은 기본 샘플)이다.
// 착장 조각은 렌더러 템플릿 모양({ kind, color, ... }, shared/model/garments.js templateOf)과 같다.
// 코디 3개는 아래 예시 옷장 7벌로 실제 추천 계산(Engine, 데이트·소개팅 · 하루 평균 12° · 맑음)을 돌린 결과 그대로다(78 · 75.5 · 73.5점,
//   옷 등록 순서를 바꿔도 같음). 칩 · 이유 · 피할 것도 계산이 만든 문장이다.
// 예시 옷장: 아이보리 긴팔 이너 · 트위드 미니스커트(짧은 스커트) · 트위드 크롭 재킷(자켓) · 아이보리 롱부츠 /
//   베이지 면바지 · 연회색 카디건 · 흰 스니커즈 (롱부츠는 BEST에만 나온다)
// photo: 코디를 입은 예시 실사 사진(src/assets/examples, 고정). BEST는 2026-12-17에 만든 트위드 사진 그대로이고,
//   다른 코디 1 · 2는 그 사진에서 바뀐 옷만 FASHN tryon-max로 갈아입혀 만들었다(2026-12-18). 화면에서는 FASHN을 부르지 않는다.
import best from '../../../assets/examples/example-best.webp'
import second from '../../../assets/examples/example-2.webp'
import third from '../../../assets/examples/example-3.webp'

// 결과 화면 제목 · 조건 칩과 같은 모양(ResultHeading)
export const EXAMPLE_TITLE = '데이트·소개팅에 입을 코디'
export const EXAMPLE_CHIPS = [
  { key: 'temp', icon: 'temp', text: '12°C · 맑음' },
  { key: 'source', text: '예보', muted: true },
]

// 세 코디의 이유 문장이 같다(계산 결과)
const WHY = [
  { kind: '날씨', text: '하루 평균 12° → 긴팔 + 가벼운 겉옷' },
  { kind: '상황', text: '데이트·소개팅 → 깔끔해 보이는 조합으로' },
  { kind: '색', text: '무채색끼리 맞춰 차분하게' },
  { kind: '옷장', text: '내 옷 7벌 중에서 골랐어요' },
]

export const EXAMPLE_FITS = [
  {
    key: 'best',
    label: 'BEST',
    photo: best,
    outfit: {
      top: { kind: 'longtee', color: '#EDE6D6' },
      bottom: { kind: 'skirt', color: '#EDE6D6', length: 'knee' },
      shoes: { kind: 'boots', color: '#EDE6D6' },
      outer: { kind: 'jacket', color: '#EDE6D6' },
    },
    items: [
      { garmentId: 'ex-1', name: '트위드 크롭 재킷', type: 'JACKET', slot: 'OUTER', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-2', name: '아이보리 긴팔 이너', type: 'LONGTEE', slot: 'TOP', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-3', name: '트위드 미니스커트', type: 'SHORT_SKIRT', slot: 'BOTTOM', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-4', name: '아이보리 롱부츠', type: 'BOOTS', slot: 'SHOES', colorHex: '#EDE6D6', entry: 'QUICK' },
    ],
    reasons: ['12° · 가벼운 겉옷', '데이트·소개팅 · 깔끔하게', '무채색끼리'],
    why: WHY,
  },
  {
    key: 'second',
    label: '다른 코디 1',
    photo: second,
    outfit: {
      top: { kind: 'longtee', color: '#EDE6D6' },
      bottom: { kind: 'straight', color: '#C9B99A' },
      shoes: { kind: 'sneaker', color: '#F4F2EC' },
      outer: { kind: 'jacket', color: '#EDE6D6' },
    },
    items: [
      { garmentId: 'ex-5', name: '트위드 크롭 재킷', type: 'JACKET', slot: 'OUTER', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-6', name: '아이보리 긴팔 이너', type: 'LONGTEE', slot: 'TOP', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-7', name: '베이지 면바지', type: 'COTTON', slot: 'BOTTOM', colorHex: '#C9B99A', entry: 'QUICK' },
      { garmentId: 'ex-8', name: '흰 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#F4F2EC', entry: 'QUICK' },
    ],
    reasons: ['12° · 가벼운 겉옷', '데이트·소개팅 · 깔끔하게', '무채색끼리'],
    why: WHY,
  },
  {
    key: 'third',
    label: '다른 코디 2',
    photo: third,
    outfit: {
      top: { kind: 'longtee', color: '#EDE6D6' },
      bottom: { kind: 'skirt', color: '#EDE6D6', length: 'knee' },
      shoes: { kind: 'sneaker', color: '#F4F2EC' },
      outer: { kind: 'jacket', color: '#C9C8C4' },
    },
    items: [
      { garmentId: 'ex-9', name: '연회색 카디건', type: 'CARDIGAN', slot: 'OUTER', colorHex: '#C9C8C4', entry: 'QUICK' },
      { garmentId: 'ex-10', name: '아이보리 긴팔 이너', type: 'LONGTEE', slot: 'TOP', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-11', name: '트위드 미니스커트', type: 'SHORT_SKIRT', slot: 'BOTTOM', colorHex: '#EDE6D6', entry: 'QUICK' },
      { garmentId: 'ex-12', name: '흰 스니커즈', type: 'SNEAKERS', slot: 'SHOES', colorHex: '#F4F2EC', entry: 'QUICK' },
    ],
    reasons: ['12° · 가벼운 겉옷', '데이트·소개팅 · 깔끔하게', '무채색끼리'],
    why: WHY,
  },
]

export const EXAMPLE_AVOID = ['큰 로고 · 신경 안 쓴 차림']
