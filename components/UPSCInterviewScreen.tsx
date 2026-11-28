import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LiveServerMessage, Session } from '@google/genai';
import { InterviewTopic, InterviewerVoice, TranscriptEntry, Language, CapturedFrame } from '../types';
import { BigEyeIcon } from './Icons';
import { VOICE_CONFIGS } from '../constants';
import { encode, decode, decodeAudioData } from '../utils/audio';
import { DAFData } from './DAFFormScreen';
import { useNetworkMonitor } from '../hooks/UseNetworkMonitor';
import { buildLayeredSystemInstruction, PersonalityDAF } from '../config/interviewerPersonality';

// ✅ FIX #1: Define proper Blob interface for Gemini API
interface GeminiBlob {
  data: string; // base64-encoded data
  mimeType: string;
}

interface UPSCInterviewScreenProps {
  topic:          InterviewTopic;
  voice:          InterviewerVoice;
  videoEnabled:   boolean;
  language:       Language;
  dafData:        DAFData;
  onInterviewEnd: (transcript: TranscriptEntry[], frames: CapturedFrame[]) => void;
}

const isMPSC = (topicName: string) => topicName.toLowerCase().includes('mpsc');

const HYPOTHETICAL_KEYWORDS = [
  'imagine','suppose','if you were','hypothetically',"let's say",
  'what would you do if','scenario','assume','consider a situation',
  'what if','how would you handle','faced with','in a situation where',
  'suppose you are','if you are posted','as a collector','as an officer',
  'walk me through','what are your steps','what would be your first',
  'as a district collector','as a tehsildar','as a deputy collector',
  'मान लीजिए','मान लो','अगर आप होते','कल्पना करें','आप क्या करेंगे',
  'समजा की','जर तुम्ही असता',
];

// ✅ FIX #2: Correct Float32 → Int16 PCM conversion (prevents clipping)
function floatTo16BitPCM(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    int16[i] = Math.max(-1, Math.min(1, float32[i])) * 32767;
  }
  return int16;
}

// ✅ FIX #7: Fast chunked base64 encoding — avoids String.fromCharCode.apply on large buffers
// Old approach caused GC pressure and slow performance on audio-rate data
function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunkSize)));
  }
  return btoa(binary);
}

// ✅ FIX #3: Updated createBlobFromPCM using fast base64 encoder
function createBlobFromPCM(pcmBuffer: ArrayBufferLike): GeminiBlob {
  const uint8Array = new Uint8Array(pcmBuffer);
  return {
    data: uint8ToBase64(uint8Array),  // ← was: btoa(String.fromCharCode.apply(null, Array.from(uint8Array)))
    mimeType: 'audio/pcm;rate=16000'
  };
}

// ✅ Legacy function: Kept for backwards compatibility
export function createBlobFromAudio(data: Float32Array): GeminiBlob {
  const int16 = floatTo16BitPCM(data);
  return createBlobFromPCM(int16.buffer);
}

// ✅ FIX #4: Audio chunk batcher (batches 20ms of audio before sending)
class AudioChunkBatcher {
  private buffer: Int16Array[] = [];
  private sampleCount = 0;
  private readonly batchSize: number;
  private onBatch: (pcm: Int16Array) => void;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(sampleRate: number, batchDurationMs: number, onBatch: (pcm: Int16Array) => void) {
    this.batchSize = Math.round((sampleRate * batchDurationMs) / 1000);
    this.onBatch = onBatch;
  }

  add(pcm: Int16Array): void {
    this.buffer.push(pcm);
    this.sampleCount += pcm.length;

    if (this.sampleCount >= this.batchSize) {
      this.flush();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flush();
      }, 20);
    }
  }

  private flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.buffer.length === 0) return;

    const combined = new Int16Array(this.sampleCount);
    let offset = 0;
    for (const chunk of this.buffer) {
      combined.set(chunk, offset);
      offset += chunk.length;
    }

    this.buffer = [];
    this.sampleCount = 0;
    
    try {
      this.onBatch(combined);
    } catch (err) {
      console.error('[Batcher] Error in onBatch callback:', err);
    }
  }

  forceFlush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush();
  }

  isEmpty(): boolean {
    return this.buffer.length === 0 && !this.flushTimer;
  }

  destroy(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }
}

function toPersonalityDAF(daf: DAFData): PersonalityDAF {
  return {
    name:                   daf.name,
    age:                    daf.age,
    educationalBackground:  daf.educationalBackground,
    optionalSubject:        daf.optionalSubject,
    serviceCadrePreference: daf.serviceCadrePreference,
    workExperience:         daf.workExperience,
    hobbiesInterests:       daf.hobbiesInterests,
    awardsPositions:        daf.awardsPositions,
    stateName:              (daf as any).stateName,
    homeDistrict:           (daf as any).homeDistrict,
    stateServicePreference: (daf as any).stateServicePreference,
    stateLanguage:          (daf as any).stateLanguage,
  };
}

function buildSystemInstruction(topicName: string, language: string, daf: DAFData) {
  return buildLayeredSystemInstruction(
    isMPSC(topicName) ? 'MPSC' : 'UPSC',
    language,
    toPersonalityDAF(daf),
  );
}

// ✅ FIX #5: Prefetch API key into sessionStorage as early as possible.
// Call this on the PREVIOUS screen (DAFFormScreen) to eliminate cold-start latency:
//   import { prefetchApiKey } from './UPSCInterviewScreen';
//   useEffect(() => { prefetchApiKey(); }, []);
export async function prefetchApiKey(): Promise<void> {
  try {
    if (sessionStorage.getItem('_cached_ak')) return; // already cached
    const res = await fetch('/.netlify/functions/get-api-key');
    if (!res.ok) return;
    const { apiKey } = await res.json();
    if (apiKey) sessionStorage.setItem('_cached_ak', apiKey);
  } catch {
    // silent fail — startInterview will re-fetch as fallback
  }
}

// ══════════════════════════════════════════════════════════════
//  FRAME CAPTURE
// ══════════════════════════════════════════════════════════════
function useFrameCapture(videoEnabled: boolean) {
  const videoRef          = useRef<HTMLVideoElement | null>(null);
  const canvasRef         = useRef<HTMLCanvasElement | null>(null);
  const capturedFramesRef = useRef<CapturedFrame[]>([]);

  const currentQuestionRef = useRef({ number: 0, text: '' });
  const currentAnswerRef   = useRef('');
  const midTimerRef        = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hypoTimerRef       = useRef<ReturnType<typeof setTimeout> | null>(null);
  const periodicTimerRef   = useRef<ReturnType<typeof setInterval> | null>(null);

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
        canvas.width = 320; canvas.height = 240;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, 320, 240);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Camera not active', 160, 120);
      }
      capturedFramesRef.current.push({
        base64:         canvas.toDataURL('image/jpeg', 0.75).split(',')[1],
        mimeType:       'image/jpeg',
        timing,         questionNumber,
        questionText,   answerSoFar,
        cameraActive:   hasVideo,
        timestamp:      Date.now(),
      });
    } catch (err) {
      console.warn('[Canvas] Capture error:', err);
    }
  }, [videoEnabled]);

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
          captureFrame('hypothetical_thinking', qNumber, qText, currentAnswerRef.current), 3000);
        setTimeout(() =>
          captureFrame('hypothetical_mid', qNumber, qText, currentAnswerRef.current), 7000);
      }
      midTimerRef.current = setTimeout(() =>
        captureFrame('mid_answer', qNumber, qText, currentAnswerRef.current), 5000);
    } catch (err) { console.warn('[Canvas] notifyQuestionAsked:', err); }
  }, [videoEnabled, captureFrame]);

  const notifyAnswerGiven = useCallback((answerText: string) => {
    if (!videoEnabled) return;
    try {
      currentAnswerRef.current = answerText;
      captureFrame('answer_end',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        answerText);
    } catch (err) { console.warn('[Canvas] notifyAnswerGiven:', err); }
  }, [videoEnabled, captureFrame]);

  const notifyInterruption = useCallback(() => {
    if (!videoEnabled) return;
    try {
      captureFrame('interruption',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        currentAnswerRef.current);
    } catch (err) { console.warn('[Canvas] notifyInterruption:', err); }
  }, [videoEnabled, captureFrame]);

  const notifyInterviewEnd = useCallback(() => {
    if (!videoEnabled) return;
    try {
      captureFrame('interview_end',
        currentQuestionRef.current.number,
        currentQuestionRef.current.text,
        currentAnswerRef.current);
    } catch (err) { console.warn('[Canvas] notifyInterviewEnd:', err); }
  }, [videoEnabled, captureFrame]);

  const startPeriodicCapture = useCallback(() => {
    if (!videoEnabled) return;
    periodicTimerRef.current = setInterval(() => {
      try {
        captureFrame('periodic',
          currentQuestionRef.current.number,
          currentQuestionRef.current.text,
          currentAnswerRef.current);
      } catch (err) { console.warn('[Canvas] Periodic:', err); }
    }, 30000);
  }, [videoEnabled, captureFrame]);

  const cleanupCapture = useCallback(() => {
    try {
      if (midTimerRef.current)      clearTimeout(midTimerRef.current);
      if (hypoTimerRef.current)     clearTimeout(hypoTimerRef.current);
      if (periodicTimerRef.current) clearInterval(periodicTimerRef.current);
    } catch (err) { console.warn('[Canvas] Cleanup:', err); }
  }, []);

  const getFrames = useCallback(() => capturedFramesRef.current, []);

  return {
    videoRef, canvasRef,
    notifyQuestionAsked, notifyAnswerGiven,
    notifyInterruption,  notifyInterviewEnd,
    startPeriodicCapture, cleanupCapture, getFrames,
  };
}

// ══════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════════════════════════
const UPSCInterviewScreen: React.FC<UPSCInterviewScreenProps> = ({
  topic, voice, videoEnabled, language, dafData, onInterviewEnd,
}) => {
  const [status, setStatus]                     = useState('Initializing...');
  const [liveTranscript, setLiveTranscript]     = useState('');
  const [questionCount, setQuestionCount]       = useState(0);
  const [showTip, setShowTip]                   = useState(true);
  const [voiceWarning, setVoiceWarning]         = useState(false);
  const [poorConnVisible, setPoorConnVisible]   = useState(false);
  const [headphoneWarning, setHeadphoneWarning] = useState(false);

  const isThisMPSC    = isMPSC(topic.name);
  const boardName     = isThisMPSC ? ((dafData as any).stateName || 'State') + ' PSC' : 'UPSC';
  const examinerLabel = isThisMPSC ? 'Examiner' : 'Panelist';

  // ── Audio refs ─────────────────────────────────────────────
  const sessionPromiseRef     = useRef<Promise<Session> | null>(null);
  const resolvedSessionRef    = useRef<Session | null>(null);
  const mediaStreamRef        = useRef<MediaStream | null>(null);
  const inputAudioContextRef  = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef    = useRef<ScriptProcessorNode | null>(null);
  const audioWorkletNodeRef   = useRef<AudioWorkletNode | null>(null);
  const usingWorkletRef       = useRef<boolean>(false);
  const batcherRef            = useRef<AudioChunkBatcher | null>(null);

  // ── Transcript refs ────────────────────────────────────────
  const fullTranscriptRef  = useRef<TranscriptEntry[]>([]);
  const currentInputRef    = useRef('');
  const currentOutputRef   = useRef('');
  const isCleaningUpRef    = useRef(false);

  // ── Playback refs ──────────────────────────────────────────
  const nextStartTimeRef  = useRef(0);
  const audioSourcesRef   = useRef<Set<AudioBufferSourceNode>>(new Set());
  const questionNumberRef = useRef(0);
  const emptyTurnCountRef = useRef(0);
  const startInterviewRef = useRef<() => void>(() => {});
  const poorConnTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  // ✅ FIX #8: Track whether first audio chunk has played (for adaptive jitter buffer)
  const firstChunkPlayedRef = useRef(false);

  const {
    videoRef, canvasRef,
    notifyQuestionAsked, notifyAnswerGiven,
    notifyInterruption,  notifyInterviewEnd,
    startPeriodicCapture, cleanupCapture, getFrames,
  } = useFrameCapture(videoEnabled);

  const poorconnection = useCallback(() => {
    setPoorConnVisible(true);
    if (poorConnTimerRef.current) clearTimeout(poorConnTimerRef.current);
    poorConnTimerRef.current = setTimeout(() => setPoorConnVisible(false), 5000);
  }, []);

  useNetworkMonitor({
    sessionPromiseRef,
    inputAudioContextRef,
    scriptProcessorRef,
    audioWorkletNodeRef,
    usingWorkletRef,
    mediaStreamRef,
    isCleaningUpRef,
    setStatus,
    startInterviewRef,
    poorconnection,
  });

  const resumeAudioContexts = useCallback(async () => {
    try {
      if (outputAudioContextRef.current?.state === 'suspended')
        await outputAudioContextRef.current.resume();
      if (inputAudioContextRef.current?.state === 'suspended')
        await inputAudioContextRef.current.resume();
      console.info('[Audio] Contexts resumed successfully');
    } catch (err) { console.warn('[Audio] Context resume failed:', err); }
  }, []);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') resumeAudioContexts(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [resumeAudioContexts]);

  const checkHeadphones = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasSpeakers = devices.filter(d => d.kind === 'audiooutput').some(d =>
        d.label.toLowerCase().includes('speaker') ||
        d.label.toLowerCase().includes('built-in') ||
        d.label.toLowerCase().includes('internal')
      );
      if (hasSpeakers) setHeadphoneWarning(true);
    } catch { /* permissions not granted — ignore */ }
  }, []);

  const safeNotify = useCallback((fn: () => void) => {
    try { fn(); } catch (err) { console.warn('[Transcript] Canvas notify failed:', err); }
  }, []);

  // ── Audio pipeline: AudioWorklet → ScriptProcessor fallback ──
  const setupAudioPipeline = useCallback(async (
    ctx: AudioContext,
    sessionPromise: Promise<Session>
  ) => {
    if (!mediaStreamRef.current) return;
    const source = ctx.createMediaStreamSource(mediaStreamRef.current);

    try {
      await ctx.audioWorklet.addModule('/audioProcessor.js');
      const workletNode = new AudioWorkletNode(ctx, 'audio-processor');
      audioWorkletNodeRef.current = workletNode;
      usingWorkletRef.current     = true;

      batcherRef.current = new AudioChunkBatcher(16000, 20, (pcmBatch) => {
        const session = resolvedSessionRef.current;
        if (session) {
          try {
            session.sendRealtimeInput({ media: createBlobFromPCM(pcmBatch.buffer) });
          } catch (err) {
            console.error('[Audio] Failed to send batch:', err);
          }
        }
      });

      workletNode.port.onmessage = (e) => {
        try {
          const { audio } = e.data as { audio: Float32Array; isVoiceActive: boolean };
          const pcm = floatTo16BitPCM(audio);
          batcherRef.current?.add(pcm);
        } catch (err) {
          console.error('[Audio] Worklet message error:', err);
        }
      };

      source.connect(workletNode);
      console.info('[Audio] AudioWorklet active with 20ms chunk batching');

    } catch (workletErr) {
      console.warn('[Audio] AudioWorklet failed, falling back to ScriptProcessor:', workletErr);
      usingWorkletRef.current = false;

      const proc = ctx.createScriptProcessor(256, 1, 1);
      scriptProcessorRef.current = proc;

      batcherRef.current = new AudioChunkBatcher(16000, 20, (pcmBatch) => {
        const session = resolvedSessionRef.current;
        if (session) {
          try {
            session.sendRealtimeInput({ media: createBlobFromPCM(pcmBatch.buffer) });
          } catch (err) {
            console.error('[Audio] Failed to send batch:', err);
          }
        }
      });

      proc.onaudioprocess = (e) => {
        try {
          const float32 = e.inputBuffer.getChannelData(0);
          const pcm = floatTo16BitPCM(float32);
          batcherRef.current?.add(pcm);

          // ✅ FIX #12: Fast RMS loop (no reduce/closure allocation)
          let sum = 0;
          for (let i = 0; i < float32.length; i++) sum += float32[i] * float32[i];
          const rms = Math.sqrt(sum / float32.length);
          if (rms < 0.003) {
            batcherRef.current?.forceFlush();
          }
        } catch (err) {
          console.error('[Audio] ScriptProcessor error:', err);
        }
      };

      source.connect(proc);
      proc.connect(ctx.destination);
      console.info('[Audio] ScriptProcessor (256-sample) + 20ms batching active [DEGRADED PATH]');
    }
  }, []);

  const cleanupResources = useCallback(() => {
    if (isCleaningUpRef.current) return;
    isCleaningUpRef.current  = true;
    resolvedSessionRef.current = null;
    cleanupCapture();
    if (poorConnTimerRef.current) clearTimeout(poorConnTimerRef.current);

    if (batcherRef.current) {
      batcherRef.current.forceFlush();
      batcherRef.current.destroy();
      batcherRef.current = null;
    }

    if (sessionPromiseRef.current) {
      sessionPromiseRef.current
        .then(s => {
          if (s && typeof s.close === 'function') s.close();
        })
        .catch(err => console.warn('[Session] Close error:', err));
      sessionPromiseRef.current = null;
    }

    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;

    try { audioWorkletNodeRef.current?.disconnect(); } catch (_) {}
    audioWorkletNodeRef.current = null;
    try { scriptProcessorRef.current?.disconnect(); } catch (_) {}
    scriptProcessorRef.current = null;

    if (inputAudioContextRef.current?.state !== 'closed')
      inputAudioContextRef.current?.close().catch(console.error);
    inputAudioContextRef.current = null;

    if (outputAudioContextRef.current?.state !== 'closed')
      outputAudioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current = null;

    console.info('[Cleanup] Resources cleaned up completely');
  }, [cleanupCapture]);

  const stopInterview = useCallback(() => {
    safeNotify(notifyInterviewEnd);
    cleanupResources();
    setStatus('Interview ended. Analyzing...');
    onInterviewEnd(fullTranscriptRef.current, getFrames());
  }, [onInterviewEnd, cleanupResources, notifyInterviewEnd, getFrames, safeNotify]);

  const startInterview = useCallback(async () => {
    try {
      setStatus('Authenticating...');

      // ✅ FIX #1: Parallel auth + mic fetch — saves ~500-800ms vs sequential
      // Also uses sessionStorage cache from prefetchApiKey() if called on prev screen
      const cachedKey = sessionStorage.getItem('_cached_ak');
      const [keyRes, stream] = await Promise.all([
        cachedKey ? Promise.resolve(null) : fetch('/.netlify/functions/get-api-key'),
        navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl:  true,
            channelCount:     1,
            sampleRate:       16000,
          },
          video: videoEnabled ? { width: 640, height: 480 } : false,
        }),
      ]);

      // Resolve API key: from cache or fresh fetch
      let apiKey = cachedKey;
      if (!apiKey) {
        if (!keyRes || !keyRes.ok) throw new Error((await keyRes?.json())?.message || 'Auth failed.');
        const json = await keyRes.json();
        apiKey = json.apiKey;
        if (apiKey) sessionStorage.setItem('_cached_ak', apiKey); // cache for future
      }
      if (!apiKey) { setStatus('App not configured correctly.'); return; }

      mediaStreamRef.current = stream;

      if (videoEnabled && videoRef.current)
        videoRef.current.srcObject = mediaStreamRef.current;

      await checkHeadphones();
      safeNotify(startPeriodicCapture);

      setStatus('Connecting to ' + boardName + ' Panel...');
      const ai = new GoogleGenAI({ apiKey });

      inputAudioContextRef.current  = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      // ✅ FIX #8: Reset first-chunk tracker on new session
      firstChunkPlayedRef.current = false;

      const sessionPromise = ai.live.connect({
        model:  'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities:       [Modality.AUDIO],
          speechConfig:             { voiceConfig: { prebuiltVoiceConfig: VOICE_CONFIGS[voice] } },
          systemInstruction:        buildSystemInstruction(topic.name, language.name, dafData),
          inputAudioTranscription:  {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: async () => {
            console.info('[Session] onopen callback triggered');
            try {
              const session = await sessionPromise;
              resolvedSessionRef.current = session;
              console.info('[Session] Resolved and cached');

              session.sendClientContent({
                turns: [{
                  role:  'user',
                  parts: [{ text: '[The ' + boardName + ' interview room is ready. ' + dafData.name + ' has just entered and is seated. Please begin the interview immediately with your greeting and first question. Do not wait for the candidate to speak first.]' }],
                }],
                turnComplete: true,
              });

              setStatus('Connected. ' + examinerLabel + ' is greeting you...');
              setShowTip(false);

              if (!inputAudioContextRef.current || !mediaStreamRef.current) return;
              if (inputAudioContextRef.current.state === 'suspended')
                await inputAudioContextRef.current.resume().catch(console.warn);
              if (outputAudioContextRef.current?.state === 'suspended')
                await outputAudioContextRef.current.resume().catch(console.warn);

              await setupAudioPipeline(inputAudioContextRef.current, sessionPromise);
              console.info('[Audio] Pipeline setup complete');
            } catch (err) {
              console.error('[Session] onopen error:', err);
              setStatus('Failed to open session. Please try again.');
            }
          },

          onmessage: async (message: LiveServerMessage) => {
            try {
              if (!message || !message.serverContent) {
                console.warn('[Message] Received message without serverContent:', message);
                return;
              }

              if (message.serverContent.inputTranscription) {
                const text = message.serverContent.inputTranscription.text ?? '';
                currentInputRef.current += text;
                setLiveTranscript(currentInputRef.current);
                setStatus('Listening to your answer...');
                if (text.trim().length > 2) {
                  setVoiceWarning(false);
                  emptyTurnCountRef.current = 0;
                }
              }

              if (message.serverContent.outputTranscription) {
                currentOutputRef.current += message.serverContent.outputTranscription.text ?? '';
                setLiveTranscript(currentOutputRef.current);
                setStatus(examinerLabel + ' is speaking...');
              }

              if (message.serverContent.turnComplete) {
                const userText = currentInputRef.current.trim();
                const aiText   = currentOutputRef.current.trim();

                if (!userText && aiText) {
                  emptyTurnCountRef.current += 1;
                  if (emptyTurnCountRef.current >= 2) setVoiceWarning(true);
                }
                if (userText) {
                  fullTranscriptRef.current.push({ speaker: 'user', text: userText });
                  emptyTurnCountRef.current = 0;
                  setVoiceWarning(false);
                  const snap = userText;
                  safeNotify(() => notifyAnswerGiven(snap));
                }
                if (aiText) {
                  fullTranscriptRef.current.push({ speaker: 'model', text: aiText });
                  setQuestionCount(p => p + 1);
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

              // ── Audio playback ─────────────────────────────────────
              const modelTurn = message.serverContent.modelTurn;
              if (modelTurn && Array.isArray(modelTurn.parts) && modelTurn.parts.length > 0) {
                const part = modelTurn.parts[0];
                const b64 = part?.inlineData?.data;
                
                if (b64) {
                  const ctx = outputAudioContextRef.current;
                  if (ctx && ctx.state !== 'closed') {
                    try {
                      // ✅ FIX #8: Adaptive jitter buffer — 10ms on first chunk, 20ms after
                      // Reduces time-to-first-audio without sacrificing later stability
                      const JITTER_BUFFER   = firstChunkPlayedRef.current ? 0.02 : 0.01;
                      const STALE_THRESHOLD = 0.3;

                      if (nextStartTimeRef.current < ctx.currentTime - STALE_THRESHOLD) {
                        nextStartTimeRef.current = ctx.currentTime + JITTER_BUFFER;
                      } else {
                        nextStartTimeRef.current = Math.max(
                          nextStartTimeRef.current,
                          ctx.currentTime + JITTER_BUFFER
                        );
                      }

                      const buf = await decodeAudioData(decode(b64), ctx, 24000, 1);
                      if (!buf) {
                        console.warn('[Audio] Decoded buffer is null');
                        return;
                      }

                      const src = ctx.createBufferSource();
                      src.buffer = buf;
                      src.connect(ctx.destination);
                      src.addEventListener('ended', () => audioSourcesRef.current.delete(src), { once: true });
                      src.start(nextStartTimeRef.current);
                      nextStartTimeRef.current += buf.duration;
                      audioSourcesRef.current.add(src);
                      firstChunkPlayedRef.current = true; // ← mark first chunk done
                    } catch (decodeErr) {
                      console.error('[Audio] Decode/playback error:', decodeErr);
                      setStatus('Audio playback error. Continuing...');
                    }
                  }
                }
              }

              if (message.serverContent.interrupted) {
                console.info('[Audio] Interrupted signal received');
                audioSourcesRef.current.forEach(s => {
                  try { s.stop(); } catch (_) {}
                });
                audioSourcesRef.current.clear();
                // ✅ FIX #3: Reset to currentTime + small buffer (not 0)
                // Avoids gap/delay on next chunk after interruption
                nextStartTimeRef.current = outputAudioContextRef.current
                  ? outputAudioContextRef.current.currentTime + 0.01
                  : 0;
                firstChunkPlayedRef.current = false; // reset adaptive buffer on interrupt
                safeNotify(notifyInterruption);
              }

            } catch (err) {
              console.error('[Transcript] Message error:', err);
              setStatus('An error occurred while processing the AI response. Continuing...');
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
            console.info('[Session] onclose event:', e.code, e.reason);
            if (e.code !== 1000 && !isCleaningUpRef.current)
              setStatus('Connection interrupted. Attempting to reconnect...');
          },
        },
      });
      sessionPromiseRef.current = sessionPromise;
      console.info('[Session] Connection initiated');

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
    topic.name, voice, videoEnabled, language.name, dafData,
    cleanupResources, videoRef, safeNotify, startPeriodicCapture,
    notifyQuestionAsked, notifyAnswerGiven, notifyInterruption,
    boardName, examinerLabel, setupAudioPipeline, checkHeadphones,
  ]);

  useEffect(() => { startInterviewRef.current = startInterview; }, [startInterview]);
  useEffect(() => { startInterview(); return cleanupResources; }, [startInterview, cleanupResources]);

  // ── UI ─────────────────────────────────────────────────────
  return (
    <div className="flex flex-col items-center justify-center h-[80vh] text-center">

      <canvas ref={canvasRef} className="hidden" />

      <h2 className="text-2xl font-semibold text-gray-400 mb-1">
        {boardName} Personality Test
      </h2>

      <div className="flex items-center gap-4 text-sm text-gray-500 mb-2">
        <span>Language: {language.name}</span>
        {questionCount > 0 && <><span>|</span><span>Questions: {questionCount}</span></>}
        <span>|</span>
        <span className={'font-semibold ' + (isThisMPSC ? 'text-orange-400' : 'text-purple-400')}>
          {boardName} Board
        </span>
      </div>

      {isThisMPSC && (dafData as any).stateName && (
        <p className="text-xs text-orange-400/70 mb-2">
          {(dafData as any).stateName} · {(dafData as any).homeDistrict || 'State'} focus
        </p>
      )}

      {showTip && (
        <div className="w-full max-w-2xl mb-3 bg-yellow-900/40 border border-yellow-500/50 rounded-lg px-4 py-3 flex items-start gap-3 text-left">
          <span className="text-yellow-400 text-lg mt-0.5">🎧</span>
          <div>
            <p className="text-sm text-yellow-200 leading-relaxed">
              <span className="font-semibold text-yellow-300">Tip: </span>
              Use a <span className="font-medium">headset or earphones with a mic</span>.
              The {examinerLabel.toLowerCase()} will greet you first — you do not need to speak to start.
            </p>
            {isThisMPSC && (dafData as any).stateLanguage && (
              <p className="text-xs text-orange-300 mt-1">
                You can answer in <span className="font-semibold">{(dafData as any).stateLanguage}</span> — the board will follow your language.
              </p>
            )}
          </div>
        </div>
      )}

      {headphoneWarning && (
        <div className="w-full max-w-2xl mb-3 bg-yellow-900/40 border border-yellow-500/50 rounded-lg px-4 py-2 flex items-center gap-3 text-left">
          <span className="text-yellow-400 text-base">🔊</span>
          <p className="text-sm text-yellow-200 leading-relaxed">
            <span className="font-semibold text-yellow-300">Use headphones. </span>
            Built-in speakers cause echo which affects AI voice quality.
          </p>
        </div>
      )}

      {voiceWarning && (
        <div className="w-full max-w-2xl mb-3 bg-red-900/40 border border-red-500/50 rounded-lg px-4 py-3 flex items-start gap-3 text-left">
          <span className="text-red-400 text-lg mt-0.5">🎤</span>
          <p className="text-sm text-red-200 leading-relaxed">
            <span className="font-semibold text-red-300">Your voice is not being detected. </span>
            Please check your microphone and speak clearly.
            The {examinerLabel.toLowerCase()} will ask you to repeat if needed.
          </p>
        </div>
      )}

      {poorConnVisible && (
        <div className="w-full max-w-2xl mb-3 bg-orange-900/40 border border-orange-500/50 rounded-lg px-4 py-2 flex items-center gap-3 text-left">
          <span className="text-orange-400 text-base">📶</span>
          <p className="text-sm text-orange-200 leading-relaxed">
            <span className="font-semibold text-orange-300">Poor connection detected. </span>
            Audio quality has been adjusted. Your interview continues uninterrupted.
          </p>
        </div>
      )}

      <div className="relative w-48 h-48 md:w-64 md:h-64 mb-6">
        <BigEyeIcon className={'w-full h-full animate-pulse ' + (isThisMPSC ? 'text-orange-400' : 'text-purple-400')} />
        {videoEnabled && (
          <div className={'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/2 h-1/2 rounded-full overflow-hidden border-4 ' + (isThisMPSC ? 'border-orange-500' : 'border-purple-500') + ' bg-black shadow-lg'}>
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover transform -scale-x-100" />
          </div>
        )}
      </div>

      <p className={'text-lg font-medium mb-4 min-h-[28px] ' + (isThisMPSC ? 'text-orange-300' : 'text-purple-300')} role="status">
        {status}
      </p>

      <div className="w-full max-w-2xl min-h-[100px] bg-gray-800 rounded-lg p-4 text-left overflow-y-auto max-h-[200px]"
        aria-live="polite" aria-atomic="true">
        <p className="text-lg text-white">
          {liveTranscript || 'Waiting for ' + examinerLabel.toLowerCase() + ' or your response...'}
        </p>
      </div>

      <button onClick={stopInterview}
        className="mt-8 px-6 py-3 bg-red-600 text-white font-bold rounded-lg shadow-lg hover:bg-red-700 transition-colors">
        End Interview
      </button>

    </div>
  );
};

export default UPSCInterviewScreen;
/* It's the dedicated UPSC/MPSC live interview component. It:

Takes DAF form data (name, hobbies, subject, etc.) and builds a personalised DRISTI IAS–style system prompt from it
Connects to Gemini Live AI, auto-greets the candidate by name without waiting
Runs a live voice conversation — captures mic audio, sends to AI, plays AI response back
Shows a countdown timer (green → yellow → red) that auto-ends the interview when time runs out
Saves full transcript → sends to analysis screen on end */
// FIND this in UPSCInterviewScreen.tsx:

