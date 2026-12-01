// ===== 音（WebAudio で合成。ファイルなし）=====
// 最初のタップ（Snd.init）で AudioContext を始める。全体の音量を絞り、コンプレッサーを通して割れないようにする。
// 使えない環境では何もしない（落ちない）。
const Snd = {
  ctx: null, master: null, comp: null, noiseBuf: null, windNode: null,
  played: [],   // 検証用：鳴らした音の名前

  init() {
    if (this.ctx) { try { if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (_) {} return true; }
    try {
      const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      const c = new AC();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.2;
      const m = c.createGain(); m.gain.value = CFG.audio.master;
      m.connect(comp); comp.connect(c.destination);
      this.ctx = c; this.master = m; this.comp = comp;
      const len = c.sampleRate, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      return true;
    } catch (_) { this.ctx = null; return false; }
  },

  // ---- 部品 ----
  now() { return this.ctx.currentTime; },
  // 音程が滑る音。gain は 1 つの音の最大の大きさ（peak 以内に収める）
  tone(f0, f1, t0, dur, gain, type) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const pk = Math.min(gain, CFG.audio.peak);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(pk, t0 + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  // ノイズ（フィルターで色をつける）
  noise(type, f0, f1, q, t0, dur, gain) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const pk = Math.min(gain, CFG.audio.peak);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(pk, t0 + Math.min(0.01, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0); s.stop(t0 + dur + 0.02);
  },

  // ---- 音の名前 → 鳴らし方 ----
  // tier：成功の反応の段（0〜3）。高いほど音数が増えて、きらきらが付く
  play(name, tier) {
    this.played.push(name);
    if (!this.ctx) return false;
    try {
      const t = this.now();
      switch (name) {
        case 'drop':   // ぽちゃ
          this.tone(820, 300, t, 0.1, 0.3); this.tone(560, 240, t + 0.07, 0.09, 0.16); break;
        case 'success': {
          const notes = CFG.successNotes[clamp(tier | 0, 0, CFG.successNotes.length - 1)], n = notes.length;
          notes.forEach((f, i) => this.tone(f, f, t + i * 0.075, 0.2 + 0.05 * tier, 0.22 + 0.02 * tier, i % 2 ? 'sine' : 'triangle'));
          if (tier >= 2) this.noise('highpass', 5000, 7000, 1, t + n * 0.075, 0.35, 0.07);          // きらきら
          if (tier >= 3) { this.tone(196, 392, t, 0.5, 0.2, 'sawtooth'); this.tone(1568, 2093, t + n * 0.075, 0.4, 0.14); }
          break;
        }
        case 'pechi':  // おでこ：ぺちっ
          this.noise('bandpass', 1900, 1100, 3, t, 0.05, 0.3); this.tone(320, 110, t, 0.06, 0.2); break;
        case 'sneeze': // 鼻：はっくしょん（息を吸って、はじける）
          this.noise('bandpass', 500, 2600, 2, t, 0.26, 0.12); this.noise('bandpass', 1500, 500, 1.2, t + 0.3, 0.2, 0.3); this.tone(900, 380, t + 0.3, 0.12, 0.12); break;
        case 'peta':   // ほお：ぺたっ
          this.noise('lowpass', 900, 500, 1, t, 0.08, 0.3); this.tone(230, 130, t, 0.09, 0.2); break;
        case 'potata': // 地面：ぽたっ
          this.tone(430, 170, t, 0.12, 0.26); this.tone(260, 170, t + 0.1, 0.1, 0.1); break;
        case 'stageup': // 次の段階へ：短い上がり音
          this.tone(523, 523, t, 0.09, 0.16, 'triangle'); this.tone(784, 784, t + 0.08, 0.14, 0.16, 'triangle'); break;
        default: return false;
      }
      return true;
    } catch (_) { return false; }
  },

  // 結果に合わせた音（地面は、地面に着いたときに鳴らす）
  result(res) {
    if (!res || res.part === 'ground') return;
    this.play(SOUND_OF[res.part], res.part === 'eye' ? CFG.reactTier[res.stage] : 0);
  },

  // ---- 落下中の風切り音（高い段階ほど大きく、落ちるほど強く）----
  windStart() {
    if (!this.ctx || this.windNode) return;
    try {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.value = 500; g.gain.value = 0.0001;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
      this.windNode = { s, f, g };
    } catch (_) { this.windNode = null; }
  },
  // k：0〜1（段階と落ちた割合で決める）
  windSet(k) {
    const w = this.windNode; if (!w) return;
    try { const t = this.now(); w.g.gain.setTargetAtTime(Math.min(0.18, 0.015 + 0.16 * k * k), t, 0.05); w.f.frequency.setTargetAtTime(350 + 2200 * k, t, 0.05); } catch (_) {}
  },
  windStop() {
    const w = this.windNode; if (!w) return;
    this.windNode = null;
    try { const t = this.now(); w.g.gain.setTargetAtTime(0.0001, t, 0.04); w.s.stop(t + 0.3); } catch (_) {}
  },
};
// 風切り音の大きさ 0〜1：高い段階ほど強く、落ちるほど強くなる
function windLevel(stage, p) { return clamp((0.25 + 0.75 * stage / LAST) * (0.3 + 0.7 * p), 0, 1); }
