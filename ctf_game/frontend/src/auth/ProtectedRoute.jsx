import { Navigate, useLocation } from "react-router-dom";
import Loading from "../components/Loading";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/levels" replace />;
  if (user.mustChangePassword && location.pathname !== "/profile") {
    return <Navigate to="/profile" replace state={{ mustChangePassword: true }} />;
  }
  return children;
}
