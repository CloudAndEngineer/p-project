// 상황 칩. 코디 준비(session)와 결과 · 투표(result)가 함께 쓴다.
// 디자인 시안 "FitMe 코디 준비"(2026-12-11)의 6개를 따른다. 코드값은 서버 상황표가 생기면 맞춘다.
export const SITUATIONS = [
  { code: 'DAILY', label: '일상' },
  { code: 'DATE', label: '데이트·소개팅' },
  { code: 'PRESENTATION_INTERVIEW', label: '발표·면접' },
  { code: 'TRAVEL_FESTIVAL', label: '여행·축제' },
  { code: 'EXERCISE', label: '운동' },
  { code: 'CEREMONY', label: '하객·행사', guide: '결혼식, 돌잔치, 기념식 등 단정한 자리 기준' },
]
export const DEFAULT_SITUATION = 'DAILY'
export const situationLabel = (code) => SITUATIONS.find((s) => s.code === code)?.label ?? '일상'
