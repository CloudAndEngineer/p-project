// 사진 한 장의 확인 상태. idle · busy · retry(확인 도구 다시 받는 중) · ok · accepted(품질 문제가 있지만 이대로 쓰기)
// · issue(품질 문제) · timeout · fail · model(도구 내려받기 실패) · exhausted(5번 실패: 사진 없이 진행)
export const MAX_ATTEMPTS = 5
export const IDLE_SCAN = { status: 'idle', fails: 0 }
export const isScanning = (scan) => scan.status === 'busy' || scan.status === 'retry'
// 아바타를 만들 때 참조로 보낼 수 있다
export const canUsePhoto = (scan) => scan.status === 'ok' || scan.status === 'accepted'
