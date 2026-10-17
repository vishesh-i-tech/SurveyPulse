import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Network } from '@capacitor/network';
import { App as CapApp } from '@capacitor/app';
import { getSyncQueue } from '../services/offlineStorage';
import { syncPendingActions, subscribeToSync } from '../services/syncManager';

const NetworkContext = createContext(null);

export function NetworkProvider({ children, onDataRefresh }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Trigger synchronization of offline queue
  const triggerSync = useCallback(async () => {
    if (!isOnline || isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await syncPendingActions();
      const queue = await getSyncQueue();
      setPendingCount(queue.length);
      if (res.synced > 0 && typeof onDataRefresh === 'function') {
        await onDataRefresh();
      }
    } catch (err) {
      console.error('Error during auto-sync:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing, onDataRefresh]);

  // Load initial queue count
  useEffect(() => {
    getSyncQueue().then(queue => setPendingCount(queue.length));
  }, []);

  // Subscribe to syncManager events (e.g. offline save toasts, queue changes)
  useEffect(() => {
    const unsubscribe = subscribeToSync(event => {
      if (event.type === 'offline_saved') {
        setPendingCount(event.count || 0);
        setToastMessage(event.message || 'Saved offline — will sync when online');
        setTimeout(() => setToastMessage(null), 3500);
      } else if (event.type === 'queue_updated') {
        setPendingCount(event.count || 0);
      } else if (event.type === 'sync_start') {
        setIsSyncing(true);
      } else if (event.type === 'sync_complete') {
        setIsSyncing(false);
        setPendingCount(event.remaining || 0);
        if (event.synced > 0) {
          setToastMessage(`Synced ${event.synced} offline ${event.synced === 1 ? 'change' : 'changes'}`);
          setTimeout(() => setToastMessage(null), 3000);
          if (typeof onDataRefresh === 'function') {
            onDataRefresh();
          }
        }
      }
    });

    return () => unsubscribe();
  }, [onDataRefresh]);

  // Listen to network status using Capacitor Network API + Web listeners
  useEffect(() => {
    let capListener = null;

    async function initNetwork() {
      try {
        const status = await Network.getStatus();
        setIsOnline(status.connected);

        capListener = await Network.addListener('networkStatusChange', status => {
          const online = !!status.connected;
          setIsOnline(online);
          if (online) {
            triggerSync();
          }
        });
      } catch {
        // Fallback to window event listeners
      }
    }

    initNetwork();

    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // App state listener (resume/active) via Capacitor App
    let appStateListener = null;
    try {
      CapApp.addListener('appStateChange', state => {
        if (state.isActive && navigator.onLine) {
          triggerSync();
        }
      }).then(l => {
        appStateListener = l;
      });
    } catch {}

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (capListener && typeof capListener.remove === 'function') {
        capListener.remove();
      }
      if (appStateListener && typeof appStateListener.remove === 'function') {
        appStateListener.remove();
      }
    };
  }, [triggerSync]);

  const value = {
    isOnline,
    pendingCount,
    isSyncing,
    toastMessage,
    setToastMessage,
    triggerSync,
  };

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork() {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used within a NetworkProvider');
  }
  return context;
}
