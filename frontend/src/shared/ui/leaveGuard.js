import { useEffect } from 'react'

// 저장하지 않은 입력이 있는 화면에서 하단 탭으로 떠날 때 묻는다(TabBar가 공통 확인 모달을 연다).
// 화면은 입력이 있을 때만 문구 묶음을 넘기고, 없으면 null(확인 없이 바로 이동).
// 문구 묶음은 모듈 상수로 두어 렌더마다 바뀌지 않게 한다.
//   { title, body, stay: 머무르기 버튼, leave: 나가기 버튼 }
let current = null

export function useLeaveGuard(guard) {
  useEffect(() => {
    if (!guard) return undefined
    current = guard
    return () => {
      if (current === guard) current = null
    }
  }, [guard])
}

export const activeLeaveGuard = () => current

export const LEAVE_REGISTER = { title: '옷 등록을 그만할까요?', body: '지금 나가면 등록 중인 옷이 저장되지 않아요.', stay: '계속 등록하기', leave: '저장 없이 나가기' }
export const LEAVE_COORDI = { title: '코디 조건 고르기를 그만할까요?', body: '지금 나가면 고른 조건이 저장되지 않아요.', stay: '계속 고르기', leave: '저장 없이 나가기' }
export const LEAVE_AVATAR = { title: '아바타 수정을 그만할까요?', body: '지금 나가면 바꾼 내용이 저장되지 않아요.', stay: '계속 수정하기', leave: '저장 없이 나가기' }
