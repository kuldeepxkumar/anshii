import { FOREVER_CHIME_FREQS } from '../../data/forever';

export class GardenSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private temple: GainNode | null = null;
  private timer: number | null = null;

  start(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      this.build();
    }
    const { ctx, master } = this;
    if (!ctx || !master) return;

    void ctx.resume();
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8);
    if (this.timer === null) {
      this.timer = window.setInterval(() => this.chime(), 2600);
    }
  }

  stop(): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;

    master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setTemple(isTemple: boolean): void {
    if (this.ctx && this.temple) {
      this.temple.gain.setTargetAtTime(isTemple ? 0.22 : 0, this.ctx.currentTime, 1.2);
    }
  }

  dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.master = null;
    this.temple = null;
  }

  private build(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0;

    const compressor = ctx.createDynamicsCompressor();
    master.connect(compressor).connect(ctx.destination);

    // Warm layered sine pad
    const padGain = ctx.createGain();
    padGain.gain.value = 0.09;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 900;
    padGain.connect(padFilter).connect(master);

    for (const freq of [130.81, 196, 261.63, 329.63, 392]) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(padGain);
        osc.start();
      }
    }

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(padGain.gain);
    lfo.start();

    // Gentle filtered breeze
    const noiseSource = ctx.createBufferSource();
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < channelData.length; i += 1) {
      channelData[i] = Math.random() * 2 - 1;
    }
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 500;
    noiseFilter.Q.value = 0.6;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.035;
    noiseSource.connect(noiseFilter).connect(noiseGain).connect(master);
    noiseSource.start();

    // Quiet temple low chord
    const templeGain = ctx.createGain();
    templeGain.gain.value = 0;
    templeGain.connect(master);
    for (const freq of [65.41, 98, 130.81]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(templeGain);
      osc.start();
    }

    this.ctx = ctx;
    this.master = master;
    this.temple = templeGain;
  }

  private chime(): void {
    const { ctx, master } = this;
    if (!ctx || !master || document.hidden || Math.random() < 0.35) return;

    const freq =
      FOREVER_CHIME_FREQS[Math.floor(Math.random() * FOREVER_CHIME_FREQS.length)] ?? 659.25;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.6);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + 2.7);
  }
}
