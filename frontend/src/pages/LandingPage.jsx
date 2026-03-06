import React from 'react';
import { useNavigate } from 'react-router-dom';

const LandingPage = () => {
    const navigate = useNavigate();

    return (
        <div className="container" style={{ textAlign: 'center', paddingTop: '4rem' }}>
            <h1 style={{ fontSize: '3.5rem', marginBottom: '1rem', color: 'var(--primary)' }}>MediReach</h1>
            <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginBottom: '3rem' }}>
                Emergency Mobility Network for Rural Healthcare Access
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>

                {/* Patient Card */}
                <div className="card" onClick={() => navigate('/patient')} style={{ cursor: 'pointer', border: '1px solid #333' }}>
                    <h2 style={{ color: 'var(--danger)' }}>I am a Patient</h2>
                    <p style={{ margin: '1rem 0', color: '#888' }}>Request emergency help immediately.</p>
                    <button className="btn btn-primary" style={{ width: '100%', backgroundColor: 'var(--danger)' }}>
                        SOS Access
                    </button>
                </div>

                {/* Driver Card */}
                <div className="card" onClick={() => navigate('/driver')} style={{ cursor: 'pointer', border: '1px solid #333' }}>
                    <h2 style={{ color: 'var(--warning)' }}>I am a Driver</h2>
                    <p style={{ margin: '1rem 0', color: '#888' }}>Volunteer and accept emergency rides.</p>
                    <button className="btn btn-primary" style={{ width: '100%', backgroundColor: 'var(--warning)', color: '#000' }}>
                        Driver Portal
                    </button>
                </div>

                {/* Hospital Card */}
                <div className="card" onClick={() => navigate('/hospital')} style={{ cursor: 'pointer', border: '1px solid #333' }}>
                    <h2 style={{ color: 'var(--success)' }}>Hospital</h2>
                    <p style={{ margin: '1rem 0', color: '#888' }}>Monitor incoming patients and triage.</p>
                    <button className="btn btn-primary" style={{ width: '100%', backgroundColor: 'var(--success)', color: '#000' }}>
                        Hospital Dashboard
                    </button>
                </div>

            </div>
        </div>
    );
};

export default LandingPage;
