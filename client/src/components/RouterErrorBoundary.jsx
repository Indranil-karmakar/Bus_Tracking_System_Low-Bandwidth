import React from 'react';
import { useRouteError } from 'react-router-dom';

// Error boundary component specifically for React Router errors
export default function RouterErrorBoundary() {
  const error = useRouteError();
  
  console.error('🚨 Router Error Boundary caught error:', error);
  
  // Check if it's the specific React error #31
  const isObjectError = error?.message?.includes('object with keys') || 
                       error?.message?.includes('startPoint') ||
                       error?.message?.includes('endPoint') ||
                       error?.message?.includes('waypoints');
  
  if (isObjectError) {
    console.error('🎯 DETECTED: React Router error #31 - object returned instead of JSX');
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      url: window.location.href
    });
  }
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-red-50">
      <div className="text-center p-8 bg-white rounded-lg shadow-lg border border-red-200 max-w-2xl">
        <div className="text-6xl mb-4">🚨</div>
        <h1 className="text-2xl font-bold text-red-600 mb-4">
          {isObjectError ? 'Component Error Detected' : 'Navigation Error'}
        </h1>
        <p className="text-gray-600 mb-4">
          {isObjectError 
            ? 'A component is returning route data instead of JSX. This causes React Router to crash.'
            : 'An unexpected error occurred during navigation.'
          }
        </p>
        
        {isObjectError && (
          <div className="text-left bg-red-50 p-4 rounded mb-4">
            <h3 className="font-semibold text-red-800 mb-2">Technical Details:</h3>
            <p className="text-sm text-red-700 mb-2">
              React received an object instead of a JSX element. This usually happens when:
            </p>
            <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
              <li>A component returns route configuration data</li>
              <li>An async function returns data instead of JSX</li>
              <li>A conditional return returns an object</li>
            </ul>
          </div>
        )}
        
        {error?.message && (
          <details className="text-left bg-gray-100 p-4 rounded mb-4">
            <summary className="font-bold text-gray-800 mb-2 cursor-pointer">
              Error Message (Click to expand)
            </summary>
            <pre className="text-xs text-gray-700 overflow-auto">
              {error.message}
            </pre>
          </details>
        )}
        
        <div className="space-x-2">
          <button
            onClick={() => window.history.back()}
            className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md"
          >
            Go Back
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md"
          >
            Go Home
          </button>
          <button
            onClick={() => window.location.reload()}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md"
          >
            Refresh Page
          </button>
        </div>
      </div>
    </div>
  );
}
