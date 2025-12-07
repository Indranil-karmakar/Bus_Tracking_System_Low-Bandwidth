import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Clock,
  MapPin,
  Bus,
  Navigation,
  Users,
  Wifi,
  WifiOff,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  RefreshCw
} from "lucide-react";
import { Link } from "react-router-dom";
import { debugRouteError } from "../../utils/routeDebugger.jsx";

// Haversine distance calculation
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ETA calculation in minutes
function calculateETA(distanceKm, speedKmh = 30) {
  const hours = distanceKm / speedKmh;
  return Math.round(hours * 60);
}

// Active Bus Card Component
function ActiveBusCard({ bus, eta, onRefresh }) {
  const getStatusColor = (eta) => {
    if (!eta || eta === null) return { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' };
    if (eta <= 5) return { bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' };
    if (eta <= 15) return { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' };
    return { bg: 'bg-green-100', text: 'text-green-800', dot: 'bg-green-500' };
  };

  const statusConfig = getStatusColor(eta);
  const now = new Date();
  const arrivalTime = eta ? new Date(now.getTime() + eta * 60000) : null;

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 hover:shadow-xl transition-all duration-300 transform hover:scale-105 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white bg-opacity-20 rounded-lg">
              <Bus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold">{bus.busNumber}</h3>
              <p className="text-blue-100 text-sm">{bus.route?.name || 'Unknown Route'}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${statusConfig.dot} animate-pulse`}></div>
            <span className="text-sm font-medium">
              {bus.hasValidLocation ? bus.status : 'GPS Inactive'}
            </span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Driver Info */}
        <div className="mb-4">
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center">
              <span className="text-blue-600 font-bold text-sm">
                {bus.driverName.split(' ').map(n => n[0]).join('')}
              </span>
            </div>
            <div>
              <h4 className="font-semibold text-gray-800">{bus.driverName}</h4>
              <p className="text-sm text-gray-500">Driver</p>
            </div>
          </div>
        </div>

        {/* Current Location */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-2 mb-2">
            <MapPin className="w-4 h-4 text-blue-500" />
            <span className="text-sm font-medium text-gray-700">Current Location</span>
            {bus.hasValidLocation ? (
              <Wifi className="w-3 h-3 text-green-500" />
            ) : (
              <WifiOff className="w-3 h-3 text-red-500" />
            )}
          </div>
          <p className="text-sm text-gray-600">
            {bus.hasValidLocation ?
              `${bus.lat?.toFixed(4)}, ${bus.lng?.toFixed(4)}` :
              'GPS not active - Location unavailable'
            }
          </p>
          <div className="flex items-center space-x-2 mt-1">
            <span className="text-xs text-gray-500">Next Stop:</span>
            <span className="text-xs font-medium text-blue-600">{bus.nextStop || 'Route info unavailable'}</span>
          </div>
        </div>

        {/* ETA Information */}
        {bus.hasValidLocation && eta ? (
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center justify-center space-x-1 mb-1">
                <Clock className="w-4 h-4 text-blue-500" />
                <span className="text-sm font-medium text-gray-700">ETA</span>
              </div>
              <p className="text-2xl font-bold text-blue-600">{eta}</p>
              <p className="text-xs text-gray-500">minutes</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="flex items-center justify-center space-x-1 mb-1">
                <Navigation className="w-4 h-4 text-green-500" />
                <span className="text-sm font-medium text-gray-700">Arrival</span>
              </div>
              <p className="text-lg font-bold text-green-600">
                {arrivalTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p className="text-xs text-gray-500">today</p>
            </div>
          </div>
        ) : (
          <div className="mb-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
            <div className="text-center">
              <div className="flex items-center justify-center space-x-2 mb-2">
                <WifiOff className="w-5 h-5 text-yellow-600" />
                <span className="text-sm font-medium text-yellow-800">GPS Not Active</span>
              </div>
              <p className="text-sm text-yellow-700">
                Driver needs to start GPS tracking to show ETA
              </p>
              <p className="text-xs text-yellow-600 mt-1">
                Distance: {bus.distance || 'N/A'} km
              </p>
            </div>
          </div>
        )}

        {/* Status and Online Indicator */}
        <div className="flex items-center justify-between mb-4">
          <div className={`flex items-center space-x-2 px-3 py-1 rounded-full ${statusConfig.bg}`}>
            <div className={`w-2 h-2 rounded-full ${statusConfig.dot}`}></div>
            <span className={`text-sm font-medium ${statusConfig.text}`}>
              {!eta || eta === null ? 'GPS Inactive' :
                eta <= 5 ? 'Arriving Soon' :
                  eta <= 15 ? 'On Time' : 'Scheduled'}
            </span>
          </div>
          <div className="flex items-center space-x-1">
            {bus.isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-green-500" />
                <span className="text-xs text-green-600 font-medium">Live</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-red-500" />
                <span className="text-xs text-red-600 font-medium">Offline</span>
              </>
            )}
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onRefresh}
          className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh ETA</span>
        </button>
      </div>
    </div>
  );
}

export default function ETAPage() {
  const [activeBuses, setActiveBuses] = useState([]);
  const [userLocation, setUserLocation] = useState([22.5726, 88.3639]);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Debug: Log component render
  console.log("🔍 ETAPage component rendering...");

  // Error interceptor for React Router error #31
  React.useEffect(() => {
    const handleError = (event) => {
      if (event.error?.message?.includes('object with keys')) {
        console.error('🚨 ETAPage: Caught React Router error #31');
        console.error('Error details:', event.error);
        console.error('Current component state:', {
          activeBuses,
          userLocation,
          lastUpdated,
          isLoading,
          error
        });

        // Prevent the error from crashing the app
        event.preventDefault();
        setError('A navigation error occurred. Please refresh the page.');
      }
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, [activeBuses, userLocation, lastUpdated, isLoading, error]);

  // Get user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        },
        (err) => {
          console.error("Geolocation error:", err);
          // Use default location if geolocation fails
        }
      );
    }
  }, []);

  // Fetch active buses from backend (same as MapPage)
  const fetchActiveBuses = async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log("🔄 ETA Page: Fetching active buses...");
      const response = await fetch("http://localhost:5005/api/tracking/active-buses");

      if (response.ok) {
        const data = await response.json();
        console.log("📡 ETA Page: Raw API response:", data);
        console.log("📡 ETA Page: Raw buses data:", data.data);

        const buses = data.data || [];

        // Process buses same way as MapPage
        const processedBuses = buses.map((bus, index) => {
          console.log(`🔍 ETA Page: Processing bus ${index + 1}:`, {
            rawBus: bus,
            busNumber: bus.busNumber,
            driverName: bus.driverName,
            currentLocation: bus.currentLocation,
            gpsStatus: bus.gpsStatus,
            hasValidGps: bus.hasValidGps
          });

          // Create clean bus object with proper fallbacks (same as MapPage)
          const cleanBus = {
            _id: bus._id || bus.id || `api_bus_${index}`,
            id: bus.id || bus._id || `api_bus_${index}`,
            busNumber: bus.busNumber || `BUS${index + 1}`,
            driverName: bus.driverName || `Driver ${index + 1}`,
            driverLicenseNumber: bus.driverLicenseNumber || bus.busNumber || `DL${index + 1}`,
            driverId: bus.driverId || null,
            // Handle both new structure (lat/lng) and old structure (currentLocation)
            currentLocation: bus.currentLocation || {
              lat: bus.lat || null,
              lng: bus.lng || null,
              speed: 0,
              heading: 0,
              accuracy: null,
              isGpsActive: bus.isGpsActive || false
            },
            // Direct lat/lng access for easier calculations
            lat: bus.lat || bus.currentLocation?.lat || null,
            lng: bus.lng || bus.currentLocation?.lng || null,
            status: bus.status || 'stopped',
            route: bus.route || { name: 'Unknown Route' },
            capacity: bus.capacity || 50,
            isActive: bus.isActive || false,
            hasValidGps: bus.hasValidGps || false,
            gpsStatus: bus.gpsStatus || 'inactive',
            isOnline: bus.isOnline || false,
            lastUpdate: bus.lastUpdate || bus.lastUpdated || new Date()
          };

          console.log(`✅ ETA Page: Clean bus ${index + 1} created:`, {
            busNumber: cleanBus.busNumber,
            driverName: cleanBus.driverName,
            gpsStatus: cleanBus.gpsStatus,
            hasValidGps: cleanBus.hasValidGps,
            lat: cleanBus.lat,
            lng: cleanBus.lng
          });

          return cleanBus;
        });

        // Calculate ETAs for buses with valid GPS locations
        const busesWithETAs = processedBuses.map(bus => {
          // Only calculate ETA for buses with valid GPS coordinates
          if (!bus.lat || !bus.lng || bus.lat === null || bus.lng === null) {
            console.log(`⚠️ ETA Page: Skipping bus ${bus.busNumber} - no valid GPS coordinates`);
            return {
              ...bus,
              eta: null,
              distance: null,
              hasValidLocation: false
            };
          }

          const distance = getDistance(
            userLocation[0],
            userLocation[1],
            bus.lat,
            bus.lng
          );
          const eta = calculateETA(distance, 30); // Assuming 30 km/h average speed

          console.log(`🎯 ETA Page: Calculated ETA for ${bus.busNumber}:`, {
            distance: distance.toFixed(1) + ' km',
            eta: eta + ' minutes',
            userLocation: userLocation,
            busLocation: [bus.lat, bus.lng]
          });

          return {
            ...bus,
            eta: Math.max(1, eta), // Minimum 1 minute
            distance: distance.toFixed(1),
            hasValidLocation: true
          };
        });

        console.log(`📍 ETA Page: Set ${busesWithETAs.length} processed buses in state`);
        setActiveBuses(busesWithETAs);
        setLastUpdated(new Date());
      } else {
        throw new Error('Failed to fetch active buses');
      }
    } catch (err) {
      console.error("ETA Page: Failed to fetch active buses:", err);
      setError("Failed to load active buses. Please try again.");
      setActiveBuses([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load and periodic updates
  useEffect(() => {
    fetchActiveBuses();

    const interval = setInterval(() => {
      fetchActiveBuses();
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [userLocation]);

  const handleRefresh = () => {
    fetchActiveBuses();
  };

  // Ensure we always return JSX, never an object
  if (typeof activeBuses === 'object' && !Array.isArray(activeBuses)) {
    console.error("❌ ETAPage: activeBuses is not an array:", activeBuses);
    setActiveBuses([]);
  }

  // Debug: Check if any data looks like route data
  if (debugRouteError('ETAPage', { activeBuses, userLocation, lastUpdated })) {
    console.error("❌ ETAPage: Detected route data in component state");
  }

  // Safety check: Ensure activeBuses is always an array
  if (!Array.isArray(activeBuses)) {
    console.error("❌ ETAPage: activeBuses is not an array:", activeBuses);
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Data Error</h1>
          <p className="text-gray-600 mb-4">Invalid bus data format detected.</p>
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-100/20 via-purple-100/20 to-pink-100/20"></div>
      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent via-white/10 to-transparent"></div>
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-200/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-200/10 rounded-full blur-3xl"></div>
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-pink-200/10 rounded-full blur-2xl"></div>

      {/* Header */}
      <div className="relative bg-white/80 backdrop-blur-sm shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div className="flex items-center space-x-4">
              <Link
                to="/"
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-6 h-6 text-gray-600" />
              </Link>
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Bus ETA Tracker
                </h1>
                <p className="text-gray-600 mt-1 text-sm sm:text-base">
                  Real-time arrival times for active buses
                </p>
              </div>
            </div>
            <div className="mt-4 sm:mt-0 flex items-center space-x-3">
              <div className="flex items-center space-x-2 bg-green-100 px-3 py-2 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-green-700 font-medium">Live Updates</span>
              </div>
              <div className="text-sm text-gray-500">
                Updated: {lastUpdated.toLocaleTimeString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-blue-600 mb-1">{activeBuses.length}</p>
                <p className="text-gray-600 font-medium text-sm">Active Buses</p>
              </div>
              <div className="p-3 rounded-full bg-blue-50">
                <Bus className="w-6 h-6 text-blue-500" />
              </div>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-green-600 mb-1">
                  {activeBuses.filter(bus => bus.hasValidLocation).length}
                </p>
                <p className="text-gray-600 font-medium text-sm">With GPS</p>
              </div>
              <div className="p-3 rounded-full bg-green-50">
                <Wifi className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-yellow-600 mb-1">
                  {activeBuses.filter(bus => !bus.hasValidLocation).length}
                </p>
                <p className="text-gray-600 font-medium text-sm">GPS Inactive</p>
              </div>
              <div className="p-3 rounded-full bg-yellow-50">
                <WifiOff className="w-6 h-6 text-yellow-500" />
              </div>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-purple-600 mb-1">
                  {activeBuses.reduce((sum, bus) => sum + bus.passengers, 0)}
                </p>
                <p className="text-gray-600 font-medium text-sm">Total Passengers</p>
              </div>
              <div className="p-3 rounded-full bg-purple-50">
                <Users className="w-6 h-6 text-purple-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Active Buses */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800">Active Buses</h2>
            <button
              onClick={handleRefresh}
              disabled={isLoading}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl font-medium transition-all duration-300"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Updating...' : 'Refresh'}</span>
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-6">
              <div className="flex items-center space-x-3">
                <AlertCircle className="w-6 h-6 text-red-500" />
                <div>
                  <h3 className="text-lg font-semibold text-red-800">Error Loading Buses</h3>
                  <p className="text-red-600">{error}</p>
                </div>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading active buses...</p>
              </div>
            </div>
          ) : activeBuses.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {activeBuses.map((bus) => (
                <ActiveBusCard
                  key={bus.id}
                  bus={bus}
                  eta={bus.eta}
                  onRefresh={handleRefresh}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg p-8 max-w-md mx-auto">
                <Bus className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-800 mb-2">No Active Buses</h3>
                <p className="text-gray-600 mb-4">
                  There are currently no active buses with GPS tracking enabled. Please check back later or ask drivers to start their GPS tracking.
                </p>
                <button
                  onClick={handleRefresh}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors"
                >
                  Check Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

