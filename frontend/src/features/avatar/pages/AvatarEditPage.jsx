import { Navigate } from 'react-router-dom'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import AvatarCreatePage from './AvatarCreatePage.jsx'

// 아바타 다시 만들기(H2 → 1-1): 처음 만들 때처럼 빈 첫 화면부터 시작한다. [저장하고 나가기]로 남긴 값이 있을 때만 이어서 만든다(F-16). 아바타가 없으면 만들기로 보낸다.
// 단계 화면이라 하단 탭이 없다(PRD v5 7-0).
export default function AvatarEditPage() {
  const avatar = useMyAvatar()
  if (avatar.isPending) {
    return (
      <Screen align="center" gap={14}>
        <Spinner size="large" />
        <span role="status">내 아바타를 불러오고 있어요…</span>
      </Screen>
    )
  }
  if (avatar.isError) {
    return (
      <Screen align="center" gap={14}>
        <span role="alert">아바타를 불러오지 못했어요. 새로고침해 주세요.</span>
      </Screen>
    )
  }
  if (!avatar.data) return <Navigate to="/avatar/new" replace />
  return <AvatarCreatePage editing />
}
