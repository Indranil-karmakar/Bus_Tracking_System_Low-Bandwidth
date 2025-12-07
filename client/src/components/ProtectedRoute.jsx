import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";

// Prevents logged-in users from accessing public routes
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  if (isAuthenticated) {
    if (user?.role === "driver") return <Navigate to="/driver" replace />;
    if (user?.role === "user") return <Navigate to="/user" replace />;
    if (user?.role === "admin") return <Navigate to="/admin" replace />;
    return <Navigate to="/" replace />;
  }

  return children; // if NOT logged in → allow access
}
