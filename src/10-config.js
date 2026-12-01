// ===== 調整用の数値（世界の座標は「遊ぶ場所の幅 = 100、高さ = 178」。y は下向きが正）=====
const CFG = {
  h: 1 / 120,            // 固定刻み（画面のコマ数に関係なく同じ動きにする）
  fieldW: 100, fieldH: 178,

  // ---- 配置 ----
  groundY: 158,          // 地面
  faceY: 130,            // 顔（目）の高さ。滴がここに来た瞬間に判定
  dropY0: 70,            // 滴が出る高さ（目薬の先）。段階ごとに上書きできる
  dropMinX: 26, dropMaxX: 92, dropStartX: 52,   // 目薬が動ける横の範囲と、最初の位置

  // ---- 操作・流れ ----
  dragGain: 1,           // 指の移動量に対する目薬の移動の倍率（1 = 指と同じだけ動く）
  keySpeed: 40,          // ←→ を押している間の目薬の速さ（単位/秒）
  retryWait: 0.5,        // 結果が出てから、タップを受け付けるまで（秒。誤タップ防止）
  reactSuccess: 1.3,     // 成功の反応を見せてから、次の段階へ進むまで（秒。0.5 秒後からタップで早送り）
  reactFail: 1.4,        // 失敗の反応を見せてから、結果の画面へ進むまで（秒）
  startStage: 0,         // 最初の段階（0 = 二階）。URL の ?stage=7 で上書き（テストプレイ用。画面には出さない）

  // ---- 風（横向きの力）----
  // 風 = 強さ × (0.75 sin(w1 t + p1) + 0.25 sin(w2 t + p2))。正が右向き。滴の横の加速度 = 風 × windAccel（段階ごとに決まる）
  // 風はゆっくり変わる（周期 約 35 秒と 17 秒）ので、離す瞬間の風を見れば落ちる間もほぼ同じ
  windW1: 0.18, windP1: 1.3, windW2: 0.36, windP2: 0.4,
  windVisMax: 1.0,       // 旗が真横になる風の強さ（段階をまたいで同じ目盛り）

  // ---- 下の人のふらつき（sin 波の組み合わせ。振れ幅と速さは段階ごと）----
  faceBase: 58,          // ふらつきの中心（目の中心の横位置）
  swayP1: 0.7, swayP2: 2.2,

  // ---- 顔の部位（目の中心からの横の距離。左がおでこ、右がほお）----
  eyeHalf: 6,            // 目の半分の幅。段階が上がっても変えない
  faceParts: null,       // 下で組み立てる

  // ---- まばたき ----
  blinkSeed: 20261201,   // まばたきの間隔の乱数のシード（段階ごとにずらす）

  // ---- カメラ（高い段階：落ちる間のカメラと、顔のアップ）----
  camA: 0.35,            // 落ち始め（滴を追って下へ）の割合。ここから先は下の人の場面が下から上がってくる
  zoomMax: 2.0,          // 顔のアップの拡大率
  slowFrom: 0.62,        // 落ちた割合がここを超えたらスローモーション
  slowScale: 0.45,       // スローの速さ（1 = 普通）

  // ---- 段階（二階から月まで）----
  // fallT：落ちる時間（秒。高いほど少し長く）／windAmp：風の強さ（旗の目盛り）／windDrift：最大の風で落ちる間に流れる量
  // swayA1・A2：ふらつきの振れ幅、swayW1・W2：その速さ（rad/秒）
  // blink：まばたき { gMin, gMax：閉じ終わりから次に閉じるまでの間隔（秒）, warn：予兆の長さ, close：閉じている長さ }
  levels: [
    { id: 'nikai',  name: '二階の窓',           height: '6m',     meters: 6,         view: 'cross', floors: 2, dropY0: 70, fallT: 1.10, windAmp: 0.60, windDrift: 3.3,  swayA1: 3.4,  swayA2: 1.4, swayW1: 1.35, swayW2: 2.10, blink: null },
    { id: 'sankai', name: '三階の窓',           height: '9m',     meters: 9,         view: 'cross', floors: 3, dropY0: 56, fallT: 1.30, windAmp: 0.65, windDrift: 4.2,  swayA1: 3.6,  swayA2: 1.5, swayW1: 1.30, swayW2: 2.00, blink: null },
    { id: 'oku5',   name: '5階建ての屋上',      height: '15m',    meters: 15,        view: 'tall',  dropY0: 70, fallT: 1.55, windAmp: 0.70, windDrift: 6.5,  swayA1: 5.0,  swayA2: 1.9, swayW1: 1.20, swayW2: 1.90, blink: { gMin: 5.0, gMax: 9.0, warn: 0.9, close: 0.45 } },
    { id: 'bldg10', name: '10階のビル',         height: '30m',    meters: 30,        view: 'tall',  dropY0: 70, fallT: 1.85, windAmp: 0.75, windDrift: 9,    swayA1: 6.0,  swayA2: 2.2, swayW1: 1.10, swayW2: 1.80, blink: { gMin: 4.6, gMax: 8.0, warn: 0.9, close: 0.45 } },
    { id: 'condo',  name: '高層マンションの屋上', height: '100m',   meters: 100,       view: 'tall',  dropY0: 70, fallT: 2.15, windAmp: 0.80, windDrift: 12,   swayA1: 7.0,  swayA2: 2.5, swayW1: 1.00, swayW2: 1.70, blink: { gMin: 4.8, gMax: 8.0, warn: 0.9, close: 0.45 } },
    { id: 'tower',  name: '電波塔のてっぺん',   height: '300m',   meters: 300,       view: 'tall',  dropY0: 70, fallT: 2.45, windAmp: 0.85, windDrift: 15,   swayA1: 7.8,  swayA2: 2.7, swayW1: 0.95, swayW2: 1.60, blink: { gMin: 5.0, gMax: 8.0, warn: 0.9, close: 0.45 } },
    { id: 'balloon', name: '熱気球',            height: '1,000m', meters: 1000,      view: 'tall',  dropY0: 70, fallT: 2.75, windAmp: 0.90, windDrift: 18,   swayA1: 8.4,  swayA2: 2.9, swayW1: 0.90, swayW2: 1.50, blink: { gMin: 5.2, gMax: 8.5, warn: 0.9, close: 0.45 } },
    { id: 'jet',    name: '旅客機の窓',         height: '10,000m', meters: 10000,    view: 'tall',  dropY0: 70, fallT: 3.05, windAmp: 0.94, windDrift: 21,   swayA1: 9.0,  swayA2: 3.1, swayW1: 0.85, swayW2: 1.45, blink: { gMin: 5.6, gMax: 9.0, warn: 0.9, close: 0.45 } },
    { id: 'iss',    name: '宇宙ステーション',   height: '400km',  meters: 400000,    view: 'tall',  dropY0: 70, fallT: 3.30, windAmp: 0.97, windDrift: 23.5, swayA1: 9.5,  swayA2: 3.3, swayW1: 0.82, swayW2: 1.40, blink: { gMin: 5.9, gMax: 9.5, warn: 0.9, close: 0.45 } },
    { id: 'moon',   name: '月',                 height: '38万km', meters: 380000000, view: 'tall',  dropY0: 70, fallT: 3.60, windAmp: 1.00, windDrift: 26,   swayA1: 10.0, swayA2: 3.5, swayW1: 0.80, swayW2: 1.35, blink: { gMin: 6.2, gMax: 10.0, warn: 0.9, close: 0.45 } },
  ],

  // ---- 結果の表示 [大きな文字, 小さな文字] ----
  msgs: {
    eye:      ['入った！', 'しみる〜'],
    lid:      ['まぶた', 'ぱちっ'],
    forehead: ['おでこ', 'ぺちっ'],
    nose:     ['鼻', 'はっくしょん'],
    cheek:    ['ほお', 'ぺたっ'],
    ground:   ['地面', 'ぽたっ'],
  },
};
CFG.faceParts = [
  { id: 'forehead', from: -22, to: -CFG.eyeHalf },
  { id: 'eye',      from: -CFG.eyeHalf, to: CFG.eyeHalf },
  { id: 'nose',     from: CFG.eyeHalf, to: 13 },
  { id: 'cheek',    from: 13, to: 22 },
];
// 落ちる時間に合わせて、重力と風の強さ（加速度）を決める
for (const lv of CFG.levels) {
  lv.gravity = 2 * (CFG.faceY - lv.dropY0) / (lv.fallT * lv.fallT);              // 出る高さから顔まで fallT 秒で落ちる
  lv.windAccel = 2 * lv.windDrift / (lv.windAmp * lv.fallT * lv.fallT);          // 最大の風が落ちる間ずっと吹いたときに windDrift 流れる
}
