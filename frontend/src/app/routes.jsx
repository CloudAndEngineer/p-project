import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { clearSigningOut, isSigningOut, useMe } from '../shared/api/useMe.js'
import { Screen } from '../shared/ui/Screen.jsx'
import { Spinner } from '../shared/ui/Spinner.jsx'
import AdminPage from '../features/admin/pages/AdminPage.jsx'
import ExamplePage from '../features/auth/pages/ExamplePage.jsx'
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage.jsx'
import PollListPage from '../features/home/pages/PollListPage.jsx'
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
import TryOnPage from '../features/result/pages/TryOnPage.jsx'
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
      {/* 결과 예시(PRD v5 7-0 빠른 한 바퀴 01): 가입 전에 읽기 전용 C3 예시 */}
      <Route path="/example" element={<ExamplePage />} />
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
      {/* 예전 실사 내 모델 만들기 화면: 아바타 만들기 한 흐름(1-1 → 1-4 → 1-8 → 1-10)으로 합쳤다 */}
      <Route path="/avatar/model" element={<Navigate to="/avatar/edit" replace />} />
      <Route path="/avatar/edit" element={<RequireAuth><AvatarEditPage /></RequireAuth>} />
      <Route path="/closet" element={<RequireAuth><ClosetPage /></RequireAuth>} />
      <Route path="/closet/new" element={<RequireAuth><RegisterPage /></RequireAuth>} />
      {/* 예전 홈 주소(PRD 7-6 · 용어집 /sessions/new): 지금 홈은 /home(PRD v5 7-0 H1) */}
      <Route path="/sessions/new" element={<Navigate to="/home" replace />} />
      <Route path="/sessions/:sessionId/input" element={<RequireAuth><SessionInputPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/purchase" element={<RequireAuth><PurchasePage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/result" element={<RequireAuth><ResultPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/try-on" element={<RequireAuth><TryOnPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/poll/new" element={<RequireAuth><PollSetupPage /></RequireAuth>} />
      <Route path="/sessions/:sessionId/poll" element={<RequireAuth><PollPage /></RequireAuth>} />
      <Route path="/polls" element={<RequireAuth><PollListPage /></RequireAuth>} />

      {/* 관리자 A-1(PRD v5 7-7): 운영자로 로그인해 있으면 바로 집계, 아니면 관리자 로그인부터(AdminPage가 가른다). 하단 탭 없음 */}
      <Route path="/admin" element={<AdminPage />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
