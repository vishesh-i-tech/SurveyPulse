import React from 'react';
import { WifiOff, RefreshCw, CheckCircle, CloudUpload } from 'lucide-react';
import { useNetwork } from '../context/NetworkContext';

const C = {
  paper: '#F5F1E7',
  paperDim: '#EDE7D8',
  ink: '#20283B',
  inkSoft: '#5B5A4E',
  line: '#DAD2BC',
  navy: '#243352',
  ochre: '#C08829',
  ochreLight: '#FCF7ED',
  green: '#3F6B4F',
  greenLight: '#EEF4EF',
  red: '#B23A34',
  card: '#FFFDF7',
};

export function OfflineBanner() {
  const { isOnline, pendingCount, isSyncing, triggerSync } = useNetwork();

  if (isOnline && !isSyncing && pendingCount === 0) {
    return null;
  }

  return (
    <div
      style={{
        background: !isOnline ? C.ochreLight : C.paperDim,
        borderBottom: `1px solid ${!isOnline ? '#E8D5B5' : C.line}`,
        color: !isOnline ? '#8A5D16' : C.ink,
        padding: '7px 16px',
        fontSize: 12,
        fontWeight: 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        transition: 'all 0.2s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        {!isOnline ? (
          <WifiOff size={14} color="#8A5D16" />
        ) : isSyncing ? (
          <RefreshCw size={14} color={C.navy} style={{ animation: 'spin 1s linear infinite' }} />
        ) : (
          <CloudUpload size={14} color={C.navy} />
        )}

        <span>
          {!isOnline
            ? "You're offline — changes will sync automatically"
            : isSyncing
            ? 'Syncing offline changes with server…'
            : `${pendingCount} offline change${pendingCount === 1 ? '' : 's'} waiting to sync`}
        </span>
      </div>

      {pendingCount > 0 && isOnline && !isSyncing && (
        <button
          onClick={triggerSync}
          style={{
            background: C.navy,
            color: '#fff',
            border: 'none',
            borderRadius: 12,
            padding: '2px 8px',
            fontSize: 10.5,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Sync Now
        </button>
      )}

      {pendingCount > 0 && !isOnline && (
        <span
          style={{
            background: '#ECD9BD',
            color: '#704B10',
            padding: '1px 6px',
            borderRadius: 10,
            fontSize: 10.5,
            fontWeight: 600,
          }}
        >
          {pendingCount} queued
        </span>
      )}
    </div>
  );
}

export function OfflineToast() {
  const { toastMessage } = useNetwork();

  if (!toastMessage) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 84,
        left: '50%',
        transform: 'translateX(-50%)',
        background: C.navy,
        color: '#FFFFFF',
        padding: '9px 16px',
        borderRadius: 24,
        fontSize: 12.5,
        fontWeight: 500,
        boxShadow: '0 4px 16px rgba(36,51,82,0.3)',
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        maxWidth: '90%',
        pointerEvents: 'none',
        animation: 'fadeIn 0.2s ease',
      }}
    >
      <CheckCircle size={15} color="#85D19A" />
      <span>{toastMessage}</span>
    </div>
  );
}
