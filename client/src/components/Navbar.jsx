
import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { logoutUser, clearAuth } from "../store/slices/authSlice";
import { toast } from "react-toastify";

// Logo Component
const BrandLogo = () => (
  <Link to="/" className="flex items-center text-white group">
    <div className="bg-white/25 p-2 rounded-lg mr-3 transform transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Z" />
        <path d="M12 18V6" />
        <path d="M4 12h16" />
        <path d="M19 5V3" />
        <path d="M5 5V3" />
      </svg>
    </div>
    <div className="text-2xl font-sans tracking-wide">
      <span className="font-extrabold">Bus</span>
      <span className="font-light">Track</span>
    </div>
  </Link>
);

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showInstallButton, setShowInstallButton] = useState(false);
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser()).unwrap();
      toast.success("Logged out successfully!");
    } catch (err) {
      dispatch(clearAuth());
      toast.info("Session expired. You have been logged out.");
    } finally {
      setMenuOpen(false);
      navigate("/login", { replace: true });
    }
  };

  // PWA Install functionality
  useEffect(() => {
    let deferredPrompt;
    
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      deferredPrompt = e;
      setShowInstallButton(true);
    };

    const handleAppInstalled = () => {
      setShowInstallButton(false);
      deferredPrompt = null;
      toast.success("App installed successfully!");
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // For development/testing: Always show install button
    // Remove this in production
    if (process.env.NODE_ENV === 'development') {
      setShowInstallButton(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (window.deferredPrompt) {
      window.deferredPrompt.prompt();
      const { outcome } = await window.deferredPrompt.userChoice;
      console.log(`PWA install ${outcome}`);
      window.deferredPrompt = null;
      setShowInstallButton(false);
    } else {
      // Manual install instructions
      toast.info("To install this app: Chrome/Edge - Look for install icon in address bar, Mobile - Use 'Add to Home Screen' option");
    }
  };

  // Default link style (gray)
  const linkStyles =
    "block px-4 py-3 rounded-lg text-base font-medium text-gray-700 hover:bg-blue-100 hover:text-indigo-700 transition-all duration-300";

  // White style for Home & Dashboard
  const whiteLinkStyles =
    "block px-4 py-3 rounded-lg text-base font-medium text-white hover:bg-blue-100 hover:text-indigo-700 transition-all duration-300";

  return (
    <nav className="relative z-50 bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 shadow-lg">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20 relative">
          {/* Logo */}
          <BrandLogo />

          {/* Desktop Links */}
          <div className="hidden md:flex items-center space-x-4">
            <NavLink to="/" className={whiteLinkStyles}>
              Home
            </NavLink>

            {isAuthenticated ? (
              <>
                <NavLink to="/dashboard" className={whiteLinkStyles}>
                  Dashboard
                </NavLink>
                <div className="flex items-center space-x-4 ml-4">
                  <span className="text-white font-medium hidden lg:block">
                    {user?.fullname}
                  </span>
                  <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                    {user?.role}
                  </span>
                  <button
                    onClick={handleLogout}
                    className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-md transition-all duration-300 shadow-md"
                  >
                    Logout
                  </button>
                </div>
              </>
            ) : (
              <>
                {showInstallButton && (
                  <button
                    onClick={handleInstallClick}
                    className="bg-purple-500 hover:bg-purple-600 text-white font-bold py-2 px-4 rounded-md transition-all duration-300 shadow-md mr-2"
                  >
                    📱 Install App
                  </button>
                )}
                <NavLink
                  to="/login"
                  className="bg-gray-100 text-indigo-600 hover:bg-gray-200 font-bold py-2 px-4 rounded-md transition-all duration-300"
                >
                  Login
                </NavLink>
                <NavLink
                  to="/signup"
                  className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-md transition-all duration-300 shadow-md"
                >
                  Sign Up
                </NavLink>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="text-white focus:outline-none"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? (
                <svg
                  className="w-7 h-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : (
                <svg
                  className="w-7 h-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Overlay (light blur, not fully black) */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity"
        />
      )}

      {/* Right Sidebar Menu */}
      <div
        className={`fixed top-0 right-0 h-full w-72 bg-gradient-to-b from-blue-100 via-blue-50 to-blue-100 backdrop-blur-md shadow-2xl border-l border-blue-200 transform ${
          menuOpen ? "translate-x-0" : "translate-x-full"
        } transition-transform duration-300 ease-in-out z-50 rounded-l-2xl`}
      >
        <div className="flex justify-between items-center p-4 border-b border-blue-200">
          <h2 className="text-indigo-700 text-lg font-semibold">Menu</h2>
          <button
            onClick={() => setMenuOpen(false)}
            className="text-indigo-700 text-xl"
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-3">
          <NavLink
            to="/"
            className={whiteLinkStyles}
            onClick={() => setMenuOpen(false)}
          >
            Home
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink
                to="/dashboard"
                className={whiteLinkStyles}
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </NavLink>
              <button
                onClick={handleLogout}
                className="w-full text-left bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg transition-all duration-300 shadow-md"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className="block bg-gray-100 text-indigo-600 hover:bg-gray-200 font-bold py-2 px-4 rounded-lg transition-all duration-300"
                onClick={() => setMenuOpen(false)}
              >
                Login
              </NavLink>
              <NavLink
                to="/signup"
                className="block bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg transition-all duration-300 shadow-md"
                onClick={() => setMenuOpen(false)}
              >
                Sign Up
              </NavLink>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
