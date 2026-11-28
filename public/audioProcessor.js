// public/audioProcessor.js
// AudioWorklet processor — runs on dedicated audio thread, completely
// isolated from React main thread. This file must live in /public/ so
// the browser can load it as a static asset via audioWorklet.addModule().

class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // Simple VAD state — tracks consecutive silent frames
    this._silentFrames  = 0;
    this._SILENCE_LIMIT = 10; // consecutive silent chunks before flagging silence
    this._VOICE_THRESHOLD = 0.005; // RMS below this = silence
  }

  // Calculate RMS energy of a buffer — used for simple VAD
  _getRMS(channelData) {
    let sum = 0;
    for (let i = 0; i < channelData.length; i++) {
      sum += channelData[i] * channelData[i];
    }
    return Math.sqrt(sum / channelData.length);
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0];

    // Calculate voice activity
    const rms = this._getRMS(channelData);
    const isVoiceActive = rms > this._VOICE_THRESHOLD;

    if (isVoiceActive) {
      this._silentFrames = 0;
    } else {
      this._silentFrames += 1;
    }

    // Always send audio data — Gemini's own VAD works better with
    // continuous stream. We send voice status separately for UI use.
    // Copy to new Float32Array — the original is reused by the browser
    const copy = new Float32Array(channelData.length);
    copy.set(channelData);

    this.port.postMessage({
      audio:        copy,
      isVoiceActive,
      silentFrames: this._silentFrames,
    }, [copy.buffer]); // transfer ownership for zero-copy performance

    return true; // keep processor alive
  }
}

registerProcessor('audio-processor', AudioProcessor);