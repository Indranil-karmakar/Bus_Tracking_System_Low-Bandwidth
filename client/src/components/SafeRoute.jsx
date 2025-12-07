import React from 'react';
import { debugRouteError } from '../utils/routeDebugger.jsx';

// Safe wrapper for route components to prevent React Router errors
export const SafeRoute = ({ children, componentName = 'Unknown' }) => {
  // Debug: Check if children contains route data
  React.useEffect(() => {
    if (debugRouteError(componentName, children)) {
      console.error(`🚨 SafeRoute: ${componentName} contains route data`);
    }
  }, [children, componentName]);

  // Ensure we always return JSX
  if (typeof children === 'object' && children !== null && !React.isValidElement(children)) {
    console.error(`❌ SafeRoute: ${componentName} received non-JSX children:`, children);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Component Error</h1>
          <p className="text-gray-600 mb-4">
            {componentName} returned invalid data instead of JSX
          </p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  return children;
};

export default SafeRoute;
