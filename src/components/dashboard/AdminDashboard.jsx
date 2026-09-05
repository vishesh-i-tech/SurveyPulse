import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchSurveys, fetchAdminMetrics, deleteSurvey, updateSurvey } from '../../services/surveyService';
import { 
  Plus, 
  Search, 
  BarChart3, 
  Edit3, 
  Trash2, 
  Copy, 
  Check, 
  Eye, 
  FileText, 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  TrendingUp,
  Layers,
  Sparkles,
  ExternalLink
} from 'lucide-react';

export default function AdminDashboard({ onCreateSurvey, onEditSurvey, onViewResponses, onTakeSurveyPreview }) {
  const { user, profile } = useAuth();
  const [surveys, setSurveys] = useState([]);
  const [metrics, setMetrics] = useState({ totalSurveys: 0, activeSurveys: 0, totalResponses: 0, avgQuestions: 0 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedId, setCopiedId] = useState(null);

  async function loadData() {
    setLoading(true);
    const [surveyRes, metricRes] = await Promise.all([
      fetchSurveys({ role: 'admin', userId: user.id }),
      fetchAdminMetrics(user.id)
    ]);

    if (surveyRes.data) setSurveys(surveyRes.data);
    if (metricRes) setMetrics(metricRes);
    setLoading(false);
  }

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  async function handleDelete(surveyId, title) {
    if (!window.confirm(`Are you sure you want to delete "${title}"? All responses will be deleted.`)) return;
    const res = await deleteSurvey(surveyId);
    if (res.success) {
      loadData();
    } else {
      alert(res.error || 'Failed to delete survey');
    }
  }

  async function handleToggleStatus(surveyId, currentStatus) {
    const nextStatus = currentStatus === 'published' ? 'closed' : 'published';
    await updateSurvey(surveyId, { status: nextStatus });
    loadData();
  }

  function handleCopyLink(surveyId) {
    const shareUrl = `${window.location.origin}?survey=${surveyId}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedId(surveyId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  // Filter surveys
  const filteredSurveys = surveys.filter(s => {
    const matchesSearch = s.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (s.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem 6rem' }}>
      {/* Welcome Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
            <Sparkles size={16} /> Admin / Creator Workspace
          </div>
          <h1 style={{ fontSize: '2.25rem' }}>Welcome, {profile?.name || user?.email?.split('@')[0]}</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
            Manage your surveys, inspect live submissions, and analyze response patterns.
          </p>
        </div>

        <button className="btn btn-primary btn-lg" onClick={onCreateSurvey}>
          <Plus size={18} /> Create New Survey
        </button>
      </div>

      {/* Overview Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2.5rem' }}>
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Total Surveys</span>
            <FileText size={20} color="var(--accent-primary)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {metrics.totalSurveys}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Created in your workspace
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Active / Published</span>
            <CheckCircle2 size={20} color="var(--success)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--success)' }}>
            {metrics.activeSurveys}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Accepting live submissions
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Total Responses</span>
            <Users size={20} color="var(--accent-secondary)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--accent-secondary)' }}>
            {metrics.totalResponses}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Collected across all surveys
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Avg Questions</span>
            <TrendingUp size={20} color="var(--warning)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {metrics.avgQuestions}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Questions per survey
          </div>
        </div>
      </div>

      {/* Survey Management Section Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.45rem' }}>My Surveys ({filteredSurveys.length})</h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {/* Search bar */}
          <div style={{ position: 'relative', width: 240 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Search surveys..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.25rem', paddingRight: '0.75rem', fontSize: '0.85rem' }}
            />
            <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>

          {/* Status filter */}
          <select
            className="form-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: 'auto', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Surveys List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ color: 'var(--text-secondary)' }}>Loading surveys from cloud...</div>
        </div>
      ) : filteredSurveys.length === 0 ? (
        <div className="glass-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <div style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: 'rgba(99, 102, 241, 0.1)',
            color: 'var(--accent-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem'
          }}>
            <FileText size={28} />
          </div>
          <h3 style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>No Surveys Found</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto 1.5rem', fontSize: '0.9rem' }}>
            {searchQuery || statusFilter !== 'all'
              ? 'No surveys match your current search or filter criteria.'
              : 'You haven’t created any surveys yet. Create your first survey to start collecting data.'}
          </p>
          <button className="btn btn-primary" onClick={onCreateSurvey}>
            <Plus size={16} /> Create First Survey
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredSurveys.map((s) => (
            <div key={s.id} className="glass-card glass-card-hover" style={{ padding: '1.5rem 1.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{s.title}</h3>
                    <span className={`badge badge-${s.status}`}>{s.status}</span>
                  </div>

                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '0.85rem', lineHeight: 1.5 }}>
                    {s.description || 'No description provided.'}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <span>{s.questions?.length || 0} Questions</span>
                    <span>•</span>
                    <span>Created: {new Date(s.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => onViewResponses(s.id)}
                    title="View analytics and responses"
                  >
                    <BarChart3 size={15} />
                    Responses
                  </button>

                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onTakeSurveyPreview(s.id)}
                    title="Preview survey taker view"
                  >
                    <Eye size={15} />
                    Preview
                  </button>

                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEditSurvey(s.id)}
                    title="Edit survey"
                  >
                    <Edit3 size={15} />
                    Edit
                  </button>

                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopyLink(s.id)}
                    title="Copy shareable link"
                  >
                    {copiedId === s.id ? <Check size={15} color="var(--success)" /> : <Copy size={15} />}
                    {copiedId === s.id ? 'Copied!' : 'Share'}
                  </button>

                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(s.id, s.title)}
                    title="Delete survey"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
