// テストプレイ用：URL の ?stage=7 で 7 段階目（1 = 二階 … 10 = 月）から始める。画面には出さない。再挑戦もその段階から
(function () {
  const m = /[?&]stage=(\d+)/.exec(location.search);
  if (m) CFG.startStage = clamp(parseInt(m[1], 10) - 1, 0, LAST);
})();
Game.useStorage = true; Game.rec = Rec.load();   // 到達した段階の記録（使えない環境ではその場かぎり）
Game.reset();
resize();
bindUI();
requestAnimationFrame(frame);
