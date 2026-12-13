import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/hooks";

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container page-section">
        <div className="card">
          <div className="card-body">Checking session...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container page-section">
        <div className="alert alert-error">
          You do not have permission to access this page.
        </div>
      </div>
    );
  }

  return children;
}
