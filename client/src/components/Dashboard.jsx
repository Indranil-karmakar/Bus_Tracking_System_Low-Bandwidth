

import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

export default function Dashboard() {
  const { user } = useSelector((state) => state.auth);

  return (
    <div className="min-h-screen p-6 bg-gradient-animation">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-lg p-8 backdrop-blur-sm bg-opacity-70">
          <h1 className="text-3xl font-bold text-indigo-700 mb-6">Dashboard</h1>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-indigo-50 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-indigo-800 mb-4">
                User Information
              </h2>
              <div className="space-y-2">
                <p>
                  <span className="font-medium">Name:</span> {user?.fullname}
                </p>
                <p>
                  <span className="font-medium">Email:</span> {user?.email}
                </p>
                <p>
                  <span className="font-medium">Phone:</span> {user?.phoneNumber}
                </p>
                <p>
                  <span className="font-medium">Role:</span>
                  <span className="ml-2 bg-indigo-100 text-indigo-800 px-2 py-1 rounded-full text-sm">
                    {user?.role}
                  </span>
                </p>
                {user?.role === "driver" && (
                  <>
                    <p>
                      <span className="font-medium">License:</span>{" "}
                      {user?.driverLicenseNumber}
                    </p>
                    <p>
                      <span className="font-medium">Route:</span> {user?.busRoute}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="bg-green-50 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-green-800 mb-4">
                Quick Actions
              </h2>
              <div className="space-y-3">
                <Link
                  to="/"
                  className="block w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition text-center"
                >
                  Go to Home
                </Link>
                {user?.role === "driver" && (
                  <Link
                    to="/driver"
                    className="block w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition text-center"
                  >
                    Start Route
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Custom styles for animated gradient background */}
      <style>{`
        .bg-gradient-animation {
          background: linear-gradient(270deg, #a5b4fc, #818cf8, #c084fc, #f472b6, #fb7185);
          background-size: 1000% 1000%;
          animation: gradientShift 20s ease infinite;
        }
        @keyframes gradientShift {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }
      `}</style>
    </div>
  );
}
