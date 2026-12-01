// ===== 描画（Canvas 2D。世界の座標は「遊ぶ場所の幅 = 100、高さ = 178」。縦長の遊ぶ場所を画面の中央に置く）=====
// 低い段階（二階・三階）：建物の断面で、上から下までが 1 画面。
// 高い段階：狙う間は「上の場面」と「下の小窓（下の人）」に分けて見せる。離したら滴を追って下へ、顔に近づいたらスロー＋アップ。
const $ = id => document.getElementById(id);
const cv = $('cv'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, S = 1, OX = 0, OY = 0;   // S：世界 1 単位が何 px か／OX・OY：遊ぶ場所の左上
const CAM = { zoom: 1, wcx: 0, wcy: 0, scx: 0, scy: 0 };   // いまのカメラ：画面の座標 = (世界 − wc) × zoom + sc

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const fw = Math.min(W, H * CFG.fieldW / CFG.fieldH);
  S = fw / CFG.fieldW; OX = (W - fw) / 2; OY = (H - CFG.fieldH * S) / 2;
}
// カメラを決める（世界の点 (wcx, wcy) を、遊ぶ場所の (scx, scy) に置く）
function setCam(zoom, wcx, wcy, scx, scy) {
  CAM.zoom = zoom; CAM.wcx = wcx; CAM.wcy = wcy; CAM.scx = scx; CAM.scy = scy;
  cx.setTransform(DPR * S * zoom, 0, 0, DPR * S * zoom, DPR * (OX + S * (scx - wcx * zoom)), DPR * (OY + S * (scy - wcy * zoom)));
}
// いまのカメラで画面いっぱいに見える世界の範囲
function viewRect() {
  const k = CAM.zoom, x0 = -OX / S, x1 = (W - OX) / S, y0 = -OY / S, y1 = (H - OY) / S;
  return { xl: CAM.wcx + (x0 - CAM.scx) / k, xr: CAM.wcx + (x1 - CAM.scx) / k, yt: CAM.wcy + (y0 - CAM.scy) / k, yb: CAM.wcy + (y1 - CAM.scy) / k };
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const lerp = (a, b, k) => a + (b - a) * k;
function mixc(c1, c2, k) {
  const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const a = p(c1), b = p(c2);
  return 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',') + ')';
}
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// 空の色（上の場面：段階ごと。下の場面：昼の空）
const SKY_LOW = ['#9fdcff', '#eaf8ff'];
const SKY_UP = {
  oku5: ['#8fd4ff', '#dff4ff'], bldg10: ['#86cdfb', '#d6f0ff'], condo: ['#6fb9f2', '#c9e8ff'], tower: ['#5aa6ea', '#bfe2fb'],
  balloon: ['#4a93de', '#b0d8f5'], jet: ['#2f78c8', '#8cc3ef'], iss: ['#02030c', '#0a1230'], moon: ['#000000', '#050818'],
};
const SPACE = { iss: 1, moon: 1 };
const POLE = { x: 88, len: 14 };   // 旗の柱（下の人の場面。柱の上端は poleTop で決める）
const DIV = { up: 108, low: 114 };  // 狙う間の、上の場面と下の小窓の境目

function skyGrad(c1, c2, y0, y1) {
  const g = cx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  return g;
}
// 画面全体を空の色で塗る（画面の座標で）
function fillScreen(c1, c2) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = cx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
}

// ======== 下の人の場面（地面・人・旗・風）========
// 雲・太陽・地面。poleTop：旗の柱の上端
function drawLowerEnv(tv, withSun) {
  const v = viewRect(), span = v.xr - v.xl, gY = CFG.groundY;
  if (withSun) {
    cx.fillStyle = '#fff3b0'; cx.beginPath(); cx.arc(70, 18, 7, 0, 6.3); cx.fill();
    cx.fillStyle = '#ffffffcc';
    for (const [bx, by, sc, sp] of [[40, 12, 1, 1.2], [78, 34, 0.8, 0.8], [110, 20, 1.2, 0.6], [-10, 26, 1, 0.9]]) {
      const x = v.xl + ((bx - v.xl + tv * sp) % span + span) % span;
      cx.beginPath(); cx.arc(x, by, 5 * sc, 0, 6.3); cx.arc(x + 5 * sc, by - 2 * sc, 6 * sc, 0, 6.3); cx.arc(x + 11 * sc, by, 4.5 * sc, 0, 6.3); cx.fill();
    }
  }
  cx.fillStyle = '#5da94b'; cx.fillRect(v.xl, gY, span, 2.5);
  cx.fillStyle = '#b98b55'; cx.fillRect(v.xl, gY + 2.5, span, Math.max(40, v.yb - gY));
  cx.fillStyle = '#a77a47';
  for (let x = Math.floor(v.xl / 9) * 9, i = 0; x < v.xr; x += 9, i++) cx.fillRect(x + (i % 2) * 3, gY + 8 + (i % 3) * 4, 3, 1.2);
}

// 旗：風の向きと強さが見える。風がなければ真下に垂れ、強いほど風下へ横に流れる
function drawPole(tv, px, top, len) {
  const w = Game.wind(tv), k = clamp(Math.abs(w) / CFG.windVisMax, 0, 1), sgn = w >= 0 ? 1 : -1;
  const ang = k * 1.35;   // 真下から傾く角度（強さ 1 でほぼ真横）
  cx.strokeStyle = '#6b5a4a'; cx.lineWidth = 1.1; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(px, CFG.groundY); cx.lineTo(px, top - 1); cx.stroke();
  cx.fillStyle = '#e0b84a'; cx.beginPath(); cx.arc(px, top - 1.6, 1.5, 0, 6.3); cx.fill();
  const dx = sgn * Math.sin(ang), dy = Math.cos(ang), nx = -dy * sgn, ny = dx * sgn;   // 布の軸の向きと、その垂直
  const N = 8, tp = [], bt = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, rip = Math.sin(tv * 9 - u * 5) * (0.4 + 2.2 * k) * u;
    const x = px + dx * len * u + nx * rip * 0.6, y = top + dy * len * u + ny * rip * 0.6, half = 2.6 * (1 - 0.35 * u);
    tp.push([x + nx * half, y + ny * half]); bt.push([x - nx * half, y - ny * half]);
  }
  cx.fillStyle = '#e8453c'; cx.beginPath(); cx.moveTo(tp[0][0], tp[0][1]);
  for (const p of tp) cx.lineTo(p[0], p[1]);
  for (let i = N; i >= 0; i--) cx.lineTo(bt[i][0], bt[i][1]);
  cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 0.8; cx.beginPath();
  for (let i = 2; i <= 5; i++) { const mx = (tp[i][0] + bt[i][0]) / 2, my = (tp[i][1] + bt[i][1]) / 2; if (i === 2) cx.moveTo(mx, my); else cx.lineTo(mx, my); }
  cx.stroke();
}

// 風の流れ（細い線が風の向きに流れる。強いほど濃く・速い）。y0〜y1 の間に出す
function drawWindDust(tv, y0, y1) {
  const w = Game.wind(tv), k = clamp(Math.abs(w) / CFG.windVisMax, 0, 1);
  if (k < 0.04) return;
  const v = viewRect(), span = v.xr - v.xl, sgn = w >= 0 ? 1 : -1;
  cx.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.5 * k).toFixed(2) + ')'; cx.lineWidth = 0.6; cx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const y = y0 + (i * 37 % 23) / 23 * (y1 - y0) * 0.9 + (i % 3) * 2, sp = (14 + 70 * k) * (0.8 + (i % 4) * 0.12);
    const x = v.xl + ((i * 29 + sgn * tv * sp) % span + span) % span, len = 3 + 6 * k;
    cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + sgn * len, y); cx.stroke();
  }
}

// 顔に当たったしぶき・落ちている滴・水たまり（世界の座標）
function drawDropAndSplash(tv, skipFlying) {
  const d = Game.drop, res = Game.result;
  if (!d) return;
  if (!d.done && !skipFlying) drawDrop(d.x, d.y, 1.25);   // 顔に当たった滴・地面に着いた滴は消える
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
// 滴（しずくの形）
function drawDrop(x, y, r) {
  cx.fillStyle = '#4aa8ff'; cx.strokeStyle = '#1f5fb0'; cx.lineWidth = r * 0.28;
  cx.beginPath(); cx.moveTo(x, y - r * 2.4); cx.quadraticCurveTo(x + r * 1.1, y - r * 0.6, x + r, y); cx.arc(x, y, r, 0, Math.PI); cx.quadraticCurveTo(x - r * 1.1, y - r * 0.6, x, y - r * 2.4);
  cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffffffaa'; cx.beginPath(); cx.arc(x - r * 0.35, y - r * 0.1, r * 0.28, 0, 6.3); cx.fill();
}

// ======== 目薬を持つ人と、目薬（段階の場所に合わせて、dropY0 の高さに置く）========
function drawRig(lv, tv) {
  const dy = lv.dropY0 - 70, dx = Game.dropperX, aiming = Game.mode === 'aim', holding = Game.holding;
  cx.save(); cx.translate(0, dy);
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.strokeStyle = '#ff8f6b'; cx.lineWidth = 9;
  cx.beginPath(); cx.moveTo(9, 84); cx.lineTo(19, 60); cx.stroke();                   // 胴（身を乗り出す）
  const sx = 20, sy = 59, hy = 56;
  cx.lineWidth = 3.4;
  cx.beginPath(); cx.moveTo(sx, sy); cx.quadraticCurveTo((sx + dx) / 2, sy - 3 - Math.abs(dx - sx) * 0.03, dx, hy); cx.stroke();   // 腕（遠いほど伸びる）
  cx.fillStyle = '#ffd9b0'; cx.strokeStyle = '#7a5a3a'; cx.lineWidth = 0.6;                       // 頭（下を見ている）
  cx.beginPath(); cx.arc(25, 51, 5.8, 0, 6.3); cx.fill(); cx.stroke();
  cx.fillStyle = '#4a3328'; cx.beginPath(); cx.arc(24, 49.5, 5.9, Math.PI * 0.95, Math.PI * 1.95); cx.fill();
  cx.fillStyle = '#2b2b3a'; cx.beginPath(); cx.arc(27.6, 52.4, 0.8, 0, 6.3); cx.fill();
  // 目薬の容器（上がゴム、下に向かって細くなる）
  cx.strokeStyle = '#3a4a7a'; cx.lineWidth = 0.6;
  cx.fillStyle = '#5a78d8'; rr(cx, dx - 2.2, 49, 4.4, 8, 1.8); cx.fill(); cx.stroke();
  cx.fillStyle = '#eaf6ff'; rr(cx, dx - 2.6, 57, 5.2, 8.5, 1.2); cx.fill(); cx.stroke();
  cx.fillStyle = '#8fd0ff'; cx.fillRect(dx - 2, 60, 4, 5);
  cx.fillStyle = '#eaf6ff'; cx.beginPath(); cx.moveTo(dx - 2.2, 65.5); cx.lineTo(dx + 2.2, 65.5); cx.lineTo(dx + 0.7, 70); cx.lineTo(dx - 0.7, 70); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffd9b0'; cx.strokeStyle = '#7a5a3a'; cx.beginPath(); cx.arc(dx, 57.5, 2.7, 0, 6.3); cx.fill(); cx.stroke();   // 手
  if (aiming) {   // 先にふくらむ滴
    const r = 1.0 + 0.2 * Math.sin(tv * 5) + (holding ? 0.3 : 0);
    drawDrop(dx, 70 + r * 0.9, r);
  }
  cx.restore();
}
// 真下を示す、ごく薄い目安の線（風で流れる分は含まない。あくまで真下）
function drawGuide(lv, y1) {
  if (Game.mode !== 'aim') return;
  const dx = Game.dropperX;
  cx.strokeStyle = Game.holding ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.3)'; cx.lineWidth = 0.5; cx.setLineDash([1.6, 2.4]); cx.lineCap = 'butt';
  cx.beginPath(); cx.moveTo(dx, lv.dropY0 + 5); cx.lineTo(dx, y1); cx.stroke(); cx.setLineDash([]);
}

// ======== 低い段階（建物の断面）========
function drawBuilding(lv) {
  const v = viewRect(), x0 = v.xl - 6, top = lv.dropY0 - 53, d = lv.dropY0 - 70;
  cx.lineWidth = 0.7; cx.strokeStyle = '#7a5a3a'; cx.lineJoin = 'miter';
  cx.fillStyle = '#e9d3a8'; cx.fillRect(x0, top + 5, 28 - x0, 158 - top - 5);                 // 壁
  const slabs = [];
  for (let k = 0; k < lv.floors - 1; k++) slabs.push(lv.dropY0 + 16 + k * (148 - (lv.dropY0 + 16)) / (lv.floors - 1));
  const edges = [top + 11, ...slabs.flatMap(s => [s, s + 10]), 158];
  for (let i = 0; i < edges.length; i += 2) {                                                 // 各階の部屋
    cx.fillStyle = i === 0 ? '#fff3dc' : '#f3e0bd'; cx.fillRect(x0, edges[i], 22 - x0, edges[i + 1] - edges[i]);
    if (i > 0) { cx.fillStyle = '#8fd0ee'; const wy = edges[i] + 14; cx.fillRect(22, wy, 6, 22); cx.strokeRect(22, wy, 6, 22); }
  }
  cx.fillStyle = '#fff3dc'; cx.fillRect(22, lv.dropY0 - 26, 6, 36);                          // 窓の開口
  cx.fillStyle = '#c99a63'; cx.fillRect(x0, lv.dropY0 + 2, 6 - x0, 14);                      // 棚
  cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(12, lv.dropY0 - 30, 3.4, 0, 6.3); cx.fill(); cx.stroke();   // 時計
  cx.beginPath(); cx.moveTo(12, lv.dropY0 - 30); cx.lineTo(12, lv.dropY0 - 32); cx.moveTo(12, lv.dropY0 - 30); cx.lineTo(13.6, lv.dropY0 - 29.4); cx.stroke();
  cx.fillStyle = '#c4583f'; cx.fillRect(x0, top, 33 - x0, 5); cx.strokeRect(x0, top, 33 - x0, 5);   // 屋根
  cx.strokeRect(x0, top + 5, 28 - x0, 158 - top - 5);
  cx.strokeRect(22, lv.dropY0 - 26, 6, 36);
  cx.fillStyle = '#c99a63'; cx.fillRect(22, lv.dropY0 + 10, 10, 3); cx.strokeRect(22, lv.dropY0 + 10, 10, 3);   // 窓台
  for (let i = 0; i < edges.length; i += 2) if (i > 0) { cx.beginPath(); cx.moveTo(x0, edges[i]); cx.lineTo(22, edges[i]); cx.moveTo(x0, edges[i - 1]); cx.lineTo(22, edges[i - 1]); cx.stroke(); }
}

function renderCross(tv, lv) {
  fillScreen(SKY_LOW[0], SKY_LOW[1]);
  setCam(1, 0, 0, 0, 0);
  drawLowerEnv(tv, true);
  drawBuilding(lv);
  drawPole(tv, POLE.x, 96, POLE.len);
  drawWindDust(tv, 92, 128);
  drawPerson(tv);
  drawGuide(lv, CFG.faceY - 3);
  drawRig(lv, tv);
  drawDropAndSplash(tv, false);
}

// ======== 高い段階 ========
// 上の場面（段階ごとの絵）。ys：上へ流れた分（落ちている間）
function drawStars(alpha, ys, tv) {
  if (alpha <= 0.01) return;
  const v = viewRect();
  cx.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) {
    const x = v.xl + hash(i * 3.1) * (v.xr - v.xl), y = -80 + hash(i * 7.7 + 1) * 460 + ys * 0.5;
    cx.globalAlpha = alpha * (0.35 + 0.65 * Math.abs(Math.sin(tv * (0.6 + hash(i) * 1.5) + i)));
    cx.fillRect(x, y, 0.7 + hash(i * 2.3) * 0.8, 0.7 + hash(i * 2.3) * 0.8);
  }
  cx.globalAlpha = 1;
}
function cloudAt(x, y, sc) {
  cx.beginPath(); cx.arc(x, y, 5 * sc, 0, 6.3); cx.arc(x + 5 * sc, y - 2 * sc, 6 * sc, 0, 6.3); cx.arc(x + 11 * sc, y, 4.5 * sc, 0, 6.3); cx.fill();
}
function drawCloudLayer(tv, ys, a) {
  const v = viewRect(), span = v.xr - v.xl;
  cx.fillStyle = 'rgba(255,255,255,' + a + ')';
  for (let i = 0; i < 14; i++) {
    const y = 14 + i * 38 + hash(i * 5.3) * 20 + ys, sc = 0.8 + hash(i * 1.9) * 0.9;
    cloudAt(v.xl + ((hash(i * 9.1) * span + tv * (0.5 + hash(i) * 0.9)) % span + span) % span, y, sc);
  }
}
function lattice(x0, x1, y0, y1, n) {   // 骨組みの X 字
  cx.beginPath();
  for (let i = 0; i < n; i++) {
    const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n);
    const la = lerp(x0, x1, i / n), lb = lerp(x0, x1, (i + 1) / n);
    cx.moveTo(la, ya); cx.lineTo(300 - lb, yb); cx.moveTo(300 - la, ya); cx.lineTo(lb, yb);
  }
  cx.stroke();
}

function drawUpper(id, ys, tv, fallK) {
  const v = viewRect();
  cx.save(); cx.translate(0, ys);
  cx.lineWidth = 0.7; cx.strokeStyle = '#5a4a3a'; cx.lineJoin = 'round';
  const wall = (col, y0) => { cx.fillStyle = col; cx.fillRect(v.xl - 8, y0, 28 + 8 - v.xl, 700); cx.strokeRect(v.xl - 8, y0, 28 + 8 - v.xl, 700); };
  const windows = (y0, col, step) => { cx.fillStyle = col; for (let y = y0; y < 520; y += step) for (let x = Math.floor(v.xl / 12) * 12 + 2; x < 24; x += 12) cx.fillRect(x, y, 7, step * 0.45); };
  if (id === 'oku5' || id === 'bldg10' || id === 'condo') {
    // 遠くの町（落ちている間に下に見える）
    cx.fillStyle = id === 'oku5' ? '#9db6c9' : id === 'bldg10' ? '#8fa9be' : '#8199b3';
    for (let i = 0; i < 24; i++) { const x = v.xl + i * 9 + hash(i) * 4, h = 14 + hash(i * 2.2) * (id === 'oku5' ? 16 : 30); cx.fillRect(x, 330 - h + (id === 'oku5' ? -120 : 0), 8, h + 400); }
    wall(id === 'condo' ? '#c9d6e4' : '#dccfb2', 86);
    windows(100, id === 'condo' ? '#6fb0e0' : '#8fd0ee', id === 'oku5' ? 24 : 20);
    cx.fillStyle = '#7a6a60'; cx.fillRect(v.xl - 8, 82, 41 - v.xl, 5); cx.strokeRect(v.xl - 8, 82, 41 - v.xl, 5);   // 屋上のふち
    cx.fillStyle = '#9a8a80'; cx.fillRect(28, 78, 4, 9);                                                          // 手すりの端
    if (id === 'oku5') { cx.strokeStyle = '#555'; cx.lineWidth = 0.8; cx.beginPath(); cx.moveTo(4, 82); cx.lineTo(4, 50); cx.stroke(); cx.fillStyle = '#e8453c'; cx.beginPath(); cx.arc(4, 49, 1.4, 0, 6.3); cx.fill(); }   // アンテナ
    if (id === 'bldg10') { cx.fillStyle = '#b08a60'; cx.fillRect(-2, 56, 12, 20); cx.strokeRect(-2, 56, 12, 20); cx.fillStyle = '#8a6a48'; cx.fillRect(0, 76, 2, 6); cx.fillRect(7, 76, 2, 6); cx.beginPath(); cx.moveTo(-3, 56); cx.lineTo(4, 50); cx.lineTo(11, 56); cx.closePath(); cx.fill(); cx.stroke(); }   // 給水タンク
    if (id === 'condo') {   // ヘリポート
      cx.fillStyle = '#e8c840'; cx.beginPath(); cx.arc(8, 77, 6, 0, 6.3); cx.fill(); cx.fillStyle = '#7a6a60'; cx.fillRect(2, 75, 12, 2);
      cx.strokeStyle = '#7a6a60'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(5.6, 73); cx.lineTo(5.6, 81); cx.moveTo(10.4, 73); cx.lineTo(10.4, 81); cx.moveTo(5.6, 77); cx.lineTo(10.4, 77); cx.stroke();
    }
  } else if (id === 'tower') {
    cx.strokeStyle = '#a8321f'; cx.lineWidth = 0.9; cx.fillStyle = '#d4513a';
    cx.beginPath(); cx.moveTo(v.xl - 8, 86); cx.lineTo(30, 86); cx.lineTo(24, 700); cx.lineTo(-6, 700); cx.lineTo(v.xl - 8, 86); cx.closePath(); cx.globalAlpha = 0.35; cx.fill(); cx.globalAlpha = 1;
    cx.lineWidth = 0.7;
    for (let y = 100; y < 600; y += 22) { cx.beginPath(); cx.moveTo(-8 + (y - 86) * 0.04, y); cx.lineTo(26 - (y - 86) * 0.01, y + 22); cx.moveTo(26 - (y - 86) * 0.01, y); cx.lineTo(-8 + (y - 86) * 0.04, y + 22); cx.stroke(); }
    cx.fillStyle = '#e9ecef'; cx.fillRect(v.xl - 8, 80, 41 - v.xl, 8); cx.strokeStyle = '#5a4a3a'; cx.strokeRect(v.xl - 8, 80, 41 - v.xl, 8);   // 展望台の床
    cx.fillStyle = '#cfd6dd'; cx.fillRect(v.xl - 8, 76, 3, 5);
    cx.fillStyle = '#fff'; cx.strokeStyle = '#a8321f'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(4, 80); cx.lineTo(4, -120); cx.stroke();   // 電波塔の先
    cx.strokeStyle = '#fff'; cx.setLineDash([6, 6]); cx.beginPath(); cx.moveTo(4, 80); cx.lineTo(4, -120); cx.stroke(); cx.setLineDash([]);
  } else if (id === 'balloon') {
    // 気球の下のかご・ロープ・膨らんだ布
    const cols = ['#e8453c', '#ffe06a', '#4aa8ff', '#fff'];
    for (let i = 0; i < 6; i++) { cx.fillStyle = cols[i % 4]; cx.beginPath(); cx.ellipse(8, 10, 40, 52, 0, i * Math.PI / 3, (i + 1) * Math.PI / 3); cx.lineTo(8, 10); cx.fill(); }
    cx.strokeStyle = '#7a5a3a'; cx.lineWidth = 0.5;
    cx.beginPath(); cx.moveTo(-14, 52); cx.lineTo(-4, 86); cx.moveTo(30, 48); cx.lineTo(24, 86); cx.moveTo(8, 62); cx.lineTo(8, 86); cx.stroke();
    cx.fillStyle = '#b8864a'; rr(cx, -8, 84, 36, 30, 3); cx.fill(); cx.stroke();
    cx.strokeStyle = '#8a6030'; cx.lineWidth = 0.5; for (let i = 0; i < 6; i++) { cx.beginPath(); cx.moveTo(-8 + i * 6.5, 84); cx.lineTo(-8 + i * 6.5, 114); cx.stroke(); } for (let j = 0; j < 3; j++) { cx.beginPath(); cx.moveTo(-8, 92 + j * 8); cx.lineTo(28, 92 + j * 8); cx.stroke(); }
    cx.fillStyle = '#ffb02a'; cx.beginPath(); cx.moveTo(8, 70); cx.quadraticCurveTo(12, 78, 8, 84); cx.quadraticCurveTo(4, 78, 8, 70); cx.fill();   // バーナーの炎
  } else if (id === 'jet') {
    cx.fillStyle = '#c3cdd6'; cx.beginPath(); cx.moveTo(26, 118); cx.lineTo(96, 150); cx.lineTo(98, 156); cx.lineTo(24, 134); cx.closePath(); cx.fill(); cx.strokeStyle = '#7a8794'; cx.stroke();   // 翼
    cx.fillStyle = '#9aa6b2'; cx.fillRect(58, 146, 12, 8); cx.strokeRect(58, 146, 12, 8);                                                                                                         // エンジン
    cx.fillStyle = '#f4f7fa'; cx.fillRect(v.xl - 8, 30, 38 - v.xl, 120); cx.strokeStyle = '#7a8794'; cx.strokeRect(v.xl - 8, 30, 38 - v.xl, 120);                                                   // 機体
    cx.fillStyle = '#4a78c8'; cx.fillRect(v.xl - 8, 100, 38 - v.xl, 6);
    cx.fillStyle = '#fff3dc'; cx.fillRect(22, 44, 6, 36); cx.fillStyle = '#d8e8f4'; for (let x = Math.floor(v.xl / 12) * 12 - 2; x < 16; x += 12) { rr(cx, x, 56, 6, 9, 2.5); cx.fill(); }
    cx.fillStyle = '#f4f7fa'; cx.fillRect(22, 30, 8, 14); cx.fillRect(22, 80, 8, 20);
    cx.strokeRect(22, 44, 6, 36);
  } else if (id === 'iss') {
    cx.fillStyle = '#26417a'; cx.fillRect(36, 6, 62, 26); cx.fillRect(36, 120, 62, 26); cx.strokeStyle = '#6f93e0'; cx.lineWidth = 0.4;
    for (let i = 0; i <= 8; i++) { cx.beginPath(); cx.moveTo(36 + i * 7.75, 6); cx.lineTo(36 + i * 7.75, 32); cx.moveTo(36 + i * 7.75, 120); cx.lineTo(36 + i * 7.75, 146); cx.stroke(); }
    for (let j = 1; j < 3; j++) { cx.beginPath(); cx.moveTo(36, 6 + j * 8.7); cx.lineTo(98, 6 + j * 8.7); cx.moveTo(36, 120 + j * 8.7); cx.lineTo(98, 120 + j * 8.7); cx.stroke(); }
    cx.strokeStyle = '#8a929c'; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(34, 32); cx.lineTo(34, 120); cx.stroke();
    cx.fillStyle = '#dfe3ea'; cx.fillRect(v.xl - 8, 36, 40 - v.xl, 72); cx.strokeStyle = '#6a7380'; cx.lineWidth = 0.7; cx.strokeRect(v.xl - 8, 36, 40 - v.xl, 72);
    for (let x = Math.floor(v.xl / 10) * 10; x < 30; x += 10) { cx.beginPath(); cx.moveTo(x, 36); cx.lineTo(x, 108); cx.stroke(); }
    cx.fillStyle = '#10182e'; cx.fillRect(22, 44, 6, 36); cx.strokeRect(22, 44, 6, 36);
    // 地球（下から近づく）
    const eg = cx.createRadialGradient(50, 520, 280, 50, 520, 330); eg.addColorStop(0, '#2d7fd0'); eg.addColorStop(1, '#7fd0ff');
    cx.globalAlpha = 1 - clamp((fallK - 0.5) * 2, 0, 1);   // 近づくと昼の空にとけていく
    cx.fillStyle = eg; cx.beginPath(); cx.arc(50, 520, 330, 0, 6.3); cx.fill();
    cx.fillStyle = '#ffffffaa'; for (let i = 0; i < 8; i++) cloudAt(v.xl + hash(i * 4.4) * (v.xr - v.xl), 200 + i * 24, 1.2);
    cx.globalAlpha = 1;
  } else if (id === 'moon') {
    cx.fillStyle = '#9a9aa5'; cx.beginPath(); cx.moveTo(v.xl - 8, 86); cx.lineTo(24, 86); cx.quadraticCurveTo(34, 88, 38, 110); cx.lineTo(44, 700); cx.lineTo(v.xl - 8, 700); cx.closePath(); cx.fill(); cx.strokeStyle = '#6a6a75'; cx.stroke();
    cx.fillStyle = '#8a8a95'; for (const [x, y, r] of [[2, 100, 5], [16, 128, 7], [-6, 150, 6], [10, 180, 8]]) { cx.beginPath(); cx.ellipse(x, y, r, r * 0.4, 0, 0, 6.3); cx.fill(); }
    cx.fillStyle = '#2d7fd0'; cx.beginPath(); cx.arc(80, 26, 9, 0, 6.3); cx.fill(); cx.fillStyle = '#5dbb63'; cx.beginPath(); cx.arc(77, 24, 3.4, 0, 6.3); cx.arc(83, 30, 2.4, 0, 6.3); cx.fill();
    cx.fillStyle = '#ffffffcc'; cx.beginPath(); cx.arc(82, 22, 2, 0, 6.3); cx.fill();
    const eg = cx.createRadialGradient(50, 520, 280, 50, 520, 330); eg.addColorStop(0, '#2d7fd0'); eg.addColorStop(1, '#7fd0ff');
    cx.globalAlpha = 1 - clamp((fallK - 0.5) * 2, 0, 1);
    cx.fillStyle = eg; cx.beginPath(); cx.arc(50, 700, 330, 0, 6.3); cx.fill(); cx.globalAlpha = 1;
  }
  cx.restore();
}

// 落下中の速度線（高いほど濃い）
function drawSpeedLines(tv, k) {
  if (k <= 0.02) return;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.strokeStyle = 'rgba(255,255,255,' + (0.55 * k).toFixed(2) + ')'; cx.lineCap = 'round';
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x = (hash(i * 1.7) * 1.1 - 0.05) * W, sp = 1.6 + hash(i * 3.3) * 2.2, len = (0.12 + hash(i * 5.1) * 0.18) * H * (0.5 + k);
    const y = ((tv * sp * H * 0.9 + hash(i * 7.9) * H) % (H + len)) - len;
    cx.lineWidth = (0.6 + hash(i * 2.1) * 1.4) * Math.max(1, S * 0.12);
    cx.beginPath(); cx.moveTo(x, H - y); cx.lineTo(x, H - y - len); cx.stroke();   // 上へ流れる
  }
}

// 波線（上の場面と下の小窓の境目）
function drawDivider() {
  cx.fillStyle = '#ffffff'; cx.beginPath();
  const v = viewRect();
  cx.moveTo(v.xl, DIV.up);
  for (let x = v.xl; x <= v.xr; x += 2) cx.lineTo(x, DIV.up + 1 + Math.sin(x * 0.9) * 1.1);
  for (let x = v.xr; x >= v.xl; x -= 2) cx.lineTo(x, DIV.low - 1 + Math.sin(x * 0.9 + 1.8) * 1.1);
  cx.closePath(); cx.fill();
  cx.strokeStyle = '#3a4a7a'; cx.lineWidth = 0.5;
  cx.beginPath(); for (let x = v.xl; x <= v.xr; x += 2) { const y = DIV.up + 1 + Math.sin(x * 0.9) * 1.1; if (x === v.xl) cx.moveTo(x, y); else cx.lineTo(x, y); } cx.stroke();
  cx.beginPath(); for (let x = v.xl; x <= v.xr; x += 2) { const y = DIV.low - 1 + Math.sin(x * 0.9 + 1.8) * 1.1; if (x === v.xl) cx.moveTo(x, y); else cx.lineTo(x, y); } cx.stroke();
}
// 下の小窓：目の位置の目印（上向きに揺れる三角）
function drawEyeMarker(tv) {
  const fx = Game.faceX(tv), y = CFG.faceY - 9 + Math.sin(tv * 6) * 0.8;
  cx.fillStyle = '#ffe14d'; cx.strokeStyle = '#7a5a10'; cx.lineWidth = 0.4;
  cx.beginPath(); cx.moveTo(fx, y + 4); cx.lineTo(fx - 2.6, y - 1); cx.lineTo(fx + 2.6, y - 1); cx.closePath(); cx.fill(); cx.stroke();
}

function lowerScene(tv, withSun) {
  drawLowerEnv(tv, withSun);
  drawPole(tv, POLE.x, 118, 12);
  drawWindDust(tv, 118, 150);
  drawPerson(tv);
  const d = Game.drop;
  drawDropAndSplash(tv, !(d && d.judged));   // 判定のあと（地面まで落ちる滴・しぶき）だけ世界の座標で描く
}

function renderTall(tv, lv) {
  const id = lv.id, m = Game.mode, skyU = SKY_UP[id], idx = Game.stage;
  if (m === 'title' || m === 'aim') {
    // 狙う間：上の場面と、下の小窓（下の人）
    cx.save(); setCam(1, 0, 0, 0, 0);
    cx.beginPath(); cx.rect(-1e4, -1e4, 2e4, 1e4 + DIV.up); cx.clip();
    cx.fillStyle = skyGrad(skyU[0], skyU[1], -40, DIV.up); cx.fillRect(-1e4, -1e4, 2e4, 2e4);
    if (SPACE[id]) drawStars(1, 0, tv); else drawCloudLayer(tv, 0, 0.7);
    drawUpper(id, 0, tv, 0);
    drawWindDust(tv, 20, 100);
    drawRig(lv, tv);
    cx.restore();
    cx.save(); setCam(1, 0, 0, 0, 0);
    cx.beginPath(); cx.rect(-1e4, DIV.low, 2e4, 1e4); cx.clip();
    cx.fillStyle = skyGrad(SKY_LOW[0], SKY_LOW[1], DIV.low - 10, CFG.groundY); cx.fillRect(-1e4, DIV.low - 1, 2e4, 1e4);
    lowerScene(tv, false);
    drawEyeMarker(tv);
    cx.restore();
    setCam(1, 0, 0, 0, 0);
    drawDivider();
    drawGuide(lv, DIV.up + 6); cx.save(); cx.beginPath(); cx.rect(-1e4, DIV.low, 2e4, 1e4); cx.clip(); drawGuide(lv, CFG.faceY - 11); cx.restore();
    return;
  }
  // 落ちている間と、結果：滴を追って下へ → 下の人の場面が上がってくる → 顔のアップ
  const p = m === 'fall' ? Game.progress() : 1, c = camFor(p), d = Game.drop;
  // 空の色：宇宙の段階は、星空 → 大気圏 → 昼の空 → 地上へ、はっきり変わっていく
  const k = SPACE[id] ? ease(clamp((p - 0.1) / 0.65, 0, 1)) : clamp(Math.pow(p, 0.8), 0, 1);
  const heat = heatAt(p, lv);
  fillScreen(mixc(skyU[0], SKY_LOW[0], k), mixc(skyU[1], SKY_LOW[1], k));
  setCam(1, 0, 0, 0, 0);
  const fx = Game.faceX(tv);
  if (c.q < 1) {
    const ys = -(150 * c.scroll + 300 * c.e);
    if (SPACE[id]) { drawStars(1 - k, ys, tv); drawCloudLayer(tv, ys * 1.6, 0.6 * clamp((p - 0.35) / 0.35, 0, 1)); } else drawCloudLayer(tv, ys * 1.6, 0.6);
    drawUpper(id, ys, tv, k);
    cx.save(); cx.translate(0, ys); drawRig(lv, tv); cx.restore();
  }
  if (c.q > 0) {
    const cxk = lerp(50, fx, c.e), ysk = lerp(330, 118, c.e);
    setCam(c.zoom, cxk, CFG.faceY, 50, ysk);
    lowerScene(tv, true);
  }
  setCam(1, 0, 0, 0, 0);
  if (heat > 0.02 && m === 'fall') {   // 大気圏のまぶしさ：画面の下から赤くそまる
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const g = cx.createLinearGradient(0, H, 0, H * 0.25); g.addColorStop(0, 'rgba(255,110,40,' + (0.55 * heat).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,80,30,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    setCam(1, 0, 0, 0, 0);
  }
  if (m === 'fall' && d && !d.judged) {
    const cxk = lerp(50, fx, c.e), sx = 50 + (d.x - cxk) * c.zoom, sy = lerp(lv.dropY0 + 2, 118, c.q);
    drawSpeedLines(tv, clamp(p * 3, 0, 1) * (1 - c.e * 0.85) * (0.4 + 0.6 * idx / LAST));
    setCam(1, 0, 0, 0, 0);
    const dr = 1.25 * (1 + (c.zoom - 1) * 0.9);
    if (heat > 0.02) drawFireball(sx, sy, dr, heat, tv, d.vx);   // 大気圏で赤く光って、尾を引く
    else drawDrop(sx, sy, dr);
  }
}

// 大気圏で赤く光る滴（先が白く熱く、後ろに尾を引く）
function drawFireball(x, y, r, heat, tv, vx) {
  const lean = clamp(-vx * 0.04, -1.2, 1.2), L = (14 + 34 * heat) * (r / 1.25) * 0.8, N = 10;
  const passes = [['rgba(255,60,25,0.55)', 1.0], ['rgba(255,150,40,0.8)', 0.62], ['rgba(255,245,190,0.95)', 0.3]];
  for (const [col, wk] of passes) {
    cx.fillStyle = col; cx.beginPath();
    const side = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = r * 1.9 * wk * (1 - t) * (0.7 + 0.3 * heat), px = x + lean * t * L * 0.5 + Math.sin(tv * 26 + t * 9) * 0.9 * t * heat, py = y - r * 0.4 - t * L;
      side.push([px, py, w]);
    }
    cx.moveTo(side[0][0] - side[0][2], side[0][1]);
    for (const q of side) cx.lineTo(q[0] - q[2], q[1]);
    for (let i = N; i >= 0; i--) cx.lineTo(side[i][0] + side[i][2], side[i][1]);
    cx.closePath(); cx.fill();
  }
  const g = cx.createRadialGradient(x, y, 0, x, y, r * 4.5 * (0.6 + 0.4 * heat));
  g.addColorStop(0, 'rgba(255,250,200,' + (0.9 * heat).toFixed(2) + ')'); g.addColorStop(0.35, 'rgba(255,120,40,' + (0.6 * heat).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,60,20,0)');
  cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r * 4.5, 0, 6.3); cx.fill();
  cx.fillStyle = '#fff6c8'; cx.beginPath(); cx.arc(x, y, r * 1.05, 0, 6.3); cx.fill();   // 白熱した滴
}

function render() {
  const tv = Game.t + Game.acc;   // 動きをなめらかに見せる時刻
  const lv = Game.lv();
  if (lv.view === 'cross') renderCross(tv, lv); else renderTall(tv, lv);
  // 段階が変わった直後は、白からすっと現れる
  const st = Game.stageTime(Game.t + Game.acc);
  if (Game.mode === 'aim' && st < 0.5) {
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.fillStyle = 'rgba(255,255,255,' + (1 - st / 0.5).toFixed(2) + ')'; cx.fillRect(0, 0, W, H);
  }
}
