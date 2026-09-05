import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  Sparkles, 
  LogOut, 
  PlusCircle, 
  LayoutDashboard, 
  FileText, 
  CheckSquare, 
  User, 
  Shield, 
  ChevronDown, 
  RefreshCw,
  BarChart3,
  Layers
} from 'lucide-react';

export default function Navbar({ currentView, onNavigate }) {
  const { user, profile, role, logout, switchRole } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      background: 'rgba(11, 15, 25, 0.85)',
      backdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--border-subtle)',
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '70px'
      }}>
        {/* Logo */}
        <div 
          onClick={() => onNavigate(user ? 'dashboard' : 'login')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            cursor: 'pointer',
            userSelect: 'none'
          }}
        >
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-md)',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)'
          }}>
            <Layers size={22} color="#fff" />
          </div>
          <div>
            <div style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 800,
              fontSize: '1.25rem',
              letterSpacing: '-0.03em',
              background: 'linear-gradient(135deg, #FFFFFF 0%, #CBD5E1 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}>
              SurveyPulse
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.04em' }}>
              CLOUD SURVEY MANAGEMENT
            </div>
          </div>
        </div>

        {/* Center Navigation Links (when authenticated) */}
        {user && (
          <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              className={`btn btn-sm ${currentView === 'dashboard' ? 'btn-secondary' : ''}`}
              onClick={() => onNavigate('dashboard')}
              style={{
                background: currentView === 'dashboard' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                borderColor: currentView === 'dashboard' ? 'rgba(99, 102, 241, 0.4)' : 'transparent',
                color: currentView === 'dashboard' ? 'var(--text-primary)' : 'var(--text-secondary)'
              }}
            >
              <LayoutDashboard size={16} />
              Dashboard
            </button>

            {role === 'admin' ? (
              <button
                className={`btn btn-sm ${currentView === 'create_survey' ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => onNavigate('create_survey')}
              >
                <PlusCircle size={16} />
                Create Survey
              </button>
            ) : (
              <button
                className={`btn btn-sm ${currentView === 'available_surveys' ? 'btn-secondary' : ''}`}
                onClick={() => onNavigate('dashboard')}
                style={{
                  background: currentView === 'available_surveys' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                  borderColor: currentView === 'available_surveys' ? 'rgba(16, 185, 129, 0.4)' : 'transparent',
                  color: 'var(--text-primary)'
                }}
              >
                <CheckSquare size={16} />
                Take Surveys
              </button>
            )}
          </nav>
        )}

        {/* Right User Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {user ? (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.4rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: role === 'admin' 
                    ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' 
                    : 'linear-gradient(135deg, #10B981, #059669)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  color: '#fff'
                }}>
                  {(profile?.name || user.email || 'U')[0].toUpperCase()}
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ fontSize: '0.825rem', fontWeight: 600, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {profile?.name || user.email?.split('@')[0]}
                  </div>
                  <span className={`badge ${role === 'admin' ? 'badge-role-admin' : 'badge-role-respondent'}`} style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                    {role === 'admin' ? 'Creator / Admin' : 'Respondent'}
                  </span>
                </div>

                <ChevronDown size={14} color="var(--text-muted)" />
              </button>

              {/* Dropdown Menu */}
              {dropdownOpen && (
                <div
                  className="glass-card animate-fade-in"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: 260,
                    padding: '0.75rem',
                    boxShadow: 'var(--shadow-lg)',
                    zIndex: 150,
                    border: '1px solid var(--border-strong)'
                  }}
                >
                  <div style={{ padding: '0.5rem 0.5rem 0.75rem', borderBottom: '1px solid var(--border-subtle)', marginBottom: '0.5rem' }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 700 }}>{profile?.name || 'User Account'}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.email}
                    </div>
                  </div>

                  {/* Switch Role Feature for Testing */}
                  <div style={{ padding: '0.4rem 0.5rem', marginBottom: '0.5rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '0.35rem' }}>
                      ROLE SWITCHER (TEST MODE)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                      <button
                        className={`btn btn-sm ${role === 'admin' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.72rem', padding: '0.3rem 0.5rem' }}
                        onClick={() => {
                          switchRole('admin');
                          setDropdownOpen(false);
                        }}
                      >
                        Admin
                      </button>
                      <button
                        className={`btn btn-sm ${role === 'respondent' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.72rem', padding: '0.3rem 0.5rem' }}
                        onClick={() => {
                          switchRole('respondent');
                          setDropdownOpen(false);
                        }}
                      >
                        Respondent
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      setDropdownOpen(false);
                      await logout();
                      onNavigate('login');
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'none',
                      border: 'none',
                      color: '#F87171',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <LogOut size={16} />
                    Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className={`btn btn-sm ${currentView === 'login' ? 'btn-secondary' : ''}`}
                onClick={() => onNavigate('login')}
              >
                Sign In
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('register')}
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
