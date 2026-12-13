// 저장할 곳: 내 옷(이미 가진 옷) · 구매 후보(살지 고민 중인 옷). 옷장 목록 탭 코드와 짝을 이룬다.
export const TARGETS = [
  { code: 'mine', label: '내 옷', sub: '이미 가지고 있는 옷', save: '내 옷장에 저장', done: '내 옷장에 저장했어요', list: '내 옷 목록 보기', tab: 'OWNED' },
  { code: 'wish', label: '구매 후보', sub: '살지 고민 중인 옷', save: '구매 후보로 저장', done: '구매 후보로 저장했어요', list: '구매 후보 목록 보기', tab: 'CANDIDATE' },
]
export const targetOf = (code) => TARGETS.find((t) => t.code === code)
