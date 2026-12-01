// ===== ゲームのロジック（画面を使わない）=====
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LAST = CFG.levels.length - 1;

// 風（正が右向き）。t は秒
function windAt(t, lv) {
  return lv.windAmp * (0.75 * Math.sin(CFG.windW1 * t + CFG.windP1) + 0.25 * Math.sin(CFG.windW2 * t + CFG.windP2));
}
// 下の人の目の中心の横位置（sin 波の組み合わせでふらつく）
function faceXAt(t, lv) {
  return CFG.faceBase + lv.swayA1 * Math.sin(lv.swayW1 * t + CFG.swayP1) + lv.swayA2 * Math.sin(lv.swayW2 * t + CFG.swayP2);
}
// 目の中心の横の速さ（単位/秒）。足取りの見た目に使う
function faceVelAt(t, lv) {
  return lv.swayA1 * lv.swayW1 * Math.cos(lv.swayW1 * t + CFG.swayP1) + lv.swayA2 * lv.swayW2 * Math.cos(lv.swayW2 * t + CFG.swayP2);
}
// 向きを変える一瞬（ほぼ止まる）の踏ん張り 0〜1
function braceAt(t, lv) { return clamp(1 - Math.abs(faceVelAt(t, lv)) / CFG.braceV, 0, 1); }
// 足取り：動いた距離に合わせて、左右の足が交互に上がる（速いほど高く・細かく）。止まれば足は地面につく
function stepOf(t, lv) {
  const v = faceVelAt(t, lv), mv = clamp(Math.abs(v) / CFG.stepV, 0, 1), s = Math.sin(Math.PI * faceXAt(t, lv) / CFG.stride);
  return { v, mv, l: Math.max(0, s) * CFG.stepAmp * mv, r: Math.max(0, -s) * CFG.stepAmp * mv, brace: braceAt(t, lv) };
}
// 「オーライ」の吹き出し 0〜1（狙う画面が始まってからの秒数 ts で、ときどき出る）
function oraiAt(ts) {
  const k = ts - CFG.oraiFirst;
  if (k < 0) return 0;
  const ph = k % CFG.oraiEvery;
  if (ph >= CFG.oraiShow) return 0;
  return Math.min(1, ph / 0.15, (CFG.oraiShow - ph) / 0.25);
}
// 目の中心からの横の距離 → 当たった場所（顔の外は地面）
function partAt(rel) {
  for (const p of CFG.faceParts) if (rel >= p.from && rel < p.to) return p.id;
  return 'ground';
}

// ---- 滴 ----
// 滴を 1 刻み進める（画面のゲームと検証で同じ式を使う）
function stepDrop(d, t, lv) {
  d.vy += lv.gravity * CFG.h;
  d.vx += windAt(t, lv) * lv.windAccel * CFG.h;
  d.px = d.x; d.py = d.y;
  d.x += d.vx * CFG.h; d.y += d.vy * CFG.h;
}
// 時刻 t0 に横位置 x0 で離したら、顔の高さのどこに来るか（検証と、狙いの計算用）
function simulateDrop(x0, t0, lv) {
  const d = { x: x0, y: lv.dropY0, vx: 0, vy: 0, px: x0, py: lv.dropY0 };
  let t = t0;
  for (let i = 0; i < 120 * 30; i++) {
    stepDrop(d, t, lv);
    if (d.y >= CFG.faceY) {
      const f = (CFG.faceY - d.py) / (d.y - d.py);
      const tc = t + f * CFG.h;
      return { x: d.px + (d.x - d.px) * f, t: tc, fall: tc - t0 };
    }
    t += CFG.h;
  }
  return null;
}

// ---- カメラ（高い段階）。p は落ちた割合 0〜1 ----
// q：下の人の場面が上がってくる割合 / e：そのなめらかな進み / zoom：顔のアップ / scroll：落ち始めに上の場面が上へ流れる割合
function camFor(p) {
  p = clamp(p, 0, 1);
  const q = clamp((p - CFG.camA) / (1 - CFG.camA), 0, 1);
  const e = 1 - Math.pow(1 - q, 2.4);
  const s = clamp(p / CFG.camA, 0, 1);
  return { q, e, zoom: 1 + (CFG.zoomMax - 1) * e, scroll: s * s * (3 - 2 * s) };
}

// 距離の表示（落下中の「あと◯◯」）
function fmtDist(m) {
  if (m < 1000) return Math.max(0, Math.ceil(m)) + 'm';
  const km = m / 1000;
  if (km < 100) return km.toFixed(1).replace(/\.0$/, '') + 'km';
  return Math.round(km).toLocaleString('en-US') + 'km';
}

// ---- 反応・音・見た目 ----
// 成功の反応の長さ（秒）。高い段階ほど少し長いが、最大でも reactSuccessMax 以内
function reactSecs(kind, stage) {
  return kind === 'success' ? Math.min(CFG.reactSuccessMax, CFG.reactSuccessBase + CFG.reactSuccessGain * CFG.reactAmp[stage]) : CFG.reactFail;
}
// 成功の反応の体の動き（rt：判定からの秒数）。回っている間は体を持ち上げて、頭や足が地面にめり込まない
const smooth01 = k => k * k * (3 - 2 * k);
function successPose(R, rt) {
  let ox = 0, oy = 0, ang = 0, lift = [0, 0];
  if (R.tier === 0) {                          // 二階・三階：ぶるっと震える程度
    oy = -0.9 * Math.abs(Math.sin(rt * 14)) * Math.exp(-rt * 2.5); ox = Math.sin(rt * 55) * 0.5 * Math.exp(-rt * 3);
  } else if (R.tier === 1) {                   // 中くらい：のけぞって、足踏み
    const a = Math.min(1, rt / 0.2), back = 1 - smooth01(clamp((rt - 1.0) / 0.35, 0, 1));
    ang = -(0.22 + 0.32 * R.amp) * smooth01(a) * back;
    lift = [Math.max(0, Math.sin(rt * 17)) * 3.5 * R.amp, Math.max(0, -Math.sin(rt * 17)) * 3.5 * R.amp];
    oy = -Math.abs(Math.sin(rt * 17)) * 1.2 * R.amp;
  } else {                                      // 高い段階：飛び上がる・回る
    const x = clamp(rt / (0.65 + 0.25 * R.spin), 0, 1);
    const hop = R.hop * Math.abs(Math.sin(rt * Math.PI * 1.7)) * Math.exp(-rt * 0.75);
    const up = R.spin > 0 ? CFG.spinLift * clamp(Math.sin(Math.PI * x) * 2.2, 0, 1) : 0;
    oy = -Math.max(hop, up); ang = R.spin * Math.PI * 2 * smooth01(x); ox = Math.sin(rt * 30) * 0.6 * Math.exp(-rt * 2);
  }
  return { ox, oy, ang, lift };
}
// 成功の反応の中身（段階が上がるほど大きくなる）
function reactionFor(stage) {
  const amp = CFG.reactAmp[stage], tier = CFG.reactTier[stage];
  return { amp, tier, hop: 2 + amp * (CFG.reactHopMax - 2), spin: CFG.reactSpin[stage], stars: Math.round(amp * 18), steam: tier >= 2, secs: reactSecs('success', stage), msg: CFG.successMsgs[tier] };
}
// 滴が大気圏で光る強さ 0〜1（heat の段階だけ。落ちる割合 p の途中でいちばん強い）
function heatAt(p, lv) {
  if (!lv.heat || p <= CFG.heatFrom || p >= CFG.heatTo) return 0;
  return Math.sin(Math.PI * (p - CFG.heatFrom) / (CFG.heatTo - CFG.heatFrom));
}
// 結果 → 鳴らす音の名前（地面はあとで着いたときに鳴らす）
const SOUND_OF = { eye: 'success', forehead: 'pechi', nose: 'sneeze', cheek: 'peta', ground: 'potata' };

// ---- 記録（到達した段階。localStorage が使えない環境でも落ちない）----
const Rec = {
  KEY: 'nikai-megusuri-rec-v1',
  store() { try { return (typeof window !== 'undefined' && window.localStorage) || null; } catch (_) { return null; } },
  // { seenMax：いままでに着いた最も高い段階（0 始まり。なければ −1）, best：入れた段階の数の最高 }
  load(st) {
    const d = { seenMax: -1, best: 0 };
    try {
      const s = st === undefined ? this.store() : st;
      const o = s ? JSON.parse(s.getItem(this.KEY)) : null;
      if (o && Number.isInteger(o.seenMax)) d.seenMax = clamp(o.seenMax, -1, LAST);
      if (o && Number.isInteger(o.best)) d.best = clamp(o.best, 0, LAST + 1);
    } catch (_) {}
    return d;
  },
  save(d, st) {
    try { const s = st === undefined ? this.store() : st; if (!s) return false; s.setItem(this.KEY, JSON.stringify(d)); return true; } catch (_) { return false; }
  },
};
// 段階 i の表示：まだ着いていない段階は「？？？」
function stageLabel(i, seenMax) {
  const seen = i <= seenMax;
  return { seen, height: seen ? CFG.levels[i].height : '？？？', name: seen ? CFG.levels[i].name : '？？？' };
}

// ---- 認定証・共有 ----
function dateText(d) { return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
// 認定証の中身。reached：最後に入れた段階（0 始まり。入れなければ −1）、allClear：月まで入れたか、best：自己ベスト（入れた段階の数）
function buildCert(reached, allClear, best, newRecord, date) {
  const lv = reached >= 0 ? CFG.levels[reached] : null;
  const kind = allClear ? 'full' : lv ? 'mid' : 'zero';
  return {
    kind, reached,
    title: lv ? CFG.ranks[reached].title : CFG.certZero.title,
    place: lv ? lv.name : '',
    headline: lv ? lv.name + 'から目薬を差した' : CFG.certZero.headline,
    height: lv ? lv.height : CFG.certZero.height,
    line: lv ? CFG.ranks[reached].line : CFG.certZero.line,
    best: best > 0 ? CFG.levels[clamp(best, 1, CFG.levels.length) - 1].height : '',
    newRecord: !!newRecord && best > 0,
    date: dateText(date),
  };
}
// X に載せる文章（画像なし）と、画像つき共有の本文（URL まで）
function shareText(cert) {
  const core = cert.reached >= 0 ? cert.height + 'から目薬を差しました' : '二階から目薬は、やっぱり難しい…';
  return core + '\n' + CFG.hashtag;
}
function shareBody(cert) { return shareText(cert) + '\n' + CFG.shareUrl; }
function tweetUrl(cert) {
  return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText(cert)) + '&url=' + encodeURIComponent(CFG.shareUrl);
}
// 認定証の中（ボタンなど）への操作は、ゲームの入力（再挑戦など）にしない
function isCertTarget(el) { return !!(el && el.closest && el.closest('#cert')); }

// キー入力：スペース・Enter（押しっぱなしの連続入力は除く）と ← →
function acceptKey(e) {
  if (e.repeat) return false;
  return e.key === ' ' || e.key === 'Enter' || e.code === 'Space';
}

const Game = {
  mode: 'title',   // title → aim（狙う）→ fall（落下）→ result（判定と反応）→ aim（次の段階）…／失敗・全クリアで over（結果の画面）→ aim（二階から）
  t: 0, acc: 0, stage: 0, stageT0: 0,
  dropperX: CFG.dropStartX, holding: false, grabX: CFG.dropStartX, keys: { left: false, right: false },
  drop: null, result: null, resultT: 0, overT: 0, tries: 0, wins: 0,
  runBest0: 0, newRecord: false,              // この挑戦を始めたときの自己ベスト／自己ベストを超えたか
  cleared: 0, reached: -1, allClear: false,   // この挑戦で入れた段階の数／最後に入れた段階／全部入れたか
  rec: { seenMax: -1, best: 0 }, useStorage: false,   // いままでの記録。useStorage のときだけ localStorage に保存（検証ページは保存しない）
  events: [],

  reset() {
    this.mode = 'title';
    this.t = 0; this.acc = 0; this.stage = clamp(CFG.startStage | 0, 0, LAST); this.stageT0 = 0;
    this.dropperX = CFG.dropStartX; this.holding = false; this.grabX = CFG.dropStartX;
    this.keys.left = this.keys.right = false;
    this.drop = null; this.result = null; this.resultT = 0; this.overT = 0; this.tries = 0; this.wins = 0;
    this.cleared = 0; this.reached = -1; this.allClear = false; this.newRecord = false; this.runBest0 = this.rec.best;
    this.events = [];
  },

  lv() { return CFG.levels[this.stage]; },
  wind(t) { return windAt(t === undefined ? this.t : t, this.lv()); },
  faceX(t) { return faceXAt(t === undefined ? this.t : t, this.lv()); },
  stageTime(t) { return (t === undefined ? this.t : t) - this.stageT0; },   // この段階が始まってからの秒数
  cert(date) { return buildCert(this.reached, this.allClear, this.rec.best, this.newRecord, date || new Date()); },
  // 「オーライ」の吹き出し：狙っている間だけ（滴を離したあとは出さない）
  orai(t) { return this.mode === 'aim' ? oraiAt(this.stageTime(t)) : 0; },
  // 落ちた割合 0〜1
  progress() {
    const d = this.drop; if (!d) return 0;
    const y0 = this.lv().dropY0;
    return clamp((d.y - y0) / (CFG.faceY - y0), 0, 1);
  },
  // 実際の時間に掛ける速さ（高い段階で顔に近づいたらスロー）。画面のループだけが使う
  slowFactor() {
    if (this.mode === 'fall' && this.lv().view === 'tall' && this.progress() >= CFG.slowFrom) return CFG.slowScale;
    return 1;
  },
  canSkip() { return this.mode === 'result' && this.resultT >= CFG.retryWait; },
  canRetry() { return this.mode === 'over' && this.overT >= CFG.retryWait; },

  // その段階に着いた（記録に残す。着いたことのない段階は「？？？」のまま）
  // 記録を保存する（?stage で途中から始めたテストプレイは、記録を汚さないよう保存しない）
  persist() { if (this.useStorage && CFG.startStage === 0) Rec.save(this.rec); },
  arrive() {
    if (this.stage > this.rec.seenMax) { this.rec.seenMax = this.stage; this.persist(); }
  },

  begin() {
    if (this.mode !== 'title') return;
    this.mode = 'aim'; this.holding = false; this.stageT0 = this.t; this.arrive(); this.runBest0 = this.rec.best;
    this.events.push({ type: 'begin', stage: this.stage });
  },

  // 結果の画面から、二階（はじめの段階）へ
  retry() {
    if (!this.canRetry()) return false;
    this.mode = 'aim'; this.holding = false; this.stageT0 = this.t;
    this.stage = clamp(CFG.startStage | 0, 0, LAST); this.arrive();
    this.drop = null; this.result = null; this.resultT = 0; this.overT = 0;
    this.cleared = 0; this.reached = -1; this.allClear = false; this.newRecord = false; this.runBest0 = this.rec.best;
    this.events.push({ type: 'retry', stage: this.stage });
    return true;
  },

  // 反応を見せ終わった：成功なら次の段階へ（月なら全クリア）、失敗なら結果の画面へ
  advance() {
    if (this.mode !== 'result') return false;
    const ok = this.result.kind === 'success';
    this.holding = false;
    if (ok && this.stage < LAST) {
      this.drop = null; this.result = null; this.resultT = 0; this.stage++; this.mode = 'aim'; this.stageT0 = this.t; this.arrive();
      this.events.push({ type: 'next', stage: this.stage });
    } else {
      this.mode = 'over'; this.overT = 0; this.allClear = ok; this.newRecord = this.cleared > this.runBest0;
      this.events.push({ type: 'over', allClear: ok, reached: this.reached });
    }
    return true;
  },

  // 1 滴落とす（狙う画面だけ）
  release() {
    if (this.mode !== 'aim') return false;
    this.holding = false;
    this.mode = 'fall';
    const y0 = this.lv().dropY0;
    this.drop = { x: this.dropperX, y: y0, vx: 0, vy: 0, px: this.dropperX, py: y0, t0: this.t, judged: false, done: false, landT: -1 };
    this.events.push({ type: 'drop', x: this.dropperX });
    return true;
  },

  // ---- 入力 ----
  // 指・マウスを置いた。タイトル→開始 / 狙う→つかむ / 反応→早送り / 結果の画面→二階から再挑戦 / 落下中→無視
  onDown() {
    if (this.mode === 'title') { this.begin(); return 'begin'; }
    if (this.mode === 'aim') { this.holding = true; this.grabX = this.dropperX; return 'grab'; }
    if (this.mode === 'result') return this.canSkip() && this.advance() ? 'skip' : 'ignored';
    if (this.mode === 'over') return this.retry() ? 'retry' : 'ignored';
    return 'ignored';
  },
  // 置いた場所からの横の移動量（世界の単位）。指に追従する相対移動で、端で止まる
  onMove(totalDx) {
    if (this.mode !== 'aim' || !this.holding) return false;
    this.dropperX = clamp(this.grabX + totalDx * CFG.dragGain, CFG.dropMinX, CFG.dropMaxX);
    return true;
  },
  // 指を離した。つかんでいたときだけ 1 滴落ちる
  onUp() {
    if (this.mode === 'aim' && this.holding) return this.release() ? 'drop' : 'ignored';
    this.holding = false;
    return 'ignored';
  },
  onCancel() { this.holding = false; },
  clearInput() { this.holding = false; this.keys.left = this.keys.right = false; },
  // スペース・Enter（決定）：タイトル→開始 / 狙う→落とす / 反応→早送り / 結果の画面→再挑戦
  onConfirm() {
    if (this.mode === 'title') { this.begin(); return 'begin'; }
    if (this.mode === 'aim') return this.release() ? 'drop' : 'ignored';
    if (this.mode === 'result') return this.canSkip() && this.advance() ? 'skip' : 'ignored';
    if (this.mode === 'over') return this.retry() ? 'retry' : 'ignored';
    return 'ignored';
  },
  // キーボード（e は keydown / keyup の event。down は押したか離したか）
  onKey(e, down) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (k === 'ArrowLeft') this.keys.left = down; else this.keys.right = down;
      return 'move';
    }
    if (down && acceptKey(e)) return this.onConfirm();
    return 'ignored';
  },

  // ---- 時間 ----
  step(dt) {
    this.acc += dt;
    while (this.acc >= CFG.h - 1e-9) { this.acc -= CFG.h; this.tick(CFG.h); }
    if (this.acc < 0) this.acc = 0;
  },
  tick(h) {
    const lv = this.lv();
    if (this.mode === 'aim') {
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (dir) {
        const old = this.dropperX;
        this.dropperX = clamp(old + dir * CFG.keySpeed * h, CFG.dropMinX, CFG.dropMaxX);
        this.grabX += this.dropperX - old;
      }
    }
    const d = this.drop;
    if (d && !d.done) {
      stepDrop(d, this.t, lv);
      if (!d.judged && d.y >= CFG.faceY) {
        const f = (CFG.faceY - d.py) / (d.y - d.py);
        const hx = d.px + (d.x - d.px) * f, tc = this.t + f * h;
        const fx = faceXAt(tc, lv), rel = hx - fx;
        const part = partAt(rel);   // 目はずっと開いている（まばたきはない）
        const ok = part === 'eye';
        d.judged = true; d.x = hx; d.y = CFG.faceY;
        this.result = { kind: ok ? 'success' : 'fail', part, rel, x: hx, faceX: fx, t: tc, fall: tc - d.t0, stage: this.stage };
        this.tries++;
        if (ok) { this.wins++; this.cleared = this.stage + 1; this.reached = this.stage; if (this.cleared > this.rec.best) { this.rec.best = this.cleared; this.persist(); } }
        this.mode = 'result'; this.resultT = 0;
        if (part !== 'ground') d.done = true;
        this.events.push({ type: 'result', kind: this.result.kind, part, stage: this.stage });
      } else if (d.judged && d.y >= CFG.groundY) {
        d.y = CFG.groundY; d.done = true; d.landT = 0;
        this.events.push({ type: 'ground' });
      }
    } else if (d && d.landT >= 0) d.landT += h;
    if (this.mode === 'result') {
      this.resultT += h;
      if (this.resultT >= reactSecs(this.result.kind, this.result.stage) - 1e-9) this.advance();
    } else if (this.mode === 'over') this.overT += h;
    this.t += h;
  },
};
