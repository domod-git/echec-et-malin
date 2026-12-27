// Table exacte de la finale roi + pion blanc contre roi (analyse rétrograde), pour vérifier le contenu.
// kpk.win(stm, wk, bk, p) : true si les blancs gagnent. Cases 0..63 (a1 = 0, h8 = 63).
const R = s => s >> 3, F = s => s & 7;
const adj = (a, b) => a !== b && Math.abs(R(a) - R(b)) <= 1 && Math.abs(F(a) - F(b)) <= 1;
const kmoves = [];
for (let s = 0; s < 64; s++) { kmoves[s] = []; for (let t = 0; t < 64; t++) if (adj(s, t)) kmoves[s].push(t); }
const pawnAtt = (p, s) => R(s) === R(p) + 1 && Math.abs(F(s) - F(p)) === 1;
const idx = (stm, wk, bk, p) => ((stm * 64 + wk) * 64 + bk) * 64 + p;
const N = 2 * 64 * 64 * 64;
const WIN = new Uint8Array(N), LEGAL = new Uint8Array(N);
for (let stm = 0; stm < 2; stm++) for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) for (let p = 8; p < 56; p++) {
  if (wk === bk || wk === p || bk === p || adj(wk, bk)) continue;
  if (stm === 0 && pawnAtt(p, bk)) continue; // les noirs ne peuvent pas être en échec quand les blancs jouent
  LEGAL[idx(stm, wk, bk, p)] = 1;
}
function whiteMoves(wk, bk, p) {
  const out = [];
  kmoves[wk].forEach(t => { if (t !== p && !adj(t, bk)) out.push({ wk: t, p }); });
  const up = p + 8;
  if (up !== wk && up !== bk) {
    if (up >= 56) out.push({ promo: up, wk });
    else out.push({ wk, p: up });
    if (R(p) === 1 && p + 16 !== wk && p + 16 !== bk) out.push({ wk, p: p + 16 });
  }
  return out;
}
function blackMoves(wk, bk, p) {
  const out = [];
  kmoves[bk].forEach(t => { if (adj(t, wk) || pawnAtt(p, t)) return; out.push({ bk: t, cap: t === p }); });
  return out;
}
let changed = true, it = 0;
while (changed) {
  changed = false; it++;
  for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) for (let p = 8; p < 56; p++) {
    let i = idx(0, wk, bk, p);
    if (LEGAL[i] && !WIN[i]) {
      for (const m of whiteMoves(wk, bk, p)) {
        if (m.promo !== undefined) { if (!adj(bk, m.promo) || adj(wk, m.promo)) { WIN[i] = 1; break; } continue; }
        if (WIN[idx(1, m.wk, bk, m.p)]) { WIN[i] = 1; break; }
      }
      if (WIN[i]) changed = true;
    }
    i = idx(1, wk, bk, p);
    if (LEGAL[i] && !WIN[i]) {
      const ms = blackMoves(wk, bk, p);
      if (ms.length && ms.every(m => !m.cap && LEGAL[idx(0, wk, m.bk, p)] && WIN[idx(0, wk, m.bk, p)])) { WIN[i] = 1; changed = true; }
    }
  }
}
const sq = n => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 8;
const name = s => 'abcdefgh'[F(s)] + (R(s) + 1);
module.exports = { win: (stm, wk, bk, p) => !!WIN[idx(stm, sq(wk), sq(bk), sq(p))], sq, name, whiteMoves: (a, b, c) => whiteMoves(sq(a), sq(b), sq(c)) };
if (require.main === module) {
  const K = module.exports;
  console.log('itérations', it);
  const show = (stm, wk, bk, p) => console.log(stm ? 'noirs' : 'blancs', 'au trait', 'R' + wk, 'r' + bk, 'p' + p, '->', K.win(stm, wk, bk, p) ? 'GAIN' : 'nulle');
  show(0, 'd2', 'd5', 'e2');
  K.whiteMoves('d2', 'd5', 'e2').forEach(m => console.log('  après', m.promo !== undefined ? 'promo' : (m.wk !== sq('d2') ? 'R' + name(m.wk) : name(m.p)), K.win(1, name(m.wk), 'd5', name(m.p)) ? 'GAIN' : 'nulle'));
  show(1, 'd3', 'd5', 'e2');
}
