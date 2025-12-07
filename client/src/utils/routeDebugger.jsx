import React from 'react';

// Utility to debug React Router errors
export const debugRouteError = (componentName, data) => {
  // Check if data is an object that looks like route configuration
  if (typeof data === 'object' && data !== null && !Array.isArray(data) && !React.isValidElement(data)) {
    const keys = Object.keys(data);
    
    // Check for route configuration properties
    const routeKeys = ['startPoint', 'endPoint', 'name', 'waypoints', 'coordinates', 'stops'];
    const hasRouteKeys = routeKeys.some(key => keys.includes(key));
    
    // Check for the specific error pattern from React error #31
    const hasSpecificPattern = keys.includes('startPoint') && keys.includes('endPoint') && 
                              keys.includes('name') && keys.includes('waypoints');
    
    if (hasRouteKeys || hasSpecificPattern) {
      console.error(`🚨 ROUTE ERROR in ${componentName}:`);
      console.error('Component is returning route data object instead of JSX:', data);
      console.error('Object keys:', keys);
      console.error('Detected route keys:', routeKeys.filter(key => keys.includes(key)));
      console.error('This causes React Router error #31');
      
      // Log stack trace to help find the source
      console.trace('Component stack trace:');
      return true;
    }
  }
  return false;
};

// Helper to ensure components return JSX
export const ensureJSX = (componentName, renderFunction) => {
  try {
    const result = renderFunction();
    if (debugRouteError(componentName, result)) {
      return <div>Error: {componentName} returned invalid data</div>;
    }
    return result;
  } catch (error) {
    console.error(`Error in ${componentName}:`, error);
    return <div>Error: {componentName} failed to render</div>;
  }
};
