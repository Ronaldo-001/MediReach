import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MapComponent from '../components/MapComponent';

const API_URL = 'http://localhost:8000';

const DriverDashboard = () => {
    const [requests, setRequests] = useState([]);
    const [currentRide, setCurrentRide] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [driverLocation, setDriverLocation] = useState([19.191044, 72.832275]);
    const [manualLoc, setManualLoc] = useState({ lat: 19.191044, lng: 72.832275 });

    // routing state
    const [routeData, setRouteData] = useState([]);

    // Hospitals
    const [hospitals, setHospitals] = useState([]);

    const DRIVER_USER_ID = 2;

    // OSRM Routing Function
    const fetchRoute = async (start, end) => {
        try {
            const url = `http://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
            const res = await axios.get(url);
            if (res.data.routes && res.data.routes.length > 0) {
                const route = res.data.routes[0];

                // Rural Traffic Factor: 1.5x buffer (OSRM is too optimistic for rural roads)
                const TRAFFIC_BUFFER = 1.5;
                const adjustedDuration = Math.round((route.duration * TRAFFIC_BUFFER) / 60);

                return {
                    coordinates: route.geometry.coordinates.map(coord => [coord[1], coord[0]]), // Flip to [lat, lng]
                    duration: adjustedDuration, // minutes (adjusted)
                    distance: (route.distance / 1000).toFixed(1) // km
                };
            }
        } catch (error) {
            console.error("OSRM Fetch Error", error);
        }
        return null;
    };

    // Update simulation/manual location
    const updateDriverLocation = (lat, lng) => {
        setDriverLocation([lat, lng]);
        setManualLoc({ lat, lng });
    };

    // Main Data Fetcher
    const fetchData = async () => {
        try {
            // 0. Fetch Hospitals
            const hospRes = await axios.get(`${API_URL}/emergency/hospitals`);
            setHospitals(hospRes.data);

            // 1. Check for current ride
            const rideRes = await axios.get(`${API_URL}/emergency/driver/${DRIVER_USER_ID}/active`);
            if (rideRes.data && rideRes.data.length > 0) {
                setCurrentRide(rideRes.data[0]);
            } else {
                setCurrentRide(null);
                // 2. If no ride, fetch available requests
                const reqRes = await axios.get(`${API_URL}/emergency/active`);
                setRequests(reqRes.data);
            }

            // 3. Fetch History
            const histRes = await axios.get(`${API_URL}/emergency/driver/${DRIVER_USER_ID}/history`);
            setHistory(histRes.data);

        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    // Navigation Simulation
    useEffect(() => {
        let navInterval;
        if (currentRide) {
            let targetLat = currentRide.location_lat;
            let targetLng = currentRide.location_lng;

            // If picked up, target the hospital
            if (currentRide.status === 'picked_up' && hospitals.length > 0) {
                targetLat = hospitals[0].location_lat;
                targetLng = hospitals[0].location_lng;
            }

            navInterval = setInterval(() => {
                setDriverLocation(prev => {
                    const [currLat, currLng] = prev;
                    if (Math.abs(currLat - targetLat) < 0.0001 && Math.abs(currLng - targetLng) < 0.0001) {
                        return prev; // Arrived
                    }
                    // Move 5% closer each step (slower for realism)
                    const newLat = currLat + (targetLat - currLat) * 0.05;
                    const newLng = currLng + (targetLng - currLng) * 0.05;
                    return [newLat, newLng];
                });
            }, 1000);
        }
        return () => clearInterval(navInterval);
    }, [currentRide, hospitals]);


    // Sync Driver Location to Backend
    useEffect(() => {
        const syncLocation = async () => {
            try {
                await axios.put(`${API_URL}/emergency/driver/${DRIVER_USER_ID}/location`, {
                    current_lat: driverLocation[0],
                    current_lng: driverLocation[1]
                });
            } catch (err) {
                console.error("Failed to sync location", err);
            }
        };

        const interval = setInterval(syncLocation, 2000); // Pulse every 2s
        return () => clearInterval(interval);
    }, [driverLocation]);


    // Update Routes when Locations/Requests Change
    useEffect(() => {
        const updateRoutes = async () => {
            const newRouteData = [];

            // Case 1: Current Ride
            if (currentRide) {
                const isPickedUp = currentRide.status === 'picked_up';

                // Route 1: Driver -> Patient (ONLY if not picked up yet)
                if (!isPickedUp) {
                    const driverToPatient = await fetchRoute(driverLocation, [currentRide.location_lat, currentRide.location_lng]);
                    if (driverToPatient) {
                        newRouteData.push({
                            id: 'driver-to-patient',
                            path: driverToPatient.coordinates,
                            color: 'blue',
                            label: `Pick Up - ${driverToPatient.duration} mins`,
                            distance: driverToPatient.distance,
                            duration: driverToPatient.duration
                        });
                    }
                }

                // Route 2: To Hospital
                // If picked up: Driver -> Hospital
                // If not picked up: Patient -> Hospital (Future path)
                if (hospitals.length > 0) {
                    const hospital = hospitals[0];

                    let startPoint = [currentRide.location_lat, currentRide.location_lng]; // Default: Patient Loc
                    if (isPickedUp) startPoint = driverLocation; // If picked up, start from Driver

                    const toHospital = await fetchRoute(startPoint, [hospital.location_lat, hospital.location_lng]);
                    if (toHospital) {
                        newRouteData.push({
                            id: 'patient-to-hospital',
                            path: toHospital.coordinates,
                            color: 'green',
                            label: `To Hospital - ${toHospital.duration} mins`,
                            distance: toHospital.distance,
                            duration: toHospital.duration
                        });
                    }
                }
            }
            // Case 2: Available Requests
            else {
                for (const req of requests) {
                    const data = await fetchRoute(driverLocation, [req.location_lat, req.location_lng]);
                    if (data) {
                        newRouteData.push({
                            id: req.id,
                            path: data.coordinates,
                            color: req.severity > 1 ? 'red' : 'orange',
                            label: `ETA: ${data.duration} mins`,
                            distance: data.distance,
                            duration: data.duration
                        });
                    }
                }
            }
            setRouteData(newRouteData);
        };

        // Debounce slightly to avoid rapid API calls during manual updates
        const timeoutId = setTimeout(() => updateRoutes(), 500);
        return () => clearTimeout(timeoutId);

    }, [requests, currentRide, driverLocation, hospitals]); // Re-run when these change


    const handleAccept = async (emergencyId) => {
        try {
            setLoading(true);
            await axios.put(`${API_URL}/emergency/${emergencyId}/accept?driver_id=${DRIVER_USER_ID}`);
            alert("Ride Accepted! Routing to patient...");
            fetchData();
        } catch (err) {
            console.error(err);
            alert("Failed to accept ride");
        } finally {
            setLoading(false);
        }
    };

    const handlePickup = async () => {
        if (!currentRide) return;
        try {
            setLoading(true);
            await axios.put(`${API_URL}/emergency/${currentRide.id}/pickup`);
            alert("Patient Picked Up! Routing to Hospital...");
            fetchData();
        } catch (err) {
            alert("Failed to confirm pickup");
        } finally {
            setLoading(false);
        }
    };

    const handleComplete = async () => {
        if (!currentRide) return;
        try {
            setLoading(true);
            await axios.put(`${API_URL}/emergency/${currentRide.id}/complete`);
            alert("Ride Completed!");
            setDriverLocation([19.191044, 72.832275]); // Reset
            setCurrentRide(null);
            fetchData();
        } catch (err) {
            alert("Failed to complete ride");
        } finally {
            setLoading(false);
        }
    };

    // --- Prepare Markers ---
    const getMarkers = () => {
        let markers = [];
        // 1. Driver
        if (driverLocation) markers.push(driverLocation);

        // 2. Active Targets
        if (currentRide) {
            markers.push([currentRide.location_lat, currentRide.location_lng]); // Patient
        } else {
            // Available requests
            requests.forEach(r => markers.push([r.location_lat, r.location_lng]));
        }

        // 3. Hospitals
        if (currentRide && hospitals.length > 0) {
            hospitals.forEach(h => markers.push([h.location_lat, h.location_lng]));
        }

        return markers;
    }

    // --- Active Ride View ---
    if (currentRide) {
        const routeToPatient = routeData.find(r => r.id === 'driver-to-patient');
        const routeToHospital = routeData.find(r => r.id === 'patient-to-hospital');

        const isPickedUp = currentRide.status === 'picked_up';

        // Filter routes based on status
        // If assigned: Show Blue (Driver -> Patient)
        // If picked_up: Show Green (Patient -> Hospital) - AND update start point to Driver
        let displayRoutes = [];
        if (!isPickedUp) {
            if (routeToPatient) displayRoutes.push(routeToPatient);
            // Optionally show hospital path as grey/dashed to indicate next step? For now just one at a time as requested.
        } else {
            // We need to re-calculate this because now Driver IS at Patient location, so we route Driver -> Hospital
            // But our `routeData` logic in useEffect handles generating routes. 
            // Logic update needed in useEffect?
            // Actually, useEffect calculates 'patient-to-hospital'. 
            // When picked up, we want 'driver-to-hospital'.
            // Let's rely on the useEffect update.
            if (routeToHospital) {
                // Update label for clarity
                displayRoutes.push({ ...routeToHospital, color: 'green', label: 'To Hospital' });
            }
        }

        return (
            <div className="container">
                <h2>Current Job: {isPickedUp ? "Dropping Off Patient" : "Picking Up Patient"}</h2>
                <div className="card" style={{ borderColor: isPickedUp ? 'var(--success)' : 'var(--primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                            <h3>Emergency #{currentRide.id}</h3>
                            {!isPickedUp ? (
                                <p><strong>Goal:</strong> Reach Patient ({routeToPatient ? routeToPatient.duration : '...'} mins)</p>
                            ) : (
                                <p><strong>Goal:</strong> Reach Hospital ({routeToHospital ? routeToHospital.duration : '...'} mins)</p>
                            )}
                        </div>

                        {!isPickedUp ? (
                            <button className="btn btn-primary" onClick={handlePickup} disabled={loading}>
                                CONFIRM PICKUP
                            </button>
                        ) : (
                            <button className="btn btn-primary" style={{ backgroundColor: 'var(--success)' }} onClick={handleComplete} disabled={loading}>
                                COMPLETE RIDE
                            </button>
                        )}
                    </div>
                </div>

                <h3 style={{ marginTop: '2rem' }}>Navigation</h3>
                <MapComponent
                    center={driverLocation}
                    markers={getMarkers()}
                    routes={routeData} // We will refine routeData generation in useEffect next
                />
                <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '0.5rem' }}>
                    {isPickedUp ? "Follow Green Route to Hospital" : "Follow Blue Route to Patient"}
                </p>
            </div>
        );
    }

    // --- Available Requests & History View ---
    return (
        <div className="container">
            <h2>Driver Dashboard</h2>

            {/* Test Controls */}
            <div className="card" style={{ background: '#333', marginBottom: '2rem' }}>
                <h3>Set Driver Location (Test)</h3>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', alignItems: 'flex-end' }}>
                    <label>
                        Lat:
                        <input className="input" type="number" step="0.0001"
                            value={manualLoc.lat}
                            onChange={e => setManualLoc({ ...manualLoc, lat: parseFloat(e.target.value) })}
                            style={{ width: '120px', marginBottom: 0 }}
                        />
                    </label>
                    <label>
                        Lng:
                        <input className="input" type="number" step="0.0001"
                            value={manualLoc.lng}
                            onChange={e => setManualLoc({ ...manualLoc, lng: parseFloat(e.target.value) })}
                            style={{ width: '120px', marginBottom: 0 }}
                        />
                    </label>
                    <button className="btn btn-primary" onClick={() => setDriverLocation([manualLoc.lat, manualLoc.lng])}>
                        Update Map
                    </button>
                </div>
            </div>

            <section style={{ marginBottom: '3rem' }}>
                <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                    Available Requests
                </h3>

                {/* Map of all active requests */}
                <div style={{ marginBottom: '1.5rem' }}>
                    <MapComponent
                        center={driverLocation}
                        markers={getMarkers()}
                        routes={routeData}
                    />
                    <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '0.5rem' }}>
                        Blue Marker: Your Location | Lines: Actual Road Routes (OSRM)
                    </p>
                </div>

                {requests.length === 0 ? (
                    <div className="card" style={{ opacity: 0.7 }}>No active requests nearby.</div>
                ) : (
                    <div style={{ display: 'grid', gap: '1rem' }}>
                        {requests.map(req => {
                            const rData = routeData.find(d => d.id === req.id);
                            return (
                                <div key={req.id} className="card" style={{ borderLeft: `5px solid ${req.severity > 1 ? 'red' : 'orange'}` }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <h3 style={{ color: 'var(--primary)' }}>Emergency #{req.id}</h3>
                                            <p><strong>Severity:</strong> {req.severity === 3 ? 'CRITICAL' : req.severity === 2 ? 'HIGH' : 'MEDIUM'}</p>
                                            <p><strong>Distance:</strong> {rData ? rData.distance : '...'} km</p>
                                            <p><strong>ETA:</strong> {rData ? rData.duration : '...'} mins</p>
                                        </div>
                                        <button className="btn btn-primary" onClick={() => handleAccept(req.id)} disabled={loading}>
                                            ACCEPT RIDE
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <section>
                <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                    Ride History
                </h3>
                {history.length === 0 ? (
                    <p style={{ color: '#888' }}>No completed rides yet.</p>
                ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                        <thead>
                            <tr style={{ textAlign: 'left', color: '#888' }}>
                                <th style={{ padding: '0.5rem' }}>ID</th>
                                <th style={{ padding: '0.5rem' }}>Severity</th>
                                <th style={{ padding: '0.5rem' }}>Completed At</th>
                                <th style={{ padding: '0.5rem' }}>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {history.map(ride => (
                                <tr key={ride.id} style={{ borderBottom: '1px solid #333' }}>
                                    <td style={{ padding: '0.75rem' }}>#{ride.id}</td>
                                    <td style={{ padding: '0.75rem', color: ride.severity > 1 ? 'red' : 'orange' }}>
                                        {ride.severity === 3 ? 'CRITICAL' : ride.severity === 2 ? 'HIGH' : 'MEDIUM'}
                                    </td>
                                    <td style={{ padding: '0.75rem' }}>{new Date(ride.completed_at).toLocaleString()}</td>
                                    <td style={{ padding: '0.75rem', color: 'var(--success)' }}>{ride.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>
        </div>
    );
};

export default DriverDashboard;
