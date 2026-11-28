import React, { useState } from 'react';
import { AnalysisResult, QuestionPhysiology } from '../types';

interface AnalysisScreenProps {
  isLoading: boolean;
  analysis: AnalysisResult | null;
  error: string | null;
  onRestart: () => void;
}

// ── Loading ────────────────────────────────────────────────────────────────
const LoadingIndicator: React.FC = () => (
  <div className="flex flex-col items-center justify-center p-8 min-h-[400px]">
    <div className="relative w-20 h-20 mb-6">
      <div className="absolute inset-0 rounded-full border-4 border-orange-100" />
      <div className="absolute inset-0 rounded-full border-4 border-t-orange-500 animate-spin" />
      <div
        className="absolute inset-2 rounded-full border-4 border-t-rose-400 animate-spin"
        style={{ animationDirection: 'reverse', animationDuration: '0.8s' }}
      />
    </div>
    <h2 className="text-2xl font-bold text-slate-800 mb-2">Analyzing Your Performance...</h2>
    <p className="text-slate-500 text-center max-w-xs leading-relaxed">
      Our AI panel is reviewing your transcript AND facial expressions frame-by-frame. This may take 15–30 seconds.
    </p>
    <div className="mt-6 flex gap-1.5">
      {[0, 1, 2, 3].map(i => (
        <div
          key={i}
          className="w-2 h-2 rounded-full bg-orange-400 animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  </div>
);

// ── Score Arc out of 275 ───────────────────────────────────────────────────
const ScoreArc: React.FC<{ score: number }> = ({ score }) => {
  const MAX = 275;
  const pct = Math.min(score / MAX, 1);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75;
  const offset = arcLength - pct * arcLength;

  const isHistoric = score > 206;
  const isStrong   = score >= 165 && score <= 206;

  const strokeColor = isHistoric ? '#22c55e' : isStrong ? '#f97316' : '#ef4444';
  const label       = isHistoric ? 'Historic High 🏆' : isStrong ? 'Strong Performance' : 'Average Performance';
  const labelColor  = isHistoric ? 'text-green-500' : isStrong ? 'text-orange-500' : 'text-red-400';

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-44 h-44">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-[135deg]">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="9"
            strokeDasharray={`${arcLength} ${circumference}`} strokeLinecap="round" />
          <circle cx="60" cy="60" r={radius} fill="none" stroke={strokeColor} strokeWidth="9"
            strokeDasharray={`${arcLength} ${circumference}`} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1.2s ease-in-out' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-extrabold text-slate-800">{score}</span>
          <span className="text-sm text-slate-400 font-medium">/ {MAX}</span>
        </div>
      </div>
      <span className={`text-sm font-bold ${labelColor}`}>{label}</span>
      {isHistoric && (
        <p className="text-green-600 text-xs font-semibold text-center max-w-[160px]">
          🎉 Congratulations! Exceptional performance!
        </p>
      )}
    </div>
  );
};

// ── Attribute Bar ──────────────────────────────────────────────────────────
const AttributeBar: React.FC<{ label: string; score: number; max: number; icon: string }> = ({
  label, score, max, icon,
}) => {
  const pct = (score / max) * 100;
  const barColor = pct >= 75 ? 'bg-green-400' : pct >= 50 ? 'bg-orange-400' : 'bg-red-400';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <span>{icon}</span>{label}
        </span>
        <span className="text-sm font-bold text-slate-600">
          {score}<span className="text-slate-400 font-normal">/{max}</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-1000 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

// ── Eye contact badge ──────────────────────────────────────────────────────
const EyeBadge: React.FC<{ rating: string }> = ({ rating }) => {
  const map: Record<string, { color: string; label: string }> = {
    strong:          { color: 'bg-green-100 text-green-700',  label: '👁️ Strong Eye Contact' },
    weak:            { color: 'bg-red-100 text-red-700',      label: '👁️ Weak Eye Contact' },
    inconsistent:    { color: 'bg-yellow-100 text-yellow-700',label: '👁️ Inconsistent Eye Contact' },
    camera_not_active:{ color: 'bg-slate-100 text-slate-500', label: '📷 Camera Not Active' },
  };
  const style = map[rating] || map['inconsistent'];
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${style.color}`}>
      {style.label}
    </span>
  );
};

// ── Physiological card per question ───────────────────────────────────────
const PhysiologyCard: React.FC<{ data: QuestionPhysiology; index: number }> = ({ data, index }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <button
        className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold bg-slate-800 text-white px-2 py-0.5 rounded-full">
              Q{data.questionNumber}
            </span>
            <EyeBadge rating={data.eyeContactRating} />
          </div>
          <p className="text-sm text-slate-600 line-clamp-2">{data.questionText}</p>
        </div>
        <span className="text-slate-400 text-lg mt-1">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">

          {/* Answer given */}
          <div className="bg-slate-50 rounded-xl p-3">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Answer Given</p>
            <p className="text-sm text-slate-700">{data.answerGiven}</p>
          </div>

          {/* Facial + Posture */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-blue-50 rounded-xl p-3">
              <p className="text-xs font-bold text-blue-500 uppercase tracking-wide mb-1">😐 Facial Expression</p>
              <p className="text-sm text-slate-700">{data.facialExpressionObserved}</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-3">
              <p className="text-xs font-bold text-purple-500 uppercase tracking-wide mb-1">🪑 Posture</p>
              <p className="text-sm text-slate-700">{data.postureObserved}</p>
            </div>
          </div>

          {/* Nervous indicators */}
          {data.nervousIndicators && data.nervousIndicators.length > 0 && (
            <div className="bg-red-50 rounded-xl p-3">
              <p className="text-xs font-bold text-red-500 uppercase tracking-wide mb-2">⚠️ Nervous Indicators</p>
              <ul className="space-y-1">
                {data.nervousIndicators.map((n, i) => (
                  <li key={i} className="text-sm text-slate-700 flex gap-2">
                    <span className="text-red-400">•</span>{n}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Confidence alignment */}
          <div className="bg-amber-50 rounded-xl p-3">
            <p className="text-xs font-bold text-amber-600 uppercase tracking-wide mb-1">🔁 Expression vs Answer Match</p>
            <p className="text-sm text-slate-700">{data.confidenceAlignment}</p>
          </div>

          {/* Cross-check verdict */}
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
            <p className="text-xs font-bold text-rose-600 uppercase tracking-wide mb-1">⚖️ Panel Cross-Check Verdict</p>
            <p className="text-sm text-slate-800 font-medium leading-relaxed">{data.crossCheckVerdict}</p>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Main Screen ────────────────────────────────────────────────────────────
const AnalysisScreen: React.FC<AnalysisScreenProps> = ({ isLoading, analysis, error, onRestart }) => {
  if (isLoading) return <LoadingIndicator />;

  if (error) {
    return (
      <div className="text-center p-8 bg-white rounded-2xl border border-red-100 shadow-sm">
        <div className="text-4xl mb-3">⚠️</div>
        <h2 className="text-2xl font-bold text-red-500 mb-3">Analysis Failed</h2>
        <p className="text-slate-500 mb-6">{error}</p>
        <button onClick={onRestart}
          className="px-6 py-2.5 bg-orange-500 text-white font-semibold rounded-xl hover:bg-orange-600 transition-colors">
          Try Again
        </button>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="text-center p-8 bg-white rounded-2xl border border-slate-100 shadow-sm">
        <div className="text-4xl mb-3">🔧</div>
        <h2 className="text-xl font-bold text-slate-600 mb-4">
          We're working on our services. No analysis available right now.
        </h2>
        <button onClick={onRestart}
          className="px-6 py-2.5 bg-orange-500 text-white font-semibold rounded-xl hover:bg-orange-600 transition-colors">
          Start New Interview
        </button>
      </div>
    );
  }

  const ATTRIBUTES = [
    { key: 'communicationExpression', label: 'Communication & Expression', icon: '🗣️', max: 46 },
    { key: 'confidenceComposure',     label: 'Confidence & Composure',     icon: '🧘', max: 46 },
    { key: 'leadershipInitiative',    label: 'Leadership & Initiative',    icon: '🚀', max: 46 },
    { key: 'socialAwarenessEmpathy',  label: 'Social Awareness & Empathy', icon: '🤝', max: 46 },
    { key: 'integrityHonesty',        label: 'Integrity & Honesty',        icon: '⚖️', max: 46 },
    { key: 'currentIssuesAwareness',  label: 'Current Issues Awareness',   icon: '🌐', max: 45 },
  ];

  const hasPhysiology = analysis.physiologicalAnalysis && analysis.physiologicalAnalysis.length > 0;

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">

      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Interview Analysis</h1>
        <p className="text-slate-400 text-sm mt-1">Evaluated by AI Panel — Strict Standards</p>
      </div>

      {/* Score + Overall */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col md:flex-row items-center gap-6">
        <ScoreArc score={analysis.totalScore ?? 0} />
        <div className="flex-1 text-center md:text-left">
          <h3 className="text-lg font-bold text-slate-800 mb-2">Overall Feedback</h3>
          <p className="text-slate-500 leading-relaxed text-sm">{analysis.overallFeedback}</p>
        </div>
      </div>

      {/* Attribute Scores */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <h3 className="text-base font-bold text-slate-800 mb-5">Panel Evaluation — Category Scores</h3>
        <div className="space-y-4">
          {ATTRIBUTES.map(attr => (
            <AttributeBar
              key={attr.key}
              label={attr.label}
              icon={attr.icon}
              score={(analysis.attributeScores as any)?.[attr.key] ?? 0}
              max={attr.max}
            />
          ))}
        </div>
      </div>

      {/* Physiological Analysis */}
      {hasPhysiology && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-800">📸 Physiological Analysis — Per Question</h3>
            <span className="text-xs bg-rose-100 text-rose-600 font-semibold px-2 py-0.5 rounded-full">
              Frame-by-Frame
            </span>
          </div>

          {/* Overall physio summary */}
          {analysis.physiologicalSummary && (
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">
                📋 Body Language Overall Verdict
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">
                {analysis.physiologicalSummary}
              </p>
            </div>
          )}

          {/* Per question cards */}
          <div className="space-y-3">
            {analysis.physiologicalAnalysis!.map((physio, i) => (
              <PhysiologyCard key={i} data={physio} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* Strengths + Areas */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-green-100 shadow-sm p-5">
          <h4 className="font-bold text-base text-green-600 mb-3">✅ Strengths</h4>
          <ul className="space-y-2">
            {analysis.strengths.map((item, i) => (
              <li key={i} className="text-sm text-slate-600 flex gap-2">
                <span className="text-green-400 mt-0.5">•</span>{item}
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white rounded-2xl border border-orange-100 shadow-sm p-5">
          <h4 className="font-bold text-base text-orange-500 mb-3">⚠️ Areas for Improvement</h4>
          <ul className="space-y-2">
            {analysis.areasForImprovement.map((item, i) => (
              <li key={i} className="text-sm text-slate-600 flex gap-2">
                <span className="text-orange-400 mt-0.5">•</span>{item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Non-Verbal tips */}
      {analysis.nonVerbalCommunication && analysis.nonVerbalCommunication.length > 0 && (
        <div className="bg-white rounded-2xl border border-cyan-100 shadow-sm p-5">
          <h4 className="font-bold text-base text-cyan-600 mb-3">📹 Non-Verbal Communication Tips</h4>
          <ul className="space-y-2">
            {analysis.nonVerbalCommunication.map((item, i) => (
              <li key={i} className="text-sm text-slate-600 flex gap-2">
                <span className="text-cyan-400 mt-0.5">•</span>{item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Focus Tips */}
      {analysis.focusTips && analysis.focusTips.length > 0 && (
        <div className="bg-gradient-to-br from-orange-50 to-rose-50 rounded-2xl border border-orange-200 p-5">
          <h4 className="font-bold text-base text-orange-600 mb-3">🎯 What to Focus on Next</h4>
          <ul className="space-y-2">
            {analysis.focusTips.map((tip, i) => (
              <li key={i} className="text-sm text-slate-700 flex gap-2">
                <span className="font-bold text-orange-500">{i + 1}.</span>{tip}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Restart */}
      <div className="text-center pt-2">
        <button
          onClick={onRestart}
          className="px-8 py-3 bg-gradient-to-r from-orange-500 to-rose-500 text-white font-bold rounded-2xl shadow-md hover:scale-105 transition-transform"
        >
          Conduct Another Interview
        </button>
      </div>
    </div>
  );
};

export default AnalysisScreen;