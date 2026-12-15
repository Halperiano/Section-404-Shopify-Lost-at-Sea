
/**
 * Soft water: synthesized sound system.
 * Individual sound switches are available in SOUND_TEST below.
 */

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * SOUND TEST
 *
 * true  = sound enabled
 * false = sound disabled
 *
 * Disable one at a time to identify the sound.
 */
const SOUND_TEST = {
  waves: false,       // Automatic water swells against the glass
  hush: false,        // Continuous ambient tank noise
  slosh: false,       // Water movement based on physics

  trickle: true,     // Automatic small liquid drops
  wind: true,        // Winter wind
  splash: true,      // Splash interaction sounds
  knock: true,       // Water hitting the glass
  bubbles: true,     // Bubble sounds
  iceCracks: true,   // Ice cracking
  iceShatter: true,  // Ice breaking
  iceTicks: true,    // Small ice formation ticks
};

export class SoftWater {
  ctx: BaseAudioContext | null = null;

  private master!: GainNode;
  private out!: DynamicsCompressorNode;
  private verbIn!: GainNode;
  private white!: AudioBuffer;
  private pink!: AudioBuffer;
  private waveEnv!: GainNode;
  private waveFilter!: BiquadFilterNode;
  private hushGain!: GainNode;
  private sloshGain!: GainNode;
  private sloshFilter!: BiquadFilterNode;

  private nextWave = 0;
  private nextPlink = 0;
  private lastSplash = 0;
  private lastBubble = 0;
  private lastKnock = 0;
  private lastCrack = -1;

  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private nextGust = 0;
  private life = 0;

  /** How frozen the water is, 0..1 */
  ice = 0;

  /** How far the scene has turned to winter, 0..1 */
  winter = 0;

  muted = false;
  hardMuted: boolean;

  /** Overall level */
  level = 1.15;

  constructor(hardMuted: boolean) {
    this.hardMuted = hardMuted;
    this.muted = hardMuted;
  }

  /** Call from a user gesture */
  unlock() {
    if (this.hardMuted) return;

    if (this.ctx) {
      if (
        this.ctx instanceof AudioContext &&
        this.ctx.state !== 'running' &&
        !this.muted
      ) {
        void this.ctx.resume();
      }
      return;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as {
        webkitAudioContext: typeof AudioContext;
      }).webkitAudioContext;

    if (!Ctx) return;

    const ctx = new Ctx();
    this.build(ctx);

    if (ctx.state !== 'running') void ctx.resume();
  }

  build(ctx: BaseAudioContext) {
    this.ctx = ctx;

    const sr = ctx.sampleRate;

    this.white = ctx.createBuffer(1, sr * 2, sr);

    const w = this.white.getChannelData(0);

    for (let i = 0; i < w.length; i++) {
      w[i] = Math.random() * 2 - 1;
    }

    // Pink noise (Paul Kellet's filter)
    this.pink = ctx.createBuffer(2, sr * 4, sr);

    for (let c = 0; c < 2; c++) {
      const d = this.pink.getChannelData(c);

      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      let peak = 0;

      for (let i = 0; i < d.length; i++) {
        const x = Math.random() * 2 - 1;

        b0 = 0.99886 * b0 + x * 0.0555179;
        b1 = 0.99332 * b1 + x * 0.0750759;
        b2 = 0.969 * b2 + x * 0.153852;
        b3 = 0.8665 * b3 + x * 0.3104856;
        b4 = 0.55 * b4 + x * 0.532952;
        b5 = -0.7616 * b5 - x * 0.016898;

        d[i] =
          b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362;

        b6 = x * 0.115926;
        peak = Math.max(peak, Math.abs(d[i]));
      }

      for (let i = 0; i < d.length; i++) {
        d[i] /= peak;
      }
    }

    this.out = ctx.createDynamicsCompressor();
    this.out.threshold.value = -16;
    this.out.knee.value = 10;
    this.out.ratio.value = 3;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.level;

    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 4200;
    warm.Q.value = 0.5;

    this.out.connect(warm).connect(this.master).connect(ctx.destination);

    // Reverb
    const verb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, sr * 1.8, sr);

    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);

      for (let i = 0; i < d.length; i++) {
        d[i] =
          (Math.random() * 2 - 1) *
          Math.pow(1 - i / d.length, 3.2) *
          0.5;
      }
    }

    verb.buffer = ir;

    const verbHp = ctx.createBiquadFilter();
    verbHp.type = 'highpass';
    verbHp.frequency.value = 250;

    this.verbIn = ctx.createGain();
    this.verbIn.gain.value = 0.28;

    const verbLp = ctx.createBiquadFilter();
    verbLp.type = 'lowpass';
    verbLp.frequency.value = 2600;

    this.verbIn
      .connect(verb)
      .connect(verbHp)
      .connect(verbLp)
      .connect(this.out);

    const loop = (buf: AudioBuffer, rate = 1) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = rate;
      src.start(0, rand(0, 3));
      return src;
    };

    const hp = (f: number) => {
      const n = ctx.createBiquadFilter();
      n.type = 'highpass';
      n.frequency.value = f;
      return n;
    };

    // WAVES
    this.waveFilter = ctx.createBiquadFilter();
    this.waveFilter.type = 'lowpass';
    this.waveFilter.frequency.value = 760;
    this.waveFilter.Q.value = 0.45;

    const waveShelf = ctx.createBiquadFilter();
    waveShelf.type = 'highshelf';
    waveShelf.frequency.value = 3000;
    waveShelf.gain.value = -11;

    this.waveEnv = ctx.createGain();
    this.waveEnv.gain.value = 0.0001;

    loop(this.pink)
      .connect(hp(260))
      .connect(this.waveFilter)
      .connect(waveShelf)
      .connect(this.waveEnv)
      .connect(this.out);

    this.waveEnv.connect(this.verbIn);

    // HUSH
    const hushLp = ctx.createBiquadFilter();
    hushLp.type = 'lowpass';
    hushLp.frequency.value = 900;

    this.hushGain = ctx.createGain();
    this.hushGain.gain.value = 0;

    loop(this.pink, 0.8)
      .connect(hp(220))
      .connect(hushLp)
      .connect(this.hushGain)
      .connect(this.out);

    // SLOSH
    this.sloshFilter = ctx.createBiquadFilter();
    this.sloshFilter.type = 'bandpass';
    this.sloshFilter.frequency.value = 600;
    this.sloshFilter.Q.value = 0.5;

    this.sloshGain = ctx.createGain();
    this.sloshGain.gain.value = 0;

    loop(this.pink, 1.15)
      .connect(hp(240))
      .connect(this.sloshFilter)
      .connect(this.sloshGain)
      .connect(this.out);

    this.sloshGain.connect(this.verbIn);

    // WIND
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 520;
    this.windFilter.Q.value = 0.6;

    const windLp = ctx.createBiquadFilter();
    windLp.type = 'lowpass';
    windLp.frequency.value = 1500;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;

    loop(this.pink, 0.6)
      .connect(hp(200))
      .connect(this.windFilter)
      .connect(windLp)
      .connect(this.windGain)
      .connect(this.out);

    this.windGain.connect(this.verbIn);

    if (!this.muted) this.fadeIn();

    this.nextWave = ctx.currentTime + 0.4;
    this.nextPlink = ctx.currentTime + 0.6;
  }

  private fadeIn() {
    const ctx = this.ctx!;
    const t = ctx.currentTime;

    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(0.0001, t);
    this.master.gain.exponentialRampToValueAtTime(
      this.level,
      t + 1.2
    );
  }

  /** Sound button */
  setMuted(m: boolean) {
    this.muted = m;

    if (!m) {
      this.hardMuted = false;
      this.unlock();
    }

    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(
      m ? 0 : this.level,
      t,
      0.12
    );

    if (
      !m &&
      this.ctx instanceof AudioContext &&
      this.ctx.state !== 'running'
    ) {
      void this.ctx.resume();
    }
  }

  /** One swell of water against the glass */
  wave(when: number, strength: number) {
    if (!SOUND_TEST.waves) return;
    if (!this.ctx) return;

    const g = this.waveEnv.gain;
    const peak = 0.5 * strength + 0.06;
    const rise = rand(0.7, 1.1);

    g.cancelScheduledValues(when);
    g.setValueAtTime(Math.max(0.0001, g.value), when);
    g.linearRampToValueAtTime(peak, when + rise);
    g.setTargetAtTime(
      0.03 + 0.05 * strength,
      when + rise,
      rand(0.6, 0.9)
    );

    const f = this.waveFilter.frequency;

    f.cancelScheduledValues(when);
    f.setValueAtTime(rand(560, 680), when);
    f.linearRampToValueAtTime(rand(900, 1150), when + rise);
    f.setTargetAtTime(680, when + rise, 0.6);
  }

  private burst(
    dur: number,
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    gain: number,
    verb = 0.4,
    when = 0
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;

    const src = ctx.createBufferSource();
    src.buffer = this.white;

    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(
      Math.max(40, f1),
      t + dur
    );

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(
      gain,
      t + Math.min(0.05, dur * 0.25)
    );
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f).connect(g).connect(this.out);

    if (verb > 0) {
      const v = this.ctx!.createGain();
      v.gain.value = verb;
      g.connect(v).connect(this.verbIn);
    }

    src.start(t, rand(0, 1.5));
    src.stop(t + dur + 0.05);
  }

  /** Small liquid plink */
  plink(when: number, gain: number, f0 = rand(420, 900)) {
    if (!this.ctx) return;

    const ctx = this.ctx;
    const t = when;

    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(
      f0 * rand(1.3, 1.75),
      t + rand(0.06, 0.1)
    );

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.014);
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      t + rand(0.11, 0.18)
    );

    const pan = ctx.createStereoPanner();
    pan.pan.value = rand(-0.6, 0.6);

    o.connect(g).connect(pan).connect(this.out);

    const v = ctx.createGain();
    v.gain.value = 0.6;
    g.connect(v).connect(this.verbIn);

    o.start(t);
    o.stop(t + 0.2);
  }

  /** Splash interaction */
  splash(size: number, speed: number) {
    if (!SOUND_TEST.splash) return;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    if (now - this.lastSplash < 0.12) return;
    this.lastSplash = now;

    const k = Math.min(
      1,
      (speed / 2000) * (0.6 + size / 400)
    );

    if (k < 0.04) return;

    this.burst(
      0.5 + k * 0.6,
      'lowpass',
      3400,
      500,
      0.5,
      0.3 * k + 0.05,
      0.5
    );

    this.burst(
      0.2,
      'bandpass',
      1300,
      700,
      1.0,
      0.14 * k,
      0.3
    );

    const f = 640 - Math.min(320, size);
    const ctx = this.ctx;

    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, now);
    o.frequency.exponentialRampToValueAtTime(
      f * 0.45,
      now + 0.2
    );

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(
      0.22 * k + 0.03,
      now + 0.01
    );
    g.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.25
    );

    o.connect(g).connect(this.out);
    o.start(now);
    o.stop(now + 0.3);

    if (SOUND_TEST.splash) {
      for (let i = 0; i < 4 + k * 8; i++) {
        this.plink(
          now + rand(0.1, 0.7),
          0.05 * k + 0.01
        );
      }
    }

    this.wave(now + 0.05, Math.min(1, 0.5 + k));
  }

  /** Water meeting the glass */
  knock(intensity: number) {
    if (!SOUND_TEST.knock) return;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    if (now - this.lastKnock < 0.45) return;
    this.lastKnock = now;

    const k = Math.min(1, intensity);

    this.burst(
      1.0 + k * 0.6,
      'lowpass',
      2000 + k * 1100,
      450,
      0.5,
      0.2 * k + 0.05,
      0.6
    );

    this.wave(now, Math.min(1, 0.4 + k));
  }

  /** Bubble sound */
  bubble() {
    if (!SOUND_TEST.bubbles) return;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    if (now - this.lastBubble < 0.12) return;
    this.lastBubble = now;

    this.plink(now, rand(0.03, 0.06));
  }

  /** Ice cracking */
  crack(strength: number) {
    if (!SOUND_TEST.iceCracks) return;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    if (now - this.lastCrack < 0.05) return;
    this.lastCrack = now;

    const k = Math.min(1, Math.max(0.1, strength));

    this.burst(
      0.04 + 0.05 * k,
      'highpass',
      2600,
      1700,
      0.7,
      0.22 * k + 0.04,
      0.35
    );

    this.burst(
      0.16 + 0.1 * k,
      'bandpass',
      1500,
      800,
      2.2,
      0.1 * k,
      0.45
    );

    const ctx = this.ctx;

    for (let i = 0; i < 2 + Math.round(3 * k); i++) {
      const t = now + rand(0, 0.07 + 0.08 * k);
      const f = rand(1500, 3800);

      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(
        f * rand(0.78, 0.9),
        t + 0.25
      );

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(
        rand(0.025, 0.06) * k + 0.01,
        t + 0.004
      );
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + rand(0.12, 0.32)
      );

      const pan = ctx.createStereoPanner();
      pan.pan.value = rand(-0.7, 0.7);

      o.connect(g).connect(pan).connect(this.out);

      const v = ctx.createGain();
      v.gain.value = 0.5;
      g.connect(v).connect(this.verbIn);

      o.start(t);
      o.stop(t + 0.36);
    }

    if (k > 0.6) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(240, now);
      o.frequency.exponentialRampToValueAtTime(
        110,
        now + 0.18
      );

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(
        0.16 * k,
        now + 0.006
      );
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        now + 0.22
      );

      o.connect(g).connect(this.out);
      o.start(now);
      o.stop(now + 0.25);
    }
  }

  /** Ice sheet shatters */
  shatter() {
    if (!SOUND_TEST.iceShatter) return;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    this.lastCrack = -1;
    this.crack(1);

    this.burst(
      0.9,
      'lowpass',
      5200,
      900,
      0.5,
      0.26,
      0.6
    );

    this.burst(
      0.35,
      'bandpass',
      2400,
      1300,
      1.4,
      0.12,
      0.5,
      0.06
    );

    for (let i = 0; i < 14; i++) {
      this.plink(
        now + rand(0.08, 1.1),
        rand(0.015, 0.035),
        rand(1900, 3600)
      );
    }
  }

  /** Ice formation tick */
  tick() {
    if (!SOUND_TEST.iceTicks) return;
    if (!this.ctx) return;

    this.plink(
      this.ctx.currentTime + 0.01,
      rand(0.008, 0.016),
      rand(2600, 4200)
    );
  }

  /**
   * energy: mean particle speed (px/s)
   * surface: how lively the surface is (0..1)
   */
  update(dt: number, energy: number, surface: number) {
    if (!this.ctx) return;

    const ctx = this.ctx;
    const t = ctx.currentTime;

    const liquid =
      1 - Math.min(1, Math.max(0, this.ice));

    this.life +=
      (Math.min(1, surface) - this.life) *
      Math.min(1, dt * 2);

    const e = Math.min(1, energy / 650);

    // AUTOMATIC WAVES
    if (t >= this.nextWave) {
      if (SOUND_TEST.waves && liquid > 0.05) {
        this.wave(
          t + 0.02,
          Math.min(
            1,
            0.42 +
              0.4 * this.life +
              0.3 * e +
              rand(-0.1, 0.1)
          ) * liquid
        );
      }

      this.nextWave =
        t +
        rand(2.2, 3.6) *
          (1 - 0.3 * Math.max(this.life, e));
    }

    // AUTOMATIC TRICKLE
    if (t >= this.nextPlink) {
      const n = Math.random() < 0.3 ? 2 : 1;

      if (
        SOUND_TEST.trickle &&
        Math.random() < liquid
      ) {
        for (let i = 0; i < n; i++) {
          this.plink(
            t + 0.02 + i * rand(0.06, 0.16),
            rand(0.018, 0.038) *
              (0.7 + 0.6 * this.life)
          );
        }
      }

      this.nextPlink =
        t + rand(0.5, 1.5) /
          (0.8 + this.life + e);
    }

    // AMBIENT HUSH
    this.hushGain.gain.setTargetAtTime(
      SOUND_TEST.hush
        ? 0.07 * (0.5 + 0.5 * liquid)
        : 0,
      t,
      0.6
    );

    // SLOSH
    this.sloshGain.gain.setTargetAtTime(
      SOUND_TEST.slosh
        ? Math.min(0.7, e * e * 0.95) * liquid
        : 0,
      t,
      0.15
    );

    this.sloshFilter.frequency.setTargetAtTime(
      380 + e * 900,
      t,
      0.18
    );

    // WINTER WIND
    if (t >= this.nextGust) {
      this.nextGust = t + rand(1.8, 4.5);

      const gust = rand(0.45, 1);

      this.windGain.gain.setTargetAtTime(
        SOUND_TEST.wind
          ? 0.06 * this.winter * gust
          : 0,
        t,
        rand(0.8, 1.6)
      );

      this.windFilter.frequency.setTargetAtTime(
        rand(380, 760) * (0.8 + 0.4 * gust),
        t,
        1.2
      );
    }

    if (
      !SOUND_TEST.wind ||
      this.winter <= 0.001
    ) {
      this.windGain.gain.setTargetAtTime(
        0,
        t,
        0.4
      );
    }
  }

  /** Silent self-test: render offline and report levels */
  static async selfTest() {
    const sr = 44100;

    const measure = (
      buf: AudioBuffer,
      from: number,
      to: number
    ) => {
      const d = buf.getChannelData(0);

      const a = Math.floor(from * sr);
      const b = Math.min(
        d.length,
        Math.floor(to * sr)
      );

      let sum = 0;
      let peak = 0;
      let bad = 0;

      const rc = 1 / (2 * Math.PI * 300);
      const al = rc / (rc + 1 / sr);

      let y = 0;
      let xp = 0;
      let hsum = 0;

      const rc2 = 1 / (2 * Math.PI * 2000);
      const al2 = rc2 / (rc2 + 1 / sr);

      let y2 = 0;
      let bsum = 0;

      for (let i = a; i < b; i++) {
        const x = d[i];

        if (!Number.isFinite(x)) bad++;

        sum += x * x;
        peak = Math.max(peak, Math.abs(x));

        y = al * (y + x - xp);
        y2 = al2 * (y2 + x - xp);

        xp = x;

        hsum += y * y;
        bsum += y2 * y2;
      }

      const n = Math.max(1, b - a);

      const db = (v: number) =>
        +(
          20 * Math.log10(Math.max(1e-9, v))
        ).toFixed(1);

      return {
        rmsDb: db(Math.sqrt(sum / n)),
        peakDb: db(peak),
        audibleRmsDb: db(Math.sqrt(hsum / n)),
        brightPct: +(
          (100 * bsum) /
          Math.max(1e-12, sum)
        ).toFixed(1),
        nonFinite: bad,
      };
    };

    // 1) Idle bed
    const off1 = new OfflineAudioContext(
      2,
      sr * 5,
      sr
    );

    const a = new SoftWater(false);
    a.build(off1);
    a.update(0.016, 120, 0.3);

    for (const t of [0.3, 1.9, 3.4]) {
      a.wave(t, 0.7);
    }

    for (let t = 0.5; t < 5; t += 0.9) {
      a.plink(t, 0.03);
    }

    const bed = await off1.startRendering();

    // 2) Shake and splash
    const off2 = new OfflineAudioContext(
      2,
      sr * 3,
      sr
    );

    const b = new SoftWater(false);
    b.build(off2);
    b.update(0.016, 700, 1);
    b.wave(0.2, 1);
    b.splash(260, 2000);
    b.knock(0.8);

    const shake = await off2.startRendering();

    // 3) Winter
    const off3 = new OfflineAudioContext(
      2,
      sr * 3,
      sr
    );

    const c = new SoftWater(false);
    c.build(off3);
    c.winter = 1;
    c.ice = 1;
    c.update(0.016, 0, 0);
    c.crack(0.4);
    c.crack(1);
    c.shatter();

    const ice = await off3.startRendering();

    return {
      idle: measure(bed, 1, 5),
      shakeAndSplash: measure(shake, 0, 3),
      ice: measure(ice, 0, 3),
    };
  }
}
