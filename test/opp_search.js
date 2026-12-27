const C = require('../src/core.js');
const files = 'abcdefgh';
const out = [];
for (const wk of ['d3', 'e3', 'f3', 'd2', 'e2', 'f2']) for (const bk of ['d5', 'e5', 'f5', 'd6', 'e6', 'f6']) {
  const board = {}; board[wk] = 'K'; board[bk] = 'k'; board['e2'] = board['e2'] || null;
  const pawn = wk === 'e2' ? null : 'e2';
  if (!pawn) continue;
  const rows = [];
  for (let r = 8; r >= 1; r--) { let s = '', e = 0; for (let f = 0; f < 8; f++) { const sqn = files[f] + r; const p = sqn === wk ? 'K' : sqn === bk ? 'k' : sqn === pawn ? 'P' : null; if (!p) { e++; continue; } if (e) { s += e; e = 0; } s += p; } if (e) s += e; rows.push(s); }
  const fen = rows.join('/') + ' w - - 0 1';
  let pos; try { pos = new C.Position(fen); } catch (e) { continue; }
  if (pos.attacked(pos.kings[1], 0) || pos.inCheck()) continue;
  const r = C.think(pos, { depth: 30, all: true, time: 1500 });
  const wins = r.scores.filter(x => x.s > 300);
  const km = r.scores.filter(x => (pos.b[x.m & 127] & 7) === 6);
  if (wins.length === 1 && km.length >= 4 && (pos.b[wins[0].m & 127] & 7) === 6) {
    const to = (wins[0].m >> 7) & 127, b = pos.kings[1];
    const opp = ((to & 7) === (b & 7) && Math.abs((to >> 4) - (b >> 4)) === 2);
    console.log(fen, 'gagnant :', pos.san(wins[0].m), opp ? '(opposition)' : '', r.scores.map(x => pos.san(x.m) + ':' + x.s).join(' '));
  }
}
