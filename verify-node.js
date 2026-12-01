// verify のロジックを node でも回す（画面なし）。使い方: node verify-node.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const lines = [];
const el = () => ({ className: '', textContent: '', appendChild(c) { lines.push(c); }, insertBefore(c) { lines.unshift(c); }, get firstChild() { return null; } });
const out = el();
const document = { getElementById: () => out, createElement: () => el() };
const window = {};
const code = ['10-config.js', '20-logic.js', '50-audio.js', 'verify-tests.js'].map(src).join('\n');
new Function('document', 'window', code)(document, window);
for (const l of lines) console.log(l.textContent);
process.exit(window.__verifyFail ? 1 : 0);
