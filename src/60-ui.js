// ===== 操作・ループ・表示 =====
let last = 0, activePointer = null, downX = 0, resKey = -1, certOn = false, certFile = null, certData = null;

function bindUI() {
  // 画面のどこでも：置く→（左右にドラッグ）→離すと 1 滴。指ごとではなく最初の 1 本だけ見る
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    Snd.init();   // 最初のタップで音を始める
    if (activePointer !== null) return;
    activePointer = e.pointerId; downX = e.clientX;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    Game.onDown();
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== activePointer) return;
    Game.onMove((e.clientX - downX) / S);   // 指の移動量（px）を世界の単位へ
  });
  const up = e => {
    if (e.pointerId !== activePointer) return;
    activePointer = null;
    if (e.type === 'pointercancel') Game.onCancel(); else Game.onUp();
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && isCertTarget(e.target)) return;   // 認定証のボタンの操作は、再挑戦にしない
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.preventDefault();
    if (e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow')) Snd.init();
    Game.onKey(e, true);
  });
  window.addEventListener('keyup', e => Game.onKey(e, false));
  window.addEventListener('blur', () => { Game.clearInput(); activePointer = null; });

  // ダブルタップ拡大・ピンチを止める（iOS）。認定証の中のボタンは普通に押せるように
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault());
  let lastTouchEnd = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (!isCertTarget(e.target) && n - lastTouchEnd < 350) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
  document.addEventListener('touchmove', e => { if (!isCertTarget(e.target)) e.preventDefault(); }, { passive: false });
  window.addEventListener('resize', () => { resize(); if (certOn) layoutCert(); });

  // 認定証のボタン（ゲームの入力とは別。押しても、ほかの再挑戦のタップにはならない）
  $('again').addEventListener('click', () => { Game.onConfirm(); $('again').blur(); });
  $('share').addEventListener('click', () => { share(); $('share').blur(); });
}

// 状態に合わせて、文字の表示を切り替える
function updateHud() {
  const m = Game.mode, lv = Game.lv();
  $('title').classList.toggle('hide', m !== 'title');
  $('lvl').classList.toggle('on', m !== 'title' && m !== 'over');
  $('lvH').textContent = lv.height; $('lvN').textContent = lv.name; $('lvS').textContent = (Game.stage + 1) + ' / ' + CFG.levels.length;
  // タイトルの自己ベスト（記録があるときだけ、小さく）
  const tb = $('tbest'), has = Game.rec.best > 0;
  tb.hidden = !has;
  if (has) tb.textContent = '自己ベスト ' + CFG.levels[Game.rec.best - 1].height;
  // 落下中は「あと◯◯」が減っていく
  const rem = $('rem');
  rem.classList.toggle('on', m === 'fall');
  if (m === 'fall') rem.textContent = 'あと ' + fmtDist(lv.meters * (1 - Game.progress()));
  // 結果：認定証
  const over = m === 'over';
  if (over && !certOn) { fillCert(); layoutCert(); }
  certOn = over;
  $('cert').classList.toggle('show', over);
  $('cert').classList.toggle('ready', over && Game.canRetry());
  // 判定の大きな文字
  const res = $('res');
  if (m === 'result' && Game.result) {
    if (resKey !== Game.tries) {
      resKey = Game.tries;
      const r = Game.result, win = r.kind === 'success', msg = win ? reactionFor(r.stage).msg : CFG.msgs[r.part];
      $('resBig').textContent = msg[0]; $('resSub').textContent = msg[1];
      $('resBig').style.fontSize = Math.min(win ? 17 + 1.4 * reactionFor(r.stage).tier : 17, 88 / msg[0].length) + 'cqw';   // 高い段階ほど大きく。文字数が多くても枠に収める
      res.classList.remove('on', 'win', 'lose'); void res.offsetWidth;
      res.classList.add('on', r.kind === 'success' ? 'win' : 'lose');
    }
  } else if (resKey !== -1) {
    resKey = -1; res.classList.remove('on', 'win', 'lose');
  }
}

// 文を「、」「。」「？」で区切って、言葉の途中では改行しない
function phrases(t) { return t.split(/(?<=[、。？])/).map(p => '<span class="nb">' + p + '</span>').join(''); }

// 段階の一覧：着いたことのない段階は「？？？」
function chipsHtml() {
  let h = '';
  for (let i = 0; i < CFG.levels.length; i++) {
    const lab = stageLabel(i, Game.rec.seenMax);
    const cls = 'chip' + (lab.seen ? ' on' : '') + (i <= Game.reached ? ' ok' : '') + (i === Game.stage && !Game.allClear ? ' cur' : '');
    h += '<div class="' + cls + '"><i>' + (i + 1) + '</i><b>' + lab.height + '</b></div>';
  }
  return h;
}

// 認定証の中身を入れる（画面の部品と、共有用の画像）
function fillCert() {
  const c = Game.cert(); certData = c;
  const el = $('cert');
  el.classList.remove('full', 'mid', 'zero'); el.classList.add(c.kind);
  $('cRank').textContent = c.title;
  $('cSeal').textContent = c.kind === 'zero' ? '挑戦' : c.kind === 'full' ? '満点' : (c.reached + 1) + '段';
  $('cHead').innerHTML = c.kind === 'zero' ? phrases(c.headline) : '<span class="nb">' + c.place + '</span><span class="nb">から</span><span class="nb">目薬を差した</span>';
  $('cH').textContent = c.height;
  $('cLine').innerHTML = phrases(c.line);
  $('cBest').innerHTML = c.best ? '自己ベスト <b>' + c.best + '</b>' : '';
  $('cNew').hidden = !c.newRecord;
  $('cDate').textContent = c.date;
  $('cChips').innerHTML = chipsHtml();
  certFile = null;
  try { certImage(c).toBlob(b => { try { if (b) certFile = new File([b], 'nikai-megusuri.png', { type: 'image/png' }); } catch (_) {} }, 'image/png'); } catch (_) {}
}
// 画面の大きさに合わせて、認定証を拡大・縮小して中央に置く（縦長は幅 400px、横長は幅 700px の設計）
function layoutCert() {
  const el = $('cert');
  el.classList.toggle('wide', W / H >= 1.4);
  const w = el.offsetWidth, h = el.offsetHeight, s = Math.min(W * 0.94 / w, H * 0.94 / h, 1.6);
  el.style.transform = 'scale(' + s.toFixed(4) + ')';
  el.style.left = Math.max(0, (W - w * s) / 2) + 'px'; el.style.top = Math.max(0, (H - h * s) / 2) + 'px';
}

// 共有用の認定証の画像（canvas。720 × 940）
function certImage(c) {
  const cvs = document.createElement('canvas'); cvs.width = 720; cvs.height = 940;
  const g = cvs.getContext('2d'), F = '"Hiragino Maru Gothic ProN","Yu Gothic UI",Meiryo,sans-serif';
  const pal = c.kind === 'full' ? { a: '#fff4c2', b: '#ffd25a', bd: '#b8860b', inn: '#fff3b0', ct: '#8a4a00', rank: '#a3190f' }
    : c.kind === 'zero' ? { a: '#f3f5f9', b: '#e7ebf2', bd: '#5d6b86', inn: '#b8c2d6', ct: '#3a4a6a', rank: '#4a5a7a' }
      : { a: '#fffaf0', b: '#fff3dc', bd: '#7a4a22', inn: '#e9c36a', ct: '#7a1f1a', rank: '#c8321f' };
  const text = (s, x, y, size, col, w, maxW, align) => {   // 幅に収まるまで文字を小さくして描く
    g.font = w + ' ' + size + 'px ' + F;
    while (g.measureText(s).width > maxW && size > 12) { size -= 1; g.font = w + ' ' + size + 'px ' + F; }
    g.fillStyle = col; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
  };
  const sky = g.createLinearGradient(0, 0, 0, 940); sky.addColorStop(0, '#9fdcff'); sky.addColorStop(1, '#eaf8ff'); g.fillStyle = sky; g.fillRect(0, 0, 720, 940);
  const bg = g.createLinearGradient(0, 30, 720, 910); bg.addColorStop(0, pal.a); bg.addColorStop(1, pal.b);
  rr(g, 30, 30, 660, 880, 26); g.fillStyle = bg; g.fill(); g.lineWidth = 12; g.strokeStyle = pal.bd; g.stroke();
  rr(g, 48, 48, 624, 844, 18); g.lineWidth = 4; g.strokeStyle = pal.inn; g.stroke();
  text(CFG.certTitle.split(' ').join('　'), 360, 118, 44, pal.ct, '900', 560);   // 題字
  g.fillStyle = pal.bd; g.fillRect(90, 140, 540, 4);
  text('挑戦者 殿', 90, 196, 26, '#7a6a58', 'bold', 200, 'left');
  text(c.title, 90, 262, 66, pal.rank, '900', 400, 'left');
  g.save(); g.translate(580, 232); g.rotate(-0.24); g.beginPath(); g.arc(0, 0, 60, 0, 6.3); g.lineWidth = 8; g.strokeStyle = pal.rank; g.stroke();
  text(c.kind === 'zero' ? '挑戦' : c.kind === 'full' ? '満点' : (c.reached + 1) + '段', 0, 14, 40, pal.rank, '900', 90); g.restore();
  if (c.kind === 'zero') { const p = c.headline.split(/(?<=、)/); text(p[0], 360, 356, 52, '#2b2b3a', '900', 560); text(p[1], 360, 420, 52, '#2b2b3a', '900', 560); }
  else { text(c.place, 360, 358, 54, '#2b2b3a', '900', 560); text('から目薬を差した', 360, 424, 46, '#2b2b3a', '900', 560); }
  text('高さ', 110, 560, 34, '#7a6a58', 'bold', 100, 'left');
  text(c.height, 400, 586, 168, '#2b2b3a', '900', 470);
  text(c.line, 360, 676, 32, '#5a4a3a', 'bold', 600);   // 長ければ文字を小さくして 1 行に
  if (c.best) {
    text('自己ベスト ' + c.best, c.newRecord ? 300 : 360, 744, 34, '#2b2b3a', 'bold', 420);
    if (c.newRecord) { rr(g, 508, 714, 130, 40, 20); g.fillStyle = '#e0902a'; g.fill(); text('新記録', 573, 744, 26, '#fff', 'bold', 110); }
  }
  text(c.date, 360, 790, 26, '#7a6a58', 'bold', 400);
  for (let i = 0; i < 10; i++) {   // 着いた高さの一覧（未到達は？？？）
    const lab = stageLabel(i, Game.rec.seenMax), x = 78 + (i % 5) * 118, y = 812 + Math.floor(i / 5) * 46;
    rr(g, x, y, 108, 40, 8); g.fillStyle = i <= Game.reached ? '#ffe9a6' : lab.seen ? '#ffffff' : '#e6eaf3'; g.fill();
    text(lab.height, x + 54, y + 27, 22, lab.seen ? '#2b2b3a' : '#a6b0c6', '900', 98);
  }
  text(CFG.shareUrl.replace('https://', ''), 360, 924, 20, '#7a6a58', 'bold', 560);
  return cvs;
}

// Xで共有：スマホ＝画像つき（Web Share API）／PC など画像を送れない環境＝X の投稿画面（文章＋URL）
function share() {
  const c = certData || Game.cert();
  try {
    if (certFile && navigator.canShare && navigator.canShare({ files: [certFile] })) {
      navigator.share({ files: [certFile], text: shareBody(c) }).catch(() => {});
      return;
    }
  } catch (_) {}
  window.open(tweetUrl(c), '_blank', 'noopener');
}

// ゲームの中の出来事に合わせて、音を鳴らす
function handleEvents() {
  for (const e of Game.events) {
    if (e.type === 'drop') { Snd.play('drop'); Snd.windStart(); }
    else if (e.type === 'result') { Snd.windStop(); Snd.result(Game.result); }
    else if (e.type === 'ground') Snd.play('potata');
    else if (e.type === 'next') Snd.play('stageup');
  }
  Game.events.length = 0;
  if (Game.mode === 'fall') Snd.windSet(windLevel(Game.stage, Game.progress())); else if (Snd.windNode) Snd.windStop();
}

function frame(ts) {
  const dt = last ? Math.min((ts - last) / 1000, 0.1) : 0;
  last = ts;
  Game.step(dt * Game.slowFactor());   // 高い段階で顔に近づいたら、スローモーション
  handleEvents();
  updateHud();
  render();
  requestAnimationFrame(frame);
}
