// ===== ゲームのロジック（画面を使わない）=====
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 風（正が右向き）。t は秒
function windAt(t, lv) {
  return lv.windAmp * (0.75 * Math.sin(CFG.windW1 * t + CFG.windP1) + 0.25 * Math.sin(CFG.windW2 * t + CFG.windP2));
}
// 下の人の目の中心の横位置（sin 波の組み合わせでふらつく）
function faceXAt(t, lv) {
  return CFG.faceBase + lv.swayA1 * Math.sin(CFG.swayW1 * t + CFG.swayP1) + lv.swayA2 * Math.sin(CFG.swayW2 * t + CFG.swayP2);
}
// 目の中心からの横の距離 → 当たった場所（顔の外は地面）
function partAt(rel) {
  for (const p of CFG.faceParts) if (rel >= p.from && rel < p.to) return p.id;
  return 'ground';
}
// 滴を 1 刻み進める（画面のゲームと検証で同じ式を使う）
function stepDrop(d, t, lv) {
  d.vy += CFG.gravity * CFG.h;
  d.vx += windAt(t, lv) * lv.windAccel * CFG.h;
  d.px = d.x; d.py = d.y;
  d.x += d.vx * CFG.h; d.y += d.vy * CFG.h;
}
// 時刻 t0 に横位置 x0 で離したら、顔の高さのどこに来るか（検証と、狙いの計算用）
function simulateDrop(x0, t0, lv) {
  const d = { x: x0, y: CFG.dropY0, vx: 0, vy: 0, px: x0, py: CFG.dropY0 };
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

// キー入力：スペース・Enter（押しっぱなしの連続入力は除く）と ← →
function acceptKey(e) {
  if (e.repeat) return false;
  return e.key === ' ' || e.key === 'Enter' || e.code === 'Space';
}

const Game = {
  mode: 'title',   // title → aim（狙う）→ fall（落下）→ result（結果）→ aim …
  t: 0, acc: 0, level: 0,
  dropperX: CFG.dropStartX, holding: false, grabX: CFG.dropStartX, keys: { left: false, right: false },
  drop: null, result: null, resultT: 0, tries: 0, wins: 0,
  events: [],

  reset() {
    this.mode = 'title';
    this.t = 0; this.acc = 0; this.level = 0;
    this.dropperX = CFG.dropStartX; this.holding = false; this.grabX = CFG.dropStartX;
    this.keys.left = this.keys.right = false;
    this.drop = null; this.result = null; this.resultT = 0; this.tries = 0; this.wins = 0;
    this.events = [];
  },

  lv() { return CFG.levels[this.level]; },
  wind(t) { return windAt(t === undefined ? this.t : t, this.lv()); },
  faceX(t) { return faceXAt(t === undefined ? this.t : t, this.lv()); },
  canRetry() { return this.mode === 'result' && this.resultT >= CFG.retryWait; },

  begin() {
    if (this.mode !== 'title') return;
    this.mode = 'aim'; this.holding = false;
    this.events.push({ type: 'begin' });
  },

  // 結果から、そのまま狙う画面へ
  retry() {
    if (!this.canRetry()) return false;
    this.mode = 'aim'; this.holding = false;
    this.drop = null; this.result = null; this.resultT = 0;
    this.events.push({ type: 'retry' });
    return true;
  },

  // 1 滴落とす（狙う画面だけ）
  release() {
    if (this.mode !== 'aim') return false;
    this.holding = false;
    this.mode = 'fall';
    this.drop = { x: this.dropperX, y: CFG.dropY0, vx: 0, vy: 0, px: this.dropperX, py: CFG.dropY0, t0: this.t, judged: false, done: false, landT: -1 };
    this.events.push({ type: 'drop', x: this.dropperX });
    return true;
  },

  // ---- 入力 ----
  // 指・マウスを置いた。タイトル→開始 / 狙う→つかむ / 結果→再挑戦 / 落下中→無視
  onDown() {
    if (this.mode === 'title') { this.begin(); return 'begin'; }
    if (this.mode === 'aim') { this.holding = true; this.grabX = this.dropperX; return 'grab'; }
    if (this.mode === 'result') return this.retry() ? 'retry' : 'ignored';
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
  // スペース・Enter（決定）：タイトル→開始 / 狙う→落とす / 結果→再挑戦
  onConfirm() {
    if (this.mode === 'title') { this.begin(); return 'begin'; }
    if (this.mode === 'aim') return this.release() ? 'drop' : 'ignored';
    if (this.mode === 'result') return this.retry() ? 'retry' : 'ignored';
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
        const fx = faceXAt(tc, lv), rel = hx - fx, part = partAt(rel);
        d.judged = true; d.x = hx; d.y = CFG.faceY;
        this.result = { kind: part === 'eye' ? 'success' : 'fail', part, rel, x: hx, faceX: fx, t: tc, fall: tc - d.t0 };
        this.tries++; if (part === 'eye') this.wins++;
        this.mode = 'result'; this.resultT = 0;
        if (part !== 'ground') d.done = true;
        this.events.push({ type: 'result', kind: this.result.kind, part });
      } else if (d.judged && d.y >= CFG.groundY) {
        d.y = CFG.groundY; d.done = true; d.landT = 0;
        this.events.push({ type: 'ground' });
      }
    } else if (d && d.landT >= 0) d.landT += h;
    if (this.mode === 'result') this.resultT += h;
    this.t += h;
  },
};
