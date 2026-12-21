import React, { useState } from 'react';

function LoginPage({ onLogin }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const api = window.api;
            if (!api) {
                if (username && password) {
                    onLogin({ token: 'demo-token', role: 'admin', username });
                } else {
                    setError('Please enter username and password.');
                }
                return;
            }
            const result = await api.loginUser(username, password);
            if (result.success) {
                onLogin({ token: result.token, ...result.user });
            } else {
                setError(result.error || 'Login failed.');
            }
        } catch (err) {
            setError('An unexpected error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark p-6">
            <div className="w-full max-w-md bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 shadow-xl backdrop-blur-sm">
                <div className="flex flex-col items-center mb-10">
                    <div className="bg-primary rounded-xl p-3 text-white mb-4 shadow-lg shadow-primary/20">
                        <span className="material-symbols-outlined text-3xl">monitoring</span>
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">CloudSight</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2">Sign in to manage your infrastructure</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Username</label>
                        <div className="relative">
                            <input
                                type="text"
                                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all pl-10"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="e.g., admin"
                                required
                            />
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xl">person</span>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5 ml-1">Password</label>
                        <div className="relative">
                            <input
                                type="password"
                                className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all pl-10"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                            />
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xl">lock</span>
                        </div>
                    </div>

                    {error && (
                        <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                            <span className="material-symbols-outlined text-sm">error</span>
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-primary hover:bg-blue-600 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <span className="animate-spin material-symbols-outlined">progress_activity</span>
                        ) : (
                            'Sign In to Dashboard'
                        )}
                    </button>

                    <div className="text-center">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Forgot your credentials? <span className="text-primary hover:underline cursor-pointer">Contact Administrator</span>
                        </p>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default LoginPage;
