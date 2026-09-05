import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { createSurvey, updateSurvey, fetchSurveyById } from '../../services/surveyService';
import { 
  Plus, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Save, 
  ArrowLeft, 
  CheckCircle2, 
  HelpCircle, 
  Sliders, 
  Star, 
  ListOrdered, 
  CheckSquare, 
  AlignLeft, 
  ToggleLeft,
  Loader2,
  Sparkles
} from 'lucide-react';

const QUESTION_TYPES = [
  { id: 'single_choice', label: 'Single Choice (Radio)', icon: ListOrdered, desc: 'Respondent selects exactly one option' },
  { id: 'checkbox', label: 'Multiple Select (Checkboxes)', icon: CheckSquare, desc: 'Respondent can check multiple options' },
  { id: 'rating', label: 'Rating (1 - 5 Stars)', icon: Star, desc: '1 to 5 numeric or star scale' },
  { id: 'short_text', label: 'Short Answer', icon: AlignLeft, desc: 'Single-line text input' },
  { id: 'long_text', label: 'Paragraph / Feedback', icon: AlignLeft, desc: 'Multi-line detailed text box' },
  { id: 'yes_no', label: 'Yes / No Choice', icon: ToggleLeft, desc: 'Binary decision question' }
];

export default function SurveyBuilder({ surveyId, onBack, onSaved }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('published');
  const [questions, setQuestions] = useState([
    {
      id: 'q_' + Math.random().toString(36).substring(2, 9),
      title: 'Overall, how would you rate your experience?',
      type: 'rating',
      required: true,
      maxRating: 5
    },
    {
      id: 'q_' + Math.random().toString(36).substring(2, 9),
      title: 'What features did you find most useful?',
      type: 'checkbox',
      required: true,
      options: ['Intuitive Navigation', 'Fast Performance', 'Detailed Reports', 'Customer Support']
    }
  ]);

  // Load survey data if editing existing
  useEffect(() => {
    if (!surveyId) return;
    async function loadSurvey() {
      setLoading(true);
      const res = await fetchSurveyById(surveyId);
      if (res.data) {
        setTitle(res.data.title || '');
        setDescription(res.data.description || '');
        setStatus(res.data.status || 'published');
        setQuestions(res.data.questions || []);
      } else {
        setError(res.error || 'Failed to load survey.');
      }
      setLoading(false);
    }
    loadSurvey();
  }, [surveyId]);

  function addQuestion(type = 'single_choice') {
    const newQ = {
      id: 'q_' + Math.random().toString(36).substring(2, 9),
      title: '',
      type,
      required: true,
      options: (type === 'single_choice' || type === 'checkbox') ? ['Option 1', 'Option 2', 'Option 3'] : [],
      maxRating: type === 'rating' ? 5 : undefined
    };
    setQuestions([...questions, newQ]);
  }

  function updateQuestion(index, updates) {
    const next = [...questions];
    next[index] = { ...next[index], ...updates };
    setQuestions(next);
  }

  function removeQuestion(index) {
    setQuestions(questions.filter((_, i) => i !== index));
  }

  function moveQuestion(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    const next = [...questions];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setQuestions(next);
  }

  function addOption(qIdx) {
    const q = questions[qIdx];
    const opts = q.options || [];
    updateQuestion(qIdx, { options: [...opts, `Option ${opts.length + 1}`] });
  }

  function updateOption(qIdx, optIdx, val) {
    const q = questions[qIdx];
    const opts = [...q.options];
    opts[optIdx] = val;
    updateQuestion(qIdx, { options: opts });
  }

  function removeOption(qIdx, optIdx) {
    const q = questions[qIdx];
    if (q.options.length <= 2) {
      alert('Choice questions must have at least 2 options.');
      return;
    }
    const opts = q.options.filter((_, i) => i !== optIdx);
    updateQuestion(qIdx, { options: opts });
  }

  async function handleSave(newStatus) {
    setError(null);
    const saveStatus = newStatus || status;

    if (!title.trim()) {
      setError('Please provide a survey title.');
      return;
    }

    if (questions.length === 0) {
      setError('Please add at least one question to the survey.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].title.trim()) {
        setError(`Question #${i + 1} is missing a title.`);
        return;
      }
    }

    setSaving(true);
    let result;

    if (surveyId) {
      result = await updateSurvey(surveyId, {
        title: title.trim(),
        description: description.trim(),
        status: saveStatus,
        questions,
      });
    } else {
      result = await createSurvey({
        title: title.trim(),
        description: description.trim(),
        createdBy: user.id,
        status: saveStatus,
        questions,
      });
    }

    setSaving(false);

    if (result.error) {
      setError(result.error);
    } else {
      if (onSaved) onSaved(result.data);
    }
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <Loader2 size={36} className="animate-spin" color="var(--accent-primary)" style={{ margin: '0 auto' }} />
        <div style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading survey editor...</div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '2rem 1.5rem 5rem' }}>
      {/* Top action bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Surveys
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="form-input"
            style={{ width: 'auto', padding: '0.5rem 0.9rem', fontSize: '0.875rem' }}
          >
            <option value="draft">Draft (Private)</option>
            <option value="published">Published (Accepting Responses)</option>
            <option value="closed">Closed (Archived)</option>
          </select>

          <button
            className="btn btn-primary"
            onClick={() => handleSave(status)}
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving to Cloud...
              </>
            ) : (
              <>
                <Save size={16} />
                {surveyId ? 'Save Changes' : 'Publish Survey'}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box alert-danger">
          <span>{error}</span>
        </div>
      )}

      {/* Survey Header Card */}
      <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.75rem' }}>
        <div className="form-group">
          <label className="form-label" style={{ fontSize: '1rem' }}>
            Survey Title <span className="req">*</span>
          </label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g., Annual Employee Satisfaction Survey 2026"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ fontSize: '1.2rem', fontWeight: 600 }}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">
            Survey Description / Instructions
          </label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Provide context, estimated completion time, and instructions for respondents..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ resize: 'vertical' }}
          />
        </div>
      </div>

      {/* Questions Section */}
      <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ fontSize: '1.35rem' }}>Questions ({questions.length})</h2>
      </div>

      {/* Question Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {questions.map((q, idx) => (
          <div key={q.id || idx} className="glass-card" style={{ padding: '1.75rem', position: 'relative' }}>
            {/* Question Top Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: 'rgba(99, 102, 241, 0.2)',
                  color: 'var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem'
                }}>
                  {idx + 1}
                </span>

                <select
                  value={q.type}
                  onChange={(e) => {
                    const newType = e.target.value;
                    const updates = { type: newType };
                    if ((newType === 'single_choice' || newType === 'checkbox') && (!q.options || q.options.length === 0)) {
                      updates.options = ['Option 1', 'Option 2', 'Option 3'];
                    }
                    updateQuestion(idx, updates);
                  }}
                  className="form-input"
                  style={{ width: 'auto', padding: '0.4rem 0.75rem', fontSize: '0.825rem' }}
                >
                  {QUESTION_TYPES.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              {/* Reorder and Delete */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => moveQuestion(idx, -1)}
                  disabled={idx === 0}
                  title="Move Up"
                  style={{ padding: '0.35rem 0.6rem' }}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => moveQuestion(idx, 1)}
                  disabled={idx === questions.length - 1}
                  title="Move Down"
                  style={{ padding: '0.35rem 0.6rem' }}
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => removeQuestion(idx)}
                  title="Delete Question"
                  style={{ padding: '0.35rem 0.6rem' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            {/* Question Title */}
            <div className="form-group">
              <input
                type="text"
                className="form-input"
                placeholder={`Enter question #${idx + 1}...`}
                value={q.title}
                onChange={(e) => updateQuestion(idx, { title: e.target.value })}
                style={{ fontWeight: 600 }}
              />
            </div>

            {/* Options based on type */}
            {(q.type === 'single_choice' || q.type === 'checkbox') && (
              <div style={{ marginTop: '1rem', paddingLeft: '0.5rem' }}>
                <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', fontWeight: 600 }}>
                  Answer Choices:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {(q.options || []).map((opt, optIdx) => (
                    <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{
                        width: 18,
                        height: 18,
                        borderRadius: q.type === 'single_choice' ? '50%' : '4px',
                        border: '2px solid var(--border-strong)',
                        flexShrink: 0
                      }} />
                      <input
                        type="text"
                        className="form-input"
                        value={opt}
                        onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                        placeholder={`Option ${optIdx + 1}`}
                        style={{ fontSize: '0.9rem', padding: '0.5rem 0.85rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => removeOption(idx, optIdx)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.3rem' }}
                        title="Remove option"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => addOption(idx)}
                    style={{ alignSelf: 'flex-start', marginTop: '0.35rem' }}
                  >
                    <Plus size={14} /> Add Option
                  </button>
                </div>
              </div>
            )}

            {q.type === 'rating' && (
              <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                  Scale: 1 to 5 Stars (1 = Poor, 5 = Excellent)
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <div key={star} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--warning)' }}>
                      <Star size={20} fill="rgba(245, 158, 11, 0.4)" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {q.type === 'yes_no' && (
              <div style={{ marginTop: '0.75rem', display: 'flex', gap: '1rem' }}>
                <div className="badge badge-published" style={{ padding: '0.4rem 0.9rem' }}>👍 Yes</div>
                <div className="badge badge-closed" style={{ padding: '0.4rem 0.9rem' }}>👎 No</div>
              </div>
            )}

            {/* Required Toggle Footer */}
            <div style={{ marginTop: '1.25rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                  style={{ accentColor: 'var(--accent-primary)', width: 15, height: 15 }}
                />
                <span>Required Question</span>
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Add Question Menu Bar */}
      <div className="glass-card" style={{ marginTop: '1.5rem', padding: '1.5rem', textAlign: 'center' }}>
        <div style={{ fontSize: '0.925rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Add New Question:
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'center' }}>
          {QUESTION_TYPES.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => addQuestion(t.id)}
                style={{ gap: '0.4rem' }}
              >
                <Icon size={15} color="var(--accent-primary)" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
