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
// 目の中心からの横の距離 → 当たった場所（顔の外は地面）
function partAt(rel) {
  for (const p of CFG.faceParts) if (rel >= p.from && rel < p.to) return p.id;
  return 'ground';
}

// ---- まばたき（段階が始まってからの時刻 ts で決まる。乱数は段階ごとのシード付きで、毎回同じ）----
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const _blinkCache = {};
// まばたきの予定表 [{ w：予兆の始まり, c：閉じる, o：開く }]。upto 秒まで作る
function blinkSchedule(idx, upto) {
  const lv = CFG.levels[idx], b = lv.blink;
  if (!b) return [];
  let c = _blinkCache[idx];
  if (!c) c = _blinkCache[idx] = { list: [], rnd: mulberry32(CFG.blinkSeed + idx * 7919) };
  const L = c.list;
  while (!L.length || L[L.length - 1].o < upto) {
    const cl = (L.length ? L[L.length - 1].o : 0) + b.gMin + c.rnd() * (b.gMax - b.gMin);
    L.push({ w: cl - b.warn, c: cl, o: cl + b.close });
  }
  return L;
}
// ts のまばたきの様子：'open'（開いている）/ 'warn'（予兆。目がしょぼしょぼ）/ 'closed'（閉じている）
function blinkState(ts, idx) {
  if (!CFG.levels[idx].blink || ts < 0) return 'open';
  const L = blinkSchedule(idx, ts + 30);
  let lo = 0, hi = L.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m].w <= ts) lo = m; else hi = m - 1; }
  const e = L[lo];
  if (ts >= e.c && ts < e.o) return 'closed';
  if (ts >= e.w && ts < e.c) return 'warn';
  return 'open';
}
// まぶたの閉じ具合 0（全開）〜 1（閉じている）。予兆の間は半分くらい閉じてしょぼしょぼ。絵のための値
function lidAt(ts, idx) {
  const b = CFG.levels[idx].blink;
  if (!b || ts < 0) return 0;
  const L = blinkSchedule(idx, ts + 30);
  let lo = 0, hi = L.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m].w <= ts) lo = m; else hi = m - 1; }
  const e = L[lo];
  if (ts >= e.c && ts < e.o) return 1;
  if (ts >= e.w && ts < e.c) { const k = (ts - e.w) / b.warn; return 0.2 + 0.25 * Math.min(1, k * 2) + 0.12 * Math.sin(ts * 18) * Math.min(1, k * 3); }
  if (ts >= e.o && ts < e.o + 0.12) return 1 - (ts - e.o) / 0.12;
  return 0;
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
  cleared: 0, reached: -1, allClear: false,   // この挑戦で入れた段階の数／最後に入れた段階／全部入れたか
  events: [],

  reset() {
    this.mode = 'title';
    this.t = 0; this.acc = 0; this.stage = clamp(CFG.startStage | 0, 0, LAST); this.stageT0 = 0;
    this.dropperX = CFG.dropStartX; this.holding = false; this.grabX = CFG.dropStartX;
    this.keys.left = this.keys.right = false;
    this.drop = null; this.result = null; this.resultT = 0; this.overT = 0; this.tries = 0; this.wins = 0;
    this.cleared = 0; this.reached = -1; this.allClear = false;
    this.events = [];
  },

  lv() { return CFG.levels[this.stage]; },
  wind(t) { return windAt(t === undefined ? this.t : t, this.lv()); },
  faceX(t) { return faceXAt(t === undefined ? this.t : t, this.lv()); },
  stageTime(t) { return (t === undefined ? this.t : t) - this.stageT0; },   // この段階が始まってからの秒数
  blink(t) { return blinkState(this.stageTime(t), this.stage); },
  lid(t) { return lidAt(this.stageTime(t), this.stage); },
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

  begin() {
    if (this.mode !== 'title') return;
    this.mode = 'aim'; this.holding = false; this.stageT0 = this.t;
    this.events.push({ type: 'begin', stage: this.stage });
  },

  // 結果の画面から、二階（はじめの段階）へ
  retry() {
    if (!this.canRetry()) return false;
    this.mode = 'aim'; this.holding = false; this.stageT0 = this.t;
    this.stage = clamp(CFG.startStage | 0, 0, LAST);
    this.drop = null; this.result = null; this.resultT = 0; this.overT = 0;
    this.cleared = 0; this.reached = -1; this.allClear = false;
    this.events.push({ type: 'retry', stage: this.stage });
    return true;
  },

  // 反応を見せ終わった：成功なら次の段階へ（月なら全クリア）、失敗なら結果の画面へ
  advance() {
    if (this.mode !== 'result') return false;
    const ok = this.result.kind === 'success';
    this.holding = false;
    if (ok && this.stage < LAST) {
      this.drop = null; this.result = null; this.resultT = 0; this.stage++; this.mode = 'aim'; this.stageT0 = this.t;
      this.events.push({ type: 'next', stage: this.stage });
    } else {
      this.mode = 'over'; this.overT = 0; this.allClear = ok;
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
        let part = partAt(rel);
        if (part === 'eye' && blinkState(tc - this.stageT0, this.stage) === 'closed') part = 'lid';   // 目を閉じた瞬間：まぶたに弾かれる
        const ok = part === 'eye';
        d.judged = true; d.x = hx; d.y = CFG.faceY;
        this.result = { kind: ok ? 'success' : 'fail', part, rel, x: hx, faceX: fx, t: tc, fall: tc - d.t0, stage: this.stage };
        this.tries++;
        if (ok) { this.wins++; this.cleared = this.stage + 1; this.reached = this.stage; }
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
      if (this.resultT >= (this.result.kind === 'success' ? CFG.reactSuccess : CFG.reactFail) - 1e-9) this.advance();
    } else if (this.mode === 'over') this.overT += h;
    this.t += h;
  },
};
