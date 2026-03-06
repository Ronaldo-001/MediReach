import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MapComponent from '../components/MapComponent';

const API_URL = 'http://localhost:8000';

const PatientDashboard = () => {
    const [activeEmergency, setActiveEmergency] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [driverLocation, setDriverLocation] = useState(null);

    // Routing Data
    const [routeData, setRouteData] = useState([]);
    const [hospitals, setHospitals] = useState([]);

    // Form State
    const [formData, setFormData] = useState({
        location_lat: 12.9716, // Default (Bangalore)
        location_lng: 77.5946,
        age: 45,
        heart_rate: 110,
        systolic_bp: 140,
        diastolic_bp: 90,
        spo2: 96,
        pain_level: 6
    });

    // Mock Patient ID for demo
    const PATIENT_USER_ID = 1;


    // OSRM Routing Function
    const fetchRoute = async (start, end) => {
        try {
            const url = `http://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
            const res = await axios.get(url);
            if (res.data.routes && res.data.routes.length > 0) {
                const route = res.data.routes[0];
                return {
                    coordinates: route.geometry.coordinates.map(coord => [coord[1], coord[0]]), // Flip to [lat, lng]
                    duration: Math.round(route.duration / 60), // minutes
                    distance: (route.distance / 1000).toFixed(1) // km
                };
            }
        } catch (error) {
            console.error("OSRM Fetch Error", error);
        }
        return null;
    };

    // Helper: Haversine Distance (km)
    const getDistance = (lat1, lon1, lat2, lon2) => {
        const R = 6371; // km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    // Fetch Hospitals on Load
    useEffect(() => {
        axios.get(`${API_URL}/emergency/hospitals`)
            .then(res => setHospitals(res.data))
            .catch(err => console.error(err));
    }, []);

    // Polling for Active Emergency AND Driver Location
    useEffect(() => {
        const fetchStatus = async () => {
            try {
                // 1. Get Emergency Status
                const res = await axios.get(`${API_URL}/emergency/patient/${PATIENT_USER_ID}/active`);
                if (res.data && res.data.length > 0) {
                    const emergency = res.data[0];
                    setActiveEmergency(emergency);

                    // 2. If Assigned, Get Driver Location
                    if (emergency.driver_id) {
                        try {
                            const driverRes = await axios.get(`${API_URL}/emergency/driver/${emergency.driver_id}/details`);
                            if (driverRes.data.current_lat && driverRes.data.current_lng) {
                                setDriverLocation([driverRes.data.current_lat, driverRes.data.current_lng]);
                            }
                        } catch (dErr) {
                            console.error("Driver fetch error", dErr);
                        }
                    } else {
                        setDriverLocation(null);
                    }

                } else {
                    setActiveEmergency(null);
                    setDriverLocation(null);
                    setRouteData([]);
                }
            } catch (err) {
                console.error("Status fetch error", err);
            }
        };

        // Initial fetch
        fetchStatus();

        // Poll every 3 seconds
        const interval = setInterval(fetchStatus, 3000);
        return () => clearInterval(interval);

    }, []);


    // Update Route Visualization
    useEffect(() => {
        const updateMapRoute = async () => {
            if (!activeEmergency || !driverLocation) {
                setRouteData([]);
                return;
            }

            const isPickedUp = activeEmergency.status === 'picked_up';
            const isAssigned = activeEmergency.status === 'assigned';
            const isCompleted = activeEmergency.status === 'completed';

            const newRoutes = [];

            // 1. Driver -> Patient (Assigned state)
            if (isAssigned) {
                const route = await fetchRoute(driverLocation, [activeEmergency.location_lat, activeEmergency.location_lng]);
                if (route) {
                    newRoutes.push({
                        path: route.coordinates,
                        color: 'blue',
                        label: `Driver Arriving (${route.duration} min)`,
                        duration: route.duration,
                        distance: route.distance
                    });
                }
            }

            // 2. Driver/Patient -> Hospital (Picked Up state)
            if (isPickedUp && hospitals.length > 0) {
                const hospital = hospitals[0];
                const route = await fetchRoute(driverLocation, [hospital.location_lat, hospital.location_lng]);
                if (route) {
                    newRoutes.push({
                        path: route.coordinates,
                        color: 'green',
                        label: `To Hospital (${route.duration} min)`,
                        duration: route.duration,
                        distance: route.distance
                    });
                }
            }

            setRouteData(newRoutes);
        }

        // Debounce map updates
        const timeoutId = setTimeout(() => updateMapRoute(), 1000);
        return () => clearTimeout(timeoutId);

    }, [activeEmergency, driverLocation, hospitals]);


    const handleSOS = async () => {
        setLoading(true);
        try {
            // Create emergency
            await axios.post(`${API_URL}/emergency/?user_id=${PATIENT_USER_ID}`, formData);
            // Polling will pick it up
            setShowForm(false);
        } catch (error) {
            console.error("SOS Failed", error);
            alert("Failed to send SOS. Ensure backend is running.");
        } finally {
            setLoading(false);
        }
    };

    // Prepare Map Props
    const getMapCenter = () => {
        if (driverLocation) return driverLocation;
        if (activeEmergency) return [activeEmergency.location_lat, activeEmergency.location_lng];
        return [formData.location_lat, formData.location_lng];
    };

    const getMapMarkers = () => {
        const markers = [];

        // 1. Patient Marker (Only show if NOT picked up yet)
        if (activeEmergency && activeEmergency.status !== 'picked_up') {
            markers.push([activeEmergency.location_lat, activeEmergency.location_lng]);
        } else if (!activeEmergency) {
            // Show form location preview
            markers.push([formData.location_lat, formData.location_lng]);
        }

        // 2. Driver Marker (Actual location)
        if (driverLocation) {
            markers.push(driverLocation);
        }

        // 3. Hospital (If picked up)
        if (activeEmergency?.status === 'picked_up' && hospitals.length > 0) {
            markers.push([hospitals[0].location_lat, hospitals[0].location_lng]);
        }

        return markers;
    };


    return (
        <div className="container">
            <h2 style={{ marginBottom: '2rem' }}>Patient Dashboard</h2>

            {!activeEmergency ? (
                <div style={{ textAlign: 'center' }}>
                    {!showForm ? (
                        <button className="btn-sos" onClick={() => setShowForm(true)}>
                            SOS
                        </button>
                    ) : (
                        <div className="card" style={{ maxWidth: '500px', margin: '0 auto' }}>
                            <h3>Emergency Details</h3>
                            <p style={{ marginBottom: '1rem', color: '#888' }}>Vitals are auto-detected (simulated)</p>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <label>Latitude <input className="input" type="number" step="0.0001" value={formData.location_lat} onChange={e => setFormData({ ...formData, location_lat: parseFloat(e.target.value) })} /></label>
                                <label>Longitude <input className="input" type="number" step="0.0001" value={formData.location_lng} onChange={e => setFormData({ ...formData, location_lng: parseFloat(e.target.value) })} /></label>
                                <label>Heart Rate <input className="input" type="number" value={formData.heart_rate} onChange={e => setFormData({ ...formData, heart_rate: parseInt(e.target.value) })} /></label>
                                <label>SPO2 (%) <input className="input" type="number" value={formData.spo2} onChange={e => setFormData({ ...formData, spo2: parseInt(e.target.value) })} /></label>
                                <label>Pain (0-10) <input className="input" type="number" value={formData.pain_level} onChange={e => setFormData({ ...formData, pain_level: parseInt(e.target.value) })} /></label>
                            </div>

                            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                                <button className="btn" style={{ flex: 1, background: '#444' }} onClick={() => setShowForm(false)}>Cancel</button>
                                <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSOS} disabled={loading}>{loading ? 'Sending...' : 'CONFIRM SOS'}</button>
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="card" style={{ textAlign: 'center', borderColor: 'var(--primary)', borderStyle: 'solid' }}>
                    <h1 style={{ color: 'var(--danger)', fontSize: '2rem' }}>HELP REQUESTED</h1>

                    <div style={{ margin: '2rem 0' }}>
                        <p style={{ fontSize: '1.2rem', color: '#aaa', marginBottom: '0.5rem' }}>Current Status</p>
                        <p style={{ fontSize: '2.5rem', fontWeight: 'bold', color: activeEmergency.status === 'assigned' ? 'var(--success)' : activeEmergency.status === 'picked_up' ? 'var(--primary)' : 'var(--warning)' }}>
                            {activeEmergency.status.toUpperCase().replace('_', ' ')}
                        </p>
                    </div>

                    {/* LIVE MAP */}
                    {(activeEmergency.status === 'assigned' || activeEmergency.status === 'picked_up') && (
                        <div style={{ marginBottom: '2rem' }}>
                            <MapComponent
                                center={driverLocation || getMapCenter()}
                                markers={getMapMarkers()}
                                routes={routeData}
                            />
                            {routeData.length > 0 && (
                                <p style={{ marginTop: '0.5rem', color: '#aaa' }}>
                                    {routeData[0].label} - <strong>{routeData[0].distance} km</strong> remaining
                                </p>
                            )}
                        </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', margin: '2rem 0' }}>
                        <div>
                            <h3>Severity</h3>
                            <span style={{ fontSize: '1.5rem', color: activeEmergency.severity > 1 ? 'red' : 'orange' }}>
                                {activeEmergency.severity === 3 ? 'CRITICAL' : activeEmergency.severity === 2 ? 'HIGH' : 'MEDIUM'}
                            </span>
                        </div>
                        <div>
                            <h3>Driver</h3>
                            <span style={{ fontSize: '1.5rem', color: activeEmergency.driver_id ? 'var(--success)' : '#888' }}>
                                {activeEmergency.driver_id ? 'ON THE WAY' : 'SEARCHING...'}
                            </span>
                        </div>
                    </div>

                    {activeEmergency.status === 'picked_up' && (
                        <div className="card" style={{ background: '#2a2a3b', borderColor: 'var(--primary)' }}>
                            <h3>Heading to Hospital</h3>
                            <p>You have been picked up. En route to City General Hospital.</p>
                        </div>
                    )}

                    <p style={{ marginTop: '2rem', color: '#666' }}>Emergency ID: #{activeEmergency.id}</p>
                </div>
            )}
        </div>
    );
};

export default PatientDashboard;
