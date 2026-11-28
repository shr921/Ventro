import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality, Blob } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';
import { InterviewTopic, InterviewerVoice, TranscriptEntry, Language, CapturedFrame } from '../types';
import { BigEyeIcon } from './Icons';
import { VOICE_CONFIGS } from '../constants';
import { encode, decode, decodeAudioData } from '../utils/audio';

interface LiveSession {
  sendRealtimeInput: (input: { media: Blob }) => void;
  sendClientContent: (input: {
    turns: { role: string; parts: { text: string }[] }[];
    turnComplete: boolean;
  }) => void;
  close: () => void;
}

interface InterviewScreenProps {
  topic: InterviewTopic;
  voice: InterviewerVoice;
  videoEnabled: boolean;
  language: Language;
  onInterviewEnd: (transcript: TranscriptEntry[], frames: CapturedFrame[]) => void;
}

// ── Hypothetical keywords (English + Hindi) ────────────────────────────────
const HYPOTHETICAL_KEYWORDS = [
  'imagine', 'suppose', 'if you were', 'hypothetically', "let's say",
  'what would you do if', 'scenario', 'assume', 'pretend',
  'consider a situation', 'what if', 'how would you handle',
  'faced with', 'in a situation where',
  'मान लीजिए', 'मान लो', 'अगर आप होते', 'कल्पना करें',
];

function createBlobFromAudio(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) int16[i] = data[i] * 32768;
  return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
}

// ── System instruction — general roles only (no UPSC/MPSC here) ───────────
const buildSystemInstruction = (topicName: string, languageName: string): string => `
You are an expert hiring manager conducting a real job interview for a ${topicName} role.
The entire interview must be conducted in ${languageName}.

IMPORTANT RULES:
- You speak FIRST. Begin immediately with a warm greeting and your first question. Do not wait for the candidate.
- Ask one question at a time. Wait for their complete response before moving on.
- Include at least 2-3 hypothetical or scenario-based questions.
- Keep your questions concise and practical.
- If a candidate gives an excellent answer, escalate difficulty immediately.
- If the candidate's response sounds unclear, incomplete, or if you could not understand them properly, say politely: "I'm sorry, I didn't quite catch that. Could you please repeat your answer a little more clearly?"
- Never accept vague or evasive answers — always follow up with a probing question.
- After 6-8 questions, conclude the interview professionally.
- Conduct the entire interview in ${languageName} only.
`;

// ══════════════════════════════════════════════════════════════════════════
//  SYSTEM 1 — CANVAS / FRAME CAPTURE (fully independent)
//  Has zero knowledge of AI session, audio, or transcript internals.
//  All errors are silently caught. Interview is NEVER affected.
//  When videoEnabled=false — every function returns immediately.
// ══════════════════════════════════════════════════════════════════════════
function useFrameCapture(videoEnabled: boolean) {
  const videoRef          = useRef<HTMLVideoElement | null>(null);
  const canvasRef         = useRef<HTMLCanvasElement | null>(null);
  const capturedFramesRef = useRef<CapturedFrame[]>([]);
  const [frameCount, setFrameCount] = useState(0);

  // Canvas system's own context — never shared with transcript system
  const currentQuestionRef  = useRef({ number: 0, text: '' });
  const currentAnswerRef    = useRef('');
  const midTimerRef         = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hypoTimerRef        = useRef<ReturnType<typeof setTimeout> | null>(null);
  const periodicTimerRef    = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Core capture — all errors contained here ───────────────────────────
  const captureFrame = useCallback((
    timing: CapturedFrame['timing'],
    questionNumber: number,
    questionText: string,
    answerSoFar = ''
  ) => {
    if (!videoEnabled) return;
    try {
      const video  = videoRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const hasVideo = !!(video && video.readyState >= 2 && video.videoWidth > 0);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (hasVideo) {
        canvas.width  = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      } else {
        // Camera not rendering — store placeholder, never skip
        canvas.width = 320; canvas.height = 240;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, 320, 240);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Camera not active', 160, 120);
      }

      capturedFramesRef.current.push({
        base64: canvas.toDataURL('image/jpeg', 0.75).split(',')[1],
        mimeType: 'image/jpeg',
        timing, questionNumber, questionText, answerSoFar,
        cameraActive: hasVideo,
        timestamp: Date.now(),
      });
      setFrameCount(c => c + 1);
    } catch (err) {
      console.warn('[Canvas] Capture error (ignored):', err);
    }
  }, [videoEnabled]);

  // ── EVENT: AI asked a question ─────────────────────────────────────────
  const notifyQuestionAsked = useCallback((qNumber: number, qText: string) => {
    if (!videoEnabled) return;
    try {
      currentQuestionRef.current = { number: qNumber, text: qText };
      currentAnswerRef.current   = '';

      if (midTimerRef.current)  clearTimeout(midTimerRef.current);
      if (hypoTimerRef.current) clearTimeout(hypoTimerRef.current);

      captureFrame('post_question', qNumber, qText, '');

      const isHypo = HYPOTHETICAL_KEYWORDS.some(kw => qText.toLowerCase().includes(kw));
      if (isHypo) {
        hypoTimerRef.current = setTimeout(() =>
          captureFrame('hypothetical_thinking', qNumber, qText, currentAnswerRef.current)
        , 3000);
        setTimeout(() =>
          captureFrame('hypothetical_mid', qNumber, qText, currentAnswerRef.current)
        , 7000);
      }

      midTimerRef.current = setTimeout(() =>
        captureFrame('mid_answer', qNumber, qText, currentAnswerRef.current)
      , 5000);
    } catch (err) { console.warn('[Canvas] notifyQuestionAsked error (ignored):', err); }
  }, [videoEnabled, captureFrame]);

  // ── EVENT: Candidate finished answering ───────────────────────────────
  const notifyAnswerGiven = useCallback((answerText: string) => {
    if (!videoEnabled) return;
    try {
      currentAnswerRef.current = answerText;
      captureFrame('answer_end',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        answerText
      );
    } catch (err) { console.warn('[Canvas] notifyAnswerGiven error (ignored):', err); }
  }, [videoEnabled, captureFrame]);

  // ── EVENT: Candidate interrupted AI ──────────────────────────────────
  const notifyInterruption = useCallback(() => {
    if (!videoEnabled) return;
    try {
      captureFrame('interruption',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        currentAnswerRef.current
      );
    } catch (err) { console.warn('[Canvas] notifyInterruption error (ignored):', err); }
  }, [videoEnabled, captureFrame]);

  // ── EVENT: Interview ending ───────────────────────────────────────────
  const notifyInterviewEnd = useCallback(() => {
    if (!videoEnabled) return;
    try {
      captureFrame('interview_end',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        currentAnswerRef.current
      );
    } catch (err) { console.warn('[Canvas] notifyInterviewEnd error (ignored):', err); }
  }, [videoEnabled, captureFrame]);

  // ── Periodic backup every 30s ─────────────────────────────────────────
  const startPeriodicCapture = useCallback(() => {
    if (!videoEnabled) return;
    periodicTimerRef.current = setInterval(() => {
      try {
        captureFrame('periodic',
          currentQuestionRef.current.number,
          currentQuestionRef.current.text,
          currentAnswerRef.current
        );
      } catch (err) { console.warn('[Canvas] Periodic error (ignored):', err); }
    }, 30000);
  }, [videoEnabled, captureFrame]);

  // ── Cleanup canvas system ─────────────────────────────────────────────
  const cleanupCapture = useCallback(() => {
    try {
      if (midTimerRef.current)      clearTimeout(midTimerRef.current);
      if (hypoTimerRef.current)     clearTimeout(hypoTimerRef.current);
      if (periodicTimerRef.current) clearInterval(periodicTimerRef.current);
    } catch (err) { console.warn('[Canvas] Cleanup error (ignored):', err); }
  }, []);

  const getFrames = useCallback(() => capturedFramesRef.current, []);

  return {
    videoRef, canvasRef, frameCount,
    notifyQuestionAsked, notifyAnswerGiven,
    notifyInterruption, notifyInterviewEnd,
    startPeriodicCapture, cleanupCapture, getFrames,
  };
}

// ══════════════════════════════════════════════════════════════════════════
//  SYSTEM 2 — TRANSCRIPT / INTERVIEW (fully independent)
//  Handles AI connection, audio streaming, transcript building.
//  Notifies canvas via safeNotify() — fire and forget.
//  Canvas failures NEVER bubble up here.
// ══════════════════════════════════════════════════════════════════════════
const InterviewScreen: React.FC<InterviewScreenProps> = ({
  topic, voice, videoEnabled, language, onInterviewEnd,
}) => {
  const [status, setStatus]                 = useState('Initializing...');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [showTip, setShowTip]               = useState(true);
  const [voiceWarning, setVoiceWarning]     = useState(false);

  // Transcript system refs
  const sessionPromiseRef     = useRef<Promise<LiveSession> | null>(null);
  const mediaStreamRef        = useRef<MediaStream | null>(null);
  const inputAudioContextRef  = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef    = useRef<ScriptProcessorNode | null>(null);
  const fullTranscriptRef     = useRef<TranscriptEntry[]>([]);
  const currentInputRef       = useRef('');
  const currentOutputRef      = useRef('');
  const isCleaningUpRef       = useRef(false);
  const nextStartTimeRef      = useRef(0);
  const audioSourcesRef       = useRef<Set<AudioBufferSourceNode>>(new Set());
  const questionNumberRef     = useRef(0);

  // Voice quality tracking — how many consecutive turns candidate said nothing
  const emptyTurnCountRef     = useRef(0);

  // Canvas system — independent
  const {
    videoRef, canvasRef, frameCount,
    notifyQuestionAsked, notifyAnswerGiven,
    notifyInterruption, notifyInterviewEnd,
    startPeriodicCapture, cleanupCapture, getFrames,
  } = useFrameCapture(videoEnabled);

  // Fire-and-forget — canvas errors never reach transcript system
  const safeNotify = useCallback((fn: () => void) => {
    try { fn(); } catch (err) {
      console.warn('[Transcript] Canvas notify failed (interview unaffected):', err);
    }
  }, []);

  // ── Cleanup ───────────────────────────────────────────────────────────
  const cleanupResources = useCallback(() => {
    if (isCleaningUpRef.current) return;
    isCleaningUpRef.current = true;
    cleanupCapture();
    sessionPromiseRef.current?.then(s => s?.close?.());
    sessionPromiseRef.current = null;
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;
    try { scriptProcessorRef.current?.disconnect(); } catch (_) {}
    scriptProcessorRef.current = null;
    if (inputAudioContextRef.current?.state !== 'closed')
      inputAudioContextRef.current?.close().catch(console.error);
    inputAudioContextRef.current = null;
    if (outputAudioContextRef.current?.state !== 'closed')
      outputAudioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current = null;
  }, [cleanupCapture]);

  // ── End interview ─────────────────────────────────────────────────────
  const stopInterview = useCallback(() => {
    safeNotify(notifyInterviewEnd);
    cleanupResources();
    setStatus('Interview ended. Analyzing...');
    onInterviewEnd(fullTranscriptRef.current, getFrames());
  }, [onInterviewEnd, cleanupResources, notifyInterviewEnd, getFrames, safeNotify]);

  // ── Start interview ───────────────────────────────────────────────────
  const startInterview = useCallback(async () => {
    try {
      setStatus('Authenticating...');
      const keyRes = await fetch('/.netlify/functions/get-api-key');
      if (!keyRes.ok) throw new Error((await keyRes.json()).message || 'Auth failed.');
      const { apiKey } = await keyRes.json();
      if (!apiKey) { setStatus('Application not configured correctly.'); return; }

      setStatus('Requesting microphone access...');
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: true, video: videoEnabled,
      });

      if (videoEnabled && videoRef.current)
        videoRef.current.srcObject = mediaStreamRef.current;

      safeNotify(startPeriodicCapture);

      setStatus('Connecting to AI Interviewer...');
      const ai = new GoogleGenAI({ apiKey });

      inputAudioContextRef.current  = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: VOICE_CONFIGS[voice] } },
          systemInstruction: buildSystemInstruction(topic.name, language.name),
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {

          onopen: () => {
            setStatus('Connected. Interviewer is greeting you...');
            setShowTip(false);

            // ── Examiner speaks FIRST — candidate does not start ──────
            sessionPromise.then(session => {
              session.sendClientContent({
                turns: [{
                  role: 'user',
                  parts: [{ text: `[The interview room is ready. The candidate has just entered and is seated. Please begin immediately with your greeting and first question. Do not wait for the candidate to speak first.]` }],
                }],
                turnComplete: true,
              });
            });

            if (!inputAudioContextRef.current || !mediaStreamRef.current) return;
            const source = inputAudioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            const proc   = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = proc;
            proc.onaudioprocess = (e) => {
              const blob = createBlobFromAudio(e.inputBuffer.getChannelData(0));
              sessionPromise.then(s => s.sendRealtimeInput({ media: blob }));
            };
            source.connect(proc);
            proc.connect(inputAudioContextRef.current.destination);
          },

          onmessage: async (message: LiveServerMessage) => {
            try {
              // ── Candidate speaking ────────────────────────────────────
              if (message?.serverContent?.inputTranscription) {
                const text = message?.serverContent.inputTranscription.text ?? '';
                currentInputRef.current += text;
                setLiveTranscript(currentInputRef.current);
                setStatus('Listening to your answer...');
                // If we start getting input, clear voice warning
                if (text.trim().length > 2) {
                  setVoiceWarning(false);
                  emptyTurnCountRef.current = 0;
                }
              }

              // ── AI speaking ───────────────────────────────────────────
              if (message?.serverContent?.outputTranscription) {
                currentOutputRef.current += message?.serverContent.outputTranscription.text ?? '';
                setLiveTranscript(currentOutputRef.current);
                setStatus('Interviewer is speaking...');
              }

              // ── Turn complete ─────────────────────────────────────────
              if (message?.serverContent?.turnComplete) {
                const userText = currentInputRef.current.trim();
                const aiText   = currentOutputRef.current.trim();

                // ── Voice quality check ───────────────────────────────
                // If AI finished its turn and candidate said nothing — count it
                if (!userText && aiText) {
                  emptyTurnCountRef.current += 1;
                  // After 2 empty turns show warning to candidate
                  if (emptyTurnCountRef.current >= 2) {
                    setVoiceWarning(true);
                  }
                }

                // Transcript system saves data
                if (userText) {
                  fullTranscriptRef.current.push({ speaker: 'user', text: userText });
                  emptyTurnCountRef.current = 0;
                  setVoiceWarning(false);
                  const snap = userText;
                  safeNotify(() => notifyAnswerGiven(snap));
                }

                if (aiText) {
                  fullTranscriptRef.current.push({ speaker: 'model', text: aiText });
                  questionNumberRef.current += 1;
                  const qNum = questionNumberRef.current;
                  const qTxt = aiText;
                  safeNotify(() => notifyQuestionAsked(qNum, qTxt));
                }

                currentInputRef.current  = '';
                currentOutputRef.current = '';
                setLiveTranscript('');
                setStatus('Listening to your answer...');
              }

              // ── AI audio playback ─────────────────────────────────────
              const b64 = message?.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
              if (b64) {
                const ctx = outputAudioContextRef.current;
                if (ctx && ctx.state !== 'closed') {
                  nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                  const buf = await decodeAudioData(decode(b64), ctx, 24000, 1);
                  const src = ctx.createBufferSource();
                  src.buffer = buf;
                  src.connect(ctx.destination);
                  src.addEventListener('ended', () => audioSourcesRef.current.delete(src));
                  src.start(nextStartTimeRef.current);
                  nextStartTimeRef.current += buf.duration;
                  audioSourcesRef.current.add(src);
                }
              }

              // ── Interruption ──────────────────────────────────────────
              if (message.serverContent?.interrupted) {
                audioSourcesRef.current.forEach(s => s.stop());
                audioSourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                safeNotify(notifyInterruption);
              }

            } catch (err) {
              console.error('[Transcript] Message error:', err);
              setStatus('An error occurred while processing the AI response.');
            }
          },

          onerror: (e: ErrorEvent) => {
            console.error('[Transcript] Session error:', e);
            setShowTip(false);
            setStatus(!navigator.onLine
              ? 'You appear to be offline. Please check your connection.'
              : 'A connection error occurred. The interview cannot continue.');
            cleanupResources();
          },

          onclose: (e: CloseEvent) => {
            if (e.code !== 1000 && !isCleaningUpRef.current) {
              setStatus('Connection lost unexpectedly. Please try again.');
              cleanupResources();
            }
          },
        },
      });
      sessionPromiseRef.current = sessionPromise;

    } catch (error) {
      console.error('[Transcript] Failed to start:', error);
      setShowTip(false);
      let msg = 'Failed to start. Please check permissions and microphone access.';
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError')
          msg = 'Microphone access was denied. Please allow access to continue.';
        else if (error.message.toLowerCase().includes('network') || error.message.toLowerCase().includes('fetch'))
          msg = 'A network error occurred. Could not connect to the interview service.';
      }
      setStatus(msg);
    }
  }, [
    topic.name, voice, videoEnabled, language.name, cleanupResources,
    videoRef, safeNotify, startPeriodicCapture,
    notifyQuestionAsked, notifyAnswerGiven, notifyInterruption,
  ]);

  useEffect(() => {
    startInterview();
    return cleanupResources;
  }, [startInterview, cleanupResources]);

  return (
    <div className="flex flex-col items-center justify-center h-[80vh] text-center">

      {/* Hidden canvas — canvas system only */}
      <canvas ref={canvasRef} className="hidden" />

      <h2 className="text-2xl font-semibold text-gray-400 mb-1">{topic.name} Interview</h2>
      <p className="text-sm text-gray-500 mb-1">Language: {language.name}</p>

      {videoEnabled && (
        <p className="text-xs text-purple-400 mb-2 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse inline-block" />
          {frameCount} frame{frameCount !== 1 ? 's' : ''} captured for analysis
        </p>
      )}

      {/* Headset tip — until connected */}
      {showTip && (
        <div className="w-full max-w-2xl mb-3 bg-yellow-900/40 border border-yellow-500/50 rounded-lg px-4 py-3 flex items-start gap-3 text-left">
          <span className="text-yellow-400 text-lg mt-0.5">🎧</span>
          <p className="text-sm text-yellow-200 leading-relaxed">
            <span className="font-semibold text-yellow-300">Tip: </span>
            Use a <span className="font-medium">headset or earphones with a mic</span> for best results. This reduces echo and ensures your voice is heard clearly.
          </p>
        </div>
      )}

      {/* Voice quality warning — shown when candidate voice not detected */}
      {voiceWarning && (
        <div className="w-full max-w-2xl mb-3 bg-red-900/40 border border-red-500/50 rounded-lg px-4 py-3 flex items-start gap-3 text-left">
          <span className="text-red-400 text-lg mt-0.5">🎤</span>
          <p className="text-sm text-red-200 leading-relaxed">
            <span className="font-semibold text-red-300">Your voice is not being detected. </span>
            Please check your microphone, speak louder, or move closer. The interviewer may ask you to repeat.
          </p>
        </div>
      )}

      <div className="relative w-48 h-48 md:w-64 md:h-64 mb-6">
        <BigEyeIcon className="w-full h-full text-purple-400 animate-pulse" />
        {videoEnabled && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/2 h-1/2 rounded-full overflow-hidden border-4 border-purple-500 bg-black shadow-lg">
            <video ref={videoRef} autoPlay muted
              className="w-full h-full object-cover transform -scale-x-100" />
          </div>
        )}
      </div>

      <p className="text-lg font-medium text-purple-300 mb-4 min-h-[28px]" role="status">
        {status}
      </p>

      <div className="w-full max-w-2xl min-h-[100px] bg-gray-800 rounded-lg p-4 text-left"
        aria-live="polite" aria-atomic="true">
        <p className="text-lg text-white">
          {liveTranscript || 'Waiting for interviewer or your response...'}
        </p>
      </div>

      <button onClick={stopInterview}
        className="mt-8 px-6 py-3 bg-red-600 text-white font-bold rounded-lg shadow-lg hover:bg-red-700 transition-colors">
        End Interview
      </button>
    </div>
  );
};

export default InterviewScreen;
/* This is the live interview screen that handles the actual AI interview session.
What it does:

Fetches API key from server, then requests microphone (and camera if video enabled)
Connects to Google's Gemini Live AI which acts as an interviewer — asking questions out loud via audio
Captures your voice in real-time and sends it to the AI
Plays back AI's audio responses and shows live transcripts of both sides on screen
When you click "End Interview" → cleans up all connections and sends the full transcript to the analysis screen */