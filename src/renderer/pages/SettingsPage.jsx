import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';

function SettingsPage({ session, onLogout }) {
    const [smtpHost, setSmtpHost] = useState('');
    const [smtpPort, setSmtpPort] = useState('587');
    const [smtpUser, setSmtpUser] = useState('');
    const [smtpPass, setSmtpPass] = useState('');
    const [smtpFrom, setSmtpFrom] = useState('');
    const [smtpTo, setSmtpTo] = useState('');

    // AWS Credentials
    const [awsProfile, setAwsProfile] = useState('default');
    const [awsAccessKey, setAwsAccessKey] = useState('');
    const [awsSecretKey, setAwsSecretKey] = useState('');
    const [awsRegion, setAwsRegion] = useState('us-east-1');

    const [pollInterval, setPollInterval] = useState('5');
    const [retention, setRetention] = useState('30');
    const [msg, setMsg] = useState('');
    const [loading, setLoading] = useState(true);
    const [testing, setTesting] = useState(false);

    // Modal State
    const [appVersion, setAppVersion] = useState('1.0.0');

    useEffect(() => {
        if (!window.api) return;

        const loadConfig = async () => {
            try {
                const config = await window.api.getConfig();
                if (config) {
                    setPollInterval(String(config.pollingIntervalMs / (60 * 1000)));
                    setRetention(String(config.retentionDays));
                    setSmtpHost(config.alerting.smtp.host || '');
                    setSmtpPort(String(config.alerting.smtp.port));
                    setSmtpUser(config.alerting.smtp.user || '');
                    setSmtpFrom(config.alerting.smtp.from || '');
                    setSmtpTo(config.alerting.smtp.to || '');
                }
            } catch (err) {
                console.error('Failed to load config', err);
            } finally {
                setLoading(false);
            }
        };

        loadConfig();
    }, []);

    useEffect(() => {
        if (window.api) {
            window.api.getAppVersion().then(v => setAppVersion(v));
        }
    }, []);

    const handleSaveGeneral = async (e) => {
        e.preventDefault();
        setMsg('');
        if (window.api) {
            try {
                await window.api.saveConfig({
                    pollingIntervalMs: parseInt(pollInterval) * 60 * 1000,
                    retentionDays: parseInt(retention),
                    alerting: {
                        smtp: {
                            host: smtpHost,
                            port: parseInt(smtpPort),
                            user: smtpUser,
                            from: smtpFrom,
                            to: smtpTo
                        }
                    }
                });
                setMsg('General settings saved successfully.');
                setTimeout(() => setMsg(''), 3000);
            } catch (err) {
                setMsg('Error saving settings: ' + err.message);
            }
        }
    };

    const handleSaveAWS = async (e) => {
        e.preventDefault();
        setMsg('');
        if (!awsAccessKey || !awsSecretKey) {
            setMsg('Error: AWS credentials cannot be empty');
            return;
        }

        try {
            const res = await window.api.saveAWSCredentials({
                profileName: awsProfile,
                accessKeyId: awsAccessKey,
                secretAccessKey: awsSecretKey,
                region: awsRegion
            });

            if (res.success) {
                setMsg('AWS credentials saved securely in Keychain.');
                setAwsSecretKey('');
                setTimeout(() => setMsg(''), 3000);
            } else {
                setMsg('Error: ' + res.error);
            }
        } catch (err) {
            setMsg('Error: ' + err.message);
        }
    };

    const handleTestAWS = async () => {
        setTesting(true);
        setMsg('');
        try {
            const res = await window.api.testAWSCredentials({ profileName: awsProfile });
            if (res.success) setMsg('Success: Connection to AWS CloudWatch successful!');
            else setMsg('Connection Failed: ' + res.error);
        } catch (err) {
            setMsg('Error: ' + err.message);
        } finally {
            setTesting(false);
        }
    };

    const isAdmin = session?.role === 'admin';

    if (loading) return <div className="flex-1 p-8 text-center text-slate-500">Loading settings...</div>;

    return (
        <div className="flex h-screen overflow-hidden bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100 font-display">
            <Sidebar session={session} onLogout={onLogout} />

            <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
                <header className="h-16 flex items-center px-8 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-background-light dark:bg-background-dark z-10">
                    <div>
                        <h2 className="text-lg font-semibold">Project Configuration</h2>
                        <p className="text-xs text-slate-500">Global Application & Infrastructure Control</p>
                    </div>
                </header>

                <div className="p-8 max-w-4xl space-y-8 relative">
                    {msg && (
                        <div className={`px-4 py-3 rounded-xl text-sm font-medium animate-slide-down flex items-center gap-3 ${msg.includes('Error') || msg.includes('Failed') ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                            <span className="material-symbols-outlined text-lg">{msg.includes('Error') ? 'error' : 'check_circle'}</span>
                            {msg}
                        </div>
                    )}

                    {/* About Section */}
                    <section className="bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/50 rounded-2xl p-6">
                        <div className="flex items-center gap-3 mb-4 text-primary">
                            <span className="material-symbols-outlined">rocket_launch</span>
                            <h3 className="font-bold text-lg">About CloudSight</h3>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 font-medium">
                            CloudSight is a multi-cloud monitoring desktop application designed to provide real-time
                            visibility, background alerting, and historical analytics across AWS, Azure, and GCP.
                        </p>
                    </section>

                    {/* AWS Cloud Credentials */}
                    <section className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm overflow-hidden relative">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2 text-primary">
                                <span className="material-symbols-outlined">cloud</span>
                                <h3 className="font-bold">Cloud Provider Credentials</h3>
                            </div>
                        </div>

                        <form onSubmit={handleSaveAWS} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Profile Name</label>
                                    <input
                                        type="text" value={awsProfile}
                                        onChange={(e) => setAwsProfile(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                        placeholder="e.g., AWS DEMO"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Region</label>
                                    <input
                                        type="text" value={awsRegion}
                                        onChange={(e) => setAwsRegion(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                        placeholder="us-east-1"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Access Key ID</label>
                                    <input
                                        type="text" value={awsAccessKey}
                                        onChange={(e) => setAwsAccessKey(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                        placeholder="AKIA..."
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Secret Access Key</label>
                                    <input
                                        type="password" value={awsSecretKey}
                                        onChange={(e) => setAwsSecretKey(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                        placeholder="••••••••••••••••••••••••••••••••"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={handleTestAWS}
                                    disabled={testing || !awsAccessKey}
                                    className="flex-1 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold py-2.5 rounded-lg transition-all disabled:opacity-50"
                                >
                                    {testing ? <span className="animate-spin material-symbols-outlined text-sm">progress_activity</span> : <span className="material-symbols-outlined text-sm">wifi_tethering</span>}
                                    Test Connection
                                </button>
                                <button
                                    type="submit"
                                    disabled={!isAdmin || !awsSecretKey}
                                    className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-blue-600 text-white font-bold py-2.5 rounded-lg shadow-lg shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-50"
                                >
                                    <span className="material-symbols-outlined text-sm">key</span>
                                    Store Credentials
                                </button>
                            </div>
                        </form>
                    </section>

                    {/* Polling & Retention */}
                    <section className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                        <div className="flex items-center gap-2 mb-6 text-primary">
                            <span className="material-symbols-outlined">update</span>
                            <h3 className="font-bold">System Polling & Data Persistence</h3>
                        </div>

                        <form onSubmit={handleSaveGeneral} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2 ml-1">Polling Interval (min)</label>
                                <input
                                    type="number" min="1" max="60" value={pollInterval}
                                    onChange={(e) => setPollInterval(e.target.value)}
                                    disabled={!isAdmin}
                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all disabled:opacity-50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2 ml-1">Retention Window (days)</label>
                                <input
                                    type="number" min="1" max="365" value={retention}
                                    onChange={(e) => setRetention(e.target.value)}
                                    disabled={!isAdmin}
                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all disabled:opacity-50"
                                />
                            </div>
                            <div className="md:col-span-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={!isAdmin}
                                    className="bg-slate-800 hover:bg-slate-900 text-white font-bold py-2 px-6 rounded-lg transition-all active:scale-[0.98] disabled:opacity-50 text-sm"
                                >
                                    Apply Changes
                                </button>
                            </div>
                        </form>
                    </section>


                </div>
            </main>


        </div>
    );
}

export default SettingsPage;
