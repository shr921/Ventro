import React, { useState } from 'react';
import { InterviewTopic, Language } from '../types';

// ── Detect MPSC from topic name ────────────────────────────────────────────
const isMPSC = (topicName: string): boolean =>
  topicName.toLowerCase().includes('mpsc');

// ── DAFData — all original fields kept + MPSC-only extras added ───────────
export interface DAFData {
  // ── Original UPSC fields (unchanged) ────────────────────────────────────
  name: string;
  age: string;
  educationalBackground: string;
  optionalSubject: string;
  workExperience: string;
  serviceCadrePreference: string;
  hobbiesInterests: string;
  awardsPositions: string;

  // ── MPSC-only extra fields (always present, empty string for UPSC) ───────
  stateName: string;           // which state — e.g. Maharashtra, UP, Karnataka
  homeDistrict: string;        // district — board asks state/district specific issues
  stateServicePreference: string; // target state service — Deputy Collector, Tehsildar etc
  stateLanguage: string;       // preferred answer language for state board
}

interface DAFFormScreenProps {
  topic: InterviewTopic;
  language: Language;
  onSubmit: (dafData: DAFData) => void;
  onBack: () => void;
}

// ── Original constants (unchanged) ────────────────────────────────────────
const OPTIONAL_SUBJECTS = [
  'Agriculture', 'Animal Husbandry & Veterinary Science', 'Anthropology',
  'Botany', 'Chemistry', 'Civil Engineering', 'Commerce & Accountancy',
  'Economics', 'Electrical Engineering', 'Geography', 'Geology',
  'History', 'Law', 'Management', 'Mathematics', 'Mechanical Engineering',
  'Medical Science', 'Philosophy', 'Physics', 'Political Science & IR',
  'Psychology', 'Public Administration', 'Sociology', 'Statistics',
  'Zoology', 'Literature (any language)',
];

const SERVICE_PREFERENCES = [
  'IAS (Indian Administrative Service)',
  'IPS (Indian Police Service)',
  'IFS (Indian Foreign Service)',
  'IRS (Indian Revenue Service)',
  'IRTS (Indian Railway Traffic Service)',
  'IDAS (Indian Defence Accounts Service)',
  'State Civil Service (MPSC)',
  'Other Central Services',
];

// ── MPSC-only constants ────────────────────────────────────────────────────
const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const STATE_SERVICE_PREFERENCES = [
  'Deputy Collector / SDO (Class I)',
  'Deputy Superintendent of Police',
  'Block Development Officer (BDO)',
  'Tehsildar / Naib Tehsildar',
  'District Supply Officer',
  'Commercial Tax Officer',
  'State Finance Service Officer',
  'Other State Group A Services',
  'Other State Group B Services',
];

const STATE_LANGUAGES = [
  'English', 'Hindi', 'Marathi', 'Gujarati', 'Kannada',
  'Tamil', 'Telugu', 'Malayalam', 'Bengali', 'Odia',
  'Punjabi', 'Assamese', 'Urdu',
];

// ── Component ──────────────────────────────────────────────────────────────
const DAFFormScreen: React.FC<DAFFormScreenProps> = ({ topic, language, onSubmit, onBack }) => {
  const isStatePSC = isMPSC(topic.name);

  const [form, setForm] = useState<DAFData>({
    // Original fields
    name: '',
    age: '',
    educationalBackground: '',
    optionalSubject: '',
    workExperience: '',
    serviceCadrePreference: '',
    hobbiesInterests: '',
    awardsPositions: '',
    // MPSC extra fields — always initialized to empty string
    stateName: '',
    homeDistrict: '',
    stateServicePreference: '',
    stateLanguage: '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof DAFData, string>>>({});

  const update = (field: keyof DAFData, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  // ── Validation — original logic kept + MPSC extra validations added ─────
  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof DAFData, string>> = {};

    // Original validations (unchanged)
    if (!form.name.trim()) newErrors.name = 'Name is required';
    if (!form.age.trim()) newErrors.age = 'Age is required';
    else if (isNaN(Number(form.age)) || Number(form.age) < 18 || Number(form.age) > 45)
      newErrors.age = 'Enter a valid age (18–45)';
    if (!form.educationalBackground.trim())
      newErrors.educationalBackground = 'Educational background is required';
    if (!form.optionalSubject)
      newErrors.optionalSubject = 'Please select your optional subject';
    if (!form.hobbiesInterests.trim())
      newErrors.hobbiesInterests = 'Please mention at least one hobby';

    // MPSC-only extra validations
    if (isStatePSC) {
      if (!form.stateName)
        newErrors.stateName = 'Please select your state — questions will be based on it';
      if (!form.homeDistrict.trim())
        newErrors.homeDistrict = 'Home district is required for state PSC board';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) onSubmit(form);
  };

  // ── Original styling helpers (unchanged) ──────────────────────────────
  const inputClass = (field: keyof DAFData) =>
    `w-full bg-gray-700 text-gray-100 rounded-lg px-3 py-2 text-sm border ${
      errors[field] ? 'border-red-500' : 'border-gray-600'
    } focus:outline-none focus:border-purple-500 placeholder-gray-500`;

  const labelClass = 'block text-xs font-semibold text-gray-400 mb-1 uppercase tracking-wide';

  return (
    <div className="w-full max-w-2xl mx-auto">

      {/* ── Header (original, unchanged) ────────────────────────────────── */}
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-100">{topic.name} — Candidate Profile</h2>
        <p className="text-sm text-gray-400 mt-1">
          Fill in your details so the AI interviewer can personalise questions based on your background.
          <br />
          <span className="text-purple-400">Language: {language.name}</span>
        </p>

        {/* MPSC badge — only shown for state PSC candidates */}
        {isStatePSC && (
          <div className="mt-3 inline-flex items-center gap-2 bg-orange-900/30 border border-orange-500/40 rounded-full px-4 py-1.5">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse inline-block" />
            <span className="text-xs font-semibold text-orange-300">
              State PSC Mode — Fill extra fields for state-specific questions
            </span>
          </div>
        )}
      </div>

      <div className="bg-gray-800 rounded-xl p-6 space-y-5 border border-gray-700">

        {/* ══════════════════════════════════════════════════════════════
            MPSC EXTRA SECTION — shown ONLY for state PSC candidates
            Original form fields are completely untouched below this
            ══════════════════════════════════════════════════════════════ */}
        {isStatePSC && (
          <div className="bg-orange-900/20 border border-orange-500/30 rounded-xl p-4 space-y-4">
            <p className="text-xs font-bold text-orange-400 uppercase tracking-widest mb-1">
              🏛️ State PSC — Extra Details
            </p>
            <p className="text-xs text-gray-400">
              These fields let the AI ask questions specific to your state's issues, district problems, and state-level administrative scenarios.
            </p>

            {/* State */}
            <div>
              <label className={labelClass}>
                Your State <span className="text-red-400">*</span>
              </label>
              <p className="text-xs text-gray-500 mb-1">
                Select state — questions on that state's economy, issues, and governance will be asked
              </p>
              <select
                value={form.stateName}
                onChange={e => update('stateName', e.target.value)}
                className={inputClass('stateName')}
              >
                <option value="">— Select your state —</option>
                {INDIAN_STATES.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {errors.stateName && (
                <p className="text-red-400 text-xs mt-1">{errors.stateName}</p>
              )}
              {form.stateName && (
                <p className="text-xs text-orange-400 mt-1">
                  ✓ Interview will include {form.stateName}-specific questions
                </p>
              )}
            </div>

            {/* Home District */}
            <div>
              <label className={labelClass}>
                Home District <span className="text-red-400">*</span>
              </label>
              <p className="text-xs text-gray-500 mb-1">
                Board asks about your district's development, local problems, and governance challenges
              </p>
              <input
                type="text"
                placeholder={form.stateName ? `Enter your district in ${form.stateName}` : 'e.g. Nashik, Lucknow, Mysuru, Patna'}
                value={form.homeDistrict}
                onChange={e => update('homeDistrict', e.target.value)}
                className={inputClass('homeDistrict')}
              />
              {errors.homeDistrict && (
                <p className="text-red-400 text-xs mt-1">{errors.homeDistrict}</p>
              )}
            </div>

            {/* State Service Preference */}
            <div>
              <label className={labelClass}>Target State Service</label>
              <p className="text-xs text-gray-500 mb-1">Optional but recommended — board probes your understanding of the role</p>
              <select
                value={form.stateServicePreference}
                onChange={e => update('stateServicePreference', e.target.value)}
                className={inputClass('stateServicePreference')}
              >
                <option value="">— Select state service —</option>
                {STATE_SERVICE_PREFERENCES.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Preferred Answer Language */}
            <div>
              <label className={labelClass}>Preferred Answer Language</label>
              <p className="text-xs text-gray-500 mb-1">
                State boards accept regional languages — choose what you are comfortable with
              </p>
              <select
                value={form.stateLanguage}
                onChange={e => update('stateLanguage', e.target.value)}
                className={inputClass('stateLanguage')}
              >
                <option value="">— Select language —</option>
                {STATE_LANGUAGES.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            ORIGINAL FORM FIELDS — completely unchanged from original
            ══════════════════════════════════════════════════════════════ */}

        {/* Name + Age */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Full Name <span className="text-red-400">*</span></label>
            <input type="text" placeholder="e.g. Rahul Sharma" value={form.name}
              onChange={e => update('name', e.target.value)} className={inputClass('name')} />
            {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className={labelClass}>Age <span className="text-red-400">*</span></label>
            <input type="number" placeholder="e.g. 26" value={form.age}
              onChange={e => update('age', e.target.value)} className={inputClass('age')} />
            {errors.age && <p className="text-red-400 text-xs mt-1">{errors.age}</p>}
          </div>
        </div>

        {/* Educational Background */}
        <div>
          <label className={labelClass}>Educational Background <span className="text-red-400">*</span></label>
          <p className="text-xs text-gray-500 mb-1">Degree, college, year — e.g. B.Tech Mechanical, IIT Bombay, 2021</p>
          <input type="text" placeholder="e.g. B.Tech Mechanical Engineering, VJTI Mumbai, 2022"
            value={form.educationalBackground} onChange={e => update('educationalBackground', e.target.value)}
            className={inputClass('educationalBackground')} />
          {errors.educationalBackground && <p className="text-red-400 text-xs mt-1">{errors.educationalBackground}</p>}
        </div>

        {/* Optional Subject */}
        <div>
          <label className={labelClass}>Optional Subject in Mains <span className="text-red-400">*</span></label>
          <p className="text-xs text-gray-500 mb-1">AI will ask light conceptual & governance-linked questions from this</p>
          <select value={form.optionalSubject} onChange={e => update('optionalSubject', e.target.value)}
            className={inputClass('optionalSubject')}>
            <option value="">— Select your optional subject —</option>
            {OPTIONAL_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {errors.optionalSubject && <p className="text-red-400 text-xs mt-1">{errors.optionalSubject}</p>}
        </div>

        {/* Service Preference */}
        <div>
          <label className={labelClass}>Service & Cadre Preference</label>
          <p className="text-xs text-gray-500 mb-1">Which service are you targeting? (optional but recommended)</p>
          <select value={form.serviceCadrePreference} onChange={e => update('serviceCadrePreference', e.target.value)}
            className={inputClass('serviceCadrePreference')}>
            <option value="">— Select preferred service —</option>
            {SERVICE_PREFERENCES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {/* Hobbies */}
        <div>
          <label className={labelClass}>Hobbies & Interests <span className="text-red-400">*</span></label>
          <p className="text-xs text-gray-500 mb-1">Be specific — the board probes deeply. e.g. "Reading philosophy, trekking, classical music"</p>
          <input type="text" placeholder="e.g. Reading Stoic philosophy, cricket, folk music of Maharashtra"
            value={form.hobbiesInterests} onChange={e => update('hobbiesInterests', e.target.value)}
            className={inputClass('hobbiesInterests')} />
          {errors.hobbiesInterests && <p className="text-red-400 text-xs mt-1">{errors.hobbiesInterests}</p>}
        </div>

        {/* Work Experience */}
        <div>
          <label className={labelClass}>Work Experience <span className="text-gray-500 font-normal">(if any)</span></label>
          <p className="text-xs text-gray-500 mb-1">Role, organisation, duration — board asks ethical dilemmas from this</p>
          <input type="text" placeholder="e.g. Software Engineer at TCS for 2 years, or 'Fresher / None'"
            value={form.workExperience} onChange={e => update('workExperience', e.target.value)}
            className={inputClass('workExperience')} />
        </div>

        {/* Awards */}
        <div>
          <label className={labelClass}>Awards / Positions of Responsibility <span className="text-gray-500 font-normal">(if any)</span></label>
          <p className="text-xs text-gray-500 mb-1">NSS, NCC, college president, sports achievements, etc.</p>
          <input type="text" placeholder="e.g. NSS Unit Secretary, State-level chess player"
            value={form.awardsPositions} onChange={e => update('awardsPositions', e.target.value)}
            className={inputClass('awardsPositions')} />
        </div>
      </div>

      <p className="text-xs text-gray-500 mt-3 text-center">
        <span className="text-red-400">*</span> Required fields
      </p>

      {/* ── Buttons (original, unchanged) ─────────────────────────────── */}
      <div className="flex gap-4 mt-5">
        <button onClick={onBack}
          className="flex-1 py-3 bg-gray-700 text-gray-300 font-semibold rounded-lg hover:bg-gray-600 transition-colors">
          ← Back
        </button>
        <button onClick={handleSubmit}
          className="flex-grow py-3 bg-purple-600 text-white font-bold rounded-lg hover:bg-purple-700 transition-colors shadow-lg">
          Start Interview →
        </button>
      </div>
    </div>
  );
};

export default DAFFormScreen;