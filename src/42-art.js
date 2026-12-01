// ===== 下の人の絵（仮）。顔は横向きで上を向き、目をずっと見開いている。座標は目の中心が x = 0、顔の上面が y = faceY =====
// 目を閉じるのは、成功の「しみる」反応と、鼻に当たったくしゃみのときだけ（まばたきはない）
const ease = k => k * k * (3 - 2 * k);
function star4(x, y, r) {
  cx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? r * 0.38 : r; cx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  cx.closePath(); cx.fill();
}

function drawPerson(tv) {
  const fx = Game.faceX(tv), res = Game.result, rt = Game.resultT, part = res ? res.part : '';
  const fy = CFG.faceY;
  const inResult = (Game.mode === 'result' || Game.mode === 'over') && res;   // 結果の画面でも、最後の反応のまま
  const R = inResult && part === 'eye' ? reactionFor(res.stage) : null;       // 成功の反応（段階で大きくなる）

  // ---- 反応で体が動く ----
  let ox = 0, oy = 0, ang = 0, lift = [0, 0];
  if (R) {
    if (R.tier === 0) {                       // 二階・三階：目をぎゅっと閉じて、ぶるっと震える程度
      oy = -0.9 * Math.abs(Math.sin(rt * 14)) * Math.exp(-rt * 2.5); ox = Math.sin(rt * 55) * 0.5 * Math.exp(-rt * 3);
    } else if (R.tier === 1) {                // 中くらい：のけぞって、足踏み
      const a = Math.min(1, rt / 0.2), back = 1 - ease(clamp((rt - 1.0) / 0.35, 0, 1));
      ang = -(0.22 + 0.32 * R.amp) * ease(a) * back;
      lift = [Math.max(0, Math.sin(rt * 17)) * 3.5 * R.amp, Math.max(0, -Math.sin(rt * 17)) * 3.5 * R.amp];
      oy = -Math.abs(Math.sin(rt * 17)) * 1.2 * R.amp;
    } else {                                   // 高い段階：飛び上がる・回る（月がいちばん大きい）
      oy = -R.hop * Math.abs(Math.sin(rt * Math.PI * 1.7)) * Math.exp(-rt * 0.75);
      ang = R.spin * Math.PI * 2 * ease(clamp(rt / (0.65 + 0.25 * R.spin), 0, 1));
      ox = Math.sin(rt * 30) * 0.6 * Math.exp(-rt * 2);
    }
  } else if (inResult) {
    if (part === 'forehead') oy = 1.6 * Math.sin(clamp(rt / 0.25, 0, 1) * Math.PI);
    else if (part === 'nose') oy = -2.2 * Math.sin(clamp(rt / 0.3, 0, 1) * Math.PI) * (rt > 0.12 ? 1 : 0.4);
    else if (part === 'cheek') ox = Math.sin(rt * 40) * 0.9 * Math.exp(-rt * 4);
    else if (part === 'ground') oy = 0.6 * Math.sin(clamp(rt / 0.5, 0, 1) * Math.PI);   // しょんぼり
  }
  // 足取り：オーライ、オーライと真下に入ろうとする（成功の反応のあいだは反応が優先）
  const lv = Game.lv(), sp = R ? null : stepOf(tv, lv);
  let spread = 0;
  if (sp) {
    lift = [sp.l, sp.r]; spread = sp.brace;
    oy += -Math.abs(Math.sin(Math.PI * fx / CFG.stride)) * 0.5 * sp.mv + sp.brace * 0.7;   // 歩くと小さく弾み、踏ん張ると少し沈む
    ang = clamp(sp.v * 0.02, -0.1, 0.1) * (1 - sp.brace);                                    // 進む向きへ少し傾く
  }
  const closed = !!R || (inResult && part === 'nose' && rt > 0.1) || (inResult && part === 'forehead' && rt < 0.3);   // 目を閉じる反応
  const worry = inResult && !R;
  // 落ちてくる滴を見て、目が少し大きくなる
  let wide = 1;
  if (Game.mode === 'fall' && Game.drop) wide = 1 + 0.18 * clamp((Game.drop.y - Game.lv().dropY0) / (CFG.faceY - Game.lv().dropY0), 0, 1);

  cx.save();
  cx.translate(fx + ox, oy);
  cx.save();
  if (ang) {
    const pv = R && R.tier >= 2 ? [-6, 146] : [-30, 158];      // 回るのは体の真ん中、のけぞるのは足もとを軸に
    cx.translate(pv[0], pv[1]); cx.rotate(ang); cx.translate(-pv[0], -pv[1]);
  }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  const line = '#7a5a3a';

  // 体（頭の左下。小さな体で、地面に立っている）
  cx.fillStyle = '#3a3a4a'; cx.fillRect(-40 - 2 * spread, 155 - lift[0], 9, 3); cx.fillRect(-31 + 2 * spread, 155 - lift[1], 9, 3);   // 靴（踏ん張るときは広げる）
  cx.fillStyle = '#6b6f9a'; cx.fillRect(-37, 148, 12, 8 - Math.max(lift[0], lift[1]) * 0.5);                  // ズボン
  cx.fillStyle = '#5aa9e6'; rr(cx, -41, 137, 20, 14, 4); cx.fill(); cx.strokeStyle = line; cx.lineWidth = 0.6; cx.stroke();   // シャツ
  cx.strokeStyle = '#ffd9b0'; cx.lineWidth = 2.6;                                // 腕（だらんと下げる。高い段階の成功では万歳）
  cx.beginPath();
  if (sp) {   // 両手を少し広げて構える（足が出るたびに小さくゆれ、踏ん張るときは震える）
    const wob = Math.sin(Math.PI * fx / CFG.stride * 2) * 0.8 * sp.mv + sp.brace * Math.sin(tv * 40) * 0.4;
    cx.moveTo(-31, 141); cx.lineTo(-41, 137 + wob); cx.moveTo(-31, 141); cx.lineTo(-22, 137 - wob);
  } else if (R && R.tier >= 2) { cx.moveTo(-31, 142); cx.lineTo(-37, 131 - Math.abs(Math.sin(rt * 12)) * 2); cx.moveTo(-31, 142); cx.lineTo(-24, 131 - Math.abs(Math.cos(rt * 12)) * 2); }
  else { cx.moveTo(-31, 142); cx.lineTo(-31, 152); }
  cx.stroke();

  // 頭（上面が顔）
  const head = () => rr(cx, -24, fy, 48, 21, 9);
  cx.fillStyle = '#ffd9b0'; head(); cx.fill();
  cx.save(); head(); cx.clip();
  cx.fillStyle = '#4a3328'; cx.fillRect(-25, fy - 1, 9, 24);                    // 髪（後ろ側）
  cx.fillStyle = '#ffb9a0'; cx.beginPath(); cx.arc(17, fy + 3, 3.4 + (inResult && part === 'cheek' ? 1.6 * Math.exp(-rt * 3) : 0), 0, 6.3); cx.globalAlpha = 0.55; cx.fill(); cx.globalAlpha = 1;   // ほおの赤み
  cx.restore();
  cx.strokeStyle = line; cx.lineWidth = 0.7; head(); cx.stroke();

  // おでこのまゆ（いつも真剣）
  cx.strokeStyle = '#4a3328'; cx.lineWidth = 1.5;
  cx.beginPath();
  if (closed) { cx.moveTo(-13.5, fy + 0.2); cx.lineTo(-8.5, fy - 0.9); }          // ぎゅっと寄る
  else if (worry) { cx.moveTo(-13.5, fy - 0.8); cx.lineTo(-8.5, fy + 0.3); }      // 困り眉（ちょっと迷惑そう）
  else { cx.moveTo(-13.5, fy + 0.3); cx.lineTo(-8.5, fy - 0.8); }                 // きりっ
  cx.stroke();

  // 鼻（くしゃみのときは赤くふくらむ）
  const sneeze = inResult && part === 'nose';
  const nb = sneeze ? 1 + 0.9 * Math.exp(-rt * 4) : 1;
  cx.fillStyle = sneeze ? '#ff9f8c' : '#ffd9b0'; cx.strokeStyle = line; cx.lineWidth = 0.7;
  cx.beginPath(); cx.moveTo(CFG.eyeHalf + 0.2, fy); cx.quadraticCurveTo(9.5, fy - 4.6 * nb, 12.8, fy); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#b57a5a'; cx.beginPath(); cx.arc(10.9, fy - 0.9, 0.5, 0, 6.3); cx.fill();

  // 目（ずっと見開いている）
  const eh = CFG.eyeHalf - 0.4;
  if (closed) {
    cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(-eh, fy + 0.2); cx.quadraticCurveTo(0, fy + 3.4, eh, fy + 0.2); cx.stroke();
    cx.lineWidth = 0.7;
    for (const lx of [-3.6, 0, 3.6]) { cx.beginPath(); cx.moveTo(lx, fy + 1.9); cx.lineTo(lx * 1.25, fy + 3.6); cx.stroke(); }
  } else {
    const ry = 3.3 * wide, cy = fy + 1.4;
    cx.fillStyle = '#fff'; cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 0.7;
    cx.beginPath(); cx.ellipse(0, cy, eh, ry, 0, 0, 6.3); cx.fill(); cx.stroke();
    const ir = 2.5 * Math.min(wide, 1.1);
    cx.fillStyle = '#5a3a22'; cx.beginPath(); cx.arc(0, cy - 0.2, ir, 0, 6.3); cx.fill();
    cx.fillStyle = '#1b1b24'; cx.beginPath(); cx.arc(0, cy - 0.2, ir * 0.52, 0, 6.3); cx.fill();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-0.8, cy - 0.9, 0.6, 0, 6.3); cx.fill();
    cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 0.7;                                // 上まつげ
    for (const lx of [-4, 0, 4]) { cx.beginPath(); cx.moveTo(lx, fy - 0.8); cx.lineTo(lx * 1.2, fy - 2.6); cx.stroke(); }
  }

  // 口（ほおの先）
  cx.strokeStyle = '#8a4a3a'; cx.lineWidth = 0.9; cx.beginPath();
  if (R && R.tier >= 2) { cx.fillStyle = '#b03a3a'; cx.ellipse(20.5, fy + 5.5, 1.6, 2 + 0.8 * Math.abs(Math.sin(rt * 12)), 0, 0, 6.3); cx.fill(); }   // 「しみるぅ〜！」と大きな口
  else if (R) { cx.moveTo(18.5, fy + 5.5); cx.quadraticCurveTo(20, fy + 4, 21, fy + 5.5); cx.quadraticCurveTo(22, fy + 7, 23, fy + 5.5); }              // 「しみる〜」と、ゆがむ
  else if (inResult && part === 'cheek') cx.arc(20, fy + 5.5, 1.4, 0, 6.3);
  else if (worry) { cx.moveTo(18.5, fy + 6.5); cx.quadraticCurveTo(20.5, fy + 4.6, 22.5, fy + 6.5); }
  else { cx.moveTo(18.5, fy + 5.5); cx.lineTo(22.5, fy + 5.5); }
  cx.stroke();
  cx.restore();   // 回転ここまで

  if (inResult) drawReaction(part, rt, fy, res, R);
  const ob = Game.orai(tv);
  if (ob > 0.01) drawOrai(ob, fy);
  cx.restore();
}

// 「オーライ」の吹き出し（狙っている間だけ。小さく控えめに）
function drawOrai(v, fy) {
  const w = 17, h = 6.6, x = -26, y = fy - 16.5;
  cx.save(); cx.globalAlpha = v; cx.translate(x + w / 2, y + h / 2); cx.scale(0.85 + 0.15 * v, 0.85 + 0.15 * v); cx.translate(-(x + w / 2), -(y + h / 2));
  cx.fillStyle = '#fff'; cx.strokeStyle = '#7a5a3a'; cx.lineWidth = 0.5;
  rr(cx, x, y, w, h, 2.4); cx.fill(); cx.stroke();
  cx.beginPath(); cx.moveTo(x + w - 5, y + h - 0.2); cx.lineTo(x + w - 2, y + h + 3); cx.lineTo(x + w - 8, y + h - 0.2); cx.closePath(); cx.fill();
  cx.fillStyle = '#fff'; cx.fillRect(x + w - 7.6, y + h - 1, 5.2, 1.4);
  cx.fillStyle = '#2b2b3a'; cx.font = 'bold 3.6px "Hiragino Maru Gothic ProN","Yu Gothic UI",Meiryo,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText('オーライ', x + w / 2, y + h / 2 + 0.2);
  cx.restore();
}

// 当たった所の濡れたあと（ぺちっ・ぺたっ）と、はじける線
function wetSpot(rel, rt, fy) {
  const k = clamp(rt / 0.12, 0, 1);
  cx.fillStyle = 'rgba(74,168,255,0.92)'; cx.beginPath(); cx.ellipse(rel, fy - 0.5, 1.6 + 2.6 * k, 0.9 + 0.6 * k, 0, 0, 6.3); cx.fill();
  cx.fillStyle = '#ffffffcc'; cx.beginPath(); cx.arc(rel - 0.8, fy - 0.9, 0.5, 0, 6.3); cx.fill();
  if (rt < 0.32) {
    cx.strokeStyle = 'rgba(255,255,255,' + (1 - rt / 0.32).toFixed(2) + ')'; cx.lineWidth = 0.7;
    for (let i = 0; i < 5; i++) { const a = -Math.PI * (0.12 + 0.19 * i), r0 = 3 + rt * 12; cx.beginPath(); cx.moveTo(rel + Math.cos(a) * r0, fy - 1 + Math.sin(a) * r0); cx.lineTo(rel + Math.cos(a) * (r0 + 2.4), fy - 1 + Math.sin(a) * (r0 + 2.4)); cx.stroke(); }
  }
}

// 反応の飾り（成功の星・湯気・輪、失敗の汗・くしゃみ・がーん）
function drawReaction(part, rt, fy, res, R) {
  cx.lineCap = 'round';
  if (R) {
    const dur = R.secs, fade = 1 - clamp((rt - 0.25 * dur) / (0.75 * dur), 0, 1);
    cx.strokeStyle = '#ffffffcc'; cx.lineWidth = 0.8;               // 目のまわりの「しみる」放射線
    for (const [x, a] of [[-9, -2.2], [0, -1.57], [9, -0.9]]) {
      const r0 = 7 + Math.min(rt, 0.3) * 4;
      cx.beginPath(); cx.moveTo(x + Math.cos(a) * r0 * 0.8, fy + 1 + Math.sin(a) * r0); cx.lineTo(x + Math.cos(a) * (r0 + 3), fy + 1 + Math.sin(a) * (r0 + 3)); cx.stroke();
    }
    if (R.tier >= 1) {                                               // 星（段階が上がるほど多く、遠くまで）
      const cols = ['#ffe14d', '#ffffff', '#ffb0d0', '#9fe6ff'];
      for (let i = 0; i < R.stars; i++) {
        const h1 = hash(i * 1.3 + 1), h2 = hash(i * 2.7 + 2), h3 = hash(i * 3.9 + 3), h4 = hash(i * 5.1 + 4);
        const p = Math.max(0, rt - 0.04 * h1) * (0.8 + 0.6 * h2), r = 5 + p * (14 + 18 * R.amp) * (0.5 + h3), a = i * 2.399;
        cx.globalAlpha = fade * clamp(p * 6, 0, 1); cx.fillStyle = cols[i % 4];
        star4(Math.cos(a) * r * 1.3, fy + 1 + Math.sin(a) * r * 0.85 - p * 3, (1.1 + 1.4 * h4) * (0.7 + 0.6 * R.amp));
      }
      cx.globalAlpha = 1;
    }
    if (R.steam) {                                                   // 湯気（頭から立ちのぼる）
      cx.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        const h = hash(i * 4.4), ph = ((rt * (0.5 + 0.5 * h) + i * 0.17) % 1);
        cx.globalAlpha = 0.65 * (1 - ph) * fade; cx.beginPath(); cx.arc(-16 + i * 5.5 + Math.sin(rt * 5 + i) * 1.4, fy - 2 - ph * 16, 1.4 + ph * 2.2, 0, 6.3); cx.fill();
      }
      cx.globalAlpha = 1;
    }
    if (R.tier >= 3) {                                               // 最大級：光の輪が広がる
      for (let j = 0; j < 2; j++) {
        const t = rt - j * 0.28; if (t <= 0) continue;
        cx.globalAlpha = clamp(1 - t / 0.9, 0, 1) * 0.9; cx.strokeStyle = j ? '#ffffff' : '#ffe14d'; cx.lineWidth = 1.6 - j * 0.6;
        cx.beginPath(); cx.arc(0, fy + 4, 4 + t * 55, 0, 6.3); cx.stroke();
      }
      cx.globalAlpha = 1;
    }
  } else if (part === 'forehead') {
    wetSpot(clamp(res.rel, -20, -7), rt, fy);
    sweat(-17, fy, rt);
  } else if (part === 'cheek') {
    wetSpot(clamp(res.rel, 14, 21), rt, fy);
    sweat(8, fy, rt);
  } else if (part === 'nose') {
    if (rt > 0.1) {   // くしゃみのしぶき
      cx.fillStyle = '#ffffffdd'; cx.globalAlpha = clamp(1 - (rt - 0.1) / 0.6, 0, 1);
      for (let i = 0; i < 8; i++) { const a = -0.5 - i * 0.22, r = 3 + (rt - 0.1) * 26; cx.beginPath(); cx.arc(11 + Math.cos(a) * r, fy - 3 + Math.sin(a) * r, 0.5 + (i % 2) * 0.3, 0, 6.3); cx.fill(); }
      cx.globalAlpha = 1;
    }
    cx.strokeStyle = '#ffffffcc'; cx.lineWidth = 0.8;   // 「はっくしょん」の勢いの線
    for (let i = 0; i < 3; i++) { cx.beginPath(); cx.moveTo(17 + i * 2, fy - 7 + i * 3); cx.lineTo(22 + i * 2, fy - 8 + i * 3.4); cx.stroke(); }
  } else if (part === 'ground') {
    // がーん（おでこの上に縦線）と汗
    cx.strokeStyle = '#3a4a7a'; cx.lineWidth = 0.9; cx.globalAlpha = clamp(rt / 0.4, 0, 1);
    for (let j = 0; j < 4; j++) { cx.beginPath(); cx.moveTo(-10 + j * 6, fy - 12); cx.lineTo(-10 + j * 6, fy - 5 - (j % 2) * 2); cx.stroke(); }
    cx.globalAlpha = 1;
    sweat(-17, fy, rt);
  }
}
function sweat(sx, fy, rt) {
  const k = clamp(rt / 0.5, 0, 1);
  cx.fillStyle = '#8fd0ff'; cx.strokeStyle = '#1f5fb0'; cx.lineWidth = 0.3;
  cx.beginPath(); cx.moveTo(sx, fy - 7 + k); cx.quadraticCurveTo(sx + 1.6, fy - 4.6 + k, sx + 1.1, fy - 3.8 + k); cx.arc(sx, fy - 3.8 + k, 1.1, 0, Math.PI); cx.quadraticCurveTo(sx - 1.6, fy - 4.6 + k, sx, fy - 7 + k); cx.fill(); cx.stroke();
}
