// Agrandit la banque de défis sans rien perdre : les défis déjà publiés gardent leur identifiant.
// node test/merge_bank.js prepare  -> gen/cands.json : nouveaux candidats (gen/bank3.jsonl), sans doublon avec la banque actuelle
// node test/finalize_bank.js verify i n -> gen/ok_i.json (vérification approfondie, inchangée)
// node test/merge_bank.js merge    -> src/bank.js : banque actuelle + nouveaux défis vérifiés, niveaux répartis sans trou
const C = require('../src/core.js');
const fs = require('fs');
const mode = process.argv[2];
const key = fen => fen.split(' ').slice(0, 2).join(' ');
const hashId = s => { let h1 = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619); } return (h1 >>> 0).toString(36); };
const OLD = require('../src/bank.js');
// Plage de niveaux de chaque thème : elles se recouvrent pour que la difficulté monte sans marche
const RANGE = { mat1: [300, 560], gratuit: [380, 660], fourchette: [560, 950], promotion: [600, 850], mat2: [650, 1000], defenseur: [720, 1000], enfilade: [720, 1000],
  clouage: [760, 1050], decouverte: [780, 1080], autre: [800, 1120], sacrifice: [950, 1250], mat3: [1000, 1300] };
// Nombre maximal de nouveaux défis par thème
const CAP_NEW = { mat1: 110, gratuit: 110, mat2: 120, mat3: 60, fourchette: 200, clouage: 200, enfilade: 200, decouverte: 200, defenseur: 200, sacrifice: 200, promotion: 120, autre: 90 };

if (mode === 'prepare') {
  const have = new Set(OLD.map(r => key(r[0])));
  const all = [];
  (process.env.FILES ? process.env.FILES.split(',') : ['gen/bank3.jsonl', 'gen/bank4.jsonl']).forEach(f => { if (fs.existsSync(f)) fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).forEach(l => all.push(JSON.parse(l))); });
  const seen = new Map();
  all.forEach(x => { const k = key(x.fen); if (!have.has(k) && !seen.has(k)) seen.set(k, x); });
  // une suite d'une autre tactique (même combinaison, deux coups plus tard) : on la retire
  const cont = new Set();
  const lines = [...seen.values()].map(x => [x.fen, x.sol]).concat(OLD.map(r => [r[0], r[1].split(' ')]));
  for (const [fen, sol] of lines) {
    if (sol.length < 3) continue;
    const p = new C.Position(fen);
    for (let i = 0; i < sol.length - 1; i++) { const m = p.parseUci(sol[i]); if (!m) break; p.make(m); if (i % 2 === 1) cont.add(key(p.fen())); }
  }
  const list = [...seen.values()].filter(x => !cont.has(key(x.fen)));
  const by = {};
  list.forEach(x => { (by[x.theme] = by[x.theme] || []).push(x); });
  const out = [];
  for (const t in by) {
    const arr = by[t].sort((a, b) => a.rating - b.rating), cap = Math.round((CAP_NEW[t] || 60) * 1.3);
    if (arr.length <= cap) out.push(...arr);
    else for (let i = 0; i < cap; i++) out.push(arr[Math.floor(i * arr.length / cap)]);
  }
  if (!process.env.KEEP_OK) fs.readdirSync('gen').filter(f => /^ok_\d+\.json$/.test(f)).forEach(f => fs.unlinkSync('gen/' + f));
  fs.writeFileSync('gen/cands.json', JSON.stringify(out));
  const cnt = {}; out.forEach(x => cnt[x.theme] = (cnt[x.theme] || 0) + 1);
  console.log('brut', all.length, 'nouveaux', seen.size, 'sans suites', list.length, 'à vérifier', out.length, cnt);
} else if (mode === 'merge') {
  let ok = [];
  fs.readdirSync('gen').filter(f => /^ok_\d+\.json$/.test(f)).forEach(f => ok.push(...JSON.parse(fs.readFileSync('gen/' + f, 'utf8'))));
  const rows = OLD.map(r => ({ fen: r[0], sol: r[1], theme: r[2], raw: r[3], id: r[4], old: true }));
  const ids = new Set(rows.map(r => r.id)), keys = new Set(rows.map(r => key(r.fen)));
  const byNew = {};
  ok.forEach(x => { if (!keys.has(key(x.fen))) { keys.add(key(x.fen)); (byNew[x.theme] = byNew[x.theme] || []).push(x); } });
  let added = 0;
  for (const t in byNew) {
    const arr = byNew[t].sort((a, b) => a.rating - b.rating), cap = CAP_NEW[t] || 60;
    const pick = arr.length <= cap ? arr : Array.from({ length: cap }, (_, i) => arr[Math.floor(i * arr.length / cap)]);
    pick.forEach(x => { const id = hashId(key(x.fen)); if (ids.has(id)) return; ids.add(id); rows.push({ fen: x.fen, sol: x.sol.join(' '), theme: x.theme, raw: x.rating, id }); added++; });
  }
  // niveaux : à l'intérieur d'un thème, l'ordre de difficulté est gardé et étalé sur la plage du thème
  const by = {};
  rows.forEach(r => { (by[r.theme] = by[r.theme] || []).push(r); });
  for (const t in by) {
    const [lo, hi] = RANGE[t] || [800, 1100], arr = by[t].sort((a, b) => a.raw - b.raw || (a.id < b.id ? -1 : 1));
    arr.forEach((r, i) => { r.rating = Math.round((arr.length === 1 ? (lo + hi) / 2 : lo + (hi - lo) * i / (arr.length - 1)) / 5) * 5; });
  }
  rows.sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1));
  // toutes les lignes doivent être jouables
  rows.forEach(r => { const p = new C.Position(r.fen); r.sol.split(' ').forEach(u => { const m = p.parseUci(u); if (!m) throw new Error('ligne illégale ' + r.id); p.make(m); }); });
  const data = rows.map(r => [r.fen, r.sol, r.theme, r.rating, r.id]);
  fs.writeFileSync('src/bank.js', '/* Défis générés à partir de parties et vérifiés par le moteur : [position, solution, thème, niveau, id] */\nvar CONTENT_BANK = ' + JSON.stringify(data).replace(/\],\[/g, '],\n[') + ';\nif (typeof module !== \'undefined\' && module.exports) module.exports = CONTENT_BANK;\n');
  const cnt = {}; rows.forEach(r => cnt[r.theme] = (cnt[r.theme] || 0) + 1);
  const kept = OLD.every(r => ids.has(r[4]));
  console.log('banque', rows.length, '(dont', added, 'nouveaux)', cnt, '| anciens identifiants gardés :', kept);
  const b = {}; rows.forEach(r => { const x = Math.floor(r.rating / 100) * 100; b[x] = (b[x] || 0) + 1; }); console.log('par tranche de 100 :', JSON.stringify(b));
}
