import { useState, useEffect, useCallback } from 'react';
import { get, set, del, clear } from 'idb-keyval';

// IndexedDB cache keys
const CACHE_KEYS = {
  BUS_DATA: 'bus-data-cache',
  BUS_ROUTES: 'bus-routes-cache',
  USER_LOCATION: 'user-location-cache',
  LAST_UPDATE: 'last-update-timestamp',
  CACHE_VERSION: 'cache-version'
};

// Cache configuration
const CACHE_CONFIG = {
  BUS_DATA_TTL: 5 * 60 * 1000, // 5 minutes
  BUS_ROUTES_TTL: 24 * 60 * 60 * 1000, // 24 hours
  USER_LOCATION_TTL: 10 * 60 * 1000, // 10 minutes
  MAX_CACHE_SIZE: 50, // Maximum number of cached items
  VERSION: '1.0.0'
};

/**
 * Custom hook for managing bus data caching with IndexedDB
 * Provides offline-first data access with automatic cache management
 */
export const useBusDataCache = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [cacheStatus, setCacheStatus] = useState({
    isInitialized: false,
    lastUpdate: null,
    cacheSize: 0
  });

  // Initialize cache and check online status
  useEffect(() => {
    const initializeCache = async () => {
      try {
        // Check cache version and clear if outdated
        const cachedVersion = await get(CACHE_KEYS.CACHE_VERSION);
        if (cachedVersion !== CACHE_CONFIG.VERSION) {
          await clear();
          await set(CACHE_KEYS.CACHE_VERSION, CACHE_CONFIG.VERSION);
          console.log('🔄 Cache cleared due to version mismatch');
        }

        // Get last update timestamp
        const lastUpdate = await get(CACHE_KEYS.LAST_UPDATE);
        
        setCacheStatus({
          isInitialized: true,
          lastUpdate,
          cacheSize: await getCacheSize()
        });

        console.log('✅ Bus data cache initialized');
      } catch (error) {
        console.error('❌ Failed to initialize cache:', error);
      }
    };

    initializeCache();

    // Listen for online/offline events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Get cache size for monitoring
  const getCacheSize = useCallback(async () => {
    try {
      const keys = await get(CACHE_KEYS.BUS_DATA);
      return keys ? Object.keys(keys).length : 0;
    } catch (error) {
      console.error('❌ Failed to get cache size:', error);
      return 0;
    }
  }, []);

  // Save bus data to cache
  const saveBusData = useCallback(async (busData) => {
    try {
      if (!busData || !Array.isArray(busData)) {
        console.warn('⚠️ Invalid bus data provided');
        return false;
      }

      const cacheEntry = {
        data: busData,
        timestamp: Date.now(),
        version: CACHE_CONFIG.VERSION
      };

      await set(CACHE_KEYS.BUS_DATA, cacheEntry);
      await set(CACHE_KEYS.LAST_UPDATE, Date.now());

      setCacheStatus(prev => ({
        ...prev,
        lastUpdate: Date.now(),
        cacheSize: busData.length
      }));

      console.log(`💾 Cached ${busData.length} buses at ${new Date().toLocaleTimeString()}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to save bus data:', error);
      return false;
    }
  }, []);

  // Load cached bus data
  const loadCachedBusData = useCallback(async () => {
    try {
      const cacheEntry = await get(CACHE_KEYS.BUS_DATA);
      
      if (!cacheEntry) {
        console.log('📭 No cached bus data found');
        return null;
      }

      // Check if cache is still valid
      const age = Date.now() - cacheEntry.timestamp;
      if (age > CACHE_CONFIG.BUS_DATA_TTL) {
        console.log('⏰ Cached bus data expired');
        return null;
      }

      console.log(`📦 Loaded ${cacheEntry.data.length} cached buses (${Math.round(age / 1000)}s old)`);
      return cacheEntry.data;
    } catch (error) {
      console.error('❌ Failed to load cached bus data:', error);
      return null;
    }
  }, []);

  // Save bus route data
  const saveBusRoute = useCallback(async (busId, routeData) => {
    try {
      const cacheKey = `${CACHE_KEYS.BUS_ROUTES}-${busId}`;
      const cacheEntry = {
        data: routeData,
        timestamp: Date.now(),
        version: CACHE_CONFIG.VERSION
      };

      await set(cacheKey, cacheEntry);
      console.log(`🗺️ Cached route for bus ${busId}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to save bus route:', error);
      return false;
    }
  }, []);

  // Load cached bus route
  const loadCachedBusRoute = useCallback(async (busId) => {
    try {
      const cacheKey = `${CACHE_KEYS.BUS_ROUTES}-${busId}`;
      const cacheEntry = await get(cacheKey);
      
      if (!cacheEntry) {
        return null;
      }

      // Check if cache is still valid
      const age = Date.now() - cacheEntry.timestamp;
      if (age > CACHE_CONFIG.BUS_ROUTES_TTL) {
        return null;
      }

      console.log(`🗺️ Loaded cached route for bus ${busId}`);
      return cacheEntry.data;
    } catch (error) {
      console.error('❌ Failed to load cached bus route:', error);
      return null;
    }
  }, []);

  // Save user location
  const saveUserLocation = useCallback(async (location) => {
    try {
      const cacheEntry = {
        data: location,
        timestamp: Date.now(),
        version: CACHE_CONFIG.VERSION
      };

      await set(CACHE_KEYS.USER_LOCATION, cacheEntry);
      console.log('📍 Cached user location');
      return true;
    } catch (error) {
      console.error('❌ Failed to save user location:', error);
      return false;
    }
  }, []);

  // Load cached user location
  const loadCachedUserLocation = useCallback(async () => {
    try {
      const cacheEntry = await get(CACHE_KEYS.USER_LOCATION);
      
      if (!cacheEntry) {
        return null;
      }

      // Check if cache is still valid
      const age = Date.now() - cacheEntry.timestamp;
      if (age > CACHE_CONFIG.USER_LOCATION_TTL) {
        return null;
      }

      console.log('📍 Loaded cached user location');
      return cacheEntry.data;
    } catch (error) {
      console.error('❌ Failed to load cached user location:', error);
      return null;
    }
  }, []);

  // Clear all cache
  const clearCache = useCallback(async () => {
    try {
      await clear();
      await set(CACHE_KEYS.CACHE_VERSION, CACHE_CONFIG.VERSION);
      
      setCacheStatus({
        isInitialized: true,
        lastUpdate: null,
        cacheSize: 0
      });

      console.log('🗑️ Cache cleared successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to clear cache:', error);
      return false;
    }
  }, []);

  // Get cache statistics
  const getCacheStats = useCallback(async () => {
    try {
      const lastUpdate = await get(CACHE_KEYS.LAST_UPDATE);
      const cacheSize = await getCacheSize();
      
      return {
        isOnline,
        lastUpdate,
        cacheSize,
        isInitialized: cacheStatus.isInitialized,
        age: lastUpdate ? Date.now() - lastUpdate : null
      };
    } catch (error) {
      console.error('❌ Failed to get cache stats:', error);
      return null;
    }
  }, [isOnline, cacheStatus.isInitialized, getCacheSize]);

  // Smart data fetching with cache-first strategy
  const fetchBusDataWithCache = useCallback(async (fetchFunction) => {
    try {
      // Try to load from cache first
      const cachedData = await loadCachedBusData();
      
      if (cachedData && !isOnline) {
        console.log('📱 Using cached data (offline mode)');
        return { data: cachedData, fromCache: true };
      }

      // If online, try to fetch fresh data
      if (isOnline) {
        try {
          const freshData = await fetchFunction();
          if (freshData) {
            await saveBusData(freshData);
            return { data: freshData, fromCache: false };
          }
        } catch (error) {
          console.warn('⚠️ Network fetch failed, using cache:', error);
        }
      }

      // Fallback to cached data
      if (cachedData) {
        return { data: cachedData, fromCache: true };
      }

      throw new Error('No data available online or offline');
    } catch (error) {
      console.error('❌ Failed to fetch bus data:', error);
      throw error;
    }
  }, [isOnline, loadCachedBusData, saveBusData]);

  return {
    // Cache status
    isOnline,
    cacheStatus,
    
    // Bus data methods
    saveBusData,
    loadCachedBusData,
    fetchBusDataWithCache,
    
    // Route methods
    saveBusRoute,
    loadCachedBusRoute,
    
    // Location methods
    saveUserLocation,
    loadCachedUserLocation,
    
    // Utility methods
    clearCache,
    getCacheStats,
    getCacheSize
  };
};

export default useBusDataCache;
