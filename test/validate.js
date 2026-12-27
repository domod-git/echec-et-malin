const C = require('../src/core.js');
const K = require('../src/content.js');
let errors = 0, warnings = 0;
const err = (where, msg) => { errors++; console.log('ERREUR', where, msg); };
const warn = (where, msg) => { warnings++; console.log('  avert.', where, msg); };
const SQ = /^[a-h][1-8]$/;

function load(where, fen, needKings) {
  let p;
  try { p = new C.Position(fen); } catch (e) { err(where, 'FEN ' + e.message); return null; }
  if (needKings) {
    if (p.kings[0] < 0 || p.kings[1] < 0) { err(where, 'roi manquant'); return null; }
    if (p.attacked(p.kings[p.turn ^ 1], p.turn)) { err(where, 'le camp qui ne joue pas est en échec'); return null; }
  }
  return p;
}
function play(where, p, u) {
  const m = p.parseUci(u);
  if (!m) { err(where, 'coup illégal ' + u + ' dans ' + p.fen()); return false; }
  p.make(m); return true;
}
function arrowsOk(where, arr) { (arr || []).forEach(a => { if (!SQ.test(a[0]) || !SQ.test(a[1])) err(where, 'flèche ' + a); }); }
function rootRanking(p, depth) {
  const r = C.think(p, { depth: depth || 4, all: true });
  return r.scores.map(x => ({ u: p.uci(x.m), san: p.san(x.m), s: x.s }));
}

function checkFind(where, st) {
  const p = load(where, st.fen, true); if (!p) return;
  const mode = st.mode || (st.mate ? 'mate' : 'exact');
  Object.keys(st.alt || {}).forEach(u => { if (!p.parseUci(u)) err(where, 'alt illégal ' + u); });
  const first = Array.isArray(st.sol[0]) ? st.sol[0] : [st.sol[0]];
  first.forEach(u => { if (!p.parseUci(u)) err(where, 'solution illégale ' + u); });
  if (mode === 'best' || mode === 'exact') {
    const rank = rootRanking(p, 5);
    const best = rank[0];
    const tops = rank.slice(0, 5).map(x => x.san + ':' + x.s).join(' ');
    first.forEach(u => {
      const r = rank.find(x => x.u === u);
      if (!r) return;
      if (r.s < best.s - (st.tol || 60) && Math.abs(best.s) < C.MATE - 500) err(where, `solution ${r.san} (${r.s}) bien moins bonne que ${best.san} (${best.s}) | ${tops}`);
    });
    if (mode === 'exact') {
      const solScore = Math.max(...first.map(u => (rank.find(x => x.u === u) || { s: -1e9 }).s));
      const others = rank.filter(x => first.indexOf(x.u) < 0 && x.s >= solScore - 40 && x.s > 150);
      if (others.length) warn(where, 'autres coups aussi bons : ' + others.map(x => x.san + ':' + x.s).join(' ') + ' | sol ' + solScore);
    }
    console.log('  ok', where, '|', tops);
  }
  const q = p.copy();
  for (let i = 0; i < st.sol.length; i++) {
    let e = st.sol[i];
    if (e === '*') {
      const r = C.think(q, { depth: 4 });
      if (!r.move) break;
      const next = st.sol[i + 1];
      if (next && next !== '*') {
        const nexts = Array.isArray(next) ? next : [next];
        q.legalMoves().forEach(rm => { q.make(rm); nexts.forEach(nu => { if (!q.parseUci(nu)) err(where, `après la réponse ${C.sqName(rm & 127)}${C.sqName((rm >> 7) & 127)}, ${nu} est illégal`); }); q.unmake(); });
      }
      q.make(r.move); continue;
    }
    if (Array.isArray(e)) e = e[0];
    if (!play(where, q, e)) return;
  }
  if (mode === 'mate') {
    const st2 = q.status();
    if (st.sol.length >= 2 * st.mate - 1 && !(st2.over && st2.reason === 'mat')) err(where, 'la solution ne finit pas par un mat : ' + q.fen());
    const r = C.think(p, { depth: 2 * st.mate + 1 });
    const mi = C.mateIn(r.score);
    if (mi !== st.mate) err(where, `mat en ${st.mate} annoncé, le moteur trouve ${mi} (${p.san(r.move)})`);
    else console.log('  ok', where, 'mat en', mi, p.san(r.move));
  }
}

function checkPlay(where, st) {
  const p = load(where, st.fen, true); if (!p) return;
  const side = p.turn;
  let n = 0;
  const hasQ = () => p.b.some((v, i) => !(i & 0x88) && (v & 7) === C.QUEEN && (v >> 3) === side);
  while (n < st.max * 2 + 2) {
    if (p.status().over) break;
    if (st.goal === 'promote' && hasQ()) break;
    const r = C.think(p, p.turn === side ? { time: 600 } : st.eng);
    p.make(r.move); n++;
  }
  const s = p.status(), kidMoves = Math.ceil(n / 2);
  let okGoal = false;
  if (st.goal === 'promote') okGoal = hasQ();
  if (st.goal === 'mate' || st.goal === 'win') okGoal = s.over && s.reason === 'mat' && s.winner === side;
  if (!okGoal) err(where, `but ${st.goal} non atteint par le moteur en ${kidMoves} coups : ${p.fen()} ${s.reason || ''}`);
  else console.log('  ok', where, `but ${st.goal} atteint en ${kidMoves} coups (limite ${st.max})`);
  if (okGoal && kidMoves > st.max * 0.75) warn(where, 'limite serrée pour un enfant');
}

function checkStep(where, st) {
  arrowsOk(where, st.arrows); arrowsOk(where, st.after && st.after.arrows); arrowsOk(where, st.winArrows);
  Object.values(st.hl || {}).forEach(l => l.forEach(s => { if (!SQ.test(s)) err(where, 'case ' + s); }));
  if (st.t === 'info') {
    const p = load(where, st.fen, !!st.anim); if (!p) return;
    (st.anim || []).forEach(u => play(where, p, u));
  } else if (st.t === 'select') {
    const p = load(where, st.fen, true); if (!p) return;
    st.targets.forEach(s => { if (!SQ.test(s)) err(where, 'cible ' + s); });
  } else if (st.t === 'find') checkFind(where, st);
  else if (st.t === 'choose') {
    const p = load(where, st.fen, true); if (!p) return;
    if (!st.opts.filter(o => o.ok).length) err(where, 'aucune bonne réponse');
    const hasMoves = st.opts.some(o => o.u);
    const rank = hasMoves ? rootRanking(p, st.deep ? 30 : 4) : [];
    st.opts.forEach(o => {
      if (o.u && !p.parseUci(o.u)) err(where, 'option illégale ' + o.u);
      if (o.u) { const r = rank.find(x => x.u === o.u); o._s = r ? r.s : null; }
    });
    if (hasMoves) {
      const goods = st.opts.filter(o => o.ok).map(o => o._s), bads = st.opts.filter(o => !o.ok).map(o => o._s);
      if (Math.min(...goods) < Math.max(...bads)) warn(where, 'une mauvaise option est mieux notée que la bonne : ' + st.opts.map(o => o.u + ':' + o._s).join(' '));
      console.log('  ok', where, st.opts.map(o => o.u + (o.ok ? '✓' : '') + ':' + o._s).join(' '));
    }
  } else if (st.t === 'play') checkPlay(where, st);
  else if (st.t === 'line') {
    const p = load(where, st.fen, true); if (!p) return;
    st.moves.forEach(mv => { Object.keys(mv.alt || {}).forEach(u => { if (!p.parseUci(u)) err(where, 'alt illégal ' + u); }); play(where, p, mv.u); });
    console.log('  ok', where, 'ligne de', st.moves.length, 'coups');
  } else err(where, 'type inconnu ' + st.t);
}

const only = process.argv[2];
K.worlds.forEach(w => w.lessons.forEach(l => {
  if (only && only !== l.id && only !== w.id && only !== 'lessons') return;
  l.steps.forEach((st, i) => checkStep(`${w.id}/${l.id}#${i + 1}(${st.t})`, st));
}));
K.puzzleSets.forEach(set => set.puzzles.forEach((pz, i) => {
  if (only && only !== set.id && only !== 'puzzles') return;
  checkStep(`defi/${set.id}#${i + 1}`, { t: 'find', fen: pz.fen, sol: pz.sol, mode: pz.mode || (set.mate ? 'mate' : 'exact'), mate: set.mate });
}));
console.log(`\n${errors} erreur(s), ${warnings} avertissement(s)`);
process.exit(errors ? 1 : 0);
