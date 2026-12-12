import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { clearSigningOut, isSigningOut, useMe } from '../shared/api/useMe.js'
import { Screen } from '../shared/ui/Screen.jsx'
import { Spinner } from '../shared/ui/Spinner.jsx'
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage.jsx'
import LandingPage from '../features/auth/pages/LandingPage.jsx'
import LoginPage from '../features/auth/pages/LoginPage.jsx'
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage.jsx'
import ResetSentPage from '../features/auth/pages/ResetSentPage.jsx'
import SignupPage from '../features/auth/pages/SignupPage.jsx'
import VerifyLinkPage from '../features/auth/pages/VerifyLinkPage.jsx'
import VerifySentPage from '../features/auth/pages/VerifySentPage.jsx'
import AvatarCheckPage from '../features/avatar/pages/AvatarCheckPage.jsx'
import AvatarCreatePage from '../features/avatar/pages/AvatarCreatePage.jsx'
import AvatarEditPage from '../features/avatar/pages/AvatarEditPage.jsx'
import MyAvatarPage from '../features/avatar/pages/MyAvatarPage.jsx'
import CoordiPage from '../features/coordi/pages/CoordiPage.jsx'
import HomePage from '../features/home/pages/HomePage.jsx'
import PurchasePage from '../features/purchase/pages/PurchasePage.jsx'
import PollPage from '../features/result/pages/PollPage.jsx'
import PollSetupPage from '../features/result/pages/PollSetupPage.jsx'
import ResultPage from '../features/result/pages/ResultPage.jsx'
import SessionInputPage from '../features/session/pages/SessionInputPage.jsx'
import VotePage from '../features/share/pages/VotePage.jsx'
import ClosetPage from '../features/wardrobe/pages/ClosetPage.jsx'
import RegisterPage from '../features/wardrobe/pages/RegisterPage.jsx'

// 로그인해야 들어갈 수 있는 화면
function RequireAuth({ children }) {
  const { data: me, isPending } = useMe()
  const location = useLocation()
  if (isPending) {
    return (
      <Screen align="center">
        <Spinner size="large" />
      </Screen>
    )
  }
  if (!me) return isSigningOut() ? <Navigate to="/" replace /> : <Navigate to="/login" replace state={{ from: location.pathname }} />
  clearSigningOut()
  return children
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/signup/verify" element={<VerifySentPage />} />
      <Route path="/verify" element={<VerifyLinkPage />} />
      <Route path="/password/forgot" element={<ForgotPasswordPage />} />
      <Route path="/password/forgot/sent" element={<ResetSentPage />} />
      <Route path="/password/reset" element={<ResetPasswordPage />} />
      <Route path="/s/:shareToken" element={<VotePage />} />

      {/* 로그인 직후: 아바타가 있으면 홈, 없으면 아바타 만들기(온보딩) */}
      <Route path="/start" element={<RequireAuth><AvatarCheckPage /></RequireAuth>} />
      {/* 하단 탭 화면: 홈 · 옷장 · 코디 · 내 아바타 */}
      <Route path="/home" element={<RequireAuth><HomePage /></RequireAuth>} />
      <Route path="/coordi" element={<RequireAuth><CoordiPage /></RequireAuth>} />
      <Route path="/avatar" element={<RequireAuth><MyAvatarPage /></RequireAuth>} />
      <Route path="/avatar/new" element={<RequireAuth><AvatarCreatePage /></RequireAuth>} />
      <Route path="/avatar/edit" element={<RequireAuth><AvatarEditPage /></RequireAuth>} />
      <Route path="/closet" element={<RequireAuth><ClosetPage /></RequireAuth>} />
      <Route path="/closet/new" element={<RequireAuth><RegisterPage /></RequireAuth>} />
      {/* 예전 세션 시작 화면: 코디 추천은 홈 · 코디 탭에서, 구매 후보는 옷 등록에서 시작한다 */}
      <Route path="/sessions/new" element={<Navigate to="/coordi" replace />} />
      <Route path="/sessions/:sessionId/input" element={<RequireAuth><SessionInputPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/purchase" element={<RequireAuth><PurchasePage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/result" element={<RequireAuth><ResultPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/poll/new" element={<RequireAuth><PollSetupPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/poll" element={<RequireAuth><PollPage /></RequireAuth>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
