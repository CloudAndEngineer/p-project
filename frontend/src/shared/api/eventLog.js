// 화면 이벤트 로그. 프로젝트에 기존 로그 수집이 없어 한 곳(logEvent)으로만 남긴다.
// 지금은 브라우저 안(localStorage 'fitme-event-log', 최근 200개)과 개발 콘솔에만 쌓는다.
// 서버 수집 API가 생기면 이 함수 안에서 보내기만 바꾸면 된다. 개인 정보(이메일 · 사진)는 넣지 않는다.
//
// 이름 규칙: 화면_동작(값...). 예) quick_check('KNIT', 'on') → "quick_check(KNIT, on)"
const KEY = 'fitme-event-log'
const MAX = 200

export function logEvent(name, ...args) {
  const entry = { name, args, text: `${name}(${args.join(', ')})`, at: new Date().toISOString() }
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    list.push(entry)
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)))
  } catch {
    // 저장소가 꽉 차거나 막혀도 화면 동작은 계속한다
  }
  if (import.meta.env.DEV) console.info('[event]', entry.text)
  return entry
}

export const readEventLog = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}
