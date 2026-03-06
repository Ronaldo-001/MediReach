import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const MapComponent = ({ center = [12.9716, 77.5946], markers = [], routes = [] }) => {
    return (
        <MapContainer center={center} zoom={13} scrollWheelZoom={false} style={{ height: "400px", width: "100%", borderRadius: '12px' }}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Markers */}
            {markers.map((pos, idx) => (
                <Marker key={idx} position={pos}>
                    <Popup>
                        {idx === 0 && markers.length > 0 ? "Driver Location" : "Patient Req"}
                    </Popup>
                </Marker>
            ))}

            {/* Routes with Tooltips */}
            {routes.map((route, idx) => (
                <Polyline key={idx} positions={route.path} color={route.color || "blue"}>
                    {route.label && (
                        <Tooltip permanent direction="center" offset={[0, 0]} opacity={0.8} className="custom-tooltip">
                            {route.label}
                        </Tooltip>
                    )}
                </Polyline>
            ))}
        </MapContainer>
    );
};

export default MapComponent;
