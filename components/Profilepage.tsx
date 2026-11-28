import React, { useState, useEffect } from 'react';
import { AppUser } from './Loginmodal';
import { DAFData } from './DAFFormScreen';

// ─── Types ──────────────────────────────────────────────────────────────────

export type InterviewTypeKey = 'upsc' | 'mpsc' | 'other';

export interface InterviewTypeOption {
  key: InterviewTypeKey;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

export interface ProfileData {
  displayName: string;
  email: string;
  phone: string;
  city: string;
  selectedInterviewTypes: InterviewTypeKey[];
  upscDaf: DAFData | null;
  mpscDaf: DAFData | null;
}

interface ProfilePageProps {
  user: AppUser;
  onClose: () => void;
  onProfileSave: (profile: ProfileData) => void;
  initialProfile?: ProfileData | null;
}

// ─── Interview type options ──────────────────────────────────────────────────

const INTERVIEW_TYPES: InterviewTypeOption[] = [
  {
    key: 'upsc',
    label: 'UPSC / IAS',
    description: 'Civil Services (IAS, IPS, IFS, IRS)',
    color: '#6366f1',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    key: 'mpsc',
    label: 'MPSC',
    description: 'Maharashtra Public Service Commission',
    color: '#0ea5e9',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    ),
  },
  {
    key: 'other',
    label: 'Other Interviews',
    description: 'Corporate, Banking, Defence & more',
    color: '#10b981',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
  },
];

// ─── Minimal inline DAF form ─────────────────────────────────────────────────

interface InlineDAFFormProps {
  type: 'upsc' | 'mpsc';
  existing: DAFData | null;
  onSave: (data: DAFData) => void;
  onCancel: () => void;
}

// Fixed: Keys now exactly match the DAFData interface
const emptyDAF = (): DAFData => ({
  name: '',
  age: '',
  educationalBackground: '',
  optionalSubject: '',
  workExperience: '',
  serviceCadrePreference: '',
  hobbiesInterests: '',
  awardsPositions: '',
  stateName: '',
  homeDistrict: '',
  stateServicePreference: '',
  stateLanguage: '',
});

const InlineDAFForm: React.FC<InlineDAFFormProps> = ({ type, existing, onSave, onCancel }) => {
  const [form, setForm] = useState<DAFData>(existing ?? emptyDAF());

  const set = (k: keyof DAFData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const label = type === 'upsc' ? 'UPSC' : 'MPSC';

  const Field: React.FC<{
    label: string; field: keyof DAFData; type?: string; multiline?: boolean; placeholder?: string;
  }> = ({ label: lbl, field, type = 'text', multiline = false, placeholder }) => (
    <div>
      <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">{lbl}</label>
      {multiline ? (
        <textarea
          value={form[field] as string}
          onChange={set(field)}
          placeholder={placeholder}
          rows={3}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white
            placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:bg-white/10 transition-all resize-none"
        />
      ) : (
        <input
          type={type}
          value={form[field] as string}
          onChange={set(field)}
          placeholder={placeholder}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white
            placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:bg-white/10 transition-all"
        />
      )}
    </div>
  );

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm font-bold text-white">{label} DAF Details</p>
        {existing && (
          <span className="text-xs text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full border border-emerald-400/20">
            ✓ Saved
          </span>
        )}
      </div>

      {/* Fixed: Matched the fields to the keys in DAFData */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Full Name" field="name" placeholder="As per certificate" />
        <Field label="Age" field="age" type="text" placeholder="e.g., 25" />
        <Field label="Home State" field="stateName" placeholder="Maharashtra" />
        <Field label="Home District" field="homeDistrict" placeholder="Pune" />
      </div>

      <Field label="Educational Background" field="educationalBackground" multiline
        placeholder="B.Tech (CSE), University of Pune, 2020..." />
      <Field label="Optional Subject" field="optionalSubject"
        placeholder="Political Science & IR / PSIR" />
      <Field label="Hobbies & Interests" field="hobbiesInterests" multiline
        placeholder="Reading, Classical Music, Photography..." />
      <Field label="Awards & Positions" field="awardsPositions" multiline
        placeholder="NSS Volunteer, College Debate Team Captain..." />
      <Field label="Work Experience" field="workExperience" multiline
        placeholder="Software Engineer @ TCS (2 yrs), Research Intern..." />
      <Field label="Service Cadre Preference" field="serviceCadrePreference" multiline
        placeholder="IAS, IPS, IFS..." />
        
      {type === 'mpsc' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="State Service Preference" field="stateServicePreference" placeholder="Deputy Collector..." />
          <Field label="State Language" field="stateLanguage" placeholder="Marathi" />
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <button
          onClick={() => onSave(form)}
          className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all"
          style={{ background: 'linear-gradient(90deg, #6366f1, #a78bfa)' }}
        >
          Save {label} DAF
        </button>
        <button
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-400
            bg-white/5 hover:bg-white/10 border border-white/10 transition-all"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

// ─── Main ProfilePage ────────────────────────────────────────────────────────

const ProfilePage: React.FC<ProfilePageProps> = ({ user, onClose, onProfileSave, initialProfile }) => {
  const [displayName, setDisplayName] = useState(initialProfile?.displayName ?? user.displayName ?? '');
  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [city, setCity] = useState(initialProfile?.city ?? '');
  const [selectedTypes, setSelectedTypes] = useState<InterviewTypeKey[]>(
    initialProfile?.selectedInterviewTypes ?? []
  );
  const [upscDaf, setUpscDaf] = useState<DAFData | null>(initialProfile?.upscDaf ?? null);
  const [mpscDaf, setMpscDaf] = useState<DAFData | null>(initialProfile?.mpscDaf ?? null);
  const [showUpscDaf, setShowUpscDaf] = useState(false);
  const [showMpscDaf, setShowMpscDaf] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'interview'>('profile');

  const toggleType = (key: InterviewTypeKey) => {
    setSelectedTypes(prev => {
      if (prev.includes(key)) return prev.filter(k => k !== key);
      if (prev.length >= 2) return prev; // max 2
      return [...prev, key];
    });
  };

  const handleSave = () => {
    const profile: ProfileData = {
      displayName,
      email: user.email ?? '',
      phone,
      city,
      selectedInterviewTypes: selectedTypes,
      upscDaf,
      mpscDaf,
    };
    onProfileSave(profile);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-2xl mx-4 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f172a 100%)',
          border: '1px solid rgba(99,102,241,0.25)',
          maxHeight: '90vh',
        }}
      >
        {/* Top accent bar */}
        <div className="h-1 w-full flex-shrink-0"
          style={{ background: 'linear-gradient(90deg, #6366f1, #a78bfa, #38bdf8)' }} />

        {/* Header */}
        <div className="flex items-center gap-4 px-8 pt-6 pb-4 flex-shrink-0">
          <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-lg text-white"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a78bfa)' }}>
            {(displayName || user.email || '?').charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-white truncate">{displayName || 'Your Profile'}</h2>
            <p className="text-slate-400 text-sm truncate">{user.email}</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex px-8 gap-1 flex-shrink-0 mb-4">
          {(['profile', 'interview'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === tab
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {tab === 'profile' ? '👤 Profile' : '🎯 Interview Types'}
            </button>
          ))}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-8 pb-8 min-h-0">
          {/* ── Profile Tab ── */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Full Name</label>
                  <input
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white
                      placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:bg-white/10 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Email</label>
                  <input
                    value={user.email ?? ''}
                    disabled
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm
                      text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Phone</label>
                  <input
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white
                      placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:bg-white/10 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">City</label>
                  <input
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="Pune, Maharashtra"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white
                      placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:bg-white/10 transition-all"
                  />
                </div>
              </div>

              <button
                onClick={handleSave}
                className="mt-2 w-full py-2.5 rounded-xl text-sm font-bold text-white transition-all duration-200"
                style={{ background: 'linear-gradient(90deg, #6366f1, #a78bfa)' }}
              >
                {saved ? '✓ Profile Saved!' : 'Save Profile'}
              </button>
            </div>
          )}

          {/* ── Interview Types Tab ── */}
          {activeTab === 'interview' && (
            <div className="space-y-5">
              <p className="text-slate-400 text-sm">
                Select up to <span className="text-indigo-400 font-semibold">2 interview types</span> you're preparing for.
              </p>

              {/* Type cards */}
              <div className="space-y-3">
                {INTERVIEW_TYPES.map(opt => {
                  const isSelected = selectedTypes.includes(opt.key);
                  const isDisabled = !isSelected && selectedTypes.length >= 2;
                  return (
                    <div key={opt.key}>
                      <button
                        onClick={() => !isDisabled && toggleType(opt.key)}
                        disabled={isDisabled}
                        className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border transition-all duration-200 text-left
                          ${isSelected
                            ? 'border-indigo-500 bg-indigo-500/10 shadow-md shadow-indigo-500/10'
                            : isDisabled
                              ? 'border-white/5 bg-white/2 opacity-40 cursor-not-allowed'
                              : 'border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 cursor-pointer'
                          }`}
                      >
                        <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                          style={{
                            background: isSelected ? `${opt.color}25` : 'rgba(255,255,255,0.05)',
                            color: isSelected ? opt.color : '#64748b',
                          }}>
                          {opt.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold text-sm ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                            {opt.label}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{opt.description}</p>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                          isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-white/20'
                        }`}>
                          {isSelected && (
                            <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2"
                                strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                      </button>

                      {/* UPSC DAF inline */}
                      {opt.key === 'upsc' && isSelected && (
                        <div className="mt-2 ml-4 pl-4 border-l-2 border-indigo-500/30">
                          {upscDaf && !showUpscDaf ? (
                            <div className="flex items-center justify-between py-2">
                              {/* Fixed: upscDaf.fullName -> upscDaf.name */}
                              <span className="text-xs text-emerald-400 font-semibold">
                                ✓ UPSC DAF saved — {upscDaf.name || 'Details on file'}
                              </span>
                              <button
                                onClick={() => setShowUpscDaf(true)}
                                className="text-xs text-indigo-400 hover:text-indigo-300 underline transition-colors"
                              >
                                Edit
                              </button>
                            </div>
                          ) : !showUpscDaf ? (
                            <button
                              onClick={() => setShowUpscDaf(true)}
                              className="mt-2 flex items-center gap-2 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                              </svg>
                              Fill UPSC DAF Details (saves re-entry later)
                            </button>
                          ) : null}
                          {showUpscDaf && (
                            <InlineDAFForm
                              type="upsc"
                              existing={upscDaf}
                              onSave={data => { setUpscDaf(data); setShowUpscDaf(false); }}
                              onCancel={() => setShowUpscDaf(false)}
                            />
                          )}
                        </div>
                      )}

                      {/* MPSC DAF inline */}
                      {opt.key === 'mpsc' && isSelected && (
                        <div className="mt-2 ml-4 pl-4 border-l-2 border-sky-500/30">
                          {mpscDaf && !showMpscDaf ? (
                            <div className="flex items-center justify-between py-2">
                              {/* Fixed: mpscDaf.fullName -> mpscDaf.name */}
                              <span className="text-xs text-emerald-400 font-semibold">
                                ✓ MPSC DAF saved — {mpscDaf.name || 'Details on file'}
                              </span>
                              <button
                                onClick={() => setShowMpscDaf(true)}
                                className="text-xs text-sky-400 hover:text-sky-300 underline transition-colors"
                              >
                                Edit
                              </button>
                            </div>
                          ) : !showMpscDaf ? (
                            <button
                              onClick={() => setShowMpscDaf(true)}
                              className="mt-2 flex items-center gap-2 text-xs text-sky-400 hover:text-sky-300 transition-colors"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                              </svg>
                              Fill MPSC DAF Details (saves re-entry later)
                            </button>
                          ) : null}
                          {showMpscDaf && (
                            <InlineDAFForm
                              type="mpsc"
                              existing={mpscDaf}
                              onSave={data => { setMpscDaf(data); setShowMpscDaf(false); }}
                              onCancel={() => setShowMpscDaf(false)}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedTypes.length === 2 && (
                <p className="text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
                  Maximum 2 interview types selected. Deselect one to choose another.
                </p>
              )}

              <button
                onClick={handleSave}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-all duration-200"
                style={{ background: 'linear-gradient(90deg, #6366f1, #a78bfa)' }}
              >
                {saved ? '✓ Saved!' : 'Save Interview Preferences'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;