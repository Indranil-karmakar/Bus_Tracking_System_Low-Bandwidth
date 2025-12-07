import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getProfile, clearAuth } from "../store/slices/authSlice";

export default function AuthInitializer({ children }) {
  const dispatch = useDispatch();
  const { isAuthenticated, loading } = useSelector((state) => state.auth);

  useEffect(() => {
    // Check if user data exists in localStorage
    const savedUser = localStorage.getItem('user');
    
    if (savedUser && !isAuthenticated) {
      // Try to validate the session by fetching user profile
      dispatch(getProfile());
    } else if (!savedUser && isAuthenticated) {
      // Clear auth if no saved user but state says authenticated
      dispatch(clearAuth());
    }
  }, [dispatch, isAuthenticated]);

  // Show loading spinner while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-indigo-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return children;
}
