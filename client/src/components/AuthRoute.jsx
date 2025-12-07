import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";

// Component to protect routes that require authentication
// Redirects unauthenticated users to login page
export default function AuthRoute({ children }) {
  const { isAuthenticated } = useSelector((state) => state.auth);

  // If user is not authenticated, redirect to login page
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If user is authenticated, allow access to the route
  return children;
}
