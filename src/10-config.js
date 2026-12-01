// ===== 調整用の数値（世界の座標は「遊ぶ場所の幅 = 100、高さ = 178」。y は下向きが正）=====
const CFG = {
  h: 1 / 120,            // 固定刻み（画面のコマ数に関係なく同じ動きにする）
  fieldW: 100, fieldH: 178,

  // ---- 配置 ----
  groundY: 158,          // 地面
  faceY: 130,            // 顔（目）の高さ。滴がここに来た瞬間に判定
  dropY0: 70,            // 滴が出る高さ（目薬の先）
  dropMinX: 26, dropMaxX: 92, dropStartX: 52,   // 目薬が動ける横の範囲と、最初の位置

  // ---- 物理 ----
  gravity: 100,          // 重力（世界の単位/秒²）。60 の高さを約 1.1 秒で落ちる
  dragGain: 1,           // 指の移動量に対する目薬の移動の倍率（1 = 指と同じだけ動く）
  keySpeed: 40,          // ←→ を押している間の目薬の速さ（単位/秒）
  retryWait: 0.5,        // 結果が出てから、再挑戦を受け付けるまで（秒）

  // ---- 風（横向きの力）。段階ごとに強さを変える ----
  // 風 = 強さ × (0.75 sin(w1 t + p1) + 0.25 sin(w2 t + p2))。正が右向き。滴の横の加速度 = 風 × windAccel
  windW1: 0.5, windP1: 1.3, windW2: 1.3, windP2: 0.4,
  windVisMax: 1.0,       // 旗が真横になる風の強さ（段階をまたいで同じ目盛り）

  // ---- 下の人のふらつき（sin 波の組み合わせ）----
  faceBase: 58,          // ふらつきの中心（目の中心の横位置）
  swayW1: 1.35, swayP1: 0.7, swayW2: 2.1, swayP2: 2.2,

  // ---- 顔の部位（目の中心からの横の距離。左がおでこ、右がほお）----
  eyeHalf: 6,            // 目の半分の幅。ここに入れば成功
  faceParts: null,       // 下で組み立てる

  // ---- 段階（Phase 1 は二階だけ）----
  levels: [
    { id: 'nikai', name: '二階の窓', height: '6m', windAmp: 0.6, windAccel: 9, swayA1: 3.4, swayA2: 1.4 },
  ],

  // ---- 結果の表示 [大きな文字, 小さな文字] ----
  msgs: {
    eye:      ['入った！', 'しみる〜'],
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
