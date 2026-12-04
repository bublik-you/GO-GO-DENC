import type { ControlMode } from "../data/wind";
import { encodeWindWave } from "./pcm.mjs";
import { callWind, WindServiceError, type VoiceReply, type WindApi } from "./windApi";

export type VoiceState = "connecting" | "listening" | "thinking" | "speaking";

type VoiceOptions = {
  api: WindApi; access: string; mode: ControlMode; contextAllowed: boolean; volume: number; silent: boolean;
  onState: (state: VoiceState) => void; onReply: (reply: VoiceReply) => void; onLevel: (level: number) => void;
  onFailure: (error?: unknown) => void;
};

function level(data: Float32Array) {
  let squares = 0;
  for (const value of data) squares += value * value;
  return Math.sqrt(squares / data.length);
}

export class VoiceSession {
  private readonly config: VoiceOptions;
  private readonly abort = new AbortController();
  private context?: AudioContext;
  private stream?: MediaStream;
  private capture?: AudioWorkletNode;
  private gain?: GainNode;
  private analyser?: AnalyserNode;
  private playback?: AudioBufferSourceNode;
  private token?: string;
  private timeout?: number;
  private frame = 0;
  private muted = false;
  private silent: boolean;
  private volume: number;
  private working = false;
  private preRoll: Float32Array[] = [];
  private recording: Float32Array[] = [];
  private triggers = 0;
  private elapsed = 0;
  private silence = 0;

  constructor(config: VoiceOptions) {
    this.config = config;
    this.silent = config.silent;
    this.volume = config.volume;
  }

  async start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.AudioContext || !window.AudioWorkletNode) {
      throw new WindServiceError("unsupported");
    }
    const audio = new AudioContext();
    this.context = audio;
    const resume = audio.resume();
    this.config.onState("connecting");
    const signal = this.abort.signal;
    const streamRequest = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
      .then((stream) => {
        if (signal.aborted) stream.getTracks().forEach((track) => track.stop());
        else this.stream = stream;
        return stream;
      });
    const tokenRequest = callWind<{ token: string; remainingMs: number }>(this.config.api, "/voice/start", this.config.access,
      { contextAllowed: this.config.contextAllowed }, AbortSignal.any([signal, AbortSignal.timeout(8000)]))
      .then((session) => {
        this.token = session.token;
        if (signal.aborted) this.endToken();
        return performance.now() + Math.min(180_000, session.remainingMs);
      });
    const [stream, expiresAt] = await Promise.all([streamRequest, tokenRequest, resume]);
    signal.throwIfAborted();
    await audio.audioWorklet.addModule(new URL("wind-microphone.js", document.baseURI).href);
    signal.throwIfAborted();
    this.capture = new AudioWorkletNode(audio, "wind-microphone");
    const zero = audio.createGain();
    zero.gain.value = 0;
    audio.createMediaStreamSource(stream).connect(this.capture).connect(zero).connect(audio.destination);
    this.capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => this.receive(data);
    this.gain = audio.createGain();
    this.gain.gain.value = this.volume;
    this.analyser = audio.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.connect(this.gain).connect(audio.destination);
    this.timeout = window.setTimeout(() => this.config.onFailure(), Math.max(0, expiresAt - performance.now()));
    for (const track of stream.getTracks()) {
      track.enabled = !this.muted;
      track.addEventListener("ended", () => { if (!signal.aborted) this.config.onFailure(new DOMException("Microphone disconnected", "NotFoundError")); }, { once: true });
    }
    this.config.onState("listening");
  }

  setMicMuted(value: boolean) {
    this.muted = value;
    this.clearCapture();
    this.stream?.getAudioTracks().forEach((track) => { track.enabled = !value; });
  }

  setSilent(value: boolean) {
    this.silent = value;
    if (value) this.stopPlayback(true);
  }

  setVolume(value: number) {
    this.volume = value;
    if (this.gain && this.context) this.gain.gain.setTargetAtTime(value, this.context.currentTime, .02);
  }

  stop() {
    this.abort.abort();
    window.clearTimeout(this.timeout);
    this.stopPlayback(false);
    this.clearCapture();
    this.capture?.port.close();
    this.capture?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => undefined);
    this.endToken();
  }

  private endToken() {
    if (!this.token) return;
    void callWind(this.config.api, "/voice/end", this.token, {}, AbortSignal.timeout(4000)).catch(() => undefined);
    this.token = undefined;
  }

  private clearCapture() {
    this.preRoll = [];
    this.recording = [];
    this.triggers = 0;
    this.elapsed = 0;
    this.silence = 0;
  }

  private receive(data: Float32Array) {
    if (this.muted || this.working || this.abort.signal.aborted || !this.context) return;
    const duration = data.length / this.context.sampleRate;
    const speaking = level(data) > (this.playback ? .055 : .015);
    if (!this.recording.length) {
      const preRollSize = Math.ceil(.18 / duration);
      this.preRoll.push(data);
      if (this.preRoll.length > preRollSize) this.preRoll.shift();
      this.triggers = speaking ? this.triggers + 1 : 0;
      if (this.triggers * duration >= .075) {
        this.recording = this.preRoll.slice();
        this.elapsed = this.recording.length * duration;
        this.stopPlayback(true);
      }
      return;
    }
    this.recording.push(data);
    this.elapsed += duration;
    this.silence = speaking ? 0 : this.silence + duration;
    if (this.silence >= .68 || this.elapsed >= 11.6) {
      const count = Math.max(0, Math.floor((this.silence - .16) / duration));
      const utterance = this.recording.slice(0, this.recording.length - count);
      this.clearCapture();
      if (utterance.length * duration >= .25) void this.send(utterance, this.context.sampleRate);
    }
  }

  private async send(data: Float32Array[], rate: number) {
    if (!this.token) return;
    this.working = true;
    this.config.onState("thinking");
    const signal = this.abort.signal;
    try {
      const audio = new Uint8Array(encodeWindWave(data, rate));
      let raw = "";
      for (let i = 0; i < audio.length; i += 8192) raw += String.fromCharCode(...audio.subarray(i, i + 8192));
      const result = await callWind<VoiceReply>(this.config.api, "/voice/turn", this.token,
        { audio: btoa(raw), mode: this.config.mode, speak: !this.silent }, AbortSignal.any([signal, AbortSignal.timeout(38_000)]));
      signal.throwIfAborted();
      this.config.onReply(result);
      if (result.audio && !this.silent) {
        try { await this.play(result.audio); }
        catch { if (!signal.aborted) this.config.onState("listening"); }
      } else this.config.onState("listening");
    } catch (error) {
      if (!signal.aborted) this.config.onFailure(error);
    } finally { this.working = false; }
  }

  private async play(encoded: string) {
    const audio = this.context;
    if (!audio || !this.analyser) return;
    const bytes = Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0));
    const buffer = await audio.decodeAudioData(bytes.buffer);
    if (this.abort.signal.aborted || this.silent) { this.config.onState("listening"); return; }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser);
    source.onended = () => { if (this.playback === source) this.stopPlayback(true); };
    this.playback = source;
    source.start();
    this.config.onState("speaking");
    const analyser = this.analyser;
    const samples = new Float32Array(analyser.fftSize);
    let eased = 0;
    const update = () => {
      if (this.playback !== source) return;
      analyser.getFloatTimeDomainData(samples);
      eased += (Math.min(1, level(samples) * 5) - eased) * .44;
      this.config.onLevel(this.volume === 0 ? 0 : eased);
      this.frame = requestAnimationFrame(update);
    };
    this.frame = requestAnimationFrame(update);
  }

  private stopPlayback(resume: boolean) {
    cancelAnimationFrame(this.frame);
    this.config.onLevel(0);
    const source = this.playback;
    if (!source) return;
    this.playback = undefined;
    source.onended = null;
    source.stop();
    source.disconnect();
    if (resume && !this.abort.signal.aborted) this.config.onState("listening");
  }
}
