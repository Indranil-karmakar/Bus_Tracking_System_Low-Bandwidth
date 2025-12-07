import React, { useEffect, useState } from "react"; 
import { useSelector } from "react-redux";
import AdminMap from "./AdminMap";
import { 
  MapPin, 
  Clock, 
  Users, 
  Navigation, 
  Phone, 
  Bus, 
  Eye, 
  Map,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Wifi,
  WifiOff
} from "lucide-react";

// Utility: Haversine formula
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Dashboard Stats Component
function DashboardStats({ buses }) {
  const totalPassengers = buses.reduce((sum, bus) => sum + bus.passengers, 0);
  const activeBuses = buses.filter(bus => bus.status === 'On Time').length;
  const delayedBuses = buses.filter(bus => bus.status === 'Late').length;

  const stats = [
    {
      title: "Active Buses",
      value: buses.length,
      icon: Bus,
      color: "blue",
      bgColor: "bg-blue-50",
      textColor: "text-blue-600",
      iconColor: "text-blue-500"
    },
    {
      title: "On Time",
      value: activeBuses,
      icon: CheckCircle,
      color: "green",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      iconColor: "text-green-500"
    },
    {
      title: "Delayed",
      value: delayedBuses,
      icon: AlertCircle,
      color: "red",
      bgColor: "bg-red-50",
      textColor: "text-red-600",
      iconColor: "text-red-500"
    },
    {
      title: "Total Passengers",
      value: totalPassengers,
      icon: Users,
      color: "purple",
      bgColor: "bg-purple-50",
      textColor: "text-purple-600",
      iconColor: "text-purple-500"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat, index) => (
        <div
          key={index}
          className={`${stat.bgColor} p-6 rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-3xl font-bold ${stat.textColor} mb-1`}>
                {stat.value}
              </p>
              <p className="text-gray-600 font-medium">{stat.title}</p>
            </div>
            <div className={`p-3 rounded-full bg-white shadow-md`}>
              <stat.icon className={`w-6 h-6 ${stat.iconColor}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Bus Card Component
function BusCard({ bus, onViewMap }) {
  const getStatusColor = (status) => {
    switch (status) {
      case 'On Time':
        return {
          bg: 'bg-green-100',
          text: 'text-green-800',
          dot: 'bg-green-500',
          icon: CheckCircle
        };
      case 'Late':
        return {
          bg: 'bg-red-100',
          text: 'text-red-800',
          dot: 'bg-red-500',
          icon: AlertCircle
        };
      case 'Maintenance':
        return {
          bg: 'bg-yellow-100',
          text: 'text-yellow-800',
          dot: 'bg-yellow-500',
          icon: AlertCircle
        };
      default:
        return {
          bg: 'bg-gray-100',
          text: 'text-gray-800',
          dot: 'bg-gray-500',
          icon: AlertCircle
        };
    }
  };

  const statusConfig = getStatusColor(bus.status);
  const StatusIcon = statusConfig.icon;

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
              <p className="text-blue-100 text-sm">Route: {bus.route}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${statusConfig.dot} animate-pulse`}></div>
            <span className="text-sm font-medium">{bus.status}</span>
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
          <div className="flex items-center space-x-4 text-sm text-gray-600">
            <div className="flex items-center space-x-1">
              <Phone className="w-4 h-4" />
              <span>{bus.phone}</span>
            </div>
            <div className="flex items-center space-x-1">
              <Navigation className="w-4 h-4" />
              <span>{bus.license}</span>
            </div>
          </div>
        </div>

        {/* Route Info */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-2 mb-2">
            <MapPin className="w-4 h-4 text-blue-500" />
            <span className="text-sm font-medium text-gray-700">Current Location</span>
          </div>
          <p className="text-sm text-gray-600">{bus.currentLocation}</p>
          <div className="flex items-center space-x-2 mt-1">
            <span className="text-xs text-gray-500">Next Stop:</span>
            <span className="text-xs font-medium text-blue-600">{bus.nextStop}</span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <Clock className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-medium text-gray-700">ETA</span>
            </div>
            <p className="text-lg font-bold text-blue-600">{bus.eta} min</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <Users className="w-4 h-4 text-green-500" />
              <span className="text-sm font-medium text-gray-700">Passengers</span>
            </div>
            <p className="text-lg font-bold text-green-600">{bus.passengers}/{bus.capacity}</p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center justify-between mb-4">
          <div className={`flex items-center space-x-2 px-3 py-1 rounded-full ${statusConfig.bg}`}>
            <StatusIcon className={`w-4 h-4 ${statusConfig.text}`} />
            <span className={`text-sm font-medium ${statusConfig.text}`}>
              {bus.status}
            </span>
          </div>
          <div className="flex items-center space-x-1">
            {bus.isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-green-500" />
                <span className="text-xs text-green-600 font-medium">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-red-500" />
                <span className="text-xs text-red-600 font-medium">Offline</span>
              </>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={() => onViewMap(bus)}
            className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            <Map className="w-4 h-4" />
            <span>View Map</span>
          </button>
          <button className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-all duration-300 flex items-center justify-center">
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [buses, setBuses] = useState([]);
  const [selectedBus, setSelectedBus] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const adminRoute = useSelector((state) => state.auth.user?.route);

  // Demo data for 3 buses
  const demoBuses = [
    {
      id: 1,
      busNumber: "WB-12-3456",
      route: "City Center to Airport",
      driverName: "Rajesh Kumar",
      phone: "+91 98765 43210",
      license: "DL-1234567890",
      status: "On Time",
      currentLocation: "Near City Mall, Park Street",
      nextStop: "Airport Terminal 1",
      eta: 15,
      passengers: 32,
      capacity: 50,
      isOnline: true,
      lat: 22.5726,
      lon: 88.3639
    },
    {
      id: 2,
      busNumber: "WB-98-7654",
      route: "University to Railway Station",
      driverName: "Priya Sharma",
      phone: "+91 91234 56789",
      license: "DL-0987654321",
      status: "Late",
      currentLocation: "Near University Gate, College Road",
      nextStop: "Railway Station Platform 1",
      eta: 25,
      passengers: 45,
      capacity: 50,
      isOnline: true,
      lat: 22.57,
      lon: 88.38
    },
    {
      id: 3,
      busNumber: "WB-45-6789",
      route: "Mall to Hospital",
      driverName: "Amit Singh",
      phone: "+91 87654 32109",
      license: "DL-1122334455",
      status: "On Time",
      currentLocation: "Near Shopping Mall, Main Road",
      nextStop: "City Hospital Emergency",
      eta: 8,
      passengers: 28,
      capacity: 50,
      isOnline: true,
      lat: 22.58,
      lon: 88.36
    }
  ];

  useEffect(() => {
    // Simulate real-time updates
    setBuses(demoBuses);
    
    const interval = setInterval(() => {
      setBuses(prevBuses => 
        prevBuses.map(bus => ({
          ...bus,
          eta: Math.max(1, bus.eta + (Math.random() > 0.5 ? -1 : 1)),
          passengers: Math.max(0, Math.min(bus.capacity, bus.passengers + (Math.random() > 0.5 ? -1 : 1)))
        }))
      );
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleViewMap = (bus) => {
    setSelectedBus(bus);
    setShowMap(true);
  };

  const handleCloseMap = () => {
    setShowMap(false);
    setSelectedBus(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Admin Dashboard
              </h1>
              <p className="text-gray-600 mt-1">
                Route: {adminRoute || "City Bus Network"} • Live Bus Tracking
              </p>
            </div>
            <div className="mt-4 sm:mt-0 flex items-center space-x-3">
              <div className="flex items-center space-x-2 bg-green-100 px-3 py-2 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-green-700 font-medium">Live Tracking Active</span>
              </div>
              <div className="text-sm text-gray-500">
                Last updated: {new Date().toLocaleTimeString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <DashboardStats buses={buses} />

        {/* Bus Cards */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800">Active Buses</h2>
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-5 h-5 text-green-500" />
              <span className="text-sm text-gray-600">Real-time Updates</span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {buses.map((bus) => (
              <BusCard 
                key={bus.id} 
                bus={bus} 
                onViewMap={handleViewMap}
              />
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button className="p-4 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 transition-all duration-300 flex items-center space-x-3">
              <Map className="w-6 h-6 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-blue-800">View All Routes</p>
                <p className="text-sm text-blue-600">See complete network</p>
              </div>
            </button>
            <button className="p-4 bg-green-50 hover:bg-green-100 rounded-xl border border-green-200 transition-all duration-300 flex items-center space-x-3">
              <Users className="w-6 h-6 text-green-600" />
              <div className="text-left">
                <p className="font-medium text-green-800">Passenger Analytics</p>
                <p className="text-sm text-green-600">View detailed reports</p>
              </div>
            </button>
            <button className="p-4 bg-purple-50 hover:bg-purple-100 rounded-xl border border-purple-200 transition-all duration-300 flex items-center space-x-3">
              <AlertCircle className="w-6 h-6 text-purple-600" />
              <div className="text-left">
                <p className="font-medium text-purple-800">Emergency Alerts</p>
                <p className="text-sm text-purple-600">Manage notifications</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Map Modal */}
      {showMap && selectedBus && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[80vh] overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Bus className="w-6 h-6" />
                  <div>
                    <h3 className="text-xl font-bold">{selectedBus.busNumber}</h3>
                    <p className="text-blue-100">{selectedBus.route}</p>
                  </div>
                </div>
                <button
                  onClick={handleCloseMap}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* Map Container */}
            <div className="h-full">
              <AdminMap />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
