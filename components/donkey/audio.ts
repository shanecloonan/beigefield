import type { SoundName } from "./types";

export class DonkeyAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.22;
    }
  }

  play(name: SoundName): void {
    if (this.muted) return;
    const ctx = this.ensure();
    if (ctx.state === "suspended") return;
    const now = ctx.currentTime;
    switch (name) {
      case "boost":
        this.whoosh(now, 180, 720, 0.28);
        break;
      case "hit":
        this.bray(now);
        break;
      case "nearMiss":
        this.tone(now, 980, 0.08, "square", 0.08);
        this.tone(now + 0.05, 1320, 0.07, "square", 0.06);
        break;
      case "start":
        this.chime(now, [392, 494, 587, 784], 0.11);
        break;
      case "gameOver":
        this.tone(now, 330, 0.18, "sawtooth", 0.12);
        this.tone(now + 0.16, 247, 0.22, "sawtooth", 0.1);
        this.tone(now + 0.34, 196, 0.36, "triangle", 0.12);
        break;
      case "gate":
        this.tone(now, 880, 0.12, "square", 0.1);
        this.tone(now + 0.08, 1174, 0.18, "triangle", 0.12);
        break;
      case "tick":
        this.tone(now, 640, 0.08, "triangle", 0.08);
        break;
      case "finish":
        this.chime(now, [523, 659, 784, 1046], 0.09);
        break;
      case "photo":
        this.noiseBurst(now, 0.12, 1800);
        this.tone(now, 1400, 0.08, "square", 0.06);
        break;
      case "draft":
        this.tone(now, 520, 0.1, "sine", 0.05);
        break;
      case "lane":
        this.tone(now, 420, 0.05, "triangle", 0.04);
        break;
    }
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.22;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    return this.ctx;
  }

  private dest(): AudioNode {
    return this.master ?? this.ensure().destination;
  }

  private tone(
    when: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
  ): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.dest());
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private chime(when: number, freqs: number[], step: number): void {
    freqs.forEach((freq, i) => {
      this.tone(when + i * step, freq, 0.16, "triangle", 0.12);
    });
  }

  private whoosh(when: number, from: number, to: number, dur: number): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(to, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.16, when + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.dest());
    osc.start(when);
    osc.stop(when + dur + 0.02);
    this.noiseBurst(when, dur, 1400);
  }

  private noiseBurst(when: number, dur: number, cutoff: number): void {
    const ctx = this.ensure();
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.dest());
    src.start(when);
    src.stop(when + dur + 0.02);
  }

  private bray(when: number): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420, when);
    osc.frequency.exponentialRampToValueAtTime(180, when + 0.18);
    osc.frequency.exponentialRampToValueAtTime(260, when + 0.32);
    osc.frequency.exponentialRampToValueAtTime(140, when + 0.5);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.2, when + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.52);
    osc.connect(g);
    g.connect(this.dest());
    osc.start(when);
    osc.stop(when + 0.55);
    this.tone(when + 0.02, 90, 0.2, "square", 0.08);
  }
}
