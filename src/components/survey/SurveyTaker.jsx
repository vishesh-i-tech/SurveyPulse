import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchSurveyById, submitSurveyResponse } from '../../services/surveyService';
import { 
  CheckCircle2, 
  ArrowLeft, 
  Send, 
  Star, 
  Loader2, 
  AlertCircle, 
  Sparkles,
  HelpCircle,
  Clock,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function SurveyTaker({ surveyId, onBack, onComplete }) {
  const { user, profile } = useAuth();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  // Form answers state keyed by question id: answers[qId]
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await fetchSurveyById(surveyId);
      if (res.data) {
        setSurvey(res.data);
      } else {
        setError(res.error || 'Failed to load survey.');
      }
      setLoading(false);
    }
    if (surveyId) load();
  }, [surveyId]);

  function handleAnswerChange(qId, val) {
    setAnswers(prev => ({
      ...prev,
      [qId]: val
    }));
  }

  function handleCheckboxToggle(qId, option) {
    const current = answers[qId] || [];
    let next;
    if (current.includes(option)) {
      next = current.filter(o => o !== option);
    } else {
      next = [...current, option];
    }
    handleAnswerChange(qId, next);
  }

  // Calculate completion percentage
  const questions = survey?.questions || [];
  const requiredQuestions = questions.filter(q => q.required);
  const answeredRequired = requiredQuestions.filter(q => {
    const ans = answers[q.id];
    if (ans === undefined || ans === null || ans === '') return false;
    if (Array.isArray(ans) && ans.length === 0) return false;
    return true;
  });
  const progressPercent = questions.length > 0 
    ? Math.round((Object.keys(answers).filter(k => answers[k] !== '' && answers[k] !== undefined).length / questions.length) * 100)
    : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    // Validate required questions
    for (const q of requiredQuestions) {
      const val = answers[q.id];
      if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
        setError(`Please answer the required question: "${q.title}"`);
        return;
      }
    }

    setSubmitting(true);
    const res = await submitSurveyResponse({
      surveyId: survey.id,
      respondentId: user.id,
      respondentName: profile?.name || user.email?.split('@')[0] || 'Respondent',
      respondentEmail: user.email || '',
      answers,
    });
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
    } else {
      setSubmitted(true);
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // Ignore if confetti blocked
      }
    }
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <Loader2 size={36} className="animate-spin" color="var(--accent-primary)" style={{ margin: '0 auto' }} />
        <div style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading survey questions...</div>
      </div>
    );
  }

  if (error && !survey) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <div className="glass-card" style={{ maxWidth: 500, margin: '0 auto', padding: '2.5rem' }}>
          <AlertCircle size={44} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
          <h2>Survey Unavailable</h2>
          <p style={{ color: 'var(--text-secondary)', margin: '1rem 0 1.5rem' }}>{error}</p>
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <div className="glass-card animate-fade-in" style={{ maxWidth: 540, margin: '0 auto', padding: '3rem 2rem' }}>
          <div style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: 'var(--success-bg)',
            color: 'var(--success)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem',
            boxShadow: '0 0 24px rgba(16, 185, 129, 0.3)'
          }}>
            <CheckCircle2 size={40} />
          </div>

          <h1 style={{ fontSize: '1.85rem', marginBottom: '0.75rem' }}>Thank You!</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '2rem', lineHeight: 1.6 }}>
            Your response for <strong style={{ color: 'var(--text-primary)' }}>"{survey.title}"</strong> has been securely recorded in the cloud database.
          </p>

          <button className="btn btn-primary" onClick={onBack}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '2rem 1.5rem 6rem', maxWidth: 780 }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Exit Survey
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <Clock size={15} />
          <span>~3 min completion</span>
        </div>
      </div>

      {/* Survey Title & Description Banner */}
      <div className="glass-card" style={{ padding: '2.25rem', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.85rem', marginBottom: '0.75rem' }}>{survey.title}</h1>
        {survey.description && (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.975rem', lineHeight: 1.6 }}>
            {survey.description}
          </p>
        )}

        {/* Progress Bar */}
        <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600 }}>
            <span>Survey Progress</span>
            <span>{progressPercent}% Complete</span>
          </div>
          <div style={{ width: '100%', height: 6, background: 'rgba(255, 255, 255, 0.08)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{
              width: `${progressPercent}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))',
              transition: 'width 0.3s ease'
            }} />
          </div>
        </div>
      </div>

      {error && (
        <div className="alert-box alert-danger">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Questions Form */}
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {questions.map((q, idx) => {
            const currentAnswer = answers[q.id];

            return (
              <div key={q.id || idx} className="glass-card" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <span style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: 'rgba(99, 102, 241, 0.15)',
                    color: 'var(--accent-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    flexShrink: 0,
                    marginTop: 2
                  }}>
                    {idx + 1}
                  </span>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                      {q.title}
                      {q.required && <span className="req" style={{ color: 'var(--danger)', marginLeft: 4 }}>*</span>}
                    </h3>
                  </div>
                </div>

                {/* Question Inputs */}
                {/* 1. Single Choice */}
                {q.type === 'single_choice' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingLeft: '2.25rem' }}>
                    {(q.options || []).map((opt, optIdx) => {
                      const isSelected = currentAnswer === opt;
                      return (
                        <label
                          key={optIdx}
                          onClick={() => handleAnswerChange(q.id, opt)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.75rem 1rem',
                            borderRadius: 'var(--radius-md)',
                            border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                            background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            border: `2px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-strong)'}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {isSelected && (
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-primary)' }} />
                            )}
                          </div>
                          <span style={{ fontSize: '0.925rem', color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                            {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* 2. Checkboxes */}
                {q.type === 'checkbox' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingLeft: '2.25rem' }}>
                    {(q.options || []).map((opt, optIdx) => {
                      const checked = (currentAnswer || []).includes(opt);
                      return (
                        <label
                          key={optIdx}
                          onClick={() => handleCheckboxToggle(q.id, opt)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.75rem 1rem',
                            borderRadius: 'var(--radius-md)',
                            border: `1px solid ${checked ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                            background: checked ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            border: `2px solid ${checked ? 'var(--accent-primary)' : 'var(--border-strong)'}`,
                            background: checked ? 'var(--accent-primary)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {checked && <Check size={12} color="#fff" />}
                          </div>
                          <span style={{ fontSize: '0.925rem', color: checked ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                            {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* 3. Rating */}
                {q.type === 'rating' && (
                  <div style={{ paddingLeft: '2.25rem' }}>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4, 5].map((num) => {
                        const isSelected = currentAnswer === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handleAnswerChange(q.id, num)}
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 'var(--radius-md)',
                              border: `2px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                              background: isSelected ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                              color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                              fontSize: '1.1rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '2px',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Star size={16} fill={isSelected ? 'var(--accent-primary)' : 'none'} />
                            <span>{num}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: 280, marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <span>1 (Poor)</span>
                      <span>5 (Excellent)</span>
                    </div>
                  </div>
                )}

                {/* 4. Yes / No */}
                {q.type === 'yes_no' && (
                  <div style={{ display: 'flex', gap: '1rem', paddingLeft: '2.25rem' }}>
                    {['Yes', 'No'].map((opt) => {
                      const isSelected = currentAnswer === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleAnswerChange(q.id, opt)}
                          style={{
                            padding: '0.75rem 2rem',
                            borderRadius: 'var(--radius-md)',
                            border: `2px solid ${isSelected ? (opt === 'Yes' ? 'var(--success)' : 'var(--danger)') : 'var(--border-subtle)'}`,
                            background: isSelected ? (opt === 'Yes' ? 'var(--success-bg)' : 'var(--danger-bg)') : 'rgba(255, 255, 255, 0.03)',
                            color: isSelected ? (opt === 'Yes' ? 'var(--success)' : 'var(--danger)') : 'var(--text-primary)',
                            fontWeight: 700,
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {opt === 'Yes' ? '👍 Yes' : '👎 No'}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 5. Short Text */}
                {q.type === 'short_text' && (
                  <div style={{ paddingLeft: '2.25rem' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Type your response here..."
                      value={currentAnswer || ''}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                    />
                  </div>
                )}

                {/* 6. Long Text */}
                {q.type === 'long_text' && (
                  <div style={{ paddingLeft: '2.25rem' }}>
                    <textarea
                      className="form-input"
                      rows={4}
                      placeholder="Type your detailed thoughts and feedback..."
                      value={currentAnswer || ''}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Submit Action */}
        <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Submitting Response...
              </>
            ) : (
              <>
                <Send size={18} />
                Submit Survey Response
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
