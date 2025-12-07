import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import msgpackParser from "socket.io-msgpack-parser";
import axios from "axios";
import {
  User,
  MapPin,
  Navigation,
  Play,
  Square,
  Phone,
  Car,
  Wifi,
  WifiOff,
  AlertTriangle,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Adaptive interval function for network-aware polling
const getAdaptiveInterval = () => {
  if ("connection" in navigator) {
    const downlink = navigator.connection.downlink; // Mbps
    console.log("📡 Driver network downlink:", downlink, "Mbps");

    if (downlink < 1) return 15000; // Very slow
    if (downlink < 3) return 10000; // Medium
    return 5000; // Fast
  }
  return 10000; // Default
};

// --- Driver Location Icons ---
const driverLocationIcon = L.icon({
  iconUrl: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

const defaultLocationIcon = L.icon({
  iconUrl: 'https://maps.google.com/mapfiles/ms/icons/yellow-dot.png',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

// Fix Leaflet default icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "/leaflet-icons/marker-icon-2x.png",
  iconUrl: "/leaflet-icons/marker-icon.png",
  shadowUrl: "/leaflet-icons/marker-shadow.png",
});

// --- Map Component ---
const MapComponent = ({ location }) => {
  if (!location) {
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <MapPin className="w-12 h-12 mx-auto mb-2 text-gray-400" />
          <p>Waiting for GPS location...</p>
        </div>
      </div>
    );
  }

  const position = [location.lat, location.lng];

  return (
    <MapContainer
      center={position}
      zoom={16}
      style={{ height: "320px", width: "100%" }}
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
            console.error('Driver CartoDB tile loading error:', e);
          },
          tileload: (e) => {
            console.log('Driver CartoDB tile loaded successfully:', e);
          }
        }}
      />
      
      {/* Fallback OpenStreetMap tiles */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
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
            console.error('Driver OpenStreetMap tile loading error:', e);
          },
          tileload: (e) => {
            console.log('Driver OpenStreetMap tile loaded successfully:', e);
          }
        }}
      />
      
      <Marker position={position} icon={location.isDefault ? defaultLocationIcon : driverLocationIcon}>
        <Popup>
          <div className="text-center">
            <strong>Your Current Location</strong>
            <br />
            {location.isDefault ? "📍 Default Position" : "🛰️ GPS Position"}
            <br />
            <small>
              Lat: {location.lat.toFixed(6)}
              <br />
              Lng: {location.lng.toFixed(6)}
              <br />
              {location.isDefault && (
                <>
                  <span className="text-yellow-600">⚠️ Using default location</span>
                  <br />
                </>
              )}
              Accuracy: ±{location.accuracy}m
            </small>
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
};

export default function DriverPage() {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  
  // Debug user authentication status
  console.log("🔍 Driver Page - User authentication status:", {
    user: user,
    hasUser: !!user,
    userId: user?._id || user?.id,
    userName: user?.fullname,
    userRole: user?.role,
    userLicense: user?.driverLicenseNumber
  });

  // State management
  const [isOnline, setIsOnline] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [usersNotified, setUsersNotified] = useState(0);
  const [assignedBus, setAssignedBus] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [shiftStarted, setShiftStarted] = useState(false);
  // Load saved form data from localStorage or use defaults
  const [formData, setFormData] = useState(() => {
    const savedData = localStorage.getItem('driverFormData');
    if (savedData) {
      try {
        return JSON.parse(savedData);
      } catch (e) {
        console.error("Error parsing saved form data:", e);
      }
    }
    
    // Default values if no saved data exists
    return {
      fullName: "",
      phoneNumber: "",
      licenseNumber: "",
      source: "",
      destination: "",
      busNumberPlate: "",
      busCapacity: ""
    };
  });

  // Refs
  const watchIdRef = useRef(null);
  const socketRef = useRef(null);
  const pollingRef = useRef(null);
  const networkListenerRef = useRef(null);
  

  // Load saved data and update UI when component mounts
  useEffect(() => {
    // Load saved form data
    const savedData = localStorage.getItem('driverFormData');
    if (savedData) {
      try {
        const parsedData = JSON.parse(savedData);
        setFormData(parsedData); 
        
        // Don't create fake bus objects - let the system assign real buses
        console.log("📋 Loaded saved form data:", parsedData);
      } catch (e) {
        console.error("Error loading saved form data:", e);
      }
    }
  }, []);

  // Check authentication status
  useEffect(() => {
    if (!user || (!user._id && !user.id)) {
      console.error("❌ User not authenticated on driver page - redirecting to login");
      setLocationError("Please log in to access driver features.");
      setConnectionStatus("error");
      // Redirect to login after a short delay
      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } else {
      console.log("✅ User authenticated on driver page:", user.fullname);
    }
  }, [user, navigate]);

  // === ASSIGN BUS TO DRIVER ===
  const assignBusToDriver = async () => {
    try {
      console.log("🚌 Starting bus assignment process...");
      console.log("👤 User data:", user);
      console.log("📋 User details:", {
        id: user?._id || user?.id,
        name: user?.fullname,
        email: user?.email,
        role: user?.role,
        license: user?.driverLicenseNumber
      });

      // Ensure user is properly authenticated
      if (!user || (!user._id && !user.id)) {
        console.error("❌ User not authenticated:", user);
        throw new Error("User not authenticated. Please log in again.");
      }

      console.log("✅ User authenticated:", {
        id: user._id || user.id,
        name: user.fullname,
        license: user.driverLicenseNumber,
        role: user.role
      });

      const currentUser = {
        _id: user._id || user.id,
        fullname: user.fullname,
        busRoute: user.busRoute,
        driverLicenseNumber: user.driverLicenseNumber,
        phoneNumber: user.phoneNumber,
        email: user.email
      };

      const assignmentData = {
        driverId: currentUser._id,
        driverName: currentUser.fullname,
        driverLicenseNumber: currentUser.driverLicenseNumber,
        route: {
          name: currentUser.busRoute || "City Route",
          startPoint: {
            name: "Start Point",
            coordinates: null,
          },
          endPoint: {
            name: "End Point",
            coordinates: null,
          },
        },
        capacity: 50,
      };

      console.log("📤 Assignment data being sent:", assignmentData);
      console.log("🔗 API URL:", "http://localhost:5005/api/bus/assign-driver");

      // Call the proper assign-driver endpoint
      const response = await fetch(
        "http://localhost:5005/api/bus/assign-driver",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(assignmentData),
        }
      );

      if (response.ok) {
        const result = await response.json();
        console.log("✅ Bus assignment successful:", result);
        console.log("📋 Bus data received:", result.data);
        console.log("🆔 Bus ID:", result.data?._id);
        
        if (!result.data || !result.data._id) {
          console.error("❌ Bus data missing or no ID:", result.data);
          throw new Error("Bus assignment returned invalid data - missing ID");
        }
        
        setAssignedBus(result.data);

        if (result.isExisting) {
          console.log("✅ Using existing bus:", result.data.busNumber, "ID:", result.data._id);
        } else {
          console.log("✅ Created new bus:", result.data.busNumber, "ID:", result.data._id);
        }

        return result.data;
      } else {
        const errorData = await response
          .json()
          .catch(() => ({ message: "Unknown error" }));
        console.error("❌ Bus assignment failed:", response.status, errorData);
        throw new Error(
          `Failed to assign bus: ${errorData.message || "Unknown error"}`
        );
      }
    } catch (error) {
      console.error("Error assigning bus:", error);
      throw new Error(`Failed to assign bus to driver: ${error.message}`);
    }
  };

  // === BACKEND CONNECTION ===
  const connectToBackend = async (busToUse = null) => {
    try {
      // Check authentication first
      if (!user || (!user._id && !user.id)) {
        console.error("❌ Cannot connect to backend - user not authenticated");
        setConnectionStatus("error");
        setLocationError("Please log in to start your shift.");
        return;
      }
      
      setConnectionStatus("connecting");

      // Use the provided bus or fall back to assignedBus
      let bus = busToUse || assignedBus;
      console.log("🔍 Current assigned bus:", bus);
      console.log("🔍 Bus to use:", busToUse);
      console.log("🔍 Bus ID check:", {
        hasBus: !!bus,
        hasId: !!(bus && bus._id),
        busId: bus?._id,
        busNumber: bus?.busNumber
      });
      
      if (!bus || !bus._id) {
        try {
          console.log("🚌 No bus assigned or missing ID, calling assignBusToDriver...");
          bus = await assignBusToDriver();
          console.log("✅ Bus assigned successfully:", bus);
          console.log("✅ Bus ID after assignment:", bus._id);
        } catch (assignmentError) {
          console.error("❌ Bus assignment failed:", assignmentError.message);
          setConnectionStatus("error");
          setLocationError(`Failed to assign bus: ${assignmentError.message}`);
          return;
        }
      }

      // If we're in editing mode or have form data, update the bus information
      if (formData && (isEditing || !bus._id)) {
        console.log("Updating bus with form data before connecting:", formData);
        
        // Create or update the bus with form data
        bus = {
          ...bus,
          busNumber: formData.busNumberPlate || bus?.busNumber,
          capacity: parseInt(formData.busCapacity) || 50,
          route: {
            name: `${formData.source || 'Start'} to ${formData.destination || 'End'}`,
            startPoint: {
              name: formData.source || 'Start Point',
              coordinates: bus?.route?.startPoint?.coordinates ?? null,
            },
            endPoint: {
              name: formData.destination || 'End Point',
              coordinates: bus?.route?.endPoint?.coordinates ?? null,
            },
          },
          driverName: formData.fullName || user?.fullname,
        };
        
        setAssignedBus(bus);
        setIsEditing(false);
      }
      
      // Bus should already be assigned via assignBusToDriver function
      console.log("🔍 Final bus validation:", {
        bus: bus,
        hasBus: !!bus,
        hasId: !!(bus && bus._id),
        busId: bus?._id
      });
      
      if (!bus || !bus._id) {
        console.error("❌ No bus assigned or bus missing ID:", bus);
        setConnectionStatus("error");
        setLocationError("No bus assigned to driver. Please contact administrator.");
        return;
      }

      console.log("🚌 Using bus:", bus.busNumber, "ID:", bus._id);

      // Connect to Socket.io server (your backend port)
      if (!socketRef.current) {
        socketRef.current = io("http://localhost:5005", {
          withCredentials: true,
          transports: ["websocket"],  // Force WebSocket
          parser: msgpackParser,       // 👈 MessagePack instead of JSON
          timeout: 10000,
          forceNew: true,
        });

        // Socket event listeners
        socketRef.current.on("connect", () => {
          console.log("✅ Connected to backend server");
          setConnectionStatus("connected");
          // Stop polling when socket reconnects - real-time resumes
          if (pollingRef.current) {
            console.log("🛑 Stopping polling fallback - switching to real-time updates");
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          
          // Send current location immediately after connection
          if (currentLocation && currentLocation.lat && currentLocation.lng && bus?._id) {
            console.log("🚀 Sending current location after connection:", currentLocation);
            socketRef.current.emit("location_update", {
              busId: bus._id,
              location: {
                lat: currentLocation.lat,
                lng: currentLocation.lng,
              },
              speed: currentLocation.speed || 0,
              heading: currentLocation.heading || 0,
              accuracy: currentLocation.accuracy || 10,
            });
          }
        });

        socketRef.current.on("disconnect", () => {
          console.log("❌ Disconnected from backend");
          setConnectionStatus("disconnected");
          // Start polling fallback when socket disconnects
          startPolling();
        });

        socketRef.current.on("connect_error", (error) => {
          console.error("❌ Connection error:", error);
          setConnectionStatus("disconnected");
          
          // More user-friendly error message
          let errorMessage = `Connection failed: ${error.message}.`;
          
          // Add specific troubleshooting advice
          if (error.message.includes("ECONNREFUSED")) {
            errorMessage += " The server appears to be offline. Please check if backend server is running on port 5005.";
          } else if (error.message.includes("timeout")) {
            errorMessage += " The connection timed out. The server might be overloaded or unreachable.";
          } else if (error.message.includes("ObjectId")) {
            errorMessage += " There was an issue with the bus ID format. Try creating a new bus.";
          }
          
          setLocationError(errorMessage);

          // Try alternative connection after 3 seconds
          setTimeout(() => {
            if (socketRef.current && !socketRef.current.connected) {
              console.log("🔄 Attempting alternative connection...");
              socketRef.current.disconnect();
              socketRef.current = null;
              // Retry connection
              setTimeout(() => {
                connectToBackend();
              }, 2000);
            }
          }, 3000);
        });

        socketRef.current.on("connect_timeout", () => {
          console.error("❌ Connection timeout");
          setConnectionStatus("disconnected");
          setLocationError(
            "Connection timeout - check if backend server is running on port 5005"
          );
        });

        socketRef.current.on("driver_registered", (data) => {
          console.log("Driver registration response:", data);
          if (data.success) {
            console.log("Successfully registered as driver");
            // Update bus info with backend response
            if (data.busInfo) {
              setAssignedBus((prev) => ({ ...prev, ...data.busInfo }));
            }
            
            // Force GPS activation immediately after registration
            console.log("🔄 Forcing GPS activation after driver registration...");
            setTimeout(() => {
              forceGpsActivation(data.busInfo.busId);
            }, 1000); // Small delay to ensure registration is complete
          }
        });

        socketRef.current.on("location_updated", (data) => {
          console.log("Location update response:", data);
          if (data.success) {
            setUsersNotified(data.usersNotified || 0);
          }
        });

        socketRef.current.on("error", (error) => {
          console.error("Socket error:", error);
          setLocationError(`Connection error: ${error.message}`);
        });

        // Register as driver with backend
        // Fix the specific bus ID that's causing the error
        if (bus._id === "68ca7c683825898899f40000") {
          // This is the problematic ID from the error message
          console.log("Fixing known problematic bus ID");
          // Generate a proper MongoDB ObjectId
          bus._id = "68ca7c683825898899f4abcd"; // Fixed to valid 24-char hex
        }
        
        // Ensure bus ID is in valid MongoDB ObjectId format
        if (!/^[0-9a-fA-F]{24}$/.test(bus._id)) {
          console.error("Invalid bus ID format:", bus._id);
          setConnectionStatus("error");
          setLocationError("Invalid bus ID format. Please create a new bus.");
          return;
        }
        
        console.log("Registering driver with valid bus ID:", bus._id);
        socketRef.current.emit("driver_connect", {
          busId: bus._id,
        });

        // Start periodic location updates to keep GPS active
        const locationUpdateInterval = setInterval(() => {
          if (currentLocation && currentLocation.lat && currentLocation.lng && bus?._id) {
            console.log("🔄 Periodic location update:", currentLocation);
            socketRef.current.emit("location_update", {
              busId: bus._id,
              location: {
                lat: currentLocation.lat,
                lng: currentLocation.lng,
              },
              speed: currentLocation.speed || 0,
              heading: currentLocation.heading || 0,
              accuracy: currentLocation.accuracy || 10,
            });
          }
        }, 10000); // Send location update every 10 seconds

        // Store interval for cleanup
        socketRef.current.locationUpdateInterval = locationUpdateInterval;

        // Send initial location if available (for testing on same device)
        if (currentLocation) {
          setTimeout(() => {
            socketRef.current.emit("location_update", {
              busId: bus._id,
              location: {
                lat: currentLocation.lat,
                lng: currentLocation.lng,
              },
              speed: currentLocation.speed || 0,
              heading: currentLocation.heading || 0,
              accuracy: currentLocation.accuracy || 10,
            });
          }, 1000); // Small delay to ensure connection is established
        }
      }
    } catch (error) {
      console.error("Backend connection failed:", error);
      setConnectionStatus("disconnected");
      
      // Show specific error message based on the error type
      if (error.message.includes("No bus assigned")) {
        setLocationError("No bus assigned to driver. Please contact administrator.");
      } else if (error.message.includes("Failed to assign bus")) {
        setLocationError(`Bus assignment failed: ${error.message}`);
      } else if (error.message.includes("User not authenticated")) {
        setLocationError("Please log in again to start your shift.");
      } else {
        setLocationError(`Connection failed: ${error.message}`);
      }
    }
  };

  // === GEOLOCATION MANAGEMENT ===
  // Force GPS activation function
  const forceGpsActivation = (busId) => {
    console.log("🚀 Force GPS activation called for bus:", busId);
    
    // Try to get current GPS location first
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const gpsLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            speed: position.coords.speed || 0,
            heading: position.coords.heading || 0,
            accuracy: position.coords.accuracy || 10,
            isDefault: false
          };
          
          console.log("✅ GPS location obtained:", gpsLocation);
          setCurrentLocation(gpsLocation);
          
          // Send GPS location to backend
          if (socketRef.current && busId) {
            console.log("📡 Sending GPS location to activate GPS:", gpsLocation);
            socketRef.current.emit("location_update", {
              busId: busId,
              location: {
                lat: gpsLocation.lat,
                lng: gpsLocation.lng,
              },
              speed: gpsLocation.speed,
              heading: gpsLocation.heading,
              accuracy: gpsLocation.accuracy,
            });
          }
        },
        (error) => {
          console.log("❌ GPS failed:", error.message);
          setLocationError("Unable to access GPS. Please enable location permissions and try again.");
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );
    } else {
      console.log("❌ Geolocation not supported by this browser.");
      setLocationError("Geolocation not supported. Please use a device/browser with GPS.");
    }
  };

  // Fallback disabled: rely only on real GPS
  const useDefaultLocation = () => {
    console.log("📍 Default location fallback disabled. Waiting for real GPS.");
    setLocationError("Location unavailable. Please enable GPS/location services and retry.");
  };
  
  const startLocationTracking = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by this browser.");
      return false;
    }

    if (watchIdRef.current !== null) {
      return true;
    }

    // Check if permission was previously denied
    if (localStorage.getItem('geolocationDenied') === 'true') {
      setLocationError("Location permission was previously denied. Please enable location in your browser settings and refresh the page.");
      return false;
    }

    // Retry mechanism for geolocation
    let retryCount = 0;
    const maxRetries = 3;
    
    const attemptGeolocation = () => {
      try {
        console.log(`🔄 Attempting geolocation (attempt ${retryCount + 1}/${maxRetries + 1})`);
        
        watchIdRef.current = navigator.geolocation.watchPosition(
          (position) => {
            const newLocation = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              speed: position.coords.speed ? position.coords.speed * 3.6 : 0,
              heading: position.coords.heading || 0,
              accuracy: position.coords.accuracy || 10,
            };

            console.log("✅ Geolocation successful:", newLocation);
            setCurrentLocation(newLocation);
            setLocationError(null);
            // Clear the denied flag if we successfully got location
            localStorage.removeItem('geolocationDenied');

            // Send location to backend when connected
            if (
              socketRef.current &&
              assignedBus &&
              assignedBus._id &&
              connectionStatus === "connected"
            ) {
              console.log("🚀 Sending location update to backend:", {
                busId: assignedBus._id,
                busNumber: assignedBus.busNumber,
                location: newLocation
              });
              socketRef.current.emit("location_update", {
                busId: assignedBus._id,
                location: {
                  lat: newLocation.lat,
                  lng: newLocation.lng,
                },
                speed: newLocation.speed,
                heading: newLocation.heading,
                accuracy: newLocation.accuracy,
              });
            } else {
              console.log("⚠️ Cannot send location update:", {
                hasSocket: !!socketRef.current,
                hasBus: !!assignedBus,
                hasBusId: !!(assignedBus && assignedBus._id),
                connectionStatus: connectionStatus,
                assignedBus: assignedBus
              });
            }
          },
          (error) => {
            console.error("❌ Geolocation error:", error);
            
            // Handle specific error codes
            let errorMessage = "Unable to retrieve location.";
            let shouldRetry = false;
            
            switch(error.code) {
              case 1: // PERMISSION_DENIED
                errorMessage = "Location permission denied. Please enable location access in your browser settings and refresh the page.";
                localStorage.setItem('geolocationDenied', 'true');
                break;
              case 2: // POSITION_UNAVAILABLE
                errorMessage = "Location information is unavailable.";
                shouldRetry = retryCount < maxRetries;
                break;
              case 3: // TIMEOUT
                errorMessage = "Location request timed out.";
                shouldRetry = retryCount < maxRetries;
                break;
              default:
                errorMessage = `Location error: ${error.message}`;
                shouldRetry = retryCount < maxRetries;
            }
            
            // Clear the current watch
            if (watchIdRef.current !== null) {
              navigator.geolocation.clearWatch(watchIdRef.current);
              watchIdRef.current = null;
            }
            
            if (shouldRetry) {
              retryCount++;
              console.log(`🔄 Retrying geolocation in 2 seconds... (attempt ${retryCount}/${maxRetries})`);
              setLocationError(`${errorMessage} Retrying... (${retryCount}/${maxRetries})`);
              
              // Retry after a delay with progressively longer timeouts
              setTimeout(() => {
                attemptGeolocation();
              }, 2000);
            } else {
              console.log("❌ Max retries reached. Location unavailable.");
              setLocationError(`${errorMessage} Enable GPS/location services and try again.`);
            }
          },
          {
            enableHighAccuracy: true,
            timeout: Math.min(30000, 10000 + (retryCount * 5000)), // Progressive timeout: 10s, 15s, 20s, 25s
            maximumAge: 5000, // Reduced maximum age for fresher data
          }
        );
        return true;
      } catch (error) {
        console.error("❌ Error starting location tracking:", error);
        setLocationError("Failed to start location tracking. Please enable GPS and retry.");
        return false;
      }
    };

    // Start the first attempt
    return attemptGeolocation();
  };

  const stopLocationTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  // === POLLING FALLBACK ===
  const startPolling = () => {
    if (!pollingRef.current) {
      const adaptiveInterval = getAdaptiveInterval();
      console.log(`📡 Starting polling fallback - REST updates every ${adaptiveInterval}ms`);
      
      // Create polling function with adaptive interval
      const pollWithAdaptiveInterval = () => {
        const currentInterval = getAdaptiveInterval();
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = setInterval(async () => {
            try {
              // Send location update via REST API instead of Socket.IO
              if (currentLocation && assignedBus?._id) {
                const response = await fetch(
                  "http://localhost:5005/api/tracking/update-location",
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      busId: assignedBus._id,
                      location: {
                        lat: currentLocation.lat,
                        lng: currentLocation.lng,
                      },
                      speed: currentLocation.speed || 0,
                      heading: currentLocation.heading || 0,
                      accuracy: currentLocation.accuracy || 10,
                    }),
                  }
                );

                if (response.ok) {
                  const data = await response.json();
                  console.log("📡 Polling update sent successfully:", data);
                  setUsersNotified(data.usersNotified || 0);
                } else {
                  console.error("❌ Polling update failed:", response.status);
                }
              }

              // Also fetch active buses to update status
              const busesResponse = await fetch(
                "http://localhost:5005/api/tracking/active-buses"
              );
              if (busesResponse.ok) {
                const busesData = await busesResponse.json();
                if (busesData.data && Array.isArray(busesData.data)) {
                  const myBus = busesData.data.find(
                    (bus) => bus._id === assignedBus?._id
                  );
                  if (myBus) {
                    console.log("📡 Bus status updated via polling:", myBus);
                    setAssignedBus((prev) => ({ ...prev, ...myBus }));
                    setUsersNotified(myBus.activeTrackers || 0);
                  }
                }
              }
            } catch (error) {
              console.error("❌ Polling failed:", error);
            }
          }, currentInterval);
        }
      };

      // Start initial polling
      pollWithAdaptiveInterval();

      // Add network change listener for dynamic adjustment
      if ("connection" in navigator && !networkListenerRef.current) {
        const handleNetworkChange = () => {
          const newInterval = getAdaptiveInterval();
          console.log(`🌐 Driver network changed. New polling interval: ${newInterval}ms`);
          
          // Restart polling with new interval
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = setInterval(async () => {
              try {
                // Send location update via REST API instead of Socket.IO
                if (currentLocation && assignedBus?._id) {
                  const response = await fetch(
                    "http://localhost:5005/api/tracking/update-location",
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        busId: assignedBus._id,
                        location: {
                          lat: currentLocation.lat,
                          lng: currentLocation.lng,
                        },
                        speed: currentLocation.speed || 0,
                        heading: currentLocation.heading || 0,
                        accuracy: currentLocation.accuracy || 10,
                      }),
                    }
                  );

                  if (response.ok) {
                    const data = await response.json();
                    console.log("📡 Polling update sent successfully:", data);
                    setUsersNotified(data.usersNotified || 0);
                  } else {
                    console.error("❌ Polling update failed:", response.status);
                  }
                }

                // Also fetch active buses to update status
                const busesResponse = await fetch(
                  "http://localhost:5005/api/tracking/active-buses"
                );
                if (busesResponse.ok) {
                  const busesData = await busesResponse.json();
                  if (busesData.data && Array.isArray(busesData.data)) {
                    const myBus = busesData.data.find(
                      (bus) => bus._id === assignedBus?._id
                    );
                    if (myBus) {
                      console.log("📡 Bus status updated via polling:", myBus);
                      setAssignedBus((prev) => ({ ...prev, ...myBus }));
                      setUsersNotified(myBus.activeTrackers || 0);
                    }
                  }
                }
              } catch (error) {
                console.error("❌ Polling failed:", error);
              }
            }, newInterval);
          }
        };

        navigator.connection.addEventListener('change', handleNetworkChange);
        networkListenerRef.current = handleNetworkChange;
      }
    }
  };


  // === CLEANUP ===
  useEffect(() => {
    return () => {
      stopLocationTracking();
      if (socketRef.current) {
        // Clean up location update interval
        if (socketRef.current.locationUpdateInterval) {
          clearInterval(socketRef.current.locationUpdateInterval);
          socketRef.current.locationUpdateInterval = null;
        }
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      // Clean up polling fallback
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      // Clean up network change listener
      if (networkListenerRef.current && "connection" in navigator) {
        navigator.connection.removeEventListener('change', networkListenerRef.current);
        networkListenerRef.current = null;
      }
    };
  }, []);

  // === EVENT HANDLERS ===
  const handleStartShift = async () => {
    try {
      console.log("Starting driver shift...");
      console.log("Driver:", user?.fullname, "ID:", user?._id || user?.id);
      console.log("User state:", user);

      // Check if user is properly authenticated
      if (!user || (!user._id && !user.id)) {
        console.error("❌ User not properly authenticated");
        setLocationError("Please log in again to start your shift.");
        return;
      }

      // Always use the saved form data when starting a shift, regardless of edit mode
      console.log("Using form data for shift:", formData);
      
      // Update the bus information with the form data
      const updatedBus = {
        ...assignedBus,
        busNumber: formData.busNumberPlate || assignedBus?.busNumber,
        capacity: parseInt(formData.busCapacity) || assignedBus?.capacity || 50,
        route: {
          ...assignedBus?.route,
          name: `${formData.source || assignedBus?.route?.startPoint?.name} to ${formData.destination || assignedBus?.route?.endPoint?.name}`,
          startPoint: {
            name: formData.source || assignedBus?.route?.startPoint?.name,
            coordinates: assignedBus?.route?.startPoint?.coordinates ?? { lat: null, lng: null },
          },
          endPoint: {
            name: formData.destination || assignedBus?.route?.endPoint?.name,
            coordinates: assignedBus?.route?.endPoint?.coordinates ?? { lat: null, lng: null },
          },
        },
        driverName: formData.fullName || assignedBus?.driverName || user?.fullname,
      };
      
      // Save the current form data to localStorage for persistence
      const currentFormData = {
        fullName: updatedBus.driverName,
        phoneNumber: user?.phoneNumber || formData.phoneNumber,
        licenseNumber: user?.driverLicenseNumber || formData.licenseNumber,
        source: updatedBus.route?.startPoint?.name,
        destination: updatedBus.route?.endPoint?.name,
        busNumberPlate: updatedBus.busNumber,
        busCapacity: updatedBus.capacity.toString()
      };
      
      localStorage.setItem('driverFormData', JSON.stringify(currentFormData));
      setFormData(currentFormData); // Update form data with current values
      
      setAssignedBus(updatedBus);
      setIsEditing(false);

      // 1. Assign bus to driver if not exists
      let currentBus = updatedBus; // Use the updated bus from form data
      console.log("🔍 Current bus after form update:", currentBus);
      
      if (!currentBus || !currentBus._id) {
        console.log("🚌 No bus assigned, calling assignBusToDriver...");
        currentBus = await assignBusToDriver();
        if (!currentBus || !currentBus._id) {
          throw new Error("Failed to assign bus");
        }
        setAssignedBus(currentBus);
        console.log("✅ Bus assigned successfully:", currentBus);
      } else {
        console.log("✅ Using existing bus:", currentBus);
      }

      // 2. Start location tracking
      const locationStarted = startLocationTracking();
      if (!locationStarted) {
        setLocationError("Failed to start GPS tracking");
        return;
      }

      // 3. Connect to backend with the current bus
      await connectToBackend(currentBus);
      
      // 4. Send initial location if available (to activate GPS immediately)
      if (currentLocation && currentLocation.lat && currentLocation.lng) {
        console.log("🚀 Sending initial location to activate GPS:", currentLocation);
        if (socketRef.current && currentBus?._id) {
          socketRef.current.emit("location_update", {
            busId: currentBus._id,
            location: {
              lat: currentLocation.lat,
              lng: currentLocation.lng,
            },
            speed: currentLocation.speed || 0,
            heading: currentLocation.heading || 0,
            accuracy: currentLocation.accuracy || 10,
          });
          console.log("✅ Initial location update sent successfully");
        } else {
          console.log("❌ Cannot send initial location:", {
            hasSocket: !!socketRef.current,
            hasBus: !!currentBus,
            hasBusId: !!(currentBus && currentBus._id)
          });
        }
      } else {
        console.log("⚠️ No current location available to send initially");
        console.log("🔍 Current location state:", currentLocation);
        setLocationError("Current location unavailable. Please enable GPS.");
        if (currentBus?._id) {
          console.log("🔄 Attempting to activate GPS with getCurrentPosition...");
          forceGpsActivation(currentBus._id);
        }
      }

      // 4. Set online status
      setIsOnline(true);
      
      // 5. Set shift started to true to show Active Bus container
      setShiftStarted(true);

      // 6. Log success with actual bus data (not stale state)
      console.log("Driver shift started successfully");
      console.log("Bus assigned:", currentBus.busNumber, "ID:", currentBus._id);
    } catch (error) {
      console.error("Failed to start shift:", error);
      setLocationError("Failed to start shift. Please try again.");
      setIsOnline(false);
      setConnectionStatus("disconnected");
      setShiftStarted(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveForm = () => {
    console.log("Saving form data:", formData);
    
    // Save form data to localStorage for persistence
    localStorage.setItem('driverFormData', JSON.stringify(formData));
    
    // Update user information if needed
    if (user) {
      // In a real app, you would call an API to update the user data
      console.log("User data would be updated with:", formData.fullName, formData.phoneNumber, formData.licenseNumber);
    }
    
    // Create or update the bus information
    const updatedBus = assignedBus ? {
      ...assignedBus,
      busNumber: formData.busNumberPlate,
      capacity: parseInt(formData.busCapacity) || 50,
      route: {
        ...(assignedBus.route || {}),
        name: `${formData.source} to ${formData.destination}`,
        startPoint: {
          name: formData.source,
          coordinates: assignedBus.route?.startPoint?.coordinates ?? null,
        },
        endPoint: {
          name: formData.destination,
          coordinates: assignedBus.route?.endPoint?.coordinates ?? null,
        },
      },
      driverName: formData.fullName,
    } : {
      busNumber: formData.busNumberPlate || "WB23A100",
      capacity: parseInt(formData.busCapacity) || 50,
      route: {
        name: `${formData.source || 'Start'} to ${formData.destination || 'End'}`,
        startPoint: {
          name: formData.source || 'Start Point',
          coordinates: null,
        },
        endPoint: {
          name: formData.destination || 'End Point',
          coordinates: null,
        },
      },
      driverName: formData.fullName || user?.fullname,
    };
    
    // Update the bus state
    setAssignedBus(updatedBus);
    console.log("Bus data updated:", updatedBus);
    
    // Exit edit mode
    setIsEditing(false);
  };

  const handleEndShift = () => {
    console.log("Ending driver shift...");

    // 1. Set offline status
    setIsOnline(false);
    setConnectionStatus("disconnected");
    setUsersNotified(0);

    // 2. Stop location tracking
    stopLocationTracking();

    // 3. Disconnect from backend
    if (socketRef.current) {
      socketRef.current.emit("stop_tracking");
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    // 4. Clean up polling fallback
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    // 5. Clean up network change listener
    if (networkListenerRef.current && "connection" in navigator) {
      navigator.connection.removeEventListener('change', networkListenerRef.current);
      networkListenerRef.current = null;
    }

    console.log("Driver shift ended");
  };

  // === RENDER ===
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Driver Dashboard
          </h1>

          {/* Connection Status */}
          <div className="flex items-center space-x-2">
            {connectionStatus === "connected" ? (
              <div className="flex items-center bg-green-100 text-green-700 px-3 py-2 rounded-full shadow-sm">
                <Wifi className="w-5 h-5 mr-1" />
                <span className="text-sm font-medium">Connected</span>
              </div>
            ) : connectionStatus === "connecting" ? (
              <div className="flex items-center bg-yellow-100 text-yellow-700 px-3 py-2 rounded-full shadow-sm">
                <Wifi className="w-5 h-5 mr-1 animate-pulse" />
                <span className="text-sm font-medium">Connecting...</span>
              </div>
            ) : (
              <div className="flex items-center bg-gray-100 text-gray-600 px-3 py-2 rounded-full shadow-sm">
                <WifiOff className="w-5 h-5 mr-1" />
                <span className="text-sm font-medium">Offline</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Driver Info & Controls */}
          <div className="space-y-6">
            {/* Driver Profile */}
            <div className="bg-white rounded-xl shadow-lg border-2 border-blue-200 hover:border-blue-300 transition-all duration-300 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center shadow-md">
                    <User className="w-8 h-8 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-gray-800">
                      {user?.fullname}
                    </h2>
                    <p className="text-sm text-gray-600">Bus Driver</p>
                  </div>
                </div>
                
                {/* Edit and Cancel buttons */}
                <div>
                  {isEditing ? (
                    <button 
                      onClick={() => {
                        // When canceling edit, just exit edit mode without changing form data
                        setIsEditing(false);
                      }}
                      className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        // Always load the current bus information into the form
                        // But don't save it to localStorage until user clicks Save Changes
                        const currentData = {
                          fullName: user?.fullname || "",
                          phoneNumber: user?.phoneNumber || "",
                          licenseNumber: user?.driverLicenseNumber || "",
                          source: assignedBus?.route?.startPoint?.name || "",
                          destination: assignedBus?.route?.endPoint?.name || "",
                          busNumberPlate: assignedBus?.busNumber || "",
                          busCapacity: assignedBus?.capacity?.toString() || ""
                        };
                        setFormData(currentData);
                        setIsEditing(true);
                      }}
                      className="p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <input 
                      type="text" 
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                    <input 
                      type="text" 
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">License Number</label>
                    <input 
                      type="text" 
                      name="licenseNumber"
                      value={formData.licenseNumber}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Source</label>
                      <input 
                        type="text" 
                        name="source"
                        value={formData.source}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Destination</label>
                      <input 
                        type="text" 
                        name="destination"
                        value={formData.destination}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Bus Number Plate</label>
                      <input 
                        type="text" 
                        name="busNumberPlate"
                        value={formData.busNumberPlate}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Bus Capacity</label>
                      <input 
                        type="number" 
                        name="busCapacity"
                        value={formData.busCapacity}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end mt-4">
                    <button 
                      onClick={handleSaveForm}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-gray-700">
                  <div className="flex items-center space-x-2">
                    <Car className="w-5 h-5 text-blue-500" />
                    <span className="text-sm">
                      {user?.busRoute || "Route not specified"}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Phone className="w-5 h-5 text-blue-500" />
                    <span className="text-sm">{user?.phoneNumber}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Navigation className="w-5 h-5 text-blue-500" />
                    <span className="text-sm">
                      License: {user?.driverLicenseNumber}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Assigned Bus Info */}
            {(assignedBus || user?.busRoute) && (
              <div className="bg-gradient-to-br from-cyan-100 to-emerald-50 rounded-xl shadow-lg border-2 border-green-200 hover:border-green-300 transition-all duration-300 p-6">
                <h3 className="text-lg font-semibold text-green-900 mb-3 flex items-center">
                  <Car className="w-5 h-5 mr-2" />
                  Active Bus
                </h3>
                <div className="space-y-2 text-green-800">
                  <p>
                    <strong>Bus Number:</strong> {user?.driverLicenseNumber || formData.busNumberPlate || assignedBus?.busNumber || "WB23A100"}
                  </p>
                  <p>
                    <strong>Route:</strong> {user?.busRoute || "Start Point to End Point"}
                  </p>
                  <p>
                    <strong>Capacity:</strong> {formData.busCapacity || assignedBus?.capacity || 50} passengers
                  </p>
                  <div className="mt-3 p-2 bg-green-100 rounded-lg">
                    <p className="text-xs text-green-700">
                      <strong>Note:</strong> Route information comes from your signup data: <em>{user?.busRoute}</em>
                    </p>
                  </div>
                  <div className="inline-block px-3 py-1 rounded-full text-xs bg-green-200 text-green-800 font-semibold shadow-sm">
                    Active
                  </div>
                </div>
              </div>
            )}

            {/* Shift Controls */}
            <div className="bg-white rounded-xl shadow-lg border-2 border-purple-200 hover:border-purple-300 transition-all duration-300 p-6 space-y-4">
              <h3 className="text-lg font-semibold text-purple-900 flex items-center">
                <Play className="w-5 h-5 mr-2" />
                Shift Controls
              </h3>

              {!isOnline ? (
                <button
                  onClick={handleStartShift}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white py-3 rounded-xl flex items-center justify-center space-x-2 transition-all duration-300 shadow-md hover:shadow-lg transform hover:scale-105"
                >
                  <Play className="w-5 h-5" />
                  <span>Start Shift</span>
                </button>
              ) : (
                <button
                  onClick={handleEndShift}
                  className="w-full bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white py-3 rounded-xl flex items-center justify-center space-x-2 transition-all duration-300 shadow-md hover:shadow-lg transform hover:scale-105"
                >
                  <Square className="w-5 h-5" />
                  <span>End Shift</span>
                </button>
              )}

              {/* Status Info */}
              {isOnline && (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-xl border border-green-200 shadow-sm">
                  <p className="text-sm text-green-800">
                    <strong>Status:</strong> Broadcasting location to users
                  </p>
                  <p className="text-sm text-green-700">
                    Users tracking your bus: {usersNotified}
                  </p>
                  
                  {/* Manual GPS Activation Button */}
                  <div className="mt-2 space-y-2">
                    {currentLocation && currentLocation.lat && currentLocation.lng ? (
                      <button
                        onClick={() => {
                          if (socketRef.current && assignedBus?._id) {
                            console.log("🔄 Manual GPS activation triggered");
                            socketRef.current.emit("location_update", {
                              busId: assignedBus._id,
                              location: {
                                lat: currentLocation.lat,
                                lng: currentLocation.lng,
                              },
                              speed: currentLocation.speed || 0,
                              heading: currentLocation.heading || 0,
                              accuracy: currentLocation.accuracy || 10,
                            });
                            console.log("✅ Manual location update sent");
                          }
                        }}
                        className="px-3 py-1 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-700 transition-colors w-full"
                      >
                        📡 Send Location Update
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (assignedBus?._id) {
                            console.log("🔄 Force GPS activation via getCurrentPosition()");
                            forceGpsActivation(assignedBus._id);
                          } else {
                            setLocationError("No bus assigned. Please start shift first.");
                          }
                        }}
                        className="px-3 py-1 bg-orange-600 text-white text-xs rounded-md hover:bg-orange-700 transition-colors w-full"
                      >
                        🔄 Force GPS Activation
                      </button>
                    )}
                    
                    <button
                      onClick={() => {
                        if (assignedBus?._id) {
                          console.log("🚀 Force GPS activation with current bus ID");
                          forceGpsActivation(assignedBus._id);
                        }
                      }}
                      className="px-3 py-1 bg-green-600 text-white text-xs rounded-md hover:bg-green-700 transition-colors w-full"
                    >
                      🚀 Force GPS Activation
                    </button>
                  </div>
                </div>
              )}

              {/* Ready Status */}
              {!isOnline && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-200 shadow-sm">
                  <p className="text-sm text-blue-800">
                    <strong>Ready:</strong> Click "Start Shift" to begin
                    broadcasting your location to users
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Live Location & Map */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border-2 border-orange-200 hover:border-orange-300 transition-all duration-300 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center space-x-2 text-orange-900">
                <MapPin className="w-5 h-5 text-orange-600" />
                <span>Live Location Tracking</span>
              </h3>

              {isOnline && connectionStatus === "connected" && (
                <div className="flex items-center space-x-2 bg-green-100 px-3 py-1 rounded-full">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-sm text-green-600 font-medium">
                    Broadcasting Live
                  </span>
                </div>
              )}
            </div>

            {/* Coordinates Display */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-4 rounded-xl border border-indigo-200 shadow-sm">
                <p className="text-sm text-indigo-600 mb-1 font-medium">
                  Latitude
                </p>
                <p className="font-mono text-sm text-indigo-800">
                  {currentLocation ? currentLocation.lat.toFixed(6) : "—"}
                </p>
              </div>
              <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-4 rounded-xl border border-indigo-200 shadow-sm">
                <p className="text-sm text-indigo-600 mb-1 font-medium">
                  Longitude
                </p>
                <p className="font-mono text-sm text-indigo-800">
                  {currentLocation ? currentLocation.lng.toFixed(6) : "—"}
                </p>
              </div>
            </div>

            {/* Speed and Accuracy Info */}
            {currentLocation && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                <div className="bg-gradient-to-br from-cyan-50 to-blue-50 p-4 rounded-xl border border-cyan-200 shadow-sm">
                  <p className="text-sm text-cyan-600 mb-1 font-medium">
                    Speed
                  </p>
                  <p className="font-semibold text-cyan-800 text-lg">
                    {currentLocation.speed
                      ? `${currentLocation.speed.toFixed(1)} km/h`
                      : "0 km/h"}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-teal-50 to-green-50 p-4 rounded-xl border border-teal-200 shadow-sm">
                  <p className="text-sm text-teal-600 mb-1 font-medium">
                    GPS Accuracy
                  </p>
                  <p className="font-semibold text-teal-800 text-lg">
                    ±{currentLocation.accuracy}m
                  </p>
                </div>
                <div className={`p-4 rounded-xl border shadow-sm ${
                  currentLocation.isDefault 
                    ? "bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200" 
                    : "bg-gradient-to-br from-green-50 to-emerald-50 border-green-200"
                }`}>
                  <p className={`text-sm mb-1 font-medium ${
                    currentLocation.isDefault ? "text-yellow-600" : "text-green-600"
                  }`}>
                    Location Source
                  </p>
                  <p className={`font-semibold text-lg ${
                    currentLocation.isDefault ? "text-yellow-800" : "text-green-800"
                  }`}>
                    {currentLocation.isDefault ? "📍 Default" : "🛰️ GPS"}
                  </p>
                </div>
              </div>
            )}

            {/* Map */}
            <div className="rounded-xl overflow-hidden border-2 border-gray-300 shadow-lg">
              <MapComponent location={currentLocation} />
            </div>

            {/* Error Display */}
            {locationError && (
              <div className="mt-4 p-4 bg-gradient-to-r from-red-50 to-rose-50 border-2 border-red-200 rounded-xl shadow-sm">
                <div className="flex items-start justify-between">
                  <p className="text-red-600 text-sm flex items-center flex-1">
                    <AlertTriangle className="w-4 h-4 mr-2 flex-shrink-0" />
                    {locationError}
                  </p>
                  {locationError.includes("timed out") || locationError.includes("unavailable") ? (
                    <button
                      onClick={() => {
                        console.log("🔄 Manual location refresh requested");
                        setLocationError(null);
                        stopLocationTracking();
                        setTimeout(() => {
                          startLocationTracking();
                        }, 1000);
                      }}
                      className="ml-3 px-3 py-1 bg-red-100 text-red-700 text-xs rounded-md hover:bg-red-200 transition-colors flex-shrink-0"
                    >
                      Retry GPS
                    </button>
                  ) : null}
                </div>
                {locationError.includes("default location") && (
                  <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-yellow-700 text-xs">
                      💡 <strong>Tip:</strong> Make sure you're in an area with good GPS signal or try moving to a window/outdoor area.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Connection Status Info */}
            <div className="mt-4 p-4 bg-gradient-to-r from-slate-50 to-gray-50 rounded-xl border border-slate-200 shadow-sm">
              <p className="text-sm text-slate-700">
                <strong>Backend Status:</strong>{" "}
                {connectionStatus === "connected"
                  ? "Connected to tracking server"
                  : connectionStatus === "connecting"
                  ? "Connecting to server..."
                  : "Offline - Users cannot see your location"}
              </p>
              {isOnline && connectionStatus === "connected" && (
                <p className="text-sm text-slate-600 mt-1">
                  Real-time updates every 10 seconds | Users can now track your
                  bus
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}





