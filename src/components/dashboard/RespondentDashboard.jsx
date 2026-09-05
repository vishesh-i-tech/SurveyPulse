import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchSurveys, fetchUserResponses } from '../../services/surveyService';
import { 
  CheckSquare, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  HelpCircle, 
  FileText, 
  Sparkles, 
  History,
  Check,
  Calendar
} from 'lucide-react';

export default function RespondentDashboard({ onTakeSurvey }) {
  const { user, profile } = useAuth();
  const [surveys, setSurveys] = useState([]);
  const [myResponses, setMyResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('available'); // 'available' | 'history'

  async function loadData() {
    setLoading(true);
    const [surveysRes, responsesRes] = await Promise.all([
      fetchSurveys({ role: 'respondent' }),
      fetchUserResponses(user.id)
    ]);

    if (surveysRes.data) setSurveys(surveysRes.data);
    if (responsesRes.data) setMyResponses(responsesRes.data);
    setLoading(false);
  }

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const submittedSurveyIds = new Set(myResponses.map(r => r.survey_id));

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem 6rem' }}>
      {/* Welcome Banner */}
      <div style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
          <Sparkles size={16} /> Respondent Portal
        </div>
        <h1 style={{ fontSize: '2.25rem' }}>Hello, {profile?.name || user?.email?.split('@')[0]}</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
          Participate in active surveys and track your submitted feedback history.
        </p>
      </div>

      {/* Overview Metric Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Available Surveys</span>
            <CheckSquare size={20} color="var(--accent-primary)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {surveys.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Ready to participate
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Completed by You</span>
            <CheckCircle2 size={20} color="var(--success)" />
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--success)' }}>
            {myResponses.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Submissions recorded
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.75rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.5rem' }}>
        <button
          className={`btn btn-sm ${activeTab === 'available' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('available')}
        >
          <CheckSquare size={16} /> Available Surveys ({surveys.length})
        </button>
        <button
          className={`btn btn-sm ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={16} /> My Submitted Responses ({myResponses.length})
        </button>
      </div>

      {/* Available Surveys Tab */}
      {activeTab === 'available' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
              Loading available surveys...
            </div>
          ) : surveys.length === 0 ? (
            <div className="glass-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
              <CheckSquare size={36} color="var(--text-muted)" style={{ margin: '0 auto 1rem' }} />
              <h3>No Available Surveys</h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                There are currently no active surveys published for response. Check back later!
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {surveys.map((s) => {
                const alreadySubmitted = submittedSurveyIds.has(s.id);

                return (
                  <div key={s.id} className="glass-card glass-card-hover" style={{ padding: '1.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                          <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{s.title}</h3>
                          {alreadySubmitted ? (
                            <span className="badge badge-published" style={{ fontSize: '0.7rem' }}>
                              <Check size={12} /> Completed
                            </span>
                          ) : (
                            <span className="badge badge-published" style={{ fontSize: '0.7rem' }}>
                              Open
                            </span>
                          )}
                        </div>

                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem', lineHeight: 1.5 }}>
                          {s.description || 'No description provided.'}
                        </p>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          <span>{s.questions?.length || 0} Questions</span>
                          <span>•</span>
                          <span>Published {new Date(s.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <div style={{ alignSelf: 'center' }}>
                        <button
                          className={alreadySubmitted ? "btn btn-secondary" : "btn btn-primary"}
                          onClick={() => onTakeSurvey(s.id)}
                        >
                          {alreadySubmitted ? 'View / Retake' : 'Take Survey'} <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div>
          {myResponses.length === 0 ? (
            <div className="glass-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
              <History size={36} color="var(--text-muted)" style={{ margin: '0 auto 1rem' }} />
              <h3>No Submissions Found</h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                You haven't completed any surveys yet. Browse available surveys to participate!
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {myResponses.map((r) => {
                const matchedSurvey = surveys.find(s => s.id === r.survey_id);
                return (
                  <div key={r.id} className="glass-card" style={{ padding: '1.5rem 1.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      <div>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                          {matchedSurvey?.title || 'Survey #' + r.survey_id}
                        </h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          <Calendar size={14} />
                          <span>Submitted on {new Date(r.submitted_at).toLocaleString()}</span>
                        </div>
                      </div>

                      <span className="badge badge-published">
                        <Check size={12} /> Response Recorded
                      </span>
                    </div>

                    {/* Quick answers snapshot */}
                    <div style={{
                      marginTop: '0.75rem',
                      padding: '0.85rem 1rem',
                      background: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.825rem'
                    }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                        Your Submitted Answers:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        {Object.entries(r.answers || {}).map(([qKey, aVal], aIdx) => (
                          <div key={qKey} style={{ color: 'var(--text-primary)' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Q{aIdx + 1}: </span>
                            <span>{Array.isArray(aVal) ? aVal.join(', ') : String(aVal)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
