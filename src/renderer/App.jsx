import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SettingsPage from './pages/SettingsPage';
import OfflineBanner from './components/OfflineBanner';

function App() {
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);

    // Restore session on mount
    useEffect(() => {
        const token = localStorage.getItem('cs_token');
        const role = localStorage.getItem('cs_role');
        const username = localStorage.getItem('cs_username');
        if (token) setSession({ token, role, username });
        setLoading(false);
    }, []);

    const handleLogin = (sessionData) => {
        setSession(sessionData);
        if (sessionData.token) {
            localStorage.setItem('cs_token', sessionData.token);
            localStorage.setItem('cs_role', sessionData.role);
            localStorage.setItem('cs_username', sessionData.username);
        }
    };

    const handleLogout = () => {
        setSession(null);
        localStorage.removeItem('cs_token');
        localStorage.removeItem('cs_role');
        localStorage.removeItem('cs_username');
    };

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#0f172a] text-white">
                <div className="bg-blue-600 rounded-2xl p-4 mb-6 animate-pulse">
                    <span className="material-symbols-outlined text-4xl">monitoring</span>
                </div>
                <h1 className="text-2xl font-bold tracking-widest uppercase">CloudSight</h1>
            </div>
        );
    }

    return (
        <Router>
            <div className="relative min-h-screen">
                <OfflineBanner />
                <Routes>
                    <Route
                        path="/login"
                        element={
                            session
                                ? <Navigate to="/dashboard" replace />
                                : <LoginPage onLogin={handleLogin} />
                        }
                    />
                    <Route
                        path="/dashboard"
                        element={
                            session
                                ? <DashboardPage session={session} onLogout={handleLogout} />
                                : <Navigate to="/login" replace />
                        }
                    />
                    <Route
                        path="/settings"
                        element={
                            session
                                ? <SettingsPage session={session} onLogout={handleLogout} />
                                : <Navigate to="/login" replace />
                        }
                    />
                    <Route path="*" element={<Navigate to={session ? '/dashboard' : '/login'} replace />} />
                </Routes>


            </div>
        </Router>
    );
}

export default App;
