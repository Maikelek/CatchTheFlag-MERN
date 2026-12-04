import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import ProtectedRoute from "./auth/ProtectedRoute";
import Layout from "./components/Layout";
import Loading from "./components/Loading";
import NotFound from "./components/NotFound";
import ForgotPasswordPage from "./features/auth/ForgotPasswordPage";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import ResetPasswordPage from "./features/auth/ResetPasswordPage";
import VerifyEmailPage from "./features/auth/VerifyEmailPage";
import HomePage from "./features/home/HomePage";
import LevelsPage from "./features/levels/LevelsPage";

// Pages with heavier dependencies (Markdown, chart) are split into their own chunks.
const LeaderboardPage = lazy(() => import("./features/leaderboard/LeaderboardPage"));
const PlayerPage = lazy(() => import("./features/leaderboard/PlayerPage"));
const LevelPage = lazy(() => import("./features/levels/LevelPage"));
const ProfilePage = lazy(() => import("./features/profile/ProfilePage"));

// The admin area is loaded only when an admin opens it.
const AdminLayout = lazy(() => import("./features/admin/AdminLayout"));
const AuditPage = lazy(() => import("./features/admin/AuditPage"));
const DashboardPage = lazy(() => import("./features/admin/DashboardPage"));
const LevelFormPage = lazy(() => import("./features/admin/LevelFormPage"));
const LevelsAdminPage = lazy(() => import("./features/admin/LevelsAdminPage"));
const UserFormPage = lazy(() => import("./features/admin/UserFormPage"));
const UsersAdminPage = lazy(() => import("./features/admin/UsersAdminPage"));

const protect = (element, adminOnly = false) => <ProtectedRoute adminOnly={adminOnly}>{element}</ProtectedRoute>;

function LegacyLevelRedirect() {
  const { id } = useParams();
  return <Navigate to={`/levels/${id}`} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />

          <Route path="levels" element={protect(<LevelsPage />)} />
          <Route path="levels/:id" element={protect(<LevelPage />)} />
          <Route path="leaderboard" element={protect(<LeaderboardPage />)} />
          <Route path="players/:id" element={protect(<PlayerPage />)} />
          <Route path="profile" element={protect(<ProfilePage />)} />

          <Route path="admin" element={protect(<AdminLayout />, true)}>
            <Route index element={<DashboardPage />} />
            <Route path="levels" element={<LevelsAdminPage />} />
            <Route path="levels/new" element={<LevelFormPage />} />
            <Route path="levels/:id" element={<LevelFormPage key="edit" />} />
            <Route path="users" element={<UsersAdminPage />} />
            <Route path="users/new" element={<UserFormPage />} />
            <Route path="users/:id" element={<UserFormPage key="edit" />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>

          {/* Old addresses keep working. */}
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="stats" element={<Navigate to="/leaderboard" replace />} />
          <Route path="level/:id" element={<LegacyLevelRedirect />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
