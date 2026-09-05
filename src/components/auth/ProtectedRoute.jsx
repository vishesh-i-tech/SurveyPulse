import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Loader2, ShieldAlert } from 'lucide-react';

export default function ProtectedRoute({ children, allowedRoles, onNavigateLogin }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '70vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        color: 'var(--text-secondary)'
      }}>
        <Loader2 size={36} className="animate-spin" color="var(--accent-primary)" />
        <div style={{ fontSize: '0.95rem', fontWeight: 500 }}>Authenticating session...</div>
      </div>
    );
  }

  if (!user) {
    if (onNavigateLogin) {
      onNavigateLogin();
      return null;
    }
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <div className="glass-card" style={{ maxWidth: 450, margin: '0 auto', padding: '2.5rem' }}>
          <ShieldAlert size={48} color="var(--warning)" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ marginBottom: '0.5rem' }}>Authentication Required</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.925rem' }}>
            You need to be logged in to view this survey page.
          </p>
          <button className="btn btn-primary" onClick={onNavigateLogin}>
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <div className="glass-card" style={{ maxWidth: 480, margin: '0 auto', padding: '2.5rem' }}>
          <ShieldAlert size={48} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ marginBottom: '0.5rem' }}>Access Restricted</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.925rem' }}>
            This section requires the <strong style={{ color: 'var(--text-primary)' }}>{allowedRoles.join(' / ')}</strong> role. Your current account role is <strong>{role}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
