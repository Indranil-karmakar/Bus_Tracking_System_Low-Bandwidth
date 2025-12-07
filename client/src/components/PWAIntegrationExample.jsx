import React, { useState, useEffect } from 'react';
import { useBusDataCache } from '../hooks/useBusDataCache';

/**
 * Example component showing how to integrate PWA caching with MapPage
 * This demonstrates the complete offline-first approach
 */
const PWAIntegrationExample = () => {
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cacheInfo, setCacheInfo] = useState(null);

  // Use the PWA cache hook
  const {
    isOnline,
    cacheStatus,
    saveBusData,
    loadCachedBusData,
    fetchBusDataWithCache,
    getCacheStats
  } = useBusDataCache();

  // Fetch bus data with cache-first strategy
  const fetchBusData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Use the smart fetch function that handles cache-first strategy
      const result = await fetchBusDataWithCache(async () => {
        // This function is only called when online
        const response = await fetch('http://localhost:5005/api/tracking/active-buses');
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data.data || [];
      });

      setBuses(result.data);
      
      // Update cache info
      const stats = await getCacheStats();
      setCacheInfo(stats);

      console.log(`✅ Bus data loaded: ${result.fromCache ? 'from cache' : 'from network'}`);
      
    } catch (error) {
      console.error('❌ Failed to fetch bus data:', error);
      setError(error.message);
      
      // Try to load from cache as last resort
      try {
        const cachedData = await loadCachedBusData();
        if (cachedData) {
          setBuses(cachedData);
          setError('Using cached data - check your connection');
        }
      } catch (cacheError) {
        console.error('❌ Cache fallback failed:', cacheError);
      }
    } finally {
      setLoading(false);
    }
  };

  // Load cached data on component mount
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // Try to load cached data first for instant display
        const cachedData = await loadCachedBusData();
        if (cachedData) {
          setBuses(cachedData);
          console.log('📦 Loaded cached bus data for instant display');
        }
        
        // Then fetch fresh data if online
        if (isOnline) {
          await fetchBusData();
        } else {
          setLoading(false);
          console.log('📱 Offline mode - using cached data only');
        }
      } catch (error) {
        console.error('❌ Failed to load initial data:', error);
        setError('Failed to load bus data');
        setLoading(false);
      }
    };

    loadInitialData();
  }, [isOnline]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      console.log('🟢 Back online - refreshing data');
      fetchBusData();
    };

    const handleOffline = () => {
      console.log('🔴 Gone offline - using cached data');
    };

    window.addEventListener('app-online', handleOnline);
    window.addEventListener('app-offline', handleOffline);

    return () => {
      window.removeEventListener('app-online', handleOnline);
      window.removeEventListener('app-offline', handleOffline);
    };
  }, []);

  // Periodic refresh when online
  useEffect(() => {
    if (!isOnline) return;

    const interval = setInterval(() => {
      fetchBusData();
    }, 30000); // Refresh every 30 seconds when online

    return () => clearInterval(interval);
  }, [isOnline]);

  return (
    <div className="p-4">
      {/* Connection Status */}
      <div className={`mb-4 p-3 rounded-lg ${
        isOnline 
          ? 'bg-green-100 text-green-800 border border-green-200' 
          : 'bg-orange-100 text-orange-800 border border-orange-200'
      }`}>
        <div className="flex items-center gap-2">
          <span className="text-lg">
            {isOnline ? '🟢' : '🔴'}
          </span>
          <span className="font-semibold">
            {isOnline ? 'Online' : 'Offline Mode'}
          </span>
        </div>
        {cacheInfo && (
          <div className="text-sm mt-1">
            Last update: {cacheInfo.lastUpdate ? new Date(cacheInfo.lastUpdate).toLocaleTimeString() : 'Never'}
            {cacheInfo.age && (
              <span className="ml-2">
                ({Math.round(cacheInfo.age / 1000)}s ago)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Cache Status */}
      {cacheStatus.isInitialized && (
        <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <h3 className="font-semibold text-blue-800 mb-2">Cache Status</h3>
          <div className="text-sm text-blue-700 space-y-1">
            <div>Cache Size: {cacheStatus.cacheSize} buses</div>
            <div>Last Update: {cacheStatus.lastUpdate ? new Date(cacheStatus.lastUpdate).toLocaleString() : 'Never'}</div>
            <div>Status: {cacheStatus.isInitialized ? 'Ready' : 'Initializing...'}</div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-gray-600">Loading bus data...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <div className="flex items-center gap-2 text-red-800">
            <span>⚠️</span>
            <span className="font-semibold">Error</span>
          </div>
          <p className="text-red-700 mt-1">{error}</p>
          <button 
            onClick={fetchBusData}
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bus List */}
      {!loading && buses.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">Active Buses ({buses.length})</h2>
          {buses.map((bus) => (
            <div key={bus._id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg">Bus {bus.busNumber}</h3>
                  <p className="text-gray-600">Driver: {bus.driverName}</p>
                  <p className="text-sm text-gray-500">
                    Status: <span className={`font-medium ${
                      bus.isOnline ? 'text-green-600' : 'text-gray-500'
                    }`}>
                      {bus.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">
                    Trackers: {bus.activeTrackers || 0}
                  </p>
                  {bus.currentLocation && (
                    <p className="text-xs text-gray-400">
                      {bus.currentLocation.lat.toFixed(4)}, {bus.currentLocation.lng.toFixed(4)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && buses.length === 0 && !error && (
        <div className="text-center py-8">
          <div className="text-6xl mb-4">🚌</div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Active Buses</h3>
          <p className="text-gray-500 mb-4">
            {isOnline 
              ? 'No buses are currently active. Check back later!' 
              : 'No cached bus data available. Connect to the internet to see active buses.'
            }
          </p>
          {isOnline && (
            <button 
              onClick={fetchBusData}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Refresh
            </button>
          )}
        </div>
      )}

      {/* PWA Install Prompt */}
      <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
        <h3 className="font-semibold text-blue-800 mb-2">📱 Install Bus Tracker</h3>
        <p className="text-sm text-blue-700 mb-3">
          Install this app on your device for a better experience with offline support!
        </p>
        <div className="text-xs text-blue-600">
          • Works offline with cached data<br/>
          • Faster loading with local storage<br/>
          • Native app-like experience
        </div>
      </div>
    </div>
  );
};

export default PWAIntegrationExample;
