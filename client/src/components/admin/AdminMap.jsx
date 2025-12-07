// src/components/pages/AdminMap.jsx
import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useSelector } from "react-redux";

// --- Fix Leaflet default icons ---
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// --- Simple route generation (straight line for demo) ---
function generateSimpleRoute(start, end) {
  // Generate a simple straight line route between two points
  const points = [];
  const steps = 10; // Number of intermediate points
  
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const lat = start[0] + (end[0] - start[0]) * ratio;
    const lng = start[1] + (end[1] - start[1]) * ratio;
    points.push([lat, lng]);
  }
  
  return points;
}

export default function AdminMap() {
  const adminRoute = useSelector((state) => state.auth.user?.route);
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState({});
  const [busPositions, setBusPositions] = useState({});
  const routeColors = ["#1E90FF", "#FF4500", "#32CD32", "#FFD700"];
  const intervalRef = useRef();

  // --- Load demo data and routes ---
  useEffect(() => {
    async function loadDemoData() {
      const drivers = [
        { id: 1, name: "John Doe", lat: 22.5726, lon: 88.3639, busId: 1 },
        { id: 2, name: "Ravi Kumar", lat: 22.57, lon: 88.38, busId: 2 },
      ];

      const busesDemo = [
        { id: 1, busNumber: "WB-12-3456", status: "On Time" },
        { id: 2, busNumber: "WB-98-7654", status: "Late" },
      ];

      const stops = [
        { id: 1, name: "City Mall", lat: 22.58, lon: 88.36 },
        { id: 2, name: "Park Road", lat: 22.59, lon: 88.39 },
      ];

      const merged = drivers.map((d, idx) => {
        const bus = busesDemo.find((b) => b.id === d.busId);
        const nextStop = stops[idx % stops.length];
        return {
          ...d,
          busNumber: bus?.busNumber || "N/A",
          status: bus?.status || "Unknown",
          nextStop,
        };
      });

      setBuses(merged);

      // Generate routes for all buses
      const routesData = merged.map((bus) => {
        const coords = generateSimpleRoute(
          [bus.lat, bus.lon],
          [bus.nextStop.lat, bus.nextStop.lon]
        );
        return { [bus.id]: coords };
      });

      const combinedRoutes = Object.assign({}, ...routesData);
      setRoutes(combinedRoutes);

      // Initialize bus positions at start of each route
      const initialPositions = {};
      merged.forEach((bus) => {
        initialPositions[bus.id] = combinedRoutes[bus.id]?.[0] || [bus.lat, bus.lon];
      });
      setBusPositions(initialPositions);
    }

    loadDemoData();
  }, [adminRoute]);

  // --- Animate buses along their routes ---
  useEffect(() => {
    if (Object.keys(routes).length === 0) return;

    intervalRef.current = setInterval(() => {
      setBusPositions((prevPositions) => {
        const newPositions = { ...prevPositions };

        buses.forEach((bus) => {
          const route = routes[bus.id];
          if (!route || route.length === 0) return;

          const currentIndex = route.findIndex(
            (pos) =>
              pos[0] === prevPositions[bus.id][0] &&
              pos[1] === prevPositions[bus.id][1]
          );

          // Move to next position, loop to start
          const nextIndex = currentIndex + 1 < route.length ? currentIndex + 1 : 0;
          newPositions[bus.id] = route[nextIndex];
        });

        return newPositions;
      });
    }, 1500); // move every 1.5 seconds

    return () => clearInterval(intervalRef.current);
  }, [routes, buses]);

  return (
    <div className="h-screen w-full">
      <h1 className="text-2xl font-bold p-4">
        🚌 Admin Map – Route: {adminRoute || "Demo"}
      </h1>

      <MapContainer
        center={[22.5726, 88.3639]}
        zoom={13}
        className="h-full w-full"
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
        />

        {buses.map((bus, idx) => (
          <React.Fragment key={bus.id}>
            {/* Animated bus marker */}
            <Marker position={busPositions[bus.id] || [bus.lat, bus.lon]}>
              <Popup>
                <strong>Bus {bus.busNumber}</strong>
                <br />
                Driver: {bus.name}
                <br />
                Next Stop: {bus.nextStop?.name}
                <br />
                Status:{" "}
                <span
                  className={
                    bus.status === "On Time" ? "text-green-600" : "text-red-600"
                  }
                >
                  {bus.status}
                </span>
              </Popup>
            </Marker>

            {/* Stop marker */}
            {bus.nextStop && (
              <Marker position={[bus.nextStop.lat, bus.nextStop.lon]}>
                <Popup>
                  <strong>Stop: {bus.nextStop.name}</strong>
                </Popup>
              </Marker>
            )}

            {/* Route Polyline with unique color per bus */}
            {routes[bus.id] && routes[bus.id].length > 1 && (
              <Polyline
                positions={routes[bus.id]}
                color={routeColors[idx % routeColors.length]}
                weight={5}
                opacity={0.7}
              />
            )}
          </React.Fragment>
        ))}
      </MapContainer>
    </div>
  );
}
