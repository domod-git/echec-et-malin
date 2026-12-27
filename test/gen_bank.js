// Génère des défis à partir de parties jouées par des moteurs maladroits.
// Usage : node test/gen_bank.js <secondes> <fichier-sortie>
const C = require('../src/core.js');
const fs = require('fs');
const DURATION = +(process.argv[2] || 600) * 1000, OUT = process.argv[3] || '/tmp/bank.jsonl';
const t0 = Date.now();
const MATV = [0, 1, 3, 3, 5, 9, 0];
function material(pos, color) { let s = 0; for (let q = 0; q < 128; q++) { if (q & 0x88) { q += 7; continue; } const p = pos.b[q]; if (p && (p >> 3) === color) s += MATV[p & 7]; } return s; }
function diff(pos, color) { return material(pos, color) - material(pos, color ^ 1); }
function pieceCount(pos) { let n = 0; for (let q = 0; q < 128; q++) { if (q & 0x88) { q += 7; continue; } if (pos.b[q]) n++; } return n; }
const seen = new Set();
try { fs.readFileSync(OUT, 'utf8').split('\n').filter(Boolean).forEach(l => seen.add(JSON.parse(l).fen.split(' ').slice(0, 2).join(' '))); } catch (e) { /* nouveau fichier */ }
let games = 0, found = 0;
const THEME_MAP = { mat: 'mat1', fourchette: 'fourchette', clouage: 'clouage', enfilade: 'enfilade', decouverte: 'decouverte', gratuit: 'gratuit', sacrifice: 'sacrifice', defenseur: 'defenseur', promotion: 'promotion' };
const BASE = { mat1: 450, gratuit: 500, promotion: 650, fourchette: 700, defenseur: 800, clouage: 800, enfilade: 800, decouverte: 850, mat2: 850, sacrifice: 1000, mat3: 1150, autre: 900 };

function consider(pos, lastMove, prevScore) {
  const legal = pos.legalMoves();
  if (legal.length < 4) return;
  const key = pos.fen().split(' ').slice(0, 2).join(' ');
  if (seen.has(key)) return;
  const quick = C.think(pos, { depth: 3, all: true, time: 400 });
  if (!quick.scores || quick.scores.length < 2) return;
  const s1 = quick.scores[0].s, s2 = quick.scores[1].s, mi = C.mateIn(s1);
  const isMate = mi > 0 && mi <= 3;
  if (isMate && process.env.TACTIQUES) return; // variante « tactiques » : on laisse les mats de côté
  if (!isMate) {
    if (s1 < 220 || s1 - s2 < 200) return;
    if (prevScore !== null && s1 - prevScore < 250) return; // la tactique existait déjà avant
  }
  // vérification approfondie
  const deep = C.think(pos, { depth: isMate ? 2 * mi + 1 : 6, all: true, time: 4000 });
  const b = deep.scores[0], b2 = deep.scores[1];
  const dmi = C.mateIn(b.s);
  let theme, sol, mateN = 0;
  const first = b.m;
  const fi = pos.info(first);
  if (dmi > 0 && dmi <= 3) {
    const mates = deep.scores.filter(x => { const k = C.mateIn(x.s); return k > 0 && k <= dmi; });
    if (dmi === 1 && mates.length > 2) return;
    if (dmi > 1 && mates.length !== 1) return;
    if (dmi > 1 && C.mateIn(b2.s) > 0 && C.mateIn(b2.s) <= dmi) return;
    mateN = dmi;
    theme = 'mat' + dmi;
    const line = C.runTask({ type: 'think', fen: pos.fen(), opts: { depth: 2 * dmi + 1, time: 4000 } }).pv.slice(0, 2 * dmi - 1);
    if (line.length !== 2 * dmi - 1) return;
    // la ligne doit vraiment finir par un mat
    const q = pos.copy(); for (const u of line) { const m = q.parseUci(u); if (!m) return; q.make(m); }
    if (!(q.inCheck() && !q.legalMoves().length)) return;
    sol = line;
  } else {
    if (C.mateIn(b.s) < 0 || b.s < 220 || b.s - b2.s < 180) return;
    // pas une simple reprise
    if (lastMove && (lastMove >> 17) & C.F_CAP && ((lastMove >> 7) & 127) === ((first >> 7) & 127)) return;
    const d0 = diff(pos, pos.turn);
    const tol = process.env.TACTIQUES ? 5 : 3;
    if (d0 > tol || d0 < -tol) return;
    const line = C.runTask({ type: 'think', fen: pos.fen(), opts: { depth: 6, time: 3000 } }).pv;
    const q = pos.copy(), me = pos.turn;
    let cut = -1;
    for (let i = 0; i < line.length && i < 6; i++) {
      const m = q.parseUci(line[i]); if (!m) break; q.make(m);
      if (i % 2 === 0) {
        const gain = diff(q, me) - d0;
        // la réponse adverse (si connue) ne doit pas reprendre l'avantage
        let stable = gain >= 2;
        if (stable && i + 1 < line.length) { const r = q.parseUci(line[i + 1]); if (r) { q.make(r); stable = diff(q, me) - d0 >= 2; q.unmake(); } }
        if (stable) { cut = i; break; }
      }
    }
    if (cut < 0) return;
    sol = line.slice(0, cut + 1);
    const ev = C.think(pos, { depth: 5, time: 1500 });
    if (ev.move !== first) return;
    const dm = C.describeMove(pos, first, { ev });
    theme = THEME_MAP[dm.theme] || 'autre';
  }
  // à quelle profondeur le coup est-il trouvé ? (plus c'est profond, plus c'est dur)
  let foundAt = 6;
  for (let d = 1; d <= 5; d++) { const r = C.think(pos, { depth: d, quiesce: true }); if (r.move === first && (mateN || r.score > 150)) { foundAt = d; break; } }
  let rating = BASE[theme] || 900;
  if (!fi.captured && !(() => { const q = pos.copy(); q.make(first); return q.inCheck(); })()) rating += 90;
  else if ((() => { const q = pos.copy(); q.make(first); return q.inCheck(); })()) rating -= 40;
  if (!mateN) rating += 60 * ((sol.length - 1) / 2);
  const pc = pieceCount(pos);
  if (pc > 22) rating += 40; if (pc <= 10) rating -= 40;
  rating += (foundAt - 2) * 45;
  rating = Math.round(rating / 10) * 10;
  seen.add(key);
  found++;
  fs.appendFileSync(OUT, JSON.stringify({ fen: pos.fen(), sol, theme, rating, mate: mateN }) + '\n');
}

while (Date.now() - t0 < DURATION) {
  games++;
  const pos = new C.Position();
  let prevScore = null, last = 0;
  // variante « tactiques » : des joueurs un peu plus forts, dont les erreurs sont des fourchettes, clouages ou enfilades plutôt que des pièces oubliées
  const level = process.env.TACTIQUES ? [{ depth: 2, noise: 45 }, { depth: 3, noise: 35 }, { depth: 2, noise: 25 }, { depth: 3, noise: 60 }][games % 4]
    : [{ depth: 1, noise: 120, randomPct: 0.12 }, { depth: 2, noise: 70, randomPct: 0.05 }, { depth: 2, noise: 40 }][games % 3];
  for (let ply = 0; ply < 140 && Date.now() - t0 < DURATION; ply++) {
    const st = pos.status(); if (st.over) break;
    if (ply >= 6) {
      try { consider(pos, last, prevScore); } catch (e) { /* position ignorée */ }
    }
    const opts = ply < 6 ? { depth: 1, noise: 160 } : level;
    const r = C.think(pos, opts);
    // score vu par l'adversaire après notre coup = -(notre score)
    // évaluation avant le coup (avec le meilleur jeu), vue par l'adversaire : sert à savoir si la tactique vient de ce coup
    const q = C.think(pos, { depth: 2, quiesce: true });
    prevScore = -q.score;
    last = r.move;
    pos.make(r.move);
  }
  if (games % 5 === 0) console.log('parties', games, 'défis', found, Math.round((Date.now() - t0) / 1000) + 's');
}
console.log('FIN parties', games, 'défis', found);
