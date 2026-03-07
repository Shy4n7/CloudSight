import React, { useState, useEffect } from 'react';

function OfflineBanner() {
    const [isOffline, setIsOffline] = useState(!navigator.onLine);

    useEffect(() => {
        const goOffline = () => setIsOffline(true);
        const goOnline = () => setIsOffline(false);

        window.addEventListener('offline', goOffline);
        window.addEventListener('online', goOnline);

        if (window.api?.onConnectivityChange) {
            window.api.onConnectivityChange((status) => setIsOffline(!status));
        }

        return () => {
            window.removeEventListener('offline', goOffline);
            window.removeEventListener('online', goOnline);
            window.api?.removeAllListeners?.('connectivity:change');
        };
    }, []);

    if (!isOffline) return null;

    return (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-rose-500 text-white text-center py-2 px-4 text-xs font-bold shadow-2xl flex items-center justify-center gap-3 animate-slide-down">
            <span className="material-symbols-outlined text-sm animate-pulse">cloud_off</span>
            Cloud connection lost – using cached data. Polling paused. Reconnecting automatically…
        </div>
    );
}

export default OfflineBanner;
