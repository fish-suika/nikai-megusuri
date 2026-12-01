// ===== 描画（Canvas 2D。世界の座標は「遊ぶ場所の幅 = 100、高さ = 178」。縦長の遊ぶ場所を画面の中央に置く）=====
const $ = id => document.getElementById(id);
const cv = $('cv'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, S = 1, OX = 0, OY = 0;   // S：世界 1 単位が何 px か／OX・OY：遊ぶ場所の左上

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const fw = Math.min(W, H * CFG.fieldW / CFG.fieldH);
  S = fw / CFG.fieldW; OX = (W - fw) / 2; OY = (H - CFG.fieldH * S) / 2;
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

// 窓・旗の位置（建物は左、旗は右）
const WIN = { x0: 22, x1: 28, y0: 44, y1: 80 };            // 二階の窓
const POLE = { x: 88, top: 96, len: 14 };                  // 旗の柱

// ---- 背景（空と地面。画面全体に広げる）----
function drawBackdrop() {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gy = OY + CFG.groundY * S;
  const g = cx.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, '#9fdcff'); g.addColorStop(1, '#eaf8ff');
  cx.fillStyle = g; cx.fillRect(0, 0, W, gy);
  cx.fillStyle = '#7bbf63'; cx.fillRect(0, gy, W, H - gy);
}

// ---- 世界の絵（座標変換のあと）----
function drawWorld(tv) {
  const xl = -OX / S - 2, xr = (W - OX) / S + 2;   // 画面の左右端（世界の座標）
  const gY = CFG.groundY, span = xr - xl;

  // 太陽と雲（ゆっくり右へ流れ、画面の端で戻る）
  cx.fillStyle = '#fff3b0'; cx.beginPath(); cx.arc(70, 18, 7, 0, 6.3); cx.fill();
  cx.fillStyle = '#ffffffcc';
  for (const [bx, by, sc, sp] of [[40, 12, 1, 1.2], [78, 34, 0.8, 0.8], [110, 20, 1.2, 0.6], [-10, 26, 1, 0.9]]) {
    const x = xl + ((bx - xl + tv * sp) % span + span) % span;
    cx.beginPath(); cx.arc(x, by, 5 * sc, 0, 6.3); cx.arc(x + 5 * sc, by - 2 * sc, 6 * sc, 0, 6.3); cx.arc(x + 11 * sc, by, 4.5 * sc, 0, 6.3); cx.fill();
  }

  // 地面の草と土
  cx.fillStyle = '#5da94b'; cx.fillRect(xl, gY, span, 2.5);
  cx.fillStyle = '#b98b55'; cx.fillRect(xl, gY + 2.5, span, 40);
  cx.fillStyle = '#a77a47';
  for (let x = Math.floor(xl / 9) * 9, i = 0; x < xr; x += 9, i++) cx.fillRect(x + (i % 2) * 3, gY + 8 + (i % 3) * 4, 3, 1.2);

  drawBuilding(xl);
  drawPole(tv);
  drawWindDust(tv, xl, xr);
}

// 建物の断面（二階建て。左へ画面の端まで伸ばす）
function drawBuilding(xl) {
  const x0 = xl - 6;
  cx.lineWidth = 0.7; cx.strokeStyle = '#7a5a3a'; cx.lineJoin = 'miter';
  cx.fillStyle = '#e9d3a8'; cx.fillRect(x0, 22, 28 - x0, 136);                 // 壁
  cx.fillStyle = '#fff3dc'; cx.fillRect(x0, 28, 22 - x0, 58);                  // 二階の部屋
  cx.fillStyle = '#f3e0bd'; cx.fillRect(x0, 96, 22 - x0, 62);                  // 一階の部屋
  cx.fillStyle = '#fff3dc'; cx.fillRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);   // 窓の開口
  cx.fillStyle = '#8fd0ee'; cx.fillRect(22, 112, 6, 24);                       // 一階の窓
  cx.fillStyle = '#c99a63'; cx.fillRect(x0, 72, 6 - x0, 14);                   // 棚
  cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(12, 40, 3.4, 0, 6.3); cx.fill(); cx.stroke();   // 時計
  cx.beginPath(); cx.moveTo(12, 40); cx.lineTo(12, 38); cx.moveTo(12, 40); cx.lineTo(13.6, 40.6); cx.stroke();
  cx.fillStyle = '#c4583f'; cx.fillRect(x0, 17, 33 - x0, 5); cx.strokeRect(x0, 17, 33 - x0, 5);   // 屋根
  cx.strokeRect(x0, 22, 28 - x0, 136);
  cx.strokeRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
  cx.fillStyle = '#c99a63'; cx.fillRect(WIN.x0, WIN.y1, 10, 3); cx.strokeRect(WIN.x0, WIN.y1, 10, 3);   // 窓台
  cx.strokeRect(22, 112, 6, 24);
  cx.beginPath(); cx.moveTo(x0, 86); cx.lineTo(22, 86); cx.moveTo(x0, 96); cx.lineTo(22, 96); cx.stroke();
}

// 旗：風の向きと強さが見える。風がなければ真下に垂れ、強いほど風下へ横に流れる
function drawPole(tv) {
  const w = Game.wind(tv), k = clamp(Math.abs(w) / CFG.windVisMax, 0, 1), sgn = w >= 0 ? 1 : -1;
  const ang = k * 1.35;   // 真下から傾く角度（強さ 1 でほぼ真横）
  cx.strokeStyle = '#6b5a4a'; cx.lineWidth = 1.1; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(POLE.x, CFG.groundY); cx.lineTo(POLE.x, POLE.top - 1); cx.stroke();
  cx.fillStyle = '#e0b84a'; cx.beginPath(); cx.arc(POLE.x, POLE.top - 1.6, 1.5, 0, 6.3); cx.fill();
  const dx = sgn * Math.sin(ang), dy = Math.cos(ang), nx = -dy * sgn, ny = dx * sgn;   // 布の軸の向きと、その垂直
  const N = 8, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, rip = Math.sin(tv * 9 - u * 5) * (0.4 + 2.2 * k) * u;
    const px = POLE.x + dx * POLE.len * u + nx * rip * 0.6, py = POLE.top + dy * POLE.len * u + ny * rip * 0.6;
    const half = 2.6 * (1 - 0.35 * u);
    top.push([px + nx * half, py + ny * half]); bot.push([px - nx * half, py - ny * half]);
  }
  cx.fillStyle = '#e8453c'; cx.beginPath(); cx.moveTo(top[0][0], top[0][1]);
  for (const p of top) cx.lineTo(p[0], p[1]);
  for (let i = N; i >= 0; i--) cx.lineTo(bot[i][0], bot[i][1]);
  cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 0.8; cx.beginPath();
  for (let i = 2; i <= 5; i++) { const mx = (top[i][0] + bot[i][0]) / 2, my = (top[i][1] + bot[i][1]) / 2; if (i === 2) cx.moveTo(mx, my); else cx.lineTo(mx, my); }
  cx.stroke();
}

// 風の流れ（細い線が風の向きに流れる。強いほど濃く・速い）
function drawWindDust(tv, xl, xr) {
  const w = Game.wind(tv), k = clamp(Math.abs(w) / CFG.windVisMax, 0, 1);
  if (k < 0.04) return;
  cx.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.5 * k).toFixed(2) + ')'; cx.lineWidth = 0.6; cx.lineCap = 'round';
  const span = xr - xl, sgn = w >= 0 ? 1 : -1;
  for (let i = 0; i < 7; i++) {
    const y = 92 + (i * 37 % 23) * 1.2 + (i % 3) * 6, sp = (14 + 70 * k) * (0.8 + (i % 4) * 0.12);
    const x = xl + ((i * 29 + sgn * tv * sp) % span + span) % span, len = 3 + 6 * k;
    cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + sgn * len, y); cx.stroke();
  }
}

// ---- 目薬を持つ人と、目薬 ----
function drawDropper(tv) {
  const dx = Game.dropperX, aiming = Game.mode === 'aim', holding = Game.holding;
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.strokeStyle = '#ff8f6b'; cx.lineWidth = 9;
  cx.beginPath(); cx.moveTo(9, 84); cx.lineTo(19, 60); cx.stroke();                   // 胴（窓から身を乗り出す）
  const sx = 20, sy = 59, hy = 56;
  cx.lineWidth = 3.4;
  cx.beginPath(); cx.moveTo(sx, sy); cx.quadraticCurveTo((sx + dx) / 2, sy - 3 - Math.abs(dx - sx) * 0.03, dx, hy); cx.stroke();   // 腕（遠いほど伸びる）
  cx.fillStyle = '#ffd9b0'; cx.strokeStyle = '#7a5a3a'; cx.lineWidth = 0.6;                       // 頭（下を見ている）
  cx.beginPath(); cx.arc(25, 51, 5.8, 0, 6.3); cx.fill(); cx.stroke();
  cx.fillStyle = '#4a3328'; cx.beginPath(); cx.arc(24, 49.5, 5.9, Math.PI * 0.95, Math.PI * 1.95); cx.fill();
  cx.fillStyle = '#2b2b3a'; cx.beginPath(); cx.arc(27.6, 52.4, 0.8, 0, 6.3); cx.fill();

  // 狙っている間：真下に、ごく薄い目安の線
  if (aiming) {
    cx.strokeStyle = holding ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)'; cx.lineWidth = 0.5; cx.setLineDash([1.6, 2.4]);
    cx.beginPath(); cx.moveTo(dx, CFG.dropY0 + 5); cx.lineTo(dx, CFG.faceY - 3); cx.stroke(); cx.setLineDash([]);
  }
  // 目薬の容器（上がゴム、下に向かって細くなる）
  cx.strokeStyle = '#3a4a7a'; cx.lineWidth = 0.6;
  cx.fillStyle = '#5a78d8'; rr(cx, dx - 2.2, 49, 4.4, 8, 1.8); cx.fill(); cx.stroke();
  cx.fillStyle = '#eaf6ff'; rr(cx, dx - 2.6, 57, 5.2, 8.5, 1.2); cx.fill(); cx.stroke();
  cx.fillStyle = '#8fd0ff'; cx.fillRect(dx - 2, 60, 4, 5);
  cx.fillStyle = '#eaf6ff'; cx.beginPath(); cx.moveTo(dx - 2.2, 65.5); cx.lineTo(dx + 2.2, 65.5); cx.lineTo(dx + 0.7, CFG.dropY0); cx.lineTo(dx - 0.7, CFG.dropY0); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffd9b0'; cx.strokeStyle = '#7a5a3a'; cx.beginPath(); cx.arc(dx, 57.5, 2.7, 0, 6.3); cx.fill(); cx.stroke();   // 手
  if (aiming) {   // 先にふくらむ滴
    const r = 1.0 + 0.2 * Math.sin(tv * 5) + (holding ? 0.3 : 0);
    drawDrop(dx, CFG.dropY0 + r * 0.9, r);
  }
}

// 滴（しずくの形）
function drawDrop(x, y, r) {
  cx.fillStyle = '#4aa8ff'; cx.strokeStyle = '#1f5fb0'; cx.lineWidth = 0.35;
  cx.beginPath(); cx.moveTo(x, y - r * 2.4); cx.quadraticCurveTo(x + r * 1.1, y - r * 0.6, x + r, y); cx.arc(x, y, r, 0, Math.PI); cx.quadraticCurveTo(x - r * 1.1, y - r * 0.6, x, y - r * 2.4);
  cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffffffaa'; cx.beginPath(); cx.arc(x - r * 0.35, y - r * 0.1, r * 0.28, 0, 6.3); cx.fill();
}

// 落下中の滴と、当たったあとのしぶき・水たまり
function drawDropAndSplash(tv) {
  const d = Game.drop, res = Game.result;
  if (!d) return;
  if (!d.done) drawDrop(d.x, d.y, 1.25);   // 顔に当たった滴・地面に着いた滴は消える
  if (!res) return;
  if (res.part !== 'ground') {
    splash(Game.faceX(tv) + res.rel, CFG.faceY - 0.5, Game.resultT, res.part === 'eye' ? '#8fd0ff' : '#4aa8ff', 7);   // 顔のふらつきに合わせて動く
  } else if (d.landT >= 0) {
    const r = Math.min(5.5, 1.5 + d.landT * 22);   // 水たまり
    cx.fillStyle = '#6fb6ee'; cx.beginPath(); cx.ellipse(res.x, CFG.groundY + 1.2, r, r * 0.3, 0, 0, 6.3); cx.fill();
    splash(res.x, CFG.groundY, d.landT, '#6fb6ee', 6);
  }
}
function splash(x, y, t, col, n) {
  if (t > 0.6) return;
  cx.fillStyle = col; cx.globalAlpha = clamp(1 - t / 0.6, 0, 1);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.12 + 0.76 * (i + 0.5) / n), sp = 14 + (i % 3) * 5;
    cx.beginPath(); cx.arc(x + Math.cos(a) * sp * t, y + Math.sin(a) * sp * t + 45 * t * t, 0.7 + 0.3 * (i % 2), 0, 6.3); cx.fill();
  }
  cx.globalAlpha = 1;
}

function render() {
  const tv = Game.t + Game.acc;   // 動きをなめらかに見せる時刻
  drawBackdrop();
  cx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);
  drawWorld(tv);
  drawPerson(tv);
  drawDropper(tv);
  drawDropAndSplash(tv);
}
