import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet default icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/leaflet-icons/marker-icon-2x.png',
  iconUrl: '/leaflet-icons/marker-icon.png',
  shadowUrl: '/leaflet-icons/marker-shadow.png',
});

const TestMap = () => {
  const position = [12.9716, 77.5946]; // Bangalore coordinates

  return (
    <div style={{ height: '400px', width: '100%' }}>
      <MapContainer
        center={position}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
      >
        {/* Primary CartoDB tiles */}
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
          eventHandlers={{
            tileerror: (e) => {
              console.error('Test map CartoDB tile loading error:', e);
            },
            tileload: (e) => {
              console.log('Test map CartoDB tile loaded successfully:', e);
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
              console.error('Test map OpenStreetMap tile loading error:', e);
            },
            tileload: (e) => {
              console.log('Test map OpenStreetMap tile loaded successfully:', e);
            }
          }}
        />
        
        <Marker position={position}>
          <Popup>
            <div>
              <strong>Test Location</strong>
              <br />
              Bangalore, India
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
};

export default TestMap;
