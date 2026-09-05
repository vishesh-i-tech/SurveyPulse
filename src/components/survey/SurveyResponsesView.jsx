import React, { useState, useEffect } from 'react';
import { fetchSurveyById, fetchSurveyResponses } from '../../services/surveyService';
import { 
  ArrowLeft, 
  BarChart3, 
  Download, 
  Users, 
  Calendar, 
  Star, 
  CheckSquare, 
  FileText, 
  Loader2, 
  AlertCircle,
  Clock,
  Sparkles,
  Table as TableIcon
} from 'lucide-react';

export default function SurveyResponsesView({ surveyId, onBack }) {
  const [survey, setSurvey] = useState(null);
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics' | 'individual'

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [surveyRes, respRes] = await Promise.all([
        fetchSurveyById(surveyId),
        fetchSurveyResponses(surveyId)
      ]);

      if (surveyRes.data) setSurvey(surveyRes.data);
      if (respRes.data) setResponses(respRes.data);
      setLoading(false);
    }
    if (surveyId) load();
  }, [surveyId]);

  // Export to CSV
  function exportCSV() {
    if (!survey || responses.length === 0) return;

    const questions = survey.questions || [];
    const headers = ['Response ID', 'Respondent Name', 'Respondent Email', 'Submitted At', ...questions.map(q => `"${q.title.replace(/"/g, '""')}"`)];
    
    const rows = responses.map(r => {
      const answersList = questions.map(q => {
        const val = r.answers?.[q.id];
        if (Array.isArray(val)) return `"${val.join('; ')}"`;
        if (typeof val === 'string') return `"${val.replace(/"/g, '""')}"`;
        return val !== undefined ? val : '';
      });

      return [
        r.id,
        `"${r.respondent_name || 'Anonymous'}"`,
        `"${r.respondent_email || ''}"`,
        new Date(r.submitted_at).toLocaleString(),
        ...answersList
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${survey.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_responses.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Export to JSON
  function exportJSON() {
    if (!survey || responses.length === 0) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({ survey, responses }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${survey.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_data.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <Loader2 size={36} className="animate-spin" color="var(--accent-primary)" style={{ margin: '0 auto' }} />
        <div style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading analytics and responses...</div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <div className="glass-card" style={{ maxWidth: 450, margin: '0 auto', padding: '2.5rem' }}>
          <h2>Survey Not Found</h2>
          <button className="btn btn-secondary" onClick={onBack} style={{ marginTop: '1rem' }}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const questions = survey.questions || [];
  const totalResponses = responses.length;

  return (
    <div className="container" style={{ padding: '2rem 1.5rem 6rem' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <button className="btn btn-secondary btn-sm" onClick={onBack} style={{ marginBottom: '0.75rem' }}>
            <ArrowLeft size={16} /> Back to My Surveys
          </button>
          <h1 style={{ fontSize: '1.85rem' }}>{survey.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            <span className={`badge badge-${survey.status}`}>{survey.status}</span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Users size={15} /> {totalResponses} total response{totalResponses === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {totalResponses > 0 && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={exportJSON}>
              <Download size={14} /> Export JSON
            </button>
            <button className="btn btn-primary btn-sm" onClick={exportCSV}>
              <Download size={14} /> Export CSV
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.75rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.5rem' }}>
        <button
          className={`btn btn-sm ${activeTab === 'analytics' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart3 size={16} /> Question Insights & Analytics
        </button>
        <button
          className={`btn btn-sm ${activeTab === 'individual' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('individual')}
        >
          <TableIcon size={16} /> Individual Submissions ({totalResponses})
        </button>
      </div>

      {totalResponses === 0 ? (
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
            <BarChart3 size={28} />
          </div>
          <h2 style={{ fontSize: '1.35rem', marginBottom: '0.5rem' }}>No Responses Yet</h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 460, margin: '0 auto 1.5rem', fontSize: '0.925rem' }}>
            When respondents complete your survey, real-time analytics, charts, and submission records will automatically appear here.
          </p>
        </div>
      ) : activeTab === 'analytics' ? (
        /* Analytics Tab */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {questions.map((q, idx) => {
            // Aggregate responses for this question
            const answersForQ = responses.map(r => r.answers?.[q.id]).filter(a => a !== undefined && a !== null && a !== '');

            // For ratings, calculate average
            let avgRating = null;
            if (q.type === 'rating') {
              const numericVals = answersForQ.map(Number).filter(n => !isNaN(n));
              if (numericVals.length > 0) {
                avgRating = (numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(2);
              }
            }

            // For choices & checkboxes, calculate frequencies
            const choiceCounts = {};
            if (q.type === 'single_choice' || q.type === 'checkbox') {
              (q.options || []).forEach(opt => { choiceCounts[opt] = 0; });
              answersForQ.forEach(ans => {
                if (Array.isArray(ans)) {
                  ans.forEach(opt => {
                    choiceCounts[opt] = (choiceCounts[opt] || 0) + 1;
                  });
                } else if (typeof ans === 'string') {
                  choiceCounts[ans] = (choiceCounts[ans] || 0) + 1;
                }
              });
            } else if (q.type === 'yes_no') {
              choiceCounts['Yes'] = 0;
              choiceCounts['No'] = 0;
              answersForQ.forEach(ans => {
                if (ans === 'Yes' || ans === 'No') choiceCounts[ans] = (choiceCounts[ans] || 0) + 1;
              });
            }

            return (
              <div key={q.id || idx} className="glass-card" style={{ padding: '2rem' }}>
                {/* Question Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                      Question #{idx + 1} • {q.type.replace('_', ' ')}
                    </div>
                    <h3 style={{ fontSize: '1.15rem' }}>{q.title}</h3>
                  </div>

                  <span className="badge badge-published" style={{ fontSize: '0.75rem' }}>
                    {answersForQ.length} Answered
                  </span>
                </div>

                {/* Single Choice / Checkbox / Yes-No Visualization */}
                {(q.type === 'single_choice' || q.type === 'checkbox' || q.type === 'yes_no') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '1rem' }}>
                    {Object.entries(choiceCounts).map(([opt, count]) => {
                      const pct = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
                      return (
                        <div key={opt}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: '0.35rem' }}>
                            <span style={{ fontWeight: 600 }}>{opt}</span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              <strong>{count}</strong> ({pct}%)
                            </span>
                          </div>
                          <div style={{ width: '100%', height: 10, background: 'rgba(255, 255, 255, 0.06)', borderRadius: 10, overflow: 'hidden' }}>
                            <div style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: opt === 'Yes' ? 'var(--success)' : opt === 'No' ? 'var(--danger)' : 'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))',
                              borderRadius: 10,
                              transition: 'width 0.4s ease'
                            }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Rating Visual */}
                {q.type === 'rating' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                    <div style={{
                      padding: '1.25rem 2rem',
                      background: 'rgba(245, 158, 11, 0.12)',
                      borderRadius: 'var(--radius-md)',
                      textAlign: 'center',
                      border: '1px solid rgba(245, 158, 11, 0.25)'
                    }}>
                      <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--warning)', fontFamily: 'var(--font-heading)' }}>
                        {avgRating || '—'}
                      </div>
                      <div style={{ display: 'flex', gap: 2, justifyContent: 'center', color: 'var(--warning)', margin: '0.25rem 0' }}>
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star key={s} size={16} fill={s <= Math.round(Number(avgRating || 0)) ? 'var(--warning)' : 'none'} />
                        ))}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Average Rating (out of 5)</div>
                    </div>

                    {/* Breakdown per rating score */}
                    <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {[5, 4, 3, 2, 1].map(num => {
                        const count = answersForQ.filter(a => Number(a) === num).length;
                        const pct = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
                        return (
                          <div key={num} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
                            <span style={{ width: 45, color: 'var(--text-secondary)' }}>{num} Stars</span>
                            <div style={{ flex: 1, height: 6, background: 'rgba(255, 255, 255, 0.06)', borderRadius: 10, overflow: 'hidden' }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: 'var(--warning)', borderRadius: 10 }} />
                            </div>
                            <span style={{ width: 40, textAlign: 'right', color: 'var(--text-muted)' }}>{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Text Answers List */}
                {(q.type === 'short_text' || q.type === 'long_text') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '1rem' }}>
                    {answersForQ.slice(0, 10).map((ans, aIdx) => (
                      <div
                        key={aIdx}
                        style={{
                          padding: '0.85rem 1rem',
                          background: 'rgba(255, 255, 255, 0.03)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '0.9rem',
                          lineHeight: 1.5
                        }}
                      >
                        "{ans}"
                      </div>
                    ))}
                    {answersForQ.length > 10 && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '0.5rem' }}>
                        + {answersForQ.length - 10} more responses (export CSV to view all)
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Individual Submissions Table */
        <div className="glass-card" style={{ overflowX: 'auto', padding: '1rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '0.85rem 1rem' }}>Respondent</th>
                <th style={{ padding: '0.85rem 1rem' }}>Submitted At</th>
                <th style={{ padding: '0.85rem 1rem' }}>Answers Overview</th>
              </tr>
            </thead>
            <tbody>
              {responses.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 600 }}>{r.respondent_name || 'Anonymous'}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.respondent_email}</div>
                  </td>
                  <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                    {new Date(r.submitted_at).toLocaleString()}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {questions.slice(0, 3).map((q) => {
                        const a = r.answers?.[q.id];
                        return (
                          <div key={q.id} style={{ fontSize: '0.8rem' }}>
                            <strong style={{ color: 'var(--text-secondary)' }}>{q.title.substring(0, 30)}...: </strong>
                            <span style={{ color: 'var(--text-primary)' }}>
                              {Array.isArray(a) ? a.join(', ') : a || '—'}
                            </span>
                          </div>
                        );
                      })}
                      {questions.length > 3 && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--accent-primary)' }}>
                          + {questions.length - 3} more answers
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
