/**
 * Phase 23 studio sound, synthesised with the Web Audio API (no audio files):
 * an EV motor hum and inverter whine that follow speed and throttle, wind noise at
 * speed, door latch/thump sounds and hazard-indicator ticks. Created only after the
 * user switches sound on (browsers require a gesture). Illustrative sound design.
 */

type Ctx = AudioContext;

function noiseBuffer(ctx: Ctx, seconds = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export class StudioAudio {
  private ctx: Ctx;
  private master: GainNode;
  private hum: GainNode;
  private humOsc: OscillatorNode;
  private humOsc2: OscillatorNode;
  private humFilter: BiquadFilterNode;
  private whine: GainNode;
  private whineOsc: OscillatorNode;
  private wind: GainNode;
  private windFilter: BiquadFilterNode;
  private noise: AudioBuffer;
  private tickTimer: number | null = null;
  private skid: GainNode;
  private parkTimer: number | null = null;
  private parkGap = 99;

  constructor(volume: number) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = volume;
    this.master.connect(c.destination);
    this.noise = noiseBuffer(c);

    this.humFilter = c.createBiquadFilter();
    this.humFilter.type = "lowpass"; this.humFilter.frequency.value = 320;
    this.hum = c.createGain(); this.hum.gain.value = 0;
    this.humOsc = c.createOscillator(); this.humOsc.type = "sine"; this.humOsc.frequency.value = 55;
    this.humOsc2 = c.createOscillator(); this.humOsc2.type = "sawtooth"; this.humOsc2.frequency.value = 110;
    const h2 = c.createGain(); h2.gain.value = 0.25;
    this.humOsc.connect(this.humFilter); this.humOsc2.connect(h2).connect(this.humFilter);
    this.humFilter.connect(this.hum).connect(this.master);

    this.whine = c.createGain(); this.whine.gain.value = 0;
    this.whineOsc = c.createOscillator(); this.whineOsc.type = "sine"; this.whineOsc.frequency.value = 600;
    this.whineOsc.connect(this.whine).connect(this.master);

    const windSrc = c.createBufferSource(); windSrc.buffer = this.noise; windSrc.loop = true;
    this.windFilter = c.createBiquadFilter(); this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.wind = c.createGain(); this.wind.gain.value = 0;
    windSrc.connect(this.windFilter).connect(this.wind).connect(this.master);

    // Tyre squeal: band-passed noise with a slight tonal edge, faded by the skid amount.
    const sq = c.createBufferSource(); sq.buffer = this.noise; sq.loop = true;
    const sqf = c.createBiquadFilter(); sqf.type = "bandpass"; sqf.frequency.value = 1700; sqf.Q.value = 6;
    this.skid = c.createGain(); this.skid.gain.value = 0;
    sq.connect(sqf).connect(this.skid).connect(this.master);
    sq.start();

    this.humOsc.start(); this.humOsc2.start(); this.whineOsc.start(); windSrc.start();
  }

  resume() { return this.ctx.resume(); }

  setVolume(v: number) { this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.05); }

  /** speed in m/s (absolute), throttle 0…1, driving = motor sound on. */
  update(speed: number, throttle: number, driving: boolean) {
    const t = this.ctx.currentTime, s = Math.min(1, speed / 45);
    this.humOsc.frequency.setTargetAtTime(48 + speed * 5.5, t, 0.08);
    this.humOsc2.frequency.setTargetAtTime((48 + speed * 5.5) * 2.01, t, 0.08);
    this.humFilter.frequency.setTargetAtTime(260 + speed * 38 + throttle * 300, t, 0.1);
    this.hum.gain.setTargetAtTime(driving ? 0.035 + throttle * 0.07 + s * 0.05 : 0, t, 0.12);
    this.whineOsc.frequency.setTargetAtTime(520 + speed * 42, t, 0.08);
    this.whine.gain.setTargetAtTime(driving ? 0.006 + s * 0.014 * (0.5 + throttle) : 0, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(500 + speed * 25, t, 0.2);
    this.wind.gain.setTargetAtTime(driving ? s * s * 0.09 : 0, t, 0.25);
  }

  private burst(freq: number, type: BiquadFilterType, dur: number, peak: number, at = 0) {
    const c = this.ctx, t = c.currentTime + at;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }

  private thump(at = 0) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = c.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.25);
    this.burst(420, "lowpass", 0.14, 0.25, at);
  }

  /** Parking-sensor beeps: faster as the gap closes, continuous under 0.4 m; null = off. */
  setPark(gap: number | null) {
    this.parkGap = gap ?? 99;
    if (gap === null || gap >= 2.5) { if (this.parkTimer !== null) { window.clearTimeout(this.parkTimer); this.parkTimer = null; } return; }
    if (this.parkTimer !== null) return;
    const beep = () => {
      const g = this.parkGap;
      if (g >= 2.5) { this.parkTimer = null; return; }
      const c = this.ctx, t = c.currentTime, len = g < 0.4 ? 0.2 : 0.07;
      const o = c.createOscillator(); o.type = "sine"; o.frequency.value = 1320;
      const v = c.createGain(); v.gain.setValueAtTime(0.06, t); v.gain.setTargetAtTime(0, t + len, 0.01);
      o.connect(v).connect(this.master); o.start(t); o.stop(t + len + 0.05);
      this.parkTimer = window.setTimeout(beep, g < 0.4 ? 200 : 120 + g * 260);
    };
    beep();
  }

  /** Tyre squeal level, 0…1. */
  setSkid(amount: number) { this.skid.gain.setTargetAtTime(Math.max(0, Math.min(1, amount)) * 0.16, this.ctx.currentTime, 0.06); }

  doorOpen() { this.burst(2200, "bandpass", 0.05, 0.18); this.burst(900, "bandpass", 0.08, 0.08, 0.04); }
  doorClose() { this.thump(); this.burst(2600, "bandpass", 0.03, 0.08, 0.01); }

  private tick() {
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = "square"; o.frequency.value = 1750;
    const g = c.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.03);
  }

  /** Hazard/indicator relay ticks, in time with the lamps (2.6 Hz toggle). */
  setHazards(on: boolean) {
    if (this.tickTimer !== null) { window.clearInterval(this.tickTimer); this.tickTimer = null; }
    if (on) { this.tick(); this.tickTimer = window.setInterval(() => this.tick(), 385); }
  }

  dispose() {
    this.setHazards(false);
    this.setPark(null);
    void this.ctx.close();
  }
}
