// ===== 下の人の絵（仮）。顔は横向きで上を向き、目を見開いている。座標は目の中心が x = 0、顔の上面が y = faceY =====
function drawPerson(tv) {
  const fx = Game.faceX(tv), res = Game.result, rt = Game.resultT, part = res ? res.part : '';
  const fy = CFG.faceY;
  const inResult = (Game.mode === 'result' || Game.mode === 'over') && res;   // 結果の画面でも、最後の反応のまま
  // 反応で体が動く
  let ox = 0, oy = 0;
  if (inResult) {
    if (part === 'lid') oy = 1.2 * Math.sin(clamp(rt / 0.2, 0, 1) * Math.PI);
    else if (part === 'eye') { oy = -0.9 * Math.abs(Math.sin(rt * 14)) * Math.exp(-rt * 2.5); ox = Math.sin(rt * 55) * 0.5 * Math.exp(-rt * 3); }
    else if (part === 'forehead') oy = 1.6 * Math.sin(clamp(rt / 0.25, 0, 1) * Math.PI);
    else if (part === 'nose') oy = -2.2 * Math.sin(clamp(rt / 0.3, 0, 1) * Math.PI) * (rt > 0.12 ? 1 : 0.4);
    else if (part === 'cheek') ox = Math.sin(rt * 40) * 0.9 * Math.exp(-rt * 4);
  }
  // まぶた：結果の反応があるときはそれに従い、そうでなければ、まばたき（予兆でしょぼしょぼ→閉じる）
  let lid = inResult ? ((part === 'eye' || part === 'lid' || (part === 'nose' && rt > 0.1)) ? 1 : 0) : Game.lid(tv);
  if (inResult && lid === 0 && part !== 'ground' && part !== 'forehead' && part !== 'cheek') lid = Game.lid(tv);
  const closed = lid > 0.95;
  const squint = !inResult && lid > 0.05 && lid < 0.95;   // 予兆：目がしょぼしょぼ
  const worry = (inResult && part !== 'eye') || squint;
  // 落ちてくる滴を見て、目が少し大きくなる
  let wide = 1;
  if (Game.mode === 'fall' && Game.drop) wide = 1 + 0.18 * clamp((Game.drop.y - CFG.dropY0) / (CFG.faceY - CFG.dropY0), 0, 1);

  cx.save();
  cx.translate(fx + ox, oy);
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  const line = '#7a5a3a';

  // 体（頭の左下。小さな体で、地面に立っている）
  cx.fillStyle = '#3a3a4a'; cx.fillRect(-40, 155, 18, 3);                       // 靴
  cx.fillStyle = '#6b6f9a'; cx.fillRect(-37, 148, 12, 8);                       // ズボン
  cx.fillStyle = '#5aa9e6'; rr(cx, -41, 137, 20, 14, 4); cx.fill(); cx.strokeStyle = line; cx.lineWidth = 0.6; cx.stroke();   // シャツ
  cx.strokeStyle = '#ffd9b0'; cx.lineWidth = 2.6;                                // 腕（だらんと下げる）
  cx.beginPath(); cx.moveTo(-31, 142); cx.lineTo(-31, 152); cx.stroke();

  // 頭（上面が顔）
  const head = () => rr(cx, -24, fy, 48, 21, 9);
  cx.fillStyle = '#ffd9b0'; head(); cx.fill();
  cx.save(); head(); cx.clip();
  cx.fillStyle = '#4a3328'; cx.fillRect(-25, fy - 1, 9, 24);                    // 髪（後ろ側）
  cx.fillStyle = '#ffb9a0'; cx.beginPath(); cx.arc(17, fy + 3, 3.4, 0, 6.3); cx.globalAlpha = 0.55; cx.fill(); cx.globalAlpha = 1;   // ほおの赤み
  cx.restore();
  cx.strokeStyle = line; cx.lineWidth = 0.7; head(); cx.stroke();

  // おでこのまゆ（いつも真剣）
  cx.strokeStyle = '#4a3328'; cx.lineWidth = 1.5;
  cx.beginPath();
  if (closed) { cx.moveTo(-13.5, fy + 0.2); cx.lineTo(-8.5, fy - 0.9); }          // ぎゅっと寄る
  else if (worry) { cx.moveTo(-13.5, fy - 0.8); cx.lineTo(-8.5, fy + 0.3); }      // 困り眉
  else { cx.moveTo(-13.5, fy + 0.3); cx.lineTo(-8.5, fy - 0.8); }                 // きりっ
  cx.stroke();

  // 鼻
  const nb = part === 'nose' && inResult ? 1 + 0.9 * Math.exp(-rt * 4) : 1;
  cx.fillStyle = '#ffd9b0'; cx.strokeStyle = line; cx.lineWidth = 0.7;
  cx.beginPath(); cx.moveTo(CFG.eyeHalf + 0.2, fy); cx.quadraticCurveTo(9.5, fy - 4.6 * nb, 12.8, fy); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#b57a5a'; cx.beginPath(); cx.arc(10.9, fy - 0.9, 0.5, 0, 6.3); cx.fill();

  // 目
  const eh = CFG.eyeHalf - 0.4;
  if (closed) {
    cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(-eh, fy + 0.2); cx.quadraticCurveTo(0, fy + 3.4, eh, fy + 0.2); cx.stroke();
    cx.lineWidth = 0.7;
    for (const lx of [-3.6, 0, 3.6]) { cx.beginPath(); cx.moveTo(lx, fy + 1.9); cx.lineTo(lx * 1.25, fy + 3.6); cx.stroke(); }
  } else {
    const ry = Math.max(0.7, 3.3 * wide * (1 - lid * 1.4)), cy = fy + 1.4 + (3.3 * wide - ry) * 0.25;   // しょぼしょぼ：細く、ゆれる
    cx.fillStyle = '#fff'; cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 0.7;
    cx.beginPath(); cx.ellipse(0, cy, eh, ry, 0, 0, 6.3); cx.fill(); cx.stroke();
    const ir = Math.min(2.5 * Math.min(wide, 1.1), ry * 0.95);
    cx.fillStyle = '#5a3a22'; cx.beginPath(); cx.arc(0, cy - 0.2, ir, 0, 6.3); cx.fill();
    cx.fillStyle = '#1b1b24'; cx.beginPath(); cx.arc(0, cy - 0.2, ir * 0.52, 0, 6.3); cx.fill();
    if (!squint) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-0.8, cy - 0.9, 0.6, 0, 6.3); cx.fill(); }
    cx.strokeStyle = '#2b2b3a'; cx.lineWidth = 0.7;                                // 上まつげ
    for (const lx of [-4, 0, 4]) { cx.beginPath(); cx.moveTo(lx, fy - 0.8); cx.lineTo(lx * 1.2, fy - 2.6); cx.stroke(); }
  }

  // 口（ほおの先）
  cx.strokeStyle = '#8a4a3a'; cx.lineWidth = 0.9; cx.beginPath();
  if (inResult && part === 'eye') { cx.moveTo(18.5, fy + 5.5); cx.quadraticCurveTo(20, fy + 4, 21, fy + 5.5); cx.quadraticCurveTo(22, fy + 7, 23, fy + 5.5); }   // 「しみる〜」と、ゆがむ
  else if (inResult && part === 'cheek') cx.arc(20, fy + 5.5, 1.4, 0, 6.3);
  else if (worry) { cx.moveTo(18.5, fy + 6.5); cx.quadraticCurveTo(20.5, fy + 4.6, 22.5, fy + 6.5); }
  else { cx.moveTo(18.5, fy + 5.5); cx.lineTo(22.5, fy + 5.5); }
  cx.stroke();

  if (inResult) drawReaction(part, rt, fy);
  cx.restore();
}

// 反応の小さな飾り（汗・くしゃみ・しみるときの線）
function drawReaction(part, rt, fy) {
  cx.lineCap = 'round';
  if (part === 'eye') {
    cx.strokeStyle = '#ffffffcc'; cx.lineWidth = 0.8;
    for (const [x, a] of [[-9, -2.2], [0, -1.57], [9, -0.9]]) {   // 目のまわりに「しみる」放射線
      const r0 = 7 + Math.min(rt, 0.3) * 4;
      cx.beginPath(); cx.moveTo(x + Math.cos(a) * r0 * 0.8, fy + 1 + Math.sin(a) * r0); cx.lineTo(x + Math.cos(a) * (r0 + 3), fy + 1 + Math.sin(a) * (r0 + 3)); cx.stroke();
    }
  } else if (part === 'nose') {
    if (rt > 0.1) {   // くしゃみのしぶき
      cx.fillStyle = '#ffffffdd'; cx.globalAlpha = clamp(1 - (rt - 0.1) / 0.6, 0, 1);
      for (let i = 0; i < 6; i++) { const a = -0.5 - i * 0.28, r = 3 + (rt - 0.1) * 26; cx.beginPath(); cx.arc(11 + Math.cos(a) * r, fy - 3 + Math.sin(a) * r, 0.5 + (i % 2) * 0.3, 0, 6.3); cx.fill(); }
      cx.globalAlpha = 1;
    }
  } else if (part === 'forehead' || part === 'cheek' || part === 'ground' || part === 'lid') {
    // 汗
    const sx = part === 'cheek' ? 8 : -17, k = clamp(rt / 0.5, 0, 1);
    cx.fillStyle = '#8fd0ff'; cx.strokeStyle = '#1f5fb0'; cx.lineWidth = 0.3;
    cx.beginPath(); cx.moveTo(sx, fy - 7 + k); cx.quadraticCurveTo(sx + 1.6, fy - 4.6 + k, sx + 1.1, fy - 3.8 + k); cx.arc(sx, fy - 3.8 + k, 1.1, 0, Math.PI); cx.quadraticCurveTo(sx - 1.6, fy - 4.6 + k, sx, fy - 7 + k); cx.fill(); cx.stroke();
  }
}
