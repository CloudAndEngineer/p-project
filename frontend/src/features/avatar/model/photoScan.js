// 사진 한 장의 분석 상태. idle · busy · retry(분석 도구 다시 받는 중) · ok · accepted(품질 문제가 있지만 이대로 쓰기)
// · issue(품질 문제) · timeout · fail · model(도구 내려받기 실패) · exhausted(5번 실패: 사진 없이 진행)
export const MAX_ATTEMPTS = 5
export const IDLE_SCAN = { status: 'idle', fails: 0 }
export const isScanning = (scan) => scan.status === 'busy' || scan.status === 'retry'
// 이 사진의 분석값을 칩에 넣었고, 동의하면 참고 사진으로도 보낼 수 있다
export const canUsePhoto = (scan) => scan.status === 'ok' || scan.status === 'accepted'
