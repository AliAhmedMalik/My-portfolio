/**
 * All sound is played live with the Web Audio API: no audio files, no
 * licences. The two carols are traditional and in the public domain.
 */
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n) => {
  const [, p, o] = n.match(/^([A-G]#?)(\d)$/);
  return NOTE[p] + (Number(o) + 1) * 12;
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const parse = (s) => s.trim().split(/[\s|]+/).map((t) => {
  const [n, b] = t.split(':');
  return { n: n === '-' ? null : midi(n), b: Number(b) };
});

const SONGS = [
  {
    bpm: 76, // Silent Night (Gruber, 1818)
    melody: parse(`
      G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
      A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
      D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | -:3`),
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' '),
  },
  {
    bpm: 104, // We Wish You a Merry Christmas (English traditional)
    melody: parse(`
      -:2 D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 |
      G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3 | -:3`),
    chords: 'G G C A D B Em D G G D A D G D D G G'.split(' '),
  },
];
const CHORDS = {
  C: ['C3', 'G3', 'E4'], G: ['G2', 'D3', 'B3'], F: ['F2', 'C3', 'A3'], A: ['A2', 'E3', 'C#4'],
  D: ['D3', 'A3', 'F#4'], B: ['B2', 'F#3', 'D#4'], Em: ['E3', 'B3', 'G4'],
};
for (const k of Object.keys(CHORDS)) CHORDS[k] = CHORDS[k].map(midi);

export class Sound {
  constructor() {
    this.on = true;
  }

  /** Must be called from a click, or browsers keep it silent. */
  start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    ctx.resume();
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);

    // a snowy, hall-like echo
    const len = ctx.sampleRate * 3;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.master);

    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.music.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 4);
    this.music.connect(this.master);
    this.music.connect(this.reverb);
    this.fx = ctx.createGain();
    this.fx.gain.value = 0.7;
    this.fx.connect(this.master);
    this.fx.connect(this.reverb);

    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = n.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = n;

    this.song = 0;
    this.cue(ctx.currentTime + 0.8);
    this.timer = setInterval(() => this.schedule(), 200);
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
  }

  toggle() {
    this.on = !this.on;
    if (this.ctx) {
      this.ctx.resume();
      this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.12);
    }
    return this.on;
  }

  /** Lay one whole song out as a queue of timed notes. */
  cue(t0) {
    const s = SONGS[this.song % SONGS.length];
    this.song += 1;
    const beat = 60 / s.bpm;
    this.queue = [];
    let t = t0;
    for (const { n, b } of s.melody) {
      if (n) this.queue.push({ t, f: () => (at) => {
        this.bell(hz(n + 12), at, 0.2, 2.6, this.music);
        this.bell(hz(n), at, 0.13, 2, this.music);
      } });
      t += b * beat;
    }
    s.chords.forEach((c, i) => {
      const at0 = t0 + i * 3 * beat;
      const [r, f, th] = CHORDS[c];
      this.queue.push({ t: at0, f: () => (at) => [r, f, th].forEach((m) => this.pad(hz(m), at, beat * 3)) });
      [r + 12, f + 12, th + 12].forEach((m, k) => this.queue.push({ t: at0 + k * beat, f: () => (at) => this.bell(hz(m), at, 0.045, 1.5, this.music) }));
    });
    this.queue.sort((a, b) => a.t - b.t);
    this.end = t;
  }

  schedule() {
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    while (this.queue.length && this.queue[0].t < now + 0.6) {
      const e = this.queue.shift();
      if (e.t > now - 0.1) e.f()(Math.max(now, e.t));
    }
    if (!this.queue.length) this.cue(Math.max(this.end, now) + 1.5);
  }

  env(t, peak, attack, dur, out) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return g;
  }

  osc(type, f, t, dur, out) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  /** Music-box tine: a sine with two bright partials that die away faster. */
  bell(f, t, v, dur, out) {
    this.osc('sine', f, t, dur, this.env(t, v, 0.004, dur, out));
    this.osc('sine', f * 3.01, t, dur * 0.4, this.env(t, v * 0.22, 0.003, dur * 0.4, out));
    this.osc('sine', f * 5.42, t, dur * 0.16, this.env(t, v * 0.1, 0.002, dur * 0.16, out));
  }

  pad(f, t, dur) {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 760;
    lp.connect(this.env(t, 0.05, dur * 0.35, dur * 1.35, this.music));
    this.osc('sawtooth', f * 0.998, t, dur * 1.35, lp);
    this.osc('sawtooth', f * 1.003, t, dur * 1.35, lp);
  }

  hiss(t, dur, v, f0, f1, type = 'bandpass', attack = 0.02) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(f).connect(this.env(t, v, attack, dur, this.fx));
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  play(name, power = 1) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const run = (notes, gap, v, dur = 1.6) => notes.forEach((n, i) => this.bell(hz(n), t + i * gap, v, dur, this.fx));
    switch (name) {
      case 'tick': run([84], 0, 0.16, 1.4); break;
      case 'click': run([79, 86], 0.05, 0.14, 0.9); break;
      case 'whoosh': this.hiss(t, 1.5, 0.35, 300, 4200, 'bandpass', 0.7); break;
      case 'streak': this.hiss(t, 0.8, 0.2, 5200, 900, 'bandpass', 0.3); run([96, 93, 89, 84], 0.06, 0.07); break;
      case 'blast': this.thump(t, 0.7); run([60, 67, 72, 76, 79, 84, 88, 91], 0.05, 0.12, 3); break;
      case 'gift': this.thump(t, 0.25); this.hiss(t, 0.35, 0.2, 2500, 700); run([67, 72, 76, 79, 84, 88], 0.07, 0.14, 2); break;
      case 'ornament': { const s = [72, 74, 76, 79, 81, 84]; const k = Math.floor(Math.random() * 4); run([s[k], s[k + 2]], 0.08, 0.17, 2.2); break; }
      case 'star': run([72, 76, 79, 83, 86, 91, 95], 0.1, 0.13, 3.4); break;
      case 'wish': run([64, 67, 72, 74, 79], 0.22, 0.12, 2.6); break;
      case 'launch':
        if (t - (this.lastLaunch || 0) > 0.35) { this.lastLaunch = t; this.hiss(t, 0.9, 0.025, 700, 2600, 'bandpass', 0.4); }
        break;
      case 'boom':
        if (t - (this.lastBoom || 0) > 0.12) {
          this.lastBoom = t;
          this.thump(t, 0.32 * power);
          for (let i = 0; i < 9; i++) this.hiss(t + 0.15 + Math.random() * 0.9, 0.05, 0.05, 3500 + Math.random() * 3000, 2500);
        }
        break;
      default:
    }
  }

  thump(t, v) {
    const o = this.osc('sine', 110, t, 0.9, this.env(t, v, 0.006, 0.9, this.fx));
    o.frequency.exponentialRampToValueAtTime(34, t + 0.5);
    this.hiss(t, 1.1, v * 0.7, 900, 90, 'lowpass', 0.006);
  }
}
