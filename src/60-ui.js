// ===== 操作・ループ・表示 =====
let last = 0, activePointer = null, downX = 0, resKey = -1;

function bindUI() {
  // 画面のどこでも：置く→（左右にドラッグ）→離すと 1 滴。指ごとではなく最初の 1 本だけ見る
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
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
  $('lvH').textContent = lv.height; $('lvN').textContent = lv.name;
  const res = $('res');
  if (m === 'result' && Game.result) {
    if (resKey !== Game.tries) {
      resKey = Game.tries;
      const r = Game.result, msg = CFG.msgs[r.part];
      $('resBig').textContent = msg[0]; $('resSub').textContent = msg[1];
      res.classList.remove('on', 'win', 'lose'); void res.offsetWidth;
      res.classList.add('on', r.kind === 'success' ? 'win' : 'lose');
    }
  } else if (resKey !== -1) {
    resKey = -1; res.classList.remove('on', 'win', 'lose');
  }
  $('again').classList.toggle('on', Game.canRetry());
}

function frame(ts) {
  const dt = last ? Math.min((ts - last) / 1000, 0.1) : 0;
  last = ts;
  Game.step(dt);
  Game.events.length = 0;
  updateHud();
  render();
  requestAnimationFrame(frame);
}
