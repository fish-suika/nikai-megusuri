// ===== 操作・ループ・表示 =====
let last = 0, activePointer = null, downX = 0, resKey = -1;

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
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.preventDefault();
    if (e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow')) Snd.init();
    Game.onKey(e, true);
  });
  window.addEventListener('keyup', e => Game.onKey(e, false));
  window.addEventListener('blur', () => { Game.clearInput(); activePointer = null; });

  // ダブルタップ拡大・ピンチを止める（iOS）
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault());
  let lastTouchEnd = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 350) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  window.addEventListener('resize', resize);
}

// 状態に合わせて、文字の表示を切り替える
function updateHud() {
  const m = Game.mode, lv = Game.lv();
  $('title').classList.toggle('hide', m !== 'title');
  $('lvl').classList.toggle('on', m !== 'title');
  $('lvH').textContent = lv.height; $('lvN').textContent = lv.name; $('lvS').textContent = (Game.stage + 1) + ' / ' + CFG.levels.length;
  // 落下中は「あと◯◯」が減っていく
  const rem = $('rem');
  rem.classList.toggle('on', m === 'fall');
  if (m === 'fall') rem.textContent = 'あと ' + fmtDist(lv.meters * (1 - Game.progress()));
  // 結果の画面（仮）
  const ov = $('over');
  if (m === 'over' && !ov.classList.contains('on')) fillOver();
  ov.classList.toggle('on', m === 'over');
  ov.classList.toggle('clear', Game.allClear);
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
  $('again').classList.toggle('on', Game.canRetry());
}

// 段階の一覧：着いたことのない段階は「？？？」
function fillChips() {
  let h = '';
  for (let i = 0; i < CFG.levels.length; i++) {
    const lab = stageLabel(i, Game.rec.seenMax);
    const cls = 'chip' + (lab.seen ? ' on' : '') + (i <= Game.reached ? ' ok' : '') + (i === Game.stage && !Game.allClear ? ' cur' : '');
    h += '<div class="' + cls + '"><i>' + (i + 1) + '</i><b>' + lab.height + '</b></div>';
  }
  $('ovC').innerHTML = h;
}

function fillOver() {
  fillChips();
  const L = CFG.levels, r = Game.reached;
  if (Game.allClear) { $('ovH').textContent = '全クリア！'; $('ovB').textContent = L[LAST].height; $('ovN').textContent = L[LAST].name + 'から'; $('ovS').textContent = '目薬を差した'; }
  else if (r >= 0) { $('ovH').textContent = 'ここまで入った'; $('ovB').textContent = L[r].height; $('ovN').textContent = L[r].name; $('ovS').textContent = '次の「' + L[Game.stage].name + '」で外れた'; }
  else { $('ovH').textContent = 'おしい！'; $('ovB').textContent = '0m'; $('ovN').textContent = L[Game.stage].name; $('ovS').textContent = 'で外れた'; }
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
