const C = require('../src/core.js');
function d(fen, u, who) { const p = new C.Position(fen); const m = p.parseUci(u); const ev = C.think(p, { depth: 5 }); const r = C.describeMove(p, m, { ev, who }); console.log(p.san(m).padEnd(7), r.theme.padEnd(12), r.text); }
d('r3k2r/pp3ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'b5c7');           // fourchette
d('5rk1/ppp2ppp/3n1n2/8/3PP3/8/PPP2PPP/5RK1 w - - 0 1', 'e4e5');          // fourchette pion
d('6k1/6pp/8/3q4/8/1P6/P4PPP/5BK1 w - - 0 1', 'f1c4');                    // clouage dame/roi
d('8/8/8/2k4r/8/8/5PPP/R5K1 w - - 0 1', 'a1a5');                          // enfilade
d('4k3/pq3ppp/8/8/4B3/8/5PPP/4R1K1 w - - 0 1', 'e4b7');                   // découverte
d('rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', 'f3h4'); // gratuit
d('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g7g6'); // pare-mat
d('r5k1/5ppp/8/8/3p4/2N5/PP3PPP/4R1K1 w - - 0 1', 'c3e4');                // sauve
d('5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1', 'd5g8');                      // mat-n sacrifice
d('6k1/pp4pp/1q6/4N3/8/8/PP4PP/5R1K w - - 0 1', 'f1f8');                  // attraction
d('2r3k1/pb3ppp/8/8/8/8/PPQ2PPP/4R1K1 w - - 0 1', 'c2c8');                // défenseur éliminé
d('6k1/pp3ppp/2n5/1B6/3b4/8/PP3PPP/3R3K w - - 0 1', 'b5c6');              // défenseur éliminé 2
d('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f1c4'); // développement
d('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4');     // centre
console.log('--- erreurs');
function mk(fen, u) { const p = new C.Position(fen); const m = p.parseUci(u); const ev = C.think(p, { depth: 4, time: 400 }); p.make(m); const evA = C.think(p, { depth: 4, time: 400 }); p.unmake(); const e = C.explainMove(p, m, ev, evA); console.log(p.san(m).padEnd(6), 'Q' + e.question, e.theme.padEnd(22), '|', e.why, '|', e.idea); }
mk('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g8f6');  // menace de mat ignorée
mk('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5');      // ok-ish
mk('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f3g5');  // ?
mk('r5k1/5ppp/8/8/3p4/2N5/PP3PPP/4R1K1 w - - 0 1', 'e1e7');                     // pièce attaquée ignorée
mk('rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', 'b1c3');   // occasion ratée
mk('r2qk2r/pp3ppp/8/1b2n3/2B5/3P1N2/PPP2PPP/R2QK2R w KQkq - 0 1', 'c4f7');       // mauvaise prise
mk('6k1/5ppp/8/8/8/2n5/5PPP/R2Q2K1 w - - 0 1', 'd1d4');                          // case attaquée
mk('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 'g5g6');                                    // pat
mk('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RN1QK2R w KQkq - 0 5', 'c1g5'); // fourchette adverse?
