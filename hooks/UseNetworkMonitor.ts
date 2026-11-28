import { useRef, useEffect, useCallback, MutableRefObject } from 'react';
import type { Session } from '@google/genai';  // ✅ Import from Gemini SDK
import { createBlobFromAudio } from '../components/UPSCInterviewScreen';

// ── Types ──────────────────────────────────────────────────────────────────

type QualityTier = 'high' | 'medium' | 'low' | 'minimal';

type AudioConfig = {
  inputSampleRate: number;
  bufferSize: 256 | 512 | 1024 | 2048 | 4096;
  tier: QualityTier;
};

interface UseNetworkMonitorParams {
  sessionPromiseRef:    MutableRefObject<Promise<Session> | null>;  // ✅ Use Session instead
  inputAudioContextRef: MutableRefObject<AudioContext | null>;
  scriptProcessorRef:   MutableRefObject<ScriptProcessorNode | null>;
  audioWorkletNodeRef:  MutableRefObject<AudioWorkletNode | null>;
  usingWorkletRef:      MutableRefObject<boolean>;
  mediaStreamRef:       MutableRefObject<MediaStream | null>;
  isCleaningUpRef:      MutableRefObject<boolean>;
  setStatus:            (msg: string) => void;
  startInterviewRef:    MutableRefObject<() => void>;
  poorconnection:       () => void;
}

// ── Constants ──────────────────────────────────────────────────────────────

const BANDWIDTH_THRESHOLDS = {
  HIGH:   900,
  MEDIUM: 500,
  LOW:    250,
} as const;

const MAX_RETRIES         = 3;
const MONITOR_INTERVAL_MS = 3000;

// Smaller buffers = lower latency across all tiers
const QUALITY_CONFIGS: Record<QualityTier, AudioConfig> = {
  high:    { inputSampleRate: 16000, bufferSize: 512, tier: 'high'    },
  medium:  { inputSampleRate: 16000, bufferSize: 512, tier: 'medium'  },
  low:     { inputSampleRate: 8000,  bufferSize: 256, tier: 'low'     },
  minimal: { inputSampleRate: 8000,  bufferSize: 256, tier: 'minimal' },
};

// ══════════════════════════════════════════════════════════════════════════
//  useNetworkMonitor
// ══════════════════════════════════════════════════════════════════════════

export function useNetworkMonitor({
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
}: UseNetworkMonitorParams) {

  const currentTierRef    = useRef<QualityTier>('high');
  const retryCountRef     = useRef(0);
  const networkMonitorRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── FUNCTION 1: audioQuality ───────────────────────────────────────────
  const audioQuality = useCallback(async (): Promise<{
    bandwidth: number;
    connected: boolean;
    tier: QualityTier;
  }> => {

    if (!navigator.onLine) {
      return { bandwidth: 0, connected: false, tier: 'minimal' };
    }

    const conn =
      (navigator as any).connection ||
      (navigator as any).mozConnection ||
      (navigator as any).webkitConnection;

    let apiBandwidth = 1000;

    if (conn) {
      if (typeof conn.downlink === 'number' && conn.downlink > 0) {
        apiBandwidth = conn.downlink * 1000;
      } else {
        const typeMap: Record<string, number> = {
          'slow-2g': 80,
          '2g':      200,
          '3g':      700,
          '4g':      4000,
        };
        apiBandwidth = typeMap[conn.effectiveType] ?? 1000;
      }
    }

    let fetchBandwidth = apiBandwidth;

    try {
      const probeUrl = `https://www.gstatic.com/generate_204?_cb=${Date.now()}`;
      const t0 = performance.now();
      await fetch(probeUrl, { cache: 'no-store', mode: 'no-cors' });
      const rttMs = performance.now() - t0;

      if      (rttMs < 80)  fetchBandwidth = 4000;
      else if (rttMs < 200) fetchBandwidth = 700;
      else if (rttMs < 500) fetchBandwidth = 200;
      else                  fetchBandwidth = 80;

    } catch {
      fetchBandwidth = Math.min(apiBandwidth, 200);
    }

    const blended = conn
      ? Math.round(apiBandwidth * 0.6 + fetchBandwidth * 0.4)
      : fetchBandwidth;

    let tier: QualityTier;
    if      (blended >= BANDWIDTH_THRESHOLDS.HIGH)   tier = 'high';
    else if (blended >= BANDWIDTH_THRESHOLDS.MEDIUM)  tier = 'medium';
    else if (blended >= BANDWIDTH_THRESHOLDS.LOW)     tier = 'low';
    else                                              tier = 'minimal';

    return { bandwidth: blended, connected: true, tier };

  }, []);

  // ── FUNCTION 2: QualityAdjustment ─────────────────────────────────────
  // Handles BOTH AudioWorklet and ScriptProcessor pipelines transparently.
  // Checks usingWorkletRef to know which pipeline is active and rebuilds
  // the correct one — Gemini session is never touched.
  const QualityAdjustment = useCallback(async (tier: QualityTier): Promise<void> => {
    if (!mediaStreamRef.current) return;

    const config = QUALITY_CONFIGS[tier];

    // ── Step 1: disconnect whatever is currently active ──────────────────
    if (usingWorkletRef.current) {
      try { audioWorkletNodeRef.current?.disconnect(); } catch (_) {}
      audioWorkletNodeRef.current = null;
    } else {
      try { scriptProcessorRef.current?.disconnect(); } catch (_) {}
      scriptProcessorRef.current = null;
    }

    // ── Step 2: rebuild AudioContext if sample rate changed ──────────────
    const existingRate = inputAudioContextRef.current?.sampleRate ?? 0;
    if (existingRate !== config.inputSampleRate) {
      if (inputAudioContextRef.current?.state !== 'closed') {
        await inputAudioContextRef.current?.close().catch(console.warn);
      }
      inputAudioContextRef.current = new (
        window.AudioContext || (window as any).webkitAudioContext
      )({ sampleRate: config.inputSampleRate });
    }

    const ctx = inputAudioContextRef.current;
    if (!ctx || ctx.state === 'closed') return;

    const source = ctx.createMediaStreamSource(mediaStreamRef.current);

    // ── Step 3: rebuild the correct pipeline ────────────────────────────
    if (usingWorkletRef.current) {
      // Try to keep AudioWorklet pipeline active
      try {
        await ctx.audioWorklet.addModule('/audioProcessor.js');
        const workletNode = new AudioWorkletNode(ctx, 'audio-processor');
        audioWorkletNodeRef.current = workletNode;

        workletNode.port.onmessage = (e) => {
          try {
            const { audio } = e.data as { audio: Float32Array };
            const blob = createBlobFromAudio(audio);
            // ✅ FIX: Now sessionPromiseRef expects Session type (matches Gemini API)
            sessionPromiseRef.current?.then(s => {
              try {
                s.sendRealtimeInput({ media: blob });
              } catch (err) {
                console.error('[QualityAdjustment] Send error:', err);
              }
            });
          } catch (err) {
            console.error('[QualityAdjustment] Message error:', err);
          }
        };

        source.connect(workletNode);
        console.info(`[QualityAdjustment] AudioWorklet | tier=${tier} | sampleRate=${config.inputSampleRate}Hz`);

      } catch (workletErr) {
        // Worklet failed during adjustment — fall back to ScriptProcessor
        console.warn('[QualityAdjustment] AudioWorklet failed, falling back:', workletErr);
        usingWorkletRef.current = false;
        const proc = ctx.createScriptProcessor(config.bufferSize, 1, 1);
        scriptProcessorRef.current = proc;

        proc.onaudioprocess = (e) => {
          try {
            const blob = createBlobFromAudio(e.inputBuffer.getChannelData(0));
            sessionPromiseRef.current?.then(s => {
              try {
                s.sendRealtimeInput({ media: blob });
              } catch (err) {
                console.error('[QualityAdjustment] Send error:', err);
              }
            });
          } catch (err) {
            console.error('[QualityAdjustment] Process error:', err);
          }
        };

        source.connect(proc);
        proc.connect(ctx.destination);
        console.info(`[QualityAdjustment] ScriptProcessor fallback | tier=${tier} | buffer=${config.bufferSize}`);
      }

    } else {
      // Already on ScriptProcessor — just rebuild with new config
      const proc = ctx.createScriptProcessor(config.bufferSize, 1, 1);
      scriptProcessorRef.current = proc;

      proc.onaudioprocess = (e) => {
        try {
          const blob = createBlobFromAudio(e.inputBuffer.getChannelData(0));
          sessionPromiseRef.current?.then(s => {
            try {
              s.sendRealtimeInput({ media: blob });
            } catch (err) {
              console.error('[QualityAdjustment] Send error:', err);
            }
          });
        } catch (err) {
          console.error('[QualityAdjustment] Process error:', err);
        }
      };

      source.connect(proc);
      proc.connect(ctx.destination);
      console.info(`[QualityAdjustment] ScriptProcessor | tier=${tier} | buffer=${config.bufferSize}`);
    }

  }, [
    inputAudioContextRef, scriptProcessorRef, audioWorkletNodeRef,
    usingWorkletRef, mediaStreamRef, sessionPromiseRef,
  ]);

  // ── FUNCTION 3: monitorAndAdjust ──────────────────────────────────────
  const monitorAndAdjust = useCallback(async (): Promise<void> => {
    if (isCleaningUpRef.current) return;

    const { bandwidth, connected, tier } = await audioQuality();

    // CONDITION: disconnected → retry with back-off
    if (!connected) {
      poorconnection();
      if (retryCountRef.current < MAX_RETRIES) {
        retryCountRef.current += 1;
        const delayMs = 2000 * retryCountRef.current;
        setStatus(`Connection lost. Reconnecting (${retryCountRef.current}/${MAX_RETRIES}) in ${delayMs / 1000}s...`);
        setTimeout(() => {
          if (!isCleaningUpRef.current) startInterviewRef.current();
        }, delayMs);
      } else {
        setStatus('Unable to reconnect after 3 attempts. Please refresh and try again.');
      }
      return;
    }

    retryCountRef.current = 0;

    // CONDITION: bandwidth above requirement → pass
    if (bandwidth >= BANDWIDTH_THRESHOLDS.HIGH) {
      if (currentTierRef.current !== 'high') {
        currentTierRef.current = 'high';
        await QualityAdjustment('high');
        setStatus(`Network recovered (${bandwidth} kbps). Full quality restored.`);
      }
      return;
    }

    // CONDITION: bandwidth below requirement → adjust + notify
    if (tier !== currentTierRef.current) {
      currentTierRef.current = tier;
      await QualityAdjustment(tier);
      poorconnection();
      setStatus(`Low bandwidth (${bandwidth} kbps). Audio quality adjusted to ${tier}.`);
    }

  }, [audioQuality, QualityAdjustment, isCleaningUpRef, setStatus, startInterviewRef, poorconnection]);

  // ── Poll every 3s + react instantly to network events ─────────────────
  useEffect(() => {
    monitorAndAdjust();
    networkMonitorRef.current = setInterval(monitorAndAdjust, MONITOR_INTERVAL_MS);

    const conn = (navigator as any).connection;
    if (conn) conn.addEventListener('change', monitorAndAdjust);
    window.addEventListener('online',  monitorAndAdjust);
    window.addEventListener('offline', monitorAndAdjust);

    return () => {
      if (networkMonitorRef.current) clearInterval(networkMonitorRef.current);
      if (conn) conn.removeEventListener('change', monitorAndAdjust);
      window.removeEventListener('online',  monitorAndAdjust);
      window.removeEventListener('offline', monitorAndAdjust);
    };
  }, [monitorAndAdjust]);
}