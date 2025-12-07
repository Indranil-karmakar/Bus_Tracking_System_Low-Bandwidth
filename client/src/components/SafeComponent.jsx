import React from 'react';

// Component wrapper to ensure safe rendering and catch route objects
export const SafeComponent = ({ children, name = 'Unknown', ...props }) => {
  // Check if children is a valid React element
  if (!React.isValidElement(children) && children !== null && children !== undefined) {
    // Check if children is an object that looks like route configuration
    if (typeof children === 'object') {
      const keys = Object.keys(children);
      const hasRouteKeys = keys.some(key => 
        ['startPoint', 'endPoint', 'name', 'waypoints', 'coordinates', 'stops'].includes(key)
      );
      
      if (hasRouteKeys) {
        console.error(`🚨 SafeComponent: ${name} received route configuration object:`, children);
        console.error('This would cause React Router error #31');
        
        return (
          <div className="min-h-screen flex items-center justify-center bg-red-50">
            <div className="text-center p-8 bg-white rounded-lg shadow-lg border border-red-200">
              <div className="text-6xl mb-4">⚠️</div>
              <h1 className="text-2xl font-bold text-red-600 mb-4">
                Component Error Detected
              </h1>
              <p className="text-gray-600 mb-4">
                Component "{name}" returned route configuration instead of JSX
              </p>
              <div className="text-left bg-red-50 p-4 rounded mb-4">
                <p className="text-sm text-red-700">
                  Detected object keys: {keys.join(', ')}
                </p>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md"
              >
                Refresh Page
              </button>
            </div>
          </div>
        );
      }
      
      // If it's some other object, convert to error message
      console.error(`❌ SafeComponent: ${name} received non-JSX object:`, children);
      return (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
          <h3 className="text-yellow-800 font-semibold">Invalid Component Data</h3>
          <p className="text-yellow-700">Component "{name}" returned invalid data instead of JSX</p>
        </div>
      );
    }
    
    // If children is a function, it might be an accidental function return
    if (typeof children === 'function') {
      console.error(`❌ SafeComponent: ${name} received function instead of JSX:`, children);
      return (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
          <h3 className="text-yellow-800 font-semibold">Function Component Error</h3>
          <p className="text-yellow-700">Component "{name}" returned a function instead of JSX</p>
        </div>
      );
    }
  }
  
  // If children is valid or null/undefined, render normally
  return children;
};

export default SafeComponent;
