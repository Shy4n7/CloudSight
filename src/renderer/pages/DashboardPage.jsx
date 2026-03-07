import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, Legend, AreaChart, Area
} from 'recharts';

function DashboardPage({ session, onLogout }) {
    const [metrics, setMetrics] = useState([]);
    const [analytics, setAnalytics] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [instances, setInstances] = useState([]);
    const [selectedInstance, setSelectedInstance] = useState('');
    const [trend, setTrend] = useState(null);
    const [systemStatus, setSystemStatus] = useState({
        pollingActive: false,
        lastUpdated: null,
        systemHealth: 'Healthy'
    });
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        if (!window.api) return;

        const fetchData = async () => {
            try {
                const [inst, status, al] = await Promise.allSettled([
                    window.api.getInstances(),
                    window.api.getSystemStatus(),
                    window.api.getRecentAlerts({ limit: 5 })
                ]);

                if (inst.status === 'fulfilled') {
                    setInstances(inst.value);
                    if (inst.value.length > 0 && !selectedInstance) {
                        setSelectedInstance(inst.value[0].instance_id);
                    }
                }
                if (status.status === 'fulfilled') setSystemStatus(status.value);
                if (al.status === 'fulfilled') setAlerts(al.value);
            } catch (err) {
                console.error('Failed to fetch dashboard data', err);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 30000);

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!window.api || !selectedInstance) return;

        const fetchDetails = async () => {
            const [m, t] = await Promise.all([
                window.api.getRecentMetrics({ instanceId: selectedInstance, limit: 30 }),
                window.api.getTrendInfo(selectedInstance)
            ]);

            if (m) {
                const chartData = m.reverse().map(item => ({
                    time: new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    value: item.value,
                    name: item.metric_name
                }));
                setMetrics(chartData);
            }
            if (t) setTrend(t);
        };

        fetchDetails();
    }, [selectedInstance]);

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await window.api.exportMetricsCSV({ instanceId: selectedInstance });
            if (res.success) {
                alert('Export successful!');
            }
        } catch (err) {
            alert('Export failed: ' + err.message);
        } finally {
            setExporting(false);
        }
    };

    const latestCPU = metrics.filter(m => m.name === 'CPUUtilization').slice(-1)[0]?.value || 0;
    const selectedProvider = instances.find(i => i.instance_id === selectedInstance)?.provider || 'aws';

    return (
        <div className="flex h-screen overflow-hidden bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100 font-display">
            <Sidebar session={session} onLogout={onLogout} />

            <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
                <header className="h-16 flex items-center justify-between px-8 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-background-light dark:bg-background-dark z-10">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold text-white ${selectedProvider === 'aws' ? 'bg-orange-500' :
                                    selectedProvider === 'azure' ? 'bg-blue-600' : 'bg-rose-500'
                                }`}>
                                {selectedProvider.toUpperCase()}
                            </div>
                            <h2 className="text-lg font-semibold truncate max-w-[200px]">
                                {selectedInstance || 'Cloud Infrastructure'}
                            </h2>
                        </div>
                        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-2"></div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                            <span className="relative flex h-2 w-2">
                                {systemStatus.pollingActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${systemStatus.pollingActive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                            </span>
                            {systemStatus.pollingActive ? 'Active Polling' : 'Polling Inactive'}
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={handleExport}
                            disabled={exporting}
                            className="text-xs font-bold py-1.5 px-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined text-sm">download</span>
                            {exporting ? 'EXPORTING...' : 'EXPORT CSV'}
                        </button>
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border ${systemStatus.systemHealth === 'Healthy'
                            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                            }`}>
                            <span className="material-symbols-outlined text-sm">
                                {systemStatus.systemHealth === 'Healthy' ? 'check_circle' : 'warning'}
                            </span>
                            {systemStatus.systemHealth.toUpperCase()}
                        </div>
                    </div>
                </header>

                <div className="p-8 space-y-8">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                                <span>Infrastructure</span>
                                <span className="material-symbols-outlined text-xs">chevron_right</span>
                                <span className="text-slate-900 dark:text-slate-100">Analytics & Trends</span>
                            </div>
                            <h3 className="text-2xl font-bold tracking-tight">Resource Overview</h3>
                        </div>

                        <div className="flex gap-4">
                            <div className="flex flex-col gap-1.5">
                                <span className="text-[10px] font-bold uppercase text-slate-500 ml-1">Instance Selector</span>
                                <div className="relative min-w-[240px]">
                                    <select
                                        className="w-full bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-lg text-sm py-2  px-3 appearance-none focus:ring-primary focus:border-primary outline-none"
                                        value={selectedInstance}
                                        onChange={(e) => setSelectedInstance(e.target.value)}
                                    >
                                        {instances.length === 0 && <option>No instances found</option>}
                                        {instances.map(i => (
                                            <option key={i.instance_id} value={i.instance_id}>
                                                {i.instance_id} ({i.provider.toUpperCase()})
                                            </option>
                                        ))}
                                    </select>
                                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">expand_more</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="bg-white dark:bg-slate-800/50 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="flex justify-between items-start mb-4">
                                <span className="text-sm font-medium text-slate-500">Current CPU</span>
                                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg">
                                    <span className="material-symbols-outlined">memory</span>
                                </div>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <p className="text-3xl font-bold">{latestCPU.toFixed(1)}%</p>
                                {trend && (
                                    <span className={`text-[10px] font-bold flex items-center ${trend.trend_direction === 'Increasing' ? 'text-rose-500' :
                                            trend.trend_direction === 'Decreasing' ? 'text-emerald-500' : 'text-slate-400'
                                        }`}>
                                        <span className="material-symbols-outlined text-xs">
                                            {trend.trend_direction === 'Increasing' ? 'trending_up' :
                                                trend.trend_direction === 'Decreasing' ? 'trending_down' : 'trending_flat'}
                                        </span>
                                        {trend.trend_direction.toUpperCase()}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800/50 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="flex justify-between items-start mb-4">
                                <span className="text-sm font-medium text-slate-500">7-Day Average</span>
                                <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg">
                                    <span className="material-symbols-outlined">history</span>
                                </div>
                            </div>
                            <p className="text-3xl font-bold">{trend ? trend.daily_avg_cpu.toFixed(1) : latestCPU.toFixed(1)}%</p>
                            <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold tracking-wider">Historical baseline</p>
                        </div>

                        <div className="bg-white dark:bg-slate-800/50 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="flex justify-between items-start mb-4">
                                <span className="text-sm font-medium text-slate-500">Cloud Health</span>
                                <div className="p-2 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg">
                                    <span className="material-symbols-outlined">analytics</span>
                                </div>
                            </div>
                            <p className="text-3xl font-bold">Stable</p>
                            <p className="text-[10px] text-emerald-500 mt-1 font-bold">OPTIMIZED</p>
                        </div>

                        <div className="bg-white dark:bg-slate-800/50 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm text-center flex flex-col items-center justify-center">
                            <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Primary Provider</h4>
                            <div className={`text-sm font-bold px-4 py-1 rounded-full text-white ${selectedProvider === 'aws' ? 'bg-orange-500' :
                                    selectedProvider === 'azure' ? 'bg-blue-600' : 'bg-rose-500'
                                }`}>
                                {selectedProvider.toUpperCase()}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-8 shadow-sm">
                        <div className="flex justify-between items-start mb-8">
                            <div>
                                <h4 className="text-lg font-bold">Real-time Performance</h4>
                                <p className="text-sm text-slate-500">Live CPU metrics from {selectedProvider.toUpperCase()} cloud API</p>
                            </div>
                            <div className="p-1 px-3 bg-primary/10 text-primary text-[10px] font-bold rounded-lg border border-primary/20 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse"></span>
                                LIVE STREAMING
                            </div>
                        </div>

                        <div className="h-80 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={metrics}>
                                    <defs>
                                        <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3d84f5" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#3d84f5" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.3} />
                                    <XAxis dataKey="time" axisLine={false} tickLine={false} stroke="#64748b" tick={{ fontSize: 10 }} />
                                    <YAxis axisLine={false} tickLine={false} stroke="#64748b" tick={{ fontSize: 12 }} unit="%" />
                                    <Tooltip
                                        contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc' }}
                                        labelStyle={{ color: '#94a3b8' }}
                                    />
                                    <Area type="monotone" dataKey="value" stroke="#3d84f5" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" animationDuration={500} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-8">
                        <div className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                            <h4 className="text-base font-bold mb-6">Recent System Events</h4>
                            <div className="space-y-4">
                                {alerts.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No critical events recorded</p>}
                                {alerts.map(alert => (
                                    <div key={alert.id} className="flex gap-4 p-3 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-all">
                                        <div className={`w-2 h-2 mt-1.5 rounded-full ${alert.severity === 'critical' ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start mb-1">
                                                <p className="text-sm font-bold truncate pr-4">{alert.message}</p>
                                                <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                                                    {new Date(alert.created_at).toLocaleTimeString()}
                                                </span>
                                            </div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{alert.provider} | {alert.instance_id}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-6">
                                <h4 className="text-base font-bold">Historical Predictions</h4>
                                {trend && (
                                    <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${trend.trend_direction === 'Increasing' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
                                        }`}>
                                        TREND: {trend.trend_direction.toUpperCase()}
                                    </span>
                                )}
                            </div>
                            <div className="space-y-6">
                                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                                    <p className="text-xs text-slate-500 font-bold uppercase mb-2">Usage Forecast</p>
                                    <p className="text-sm">Based on the current <strong>{trend?.trend_direction || 'stable'}</strong> trend, your utilization is expected to remain consistent over the next 48 hours for instance <strong>{selectedInstance}</strong>.</p>
                                </div>
                                <div className="flex items-center justify-between p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                                    <div>
                                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold uppercase">Optimization Insight</p>
                                        <p className="text-sm mt-1">Instance seems appropriately sized for current workloads.</p>
                                    </div>
                                    <span className="material-symbols-outlined text-emerald-500">task_alt</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default DashboardPage;
