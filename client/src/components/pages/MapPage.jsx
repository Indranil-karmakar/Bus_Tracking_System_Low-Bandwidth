import React, { useEffect, useState, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  Polyline,
  Popup,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { io } from "socket.io-client";
import msgpackParser from "socket.io-msgpack-parser";

// --- Leaflet marker icons fix ---
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "/leaflet-icons/marker-icon-2x.png",
  iconUrl: "/leaflet-icons/marker-icon.png",
  shadowUrl: "/leaflet-icons/marker-shadow.png",
});

// --- Custom icons ---
const userIcon = L.icon({
  iconUrl: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

// Create custom bus icon with driver license number label
const createBusIcon = (displayText) => {
  // Create a custom div icon with driver license number
  const iconHtml = `
    <div style="
      position: relative;
      width: 60px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="
        background: linear-gradient(135deg, #3B82F6, #1D4ED8);
        border: 3px solid white;
        border-radius: 50%;
        width: 50px;
        height: 50px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
        position: relative;
        cursor: pointer;
        transition: all 0.2s ease;
      ">
        <div style="
          color: white;
          font-weight: bold;
          font-size: 10px;
          text-align: center;
          line-height: 1.1;
          font-family: 'Arial', sans-serif;
          text-shadow: 0 1px 2px rgba(0,0,0,0.3);
          word-break: break-all;
        ">
          ${displayText}
        </div>
        <!-- Arrow pointing down -->
        <div style="
          position: absolute;
          bottom: -10px;
          left: 50%;
          transform: translateX(-50%);
          width: 0;
          height: 0;
          border-left: 8px solid transparent;
          border-right: 8px solid transparent;
          border-top: 10px solid #3B82F6;
          filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));
        "></div>
      </div>
    </div>
  `;

  return L.divIcon({
    html: iconHtml,
    className: "custom-bus-icon",
    iconSize: [60, 60],
    iconAnchor: [30, 60],
    popupAnchor: [0, -60],
  });
};

// --- Recenter map on user ---
function RecenterMap({ userLocation }) {
  const map = useMap();
  useEffect(() => {
    if (userLocation) {
      map.setView(userLocation, 16);
    }
  }, [userLocation, map]);
  return null;
}

const getAdaptiveInterval = () => {
  if ("connection" in navigator) {
    const downlink = navigator.connection.downlink; // Mbps
    console.log("📡 Network downlink:", downlink, "Mbps");

    if (downlink < 1) return 15000; // Very slow
    if (downlink < 3) return 10000; // Medium
    return 5000; // Fast
  }
  return 10000; // Default
};

export default function MapPage() {
  const { user } = useSelector((state) => state.auth);
  const [userLocation, setUserLocation] = useState(null);
  const [buses, setBuses] = useState([]);
  const [selectedBus, setSelectedBus] = useState(null);
  const [trackingBus, setTrackingBus] = useState(null);
  const [eta, setEta] = useState(null);
  const [route, setRoute] = useState(null);
  const [mapTilesLoaded, setMapTilesLoaded] = useState(false);
  const [tileErrors, setTileErrors] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [selectedBusEta, setSelectedBusEta] = useState(null);
  const [calculatingEta, setCalculatingEta] = useState(false);
  const [showAllBuses, setShowAllBuses] = useState(false);
  const navigate = useNavigate();
  const socketRef = useRef(null);
  const watchIdRef = useRef(null);
  const pollingRef = useRef(null);
  const networkListenerRef = useRef(null);

  // Helper function to validate location data
  const isValidLocation = (location) => {
    if (!location) return false;

    // Check if it's an array format [lat, lng]
    if (Array.isArray(location)) {
      return (
        location.length >= 2 &&
        typeof location[0] === "number" &&
        typeof location[1] === "number" &&
        location[0] >= -90 &&
        location[0] <= 90 &&
        location[1] >= -180 &&
        location[1] <= 180 &&
        !isNaN(location[0]) &&
        !isNaN(location[1]) &&
        location[0] !== null &&
        location[1] !== null
      );
    }

    // Check if it's an object format {lat, lng}
    if (typeof location === "object") {
      return (
        location.lat !== null &&
        location.lng !== null &&
        typeof location.lat === "number" &&
        typeof location.lng === "number" &&
        location.lat >= -90 &&
        location.lat <= 90 &&
        location.lng >= -180 &&
        location.lng <= 180 &&
        !isNaN(location.lat) &&
        !isNaN(location.lng)
      );
    }

    return false;
  };

  // Helper function to extract bus location from various data structures
  const getBusLocation = (bus) => {
    if (!bus) return null;

    // Try different possible location properties
    const possibleLocations = [
      bus.currentLocation,
      bus.location,
      bus.position,
      bus.coordinates,
      bus.gpsLocation,
      // New structure: direct lat/lng on bus object
      bus.lat !== null && bus.lng !== null ? { lat: bus.lat, lng: bus.lng } : null
    ].filter(loc => loc !== null);

    for (const location of possibleLocations) {
      if (isValidLocation(location)) {
        return location;
      }
    }

    // Check if bus has currentLocation with null coordinates (common case)
    if (bus.currentLocation && 
        (bus.currentLocation.lat === null || bus.currentLocation.lng === null)) {
      // Only log as debug info, not warning, since this is expected for buses without GPS
      console.log(`ℹ️ Bus ${bus.busNumber || bus.driverLicenseNumber} has null coordinates (expected if GPS not started):`, {
        lat: bus.currentLocation.lat,
        lng: bus.currentLocation.lng,
        lastUpdated: bus.currentLocation.lastUpdated,
        speed: bus.currentLocation.speed,
        isGpsActive: bus.currentLocation.isGpsActive,
        gpsStatus: bus.gpsStatus,
        hasValidGps: bus.hasValidGps
      });
    }

    // If no valid location found, return null
    return null;
  };

  // Helper function to normalize location to [lat, lng] format
  const normalizeLocation = (location) => {
    if (!location) return null;

    if (Array.isArray(location)) {
      return [location[0], location[1]];
    }

    if (typeof location === "object" && location.lat && location.lng) {
      return [location.lat, location.lng];
    }

    return null;
  };

  // Helper function to check if user is ready for tracking
  const isUserReadyForTracking = () => {
    const userId = user?._id || user?.id;
    return (
      user &&
      userId &&
      socketRef.current &&
      socketRef.current.connected &&
      userLocation &&
      isValidLocation(userLocation)
    );
  };

  // Debug function to log user readiness status
  const debugUserReadiness = () => {
    const userId = user?._id || user?.id;
    console.log("🔍 User Readiness Debug:");
    console.log("- User exists:", !!user);
    console.log("- User ID:", userId);
    console.log("- Socket exists:", !!socketRef.current);
    console.log("- Socket connected:", socketRef.current?.connected);
    console.log("- User location:", userLocation);
    console.log("- Location valid:", isValidLocation(userLocation));
    console.log("- Overall ready:", isUserReadyForTracking());
  };

  // Fetch route data separately for 3G optimization
  const fetchRouteData = async (busId, busLocation, userLocation) => {
    try {
      console.log('🛣️ Fetching route data for 3G optimization:', { busId, busLocation, userLocation });
      
      const response = await fetch('http://localhost:5005/api/tracking/route-for-tracking', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          busLocation: {
            lat: busLocation.lat,
            lng: busLocation.lng
          },
          userLocation: {
            lat: userLocation[0],
            lng: userLocation[1]
          },
          busId: busId
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success && data.data.coordinates) {
        console.log('✅ Route data fetched successfully for 3G optimization');
        setRoute(data.data.coordinates);
      } else {
        console.warn('⚠️ Route data fetch failed:', data.message);
      }
    } catch (error) {
      console.error('❌ Error fetching route data:', error);
      // Don't show error to user as this is an optimization feature
    }
  };

  // Add CSS for custom bus icons
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      .custom-bus-icon {
        background: transparent !important;
        border: none !important;
      }
      .custom-bus-icon:hover {
        transform: scale(1.1);
        transition: transform 0.2s ease;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // --- Calculate ETA when bus is selected ---
  useEffect(() => {
    if (selectedBus && userLocation) {
      // Use helper function for validation
      const hasValidUserLocation = isValidLocation(userLocation);
      const busLocation = getBusLocation(selectedBus);
      const hasValidBusLocation = isValidLocation(busLocation);

      console.log("🔍 ETA Calculation Debug:");
      console.log("- Selected bus:", selectedBus);
      console.log("- Bus location found:", busLocation);
      console.log("- User location valid:", hasValidUserLocation);
      console.log("- Bus location valid:", hasValidBusLocation);

      if (hasValidUserLocation && hasValidBusLocation) {
        console.log(
          "🚀 Triggering ETA calculation for bus:",
          selectedBus.busNumber || selectedBus.driverLicenseNumber
        );
        setSelectedBusEta(null); // Reset previous ETA
        calculateSelectedBusEta(selectedBus);
      } else {
        console.log(
          "⏳ Waiting for valid location data before calculating ETA"
        );
        console.log(
          "User location valid:",
          hasValidUserLocation,
          "Data:",
          userLocation
        );
        console.log(
          "Bus location valid:",
          hasValidBusLocation,
          "Data:",
          busLocation
        );
        
        // If bus has no location, show a message (but don't log as error if it's expected)
        if (!hasValidBusLocation) {
          // Only log as info, not warning, since this is expected behavior
          console.log("ℹ️ Bus selected without valid GPS location:", {
            busId: selectedBus._id,
            busNumber: selectedBus.busNumber,
            driverLicense: selectedBus.driverLicenseNumber,
            gpsStatus: selectedBus.gpsStatus || 'unknown',
            hasValidGps: selectedBus.hasValidGps || false
          });
          
          // Set a helpful error message for the user
          setSelectedBusEta({
            error: "GPS not available",
            message: "This bus driver hasn't started GPS tracking yet.",
            fallback: true,
            driverAction: "Ask driver to start their shift and enable GPS",
            gpsStatus: selectedBus.gpsStatus || 'inactive',
            hasValidGps: selectedBus.hasValidGps || false
          });
        }
      }
    } else if (!selectedBus) {
      // Clear ETA when no bus is selected
      setSelectedBusEta(null);
      setCalculatingEta(false);
    }
  }, [selectedBus, userLocation]);

  // --- Get user location ---
  useEffect(() => {
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const newLocation = [
            position.coords.latitude,
            position.coords.longitude,
          ];
          setUserLocation(newLocation);

          // Send location update to backend if tracking a bus
          if (socketRef.current && trackingBus) {
            // Validate required data before emitting
            if (!trackingBus._id && !trackingBus.busId) {
              console.warn(
                "⚠️ Skipping socket emit: missing busId for user_location_update"
              );
              return;
            }

            if (
              typeof position.coords.latitude !== "number" ||
              typeof position.coords.longitude !== "number"
            ) {
              console.warn(
                "⚠️ Skipping socket emit: invalid location coordinates"
              );
              return;
            }

            socketRef.current.emit("user_location_update", {
              location: {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              },
            });
          }
        },
        (error) => {
          console.error("Geolocation error:", error);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 5000,
        }
      );

      return () => {
        if (watchIdRef.current) {
          navigator.geolocation.clearWatch(watchIdRef.current);
        }
      };
    } else {
      console.error("Geolocation is not supported by this browser");
    }
  }, [trackingBus]);

  // --- Connect to backend ---
  useEffect(() => {
    const connectToBackend = async () => {
      try {
        setConnectionStatus("connecting");

        // Connect to Socket.io server
        socketRef.current = io("http://localhost:5005", {
          withCredentials: true,
          transports: ["websocket"],
          parser: msgpackParser,
          timeout: 10000,
          forceNew: true,
        });

        // Socket event listeners
        socketRef.current.on("connect", () => {
          console.log("✅ Socket connected. Stopping polling...");
          setConnectionStatus("connected");
          
          // Stop polling if it's running
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }

          // Get initial refresh interval based on network speed
          let currentInterval = getAdaptiveInterval();
          console.log(`⏱️ Initial refresh interval: ${currentInterval}ms`);
          
          // Fetch active buses immediately
          fetchActiveBuses();
          
          // Set up periodic refresh with adaptive interval
          const refreshInterval = setInterval(() => {
            // Update interval based on current network conditions
            const newInterval = getAdaptiveInterval();
            
            // If network conditions changed significantly, reset the interval
            if (newInterval !== currentInterval) {
              console.log(`⏱️ Adjusting refresh interval: ${currentInterval}ms -> ${newInterval}ms`);
              currentInterval = newInterval;
              
              // Clear existing interval and set new one
              clearInterval(refreshInterval);
              socketRef.current.refreshInterval = setInterval(fetchActiveBuses, newInterval);
            }
            
            fetchActiveBuses();
          }, currentInterval);
          
          // Store interval for cleanup
          socketRef.current.refreshInterval = refreshInterval;
          
          // Add network change listener
          if ("connection" in navigator) {
            const handleNetworkChange = () => {
              const newInterval = getAdaptiveInterval();
              console.log(`🌐 Network changed. New refresh interval: ${newInterval}ms`);
              
              // Update interval on network change
              if (socketRef.current && socketRef.current.refreshInterval) {
                clearInterval(socketRef.current.refreshInterval);
                socketRef.current.refreshInterval = setInterval(fetchActiveBuses, newInterval);
              }
            };
            
            navigator.connection.addEventListener('change', handleNetworkChange);
            networkListenerRef.current = handleNetworkChange;
          }
        });

        socketRef.current.on("disconnect", () => {
          console.log("❌ Socket disconnected. Starting polling fallback...");
          setConnectionStatus("disconnected");
          
          // Start polling fallback with adaptive interval
          if (!pollingRef.current) {
            const adaptiveInterval = getAdaptiveInterval();
            console.log(`⏱️ Initiating polling fallback with ${adaptiveInterval}ms interval...`);
            pollingRef.current = setInterval(fetchActiveBuses, adaptiveInterval);
            fetchActiveBuses(); // run once immediately
          }
        });

        socketRef.current.on("active_buses", (data) => {
          console.log("📡 Received active buses via socket:", data.buses);
          console.log("📡 Raw socket bus data:", data.buses?.map(bus => ({ 
            busNumber: bus.busNumber, 
            license: bus.driverLicenseNumber,
            driverId: bus.driverId,
            driverIdLicense: bus.driverId?.driverLicenseNumber
          })));
          
          // Process socket bus data with same logic as fetchActiveBuses
          const processedSocketBuses = (data.buses || []).map((bus, index) => {
            console.log(`🔍 Processing socket bus ${index + 1}:`, {
              rawBus: bus,
              busNumber: bus.busNumber,
              driverLicenseNumber: bus.driverLicenseNumber,
              driverName: bus.driverName,
              driverId: bus.driverId,
              currentLocation: bus.currentLocation,
              gpsStatus: bus.gpsStatus,
              hasValidGps: bus.hasValidGps
            });
            
            // Validate that we have essential data
            const hasValidData = bus.busNumber && bus.busNumber !== 'N/A' && 
                                bus.driverLicenseNumber && bus.driverLicenseNumber !== 'N/A' &&
                                bus.driverName && bus.driverName !== 'Unknown Driver';
            
            console.log(`🔍 Socket bus ${index + 1} data validation:`, {
              hasValidData: hasValidData,
              busNumber: bus.busNumber,
              driverLicenseNumber: bus.driverLicenseNumber,
              driverName: bus.driverName
            });
            
            // Create clean bus object with proper fallbacks
            const cleanBus = {
              _id: bus._id || bus.id || `socket_bus_${index}`,
              id: bus.id || bus._id || `socket_bus_${index}`,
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
              // Direct lat/lng access for easier map rendering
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
            
            console.log(`✅ Clean socket bus ${index + 1} created:`, {
              busNumber: cleanBus.busNumber,
              driverLicenseNumber: cleanBus.driverLicenseNumber,
              driverName: cleanBus.driverName,
              gpsStatus: cleanBus.gpsStatus,
              hasValidGps: cleanBus.hasValidGps,
              currentLocation: cleanBus.currentLocation ? {
                lat: cleanBus.currentLocation.lat,
                lng: cleanBus.currentLocation.lng,
                isGpsActive: cleanBus.currentLocation.isGpsActive
              } : 'No location data'
            });
            
            return cleanBus;
          });
          
          console.log("🎯 FINAL PROCESSED SOCKET BUSES:");
          processedSocketBuses.forEach((bus, index) => {
            console.log(`🚌 Socket Bus ${index + 1}:`, {
              busNumber: bus.busNumber,
              driverLicenseNumber: bus.driverLicenseNumber,
              driverName: bus.driverName,
              gpsStatus: bus.gpsStatus,
              hasValidGps: bus.hasValidGps,
              currentLocation: bus.currentLocation ? {
                lat: bus.currentLocation.lat,
                lng: bus.currentLocation.lng,
                isGpsActive: bus.currentLocation.isGpsActive
              } : 'No location data'
            });
          });
          
          setBuses(processedSocketBuses);
          console.log(`📍 Set ${processedSocketBuses.length} processed socket buses in state`);
        });

        socketRef.current.on("busLocationUpdate", (data) => {
          console.log("Bus location update:", data);

          // Update bus location in buses array
          setBuses((prevBuses) => {
            const existingBusIndex = prevBuses.findIndex(
              (bus) => bus._id === data.busId
            );

            if (existingBusIndex >= 0) {
              // Update existing bus
              return prevBuses.map((bus) =>
                bus._id === data.busId
                  ? {
                      ...bus,
                      currentLocation: data.currentLocation || data.location,
                      status: data.status,
                      hasValidGps: data.isGpsActive || false,
                      gpsStatus: data.isGpsActive ? 'active' : 'inactive',
                      isOnline: true,
                    }
                  : bus
              );
            } else {
              // Add new bus if it doesn't exist
              return [
                ...prevBuses,
                {
                  _id: data.busId,
                  busNumber: data.busNumber,
                  currentLocation: data.currentLocation || data.location,
                  status: data.status,
                  hasValidGps: data.isGpsActive || false,
                  gpsStatus: data.isGpsActive ? 'active' : 'inactive',
                  isOnline: true,
                },
              ];
            }
          });

          // Update ETA if tracking this bus
          if (trackingBus && trackingBus._id === data.busId && data.eta) {
            setEta(data.eta);
            
            // Check if route data is available and fetch it separately for 3G optimization
            if (data.eta.hasRoute && !data.eta.route) {
              console.log('🛣️ Fetching route data separately for 3G optimization');
              fetchRouteData(data.busId, data.location, userLocation);
            } else if (data.eta.route) {
              // Legacy support for full route data
              setRoute(data.eta.route);
            }
          }
        });

        socketRef.current.on("etaUpdate", (data) => {
          console.log("ETA update:", data);
          if (data.eta) {
            setEta(data.eta);
            
            // Check if route data is available and fetch it separately for 3G optimization
            if (data.eta.hasRoute && !data.eta.route) {
              console.log('🛣️ Fetching route data separately for ETA update (3G optimization)');
              fetchRouteData(data.busId, data.location, userLocation);
            } else if (data.eta.route) {
              // Legacy support for full route data
              setRoute(data.eta.route);
            }
          }
        });

        socketRef.current.on("busOffline", (data) => {
          console.log("Bus went offline:", data);
          if (trackingBus && trackingBus.busNumber === data.busNumber) {
            setTrackingBus(null);
            setEta(null);
            setRoute(null);
          }

          // Remove bus from buses array
          setBuses((prevBuses) =>
            prevBuses.filter((bus) => bus.busNumber !== data.busNumber)
          );
        });

        socketRef.current.on("busOnline", (data) => {
          console.log("🚌 New bus came online:", data);
          // Add new bus to buses array
          setBuses((prevBuses) => {
            const exists = prevBuses.some((bus) => bus._id === data.busId);
            if (!exists) {
              console.log("✅ Adding new bus to map:", data.bus);
              return [...prevBuses, data.bus];
            }
            console.log("⚠️ Bus already exists in map");
            return prevBuses;
          });

          // Also refresh the active buses list
          fetchActiveBuses();
        });

        socketRef.current.on("busGpsActivated", (data) => {
          console.log("🚀 Bus GPS activated:", data);
          // Update the specific bus in the buses array
          setBuses((prevBuses) => {
            return prevBuses.map((bus) => {
              if (bus._id === data.busId) {
                const updatedBus = {
                  ...bus,
                  currentLocation: data.currentLocation,
                  hasValidGps: true,
                  gpsStatus: 'active',
                  isOnline: true
                };
                
                // If this is the selected bus, automatically calculate ETA
                if (selectedBus && selectedBus._id === data.busId) {
                  console.log("🎯 Selected bus GPS activated, calculating ETA...");
                  setTimeout(() => {
                    calculateSelectedBusEta(updatedBus);
                  }, 1000); // Small delay to ensure state is updated
                }
                
                return updatedBus;
              }
              return bus;
            });
          });
          
          // Also refresh the active buses list to get latest data
          fetchActiveBuses();
        });

        socketRef.current.on("tracking_started", (data) => {
          console.log("Tracking started:", data);
          if (data.success && data.busInfo) {
            setTrackingBus(data.busInfo);
            if (data.busInfo.eta) {
              setEta(data.busInfo.eta);
              
              // Check if route data is available and fetch it separately for 3G optimization
              if (data.busInfo.eta.hasRoute && !data.busInfo.eta.route) {
                console.log('🛣️ Fetching route data separately for tracking started (3G optimization)');
                fetchRouteData(data.busInfo._id, data.busInfo.currentLocation, userLocation);
              } else if (data.busInfo.eta.route) {
                // Legacy support for full route data
                setRoute(data.busInfo.eta.route);
              }
            }
          }
        });

        socketRef.current.on("error", (error) => {
          console.error("❌ Socket error:", error);
          if (error && typeof error === "object") {
            console.error("Error details:", {
              message: error.message,
              type: error.type,
              description: error.description,
              context: error.context,
              stack: error.stack,
            });

            // Enhanced logging for validation errors
            if (error.context && error.requiredFields) {
              console.error("❌ Socket validation error:", error.message);
              console.error("Context:", error.context);
              console.error("Required fields:", error.requiredFields);
              console.error("Received data:", error.received);
            }
          } else {
            console.error("Error string:", String(error));
          }
        });

        socketRef.current.on("connect_error", (error) => {
          console.error("❌ MapPage connection error:", error);
          if (error && typeof error === "object") {
            console.error("Connection error details:", {
              message: error.message,
              type: error.type,
              description: error.description,
              context: error.context,
            });
          } else {
            console.error("Connection error string:", String(error));
          }
          setConnectionStatus("disconnected");
        });

        socketRef.current.on("connect_timeout", () => {
          console.error("❌ MapPage connection timeout");
          setConnectionStatus("disconnected");
        });
      } catch (error) {
        console.error("Backend connection failed:", error);
        setConnectionStatus("disconnected");
        
        // Start polling on connection failure with adaptive interval
        if (!pollingRef.current) {
          const adaptiveInterval = getAdaptiveInterval();
          console.log(`⏱️ Starting polling due to connection failure with ${adaptiveInterval}ms interval...`);
          pollingRef.current = setInterval(fetchActiveBuses, adaptiveInterval);
          fetchActiveBuses();
        }
      }
    };

    connectToBackend();

    // Cleanup function
    return () => {
      if (socketRef.current) {
        // Clear refresh interval
        if (socketRef.current.refreshInterval) {
          clearInterval(socketRef.current.refreshInterval);
        }
        
        // Remove network change listener if exists
        if ("connection" in navigator && networkListenerRef.current) {
          navigator.connection.removeEventListener('change', networkListenerRef.current);
          networkListenerRef.current = null;
        }
        
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      if (pollingRef.current) {
        console.log("🧹 Cleaning up polling interval");
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, []);

  // --- Fetch active buses ---
  const fetchActiveBuses = async () => {
    try {
      console.log("🔄 Fetching active buses...");
      const response = await fetch("http://localhost:5005/api/tracking/active-buses");
      if (response.ok) {
        const data = await response.json();
        console.log("📡 Raw API response:", data);
        console.log("📡 Raw buses data:", data.data);
        
        // Process and validate bus data
        const processedBuses = (data.data || []).map((bus, index) => {
          console.log(`🔍 Processing bus ${index + 1} from API:`, {
            rawBus: bus,
            busNumber: bus.busNumber,
            driverLicenseNumber: bus.driverLicenseNumber,
            driverName: bus.driverName,
            driverId: bus.driverId,
            currentLocation: bus.currentLocation,
            gpsStatus: bus.gpsStatus,
            hasValidGps: bus.hasValidGps
          });
          
          // Validate that we have essential data
          const hasValidData = bus.busNumber && bus.busNumber !== 'N/A' && 
                              bus.driverLicenseNumber && bus.driverLicenseNumber !== 'N/A' &&
                              bus.driverName && bus.driverName !== 'Unknown Driver';
          
          console.log(`🔍 Bus ${index + 1} data validation:`, {
            hasValidData: hasValidData,
            busNumber: bus.busNumber,
            driverLicenseNumber: bus.driverLicenseNumber,
            driverName: bus.driverName
          });
          
          // Create clean bus object with proper fallbacks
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
            // Direct lat/lng access for easier map rendering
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
          
          console.log(`✅ Clean API bus ${index + 1} created:`, {
            busNumber: cleanBus.busNumber,
            driverLicenseNumber: cleanBus.driverLicenseNumber,
            driverName: cleanBus.driverName,
            gpsStatus: cleanBus.gpsStatus,
            hasValidGps: cleanBus.hasValidGps,
            currentLocation: cleanBus.currentLocation ? {
              lat: cleanBus.currentLocation.lat,
              lng: cleanBus.currentLocation.lng,
              isGpsActive: cleanBus.currentLocation.isGpsActive
            } : 'No location data'
          });
          
          return cleanBus;
        });
        
        console.log("🎯 FINAL PROCESSED BUSES FOR FRONTEND:");
        processedBuses.forEach((bus, index) => {
          console.log(`🚌 Frontend Bus ${index + 1}:`, {
            busNumber: bus.busNumber,
            driverLicenseNumber: bus.driverLicenseNumber,
            driverName: bus.driverName,
            gpsStatus: bus.gpsStatus,
            hasValidGps: bus.hasValidGps,
            currentLocation: bus.currentLocation ? {
              lat: bus.currentLocation.lat,
              lng: bus.currentLocation.lng,
              isGpsActive: bus.currentLocation.isGpsActive
            } : 'No location data'
          });
        });
        
        setBuses(processedBuses);
        console.log(`📍 Set ${processedBuses.length} processed buses in state`);
      } else {
        console.error("❌ Polling failed:", response.statusText);
      }
    } catch (error) {
      console.error("❌ Polling failed:", error);
    }
  };

  // --- Calculate ETA for selected bus ---
  const calculateSelectedBusEta = async (bus) => {
    // Enhanced guard clauses with detailed validation using helper function
    if (!isValidLocation(userLocation)) {
      console.warn(
        "⚠️ Cannot calculate ETA: user location not available or invalid format"
      );
      console.warn("User location:", userLocation);
      return;
    }

    // Use the new helper function to get bus location
    const busLocation = getBusLocation(bus);
    if (!isValidLocation(busLocation)) {
      console.warn(
        "⚠️ Cannot calculate ETA: bus location data missing or invalid"
      );
      console.warn("Bus object:", bus);
      console.warn("Bus location found:", busLocation);
      console.warn("Available bus properties:", Object.keys(bus));
      
      // Check if it's a null coordinates issue
      let errorMessage = "This bus doesn't have GPS location data yet.";
      let driverAction = "Please try again later";
      
      if (bus.currentLocation && 
          (bus.currentLocation.lat === null || bus.currentLocation.lng === null)) {
        errorMessage = "This bus driver hasn't started GPS tracking yet.";
        driverAction = "Ask driver to start their shift and enable GPS";
        console.warn("📍 Null coordinates detected - driver needs to start GPS tracking");
      } else if (bus.gpsStatus === 'inactive') {
        errorMessage = "GPS tracking is inactive for this bus.";
        driverAction = "Ask driver to restart GPS tracking";
      } else if (!bus.hasValidGps) {
        errorMessage = "GPS data is not available for this bus.";
        driverAction = "Contact the driver to check GPS status";
      }
      
      // Try to show a helpful error message to the user
      setSelectedBusEta({
        error: "Bus location not available",
        message: errorMessage,
        fallback: true,
        driverAction: driverAction,
        gpsStatus: bus.gpsStatus || 'unknown',
        hasValidGps: bus.hasValidGps || false
      });
      return;
    }

    if (!bus._id) {
      console.warn("⚠️ Cannot calculate ETA: bus ID missing");
      console.warn("Bus ID:", bus._id);
      return;
    }

    console.log("✅ All location data valid, calculating ETA...");
    console.log("User location:", userLocation);
    console.log("Bus location:", busLocation);

    setCalculatingEta(true);
    
    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
    
    try {
      const response = await fetch(
        `http://localhost:5005/api/bus/${bus._id}/route`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            userLocation: {
              lat: userLocation[0],
              lng: userLocation[1],
            },
          }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        console.log("📊 ETA API Response:", data);
        
        if (data.success && data.data && data.data.eta) {
          console.log("✅ ETA calculated successfully:", data.data.eta);
          setSelectedBusEta(data.data.eta);
        } else {
          console.warn("⚠️ ETA calculation failed: no ETA data in response");
          console.warn("Response data:", data);
          
          // Try fallback calculation
          const fallbackEta = calculateFallbackEta(userLocation, busLocation);
          if (fallbackEta) {
            console.log("🔄 Using fallback ETA calculation:", fallbackEta);
            setSelectedBusEta(fallbackEta);
          }
        }
      } else {
        const errorText = await response.text();
        console.error(
          "❌ Failed to calculate ETA:",
          response.status,
          response.statusText
        );
        console.error("Error response:", errorText);
        
        // Try fallback calculation on API error
        const fallbackEta = calculateFallbackEta(userLocation, busLocation);
        if (fallbackEta) {
          console.log("🔄 Using fallback ETA after API error:", fallbackEta);
          setSelectedBusEta(fallbackEta);
        }
      }
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        console.error("⏰ ETA calculation timed out after 15 seconds");
        
        // Try fallback calculation on timeout
        const fallbackEta = calculateFallbackEta(userLocation, busLocation);
        if (fallbackEta) {
          console.log("🔄 Using fallback ETA after timeout:", fallbackEta);
          setSelectedBusEta(fallbackEta);
        }
      } else {
        console.error("❌ Error calculating ETA:", error.message || error);
        console.error("Full error object:", error);
        
        // Try fallback calculation on any error
        const fallbackEta = calculateFallbackEta(userLocation, busLocation);
        if (fallbackEta) {
          console.log("🔄 Using fallback ETA after error:", fallbackEta);
          setSelectedBusEta(fallbackEta);
        }
      }
    } finally {
      setCalculatingEta(false);
    }
  };

  // --- Fallback ETA calculation ---
  const calculateFallbackEta = (userLoc, busLoc) => {
    try {
      // Normalize locations to [lat, lng] format
      const userLocation = normalizeLocation(userLoc);
      const busLocation = normalizeLocation(busLoc);
      
      if (!userLocation || !busLocation) {
        console.error("❌ Cannot normalize locations for fallback ETA");
        return null;
      }
      
      // Simple distance calculation using Haversine formula
      const R = 6371; // Earth's radius in km
      const dLat = toRadians(busLocation[0] - userLocation[0]);
      const dLng = toRadians(busLocation[1] - userLocation[1]);
      
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(userLocation[0])) * Math.cos(toRadians(busLocation[0])) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distanceKm = R * c;
      
      // Assume average bus speed of 25 km/h in city traffic
      const avgSpeedKmh = 25;
      const durationHours = distanceKm / avgSpeedKmh;
      const durationMinutes = Math.ceil(durationHours * 60);
      
      const now = new Date();
      const arrivalTime = new Date(now.getTime() + (durationMinutes * 60 * 1000));
      
      return {
        arrivalTime: arrivalTime,
        minutesRemaining: durationMinutes,
        distance: distanceKm * 1000, // Convert to meters
        fallback: true
      };
    } catch (error) {
      console.error("❌ Fallback ETA calculation failed:", error);
      return null;
    }
  };

  // Helper function for radians conversion
  const toRadians = (degrees) => {
    return degrees * (Math.PI / 180);
  };

  // --- Start tracking a bus ---
  const startTrackingBus = async (bus) => {
    // Extract userId with fallback support
    const userId = user?._id || user?.id;
    // Extract busId with comprehensive fallback support
    const busId = bus?._id || bus?.id || bus?.busId;

    // Comprehensive debug logging
    console.log("🔍 Debug - startTrackingBus called");
    console.log("User ready:", userId);
    console.log("Bus ready:", busId);
    console.log("User object:", user);
    console.log("Socket connected:", socketRef.current?.connected);
    console.log("User location:", userLocation);
    console.log("Socket ref exists:", !!socketRef.current);

    // Additional debug info
    debugUserReadiness();

    // Check if userId is available
    if (!userId) {
      console.warn("⚠️ Cannot start tracking: missing userId");
      console.warn("User object:", user);
      console.warn("Extracted userId:", userId);
      return;
    }

    // Check if busId is available
    if (!busId) {
      console.warn("⚠️ Cannot start tracking: missing busId");
      console.warn("Bus object:", bus);
      console.warn("Extracted busId:", busId);
      console.warn("Available bus properties:", Object.keys(bus));
      
      // Try to find the bus ID in other possible fields
      const alternativeBusId = bus.busId || bus.id || bus._id;
      if (alternativeBusId) {
        console.log("🔧 Found alternative bus ID:", alternativeBusId);
        // Update the bus object with the correct ID
        bus._id = alternativeBusId;
        console.log("✅ Updated bus object with _id:", bus);
      } else {
        console.error("❌ No valid bus ID found in any field");
        return;
      }
    }

    // Check if socket is connected
    if (!socketRef.current || !socketRef.current.connected) {
      console.warn("⚠️ Cannot start tracking: socket not connected");
      console.warn("Socket ref:", !!socketRef.current);
      console.warn("Socket connected:", socketRef.current?.connected);
      return;
    }

    // Check if user location is available
    if (!userLocation || !isValidLocation(userLocation)) {
      console.warn("⚠️ Cannot start tracking: invalid user location");
      console.warn("User location:", userLocation);
      console.warn("Location valid:", isValidLocation(userLocation));
      return;
    }

    // All validations passed - proceed with tracking
    try {
      const trackingData = {
        userId: userId,
        busNumber: bus.busNumber,
        location: {
          lat: userLocation[0],
          lng: userLocation[1],
        },
      };

      socketRef.current.emit("track_bus", trackingData);

      console.log(
        "✅ Tracking started for bus:",
        bus.busNumber,
        "by user:",
        userId
      );
      console.log("Tracking data:", trackingData);
    } catch (error) {
      console.error("❌ Error starting bus tracking:", error);
    }
  };

  // --- Stop tracking ---
  const stopTracking = () => {
    if (socketRef.current) {
      socketRef.current.emit("stop_tracking");
    }
    setTrackingBus(null);
    setEta(null);
    setRoute(null);
    setSelectedBusEta(null);
    setCalculatingEta(false);
  };

  // Show loading state if user data is not available
  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Loading user data...</p>
          <p className="text-gray-500 text-sm mt-2">
            Please wait while we authenticate your session
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full">
      <MapContainer
        center={userLocation || [12.9716, 77.5946]} // Default to Bangalore coordinates
        zoom={13}
        style={{ height: "100%", width: "100%" }}
      >
        {/* Primary CartoDB tiles (more reliable) */}
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"
          maxZoom={19}
          minZoom={1}
          subdomains={['a', 'b', 'c', 'd']}
          tileSize={256}
          zoomOffset={0}
          updateWhenZooming={false}
          keepBuffer={2}
          maxNativeZoom={18}
          errorTileUrl="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
          eventHandlers={{
            tileerror: (e) => {
              console.error('CartoDB tile loading error:', e);
              setTileErrors(prev => prev + 1);
            },
            tileload: (e) => {
              console.log('CartoDB tile loaded successfully:', e);
              setMapTilesLoaded(true);
            }
          }}
        />
        
        {/* Fallback OpenStreetMap tiles */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          minZoom={1}
          subdomains={['a', 'b', 'c']}
          tileSize={256}
          zoomOffset={0}
          opacity={0.8}
          zIndex={1}
          eventHandlers={{
            tileerror: (e) => {
              console.error('OpenStreetMap tile loading error:', e);
            },
            tileload: (e) => {
              console.log('OpenStreetMap tile loaded successfully:', e);
            }
          }}
        />
        
        {/* Additional fallback - Stamen tiles */}
        <TileLayer
          attribution='Map tiles by <a href="http://stamen.com">Stamen Design</a>'
          url="https://stamen-tiles-{s}.a.ssl.fastly.net/toner-lite/{z}/{x}/{y}.png"
          maxZoom={20}
          minZoom={0}
          subdomains={['a', 'b', 'c', 'd']}
          tileSize={256}
          zoomOffset={0}
          opacity={0.6}
          zIndex={2}
          eventHandlers={{
            tileerror: (e) => {
              console.error('Stamen tile loading error:', e);
            },
            tileload: (e) => {
              console.log('Stamen tile loaded successfully:', e);
            }
          }}
        />

        {/* Recenter map when user location changes */}
        {userLocation && <RecenterMap userLocation={userLocation} />}

        {/* User location marker */}
        {userLocation && (
          <Marker position={userLocation} icon={userIcon}>
            <Popup>
              <div className="text-center">
                <strong>Your Current Location</strong>
                <br />
                📍 Current Position
                <br />
                <small>
                  Lat: {userLocation[0].toFixed(6)}
                  <br />
                  Lng: {userLocation[1].toFixed(6)}
                </small>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Bus markers */}
        {buses.map((bus) => {
          // Use the new helper function to get bus location
          const busLocation = getBusLocation(bus);
          const hasLocation = isValidLocation(busLocation);
          const isOnline = bus.isOnline;
          const hasValidGps = bus.hasValidGps || false;
          const hasNullCoordinates = bus.currentLocation && 
            (bus.currentLocation.lat === null || bus.currentLocation.lng === null);

          // Skip buses without valid GPS unless user wants to see all buses
          if (!hasLocation && !hasValidGps && !isOnline && !showAllBuses) {
            return null;
          }

          // For buses without location but online, use a default position or user location
          const position = hasLocation
            ? normalizeLocation(busLocation)
            : userLocation || [12.9716, 77.5946]; // Default to Bangalore if no user location

          return (
            <Marker
              key={bus._id || bus.busId || bus.id}
              position={position}
              icon={createBusIcon(bus.driverLicenseNumber || bus.busNumber || "BUS001")}
              eventHandlers={{
                click: () => {
                  console.log("🚌 Bus clicked:", bus);
                  console.log("🚌 Bus ID fields:", {
                    _id: bus._id,
                    id: bus.id,
                    busId: bus.busId,
                    busNumber: bus.busNumber
                  });
                  setSelectedBus(bus);
                },
              }}
            >
              <Popup>
                <div className="text-center">
                  <div className="font-bold text-lg text-blue-600">
                    {bus.driverLicenseNumber || bus.busNumber || "BUS001"}
                  </div>
                  {bus.driverLicenseNumber && bus.driverLicenseNumber !== bus.busNumber && (
                    <div className="text-xs text-gray-500 mt-1">
                      Bus: {bus.busNumber}
                    </div>
                  )}
                  <div className="text-sm text-gray-600 mt-1">
                    Status:{" "}
                    <span
                      className={`font-semibold ${
                        bus.status === "moving"
                          ? "text-green-600"
                          : "text-yellow-600"
                      }`}
                    >
                      {bus.status || "Unknown"}
                    </span>
                  </div>
                  {hasNullCoordinates && (
                    <div className="text-xs text-orange-600 mt-1 bg-orange-50 px-2 py-1 rounded">
                      ⚠️ GPS not started
                    </div>
                  )}
                  {bus.gpsStatus && (
                    <div className="text-xs mt-1">
                      GPS: <span className={`font-medium ${
                        bus.gpsStatus === 'active' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {bus.gpsStatus}
                      </span>
                    </div>
                  )}
                  {bus.driverName && (
                    <div className="text-sm text-gray-500">
                      Driver: {bus.driverName}
                    </div>
                  )}
                  {bus.driverLicenseNumber && bus.driverLicenseNumber !== bus.busNumber && (
                    <div className="text-sm text-gray-500">
                      Bus: {bus.busNumber}
                    </div>
                  )}
                  {!hasLocation && (
                    <div className="text-xs text-orange-500 mt-1">
                      Getting location...
                    </div>
                  )}
                  <div className="text-xs text-gray-400 mt-2">
                    Click to track this bus
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Route line between user and tracked bus */}
        {route && userLocation && trackingBus && (
          <Polyline
            positions={[
              userLocation,
              [
                trackingBus.currentLocation?.lat || trackingBus.lat,
                trackingBus.currentLocation?.lng || trackingBus.lng,
              ],
            ]}
            color={trackingBus.status === "moving" ? "#10B981" : "#F59E0B"}
            weight={4}
            opacity={0.8}
            dashArray={trackingBus.status === "moving" ? "0" : "10, 10"}
          />
        )}

        {/* Route path if available */}
        {route && route.length > 2 && (
          <Polyline
            positions={route.map((coord) => [coord.lat, coord.lng])}
            color="#3B82F6"
            weight={3}
            opacity={0.6}
            dashArray="5, 5"
          />
        )}
      </MapContainer>

      {/* Map tiles loading indicator */}
      {!mapTilesLoaded && (
        <div className="absolute top-4 right-4 bg-yellow-100 border border-yellow-400 text-yellow-700 px-3 py-2 rounded z-40">
          <div className="flex items-center">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600 mr-2"></div>
            Loading map tiles...
          </div>
        </div>
      )}
      
      {/* Tile error indicator */}
      {tileErrors > 0 && (
        <div className="absolute top-4 left-4 bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded z-40">
          <div className="flex items-center">
            <span className="text-red-600 mr-2">⚠️</span>
            Map tiles failed to load ({tileErrors} errors)
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="absolute top-6 right-6 z-[1000]">
        <button
          onClick={() => setShowAllBuses(!showAllBuses)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors shadow-lg ${
            showAllBuses
              ? "bg-blue-100 text-blue-700 border border-blue-200"
              : "bg-white text-gray-600 border border-gray-200"
          }`}
        >
          {showAllBuses ? "GPS Buses Only" : "Show All Buses"}
        </button>
      </div>

      {/* ETA Display Card */}
      <div className="absolute top-6 left-1/2 transform -translate-x-1/2 z-[1000]">
        <div className="bg-white rounded-2xl shadow-xl p-6 flex flex-col w-[320px] border border-gray-200">
          {trackingBus ? (
            <>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                  <span className="text-xl font-bold text-gray-800">
                    {trackingBus.driverLicenseNumber || trackingBus.busNumber || "BUS001"}
                  </span>
                  {trackingBus.driverLicenseNumber && trackingBus.driverLicenseNumber !== trackingBus.busNumber && (
                    <div className="text-xs text-gray-500 mt-1">
                      Bus: {trackingBus.busNumber}
                    </div>
                  )}
                </div>
                <button
                  onClick={stopTracking}
                  className="text-red-500 hover:text-red-700 text-sm font-medium"
                >
                  Stop Tracking
                </button>
              </div>

              {eta ? (
                <div className="space-y-3">
                  {/* Main ETA Display */}
                  <div className="bg-gradient-to-r from-blue-50 to-green-50 p-4 rounded-xl">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-blue-600 mb-1">
                        {eta.minutesRemaining}
                      </div>
                      <div className="text-sm text-gray-600">
                        minutes remaining
                      </div>
                    </div>
                  </div>

                  {/* Additional Info */}
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-gray-600">Distance</div>
                      <div className="font-semibold text-gray-800">
                        {(eta.distance / 1000).toFixed(1)} km
                      </div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-gray-600">Status</div>
                      <div
                        className={`font-semibold ${
                          trackingBus.status === "moving"
                            ? "text-green-600"
                            : "text-yellow-600"
                        }`}
                      >
                        {trackingBus.status}
                      </div>
                    </div>
                  </div>

                  {/* Arrival Time */}
                  <div className="text-center text-sm text-gray-600">
                    Arriving at{" "}
                    {eta.arrivalTime
                      ? new Date(eta.arrivalTime).toLocaleTimeString()
                      : "Calculating..."}
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <span className="text-sm text-gray-600">
                    Calculating ETA...
                  </span>
                </div>
              )}
            </>
          ) : selectedBus ? (
            <>
              <div className="text-center mb-4">
                <span className="text-xl font-bold text-gray-800">
                  {selectedBus.driverLicenseNumber || selectedBus.busNumber || "BUS001"}
                </span>
                {selectedBus.driverLicenseNumber && selectedBus.driverLicenseNumber !== selectedBus.busNumber && (
                  <div className="text-xs text-gray-500 mt-1">
                    Bus: {selectedBus.busNumber}
                  </div>
                )}
                <div className="text-sm text-gray-600 mt-1">
                  Status:{" "}
                  <span
                    className={`font-semibold ${
                      selectedBus.status === "moving"
                        ? "text-green-600"
                        : "text-yellow-600"
                    }`}
                  >
                    {selectedBus.status || "Unknown"}
                  </span>
                </div>
              </div>

              {/* Show ETA if available */}
              {calculatingEta ? (
                <div className="mb-4 text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <span className="text-sm text-gray-600">
                    Calculating ETA...
                  </span>
                  <div className="mt-2 text-xs text-gray-500">
                    This may take up to 15 seconds
                  </div>
                  <button
                    onClick={() => {
                      console.log("🔄 Manual ETA retry requested");
                      setCalculatingEta(false);
                      setTimeout(() => {
                        calculateSelectedBusEta(selectedBus);
                      }, 500);
                    }}
                    className="mt-2 px-3 py-1 bg-blue-100 text-blue-700 text-xs rounded-md hover:bg-blue-200 transition-colors"
                  >
                    Cancel & Retry
                  </button>
                </div>
              ) : selectedBusEta ? (
                <div className="mb-4 space-y-3">
                  {/* Check if it's an error case */}
                  {selectedBusEta.error ? (
                    <div className="p-3 rounded-xl bg-gradient-to-r from-red-50 to-rose-50 border border-red-200">
                      <div className="text-center">
                        <div className="text-lg font-bold text-red-600 mb-1">
                          {selectedBusEta.error}
                        </div>
                        <div className="text-xs text-red-500 mb-2">
                          {selectedBusEta.message}
                        </div>
                        {selectedBusEta.driverAction && (
                          <div className="text-xs text-orange-600 font-medium bg-orange-50 px-2 py-1 rounded">
                            💡 {selectedBusEta.driverAction}
                          </div>
                        )}
                        {selectedBusEta.gpsStatus && (
                          <div className="text-xs text-gray-500 mt-1">
                            GPS Status: <span className={`font-medium ${
                              selectedBusEta.gpsStatus === 'active' ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {selectedBusEta.gpsStatus}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* ETA Display */}
                      <div className={`p-3 rounded-xl ${
                        selectedBusEta.fallback 
                          ? "bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200" 
                          : "bg-gradient-to-r from-blue-50 to-green-50"
                      }`}>
                        <div className="text-center">
                          <div className={`text-2xl font-bold mb-1 ${
                            selectedBusEta.fallback ? "text-orange-600" : "text-blue-600"
                          }`}>
                            {selectedBusEta.minutesRemaining}
                          </div>
                          <div className="text-xs text-gray-600">
                            minutes remaining
                          </div>
                          {selectedBusEta.fallback && (
                            <div className="mt-1 text-xs text-orange-600 font-medium">
                              ⚠️ Estimated (no route data)
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Additional ETA Info */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-gray-50 p-2 rounded-lg">
                      <div className="text-gray-600">Distance</div>
                      <div className="font-semibold text-gray-800">
                        {(selectedBusEta.distance / 1000).toFixed(1)} km
                      </div>
                    </div>
                    <div className="bg-gray-50 p-2 rounded-lg">
                      <div className="text-gray-600">Arrival</div>
                      <div className="font-semibold text-gray-800">
                        {selectedBusEta.arrivalTime
                          ? new Date(
                              selectedBusEta.arrivalTime
                            ).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Calculating..."}
                      </div>
                    </div>
                  </div>

                  {/* Retry Button */}
                  <div className="text-center">
                    <button
                      onClick={() => {
                        console.log("🔄 Manual ETA refresh requested");
                        setSelectedBusEta(null);
                        calculateSelectedBusEta(selectedBus);
                      }}
                      className="px-3 py-1 bg-gray-100 text-gray-700 text-xs rounded-md hover:bg-gray-200 transition-colors"
                    >
                      Refresh ETA
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mb-4 text-center py-2">
                  <span className="text-xs text-gray-500 mb-2 block">
                    ETA not available
                  </span>
                  <button
                    onClick={() => calculateSelectedBusEta(selectedBus)}
                    className="px-3 py-1 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-700 transition-colors"
                  >
                    Calculate ETA
                  </button>
                </div>
              )}

              <button
                onClick={() => startTrackingBus(selectedBus)}
                disabled={!isUserReadyForTracking()}
                className={`py-3 px-6 rounded-xl text-sm font-semibold transition-all duration-200 shadow-lg ${
                  isUserReadyForTracking()
                    ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 cursor-pointer"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                }`}
              >
                {isUserReadyForTracking()
                  ? "Start Tracking This Bus"
                  : "Loading... (Waiting for user data)"}
              </button>
            </>
          ) : (
            <>
              <div className="text-center">
                <div className="text-xl font-bold text-gray-800 mb-2">
                  🚌 Select a Bus to Track
                </div>
                <div className="text-sm text-gray-600">
                  Tap on any bus marker on the map
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  {(() => {
                    const visibleBuses = buses.filter(bus => {
                      const busLocation = getBusLocation(bus);
                      const hasLocation = isValidLocation(busLocation);
                      const hasValidGps = bus.hasValidGps || false;
                      const isOnline = bus.isOnline;
                      return hasLocation || hasValidGps || isOnline || showAllBuses;
                    });
                    
                    const gpsBuses = buses.filter(bus => {
                      const busLocation = getBusLocation(bus);
                      const hasLocation = isValidLocation(busLocation);
                      const hasValidGps = bus.hasValidGps || false;
                      return hasLocation || hasValidGps;
                    });
                    
                    if (showAllBuses) {
                      return `${visibleBuses.length} buses visible (${gpsBuses.length} with GPS)`;
                    } else {
                      return `${visibleBuses.length} buses with GPS available`;
                    }
                  })()}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

    </div>
  );
}
