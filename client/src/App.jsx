// src/App.jsx
import React from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";

// Components
import Navbar from "./components/Navbar";
import Login from "./components/auth/Login";
import Signup from "./components/auth/Signup";
import AdminSignup from "./components/auth/AdminSignup"; // ✅ admin signup page
import Home from "./components/Home";
import PublicLanding from "./components/PublicLanding";
import Dashboard from "./components/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthRoute from "./components/AuthRoute";
import AuthInitializer from "./components/AuthInitializer";
import DriverPage from "./components/pages/driver";
import UserPage from "./components/pages/user";
import MapPage from "./components/pages/MapPage";
import ETAPage from "./components/pages/ETAPage";
import BusDetails from "./components/pages/BusDetails";
import TestMap from "./components/TestMap";
import AdminPage from "./components/pages/AdminPage";
import Unauthorized from "./components/pages/Unauthorized";
import SafeRoute from "./components/SafeRoute";
import SafeComponent from "./components/SafeComponent";
import RouterErrorBoundary from "./components/RouterErrorBoundary";
import GlobalErrorHandler from "./utils/globalErrorHandler.jsx";

// --- Error Boundary ---
function ErrorBoundary({ children }) {
  const [hasError, setHasError] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [errorInfo, setErrorInfo] = React.useState(null);

  React.useEffect(() => {
    const handleError = (event) => {
      setHasError(true);
      setError(event.error);
      setErrorInfo(event.error?.stack || "No stack trace available");
      console.error("Global error caught:", event.error);
      
      // Check if it's the specific React Router error
      if (event.error?.message?.includes("object with keys")) {
        console.error("🚨 React Router Error Detected:", event.error.message);
        console.error("This usually means a component is returning an object instead of JSX");
      }
    };

    const handleUnhandledRejection = (event) => {
      setHasError(true);
      setError(new Error(event.reason));
      setErrorInfo(event.reason?.stack || "No stack trace available");
      console.error("Unhandled promise rejection:", event.reason);
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  const handleReset = () => {
    setHasError(false);
    setError(null);
    setErrorInfo(null);
  };

  if (hasError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg max-w-2xl">
          <div className="text-6xl mb-4">🚨</div>
          <h1 className="text-2xl font-bold text-red-600 mb-4">
            React Router Error
          </h1>
          <p className="text-gray-600 mb-4">
            A component is returning an object instead of JSX. This usually happens when:
          </p>
          <ul className="text-left text-gray-600 mb-4 space-y-1">
            <li>• A component returns raw data instead of JSX</li>
            <li>• An async function returns data instead of JSX</li>
            <li>• A route handler returns an object instead of a React component</li>
          </ul>

          <div className="space-y-2 mb-6">
            <button
              onClick={handleReset}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-md mr-2"
            >
              Try Again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md"
            >
              Refresh Page
            </button>
          </div>

          {error && (
            <details className="text-left bg-gray-100 p-4 rounded mb-4">
              <summary className="font-bold text-red-600 mb-2 cursor-pointer">
                Error Details (Click to expand)
              </summary>
              <div className="text-sm text-gray-700">
                <p>
                  <strong>Error:</strong> {error.toString()}
                </p>
                {errorInfo && (
                  <div className="mt-2">
                    <strong>Stack Trace:</strong>
                    <pre className="text-xs overflow-auto max-h-32 mt-1">
                      {errorInfo}
                    </pre>
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      </div>
    );
  }

  return children;
}

// --- Layout with Navbar ---
function Layout() {
  return (
    <AuthInitializer>
      <div>
        <Navbar />
        <Outlet />
      </div>
    </AuthInitializer>
  );
}

// --- Home Redirect Logic ---
function ConditionalHome() {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  // Safety check: ensure we always return JSX
  try {
    if (isAuthenticated) {
      if (user?.role === "driver") return <DriverPage />;
      if (user?.role === "user") return <UserPage />;
      if (user?.role === "admin") return <AdminPage />;
      return <Home />;
    } else {
      return <PublicLanding />;
    }
  } catch (error) {
    console.error("❌ ConditionalHome error:", error);
    return <PublicLanding />;
  }
}

// --- Router ---
const appRouter = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouterErrorBoundary />,
    children: [
      { path: "/", element: <ConditionalHome /> },
      {
        path: "/login",
        element: (
          <ProtectedRoute>
            <Login />
          </ProtectedRoute>
        ),
      },
      {
        path: "/signup",
        element: (
          <ProtectedRoute>
            <Signup />
          </ProtectedRoute>
        ),
      },
      {
        path: "/admin-signup",
        element: (
          <ProtectedRoute>
            <AdminSignup />
          </ProtectedRoute>
        ),
      },
      {
        path: "/dashboard",
        element: (
          <AuthRoute>
            <Dashboard />
          </AuthRoute>
        ),
      },
      {
        path: "/driver",
        element: (
          <AuthRoute>
            <DriverPage />
          </AuthRoute>
        ),
      },
      {
        path: "/user",
        element: (
          <AuthRoute>
            <UserPage />
          </AuthRoute>
        ),
      },
      {
        path: "/map",
        element: (
          <AuthRoute>
            <SafeComponent name="MapPage">
              <MapPage />
            </SafeComponent>
          </AuthRoute>
        ),
        errorElement: <RouterErrorBoundary />,
      },
      {
        path: "/eta",
        element: (
          <AuthRoute>
            <SafeRoute componentName="ETAPage">
              <SafeComponent name="ETAPage">
                <ETAPage />
              </SafeComponent>
            </SafeRoute>
          </AuthRoute>
        ),
        errorElement: <RouterErrorBoundary />,
      },
      {
        path: "/bus-details/:busId",
        element: (
          <AuthRoute>
            <BusDetails />
          </AuthRoute>
        ),
      },
      {
        path: "/bus/:routeNumber",
        element: (
          <AuthRoute>
            <BusDetails />
          </AuthRoute>
        ),
      },
      { path: "/test-map", element: <TestMap /> },
      {
        path: "/admin",
        element: (
          <ProtectedRoute allowedRoles={["admin"]}>
            <AdminPage />
          </ProtectedRoute>
        ),
      },
      { path: "/unauthorized", element: <Unauthorized /> },
    ],
  },
]);

function App() {
  return (
    <ErrorBoundary>
      <GlobalErrorHandler />
      <RouterProvider router={appRouter} />
    </ErrorBoundary>
  );
}

export default App;
