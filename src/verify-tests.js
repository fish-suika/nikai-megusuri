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
  const H = CFG.h, L = CFG.levels, N = L.length, P = CFG.faceParts;
  const fmt = v => v.toFixed(2);
  const pc = v => (100 * v).toFixed(0) + '%';
  const mid = p => (p.from + p.to) / 2;
  function advance(sec) { const n = Math.round(sec / H); for (let i = 0; i < n; i++) Game.step(H); }
  // i 段階目（0 始まり）の狙う画面から始める
  function fresh(i) { CFG.startStage = i || 0; Game.reset(); Game.begin(); Game.events.length = 0; }
  function land() { let n = 0; while (Game.mode === 'fall' && n++ < 120 * 12) Game.step(H); }
  // いまの時刻に離すと、目の中心から off の位置に来るような離す位置（風と、落ちる間のふらつきを読んだ狙い）
  function aimFor(off, t) {
    const lv = Game.lv(), s = simulateDrop(0, t === undefined ? Game.t : t, lv);   // x に関係なく、風で流れる量と着く時刻は同じ
    return faceXAt(s.t, lv) + off - s.x;
  }
  function shoot(x) { Game.dropperX = x; Game.release(); land(); return Game.result; }
  // ===== 設定の整合 =====
  check('段階は 10 個。高さの表示は 6m・9m・15m・30m・100m・300m・1,000m・10,000m・400km・38万km', N === 10 && L.map(l => l.height).join(' ') === '6m 9m 15m 30m 100m 300m 1,000m 10,000m 400km 38万km');
  check('名前：二階の窓・三階の窓・5階建ての屋上・10階のビル・高層マンションの屋上・電波塔のてっぺん・熱気球・旅客機の窓・宇宙ステーション・月', L.map(l => l.name).join('/') === '二階の窓/三階の窓/5階建ての屋上/10階のビル/高層マンションの屋上/電波塔のてっぺん/熱気球/旅客機の窓/宇宙ステーション/月');
  check('高さ（m）は段階ごとに大きくなる（6 → 38 万 km）', L.every((l, i) => i === 0 || l.meters > L[i - 1].meters) && L[0].meters === 6 && L[9].meters === 380000000);
  check('二階・三階は断面 1 画面（cross）、あとは上の場面＋下の小窓（tall）', L.map(l => l.view).join() === 'cross,cross,tall,tall,tall,tall,tall,tall,tall,tall');
  check('風の最大の流れ（windDrift）は段階ごとに強くなる', L.every((l, i) => i === 0 || l.windDrift > L[i - 1].windDrift), L.map(l => l.windDrift).join(' '));
  check('風の強さ（旗の目盛り）は弱くなることがなく、最大 1 以内', L.every((l, i) => (i === 0 || l.windAmp >= L[i - 1].windAmp) && l.windAmp <= 1 && l.windAmp > 0), L.map(l => l.windAmp).join(' '));
  check('ふらつきの振れ幅（A1 + A2）は段階ごとに大きくなる', L.every((l, i) => i === 0 || l.swayA1 + l.swayA2 > L[i - 1].swayA1 + L[i - 1].swayA2), L.map(l => fmt(l.swayA1 + l.swayA2)).join(' '));
  const travel = l => (l.swayA1 * l.swayW1 + l.swayA2 * l.swayW2) * l.fallT;
  check('落ちる間にふらつきで動ける最大の量（速さ × 落ちる時間）は段階ごとに増える', L.every((l, i) => i === 0 || travel(l) > travel(L[i - 1])), L.map(l => fmt(travel(l))).join(' '));
  check('落ちる時間は段階ごとに少し長くなり、最後でも 4 秒以内', L.every((l, i) => (i === 0 || l.fallT > L[i - 1].fallT) && l.fallT <= 4 && l.fallT >= 1), L.map(l => l.fallT).join(' '));
  check('実際に落ちる時間が、設定（fallT）のとおり（全段階 ±0.02 秒）', L.every(l => Math.abs(simulateDrop(50, 3, l).fall - l.fallT) < 0.02));
  check('目の幅は段階が上がっても変わらない（全段階で eyeHalf = ' + CFG.eyeHalf + '。段階側に目の幅の設定がない）', CFG.eyeHalf === 6 && L.every(l => l.eyeHalf === undefined) && P[1].to === CFG.eyeHalf);
  check('顔の部位が、おでこ→目→鼻→ほおの順にすき間なく並ぶ', P.map(p => p.id).join() === 'forehead,eye,nose,cheek' && P.every((p, i) => p.from < p.to && (i === 0 || P[i - 1].to === p.from)));
  check('出る高さ < 顔 < 地面。結果の文字が 5 通り（目・おでこ・鼻・ほお・地面）そろう。まぶたの文字はない', L.every(l => l.dropY0 < CFG.faceY) && CFG.faceY < CFG.groundY && ['eye', 'forehead', 'nose', 'cheek', 'ground'].every(k => CFG.msgs[k] && CFG.msgs[k].length === 2) && CFG.msgs.lid === undefined);
  {
    const bad = [];
    for (let i = 0; i < N; i++) {
      const A = L[i].swayA1 + L[i].swayA2;
      let mn = 1e9, mx = -1e9;
      for (let t = 0; t < 400; t += 0.02) { const x = faceXAt(t, L[i]); mn = Math.min(mn, x); mx = Math.max(mx, x); }
      if (mn < CFG.faceBase - A - 1e-9 || mx > CFG.faceBase + A + 1e-9) bad.push(i + 1 + '段階 範囲外');
      if (CFG.faceBase - mn < L[i].swayA1 || mx - CFG.faceBase < L[i].swayA1) bad.push(i + 1 + '段階 片側しか揺れない');
      if (mn + P[0].from <= 0 || mx + P[3].to >= CFG.fieldW) bad.push(i + 1 + '段階 顔が画面からはみ出す');
      if (mn <= CFG.dropMinX || mx >= CFG.dropMaxX) bad.push(i + 1 + '段階 目薬が届かない');
    }
    check('全段階：ふらつきは中心 ' + CFG.faceBase + ' の左右 A1+A2 の範囲内で両側へ揺れ、顔は画面内、目薬の届く範囲（' + CFG.dropMinX + '〜' + CFG.dropMaxX + '）に目がある', bad.length === 0, bad.join(' / '));
  }

  // ===== 判定：目の範囲 → 成功、各部位 → 失敗 =====
  check('目の中心・左右の端の内側 → eye。すぐ外：左 → おでこ、右 → 鼻', partAt(0) === 'eye' && partAt(CFG.eyeHalf - 0.01) === 'eye' && partAt(-CFG.eyeHalf) === 'eye' && partAt(-CFG.eyeHalf - 0.01) === 'forehead' && partAt(CFG.eyeHalf + 0.01) === 'nose');
  check('各部位の真ん中で、その部位（おでこ・鼻・ほお）になる。顔の外（左右とも）は地面', partAt(mid(P[0])) === 'forehead' && partAt(mid(P[2])) === 'nose' && partAt(mid(P[3])) === 'cheek' && partAt(P[0].from - 0.01) === 'ground' && partAt(P[3].to) === 'ground' && partAt(-60) === 'ground' && partAt(1e9) === 'ground');
  {
    let seq = [], prev = '';
    for (let r = -50; r <= 50; r += 0.05) { const k = partAt(r); if (k !== prev) { seq.push(k); prev = k; } }
    check('左から右へ見ていくと 地面→おでこ→目→鼻→ほお→地面 の順に 1 回ずつ（飛び地がない）', seq.join() === 'ground,forehead,eye,nose,cheek,ground', seq.join());
  }

  // ===== 風・ふらつき：全段階 =====
  {
    const bad = [], drifts = [];
    for (let i = 0; i < N; i++) {
      const lv = L[i];
      let tPos = 0, tNeg = 0, wPos = -1, wNeg = 1;
      for (let t = 0; t < 120; t += 0.01) { const w = windAt(t, lv); if (w > wPos) { wPos = w; tPos = t; } if (w < wNeg) { wNeg = w; tNeg = t; } }
      const a = simulateDrop(50, tPos - lv.fallT / 2, lv), b = simulateDrop(50, tNeg - lv.fallT / 2, lv);
      const calm = simulateDrop(50, tPos - 0.55, { ...lv, windAmp: 0, windAccel: lv.windAccel });
      if (!(a.x > 50.3)) bad.push((i + 1) + '段階 右の風で右へ流れない ' + fmt(a.x));
      if (!(b.x < 49.7)) bad.push((i + 1) + '段階 左の風で左へ流れない ' + fmt(b.x));
      if (Math.abs(calm.x - 50) > 1e-9) bad.push((i + 1) + '段階 風なしで真下でない');
      if (Math.abs(a.x - 50) > lv.windDrift + 1e-6 || Math.abs(b.x - 50) > lv.windDrift + 1e-6) bad.push((i + 1) + '段階 最大の流れを超える');
      drifts.push(Math.max(Math.abs(a.x - 50), Math.abs(b.x - 50)));
    }
    check('全段階：右向きの風で右へ、左向きの風で左へ流れ、風がなければ真下。流れる量は windDrift 以内', bad.length === 0, bad.slice(0, 3).join(' / ') || '実測の最大 ' + drifts.map(fmt).join(' '));
    check('実際の最大の流れ（風の強さ × 落ちる時間）も、段階ごとに大きくなる', drifts.every((v, i) => i === 0 || v > drifts[i - 1]), drifts.map(fmt).join(' '));
    fresh(0); advance(2); const r = shoot(50);
    check('ゲームの中でも、風の向きに流れる（結果の横位置が、離した位置 50 から風の向きへ）', Math.sign(r.x - 50) === Math.sign(Game.wind(Game.drop.t0 + r.fall / 2)) || Math.abs(r.x - 50) < 0.05);
  }

  // ===== まばたきはない（目はずっと開いている）=====
  {
    check('まばたきの仕組みも設定もない（段階の blink・シード・予定・状態・まぶたの値・「まぶた」の音）', typeof blinkState === 'undefined' && typeof blinkSchedule === 'undefined' && typeof lidAt === 'undefined' && CFG.blinkSeed === undefined && L.every(l => l.blink === undefined) && typeof Game.blink === 'undefined' && typeof Game.lid === 'undefined' && SOUND_OF.lid === undefined);
    // どの時刻に着いても、目に当たれば「入った」。まぶたで失敗しない（全段階 × いろいろな時刻）
    const bad = [], parts = {};
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 40; k++) {
        fresh(i); advance(1.3 + k * 0.617);
        const r = shoot(aimFor(0));
        parts[r.part] = (parts[r.part] || 0) + 1;
        if (r.part !== 'eye' || r.kind !== 'success') bad.push((i + 1) + '段階 t=' + fmt(r.t) + ' → ' + r.part);
      }
    }
    check('どの時刻に着いても、目の真ん中に当てれば成功（まぶたで失敗しない）。全 10 段階 × 40 回の本物の落下', bad.length === 0, bad.slice(0, 3).join(' / ') || JSON.stringify(parts));
    check('目の外の部位は、時刻に関係なくその部位のまま（おでこ・鼻・ほお・地面）', (() => { const w = []; for (const [off, want] of [[mid(P[0]), 'forehead'], [mid(P[2]), 'nose'], [mid(P[3]), 'cheek'], [30, 'ground']]) for (const i of [0, 5, 9]) for (const t0 of [0.4, 6.1, 14.7]) { fresh(i); advance(t0); const r = shoot(aimFor(off)); if (r.part !== want) w.push(i + ':' + off + '→' + r.part); } return w.length === 0; })());
  }

  // ===== 流れ：段階の進行 =====
  {
    fresh(0);
    check('狙う画面から始まる（二階。落とさない）', Game.mode === 'aim' && Game.stage === 0 && Game.drop === null);
    const r = shoot(aimFor(0));
    check('目に入れば成功（入った！）。すぐは次へ進まず、反応を見せる', r.kind === 'success' && Game.mode === 'result' && Game.stage === 0 && Game.reached === 0 && Game.cleared === 1);
    advance(reactSecs('success', Game.stage) - 0.1);
    check('反応を見せている間は結果のまま', Game.mode === 'result');
    advance(0.2);
    check('成功の反応のあと、次の段階（三階）の狙う画面へ。滴も結果も消える', Game.mode === 'aim' && Game.stage === 1 && Game.drop === null && Game.result === null && Game.events.some(e => e.type === 'next' && e.stage === 1));
    check('段階の始まりの時刻が更新される（演出の基準）', Game.stageTime() >= 0 && Game.stageTime() < 0.3);
    const r2 = shoot(aimFor(0));
    advance(CFG.retryWait + 0.01);
    check('結果から 0.5 秒後からは、タップで反応を早送りして次の段階へ', Game.canSkip() && Game.onDown() === 'skip' && Game.stage === 2 && Game.mode === 'aim' && r2.kind === 'success');
    // 早送りの誤タップ防止
    const r3 = shoot(aimFor(0));
    advance(CFG.retryWait - 0.1);
    check('結果から 0.4 秒まではタップしても進まない（誤タップ防止）', Game.onDown() === 'ignored' && Game.onConfirm() === 'ignored' && Game.mode === 'result' && Game.stage === 2);
    // 失敗で終わり
    advance(reactSecs('success', Game.stage));
    check('（つづき）3 段階目を入れて 4 段階目へ', Game.stage === 3 && Game.mode === 'aim' && Game.cleared === 3);
    const r4 = shoot(aimFor(mid(P[0])));
    check('おでこに当たったら失敗。まだ結果の画面ではなく、反応を見せる', r4.kind === 'fail' && r4.part === 'forehead' && Game.mode === 'result' && Game.cleared === 3 && Game.reached === 2);
    advance(CFG.reactFail + 0.05);
    check('失敗の反応のあと、結果の画面（over）へ。到達は 3 段階目まで', Game.mode === 'over' && Game.allClear === false && Game.reached === 2 && Game.cleared === 3 && Game.events.some(e => e.type === 'over'));
    check('結果の画面から 0.5 秒まではタップしても再挑戦しない', Game.onDown() === 'ignored' && Game.onConfirm() === 'ignored' && Game.mode === 'over');
    advance(CFG.retryWait);
    check('0.5 秒後からは 1 タップで再挑戦。二階から、記録はリセット', Game.canRetry() && Game.onDown() === 'retry' && Game.mode === 'aim' && Game.stage === 0 && Game.cleared === 0 && Game.reached === -1 && Game.drop === null && Game.result === null);
    check('再挑戦のタップを離しても落ちない', Game.onUp() === 'ignored' && Game.mode === 'aim');
  }
  {
    fresh(0); shoot(aimFor(40 - 10));   // 地面（二階でいきなり外す）
    check('二階で外すと、到達なし（reached = -1）で終わる', Game.result.part === 'ground' && Game.reached === -1 && Game.cleared === 0);
    advance(CFG.reactFail + 0.1);
    check('…結果の画面に進み、再挑戦できる', Game.mode === 'over' && Game.reached === -1);
    advance(0.6); Game.onConfirm();
    check('Enter でも二階から再挑戦', Game.mode === 'aim' && Game.stage === 0);
  }

  // ===== 全クリア：ボットで二階から月まで通す =====
  {
    fresh(0);
    const log = [];
    let guard = 0;
    while (Game.mode === 'aim' && guard++ < 40) {
      const stage = Game.stage, lv = Game.lv();
      // 風とふらつきを読んで離す（待たずに、すぐ）
      const t0 = Game.t;
      const r = shoot(aimFor(0));
      log.push((stage + 1) + ':' + r.part);
      if (r.kind !== 'success') break;
      advance(reactSecs('success', stage) + 0.05);
    }
    check('風とふらつきを読むボットで、二階から月まで 10 段階を通して到達できる（途中で外さない）', log.length === 10 && log.every(s => s.endsWith('eye')), log.join(' '));
    check('月で入ると全クリア（over・allClear）。到達は 10 段階目、段階は月のまま', Game.mode === 'over' && Game.allClear === true && Game.cleared === 10 && Game.reached === 9 && Game.stage === 9);
    advance(0.6);
    check('全クリアの画面からも、1 タップで二階から再挑戦', Game.onDown() === 'retry' && Game.stage === 0 && Game.allClear === false && Game.cleared === 0 && Game.mode === 'aim');
  }

  // ===== 任意の段階から始める（?stage=N のテスト用）=====
  {
    fresh(6);
    check('開始の段階を指定できる（7 段階目 = 熱気球から）。再挑戦もその段階から', Game.stage === 6 && Game.lv().id === 'balloon' && Game.mode === 'aim');
    shoot(aimFor(30)); advance(CFG.reactFail + 0.7); Game.onDown();
    check('…外れて再挑戦すると、指定した段階（熱気球）から', Game.mode === 'aim' && Game.stage === 6);
    CFG.startStage = 99; Game.reset(); const hi = Game.stage;
    CFG.startStage = -3; Game.reset(); const lo = Game.stage;
    check('範囲外の指定は端に丸める（99 → 10 段階目、−3 → 二階）', hi === 9 && lo === 0);
    CFG.startStage = 0;
  }

  // ===== 入力（二階で）=====
  fresh(0); Game.dropperX = 50;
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
  Game.onMove(5); Game.onUp();
  check('離すと 1 滴落ちる（離した位置から）', Game.mode === 'fall' && Math.abs(Game.drop.x - 55) < 1e-9, 'x=' + Game.drop.x);
  {
    const xBefore = Game.dropperX;
    const r1 = Game.onDown(), mv = Game.onMove(30), r2 = Game.onUp(), r3 = Game.onConfirm();
    Game.onKey({ key: 'ArrowLeft' }, true); advance(0.2); Game.onKey({ key: 'ArrowLeft' }, false);
    check('落下中の入力はすべて無視（置く・動かす・離す・決定・矢印）', r1 === 'ignored' && mv === false && r2 === 'ignored' && r3 === 'ignored' && Game.dropperX === xBefore && Game.mode === 'fall', Game.mode);
  }
  land();
  check('判定の最中（反応）に置く・動かす・離すでは落ちず、動かない', (() => { const x = Game.dropperX; Game.onDown(); Game.onMove(20); Game.onUp(); return Game.mode === 'result' && Game.dropperX === x && !Game.holding; })());
  fresh(0); Game.dropperX = 50; Game.onDown(); Game.onMove(10); Game.onCancel(); Game.onMove(10);
  check('タッチが中断（cancel）されたら落とさず、目薬も止まる', Game.mode === 'aim' && Game.drop === null && Game.onUp() === 'ignored' && Math.abs(Game.dropperX - 60) < 1e-9);
  Game.onDown(); Game.onMove(-20);
  check('次にドラッグするときは、いまの位置からの相対（60 − 20）', Math.abs(Game.dropperX - 40) < 1e-9);
  Game.onUp(); land();
  CFG.startStage = 0; Game.reset();
  check('タイトルでタップ → 狙う（落とさない）。そのタップを離しても落ちない', Game.mode === 'title' && Game.onDown() === 'begin' && Game.mode === 'aim' && Game.onUp() === 'ignored' && Game.mode === 'aim' && Game.drop === null);
  // キーボード
  fresh(0); Game.dropperX = 50;
  Game.onKey({ key: 'ArrowRight' }, true); advance(0.5); Game.onKey({ key: 'ArrowRight' }, false); advance(0.5);
  check('→ を 0.5 秒押すと右へ ' + (CFG.keySpeed * 0.5) + '（離したら止まる）', Math.abs(Game.dropperX - (50 + CFG.keySpeed * 0.5)) < 0.1 && Game.mode === 'aim', fmt(Game.dropperX));
  Game.onKey({ key: 'ArrowLeft' }, true); advance(3); Game.onKey({ key: 'ArrowLeft' }, false);
  check('← を長く押すと左の端で止まる。← と → の同時押しは動かない', Game.dropperX === CFG.dropMinX && (() => { Game.onKey({ key: 'ArrowLeft' }, true); Game.onKey({ key: 'ArrowRight' }, true); const x = Game.dropperX; advance(0.3); Game.onKey({ key: 'ArrowLeft' }, false); Game.onKey({ key: 'ArrowRight' }, false); return Game.dropperX === x; })());
  check('押しっぱなしの連続入力（repeat）のスペースでは落ちない。キーを離しただけでも落ちない', Game.onKey({ key: ' ', code: 'Space', repeat: true }, true) === 'ignored' && Game.onKey({ key: ' ', code: 'Space' }, false) === 'ignored' && Game.mode === 'aim' && Game.drop === null);
  check('スペースを押すと落ちる。落下中のスペース・Enter は何も起きない', Game.onKey({ key: ' ', code: 'Space' }, true) === 'drop' && Game.mode === 'fall' && Game.onKey({ key: 'Enter' }, true) === 'ignored' && Game.mode === 'fall');
  land(); advance(CFG.retryWait + 0.05);
  check('結果の反応の途中でも、0.5 秒後の Enter で先へ進める（成功なら次の段階、失敗なら結果の画面）', Game.mode === 'result' && Game.onKey({ key: 'Enter' }, true) === 'skip' && (Game.mode === 'aim' || Game.mode === 'over'));

  // ===== スロー・カメラ・距離の表示 =====
  {
    fresh(0); Game.release();
    const f0 = Game.slowFactor(); advance(0.8);
    const lowSlow = Game.slowFactor();
    check('二階（断面 1 画面）では、スローにならない', f0 === 1 && lowSlow === 1);
    fresh(4); Game.dropperX = 58; Game.release();
    const a = Game.slowFactor(); advance(L[4].fallT * 0.3); const b = Game.slowFactor(); const pb = Game.progress();
    let n = 0; while (Game.progress() < CFG.slowFrom && n++ < 5000) Game.step(H);
    const c = Game.slowFactor(); const pc2 = Game.progress();
    check('高い段階：落ち始めは普通の速さ、顔に近づいたら（落ちた割合 ' + CFG.slowFrom + ' から）スロー', a === 1 && b === 1 && c === CFG.slowScale && pb < CFG.slowFrom && pc2 >= CFG.slowFrom, fmt(pb) + ' → ' + fmt(pc2));
    land();
    check('判定のあと（結果）は普通の速さに戻る', Game.mode === 'result' && Game.slowFactor() === 1);
    // スローにしても、判定は同じ（ゲームの時間は刻みで進む）
    function runScaled(scaled) {
      fresh(6); advance(1.7); Game.dropperX = aimFor(3.2); Game.release();
      let n = 0; while (Game.mode === 'fall' && n++ < 20000) Game.step(scaled ? (1 / 60) * Game.slowFactor() : 1 / 60);
      return Game.result;
    }
    const s1 = runScaled(false), s2 = runScaled(true);
    check('スローモーションあり・なしで、判定（部位・横位置・着く時刻）が同じ', s1.part === s2.part && Math.abs(s1.x - s2.x) < 1e-9 && Math.abs(s1.t - s2.t) < 1e-9, s1.part + ' ' + fmt(s1.x));
  }
  {
    let ok = true, prev = camFor(0);
    for (let p = 0.01; p <= 1.0001; p += 0.01) { const c = camFor(p); if (c.zoom < prev.zoom - 1e-12 || c.e < prev.e - 1e-12 || c.scroll < prev.scroll - 1e-12 || c.q < 0 || c.q > 1 || c.e < 0 || c.e > 1) ok = false; prev = c; }
    check('カメラ：落ち始めは拡大なし・下の場面なし、' + CFG.camA + ' を過ぎて下の場面が上がり、最後に顔のアップ（×' + CFG.zoomMax + '）。どれもなめらかに増える', ok && camFor(0).zoom === 1 && camFor(0).q === 0 && camFor(CFG.camA).q === 0 && camFor(1).zoom === CFG.zoomMax && camFor(1).q === 1 && camFor(1).scroll === 1 && camFor(1.5).zoom === CFG.zoomMax && camFor(-1).zoom === 1);
  }
  check('距離の表示：5.2→6m、999→999m、1000→1km、1500→1.5km、400000→400km、380000000→380,000km、負 → 0m', fmtDist(5.2) === '6m' && fmtDist(999) === '999m' && fmtDist(1000) === '1km' && fmtDist(1500) === '1.5km' && fmtDist(400000) === '400km' && fmtDist(380000000) === '380,000km' && fmtDist(-3) === '0m');
  {
    fresh(3); Game.dropperX = 58; Game.release();
    let prevR = 1e18, mono = true, n = 0, first = null, lastR = null;
    while (Game.mode === 'fall' && n++ < 20000) { Game.step(H); const rem = L[3].meters * (1 - Game.progress()); if (rem > prevR + 1e-9) mono = false; prevR = rem; if (first === null) first = rem; lastR = rem; }
    check('落下中の残りの距離は減っていき、顔の高さで 0（10 階のビル 30m → 0m）', mono && first <= 30 && first > 29.5 && lastR < 0.5, fmt(first) + ' → ' + fmt(lastR));
  }

  // ===== 読めば入る・読まないと外れる（ボットで計測）=====
  {
    const eyeAt = (x, t, lv) => partAt(x - faceXAt(t, lv)) === 'eye';
    const rows = [], res = [];
    for (let i = 0; i < N; i++) {
      const lv = L[i], n = 300;
      let okI = 0, okC = 0, okS = 0, okW = 0, okNone = 0, okErr = 0, nErr = 0;
      for (let k = 0; k < n; k++) {
        const t0 = 8 + k * 0.6173;
        const sC = simulateDrop(0, t0, lv);                     // sC.x：離す位置 0 のときの風で流れる量、sC.t：着く時刻
        const xI = faceXAt(sC.t, lv);
        // 1) 読む：風とふらつきを完全に読む
        if (eyeAt(xI, sC.t, lv)) okI++;
        for (const e of [-3, -1.5, 1.5, 3]) { nErr++; if (eyeAt(xI + e, sC.t, lv)) okErr++; }
        // 2) 風を「いまの値のまま」と見て、ふらつきは完全に読む（人が旗を見て狙うときの近似）
        const w0 = windAt(t0, lv), est = lv.windAccel * w0 * lv.fallT * lv.fallT / 2;   // いまの風が落ちる間ずっと続くとしたときの流れ
        if (eyeAt(xI - est + sC.x, sC.t, lv)) okC++;             // 離す位置 = 顔の位置 − 見積もった流れ。実際の着地 = 離す位置 + 実際の流れ
        // 3) ふらつきを読まない：いまの顔の位置に、風は完全に読んで狙う
        if (eyeAt(faceXAt(t0, lv), sC.t, lv)) okS++;
        // 4) 風を読まない：ふらつきは完全に読む
        if (eyeAt(xI + sC.x, sC.t, lv)) okW++;
        // 5) 何も読まない：いまの顔の位置にそのまま
        if (eyeAt(faceXAt(t0, lv) + sC.x, sC.t, lv)) okNone++;
      }
      res.push({ i, I: okI / n, C: okC / n, S: okS / n, W: okW / n, None: okNone / n, Err: okErr / nErr });
      rows.push((i + 1) + '段階 ' + lv.height.padStart(7) + '：読む ' + pc(okI / n) + '／風を今の値と見る ' + pc(okC / n) + '／風を読まない ' + pc(okW / n) + '／ふらつきを読まない ' + pc(okS / n) + '／何も読まない ' + pc(okNone / n));
    }
    note('---- ボットの成功率（各段階 300 回。判断の材料は風とふらつきだけ）----');
    for (const r of rows) note(r);
    check('風とふらつきを読めば、全段階で 100% 入る', res.every(r => r.I === 1), res.map(r => pc(r.I)).join(' '));
    check('狙いが ±3（目の幅の 4 分の 1）ずれても 100% 入る（全段階）', res.every(r => r.Err === 1), res.map(r => pc(r.Err)).join(' '));
    check('二階・三階は、何も読まなくてもほぼ入る（二階 80% 以上・三階 70% 以上）。読めば 100%', res[0].None >= 0.8 && res[1].None >= 0.7, pc(res[0].None) + ' ' + pc(res[1].None));
    check('何も読まない成功率は段階が上がるほど下がり、月では 25% 未満', res.every((r, i) => i === 0 || r.None <= res[i - 1].None + 0.05) && res[9].None < 0.25 && res[9].None < res[0].None - 0.6, res.map(r => pc(r.None)).join(' '));
    check('ふらつきを読まないと、高い段階では外れやすい（月で 30% 未満）。読めば入る', res[9].S < 0.3 && res[9].I === 1 && res[5].S < res[0].S, res.map(r => pc(r.S)).join(' '));
    check('風を読まなくても、ふらつきさえ読めば二階〜中くらいは入るが、高い段階では風を読まないと外れる（月で 60% 未満）', res[0].W >= 0.95 && res[9].W < 0.6, res.map(r => pc(r.W)).join(' '));
    check('風を「いまの値のまま」と見て狙っても、全段階で 85% 以上入る（旗を見て読めば入る）', res.every(r => r.C >= 0.85), res.map(r => pc(r.C)).join(' '));
  }

  // ===== Phase 3：成功の反応（高いほど大げさ・長すぎない）=====
  {
    const RX = L.map((_, k) => reactionFor(k));
    const nd = (arr, strict) => arr.every((v, k) => k === 0 || (strict ? v > arr[k - 1] : v >= arr[k - 1]));
    check('反応の大きさ（amp）は段階ごとに必ず大きくなる（二階 ' + CFG.reactAmp[0] + ' → 月 ' + CFG.reactAmp[9] + '）', nd(RX.map(r => r.amp), true) && RX[9].amp === 1 && RX[0].amp < 0.2);
    check('飛び上がる高さ（hop）も段階ごとに大きくなり、上限（' + CFG.reactHopMax + '）を超えない。月が最大', nd(RX.map(r => r.hop), true) && RX.every(r => r.hop <= CFG.reactHopMax + 1e-9) && Math.abs(RX[9].hop - CFG.reactHopMax) < 1e-9, RX.map(r => fmt(r.hop)).join(' '));
    check('反応の段（0〜3）は下がらない。二階・三階 = 0（目を閉じる程度）、中くらい = 1（のけぞる・足踏み）、高い段階 = 2（飛ぶ・回る・星と湯気）、宇宙ステーション・月 = 3', nd(RX.map(r => r.tier)) && RX.map(r => r.tier).join('') === '0011122233' && RX.map(r => r.steam ? 1 : 0).join('') === '0000011111');
    check('回る回数・星の数は下がらず、月が最大（回る 3 回）。中くらいまでは回らない', nd(RX.map(r => r.spin)) && nd(RX.map(r => r.stars)) && RX[9].spin === 3 && RX[4].spin === 0 && RX[9].stars === Math.max(...RX.map(r => r.stars)));
    check('成功の文字は反応の段ごとに 4 通りで、段が上がるほど大げさ（！が増える）。大きな文字は 6 文字以内', CFG.successMsgs.length === 4 && new Set(CFG.successMsgs.map(m => m.join('/'))).size === 4 && CFG.successMsgs.every(m => m[0].length <= 6 && m.length === 2) && CFG.successMsgs.every((m, k) => k === 0 || (m[0] + m[1]).split('！').length >= (CFG.successMsgs[k - 1][0] + CFG.successMsgs[k - 1][1]).split('！').length), CFG.successMsgs.map(m => m[0]).join(' '));
    check('痛そう・けがの表現を入れない（成功・失敗の文字に「痛」「血」「いた」がない）', ![...CFG.successMsgs.flat(), ...Object.values(CFG.msgs).flat()].some(t => /痛|血|いた|死|けが/.test(t)));
    const secs = L.map((_, k) => reactSecs('success', k));
    check('反応の長さ：高い段階ほど少し長いが、最大でも ' + CFG.reactSuccessMax + ' 秒以内（二階 ' + fmt(secs[0]) + ' → 月 ' + fmt(secs[9]) + '）。失敗も ' + CFG.reactFail + ' 秒', nd(secs) && secs.every(v => v <= CFG.reactSuccessMax && v >= 1) && reactSecs('fail', 0) === CFG.reactFail && CFG.reactFail <= 2, secs.map(fmt).join(' '));
    // 実際に、反応の長さで次へ進む（月）
    fresh(9); const r9 = shoot(aimFor(0)); advance(secs[9] - 0.05);
    const still = Game.mode === 'result'; advance(0.1);
    check('月で成功すると、反応を ' + fmt(secs[9]) + ' 秒見せてから全クリア。それまでは結果のまま（早送りは 0.5 秒後から）', r9.kind === 'success' && still && Game.mode === 'over' && Game.allClear);
    fresh(0); shoot(aimFor(0)); advance(secs[0] - 0.05);
    check('二階の反応は短い（' + fmt(secs[0]) + ' 秒）', Game.mode === 'result' && (advance(0.1), Game.mode === 'aim') && Game.stage === 1);
    // 失敗の反応は部位ごと：結果の文字・音・反応が部位と 1 対 1
    const failParts = ['forehead', 'nose', 'cheek', 'ground'], sounds = failParts.map(p => SOUND_OF[p]);
    check('失敗の部位ごとに、文字（ぺちっ・はっくしょん・ぺたっ・ぽたっ）と音の名前が違う（おでこ=pechi／鼻=sneeze／ほお=peta／地面=potata）', new Set(failParts.map(p => CFG.msgs[p][1])).size === 4 && new Set(sounds).size === 4 && sounds.join() === 'pechi,sneeze,peta,potata' && SOUND_OF.eye === 'success' && Object.keys(SOUND_OF).sort().join() === 'cheek,eye,forehead,ground,nose');
  }

  // ===== Phase 3：音 =====
  {
    const rec = { osc: 0, src: 0, comp: 0, gains: [], params: [], edges: [], starts: [] };
    const param = name => ({ value: 0, setValueAtTime(v) { rec.params.push([name, v]); }, linearRampToValueAtTime(v) { if (name === 'gain') rec.gains.push(v); }, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    const node = kind => ({ kind, connect(n) { rec.edges.push([kind, n && n.kind]); return n; }, start() { rec.starts.push(kind); }, stop() {}, frequency: param('frequency'), gain: param('gain'), Q: param('Q'), threshold: param('threshold'), knee: param('knee'), ratio: param('ratio'), attack: param('attack'), release: param('release') });
    function MockAC() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = node('dest'); this.createGain = () => node('gain'); this.createOscillator = () => { rec.osc++; return node('osc'); }; this.createBufferSource = () => { rec.src++; return node('src'); }; this.createBiquadFilter = () => node('filter'); this.createDynamicsCompressor = () => { rec.comp++; return node('comp'); }; this.createBuffer = (c, n) => ({ getChannelData: () => new Float32Array(n) }); this.resume = () => {}; }
    const saved = { ac: window.AudioContext, wac: window.webkitAudioContext };
    const resetSnd = () => { Snd.ctx = null; Snd.master = null; Snd.comp = null; Snd.noiseBuf = null; Snd.windNode = null; Snd.played = []; };
    // 音が使えない環境
    resetSnd(); window.AudioContext = undefined; window.webkitAudioContext = undefined;
    const noAudio = Snd.init() === false && Snd.play('drop') === false && (Snd.windStart(), Snd.windSet(0.5), Snd.windStop(), true) && (Snd.result({ part: 'eye', stage: 3 }), true);
    check('音が使えない環境（AudioContext なし）でも、鳴らす・風切り・結果の音で落ちない', noAudio);
    // 使える環境（モック）
    resetSnd(); window.AudioContext = MockAC;
    const okInit = Snd.init();
    check('最初のタップ（init）で AudioContext を始める。全体の音量は ' + CFG.audio.master + ' 以下で、コンプレッサーを通して出力へつなぐ', okInit && Snd.ctx && rec.comp === 1 && CFG.audio.master <= 0.6 && rec.edges.some(e => e[0] === 'gain' && e[1] === 'comp') && rec.edges.some(e => e[0] === 'comp' && e[1] === 'dest'));
    const names = ['drop', 'success', 'pechi', 'sneeze', 'peta', 'potata', 'stageup'];
    const results = names.map(n => { rec.gains.length = 0; return [n, Snd.play(n, 2), Math.max(0, ...rec.gains)]; });
    check('全部の音（ぽちゃ・成功・ぺちっ・くしゃみ・ぺたっ・ぽたっ・段階が上がる音）が鳴らせる。知らない名前は鳴らさない', results.every(r => r[1] === true) && Snd.play('lid') === false && Snd.play('nothing') === false, results.map(r => r[0]).join(' '));
    check('1 つの音の大きさは、どれも最大 ' + CFG.audio.peak + ' 以内（割れない）', results.every(r => r[2] <= CFG.audio.peak + 1e-9 && r[2] > 0), results.map(r => fmt(r[2])).join(' '));
    const cnt = t => { const o = rec.osc; Snd.play('success', t); return rec.osc - o; };
    const notes = [0, 1, 2, 3].map(cnt);
    check('成功の音は反応の段が上がるほど音数が増えて派手になる（' + notes.join(' → ') + ' 音）', notes.every((v, k) => k === 0 || v > notes[k - 1]) && notes[0] === CFG.successNotes[0].length && CFG.successNotes.every((a, k) => k === 0 || a.length > CFG.successNotes[k - 1].length));
    Snd.played = [];
    const parts = ['eye', 'forehead', 'nose', 'cheek', 'ground'];
    for (const p of parts) Snd.result({ part: p, stage: 5 });
    check('結果 → 音：成功 = success、おでこ = pechi、鼻 = sneeze、ほお = peta。地面は、地面に着いたときに鳴らす（結果の時点では鳴らさない）', Snd.played.join() === 'success,pechi,sneeze,peta');
    resetSnd(); window.AudioContext = MockAC; Snd.init();
    Snd.windStart(); const hadWind = !!Snd.windNode; Snd.windStart(); const oneWind = rec.src;
    Snd.windSet(0.2); Snd.windSet(1); Snd.windStop();
    check('風切り音：落ち始めに始まり、強さを変えられ、結果で止まる（二重には鳴らない）', hadWind && Snd.windNode === null && oneWind >= 1);
    const wl = []; for (let st = 0; st < N; st++) wl.push(windLevel(st, 1));
    check('風切り音の強さは、高い段階ほど・落ちるほど強く、0〜1 の範囲', wl.every((v, k) => v >= 0 && v <= 1 && (k === 0 || v > wl[k - 1])) && windLevel(5, 0.9) > windLevel(5, 0.1) && windLevel(0, 0) > 0);
    resetSnd(); window.AudioContext = saved.ac; window.webkitAudioContext = saved.wac;
  }

  // ===== Phase 3：宇宙の見た目（大気圏の光）=====
  {
    const heatIds = L.filter(l => l.heat).map(l => l.id).join();
    check('大気圏で赤く光るのは、宇宙ステーションと月の段階だけ', heatIds === 'iss,moon');
    const hs = []; for (let p = 0; p <= 1.0001; p += 0.01) hs.push(heatAt(p, L[9]));
    const mx = Math.max(...hs);
    check('光の強さは落ちる途中でいちばん強く（ほぼ 1）、落ち始めと顔に近いとき（p = 0・' + CFG.heatTo + ' 以降・1）は 0。0〜1 の範囲', heatAt(0, L[9]) === 0 && heatAt(CFG.heatFrom, L[9]) === 0 && heatAt(CFG.heatTo, L[9]) === 0 && heatAt(1, L[9]) === 0 && mx > 0.99 && hs.every(v => v >= 0 && v <= 1) && hs.indexOf(mx) > 12 && hs.indexOf(mx) < 70);
    check('ほかの段階（二階〜旅客機）は光らない', L.slice(0, 8).every(l => [0, 0.2, 0.4, 0.6].every(p => heatAt(p, l) === 0)));
  }

  // ===== Phase 3：到達した段階の記録（未到達は「？？？」）=====
  {
    const mem = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
    const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
    check('未到達の段階は「？？？」（名前も高さも）。到達した段階（0 〜 seenMax）は高さと名前が見える', stageLabel(0, -1).height === '？？？' && stageLabel(0, -1).name === '？？？' && !stageLabel(3, 2).seen && stageLabel(3, 2).height === '？？？' && stageLabel(2, 2).height === '15m' && stageLabel(2, 2).name === '5階建ての屋上' && stageLabel(9, 9).height === '38万km' && L.every((l, k) => stageLabel(k, 9).seen && stageLabel(k, 9).height === l.height) && L.every((l, k) => !stageLabel(k, -1).seen));
    const st1 = mem(), st2 = mem();
    check('記録の保存と読み込み。壊れた中身・範囲外の値・何もない状態でも、安全な初期値になる', Rec.save({ seenMax: 4, best: 3 }, st1) === true && JSON.stringify(Rec.load(st1)) === '{"seenMax":4,"best":3}' && (st2.m[Rec.KEY] = '{oops', Rec.load(st2).seenMax === -1) && (st2.m[Rec.KEY] = '{"seenMax":99,"best":-5}', Rec.load(st2).seenMax === 9 && Rec.load(st2).best === 0) && (st2.m[Rec.KEY] = '{"seenMax":"x"}', Rec.load(st2).seenMax === -1) && Rec.load(mem()).seenMax === -1);
    check('localStorage が使えない環境（nullの保存先・読み書きで例外）でも、読み込みも保存も落ちない', Rec.load(null).seenMax === -1 && Rec.save({ seenMax: 1, best: 1 }, null) === false && Rec.load(boom).seenMax === -1 && Rec.save({ seenMax: 1, best: 1 }, boom) === false && (() => { try { Rec.load(); Rec.save(Rec.load()); return true; } catch (_) { return false; } })());
    // ゲームの中での記録
    const realStore = Rec.store; const fake = mem();
    Rec.store = () => fake;
    CFG.startStage = 0; Game.rec = { seenMax: -1, best: 0 }; Game.useStorage = false; Game.reset(); Game.begin();
    check('検証ページは記録を保存しない（useStorage が false のあいだは localStorage に書かない）', Game.rec.seenMax === 0 && Object.keys(fake.m).length === 0);
    Game.useStorage = true; Game.rec = { seenMax: -1, best: 0 };
    fresh(0); shoot(aimFor(0)); advance(reactSecs('success', 0) + 0.05);   // 三階へ
    check('段階に着くたびに記録（seenMax）が増え、localStorage に保存される（二階 → 三階で seenMax = 1）', Game.stage === 1 && Game.rec.seenMax === 1 && Rec.load(fake).seenMax === 1 && Rec.load(fake).best === 1);
    shoot(aimFor(mid(P[0]))); advance(CFG.reactFail + 0.7); Game.onDown();
    check('外れて二階から再挑戦しても、着いた記録は下がらない（seenMax = 1 のまま。まだ着いていない段階は？？？）', Game.stage === 0 && Game.rec.seenMax === 1 && !stageLabel(2, Game.rec.seenMax).seen && stageLabel(1, Game.rec.seenMax).seen);
    fresh(6);
    check('途中の段階から始めたとき（?stage=7 のテストプレイ）は、その場では着いたことになるが、記録（localStorage）は汚さない', Game.rec.seenMax === 6 && Rec.load(fake).seenMax === 1);
    Rec.store = () => boom; Game.rec = { seenMax: -1, best: 0 };
    check('保存先が例外を投げても、ゲームは普通に進む（着いた記録はその場かぎり）', (() => { try { fresh(2); shoot(aimFor(0)); advance(reactSecs('success', 2) + 0.05); return Game.stage === 3 && Game.rec.seenMax === 3; } catch (_) { return false; } })());
    Rec.store = realStore; Game.useStorage = false; Game.rec = { seenMax: -1, best: 0 };
  }

  // ===== 下の人の足取り（オーライ、オーライと真下に入ろうとする動き）=====
  {
    const bad = [];
    for (let k = 0; k < N; k++) {
      const lv = L[k], vm = lv.swayA1 * lv.swayW1 + lv.swayA2 * lv.swayW2;
      let maxErr = 0, mx = 0;
      for (let t = 0; t < 120; t += 0.37) { const num = (faceXAt(t + 1e-5, lv) - faceXAt(t - 1e-5, lv)) / 2e-5; maxErr = Math.max(maxErr, Math.abs(num - faceVelAt(t, lv))); mx = Math.max(mx, Math.abs(faceVelAt(t, lv))); }
      if (maxErr > 1e-3) bad.push((k + 1) + '段階 速さが位置の変化と合わない ' + maxErr);
      if (mx > vm + 1e-9) bad.push((k + 1) + '段階 速さが上限超え');
    }
    check('足取りの速さ（faceVelAt）は、顔の位置の変化と一致する（全段階）。ふらつきの計算（sin 波）そのものは変えていない', bad.length === 0 && Math.abs(faceXAt(10, L[3]) - (CFG.faceBase + L[3].swayA1 * Math.sin(L[3].swayW1 * 10 + CFG.swayP1) + L[3].swayA2 * Math.sin(L[3].swayW2 * 10 + CFG.swayP2))) < 1e-12, bad.slice(0, 2).join(' / '));
    // 踏ん張り：向きを変える一瞬（速さが 0 を横切る所）
    const turn = [], frac = [];
    for (let k = 0; k < N; k++) {
      const lv = L[k]; let nb = 0, nt = 0, prev = faceVelAt(0, lv), minB = 1, cnt = 0;
      for (let t = 0.001; t < 120; t += 0.001) {
        const v = faceVelAt(t, lv); if (braceAt(t, lv) > 0.5) nb++; cnt++;
        if (prev * v < 0) { nt++; minB = Math.min(minB, braceAt(t, lv)); }   // 向きが変わった瞬間
        prev = v;
      }
      turn.push(nt > 5 && minB > 0.9); frac.push(nb / cnt);
    }
    check('向きを変える瞬間は、全段階で足を広げて踏ん張る（踏ん張り 0.9 以上）', turn.every(Boolean));
    check('踏ん張っている時間は、全体の 3〜60%（動いているほうが長い）。高い段階ほど動きが速いので踏ん張りの割合は減る', frac.every(f => f > 0.03 && f < 0.6) && frac[9] < frac[0], frac.map(pc).join(' '));
    // 足の出方
    let both = 0, maxL = 0, planted = 0, cntp = 0, stepsHi = 0, stepsLo = 0, tHi = 0, tLo = 0;
    for (const lv of L) {
      let prevS = Math.sign(Math.sin(Math.PI * faceXAt(0, lv) / CFG.stride)), cross = 0;
      for (let t = 0; t < 60; t += 0.005) {
        const st = stepOf(t, lv);
        if (st.l > 0 && st.r > 0) both++;
        maxL = Math.max(maxL, st.l, st.r);
        if (st.mv < 0.02) { cntp++; if (st.l + st.r > 0.07) planted++; }
      }
    }
    check('足は左右が同時には上がらず（交互）、上がる高さは ' + CFG.stepAmp + ' 以内。ほぼ止まっているときは足が地面についている', both === 0 && maxL <= CFG.stepAmp + 1e-9 && maxL > CFG.stepAmp * 0.9 && planted === 0 && cntp > 100);
    // 動いた距離に合わせて足が出る：足の入れ替わり（sin の符号の反転）の回数 ≒ 動いた距離 ÷ 1 歩の長さ。速い段階ほど細かい
    const rate = [];
    for (const lv of L) {
      let dist = 0, flips = 0, px = faceXAt(0, lv), ps = Math.sin(Math.PI * px / CFG.stride);
      for (let t = 0.002; t < 60; t += 0.002) { const x = faceXAt(t, lv), sn = Math.sin(Math.PI * x / CFG.stride); dist += Math.abs(x - px); if (sn * ps < 0) flips++; px = x; ps = sn; }
      rate.push({ dist, flips, perSec: flips / 60 });
    }
    check('足の入れ替わりの回数は、動いた距離 ÷ 1 歩の長さ（' + CFG.stride + '）にほぼ一致する（全段階。1 歩ごとに足が替わる）', rate.every(r => Math.abs(r.flips - r.dist / CFG.stride) <= Math.max(3, r.dist / CFG.stride * 0.05)), rate.map(r => r.flips + '/' + fmt(r.dist / CFG.stride)).join(' '));
    check('高い段階ほど足取りが速く・細かい（1 秒あたりの足の入れ替わり：二階 ' + fmt(rate[0].perSec) + ' → 月 ' + fmt(rate[9].perSec) + '）', rate[9].perSec > rate[0].perSec * 1.5 && rate.every((r, k) => k === 0 || r.perSec > rate[k - 1].perSec * 0.9));
  }
  {
    // 「オーライ」の吹き出し：狙っている間だけ、ときどき、控えめ
    const ts = []; for (let t = 0; t < 120; t += 0.01) ts.push(oraiAt(t));
    const shown = ts.filter(v => v > 0).length / ts.length;
    let on = 0, starts = [], prev = 0, maxRun = 0, run = 0;
    for (let k = 0; k < ts.length; k++) { if (ts[k] > 0 && prev === 0) starts.push(k * 0.01); if (ts[k] > 0) { run++; maxRun = Math.max(maxRun, run); } else run = 0; prev = ts[k]; }
    check('「オーライ」は 0〜1 で、全体の 3 割以下の時間だけ出る（' + pc(shown) + '）。1 回は ' + CFG.oraiShow + ' 秒以内、間隔は ' + CFG.oraiEvery + ' 秒おき', ts.every(v => v >= 0 && v <= 1) && shown > 0.1 && shown < 0.3 && maxRun * 0.01 <= CFG.oraiShow + 0.02 && starts.every((t, k) => k === 0 || Math.abs(t - starts[k - 1] - CFG.oraiEvery) < 0.03) && oraiAt(0) === 0 && oraiAt(CFG.oraiFirst + 0.5) > 0.9);
    fresh(2); advance(CFG.oraiFirst + 0.6);
    const inAim = Game.orai() > 0.9;
    Game.dropperX = 58; Game.release(); let anyFall = 0; for (let k = 0; k < 120 * 0.5 && Game.mode === 'fall'; k++) { Game.step(H); anyFall = Math.max(anyFall, Game.orai()); }
    const fallMode = Game.mode;
    land(); advance(0.3); const inRes = Game.orai();
    advance(1.5); const inNext = Game.orai();
    check('吹き出しは狙っている間だけ。滴を離したあと（落下中・結果）は出ない。次の段階の狙う画面では、始まって 1 秒後に出る', inAim && anyFall === 0 && fallMode === 'fall' && inRes === 0 && Game.mode !== 'fall' && (() => { Game.reset(); const t = Game.orai(); return t === 0; })());
    fresh(5); advance(CFG.oraiFirst + 0.5);
    check('高い段階（電波塔）の狙う画面でも出る（小窓の中の人に付く）', Game.orai() > 0.9);
  }

  // ===== Phase 4：認定証・自己ベスト・共有 =====
  {
    const D = new Date(2026, 11, 1);
    // 称号は段階ごとに決まる
    const rk = CFG.ranks;
    check('称号は 10 段階ぶん（二階〜月）で、重ならない。8 文字以内で、一言がある', rk.length === N && new Set(rk.map(r => r.title)).size === N && rk.every(r => r.title.length <= 8 && r.line.length > 0 && r.line.length <= 18) && rk[0].title === '目薬見習い' && rk[9].title === '月の目薬大明神', rk.map(r => r.title).join(' '));
    const bad = [];
    for (let k = 0; k < N; k++) {
      const c = buildCert(k, k === 9, k + 1, false, D);
      if (c.title !== rk[k].title || c.line !== rk[k].line || c.height !== L[k].height || c.place !== L[k].name || c.headline !== L[k].name + 'から目薬を差した') bad.push(k + 1 + '段階 中身');
      if (c.kind !== (k === 9 ? 'full' : 'mid')) bad.push(k + 1 + '段階 種類 ' + c.kind);
    }
    check('認定証の中身：「◯◯から目薬を差した」・高さ・称号・一言が段階ごとに決まる。月だけが全クリア（full＝金）、それ以外は mid', bad.length === 0, bad.slice(0, 3).join(' / '));
    const z = buildCert(-1, false, 0, false, D);
    check('二階で外したとき（0 段階成功）の証書：ことわざどおりの一言「二階から目薬は、やっぱり難しい」・高さ 0m・称号「目薬のたまご」', z.kind === 'zero' && z.headline === '二階から目薬は、やっぱり難しい' && z.height === '0m' && z.title === '目薬のたまご' && z.line.length > 0 && z.best === '' && z.newRecord === false);
    const f = buildCert(9, true, 10, true, D);
    check('全クリア（月）の証書：38万km・金色（kind = full）・新記録・自己ベスト 38万km', f.kind === 'full' && f.height === '38万km' && f.place === '月' && f.best === '38万km' && f.newRecord === true);
    check('日付は「2026年12月1日」の形。自己ベストがないときは空で、新記録の表示も出ない', f.date === '2026年12月1日' && dateText(new Date(2027, 0, 9)) === '2027年1月9日' && buildCert(2, false, 0, true, D).best === '' && buildCert(2, false, 0, true, D).newRecord === false);
    check('自己ベストは入れた段階数 → その高さの表示（3 段階 = 15m、10 段階 = 38万km）', buildCert(2, false, 3, false, D).best === '15m' && buildCert(9, true, 10, false, D).best === '38万km');

    // 自己ベストの保存と新記録の判定
    const mem = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
    const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
    const realStore = Rec.store, fake = mem();
    Rec.store = () => fake;
    CFG.startStage = 0; Game.rec = { seenMax: -1, best: 0 }; Game.useStorage = true;
    const clearTo = (n, failOff) => {   // 0 始まりで n 個入れて、次で外す（n=10 なら全クリア）
      Game.dropperX = 0; for (let q = 0; q < n; q++) { shoot(aimFor(0)); advance(reactSecs('success', Game.stage) + 0.05); }
      if (n < 10) { shoot(aimFor(failOff === undefined ? mid(P[0]) : failOff)); advance(CFG.reactFail + 0.05); }
    };
    fresh(0); clearTo(2);
    const c1 = Game.cert(new Date(2026, 11, 1));
    check('2 つ入れて外す：到達は 2 段階目（三階）。初めてなので新記録で、自己ベスト 9m が認定証に出る。保存される', Game.mode === 'over' && Game.reached === 1 && c1.title === '目薬一年生' && c1.height === '9m' && c1.best === '9m' && c1.newRecord === true && Rec.load(fake).best === 2);
    advance(0.6); Game.onDown(); clearTo(1);
    const c2 = Game.cert(new Date(2026, 11, 1));
    check('そのあと 1 つだけ入れて外す：自己ベスト（9m）は下がらず、新記録でもない', c2.height === '6m' && c2.best === '9m' && c2.newRecord === false && Rec.load(fake).best === 2);
    advance(0.6); Game.onDown(); clearTo(2);
    check('同じ高さ（2 つ）では新記録にならない', Game.cert().newRecord === false && Game.cert().best === '9m');
    advance(0.6); Game.onDown(); clearTo(4);
    const c3 = Game.cert(new Date(2026, 11, 1));
    check('もっと高く（4 つ：30m）入れると新記録。自己ベストが更新されて保存される。再読み込みしても残る', c3.newRecord === true && c3.best === '30m' && Rec.load(fake).best === 4 && (() => { Game.rec = Rec.load(fake); return Game.rec.best === 4; })());
    advance(0.6); Game.onDown(); clearTo(0);
    check('二階で外す（0 段階）と証書は zero。自己ベスト 30m は残り、新記録ではない', Game.cert().kind === 'zero' && Game.cert().best === '30m' && Game.cert().newRecord === false && Game.cert().height === '0m');
    advance(0.6); Game.onDown(); clearTo(10);
    const cf = Game.cert(new Date(2026, 11, 1));
    check('月まで全部入れると全クリア：金の証書、新記録、自己ベスト 38万km', Game.allClear && cf.kind === 'full' && cf.newRecord && cf.best === '38万km' && Rec.load(fake).best === 10);
    // 保存先が使えないときも落ちない（自己ベストはその場かぎり）
    Rec.store = () => boom; Game.rec = { seenMax: -1, best: 0 };
    check('localStorage が使えない（読み書きで例外）ときも、認定証・自己ベスト・新記録の判定で落ちない（その場かぎり）', (() => { try { fresh(0); clearTo(3); const c = Game.cert(); return c.best === '15m' && c.newRecord === true && Game.mode === 'over'; } catch (_) { return false; } })());
    const fake2 = mem(); Rec.store = () => fake2; Game.rec = { seenMax: -1, best: 0 };
    check('?stage= で途中から始めたテストプレイは、自己ベストを保存しない（記録を汚さない）', (() => { fresh(7); clearTo(1); return Object.keys(fake2.m).length === 0 && Game.useStorage && Game.rec.best === 8; })());
    Rec.store = realStore; Game.useStorage = false; Game.rec = { seenMax: -1, best: 0 }; CFG.startStage = 0;
  }
  {
    // 共有：文章・URL・X の投稿画面
    const D = new Date(2026, 11, 1);
    const c = buildCert(6, false, 7, true, D), cz = buildCert(-1, false, 0, false, D), cf = buildCert(9, true, 10, true, D);
    check('共有の文章：「◯◯から目薬を差しました」＋ハッシュタグ #二階から目薬（二階・途中・月）', shareText(buildCert(0, false, 1, true, D)) === '6mから目薬を差しました\n#二階から目薬' && shareText(c) === '1,000mから目薬を差しました\n#二階から目薬' && shareText(cf) === '38万kmから目薬を差しました\n#二階から目薬');
    check('二階で外したときの共有文：「二階から目薬は、やっぱり難しい…」＋ハッシュタグ', shareText(cz) === '二階から目薬は、やっぱり難しい…\n#二階から目薬');
    check('共有する URL は https://fish-suika.github.io/nikai-megusuri/ 。画像つき共有の本文は、文章のあとに URL', CFG.shareUrl === 'https://fish-suika.github.io/nikai-megusuri/' && shareBody(c) === shareText(c) + '\n' + CFG.shareUrl && shareBody(c).endsWith(CFG.shareUrl));
    const u = tweetUrl(c), q = u.split('?')[1].split('&');
    check('X の投稿画面（PC）の URL：https://twitter.com/intent/tweet?text=…&url=… 。文章と URL を正しくエンコードし、戻すと元どおり', u.startsWith('https://twitter.com/intent/tweet?text=') && q.length === 2 && decodeURIComponent(q[0].slice(5)) === shareText(c) && decodeURIComponent(q[1].slice(4)) === CFG.shareUrl && !/[ 　\n#]/.test(u), u.slice(0, 90));
    check('文章は X の 280 字（URL は 23 字として数える）に収まる', L.every((l, k) => { const t = shareText(buildCert(k, k === 9, k + 1, false, D)); return t.length + 24 <= 280; }) && shareText(cz).length + 24 <= 280);
    // 共有ボタン（認定証の中）の操作は、ゲームの入力にしない
    const btn = { closest: sel => (sel === '#cert' ? { id: 'cert' } : null) }, plain = { closest: () => null };
    check('認定証の中（共有ボタン）への操作はゲームの入力にしない（isCertTarget）。外・空は対象外', isCertTarget(btn) === true && isCertTarget(plain) === false && isCertTarget(null) === false && isCertTarget({}) === false);
    fresh(0); shoot(aimFor(mid(P[0]))); advance(CFG.reactFail + 0.6);
    const st0 = [Game.mode, Game.stage, Game.tries];
    // 共有ボタンを押す＝ゲームには何も送らない。ここで Game.onDown を呼ばなければ、再挑戦にならない
    check('共有ボタンのタップのあいだ、結果の画面は再挑戦に進まない（画面でボタンを押す動作は Game に入力を送らない）。外のタップだけが再挑戦', st0[0] === 'over' && (isCertTarget(btn) ? true : Game.onDown()) && Game.mode === 'over' && Game.stage === st0[1] && Game.tries === st0[2] && Game.onDown() === 'retry' && Game.mode === 'aim');
  }
  {
    // Phase 3 の気になった点：回っている間、頭・体・足が地面にめり込まない／画面の上にはみ出さない
    const bad = [], minTop = [];
    const pts = [[-24, 130], [24, 130], [24, 151], [-24, 151], [-41, 137], [-21, 151], [-40, 158], [-22, 158], [-37, 129], [-24, 129]];
    for (let k = 0; k < N; k++) {
      const Rx = reactionFor(k); if (Rx.tier < 1) continue;
      const pv = Rx.tier >= 2 ? [-6, 146] : [-40, 158];
      let worst = -1e9, top = 1e9;
      for (let rt = 0; rt <= Rx.secs + 1e-9; rt += 0.01) {
        const p = successPose(Rx, rt);
        for (const [x, y] of pts) {
          const dx = x - pv[0], dy = y - pv[1], yy = pv[1] + dx * Math.sin(p.ang) + dy * Math.cos(p.ang) + p.oy;
          worst = Math.max(worst, yy); top = Math.min(top, yy);
        }
      }
      if (worst > CFG.groundY + 0.5) bad.push((k + 1) + '段階 地面の下 ' + fmt(worst));
      if (top < 75) bad.push((k + 1) + '段階 上にはみ出す ' + fmt(top));
      minTop.push(fmt(worst));
    }
    check('成功の反応（のけぞる・飛ぶ・回る）の最中、頭・体・足は地面より下に出ず、画面の上にもはみ出さない（全段階・反応の最後まで）', bad.length === 0, bad.slice(0, 3).join(' / ') || '最も低い所 ' + minTop.join(' '));
    check('回っている間は体を持ち上げる（回る段階では spinLift 以上持ち上がる）。回らない段階は持ち上げない', [5, 6, 7, 8, 9].every(k => { const Rx = reactionFor(k); let mx = 0; for (let rt = 0; rt < Rx.secs; rt += 0.01) mx = Math.max(mx, -successPose(Rx, rt).oy); return mx >= CFG.spinLift - 1e-9; }) && [0, 1, 2, 3, 4].every(k => { const Rx = reactionFor(k); let mx = 0; for (let rt = 0; rt < Rx.secs; rt += 0.01) mx = Math.max(mx, -successPose(Rx, rt).oy); return mx < CFG.spinLift; }));
  }

  // ===== 固定刻みで同じ動き（コマ数に関係しない）=====
  {
    function runAt(dt) { fresh(4); Game.dropperX = 50; advance(1.5); Game.release(); let n = 0; while (Game.mode === 'fall' && n++ < 40000) Game.step(dt); return Game.result; }
    const a = runAt(H), b = runAt(1 / 60), c = runAt(1 / 144), d = runAt(1 / 30);
    check('120・60・144・30 コマ/秒で、結果の部位・横位置がほぼ同じ（高い段階でも）', [b, c, d].every(r => r.part === a.part && Math.abs(r.x - a.x) < 0.3), [a.x, b.x, c.x, d.x].map(fmt).join(' / '));
    const e1 = runAt(H), e2 = runAt(H);
    check('同じ操作なら同じ結果（乱数は使うが、シードが決まっている）', e1.x === e2.x && e1.part === e2.part && e1.t === e2.t);
  }

  // ===== 何度でも繰り返せる =====
  {
    CFG.startStage = 0; Game.reset(); Game.begin();
    let okLoop = true, ends = 0;
    for (let i = 0; i < 60 && okLoop; i++) {
      if (Game.mode !== 'aim') { okLoop = false; break; }
      Game.dropperX = 30 + (i * 13) % 55;
      Game.onDown(); advance(0.05); if (Game.onUp() !== 'drop') { okLoop = false; break; }
      land(); if (Game.mode !== 'result') { okLoop = false; break; }
      advance(CFG.reactFail + 0.05);   // 成功なら次の段階へ、失敗なら結果の画面へ
      if (Game.mode === 'over') { ends++; advance(CFG.retryWait + 0.01); if (Game.onDown() !== 'retry') { okLoop = false; break; } Game.onUp(); }
    }
    check('狙う → 落とす → 結果 →（次の段階／結果の画面→二階から再挑戦）を 60 回繰り返せる（毎回 aim に戻り、止まらない）', okLoop && Game.mode === 'aim' && Game.tries === 60 && ends >= 1, 'tries=' + Game.tries + ' 終了=' + ends);
  }
  CFG.startStage = 0;

  const s = document.createElement('h2');
  s.textContent = fail === 0 ? '全部 OK（' + (total - fail) + '/' + total + '）' : 'NG が ' + fail + ' 件（OK ' + (total - fail) + '/' + total + '）';
  s.className = fail === 0 ? 'ok' : 'ng';
  out.insertBefore(s, out.firstChild);
  window.__verifyFail = fail;
})();
