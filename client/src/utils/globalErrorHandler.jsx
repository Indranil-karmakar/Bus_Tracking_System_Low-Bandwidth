import React from 'react';

// Global error handler to catch React Router error #31
export const GlobalErrorHandler = () => {
  React.useEffect(() => {
    const handleError = (event) => {
      const error = event.error;
      
      // Check for React Router error #31
      if (error?.message?.includes('object with keys')) {
        console.error('🚨 GLOBAL: React Router error #31 detected');
        console.error('Error message:', error.message);
        console.error('Full error:', error);
        
        // Try to extract the problematic object from the error message
        const match = error.message.match(/object with keys \{([^}]+)\}/);
        if (match) {
          console.error('Problematic object keys:', match[1]);
        }
        
        // Check if it's the specific route error
        if (error.message.includes('startPoint') && 
            error.message.includes('endPoint') && 
            error.message.includes('name') && 
            error.message.includes('waypoints')) {
          console.error('🎯 FOUND: Component is returning route configuration object');
          console.error('This object has: {startPoint, endPoint, name, waypoints}');
          
          // Log current location to help identify the source
          console.error('Current URL:', window.location.href);
          console.error('Current pathname:', window.location.pathname);
        }
        
        // Prevent the error from crashing the app
        event.preventDefault();
        
        // Show user-friendly error
        if (window.confirm('A navigation error occurred. Would you like to refresh the page?')) {
          window.location.reload();
        }
      }
    };

    const handleUnhandledRejection = (event) => {
      if (event.reason?.message?.includes('object with keys')) {
        console.error('🚨 GLOBAL: Unhandled promise rejection with route error');
        console.error('Rejection reason:', event.reason);
        event.preventDefault();
      }
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  return null; // This component doesn't render anything
};

export default GlobalErrorHandler;
