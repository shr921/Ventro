// ── Interview Topic ────────────────────────────────────────────────────────
export interface InterviewTopic {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
}

// ── Voice & Language ───────────────────────────────────────────────────────
export type InterviewerVoice = 'female' | 'male';

export interface Language {
  id: string;
  name: string;
}

// ── App States ─────────────────────────────────────────────────────────────
export type AppState = 'idle' | 'in_progress' | 'analyzing' | 'finished';

// ── Transcript ─────────────────────────────────────────────────────────────
export interface TranscriptEntry {
  speaker: 'user' | 'model';
  text: string;
}

// ── Captured Frame ─────────────────────────────────────────────────────────
export type FrameTiming =
  | 'post_question'         // right after AI asked a question
  | 'mid_answer'            // 5 seconds into candidate answering
  | 'answer_end'            // when candidate finishes answering
  | 'hypothetical_thinking' // 3s into a hypothetical/scenario question
  | 'hypothetical_mid'      // 7s into a hypothetical question
  | 'interruption'          // candidate interrupted the AI
  | 'periodic'              // backup capture every 30s
  | 'interview_end';        // final frame when interview ends

export interface CapturedFrame {
  base64: string;            // JPEG base64 image data
  mimeType: 'image/jpeg';
  timing: FrameTiming;
  questionNumber: number;    // which question this frame belongs to
  questionText: string;      // the actual question text
  answerSoFar: string;       // candidate's answer at time of capture
  cameraActive: boolean;     // false if camera wasn't rendering at capture time
  timestamp: number;         // Date.now() at capture
}

// ── Attribute Scores ───────────────────────────────────────────────────────
export interface AttributeScores {
  communicationExpression: number;   // max 46
  confidenceComposure: number;       // max 46
  leadershipInitiative: number;      // max 46
  socialAwarenessEmpathy: number;    // max 46
  integrityHonesty: number;          // max 46
  currentIssuesAwareness: number;    // max 45
}

// ── Per-question physiological observation ────────────────────────────────
export interface QuestionPhysiology {
  questionNumber: number;
  questionText: string;
  answerGiven: string;
  facialExpressionObserved: string;
  postureObserved: string;
  eyeContactRating: string;
  nervousIndicators: string[];
  confidenceAlignment: string;
  crossCheckVerdict: string;
}

// ── Analysis Result ────────────────────────────────────────────────────────
export interface AnalysisResult {
  totalScore: number;
  attributeScores: AttributeScores;
  overallFeedback: string;
  strengths: string[];
  areasForImprovement: string[];
  nonVerbalCommunication?: string[];
  physiologicalAnalysis?: QuestionPhysiology[];
  physiologicalSummary?: string;
  focusTips: string[];
}


