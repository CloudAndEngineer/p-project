import { Navigate } from 'react-router-dom'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import AvatarCreatePage from './AvatarCreatePage.jsx'

// 아바타 바꾸기: 저장된 아바타를 불러온 뒤 만들기 흐름을 그 값으로 시작한다. 아바타가 없으면 만들기로 보낸다.
export default function AvatarEditPage() {
  const avatar = useMyAvatar()
  if (avatar.isPending) {
    return (
      <Screen align="center" gap={14} tabs>
        <Spinner size="large" />
        <span role="status">내 아바타를 불러오고 있어요…</span>
      </Screen>
    )
  }
  if (avatar.isError) {
    return (
      <Screen align="center" gap={14} tabs>
        <span role="alert">아바타를 불러오지 못했어요. 새로고침해 주세요.</span>
      </Screen>
    )
  }
  if (!avatar.data) return <Navigate to="/avatar/new" replace />
  return <AvatarCreatePage initialAvatar={avatar.data} />
}
