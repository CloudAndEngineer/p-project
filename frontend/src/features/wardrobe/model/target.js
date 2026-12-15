// 옷의 주인: 내 옷(mine) · 갖고 싶은 옷(wish, 아직 안 산 옷). 옷장 목록 탭 · 가짜 API 출처 코드와 짝을 이룬다.
// 가짜 API는 갖고 싶은 옷을 예전 구매 후보 출처(CANDIDATE)로 둔다.
export const TARGETS = [
  { code: 'mine', label: '내 옷', save: '옷장에 넣기', tab: 'mine', source: 'OWNED' },
  { code: 'wish', label: '갖고 싶은 옷', save: '갖고 싶은 옷에 넣기', tab: 'wish', source: 'CANDIDATE' },
]
export const targetOf = (code) => TARGETS.find((t) => t.code === code) ?? TARGETS[0]
