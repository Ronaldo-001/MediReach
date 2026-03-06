import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:8000';

const HospitalDashboard = () => {
    const [allRequests, setAllRequests] = useState([]);

    const fetchData = async () => {
        try {
            const res = await axios.get(`${API_URL}/emergency/all`);
            setAllRequests(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    // Filter lists
    const active = allRequests.filter(r => ['pending', 'assigned', 'picked_up'].includes(r.status));
    const history = allRequests.filter(r => r.status === 'completed');

    const StatusBadge = ({ status }) => {
        let color = '#888';
        if (status === 'pending') color = 'orange';
        if (status === 'assigned') color = 'cyan';
        if (status === 'completed') color = 'var(--success)';
        return <span style={{ color: color, fontWeight: 'bold' }}>{status.toUpperCase()}</span>;
    };

    return (
        <div className="container">
            <h2>Hospital Dashboard</h2>

            <section style={{ marginBottom: '3rem' }}>
                <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--danger)' }}>
                    Incoming / Active Emergencies
                </h3>
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#222', borderRadius: '8px', overflow: 'hidden' }}>
                    <thead style={{ backgroundColor: '#333' }}>
                        <tr>
                            <th style={{ padding: '1rem', textAlign: 'left' }}>Patient Vitals</th>
                            <th style={{ padding: '1rem', textAlign: 'left' }}>Severity</th>
                            <th style={{ padding: '1rem', textAlign: 'left' }}>Status</th>
                            <th style={{ padding: '1rem', textAlign: 'left' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {active.map(req => (
                            <tr key={req.id} style={{ borderBottom: '1px solid #444' }}>
                                <td style={{ padding: '1rem' }}>
                                    <div>HR: <strong>{req.heart_rate}</strong></div>
                                    <div style={{ fontSize: '0.9rem', color: '#aaa' }}>BP: {req.systolic_bp}/{req.diastolic_bp} | SPO2: {req.spo2}%</div>
                                </td>
                                <td style={{ padding: '1rem', color: req.severity > 1 ? 'red' : 'orange', fontWeight: 'bold' }}>
                                    {req.severity === 3 ? 'CRITICAL' : req.severity === 2 ? 'HIGH' : 'MEDIUM'}
                                </td>
                                <td style={{ padding: '1rem' }}><StatusBadge status={req.status} /></td>
                                <td style={{ padding: '1rem' }}>
                                    {req.status === 'assigned' ? '🚑 En Route' : 'Waiting for Driver...'}
                                </td>
                            </tr>
                        ))}
                        {active.length === 0 && (
                            <tr><td colSpan="4" style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>No active emergencies.</td></tr>
                        )}
                    </tbody>
                </table>
            </section>

            <section>
                <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--success)' }}>
                    Recent Admissions (History)
                </h3>
                <table style={{ width: '100%', borderCollapse: 'collapse', opacity: 0.8 }}>
                    <thead style={{ borderBottom: '1px solid #444' }}>
                        <tr>
                            <th style={{ padding: '0.5rem', textAlign: 'left' }}>ID</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left' }}>Severity</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left' }}>Completed At</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left' }}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.map(req => (
                            <tr key={req.id}>
                                <td style={{ padding: '0.75rem' }}>#{req.id}</td>
                                <td style={{ padding: '0.75rem' }}>{req.severity === 3 ? 'CRITICAL' : req.severity === 2 ? 'HIGH' : 'MEDIUM'}</td>
                                <td style={{ padding: '0.75rem' }}>{new Date(req.completed_at).toLocaleString()}</td>
                                <td style={{ padding: '0.75rem' }}><StatusBadge status={req.status} /></td>
                            </tr>
                        ))}
                        {history.length === 0 && (
                            <tr><td colSpan="4" style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>No records found.</td></tr>
                        )}
                    </tbody>
                </table>
            </section>
        </div>
    );
};

export default HospitalDashboard;
