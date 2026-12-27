// node test/finalize_bank.js prepare  -> gen/cands.json (dédoublonné, plafonné)
// node test/finalize_bank.js verify i n -> gen/ok_i.json (vérification approfondie d'une part)
// node test/finalize_bank.js write -> src/bank.js
const C = require('../src/core.js');
const fs = require('fs');
const mode = process.argv[2];
const key = fen => fen.split(' ').slice(0, 2).join(' ');
const CAP = { mat1: 70, gratuit: 70, mat2: 60, mat3: 30, fourchette: 60, clouage: 40, enfilade: 40, decouverte: 40, defenseur: 40, sacrifice: 40, promotion: 30, autre: 35 };
if (mode === 'prepare') {
  const all = [];
  fs.readdirSync('gen').filter(f => /^bank\d\.jsonl$/.test(f)).forEach(f => fs.readFileSync('gen/' + f, 'utf8').split('\n').filter(Boolean).forEach(l => all.push(JSON.parse(l))));
  const seen = new Map();
  all.forEach(x => { if (!seen.has(key(x.fen))) seen.set(key(x.fen), x); });
  // une suite d'une autre tactique (même combinaison, deux coups plus tard) : on la retire
  const cont = new Set();
  for (const x of seen.values()) {
    if (x.sol.length < 3) continue;
    const p = new C.Position(x.fen);
    for (let i = 0; i < x.sol.length - 1; i++) { const m = p.parseUci(x.sol[i]); if (!m) break; p.make(m); if (i % 2 === 1) cont.add(key(p.fen())); }
  }
  let list = [...seen.values()].filter(x => !cont.has(key(x.fen)));
  const by = {};
  list.forEach(x => { (by[x.theme] = by[x.theme] || []).push(x); });
  const out = [];
  for (const t in by) {
    // on garde une répartition de difficultés : tri par niveau puis échantillonnage régulier
    const arr = by[t].sort((a, b) => a.rating - b.rating), cap = Math.round((CAP[t] || 30) * 1.25);
    if (arr.length <= cap) out.push(...arr);
    else for (let i = 0; i < cap; i++) out.push(arr[Math.floor(i * arr.length / cap)]);
  }
  fs.writeFileSync('gen/cands.json', JSON.stringify(out));
  const cnt = {}; out.forEach(x => cnt[x.theme] = (cnt[x.theme] || 0) + 1);
  console.log('brut', all.length, 'uniques', seen.size, 'sans suites', list.length, 'retenus', out.length, cnt);
} else if (mode === 'verify') {
  const part = +process.argv[3], n = +process.argv[4];
  const cands = JSON.parse(fs.readFileSync('gen/cands.json', 'utf8')).filter((x, i) => i % n === part);
  const ok = [];
  let k = 0;
  for (const x of cands) {
    k++;
    const p = new C.Position(x.fen);
    let good = true, why = '';
    if (x.mate) {
      const r = C.think(p, { depth: 2 * x.mate + 2, all: true, time: 6000 });
      const mates = r.scores.filter(s => { const mi = C.mateIn(s.s); return mi > 0 && mi <= x.mate; });
      if (C.mateIn(r.score) !== x.mate) { good = false; why = 'mat ' + C.mateIn(r.score); }
      else if (x.mate > 1 && mates.length !== 1) { good = false; why = 'plusieurs mats'; }
      else if (x.mate === 1 && mates.length > 2) { good = false; why = 'trop de mats'; }
    } else {
      const r = C.think(p, { depth: 7, all: true, time: 5000 });
      const s = r.scores;
      if (p.uci(s[0].m) !== x.sol[0]) { good = false; why = 'autre meilleur coup ' + p.san(s[0].m); }
      else if (s[0].s < 200) { good = false; why = 'gain trop faible ' + s[0].s; }
      else if (s.length > 1 && s[0].s - s[1].s < 150 && C.mateIn(s[0].s) <= 0) { good = false; why = 'pas unique ' + s[0].s + '/' + s[1].s; }
    }
    // la ligne doit être jouable
    const q = p.copy();
    for (const u of x.sol) { const m = q.parseUci(u); if (!m) { good = false; why = 'ligne illégale'; break; } q.make(m); }
    if (good) ok.push(x); else if (process.env.V) console.log('rejeté', x.theme, x.fen, why);
    if (k % 25 === 0) console.log('part', part, k, '/', cands.length, 'ok', ok.length);
  }
  fs.writeFileSync('gen/ok_' + part + '.json', JSON.stringify(ok));
  console.log('part', part, 'terminé', ok.length, '/', cands.length);
} else if (mode === 'write') {
  let ok = [];
  fs.readdirSync('gen').filter(f => /^ok_\d+\.json$/.test(f)).forEach(f => ok.push(...JSON.parse(fs.readFileSync('gen/' + f, 'utf8'))));
  const by = {};
  ok.forEach(x => { (by[x.theme] = by[x.theme] || []).push(x); });
  const out = [];
  for (const t in by) {
    const arr = by[t].sort((a, b) => a.rating - b.rating), cap = CAP[t] || 30;
    if (arr.length <= cap) out.push(...arr);
    else for (let i = 0; i < cap; i++) out.push(arr[Math.floor(i * arr.length / cap)]);
  }
  const hashId = s => { let h1 = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619); } return (h1 >>> 0).toString(36); };
  out.sort((a, b) => a.rating - b.rating);
  const rows = out.map(x => [x.fen, x.sol.join(' '), x.theme, x.rating, hashId(key(x.fen))]);
  const ids = new Set(rows.map(r => r[4])); if (ids.size !== rows.length) throw new Error('identifiants en double');
  fs.writeFileSync('src/bank.js', '/* Défis générés à partir de parties et vérifiés par le moteur : [position, solution, thème, niveau, id] */\nvar CONTENT_BANK = ' + JSON.stringify(rows).replace(/\],\[/g, '],\n[') + ';\nif (typeof module !== \'undefined\' && module.exports) module.exports = CONTENT_BANK;\n');
  const cnt = {}; out.forEach(x => cnt[x.theme] = (cnt[x.theme] || 0) + 1);
  console.log('banque', out.length, cnt, 'niveaux', out[0].rating, '→', out[out.length - 1].rating);
}
