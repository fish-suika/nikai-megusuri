// ===== 自動テスト（画面を使わない）=====
(function () {
  const out = document.getElementById('out');
  let fail = 0, total = 0;
  function check(name, cond, note) {
    total++;
    if (!cond) fail++;
    const p = document.createElement('div');
    p.className = cond ? 'ok' : 'ng';
    p.textContent = (cond ? 'OK  ' : 'NG  ') + name + (note ? '  [' + note + ']' : '');
    out.appendChild(p);
  }
  function note(text) {
    const p = document.createElement('div');
    p.textContent = text;
    out.appendChild(p);
  }
  const H = CFG.h, LV = CFG.levels[0];
  function advance(sec) { const n = Math.round(sec / H); for (let i = 0; i < n; i++) Game.step(H); }
  function toAim() { Game.reset(); Game.begin(); Game.events.length = 0; }
  function toResult() { let n = 0; while (Game.mode !== 'result' && n++ < 120 * 10) Game.step(H); }
  // いまの時刻に離すと、目の中心から off の位置（横）に来るような離す位置を返す（風と、落ちる間のふらつきを読んだ狙い）
  function aimFor(off, tNow) {
    const s = simulateDrop(0, tNow === undefined ? Game.t : tNow, LV);   // x に関係なく、風で流れる量と着く時刻は同じ
    return faceXAt(s.t, LV) + off - s.x;
  }
  // 狙った位置で離して、結果が出るまで進める
  function shoot(x) { Game.dropperX = x; Game.release(); toResult(); return Game.result; }
  const fmt = v => v.toFixed(2);

  // --- 設定の整合 ---
  const P = CFG.faceParts;
  check('顔の部位が、おでこ→目→鼻→ほおの順にすき間なく並ぶ', P.map(p => p.id).join() === 'forehead,eye,nose,cheek' && P.every((p, i) => p.from < p.to && (i === 0 || P[i - 1].to === p.from)), P.map(p => p.id + '[' + p.from + ',' + p.to + ')').join(' '));
  check('目は中心から左右対称で、半分の幅は CFG.eyeHalf（' + CFG.eyeHalf + '）', P[1].from === -CFG.eyeHalf && P[1].to === CFG.eyeHalf);
  const sim0 = simulateDrop(50, 0, LV);
  check('落ちる時間は 0.9〜1.3 秒（二階）', sim0.fall > 0.9 && sim0.fall < 1.3, fmt(sim0.fall) + ' 秒');
  check('顔の高さ・出る高さ・地面の順（出る高さ < 顔 < 地面）で、結果の文字が 5 通りそろう', CFG.dropY0 < CFG.faceY && CFG.faceY < CFG.groundY && ['eye', 'forehead', 'nose', 'cheek', 'ground'].every(k => CFG.msgs[k] && CFG.msgs[k].length === 2));

  // --- 判定：目の範囲 → 成功、各部位 → 失敗 ---
  const mid = p => (p.from + p.to) / 2;
  check('目の中心・左右の端の内側 → eye', partAt(0) === 'eye' && partAt(CFG.eyeHalf - 0.01) === 'eye' && partAt(-CFG.eyeHalf) === 'eye' && partAt(-CFG.eyeHalf + 0.01) === 'eye');
  check('目のすぐ外：左 → おでこ、右 → 鼻', partAt(-CFG.eyeHalf - 0.01) === 'forehead' && partAt(CFG.eyeHalf + 0.01) === 'nose');
  check('各部位の真ん中で、その部位（おでこ・鼻・ほお）になる', partAt(mid(P[0])) === 'forehead' && partAt(mid(P[2])) === 'nose' && partAt(mid(P[3])) === 'cheek');
  check('顔の外（左右とも）は地面', partAt(P[0].from - 0.01) === 'ground' && partAt(P[3].to) === 'ground' && partAt(-60) === 'ground' && partAt(60) === 'ground' && partAt(1e9) === 'ground');
  {
    let seq = [], prev = '';
    for (let r = -50; r <= 50; r += 0.05) { const k = partAt(r); if (k !== prev) { seq.push(k); prev = k; } }
    check('左から右へ見ていくと 地面→おでこ→目→鼻→ほお→地面 の順に 1 回ずつ（飛び地がない）', seq.join() === 'ground,forehead,eye,nose,cheek,ground', seq.join());
  }

  // --- 風：滴が流れる向きと強さ ---
  {
    let tPos = 0, tNeg = 0, wPos = -1, wNeg = 1;
    for (let t = 0; t < 120; t += 0.01) { const w = windAt(t, LV); if (w > wPos) { wPos = w; tPos = t; } if (w < wNeg) { wNeg = w; tNeg = t; } }
    const a = simulateDrop(50, tPos - 0.55, LV), b = simulateDrop(50, tNeg - 0.55, LV);
    check('右向きの風のとき、滴は右へ流れる（離した位置 50 → ' + fmt(a.x) + '）', a.x > 50.5 && windAt(tPos, LV) > 0.3);
    check('左向きの風のとき、滴は左へ流れる（離した位置 50 → ' + fmt(b.x) + '）', b.x < 49.5 && windAt(tNeg, LV) < -0.3);
    const calm = { ...LV, windAmp: 0 };
    const c = simulateDrop(50, tPos - 0.55, calm);
    check('風がなければ、真下に落ちる', Math.abs(c.x - 50) < 1e-9);
    const strong = { ...LV, windAmp: LV.windAmp * 2 };
    const d2 = simulateDrop(50, tPos - 0.55, strong);
    check('風が強いほど（2 倍）流れる量も増える', Math.abs(d2.x - 50) > Math.abs(a.x - 50) * 1.7, fmt(a.x - 50) + ' → ' + fmt(d2.x - 50));
    // 本物のゲームの中でも、風の向きに流れる
    toAim(); advance(tPos - 0.55 - Game.t); const x0 = 50; const r = shoot(x0);
    check('ゲームの中でも、右向きの風で右へ（結果の横位置 ' + fmt(r.x) + ' > ' + x0 + '）', r.x > x0 + 0.5);
    const wmax = LV.windAmp * LV.windAccel, drift = 0.5 * wmax * sim0.fall * sim0.fall;
    note('二階の風：最大でも滴が流れるのは約 ' + fmt(drift) + '（目の半分の幅 ' + CFG.eyeHalf + ' に対して）');
  }

  // --- ふらつき ---
  {
    const A = LV.swayA1 + LV.swayA2;
    let mn = 1e9, mx = -1e9, vmax = 0, prev = faceXAt(0, LV);
    for (let t = 0.01; t < 600; t += 0.01) {
      const x = faceXAt(t, LV); mn = Math.min(mn, x); mx = Math.max(mx, x); vmax = Math.max(vmax, Math.abs(x - prev) / 0.01); prev = x;
    }
    check('ふらつきは中心 ' + CFG.faceBase + ' の左右 ' + fmt(A) + ' の範囲内（実測 ' + fmt(mn) + '〜' + fmt(mx) + '）', mn >= CFG.faceBase - A - 1e-9 && mx <= CFG.faceBase + A + 1e-9);
    check('ふらつきは両側へ大きく動く（片側 ' + fmt(LV.swayA1) + ' 以上は動く）', CFG.faceBase - mn > LV.swayA1 && mx - CFG.faceBase > LV.swayA1);
    check('ふらつきはゆっくり（最高速 ' + fmt(vmax) + ' 単位/秒 ≦ ' + fmt(LV.swayA1 * CFG.swayW1 + LV.swayA2 * CFG.swayW2) + '）', vmax <= LV.swayA1 * CFG.swayW1 + LV.swayA2 * CFG.swayW2 + 1e-6 && vmax < 8);
    check('顔のどこにも、画面の外へはみ出さず、目薬が届く範囲（' + CFG.dropMinX + '〜' + CFG.dropMaxX + '）の内側に目がある', mn + P[0].from > 0 && mx + P[3].to < CFG.fieldW && mn > CFG.dropMinX && mx < CFG.dropMaxX);
    const fx = []; for (let t = 0; t < 30; t += 0.5) fx.push(faceXAt(t, LV));
    check('ふらつきは時間で変わる（止まったままではない）', new Set(fx.map(v => v.toFixed(3))).size > 40);
  }

  // --- 流れ：タイトル→狙う→落下→結果→再挑戦 ---
  Game.reset();
  check('最初はタイトル', Game.mode === 'title' && !Game.holding && Game.drop === null);
  check('タイトルでスペース/Enter・タップ → 狙う（落とさない）', Game.onDown() === 'begin' && Game.mode === 'aim' && Game.drop === null && Game.events.some(e => e.type === 'begin'));
  check('そのタップを離しても落ちない（開始のタップはつかんだことにならない）', Game.onUp() === 'ignored' && Game.mode === 'aim' && Game.drop === null);
  Game.dropperX = 60; Game.onDown(); Game.onUp();
  check('狙う → 離す → 落下', Game.mode === 'fall' && Game.drop && Game.drop.x === 60 && Game.events.some(e => e.type === 'drop'));
  advance(0.3);
  check('落下中は滴が下へ動く', Game.mode === 'fall' && Game.drop.y > CFG.dropY0 + 1 && Game.drop.y < CFG.faceY);
  toResult();
  check('顔の高さに来たら結果', Game.mode === 'result' && Game.result && Game.result.t > 0 && Game.events.some(e => e.type === 'result'), Game.result && Game.result.part);
  check('結果の判定は顔の高さに来た瞬間（滴の高さ = 顔の高さ）', Math.abs(Game.drop.y - CFG.faceY) < 1e-9 || Game.drop.y > CFG.faceY);
  check('結果から 0.5 秒までは再挑戦できない', !Game.canRetry() && Game.onDown() === 'ignored' && Game.mode === 'result');
  advance(CFG.retryWait - 0.05);
  check('0.45 秒ではまだ再挑戦できない', !Game.canRetry() && Game.onConfirm() === 'ignored' && Game.mode === 'result');
  advance(0.1);
  check('0.5 秒後からは 1 タップで再挑戦（そのまま狙う画面へ）', Game.canRetry() && Game.onDown() === 'retry' && Game.mode === 'aim' && Game.drop === null && Game.result === null);
  check('再挑戦のタップを離しても落ちない', Game.onUp() === 'ignored' && Game.mode === 'aim');

  // --- 入力 ---
  toAim(); Game.dropperX = 50;
  check('置いただけでは落ちない（つかむだけ）', Game.onDown() === 'grab' && Game.holding && Game.mode === 'aim' && Game.drop === null);
  advance(3);
  check('3 秒つかんだままでも落ちない（離すまで落ちない）', Game.mode === 'aim' && Game.drop === null && Game.holding);
  Game.onMove(10);
  check('ドラッグした分だけ目薬が動く（相対移動：50 + 10）', Math.abs(Game.dropperX - 60) < 1e-9);
  Game.onMove(-7);
  check('指を戻せば目薬も戻る（置いた位置からの差で決まる：50 − 7）', Math.abs(Game.dropperX - 43) < 1e-9);
  Game.onMove(-500);
  check('左の端で止まる', Game.dropperX === CFG.dropMinX);
  Game.onMove(500);
  check('右の端で止まる', Game.dropperX === CFG.dropMaxX);
  Game.onMove(5);
  Game.onUp();
  check('離すと 1 滴落ちる（離した位置から）', Game.mode === 'fall' && Math.abs(Game.drop.x - Math.min(CFG.dropMaxX, 50 + 5)) < 1e-9, 'x=' + Game.drop.x);
  {
    const xBefore = Game.dropperX, mBefore = Game.mode;
    const r1 = Game.onDown(), mv = Game.onMove(30), r2 = Game.onUp(), r3 = Game.onConfirm();
    Game.onKey({ key: 'ArrowLeft' }, true); advance(0.2); Game.onKey({ key: 'ArrowLeft' }, false);
    check('落下中の入力はすべて無視（置く・動かす・離す・決定・矢印）', r1 === 'ignored' && mv === false && r2 === 'ignored' && r3 === 'ignored' && Game.dropperX === xBefore && mBefore === 'fall' && Game.drop.x !== undefined && Game.mode === 'fall', Game.mode);
    check('落下中に離しても 2 滴目は出ない（滴は 1 つ）', Game.tries === 0 && Game.drop.t0 !== undefined);
  }
  toResult();
  // 結果の途中で押したタップが、次の狙いに食い込まない
  advance(CFG.retryWait + 0.05);
  const xr0 = Game.dropperX; Game.onDown(); // retry
  Game.onMove(40);
  check('再挑戦のタップのまま横に動かしても目薬は動かない（つかんでいない）', Game.mode === 'aim' && Game.dropperX === xr0 && !Game.holding);
  toAim(); Game.dropperX = 50; Game.onDown(); Game.onMove(10); Game.onCancel(); Game.onMove(10);
  check('タッチが中断（cancel）されたら落とさず、目薬も止まる', Game.mode === 'aim' && Game.drop === null && Game.onUp() === 'ignored' && Math.abs(Game.dropperX - 60) < 1e-9);
  // 2 回目のドラッグは、いまの位置から相対で始まる
  Game.onDown(); Game.onMove(-20);
  check('次にドラッグするときは、いまの位置からの相対（60 − 20）', Math.abs(Game.dropperX - 40) < 1e-9);
  Game.onUp(); toResult();

  // キーボード
  toAim(); Game.dropperX = 50;
  Game.onKey({ key: 'ArrowRight' }, true); advance(0.5); Game.onKey({ key: 'ArrowRight' }, false); advance(0.5);
  check('→ を 0.5 秒押すと右へ ' + (CFG.keySpeed * 0.5) + '（離したら止まる）', Math.abs(Game.dropperX - (50 + CFG.keySpeed * 0.5)) < 0.1 && Game.mode === 'aim', fmt(Game.dropperX));
  Game.onKey({ key: 'ArrowLeft' }, true); advance(3); Game.onKey({ key: 'ArrowLeft' }, false);
  check('← を長く押すと左の端で止まる', Game.dropperX === CFG.dropMinX);
  Game.onKey({ key: 'ArrowLeft' }, true); Game.onKey({ key: 'ArrowRight' }, true); const xk = Game.dropperX; advance(0.3); Game.onKey({ key: 'ArrowLeft' }, false); Game.onKey({ key: 'ArrowRight' }, false);
  check('← と → を同時に押すと動かない', Game.dropperX === xk);
  check('押しっぱなしの連続入力（repeat）のスペースでは落ちない', Game.onKey({ key: ' ', code: 'Space', repeat: true }, true) === 'ignored' && Game.mode === 'aim' && Game.drop === null);
  check('キーを離しただけでは落ちない', Game.onKey({ key: ' ', code: 'Space' }, false) === 'ignored' && Game.mode === 'aim');
  check('スペースを押すと落ちる', Game.onKey({ key: ' ', code: 'Space' }, true) === 'drop' && Game.mode === 'fall');
  check('落下中にスペース・Enter を押しても何も起きない', Game.onKey({ key: 'Enter' }, true) === 'ignored' && Game.mode === 'fall');
  toResult(); advance(CFG.retryWait + 0.05);
  check('結果で Enter → 再挑戦（そのまま狙う画面）', Game.onKey({ key: 'Enter' }, true) === 'retry' && Game.mode === 'aim');
  check('Enter でも落とせる', Game.onKey({ key: 'Enter' }, true) === 'drop' && Game.mode === 'fall');
  toResult(); Game.reset();
  check('タイトルでスペース → 開始（落とさない）', Game.onKey({ key: ' ', code: 'Space' }, true) === 'begin' && Game.mode === 'aim' && Game.drop === null);

  // --- 狙えば入る（部位ごとの結果。本物の落下で）---
  {
    const cases = [['eye', 0, 'eye'], ['eye', -(CFG.eyeHalf - 0.5), 'eye'], ['eye', CFG.eyeHalf - 0.5, 'eye'], ['forehead', mid(P[0]), 'forehead'], ['forehead', -(CFG.eyeHalf + 0.5), 'forehead'], ['nose', mid(P[2]), 'nose'], ['nose', CFG.eyeHalf + 0.5, 'nose'], ['cheek', mid(P[3]), 'cheek'], ['ground', 30, 'ground'], ['ground', -30, 'ground']];
    const bad = [];
    for (const [label, off, want] of cases) {
      for (const t0 of [0.3, 5.1, 12.7, 31.4, 77.7]) {
        toAim(); advance(t0);
        const r = shoot(aimFor(off));
        if (r.part !== want || r.kind !== (want === 'eye' ? 'success' : 'fail')) bad.push(label + '@' + off.toFixed(1) + ' t=' + t0 + ' → ' + r.part);
      }
    }
    check('狙った位置どおりの結果：目の中心・端 → 成功／おでこ・鼻・ほお・地面（左右）→ それぞれ失敗（' + cases.length + ' 通り × 5 つの時刻）', bad.length === 0, bad.slice(0, 3).join(' / ') || cases.length * 5 + ' 回');
  }
  {
    toAim(); advance(2);
    const r = shoot(aimFor(30));
    const d = Game.drop;
    check('地面に外れた滴は、そのまま地面まで落ちて着く（水たまり）', r.part === 'ground' && !d.done && d.y >= CFG.faceY);
    advance(0.5);
    check('…着くと地面の高さで止まる', d.done && d.y === CFG.groundY && d.landT > 0 && Game.events.some(e => e.type === 'ground'), 'y=' + d.y);
    toAim(); advance(2); shoot(aimFor(0));
    check('顔に当たった滴はその場で消える（地面まで落ちない）', Game.drop.done && Game.drop.y === CFG.faceY);
  }

  // --- 読めばほぼ確実に入る難しさ ---
  {
    let nI = 0, okI = 0, okN = 0, okW = 0, okS = 0, okErr = 0, nErr = 0;
    const eyeAt = (x, t) => partAt(x - faceXAt(t, LV)) === 'eye';
    for (let i = 0; i < 400; i++) {
      const t0 = 1 + i * 0.7351;   // いろいろな時刻
      const s = simulateDrop(0, t0, LV);   // s.x が風で流れる量
      nI++;
      if (eyeAt(aimFor(0, t0) + s.x, s.t)) okI++;                                   // 風とふらつきを読んだ狙い
      if (eyeAt(faceXAt(t0, LV), s.t)) okN++;                                       // 風は読むが、ふらつきは読まない（いまの顔の位置に、風で流れる分を引いて狙う）
      if (eyeAt(faceXAt(s.t, LV) + s.x, s.t)) okW++;                                // ふらつきは読むが、風は読まない
      if (eyeAt(faceXAt(t0, LV) + s.x, s.t)) okS++;                                 // 何も読まない（いまの顔の位置にそのまま狙う）
      for (const e of [-3, -1.5, 1.5, 3]) { nErr++; if (eyeAt(aimFor(0, t0) + s.x + e, s.t)) okErr++; }   // 狙いが ±3 ずれても
    }
    const pc = v => (100 * v / nI).toFixed(0) + '%';
    check('風とふらつきを読んで狙えば 100% 入る（' + nI + ' 回）', okI === nI, okI + '/' + nI);
    check('狙いが ±3（目の幅の 4 分の 1）ずれても 100% 入る（二階はほぼ確実）', okErr === nErr, okErr + '/' + nErr);
    check('何も読まない（いまの顔の位置にそのまま）でも運だけではない：外れる時がある（95% 未満）が、半分以上は入る', okS / nI < 0.95 && okS / nI > 0.5, pc(okS));
    note('参考（二階）  風とふらつきを読む ' + pc(okI) + '／ふらつきだけ読まない ' + pc(okN) + '／風だけ読まない ' + pc(okW) + '／何も読まない ' + pc(okS));
    check('ふらつきを読まないと外れることがある（ふらつきを読まない・何も読まない < 風もふらつきも読む）', okN < okI && okS < okI && okS <= okN && okS <= okW);
  }

  // --- 固定刻みで同じ動き（コマ数に関係しない）---
  {
    function runAt(dt) { toAim(); Game.dropperX = 50; advance(1.5); Game.release(); let n = 0; while (Game.mode !== 'result' && n++ < 20000) Game.step(dt); return Game.result; }
    const a = runAt(H), b = runAt(1 / 60), c = runAt(1 / 144), d = runAt(1 / 30);
    check('120・60・144・30 コマ/秒で、結果の横位置・部位がほぼ同じ', [b, c, d].every(r => r.part === a.part && Math.abs(r.x - a.x) < 0.3), [a.x, b.x, c.x, d.x].map(fmt).join(' / '));
    const e1 = runAt(H), e2 = runAt(H);
    check('同じ操作なら同じ結果（乱数を使わない）', e1.x === e2.x && e1.part === e2.part && e1.t === e2.t);
  }

  // --- 何度でも繰り返せる ---
  {
    toAim(); let okLoop = true, wins = 0, seq = [];
    for (let i = 0; i < 40; i++) {
      if (Game.mode !== 'aim') { okLoop = false; break; }
      Game.dropperX = 30 + (i * 13) % 55;
      Game.onDown(); Game.onMove(0); advance(0.05); if (Game.onUp() !== 'drop') { okLoop = false; break; }
      toResult(); if (Game.mode !== 'result') { okLoop = false; break; }
      if (Game.result.kind === 'success') wins++;
      advance(CFG.retryWait + 0.01);
      if (Game.onDown() !== 'retry') { okLoop = false; break; }
      Game.onUp();
    }
    check('狙う → 落とす → 結果 → 再挑戦を 40 回繰り返せる（毎回 aim に戻り、途中で止まらない）', okLoop && Game.tries === 40 && Game.mode === 'aim', 'tries=' + Game.tries + ' wins=' + wins);
  }

  const s = document.createElement('h2');
  s.textContent = fail === 0 ? '全部 OK（' + (total - fail) + '/' + total + '）' : 'NG が ' + fail + ' 件（OK ' + (total - fail) + '/' + total + '）';
  s.className = fail === 0 ? 'ok' : 'ng';
  out.insertBefore(s, out.firstChild);
  window.__verifyFail = fail;
})();
