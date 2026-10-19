import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  X,
  Shield,
  FileText,
  Users,
  Building2,
  Image as ImageIcon,
  HardDrive,
  LogOut,
  ExternalLink,
  Clock,
  Check
} from 'lucide-react';
import {
  getConnectedAccount,
  connectGoogleAccount,
  disconnectGoogleAccount,
  listBackups,
  downloadBackup,
  performDriveBackup,
  restoreFromDriveBackup,
  isSessionValid,
  GoogleAuthError,
  GoogleDriveApiError
} from '../../services/googleDriveService';
import { appStorageAdapter } from '../../services/localDb';

function formatBytes(bytes) {
  const n = Number(bytes);
  if (!n || isNaN(n) || n <= 0) return '0 KB';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatIsoDate(isoStr) {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoStr;
  }
}

export default function GoogleDriveModal({ ctx, onClose }) {
  const { C, t, reloadData, settings, data } = ctx;

  const [account, setAccount] = useState(() => getConnectedAccount());
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [backups, setBackups] = useState([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [backupInProgress, setBackupInProgress] = useState(false);
  const [restoreInProgress, setRestoreInProgress] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error' | 'info', text, detail }

  // Restore Confirmation State
  const [confirmRestore, setConfirmRestore] = useState(null); // { file, stats, isLegacy, validating, error }

  // Online / Offline listener
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch available backups from Google Drive
  const fetchBackups = useCallback(async () => {
    if (!isSessionValid()) {
      setBackups([]);
      return;
    }
    setLoadingBackups(true);
    try {
      const list = await listBackups();
      setBackups(list || []);
    } catch (err) {
      if (err.code === 'AUTH_EXPIRED') {
        setAccount(null);
        setStatusMessage({
          type: 'error',
          text: t.oauthConfigMissing ? 'Google authorization expired. Please reconnect.' : err.message
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: err.message
        });
      }
    } finally {
      setLoadingBackups(false);
    }
  }, [t]);

  // Initial load
  useEffect(() => {
    if (account?.connected) {
      fetchBackups();
    }
  }, [account?.connected, fetchBackups]);

  // Connect Google Account
  const handleConnect = async () => {
    setStatusMessage(null);
    try {
      const acc = await connectGoogleAccount();
      setAccount(acc);
      await fetchBackups();
    } catch (err) {
      if (err.code === 'CONFIG_MISSING') {
        setStatusMessage({
          type: 'error',
          text: t.oauthConfigMissing
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: err.message || 'Failed to connect Google account.'
        });
      }
    }
  };

  // Disconnect Google Account
  const handleDisconnect = async () => {
    if (backupInProgress || restoreInProgress) return;
    if (!window.confirm(t.disconnectConfirm)) return;
    try {
      await disconnectGoogleAccount();
      setAccount(null);
      setBackups([]);
      setStatusMessage(null);
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.message });
    }
  };

  // Manual Backup Now
  const handleBackupNow = async () => {
    if (backupInProgress || restoreInProgress || !isOnline) return;
    setBackupInProgress(true);
    setStatusMessage({ type: 'info', text: t.backingUp });

    try {
      const result = await performDriveBackup({ storageAdapter: appStorageAdapter });
      await reloadData();
      setStatusMessage({
        type: 'success',
        text: t.backupComplete,
        detail: result.stats
          ? `${result.stats.consignmentsCount} ${t.consignmentsCount}, ${result.stats.surveyorsCount} ${t.surveyorsCount}, ${result.stats.attachmentsCount ?? result.stats.photosCount ?? 0} ${t.photosCount}`
          : null
      });
      await fetchBackups();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Backup upload failed.'
      });
    } finally {
      setBackupInProgress(false);
    }
  };

  // Prepare Restore (Download & Validate Checksum before showing confirmation)
  const handleSelectRestore = async (backupFile) => {
    if (backupInProgress || restoreInProgress || !isOnline) return;
    setConfirmRestore({
      file: backupFile,
      stats: null,
      validating: true,
      error: null
    });

    try {
      const downloaded = await downloadBackup(backupFile.id);
      setConfirmRestore({
        file: backupFile,
        stats: downloaded.stats,
        isLegacy: downloaded.isLegacy,
        validating: false,
        error: null
      });
    } catch (err) {
      setConfirmRestore({
        file: backupFile,
        stats: null,
        validating: false,
        error: err.message || 'Validation failed for this backup file.'
      });
    }
  };

  // Execute Confirmed Restore
  const handleConfirmRestore = async () => {
    if (!confirmRestore || !confirmRestore.file || restoreInProgress) return;
    const fileId = confirmRestore.file.id;
    setRestoreInProgress(true);
    setStatusMessage({ type: 'info', text: t.restoring });

    try {
      const result = await restoreFromDriveBackup(fileId, appStorageAdapter);
      await reloadData();
      setConfirmRestore(null);
      setStatusMessage({
        type: 'success',
        text: t.restoreSuccessMsg,
        detail: result.stats
          ? `${result.stats.consignmentsCount} ${t.consignmentsCount}, ${result.stats.surveyorsCount} ${t.surveyorsCount}, ${result.stats.photosCount} ${t.photosCount}`
          : null
      });
    } catch (err) {
      setConfirmRestore(null);
      setStatusMessage({
        type: 'error',
        text: t.restoreFailedMsg,
        detail: `${err.message} — ${t.rollbackVerified}`
      });
    } finally {
      setRestoreInProgress(false);
    }
  };

  // Current Local Stats for comparison
  const localStats = useMemo(() => {
    return {
      jobs: (data?.consignments || []).length,
      surveyors: (data?.surveyors || []).length,
      companies: (data?.headSurveyors || []).length,
      photos: (data?.attachments || []).length
    };
  }, [data]);

  const isBusy = backupInProgress || restoreInProgress;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center'
      }}
    >
      {/* Backdrop */}
      <div
        onClick={isBusy ? undefined : onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(2px)'
        }}
      />

      {/* Modal Sheet Content */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 480,
          maxHeight: '90vh',
          background: C.paper,
          borderRadius: '20px 20px 0 0',
          overflowY: 'auto',
          boxShadow: '0 -8px 30px rgba(0,0,0,0.3)',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Sticky Header */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            background: C.paper,
            padding: '16px 18px 12px',
            borderBottom: `1px solid ${C.line}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: C.paperDim,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: C.navy
              }}
            >
              <Cloud size={20} />
            </div>
            <div>
              <div style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", fontSize: 16.5, fontWeight: 800, color: C.ink }}>
                {t.googleDriveBackup}
              </div>
              <div style={{ fontSize: 11.5, color: C.inkSoft }}>
                {t.googleDriveDesc}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isBusy}
            style={{
              background: 'none',
              border: 'none',
              color: C.inkSoft,
              padding: 6,
              cursor: isBusy ? 'not-allowed' : 'pointer',
              borderRadius: 8
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: '16px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Offline Banner */}
          {!isOnline && (
            <div
              style={{
                background: C.isDark ? '#422006' : '#FEF3C7',
                border: `1px solid ${C.ochre}`,
                color: C.isDark ? '#FDE68A' : '#92400E',
                borderRadius: 10,
                padding: '10px 12px',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8
              }}
            >
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <div>{t.offlineNotice}</div>
            </div>
          )}

          {/* Status Message Banner */}
          {statusMessage && (
            <div
              style={{
                background:
                  statusMessage.type === 'success'
                    ? (C.isDark ? '#064E3B' : '#ECFDF5')
                    : statusMessage.type === 'error'
                    ? (C.isDark ? '#4C0519' : '#FFF1F2')
                    : (C.isDark ? '#1E293B' : '#F1F5F9'),
                border: `1px solid ${
                  statusMessage.type === 'success'
                    ? C.green
                    : statusMessage.type === 'error'
                    ? C.red
                    : C.navy
                }`,
                color:
                  statusMessage.type === 'success'
                    ? (C.isDark ? '#A7F3D0' : '#065F46')
                    : statusMessage.type === 'error'
                    ? (C.isDark ? '#FECDD3' : '#9F1239')
                    : C.ink,
                borderRadius: 10,
                padding: '10px 12px',
                fontSize: 12.5,
                display: 'flex',
                flexDirection: 'column',
                gap: 4
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                {statusMessage.type === 'success' && <CheckCircle size={16} />}
                {statusMessage.type === 'error' && <AlertCircle size={16} />}
                {statusMessage.type === 'info' && <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />}
                <span>{statusMessage.text}</span>
              </div>
              {statusMessage.detail && (
                <div style={{ fontSize: 11.5, opacity: 0.9, paddingLeft: 24 }}>
                  {statusMessage.detail}
                </div>
              )}
            </div>
          )}

          {/* SECTION 1: GOOGLE ACCOUNT CONNECTION */}
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 12,
              padding: 14
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                {t.googleAccount}
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: account?.connected ? C.green : C.inkSoft,
                  background: C.paperDim,
                  padding: '2px 8px',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: account?.connected ? C.green : C.inkSoft
                  }}
                />
                {account?.connected ? (t.connectedAs || 'Connected') : t.notConnected}
              </span>
            </div>

            {account?.connected ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                  {account.account?.picture ? (
                    <img
                      src={account.account.picture}
                      alt="Google Profile"
                      style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: C.paperDim,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.navy,
                        fontWeight: 700,
                        fontSize: 14
                      }}
                    >
                      {(account.account?.name || 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: C.ink, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                      {account.account?.name || 'Google User'}
                    </div>
                    {account.account?.email && (
                      <div style={{ fontSize: 11.5, color: C.inkSoft, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                        {account.account.email}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={isBusy}
                  style={{
                    background: 'transparent',
                    border: `1px solid ${C.line}`,
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: C.red,
                    cursor: isBusy ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0
                  }}
                >
                  <LogOut size={14} />
                  <span>{t.disconnect}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnect}
                disabled={isBusy || !isOnline}
                style={{
                  width: '100%',
                  background: C.navy,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '10px 14px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: isBusy || !isOnline ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  opacity: !isOnline ? 0.6 : 1
                }}
              >
                <Cloud size={16} />
                <span>{t.connectGoogle}</span>
              </button>
            )}
          </div>

          {/* SECTION 2: MANUAL BACKUP ACTION */}
          {account?.connected && (
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.line}`,
                borderRadius: 12,
                padding: 14
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {t.lastCloudBackup}
                </span>
                <span style={{ fontSize: 11.5, color: C.ink, fontWeight: 600 }}>
                  {settings?.lastBackupDate ? formatIsoDate(settings.lastBackupDate) : t.neverBackedUp}
                </span>
              </div>

              <div style={{ fontSize: 12, color: C.inkSoft, marginBottom: 12 }}>
                Current local data: {localStats.jobs} {t.consignmentsCount}, {localStats.surveyors} {t.surveyorsCount}, {localStats.photos} {t.photosCount}
              </div>

              <button
                type="button"
                onClick={handleBackupNow}
                disabled={isBusy || !isOnline}
                style={{
                  width: '100%',
                  background: C.navy,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '11px 14px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: isBusy || !isOnline ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  opacity: isBusy || !isOnline ? 0.65 : 1
                }}
              >
                {backupInProgress ? (
                  <>
                    <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    <span>{t.backingUp}</span>
                  </>
                ) : (
                  <>
                    <CloudUpload size={16} />
                    <span>{t.backupNow}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* SECTION 3: AVAILABLE CLOUD BACKUPS */}
          {account?.connected && (
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.line}`,
                borderRadius: 12,
                padding: 14
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                  {t.cloudBackups} ({backups.length})
                </div>
                <button
                  type="button"
                  onClick={fetchBackups}
                  disabled={loadingBackups || isBusy || !isOnline}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: C.navy,
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: loadingBackups || isBusy || !isOnline ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <RefreshCw size={12} style={{ animation: loadingBackups ? 'spin 1s linear infinite' : 'none' }} />
                  <span>{t.refreshBackups}</span>
                </button>
              </div>

              {loadingBackups ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: C.inkSoft, fontSize: 13 }}>
                  <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite', marginBottom: 6 }} />
                  <div>{t.fetchingBackups || 'Loading backups…'}</div>
                </div>
              ) : backups.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: C.inkSoft, fontSize: 12.5 }}>
                  <Cloud size={28} style={{ opacity: 0.4, marginBottom: 6 }} />
                  <div>{t.noCloudBackups}</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        background: C.paperDim,
                        borderRadius: 10,
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>
                            {formatIsoDate(b.createdTime)}
                          </div>
                          <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>
                            {formatBytes(b.size)} • {b.name}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectRestore(b)}
                          disabled={isBusy || !isOnline}
                          style={{
                            background: C.card,
                            border: `1px solid ${C.line}`,
                            borderRadius: 6,
                            padding: '6px 12px',
                            fontSize: 12,
                            fontWeight: 600,
                            color: C.navy,
                            cursor: isBusy || !isOnline ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                          }}
                        >
                          <CloudDownload size={14} />
                          <span>{t.restoreFromCloud}</span>
                        </button>
                      </div>

                      {/* Display appProperties stats if available on Drive file */}
                      {b.appProperties && (
                        <div style={{ display: 'flex', gap: 12, fontSize: 11, color: C.inkSoft }}>
                          {b.appProperties.consignmentsCount && (
                            <span>Jobs: {b.appProperties.consignmentsCount}</span>
                          )}
                          {b.appProperties.surveyorsCount && (
                            <span>Surveyors: {b.appProperties.surveyorsCount}</span>
                          )}
                          {b.appProperties.photosCount && (
                            <span>Photos: {b.appProperties.photosCount}</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 4: RESTORE CONFIRMATION DIALOG / COMPARISON */}
          {confirmRestore && (
            <div
              style={{
                background: C.card,
                border: `2px solid ${C.ochre}`,
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                boxShadow: '0 4px 14px rgba(0,0,0,0.1)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.ochre }}>
                <AlertTriangle size={20} />
                <div style={{ fontWeight: 700, fontSize: 15, color: C.ink }}>
                  {t.restoreConfirmTitle}
                </div>
              </div>

              {/* Data overwrite warning */}
              <div
                style={{
                  background: C.isDark ? '#422006' : '#FFFBEB',
                  border: `1px solid ${C.ochre}`,
                  color: C.isDark ? '#FDE68A' : '#B45309',
                  borderRadius: 8,
                  padding: '8px 10px',
                  fontSize: 12,
                  lineHeight: 1.4
                }}
              >
                {t.restoreWarning}
              </div>

              {confirmRestore.validating ? (
                <div style={{ textAlign: 'center', padding: '16px 0', color: C.inkSoft, fontSize: 13 }}>
                  <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite', marginBottom: 6 }} />
                  <div>{t.comparingData}</div>
                </div>
              ) : confirmRestore.error ? (
                <div
                  style={{
                    background: C.isDark ? '#4C0519' : '#FFF1F2',
                    border: `1px solid ${C.red}`,
                    color: C.red,
                    borderRadius: 8,
                    padding: '8px 10px',
                    fontSize: 12
                  }}
                >
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>Integrity Check Failed:</div>
                  <div>{confirmRestore.error}</div>
                </div>
              ) : (
                /* Comparison Grid */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.2fr 1fr 1fr',
                      gap: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      color: C.inkSoft,
                      paddingBottom: 4,
                      borderBottom: `1px solid ${C.line}`
                    }}
                  >
                    <span>ITEM</span>
                    <span style={{ textAlign: 'center' }}>{t.currentLocalData}</span>
                    <span style={{ textAlign: 'center', color: C.navy }}>{t.incomingBackupData}</span>
                  </div>

                  {/* Consignments / Jobs */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, fontSize: 12, color: C.ink }}>
                    <span style={{ fontWeight: 600 }}>{t.consignmentsCount}</span>
                    <span style={{ textAlign: 'center' }}>{localStats.jobs}</span>
                    <span style={{ textAlign: 'center', fontWeight: 700, color: C.navy }}>
                      {confirmRestore.stats?.consignmentsCount ?? '—'}
                    </span>
                  </div>

                  {/* Surveyors */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, fontSize: 12, color: C.ink }}>
                    <span style={{ fontWeight: 600 }}>{t.surveyorsCount}</span>
                    <span style={{ textAlign: 'center' }}>{localStats.surveyors}</span>
                    <span style={{ textAlign: 'center', fontWeight: 700, color: C.navy }}>
                      {confirmRestore.stats?.surveyorsCount ?? '—'}
                    </span>
                  </div>

                  {/* Companies */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, fontSize: 12, color: C.ink }}>
                    <span style={{ fontWeight: 600 }}>{t.companiesCount}</span>
                    <span style={{ textAlign: 'center' }}>{localStats.companies}</span>
                    <span style={{ textAlign: 'center', fontWeight: 700, color: C.navy }}>
                      {confirmRestore.stats?.companiesCount ?? confirmRestore.stats?.headSurveyorsCount ?? '—'}
                    </span>
                  </div>

                  {/* Inspection Photos */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, fontSize: 12, color: C.ink }}>
                    <span style={{ fontWeight: 600 }}>{t.photosCount}</span>
                    <span style={{ textAlign: 'center' }}>{localStats.photos}</span>
                    <span style={{ textAlign: 'center', fontWeight: 700, color: C.navy }}>
                      {confirmRestore.stats?.attachmentsCount ?? confirmRestore.stats?.photosCount ?? '—'}
                    </span>
                  </div>

                  {/* Backup Created Time */}
                  <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span>{t.backupDate}:</span>
                    <span style={{ fontWeight: 600, color: C.ink }}>
                      {formatIsoDate(confirmRestore.file.createdTime)}
                    </span>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(null)}
                  disabled={restoreInProgress}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: `1px solid ${C.line}`,
                    borderRadius: 8,
                    padding: '10px',
                    fontSize: 13,
                    fontWeight: 600,
                    color: C.ink,
                    cursor: restoreInProgress ? 'not-allowed' : 'pointer'
                  }}
                >
                  {t.cancel}
                </button>

                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={confirmRestore.validating || !!confirmRestore.error || restoreInProgress}
                  style={{
                    flex: 1.5,
                    background: C.red,
                    border: 'none',
                    borderRadius: 8,
                    padding: '10px',
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#fff',
                    cursor: confirmRestore.validating || !!confirmRestore.error || restoreInProgress ? 'not-allowed' : 'pointer',
                    opacity: confirmRestore.validating || !!confirmRestore.error || restoreInProgress ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  {restoreInProgress ? (
                    <>
                      <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
                      <span>{t.restoring}</span>
                    </>
                  ) : (
                    <span>{t.confirmRestoreBtn}</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
