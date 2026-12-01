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
  // 滴が着く時刻（段階が始まってからの秒数）の前後 m 秒に、まばたきで閉じていないか
  function blinkSafe(stage, tNow, m) {
    const lv = L[stage], s = simulateDrop(0, tNow, lv), ts = s.t;   // 段階の開始が 0 のとき
    if (!lv.blink) return true;
    for (let d = -m; d <= m + 1e-9; d += 0.05) if (blinkState(ts + d, stage) === 'closed') return false;
    return true;
  }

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
  check('出る高さ < 顔 < 地面。結果の文字が 6 通り（目・まぶた・おでこ・鼻・ほお・地面）そろう', L.every(l => l.dropY0 < CFG.faceY) && CFG.faceY < CFG.groundY && ['eye', 'lid', 'forehead', 'nose', 'cheek', 'ground'].every(k => CFG.msgs[k] && CFG.msgs[k].length === 2));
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

  // ===== まばたき =====
  {
    const bad = [], info = [];
    for (let i = 0; i < N; i++) {
      const b = L[i].blink;
      if (i < 2) { if (b !== null || blinkSchedule(i, 100).length !== 0 || blinkState(30, i) !== 'open' || lidAt(30, i) !== 0) bad.push((i + 1) + '段階 まばたきがある'); continue; }
      const sch = blinkSchedule(i, 400);
      let prevO = 0;
      for (const e of sch) {
        const gap = e.c - prevO;
        if (Math.abs((e.c - e.w) - b.warn) > 1e-9 || Math.abs((e.o - e.c) - b.close) > 1e-9) bad.push((i + 1) + '段階 予兆/閉じる時間');
        if (gap < b.gMin - 1e-9 || gap > b.gMax + 1e-9) bad.push((i + 1) + '段階 間隔 ' + fmt(gap));
        prevO = e.o;
      }
      if (b.warn < 0.7) bad.push((i + 1) + '段階 予兆が短い');
      if (b.gMin < L[i].fallT + 0.6) bad.push((i + 1) + '段階 閉じ終わった直後に離しても避けられる余裕がない');
      info.push((i + 1) + ':' + b.gMin + '〜' + b.gMax + 's');
    }
    check('1〜2 段階はまばたきなし。3〜10 段階は、予兆（0.7 秒以上）→ 閉じる → 開く。間隔は設定の範囲（まれ）', bad.length === 0, bad.slice(0, 3).join(' / ') || '間隔 ' + info.join(' '));
    // 状態の移り変わり
    const st = 5, e = blinkSchedule(st, 100)[1], b = L[st].blink;
    check('まばたきの状態：予兆の前は開、予兆の間は warn、閉じている間は closed、開いたあとは open', blinkState(e.w - 0.01, st) === 'open' && blinkState(e.w + 0.01, st) === 'warn' && blinkState(e.c - 0.01, st) === 'warn' && blinkState(e.c + 0.01, st) === 'closed' && blinkState(e.o - 0.01, st) === 'closed' && blinkState(e.o + 0.01, st) === 'open');
    check('まぶた：予兆の間は半分くらい（0.15〜0.6）でしょぼしょぼ、閉じている間は 1、離れた所は 0', lidAt(e.w + b.warn * 0.6, st) > 0.15 && lidAt(e.w + b.warn * 0.6, st) < 0.6 && lidAt(e.c + 0.1, st) === 1 && lidAt(e.w - 0.5, st) === 0 && lidAt(e.o + 0.5, st) === 0);
    check('まばたきの予定は毎回同じ（乱数のシード付き）。段階ごとに違う', blinkSchedule(5, 50)[0].c === blinkSchedule(5, 50)[0].c && blinkSchedule(5, 50)[0].c !== blinkSchedule(6, 50)[0].c);
    // 閉じている瞬間に着くとまぶた、予兆の間・開いたあとは入る
    function landAt(stage, target, off) {
      fresh(stage);
      const lv = Game.lv(), s = simulateDrop(0, 0, lv);
      advance(Math.max(0, target - s.fall - 0.01));
      const s2 = simulateDrop(0, Game.t, lv);
      advance(0);
      const r = shoot(aimFor(off === undefined ? 0 : off));
      return { r, dt: s2.t - target };
    }
    const out2 = [];
    for (const stage of [2, 5, 9]) {
      const e1 = blinkSchedule(stage, 100)[0], bb = L[stage].blink;
      const a = landAt(stage, e1.c + bb.close / 2), b2 = landAt(stage, e1.w + bb.warn / 2), c2 = landAt(stage, e1.o + 0.15), d2 = landAt(stage, e1.c - 0.12);
      if (!(a.r.part === 'lid' && a.r.kind === 'fail')) out2.push(stage + 1 + '段階 閉じた瞬間が ' + a.r.part);
      if (!(b2.r.part === 'eye' && c2.r.part === 'eye' && d2.r.part === 'eye')) out2.push(stage + 1 + '段階 開いている/予兆のときに入らない ' + b2.r.part + c2.r.part + d2.r.part);
    }
    check('目の真ん中に当てても、閉じている瞬間に着くと「まぶた」で失敗。予兆の間・閉じる直前・開いた直後は入る（3・6・10 段階）', out2.length === 0, out2.join(' / '));
    check('目の外に当たる場合は、まばたきに関係なく部位のまま（閉じていても おでこ は おでこ）', (() => { const e1 = blinkSchedule(5, 100)[0]; const r = landAt(5, e1.c + 0.2, mid(P[0])).r; return r.part === 'forehead'; })());
  }

  // ===== 流れ：段階の進行 =====
  {
    fresh(0);
    check('狙う画面から始まる（二階。落とさない）', Game.mode === 'aim' && Game.stage === 0 && Game.drop === null);
    const r = shoot(aimFor(0));
    check('目に入れば成功（入った！）。すぐは次へ進まず、反応を見せる', r.kind === 'success' && Game.mode === 'result' && Game.stage === 0 && Game.reached === 0 && Game.cleared === 1);
    advance(CFG.reactSuccess - 0.1);
    check('反応を見せている間は結果のまま', Game.mode === 'result');
    advance(0.2);
    check('成功の反応のあと、次の段階（三階）の狙う画面へ。滴も結果も消える', Game.mode === 'aim' && Game.stage === 1 && Game.drop === null && Game.result === null && Game.events.some(e => e.type === 'next' && e.stage === 1));
    check('段階の始まりの時刻が更新される（まばたき・演出の基準）', Game.stageTime() >= 0 && Game.stageTime() < 0.3);
    const r2 = shoot(aimFor(0));
    advance(CFG.retryWait + 0.01);
    check('結果から 0.5 秒後からは、タップで反応を早送りして次の段階へ', Game.canSkip() && Game.onDown() === 'skip' && Game.stage === 2 && Game.mode === 'aim' && r2.kind === 'success');
    // 早送りの誤タップ防止
    const r3 = shoot(aimFor(0));
    advance(CFG.retryWait - 0.1);
    check('結果から 0.4 秒まではタップしても進まない（誤タップ防止）', Game.onDown() === 'ignored' && Game.onConfirm() === 'ignored' && Game.mode === 'result' && Game.stage === 2);
    // 失敗で終わり
    advance(CFG.reactSuccess);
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
      let w = 0;
      // まばたきを避けて（予兆を見て、着く前後 0.2 秒に閉じない時刻を選び）、風とふらつきを読んで離す
      while (!blinkSafe(stage, Game.t - Game.stageT0, 0.2) && w++ < 120 * 30) Game.step(H);
      const t0 = Game.t;
      const r = shoot(aimFor(0));
      log.push((stage + 1) + ':' + r.part);
      if (r.kind !== 'success') break;
      advance(CFG.reactSuccess + 0.05);
    }
    check('風・ふらつき・まばたきを読むボットで、二階から月まで 10 段階を通して到達できる（途中で外さない）', log.length === 10 && log.every(s => s.endsWith('eye')), log.join(' '));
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
      let okI = 0, okIB = 0, okC = 0, okS = 0, okNone = 0, okErr = 0, nErr = 0, wait = 0, waitMax = 0;
      for (let k = 0; k < n; k++) {
        const t0 = 8 + k * 0.6173;
        // 1) 読む（風・ふらつきを完全に読み、まばたきの予兆を見て避ける）。まばたきと重なるなら、安全になるまで待つ
        let tr = t0; while (!blinkSafe(i, tr, 0.2) && tr < t0 + 30) tr += H * 6;
        wait += tr - t0; waitMax = Math.max(waitMax, tr - t0);
        const sI = simulateDrop(0, tr, lv), xI = faceXAt(sI.t, lv);
        if (eyeAt(xI, sI.t, lv) && blinkState(sI.t, i) !== 'closed') okI++;
        for (const e of [-3, -1.5, 1.5, 3]) { nErr++; if (eyeAt(xI + e, sI.t, lv) && blinkState(sI.t, i) !== 'closed') okErr++; }
        // 2) まばたきを見ない（風とふらつきは完全に読む）
        const sB = simulateDrop(0, t0, lv);
        if (blinkState(sB.t, i) !== 'closed') okIB++;
        // 3) 風は「いまの値のまま」と見て、ふらつきは完全に読む（人が旗を見て狙うときの近似）
        const w0 = windAt(t0, lv), a = lv.windAccel * w0 * lv.fallT * lv.fallT / 2;   // いまの風が落ちる間ずっと続くとしたときの流れ
        const sC = simulateDrop(0, t0, lv);
        const xLand = faceXAt(sC.t, lv) - a + (sC.x - 0);   // 離す位置 = 顔の位置 − 見積もった流れ。実際の着地 = 離す位置 + 実際の流れ（sC.x は離す位置 0 のときの流れ）
        if (eyeAt(xLand, sC.t, lv) && blinkState(sC.t, i) !== 'closed') okC++;
        // 4) ふらつきを読まない（いまの顔の位置に、風は完全に読んで狙う）
        if (eyeAt(faceXAt(t0, lv), sC.t, lv) && blinkState(sC.t, i) !== 'closed') okS++;
        // 5) 何も読まない（いまの顔の位置にそのまま）
        if (eyeAt(faceXAt(t0, lv) + sC.x, sC.t, lv) && blinkState(sC.t, i) !== 'closed') okNone++;
      }
      res.push({ i, I: okI / n, IB: okIB / n, C: okC / n, S: okS / n, None: okNone / n, Err: okErr / nErr, wait: wait / n, waitMax });
      rows.push((i + 1) + '段階 ' + lv.height.padStart(7) + '：読む ' + pc(okI / n) + '／風を今の値と見る ' + pc(okC / n) + '／ふらつきを読まない ' + pc(okS / n) + '／何も読まない ' + pc(okNone / n) + '／まばたきを見ない ' + pc(okIB / n) + '／平均の待ち ' + fmt(wait / n) + ' 秒（最長 ' + fmt(waitMax) + '）');
    }
    note('---- ボットの成功率（各段階 300 回）。「読む」は風・ふらつきを読み、まばたきの予兆を見て避ける ----');
    for (const r of rows) note(r);
    check('風・ふらつき・まばたきを読めば、全段階で 100% 入る', res.every(r => r.I === 1), res.map(r => pc(r.I)).join(' '));
    check('狙いが ±3（目の幅の 4 分の 1）ずれても 100% 入る（全段階）', res.every(r => r.Err === 1), res.map(r => pc(r.Err)).join(' '));
    check('まばたきを避けるための待ちは、平均 3 秒以内・最長でも 8 秒以内（離す機会が来ない段階がない）', res.every((r, i) => r.wait < 3 && r.waitMax < 8), res.map(r => fmt(r.wait) + '/' + fmt(r.waitMax)).join(' '));
    check('二階・三階は、何も読まなくてもほぼ入る（二階 80% 以上・三階 70% 以上）。読めば 100%', res[0].None >= 0.8 && res[1].None >= 0.7, pc(res[0].None) + ' ' + pc(res[1].None));
    check('何も読まない成功率は段階が上がるほど下がり、月では 25% 未満', res.every((r, i) => i === 0 || r.None <= res[i - 1].None + 0.05) && res[9].None < 0.25 && res[9].None < res[0].None - 0.6, res.map(r => pc(r.None)).join(' '));
    check('ふらつきを読まないと、高い段階では外れやすい（月で 30% 未満）。読めば入る', res[9].S < 0.3 && res[9].I === 1 && res[5].S < res[0].S, res.map(r => pc(r.S)).join(' '));
    check('風を「いまの値のまま」と見て狙っても、落ちる間の風の変化は小さいので、全段階で 85% 以上入る（読めば入る）', res.every(r => r.C >= 0.85), res.map(r => pc(r.C)).join(' '));
    check('まばたきを見ないと、高い段階では外れることがある（まばたきの時に着く割合が 1 割前後）', res[9].IB < 1 && res[9].IB > 0.8 && res[0].IB === 1 && res[1].IB === 1, res.map(r => pc(r.IB)).join(' '));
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
