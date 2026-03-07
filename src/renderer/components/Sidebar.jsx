import React from 'react';
import { Link, useLocation } from 'react-router-dom';

function Sidebar({ session, onLogout }) {
    const location = useLocation();
    const isActive = (path) => location.pathname === path;

    return (
        <aside className="w-64 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] shrink-0">
            <div className="p-6 flex items-center gap-3">
                <div className="bg-blue-600 rounded-lg p-2 text-white shadow-lg shadow-blue-500/20">
                    <span className="material-symbols-outlined">monitoring</span>
                </div>
                <div className="flex flex-col">
                    <h1 className="text-base font-bold leading-tight tracking-tight">CloudSight</h1>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Enterprise Monitor</p>
                </div>
            </div>

            <nav className="flex-1 px-3 space-y-1">
                <Link
                    to="/dashboard"
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${isActive('/dashboard')
                        ? 'bg-blue-600/10 border-l-4 border-blue-600 text-blue-600 font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                >
                    <span className="material-symbols-outlined">dashboard</span>
                    <span className="text-sm font-medium">Dashboard</span>
                </Link>

                <Link
                    to="/settings"
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${isActive('/settings')
                        ? 'bg-blue-600/10 border-l-4 border-blue-600 text-blue-600 font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                >
                    <span className="material-symbols-outlined">settings</span>
                    <span className="text-sm font-medium">Settings</span>
                </Link>

            </nav>

            <div className="p-4 mt-auto border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-4 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
                    <div className="rounded-full h-8 w-8 bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center overflow-hidden border border-blue-200 dark:border-blue-800">
                        <span className="material-symbols-outlined text-blue-600 dark:text-blue-400 text-lg">person</span>
                    </div>
                    <div className="flex flex-col min-w-0">
                        <p className="text-xs font-bold truncate text-slate-700 dark:text-slate-200">{session?.username || 'Guest'}</p>
                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">{session?.role || 'Viewer'}</p>
                    </div>
                </div>
                <button
                    onClick={onLogout}
                    className="w-full text-xs font-bold py-2.5 px-3 rounded-lg border border-rose-200 dark:border-rose-900/30 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/10 transition-all active:scale-95"
                >
                    Terminate Session
                </button>
            </div>
        </aside>
    );
}

export default Sidebar;
