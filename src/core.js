/* ==========================================================================
   CORE : règles des échecs, moteur de recherche, coach.
   Ce fichier tourne à la fois dans la page, dans un Web Worker et dans Node.
   ========================================================================== */
var ChessCore = (function () {
  'use strict';
  var PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  var F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8, F_PROMO = 16;
  var N_OFF = [33, 31, 18, 14, -33, -31, -18, -14];
  var B_OFF = [17, 15, -17, -15];
  var R_OFF = [16, -16, 1, -1];
  var K_OFF = [17, 15, -17, -15, 16, -16, 1, -1];
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var VAL = [0, 100, 320, 330, 500, 900, 0];
  var FEN_CH = '.pnbrqk';
  var FR_LETTER = ['', '', 'C', 'F', 'T', 'D', 'R'];
  var NAME = ['', 'pion', 'cavalier', 'fou', 'tour', 'dame', 'roi'];
  var NAME_LE = ['', 'le pion', 'le cavalier', 'le fou', 'la tour', 'la dame', 'le roi'];
  var NAME_UN = ['', 'un pion', 'un cavalier', 'un fou', 'une tour', 'la dame', 'le roi'];
  var NAME_TON = ['', 'ton pion', 'ton cavalier', 'ton fou', 'ta tour', 'ta dame', 'ton roi'];
  var NAME_SON = ['', 'son pion', 'son cavalier', 'son fou', 'sa tour', 'sa dame', 'son roi'];

  function mk(f, t, fl, pr) { return f | (t << 7) | ((pr || 0) << 14) | (fl << 17); }
  function mFrom(m) { return m & 127; }
  function mTo(m) { return (m >> 7) & 127; }
  function mPromo(m) { return (m >> 14) & 7; }
  function mFlags(m) { return m >> 17; }
  function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 4) + 1); }
  function sqFrom(n) { return (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97); }

  /* ---------- Zobrist (graine fixe : identique partout) ---------- */
  var seed = 0x2545F491;
  function rnd() {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) | 0;
  }
  var ZP_LO = new Int32Array(16 * 128), ZP_HI = new Int32Array(16 * 128);
  for (var zi = 0; zi < 16 * 128; zi++) { ZP_LO[zi] = rnd(); ZP_HI[zi] = rnd(); }
  var ZC_LO = new Int32Array(16), ZC_HI = new Int32Array(16);
  for (zi = 0; zi < 16; zi++) { ZC_LO[zi] = rnd(); ZC_HI[zi] = rnd(); }
  var ZE_LO = new Int32Array(128), ZE_HI = new Int32Array(128);
  for (zi = 0; zi < 128; zi++) { ZE_LO[zi] = rnd(); ZE_HI[zi] = rnd(); }
  var ZT_LO = rnd(), ZT_HI = rnd();
  var CMASK = new Int8Array(128).fill(15);
  CMASK[0] = 13; CMASK[4] = 12; CMASK[7] = 14; CMASK[112] = 7; CMASK[116] = 3; CMASK[119] = 11;

  /* ======================= Position ======================= */
  function Position(fen) {
    this.b = new Int8Array(128);
    this.stack = [];
    this.keys = [];
    this.kings = [-1, -1];
    this.load(fen || START);
  }
  var P = Position.prototype;

  P.load = function (fen) {
    var parts = String(fen).trim().split(/\s+/), b = this.b, r, f, i, ch;
    b.fill(0); this.kings = [-1, -1];
    var rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('FEN invalide : ' + fen);
    for (r = 0; r < 8; r++) {
      f = 0;
      for (i = 0; i < rows[r].length; i++) {
        ch = rows[r][i];
        if (ch >= '1' && ch <= '8') { f += +ch; continue; }
        var lower = ch.toLowerCase(), t = FEN_CH.indexOf(lower);
        if (t < 1) throw new Error('FEN invalide : ' + fen);
        var color = ch === lower ? 1 : 0, sq = (7 - r) * 16 + f;
        b[sq] = t | (color << 3);
        if (t === KING) this.kings[color] = sq;
        f++;
      }
    }
    this.turn = parts[1] === 'b' ? 1 : 0;
    var c = parts[2] || '-';
    this.castle = (c.indexOf('K') >= 0 ? 1 : 0) | (c.indexOf('Q') >= 0 ? 2 : 0) | (c.indexOf('k') >= 0 ? 4 : 0) | (c.indexOf('q') >= 0 ? 8 : 0);
    // droits de roque cohérents avec la position
    if (b[4] !== KING) this.castle &= ~3;
    if (b[7] !== ROOK) this.castle &= ~1;
    if (b[0] !== ROOK) this.castle &= ~2;
    if (b[116] !== (KING | 8)) this.castle &= ~12;
    if (b[119] !== (ROOK | 8)) this.castle &= ~4;
    if (b[112] !== (ROOK | 8)) this.castle &= ~8;
    this.ep = (parts[3] && parts[3] !== '-') ? sqFrom(parts[3]) : -1;
    this.half = +(parts[4] || 0);
    this.full = +(parts[5] || 1);
    this.stack = [];
    this.computeHash();
    this.keys = [this.hlo];
  };

  P.computeHash = function () {
    var lo = 0, hi = 0, b = this.b;
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      if (b[s]) { lo ^= ZP_LO[b[s] * 128 + s]; hi ^= ZP_HI[b[s] * 128 + s]; }
    }
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    if (this.ep >= 0) { lo ^= ZE_LO[this.ep]; hi ^= ZE_HI[this.ep]; }
    if (this.turn) { lo ^= ZT_LO; hi ^= ZT_HI; }
    this.hlo = lo; this.hhi = hi;
  };

  P.fen = function () {
    var s = '', r, f, e, p, ch;
    for (r = 7; r >= 0; r--) {
      e = 0;
      for (f = 0; f < 8; f++) {
        p = this.b[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        ch = FEN_CH[p & 7];
        s += (p >> 3) ? ch : ch.toUpperCase();
      }
      if (e) s += e;
      if (r) s += '/';
    }
    var c = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
    return s + ' ' + (this.turn ? 'b' : 'w') + ' ' + (c || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
  };

  P.copy = function () {
    var p = Object.create(Position.prototype);
    p.b = this.b.slice(); p.stack = []; p.keys = this.keys.slice(); p.kings = this.kings.slice();
    p.turn = this.turn; p.castle = this.castle; p.ep = this.ep; p.half = this.half; p.full = this.full;
    p.hlo = this.hlo; p.hhi = this.hhi;
    return p;
  };

  P.attacked = function (sq, by) {
    var b = this.b, s, i, o, q;
    if (by === 0) {
      s = sq - 15; if (!(s & 0x88) && b[s] === 1) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === 1) return true;
    } else {
      s = sq + 15; if (!(s & 0x88) && b[s] === 9) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === 9) return true;
    }
    var c = by << 3, kn = KNIGHT | c, kg = KING | c, bi = BISHOP | c, rk = ROOK | c, qn = QUEEN | c;
    for (i = 0; i < 8; i++) { s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === kn) return true; }
    for (i = 0; i < 8; i++) { s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === kg) return true; }
    for (i = 0; i < 4; i++) {
      o = B_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { q = b[s]; if (q) { if (q === bi || q === qn) return true; break; } s += o; }
    }
    for (i = 0; i < 4; i++) {
      o = R_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { q = b[s]; if (q) { if (q === rk || q === qn) return true; break; } s += o; }
    }
    return false;
  };

  /* Toutes les cases d'où une pièce de `by` attaque `sq`. */
  P.attackers = function (sq, by) {
    var b = this.b, s, i, o, q, out = [];
    if (by === 0) {
      s = sq - 15; if (!(s & 0x88) && b[s] === 1) out.push(s);
      s = sq - 17; if (!(s & 0x88) && b[s] === 1) out.push(s);
    } else {
      s = sq + 15; if (!(s & 0x88) && b[s] === 9) out.push(s);
      s = sq + 17; if (!(s & 0x88) && b[s] === 9) out.push(s);
    }
    var c = by << 3, kn = KNIGHT | c, kg = KING | c, bi = BISHOP | c, rk = ROOK | c, qn = QUEEN | c;
    for (i = 0; i < 8; i++) { s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === kn) out.push(s); }
    for (i = 0; i < 4; i++) {
      o = B_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { q = b[s]; if (q) { if (q === bi || q === qn) out.push(s); break; } s += o; }
    }
    for (i = 0; i < 4; i++) {
      o = R_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { q = b[s]; if (q) { if (q === rk || q === qn) out.push(s); break; } s += o; }
    }
    for (i = 0; i < 8; i++) { s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === kg) out.push(s); }
    return out;
  };

  /* Cases attaquées par la pièce posée sur `sq`. */
  P.pieceAttacks = function (sq) {
    var b = this.b, p = b[sq], t = p & 7, col = p >> 3, out = [], i, s, o;
    if (!p) return out;
    if (t === PAWN) {
      var d = col ? [-15, -17] : [15, 17];
      for (i = 0; i < 2; i++) { s = sq + d[i]; if (!(s & 0x88)) out.push(s); }
    } else if (t === KNIGHT || t === KING) {
      var offs = t === KNIGHT ? N_OFF : K_OFF;
      for (i = 0; i < 8; i++) { s = sq + offs[i]; if (!(s & 0x88)) out.push(s); }
    } else {
      var dirs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
      for (i = 0; i < dirs.length; i++) {
        o = dirs[i]; s = sq + o;
        while (!(s & 0x88)) { out.push(s); if (b[s]) break; s += o; }
      }
    }
    return out;
  };

  P.inCheck = function () { return this.attacked(this.kings[this.turn], this.turn ^ 1); };

  P.gen = function (list, capsOnly) {
    var b = this.b, us = this.turn, them = us ^ 1, sq, p, t, i, to, q, o;
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq];
      if (!p || (p >> 3) !== us) continue;
      t = p & 7;
      if (t === PAWN) {
        var dir = us ? -16 : 16, r = sq >> 4, promoRank = us ? 1 : 6, startRank = us ? 6 : 1;
        var one = sq + dir;
        if (!b[one]) {
          if (r === promoRank) {
            list.push(mk(sq, one, F_PROMO, QUEEN));
            if (!capsOnly) { list.push(mk(sq, one, F_PROMO, ROOK)); list.push(mk(sq, one, F_PROMO, BISHOP)); list.push(mk(sq, one, F_PROMO, KNIGHT)); }
          } else if (!capsOnly) {
            list.push(mk(sq, one, 0));
            if (r === startRank && !b[one + dir]) list.push(mk(sq, one + dir, F_DOUBLE));
          }
        }
        for (i = -1; i <= 1; i += 2) {
          to = one + i;
          if (to & 0x88) continue;
          q = b[to];
          if (q && (q >> 3) === them) {
            if (r === promoRank) {
              list.push(mk(sq, to, F_CAP | F_PROMO, QUEEN));
              if (!capsOnly) { list.push(mk(sq, to, F_CAP | F_PROMO, ROOK)); list.push(mk(sq, to, F_CAP | F_PROMO, BISHOP)); list.push(mk(sq, to, F_CAP | F_PROMO, KNIGHT)); }
            } else list.push(mk(sq, to, F_CAP));
          } else if (to === this.ep && !q) list.push(mk(sq, to, F_CAP | F_EP));
        }
      } else if (t === KNIGHT || t === KING) {
        var offs = t === KNIGHT ? N_OFF : K_OFF;
        for (i = 0; i < 8; i++) {
          to = sq + offs[i];
          if (to & 0x88) continue;
          q = b[to];
          if (!q) { if (!capsOnly) list.push(mk(sq, to, 0)); }
          else if ((q >> 3) === them) list.push(mk(sq, to, F_CAP));
        }
        if (t === KING && !capsOnly) this.genCastle(list, sq);
      } else {
        var dirs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
        for (i = 0; i < dirs.length; i++) {
          o = dirs[i]; to = sq + o;
          while (!(to & 0x88)) {
            q = b[to];
            if (!q) { if (!capsOnly) list.push(mk(sq, to, 0)); }
            else { if ((q >> 3) === them) list.push(mk(sq, to, F_CAP)); break; }
            to += o;
          }
        }
      }
    }
  };

  P.genCastle = function (list, sq) {
    var b = this.b, us = this.turn, them = us ^ 1;
    if (us === 0 && sq === 4) {
      if ((this.castle & 1) && !b[5] && !b[6] && b[7] === ROOK && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) list.push(mk(4, 6, F_CASTLE));
      if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) list.push(mk(4, 2, F_CASTLE));
    } else if (us === 1 && sq === 116) {
      if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(117, them) && !this.attacked(118, them)) list.push(mk(116, 118, F_CASTLE));
      if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(115, them) && !this.attacked(114, them)) list.push(mk(116, 114, F_CASTLE));
    }
  };

  P.make = function (m) {
    var b = this.b, from = m & 127, to = (m >> 7) & 127, fl = m >> 17, us = this.turn;
    var p = b[from], capSq = to, cap = b[to];
    if (fl & F_EP) { capSq = us ? to + 16 : to - 16; cap = b[capSq]; }
    this.stack.push(m, cap, capSq, this.castle, this.ep, this.half, this.full, this.hlo, this.hhi);
    var lo = this.hlo ^ ZP_LO[p * 128 + from], hi = this.hhi ^ ZP_HI[p * 128 + from];
    if (cap) { lo ^= ZP_LO[cap * 128 + capSq]; hi ^= ZP_HI[cap * 128 + capSq]; b[capSq] = 0; }
    b[from] = 0;
    var np = (fl & F_PROMO) ? (((m >> 14) & 7) | (us << 3)) : p;
    b[to] = np; lo ^= ZP_LO[np * 128 + to]; hi ^= ZP_HI[np * 128 + to];
    if ((p & 7) === KING) {
      this.kings[us] = to;
      if (fl & F_CASTLE) {
        var rf, rt;
        if (to > from) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
        var rk = b[rf]; b[rf] = 0; b[rt] = rk;
        lo ^= ZP_LO[rk * 128 + rf] ^ ZP_LO[rk * 128 + rt]; hi ^= ZP_HI[rk * 128 + rf] ^ ZP_HI[rk * 128 + rt];
      }
    }
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    this.castle &= CMASK[from] & CMASK[to];
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    if (this.ep >= 0) { lo ^= ZE_LO[this.ep]; hi ^= ZE_HI[this.ep]; }
    this.ep = -1;
    if (fl & F_DOUBLE) { this.ep = us ? from - 16 : from + 16; lo ^= ZE_LO[this.ep]; hi ^= ZE_HI[this.ep]; }
    this.half = ((p & 7) === PAWN || cap) ? 0 : this.half + 1;
    if (us) this.full++;
    this.turn = us ^ 1; lo ^= ZT_LO; hi ^= ZT_HI;
    this.hlo = lo; this.hhi = hi;
    this.keys.push(lo);
  };

  P.unmake = function () {
    var st = this.stack;
    var hhi = st.pop(), hlo = st.pop(), full = st.pop(), half = st.pop(), ep = st.pop(), castle = st.pop(), capSq = st.pop(), cap = st.pop(), m = st.pop();
    var b = this.b, from = m & 127, to = (m >> 7) & 127, fl = m >> 17;
    this.turn ^= 1;
    var us = this.turn, p = b[to];
    if (fl & F_PROMO) p = PAWN | (us << 3);
    b[to] = 0; b[from] = p;
    if (cap) b[capSq] = cap;
    if ((p & 7) === KING) {
      this.kings[us] = from;
      if (fl & F_CASTLE) {
        var rf, rt;
        if (to > from) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
        b[rf] = b[rt]; b[rt] = 0;
      }
    }
    this.castle = castle; this.ep = ep; this.half = half; this.full = full; this.hlo = hlo; this.hhi = hhi;
    this.keys.pop();
  };

  P.legalMoves = function () {
    var list = [], out = [], us = this.turn, i;
    this.gen(list, false);
    for (i = 0; i < list.length; i++) {
      this.make(list[i]);
      if (!this.attacked(this.kings[us], us ^ 1)) out.push(list[i]);
      this.unmake();
    }
    return out;
  };

  P.isRep = function () {
    var k = this.keys, n = k.length - 1, cur = k[n], lim = Math.max(0, n - this.half);
    for (var i = n - 2; i >= lim; i -= 2) if (k[i] === cur) return true;
    return false;
  };

  P.repCount = function () {
    var k = this.keys, n = k.length - 1, cur = k[n], c = 1, lim = Math.max(0, n - this.half);
    for (var i = n - 2; i >= lim; i -= 2) if (k[i] === cur) c++;
    return c;
  };

  P.insufficient = function () {
    var b = this.b, minors = [0, 0], bishopsColor = [], s, p, t;
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      p = b[s]; if (!p) continue;
      t = p & 7;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      if (t === KNIGHT || t === BISHOP) { minors[p >> 3]++; if (t === BISHOP) bishopsColor.push(((s >> 4) + (s & 7)) & 1); }
    }
    if (minors[0] + minors[1] <= 1) return true;
    if (minors[0] === 1 && minors[1] === 1 && bishopsColor.length === 2 && bishopsColor[0] === bishopsColor[1]) return true;
    return false;
  };

  /* État de la partie : {over, result, reason} */
  P.status = function () {
    var legal = this.legalMoves();
    if (!legal.length) {
      if (this.inCheck()) return { over: true, result: this.turn ? '1-0' : '0-1', reason: 'mat', winner: this.turn ^ 1 };
      return { over: true, result: '½-½', reason: 'pat' };
    }
    if (this.insufficient()) return { over: true, result: '½-½', reason: 'materiel' };
    if (this.half >= 100) return { over: true, result: '½-½', reason: '50coups' };
    if (this.repCount() >= 3) return { over: true, result: '½-½', reason: 'repetition' };
    return { over: false, check: this.inCheck(), legal: legal };
  };

  P.uci = function (m) {
    return sqName(m & 127) + sqName((m >> 7) & 127) + (((m >> 17) & F_PROMO) ? ' pnbrq'[(m >> 14) & 7] : '');
  };

  P.parseUci = function (u) {
    if (!u || u.length < 4) return 0;
    var from = sqFrom(u.slice(0, 2)), to = sqFrom(u.slice(2, 4)), pr = u.length > 4 ? ' pnbrq'.indexOf(u[4]) : 0;
    var legal = this.legalMoves();
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      if ((m & 127) === from && ((m >> 7) & 127) === to) {
        if ((m >> 17) & F_PROMO) { if ((pr || QUEEN) === ((m >> 14) & 7)) return m; }
        else return m;
      }
    }
    return 0;
  };

  P.san = function (m, legal) {
    var b = this.b, from = m & 127, to = (m >> 7) & 127, fl = m >> 17, p = b[from], t = p & 7, s;
    if (fl & F_CASTLE) s = to > from ? 'O-O' : 'O-O-O';
    else if (t === PAWN) {
      s = (fl & F_CAP) ? 'abcdefgh'[from & 7] + 'x' + sqName(to) : sqName(to);
      if (fl & F_PROMO) s += '=' + FR_LETTER[(m >> 14) & 7];
    } else {
      s = FR_LETTER[t];
      legal = legal || this.legalMoves();
      var amb = false, sameFile = false, sameRank = false;
      for (var i = 0; i < legal.length; i++) {
        var o = legal[i], of = o & 127;
        if (of !== from && ((o >> 7) & 127) === to && (b[of] & 7) === t) {
          amb = true;
          if ((of & 7) === (from & 7)) sameFile = true;
          if ((of >> 4) === (from >> 4)) sameRank = true;
        }
      }
      if (amb) {
        if (!sameFile) s += 'abcdefgh'[from & 7];
        else if (!sameRank) s += ((from >> 4) + 1);
        else s += sqName(from);
      }
      if (fl & F_CAP) s += 'x';
      s += sqName(to);
    }
    this.make(m);
    if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
    this.unmake();
    return s;
  };

  /* Infos lisibles sur un coup (pour l'interface) */
  P.info = function (m) {
    var from = m & 127, to = (m >> 7) & 127, fl = m >> 17, b = this.b, p = b[from];
    var capSq = (fl & F_EP) ? (this.turn ? to + 16 : to - 16) : to;
    var rook = null;
    if (fl & F_CASTLE) rook = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    return {
      m: m, uci: this.uci(m), from: from, to: to, fromName: sqName(from), toName: sqName(to),
      piece: p & 7, color: p >> 3, captured: (fl & F_CAP) ? (b[capSq] & 7) : 0, capSq: capSq,
      promo: (fl & F_PROMO) ? ((m >> 14) & 7) : 0, castle: !!(fl & F_CASTLE), rook: rook, ep: !!(fl & F_EP)
    };
  };

  /* Liste des pièces : [{sq, type, color}] */
  P.pieces = function () {
    var out = [];
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      if (this.b[s]) out.push({ sq: s, type: this.b[s] & 7, color: this.b[s] >> 3 });
    }
    return out;
  };

  P.material = function (color) {
    var sum = 0;
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      var p = this.b[s];
      if (p && (p >> 3) === color) sum += [0, 1, 3, 3, 5, 9, 0][p & 7];
    }
    return sum;
  };

  /* ======================= Évaluation ======================= */
  function tbl(a) { return a; }
  var PST = [null,
    tbl([0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0]),
    tbl([-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50]),
    tbl([-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20]),
    tbl([0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0]),
    tbl([-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]),
    tbl([-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20])
  ];
  var KING_EG = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
  var PAWN_EG_RANK = [0, 0, 10, 20, 35, 55, 85, 0];
  var PASSED_MG = [0, 5, 10, 15, 25, 40, 60, 0];
  var PASSED_EG = [0, 10, 20, 35, 60, 90, 130, 0];
  var PHASE_W = [0, 0, 1, 1, 2, 4, 0];
  var wMin = new Int8Array(8), bMax = new Int8Array(8);

  /* Finale roi + pion contre roi.
     Table exacte (analyse rétrograde, construite une seule fois quand la recherche part d'une telle finale),
     sinon règle du carré et cases clés (l'opposition en découle). */
  var KPK_WIN = null;
  function kpkBuild() {
    if (KPK_WIN) return;
    var Rr = function (q) { return q >> 3; }, Ff = function (q) { return q & 7; };
    var adj = function (a, c) { return a !== c && Math.abs(Rr(a) - Rr(c)) <= 1 && Math.abs(Ff(a) - Ff(c)) <= 1; };
    var patt = function (pw, q) { return Rr(q) === Rr(pw) + 1 && Math.abs(Ff(q) - Ff(pw)) === 1; };
    var km = [], q, t;
    for (q = 0; q < 64; q++) { km[q] = []; for (t = 0; t < 64; t++) if (adj(q, t)) km[q].push(t); }
    var W = new Uint8Array(2 * 262144), L = new Uint8Array(2 * 262144), wk, bk, pw, i, j, k, ch = true;
    for (var st = 0; st < 2; st++) for (wk = 0; wk < 64; wk++) for (bk = 0; bk < 64; bk++) for (pw = 8; pw < 56; pw++) {
      if (wk === bk || wk === pw || bk === pw || adj(wk, bk) || (st === 0 && patt(pw, bk))) continue;
      L[st * 262144 + wk * 4096 + bk * 64 + pw] = 1;
    }
    while (ch) {
      ch = false;
      for (wk = 0; wk < 64; wk++) for (bk = 0; bk < 64; bk++) for (pw = 8; pw < 56; pw++) {
        i = wk * 4096 + bk * 64 + pw;
        if (L[i] && !W[i]) {
          var won = false, up = pw + 8;
          for (k = 0; k < km[wk].length && !won; k++) { t = km[wk][k]; if (t !== pw && !adj(t, bk) && W[262144 + t * 4096 + bk * 64 + pw]) won = true; }
          if (!won && up !== wk && up !== bk) {
            if (up >= 56) won = !adj(bk, up) || adj(wk, up);
            else won = !!W[262144 + wk * 4096 + bk * 64 + up] || (pw < 16 && up + 8 !== wk && up + 8 !== bk && !!W[262144 + wk * 4096 + bk * 64 + up + 8]);
          }
          if (won) { W[i] = 1; ch = true; }
        }
        j = 262144 + i;
        if (L[j] && !W[j]) {
          var n = 0, all = true;
          for (k = 0; k < km[bk].length; k++) {
            t = km[bk][k]; if (adj(t, wk) || patt(pw, t)) continue;
            n++; if (t === pw || !W[wk * 4096 + t * 64 + pw]) { all = false; break; }
          }
          if (n && all) { W[j] = 1; ch = true; }
        }
      }
    }
    KPK_WIN = W;
  }
  function kpk(pos, strong, ps) {
    var weak = strong ^ 1, sk = pos.kings[strong], wk = pos.kings[weak];
    function rk(q) { return strong ? 7 - (q >> 4) : q >> 4; }
    var pr = rk(ps), pf = ps & 7, skr = rk(sk), skf = sk & 7, wkr = rk(wk), wkf = wk & 7;
    if (KPK_WIN) {
      var won = KPK_WIN[(pos.turn === strong ? 0 : 262144) + (skr * 8 + skf) * 4096 + (wkr * 8 + wkf) * 64 + pr * 8 + pf];
      return won ? { win: 500 + pr * 30 - Math.max(Math.abs(skr - pr - 1), Math.abs(skf - pf)) * 6 } : { draw: true };
    }
    // règle du carré : le roi adverse ne rattrape pas le pion
    var pawnDist = 7 - pr - (pr === 1 ? 1 : 0), kingDist = Math.max(7 - wkr, Math.abs(wkf - pf)) - (pos.turn === weak ? 1 : 0);
    var blocks = skf === pf && skr > pr;
    if (kingDist > pawnDist && !blocks) return { win: 600 + pr * 20 };
    // le pion est-il en prise ?
    var hang = pos.turn === weak && Math.max(Math.abs(wkr - pr), Math.abs(wkf - pf)) === 1 && Math.max(Math.abs(skr - pr), Math.abs(skf - pf)) > 1;
    if (hang) return { draw: true };
    var keys = [];
    if (pf === 0 || pf === 7) { var kf = pf === 0 ? 1 : 6; keys.push([6, kf], [7, kf]); }
    else {
      var rows = pr <= 3 ? [pr + 2] : [Math.min(7, pr + 1), Math.min(7, pr + 2)];
      rows.forEach(function (r) { for (var f = pf - 1; f <= pf + 1; f++) keys.push([r, f]); });
    }
    var best = 99;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i][0] === skr && keys[i][1] === skf) return { win: 450 + pr * 20 };
      best = Math.min(best, Math.max(Math.abs(keys[i][0] - skr), Math.abs(keys[i][1] - skf)));
    }
    // roi adverse devant le pion, ou pion de la colonne a/h avec le roi dans le coin : nulle
    if ((wkf === pf && wkr > pr) || ((pf === 0 || pf === 7) && Math.abs(wkf - pf) <= 1 && wkr >= 6)) return { draw: true };
    return { near: -best * 12 };
  }

  function evaluate(pos) {
    var b = pos.b, s, p, t, c, r, f, idx, mg = 0, eg = 0, phase = 0;
    var mat = [0, 0], minors = [0, 0], heavy = [0, 0], pawns = [0, 0], bishops = [0, 0], lastPawn = -1;
    wMin.fill(8); bMax.fill(-1);
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      p = b[s];
      if ((p & 7) === PAWN) {
        r = s >> 4; f = s & 7;
        if (p >> 3) { if (r > bMax[f]) bMax[f] = r; } else if (r < wMin[f]) wMin[f] = r;
      }
    }
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      p = b[s]; if (!p) continue;
      t = p & 7; c = p >> 3; r = s >> 4; f = s & 7;
      idx = c ? r * 8 + f : (7 - r) * 8 + f;
      var sign = c ? -1 : 1, v = VAL[t], m1 = v + PST[t][idx], e1 = v;
      if (t === KING) { e1 = KING_EG[idx]; }
      else if (t === PAWN) {
        var rel = c ? 7 - r : r;
        e1 += PAWN_EG_RANK[rel];
        var passed = true, ff;
        for (ff = f - 1; ff <= f + 1; ff++) {
          if (ff < 0 || ff > 7) continue;
          if (c === 0 ? bMax[ff] > r : (wMin[ff] < r)) { passed = false; break; }
        }
        if (passed) { m1 += PASSED_MG[rel]; e1 += PASSED_EG[rel]; }
        pawns[c]++; lastPawn = s;
      } else {
        e1 += PST[t][idx] >> 1;
        mat[c] += v;
        if (t === KNIGHT || t === BISHOP) minors[c]++; else heavy[c]++;
        if (t === BISHOP) bishops[c]++;
      }
      phase += PHASE_W[t];
      mg += sign * m1; eg += sign * e1;
    }
    if (!pawns[0] && !pawns[1] && !heavy[0] && !heavy[1] && minors[0] <= 1 && minors[1] <= 1) return 0;
    if (pawns[0] + pawns[1] === 1 && !mat[0] && !mat[1]) {
      var kp = kpk(pos, pawns[0] ? 0 : 1, lastPawn), sg = pawns[0] ? 1 : -1;
      if (kp.win) eg += sg * kp.win; else if (kp.draw) eg = (eg / 6) | 0; else eg += sg * kp.near;
    }
    if (bishops[0] >= 2) { mg += 30; eg += 40; }
    if (bishops[1] >= 2) { mg -= 30; eg -= 40; }
    if (phase > 24) phase = 24;
    var score = ((mg * phase) + (eg * (24 - phase))) / 24;
    // Finale : pousser le roi adverse vers le bord quand on a l'avantage
    var diff = (mat[0] + pawns[0] * 100) - (mat[1] + pawns[1] * 100);
    if (phase <= 12 && Math.abs(diff) >= 300) {
      var strong = diff > 0 ? 0 : 1, weak = strong ^ 1;
      var wk = pos.kings[weak], sk = pos.kings[strong];
      var wr = wk >> 4, wf = wk & 7;
      var cd = Math.max(3 - wf, wf - 4) + Math.max(3 - wr, wr - 4);
      var kd = Math.abs((wk >> 4) - (sk >> 4)) + Math.abs((wk & 7) - (sk & 7));
      var bonus = cd * 14 + (14 - kd) * 6;
      if (!pawns[weak] && !mat[weak]) bonus *= 2;
      score += strong ? -bonus : bonus;
    }
    // Avec peu de matériel sans pion, l'avantage ne suffit pas toujours
    if (!pawns[0] && diff > 0 && diff < 400 && !heavy[0]) score /= 4;
    if (!pawns[1] && diff < 0 && diff > -400 && !heavy[1]) score /= 4;
    score = score | 0;
    return pos.turn ? -score : score;
  }

  /* ======================= Recherche ======================= */
  var INF = 1000000, MATE = 100000;
  var TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  var TT_LO = new Int32Array(TT_SIZE), TT_HI = new Int32Array(TT_SIZE), TT_M = new Int32Array(TT_SIZE), TT_S = new Int32Array(TT_SIZE);
  var TT_D = new Int8Array(TT_SIZE), TT_F = new Uint8Array(TT_SIZE);
  var EXACT = 1, LOWER = 2, UPPER = 3;
  var HIST = new Int32Array(128 * 128);
  var KILL = new Int32Array(128 * 2);
  var now = (typeof performance !== 'undefined' && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };

  var S = { nodes: 0, stop: false, deadline: 0, useQ: true, maxNodes: 0 };

  function checkTime() {
    if (S.deadline && now() > S.deadline) return true;
    if (S.maxNodes && S.nodes > S.maxNodes) return true;
    return false;
  }

  function scoreMoves(pos, moves, ttMove, ply) {
    var b = pos.b, sc = new Array(moves.length), k1 = KILL[ply * 2], k2 = KILL[ply * 2 + 1];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], fl = m >> 17;
      if (m === ttMove) sc[i] = 2000000;
      else if (fl & F_CAP) {
        var victim = (fl & F_EP) ? PAWN : (b[(m >> 7) & 127] & 7);
        sc[i] = 1000000 + victim * 100 - (b[m & 127] & 7);
      } else if (fl & F_PROMO) sc[i] = 900000 + ((m >> 14) & 7);
      else if (m === k1) sc[i] = 800000;
      else if (m === k2) sc[i] = 790000;
      else sc[i] = HIST[(m & 127) * 128 + ((m >> 7) & 127)];
    }
    return sc;
  }

  function pick(moves, sc, i) {
    var best = i;
    for (var j = i + 1; j < moves.length; j++) if (sc[j] > sc[best]) best = j;
    if (best !== i) {
      var t = moves[i]; moves[i] = moves[best]; moves[best] = t;
      t = sc[i]; sc[i] = sc[best]; sc[best] = t;
    }
    return moves[i];
  }

  function qs(pos, alpha, beta, ply) {
    if ((++S.nodes & 1023) === 0 && checkTime()) S.stop = true;
    if (S.stop) return 0;
    var stand = evaluate(pos);
    if (!S.useQ) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply >= 64) return stand;
    var moves = []; pos.gen(moves, true);
    var sc = scoreMoves(pos, moves, 0, 0), us = pos.turn;
    for (var i = 0; i < moves.length; i++) {
      var m = pick(moves, sc, i), fl = m >> 17;
      if (!(fl & F_PROMO)) {
        var victim = (fl & F_EP) ? 100 : VAL[pos.b[(m >> 7) & 127] & 7];
        if (stand + victim + 200 < alpha) continue;
      }
      pos.make(m);
      if (pos.attacked(pos.kings[us], us ^ 1)) { pos.unmake(); continue; }
      var s = -qs(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (S.stop) return 0;
      if (s > alpha) { alpha = s; if (s >= beta) return s; }
    }
    return alpha;
  }

  function negamax(pos, depth, alpha, beta, ply) {
    if ((++S.nodes & 1023) === 0 && checkTime()) S.stop = true;
    if (S.stop) return 0;
    if (pos.half >= 100 || pos.isRep()) return 0;
    var mv = MATE - ply;
    if (alpha < -mv) alpha = -mv;
    if (beta > mv - 1) beta = mv - 1;
    if (alpha >= beta) return alpha;
    var us = pos.turn, inCheck = pos.attacked(pos.kings[us], us ^ 1);
    if (inCheck && ply < 48) depth++;
    if (depth <= 0) return qs(pos, alpha, beta, ply);
    if (ply >= 60) return evaluate(pos);
    var idx = pos.hlo & TT_MASK, ttMove = 0;
    if (TT_LO[idx] === pos.hlo && TT_HI[idx] === pos.hhi) {
      ttMove = TT_M[idx];
      if (TT_D[idx] >= depth) {
        var ts = TT_S[idx];
        if (ts > MATE - 1000) ts -= ply; else if (ts < -MATE + 1000) ts += ply;
        var tf = TT_F[idx];
        if (tf === EXACT) return ts;
        if (tf === LOWER && ts >= beta) return ts;
        if (tf === UPPER && ts <= alpha) return ts;
      }
    }
    var moves = []; pos.gen(moves, false);
    var sc = scoreMoves(pos, moves, ttMove, ply);
    var a0 = alpha, best = -INF, bestM = 0, legal = 0;
    for (var i = 0; i < moves.length; i++) {
      var m = pick(moves, sc, i);
      pos.make(m);
      if (pos.attacked(pos.kings[us], us ^ 1)) { pos.unmake(); continue; }
      legal++;
      var s;
      if (legal === 1) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1);
      else {
        s = -negamax(pos, depth - 1, -alpha - 1, -alpha, ply + 1);
        if (s > alpha && s < beta && !S.stop) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1);
      }
      pos.unmake();
      if (S.stop) return 0;
      if (s > best) {
        best = s; bestM = m;
        if (s > alpha) {
          alpha = s;
          if (alpha >= beta) {
            if (!((m >> 17) & (F_CAP | F_PROMO))) {
              if (KILL[ply * 2] !== m) { KILL[ply * 2 + 1] = KILL[ply * 2]; KILL[ply * 2] = m; }
              var hi2 = (m & 127) * 128 + ((m >> 7) & 127);
              HIST[hi2] += depth * depth;
              if (HIST[hi2] > 700000) for (var h = 0; h < HIST.length; h++) HIST[h] >>= 1;
            }
            break;
          }
        }
      }
    }
    if (!legal) return inCheck ? -MATE + ply : 0;
    var st = best;
    if (st > MATE - 1000) st += ply; else if (st < -MATE + 1000) st -= ply;
    TT_LO[idx] = pos.hlo; TT_HI[idx] = pos.hhi; TT_M[idx] = bestM; TT_S[idx] = st; TT_D[idx] = depth;
    TT_F[idx] = best <= a0 ? UPPER : best >= beta ? LOWER : EXACT;
    return best;
  }

  function rootSearch(pos, moves, depth, all) {
    var alpha = -INF, best = moves[0], bestScore = -INF, scores = [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], s;
      pos.make(m);
      if (all || i === 0) s = -negamax(pos, depth - 1, -INF, all ? INF : -alpha, 1);
      else {
        s = -negamax(pos, depth - 1, -alpha - 1, -alpha, 1);
        if (s > alpha && !S.stop) s = -negamax(pos, depth - 1, -INF, -alpha, 1);
      }
      pos.unmake();
      if (S.stop) break;
      scores.push({ m: m, s: s });
      if (s > bestScore) { bestScore = s; best = m; }
      if (s > alpha) alpha = s;
    }
    var order;
    if (all && !S.stop) {
      scores.sort(function (a, b) { return b.s - a.s; });
      order = scores.map(function (x) { return x.m; });
    } else {
      order = [best].concat(moves.filter(function (x) { return x !== best; }));
    }
    return { move: best, score: bestScore, scores: scores, order: order, complete: !S.stop };
  }

  function extractPV(pos, first, n) {
    var pv = [first], made = 0;
    pos.make(first); made++;
    while (pv.length < n) {
      var idx = pos.hlo & TT_MASK;
      if (TT_LO[idx] !== pos.hlo || TT_HI[idx] !== pos.hhi) break;
      var m = TT_M[idx];
      if (!m) break;
      var legal = pos.legalMoves();
      if (legal.indexOf(m) < 0) break;
      pv.push(m); pos.make(m); made++;
      if (pos.isRep()) break;
    }
    while (made--) pos.unmake();
    return pv;
  }

  /* opts : {depth, time, nodes, all, quiesce, noise, randomPct} */
  function think(pos, opts) {
    opts = opts || {};
    var legal = pos.legalMoves();
    if (!legal.length) return { move: 0, score: pos.inCheck() ? -MATE : 0, depth: 0, pv: [], scores: [] };
    if (!KPK_WIN && opts.kpk !== false) {
      var pcs = 0, pwn = 0;
      for (var q0 = 0; q0 < 128; q0++) { if (q0 & 0x88) { q0 += 7; continue; } if (pos.b[q0]) { pcs++; if ((pos.b[q0] & 7) === PAWN) pwn++; } }
      if (pcs === 3 && pwn === 1) kpkBuild();
    }
    S.nodes = 0; S.stop = false; S.useQ = opts.quiesce !== false;
    S.deadline = opts.time ? now() + opts.time : 0;
    S.maxNodes = opts.nodes || 0;
    KILL.fill(0);
    var maxDepth = opts.depth || 64, all = !!opts.all || !!opts.noise;
    // ordre initial : captures d'abord
    var sc = scoreMoves(pos, legal, 0, 0), order = legal.slice();
    order.sort(function (a, b) { return sc[legal.indexOf(b)] - sc[legal.indexOf(a)]; });
    var res = null;
    for (var d = 1; d <= maxDepth; d++) {
      var r = rootSearch(pos, order, d, all);
      if (!r.complete && res) {
        // itération interrompue : on garde un meilleur coup trouvé si le premier coup a été cherché
        if (!all && r.scores.length && r.move !== res.move && r.score > res.score) { res.move = r.move; res.score = r.score; }
        break;
      }
      res = r; res.depth = d;
      order = r.order;
      if (Math.abs(r.score) > MATE - 500 && !all && d >= (MATE - Math.abs(r.score)) + 1) break;
      if (S.stop) break;
      if (S.deadline && now() > S.deadline) break;
    }
    var move = res.move, score = res.score;
    if (opts.noise && res.scores.length > 1) {
      var bestNoisy = -INF;
      for (var i = 0; i < res.scores.length; i++) {
        var x = res.scores[i], ns = x.s;
        if (Math.abs(ns) < MATE - 500) ns += (Math.random() * 2 - 1) * opts.noise;
        if (ns > bestNoisy) { bestNoisy = ns; move = x.m; score = x.s; }
      }
    }
    if (opts.randomPct && Math.random() < opts.randomPct) {
      move = legal[(Math.random() * legal.length) | 0];
      var f = res.scores.filter(function (x) { return x.m === move; })[0];
      score = f ? f.s : score;
    }
    var pv = move === res.move ? extractPV(pos, move, 10) : [move];
    return { move: move, score: score, depth: res.depth, pv: pv, scores: res.scores, nodes: S.nodes };
  }

  function mateIn(score) {
    if (Math.abs(score) < MATE - 500) return 0;
    var plies = MATE - Math.abs(score);
    var moves = Math.ceil(plies / 2);
    return score > 0 ? moves : -moves;
  }

  /* ======================= Coach ======================= */
  function isDefended(pos, sq, color) { return pos.attackers(sq, color).length > 0; }

  /* Pièces de `color` en danger : attaquées et non défendues, ou attaquées par moins cher. */
  function dangers(pos, color) {
    var out = [], them = color ^ 1;
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      var p = pos.b[s];
      if (!p || (p >> 3) !== color || (p & 7) === KING) continue;
      var t = p & 7, att = pos.attackers(s, them);
      if (!att.length) continue;
      var cheapest = att[0];
      for (var i = 1; i < att.length; i++) if (VAL[pos.b[att[i]] & 7] < VAL[pos.b[cheapest] & 7] || (pos.b[cheapest] & 7) === KING) cheapest = att[i];
      var ct = pos.b[cheapest] & 7;
      var defended = isDefended(pos, s, color);
      if (ct === KING && defended) continue;
      if (!defended || (ct !== KING && VAL[ct] < VAL[t])) out.push({ sq: s, type: t, by: cheapest, byType: ct, defended: defended });
    }
    out.sort(function (a, b) { return VAL[b.type] - VAL[a.type]; });
    return out;
  }

  /* Cibles intéressantes attaquées par la pièce en `sq` (fourchette si >= 2) */
  function forkTargets(pos, sq) {
    var p = pos.b[sq]; if (!p) return [];
    var col = p >> 3, them = col ^ 1, t = p & 7, out = [];
    var att = pos.pieceAttacks(sq);
    // la pièce elle-même ne doit pas être perdue tout de suite pour un vrai coup double
    for (var i = 0; i < att.length; i++) {
      var q = pos.b[att[i]];
      if (!q || (q >> 3) !== them) continue;
      var qt = q & 7;
      if (qt === KING || VAL[qt] > VAL[t] || !isDefended(pos, att[i], them)) out.push({ sq: att[i], type: qt });
    }
    return out;
  }

  /* Les menaces adverses si c'était à l'adversaire de jouer (question 1) */
  function threats(pos) {
    var us = pos.turn, them = us ^ 1, res = { inCheck: pos.inCheck(), mate: 0, danger: [], checks: [] };
    res.danger = dangers(pos, us);
    if (!res.inCheck) {
      var np = pos.copy();
      np.turn = them; if (np.ep >= 0) np.ep = -1; np.computeHash(); np.keys = [np.hlo];
      var legal = np.legalMoves();
      for (var i = 0; i < legal.length; i++) {
        var m = legal[i];
        np.make(m);
        if (np.inCheck()) {
          if (!np.legalMoves().length) res.mate = m; else res.checks.push(m);
        }
        np.unmake();
        if (res.mate) break;
      }
      if (res.mate) res.mateSan = np.san(res.mate, legal);
    }
    return res;
  }

  /* Les possibilités (question 2) : échecs, prises, attaques */
  function possibilities(pos) {
    var legal = pos.legalMoves(), us = pos.turn, them = us ^ 1, res = { checks: [], captures: [], attacks: [], mate: 0 };
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i], fl = m >> 17, from = m & 127, to = (m >> 7) & 127;
      var attackerT = pos.b[from] & 7;
      if (fl & F_CAP) {
        var victimT = (fl & F_EP) ? PAWN : pos.b[to] & 7;
        var defended = (fl & F_EP) ? false : isDefended(pos, to, them);
        res.captures.push({ m: m, good: !defended || VAL[victimT] > VAL[attackerT] || (VAL[victimT] === VAL[attackerT] ? 'egal' : false), victim: victimT });
      }
      pos.make(m);
      if (pos.inCheck()) {
        if (!pos.legalMoves().length) res.mate = m;
        res.checks.push(m);
      } else if (!(fl & F_CAP)) {
        var safe = !pos.attacked(to, them) || (attackerT !== KING && pos.attackers(to, us).length > 0 && VAL[attackerT] <= 330);
        var tg = forkTargets(pos, to).filter(function (x) { return x.type !== KING; });
        if (tg.length && safe) res.attacks.push({ m: m, targets: tg });
      }
      pos.unmake();
    }
    res.attacks.sort(function (a, b) { return b.targets.length - a.targets.length; });
    return res;
  }

  /* ======================= Analyse d'une partie ======================= */
  function cpClip(s) {
    if (s > MATE - 1000) return 1500;
    if (s < -MATE + 1000) return -1500;
    return Math.max(-1500, Math.min(1500, s));
  }
  function winChance(cp) { return 2 / (1 + Math.exp(-0.004 * cpClip(cp))) - 1; }

  /* ---------- Décrire l'idée d'un coup, avec des mots d'enfant ---------- */
  function PTS(t) { var n = [0, 1, 3, 3, 5, 9][t]; return n + (n > 1 ? ' points' : ' point'); }
  var FEM = [false, false, false, false, true, true, false];
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  var PLUR = ['', 'pions', 'cavaliers', 'fous', 'tours', 'dames', 'rois'];
  function listNames(arr, names) {
    var seen = {}, n = [];
    arr.forEach(function (t) { seen[t] = (seen[t] || 0) + 1; });
    arr.forEach(function (t) {
      if (seen[t] === -1) return;
      if (seen[t] > 1) { n.push((seen[t] === 2 ? 'les deux ' : 'les ' + seen[t] + ' ') + PLUR[t]); seen[t] = -1; }
      else n.push(names[t]);
    });
    if (n.length <= 1) return n.join('');
    return n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1];
  }
  var DIRS = { 3: B_OFF, 4: R_OFF, 5: K_OFF };
  function hasMateIn1(pos) {
    var l = pos.legalMoves();
    for (var i = 0; i < l.length; i++) {
      pos.make(l[i]);
      var mate = pos.inCheck() && !pos.legalMoves().length;
      pos.unmake();
      if (mate) return l[i];
    }
    return 0;
  }
  function isPassed(pos, sq) {
    var p = pos.b[sq], col = p >> 3, f = sq & 7, r = sq >> 4;
    for (var s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      if (pos.b[s] !== (PAWN | ((col ^ 1) << 3))) continue;
      var ff = s & 7, rr = s >> 4;
      if (Math.abs(ff - f) <= 1 && (col === 0 ? rr > r : rr < r)) return false;
    }
    return true;
  }
  /* Rayons d'une pièce longue portée : [première pièce, deuxième pièce] */
  function rays(pos, sq) {
    var t = pos.b[sq] & 7, dirs = DIRS[t], out = [];
    if (!dirs) return out;
    for (var i = 0; i < dirs.length; i++) {
      var o = dirs[i], s = sq + o, first = -1;
      while (!(s & 0x88)) {
        if (pos.b[s]) { if (first < 0) first = s; else { out.push([first, s]); first = -2; break; } }
        s += o;
      }
      if (first >= 0) out.push([first, -1]);
    }
    return out;
  }

  /* who : 'tu' (le coup est à l'enfant) ou 'il' (le coup est à l'adversaire). */
  function describeMove(posIn, m, opt) {
    opt = opt || {};
    var pos = posIn.copy(), us = pos.turn, them = us ^ 1, tu = opt.who !== 'il';
    var OWN = tu ? NAME_TON : NAME_SON, EN = tu ? NAME_LE : NAME_TON;
    var info = pos.info(m), t = info.piece, from = info.from, to = info.to, res = { theme: 'position', text: '' };
    var san = pos.san(m);
    var thBefore = opt.threats || threats(pos);
    var dangBefore = dangers(pos, us).filter(function (d) { return d.type >= KNIGHT; });
    pos.make(m);
    var mated = pos.inCheck() && !pos.legalMoves().length;
    var check = pos.inCheck();
    function done(theme, text) { pos.unmake(); res.theme = theme; res.text = text; res.san = san; return res; }
    if (mated) return done('mat', 'fait échec et mat !');
    var ev = opt.ev, mi = ev && ev.move === m ? mateIn(ev.score) : 0;
    // sacrifice : la pièce arrive sur une case attaquée et vaut plus que ce qu'elle prend
    var capV = info.captured ? VAL[info.captured] : 0;
    var sac = t !== KING && pos.attacked(to, them) && VAL[t] > capV + 150 && (!C_isDefended(pos, to, us) || VAL[t] > 330);
    if (mi > 1) return done('mat-n', (sac ? 'sacrifie ' + OWN[t] + ' et lance une attaque qui fait mat en ' : 'lance une attaque qui fait échec et mat en ') + mi + ' coups.');
    if (info.promo) return done('promotion', 'transforme ' + OWN[PAWN] + ' en ' + NAME[info.promo] + ' !');
    // parer une menace de mat
    if (thBefore.mate && !check) {
      var still = hasMateIn1(pos);
      if (!still) return done('pare-mat', 'empêche le mat que préparait l\'adversaire (' + thBefore.mateSan + ').');
    }
    // prise gagnante
    if (info.captured && !info.ep) {
      // éliminer le défenseur : une pièce adverse attaquée perd sa seule protection
      var orphan = null;
      for (var ds = 0; ds < 128; ds++) {
        if (ds & 0x88) { ds += 7; continue; }
        var dp = pos.b[ds];
        if (!dp || (dp >> 3) !== them || (dp & 7) === KING || VAL[dp & 7] < 300 || ds === to) continue;
        var defsBefore = posIn.attackers(ds, them);
        if (defsBefore.indexOf(to) >= 0 && !C_isDefended(pos, ds, them) && pos.attackers(ds, us).length && (!orphan || VAL[dp & 7] > VAL[orphan.t])) orphan = { sq: ds, t: dp & 7 };
      }
      if (orphan && VAL[info.captured] + 150 >= VAL[t]) return done('defenseur', 'élimine le défenseur : ' + EN[info.captured] + ' protégeait ' + EN[orphan.t] + ' en ' + sqName(orphan.sq) + ', qui reste sans défense.');
    }
    if (info.captured) {
      var defended = info.ep ? false : C_isDefended(pos, to, them);
      if (!defended && VAL[info.captured] >= 300) return done('gratuit', 'prend ' + EN[info.captured] + ' en ' + sqName(info.capSq) + ' gratuitement : personne ne ' + (FEM[info.captured] ? 'la' : 'le') + ' protégeait.');
      if (VAL[info.captured] >= VAL[t] + 150 && t !== KING) return done('gratuit', 'prend ' + EN[info.captured] + ' (' + PTS(info.captured) + ') avec ' + OWN[t] + ' (' + PTS(t) + ') : même si l\'adversaire reprend, ' + (tu ? 'tu gagnes' : 'il gagne') + ' au change.');
      if (!defended && info.captured === PAWN) { /* pion gratuit : on continue, autre idée possible */ }
    }
    // fourchette
    var safe = !pos.attacked(to, them) || (C_isDefended(pos, to, us) && cheapestAttacker(pos, to, them) >= VAL[t]);
    var ft = forkTargets(pos, to);
    if (ft.length >= 2 && (safe || check) && t !== KING) {
      ft.sort(function (a, b) { return (b.type === KING ? 99999 : VAL[b.type]) - (a.type === KING ? 99999 : VAL[a.type]); });
      return done('fourchette', 'fait une fourchette : ' + OWN[t] + ' attaque ' + listNames(ft.slice(0, 3).map(function (x) { return x.type; }), EN) + ' en même temps.');
    }
    // clouage et enfilade
    if (DIRS[t] && (safe || check)) {
      var rs = rays(pos, to);
      for (var i = 0; i < rs.length; i++) {
        var a = rs[i][0], b = rs[i][1];
        if (a < 0 || b < 0) continue;
        var pa = pos.b[a], pb = pos.b[b];
        if ((pa >> 3) !== them || (pb >> 3) !== them) continue;
        var ta = pa & 7, tb = pb & 7;
        if (ta !== KING && (tb === KING || (VAL[tb] > VAL[ta] && VAL[tb] > VAL[t]))) {
          if (tb === KING) return done('clouage', 'cloue ' + EN[ta] + ' contre ' + EN[KING] + ' : ' + (FEM[ta] ? 'elle' : 'il') + ' n\'a plus le droit de bouger.');
          return done('clouage', 'cloue ' + EN[ta] + ' : ' + (FEM[ta] ? 'si elle bouge' : 's\'il bouge') + ', ' + (tu ? 'tu prends ' : 'il prend ') + EN[tb] + ' qui est derrière.');
        }
        if ((ta === KING || ta === QUEEN) && tb !== KING && VAL[tb] >= 300 && (ta === KING || VAL[tb] < VAL[ta]) && (!C_isDefended(pos, b, them) || VAL[tb] > VAL[t])) {
          return done('enfilade', 'fait une enfilade : quand ' + EN[ta] + ' se sauve, ' + (tu ? 'tu prends ' : 'il prend ') + EN[tb] + ' qui était caché' + (FEM[tb] ? 'e' : '') + ' derrière.');
        }
      }
    }
    // attaque à la découverte
    if (check && pos.attackers(pos.kings[them], us).indexOf(to) < 0) return done('decouverte', 'fait un échec à la découverte : en bougeant, ' + OWN[t] + ' ouvre la route à une autre pièce qui attaque le roi.');
    var disc = discovered(posIn, m);
    if (disc) return done('decouverte', 'fait une attaque à la découverte : en bougeant, ' + OWN[t] + ' laisse ' + OWN[disc.by] + ' attaquer ' + EN[disc.target] + '.');
    // sacrifice qui gagne (ligne du moteur)
    if (sac && ev && ev.move === m && ev.score > 150) return done('sacrifice', 'sacrifie ' + OWN[t] + ' : l\'adversaire doit ' + (FEM[t] ? 'la' : 'le') + ' prendre, et ensuite ' + (tu ? 'tu gagnes' : 'il gagne') + ' encore plus.');
    // sauver une pièce en danger
    if (dangBefore.length) {
      var dangAfter = dangers(pos, us);
      for (var k = 0; k < dangBefore.length; k++) {
        var d = dangBefore[k], nowSq = d.sq === from ? to : d.sq;
        var stillIn = dangAfter.some(function (x) { return x.sq === nowSq; });
        if (stillIn) continue;
        if (d.sq === from) return done('sauve', 'met ' + OWN[d.type] + ' à l\'abri : ' + (FEM[d.type] ? 'elle' : 'il') + ' était attaqué' + (FEM[d.type] ? 'e' : '') + ' en ' + sqName(d.sq) + '.');
        if (to === d.by) return done('sauve', 'prend la pièce qui attaquait ' + OWN[d.type] + '.');
        return done('sauve', 'protège ' + OWN[d.type] + ' en ' + sqName(d.sq) + ' qui était attaqué' + (FEM[d.type] ? 'e' : '') + '.');
      }
    }
    if (info.castle) return done('roque', 'met ' + OWN[KING] + ' à l\'abri avec le roque.');
    if (info.captured) return done('prise', 'prend ' + EN[info.captured] + ' en ' + sqName(info.capSq) + '.');
    if (check) return done('echec', 'donne échec : le roi doit bouger.');
    var att = forkTargets(pos, to).filter(function (x) { return x.type !== KING; });
    if (att.length && safe) return done('attaque', 'attaque ' + EN[att[0].type] + ' en ' + sqName(att[0].sq) + '.');
    var early = posIn.full <= 14;
    if (early && (t === KNIGHT || t === BISHOP) && (from >> 4) === (us ? 7 : 0)) return done('developpement', 'sort une nouvelle pièce dans le jeu.');
    if (early && t === PAWN && [51, 52, 67, 68].indexOf(to) >= 0) return done('centre', 'prend le centre avec un pion.');
    if (t === PAWN && isPassed(pos, to)) return done('pion-passe', 'pousse ' + OWN[PAWN] + ' vers la promotion.');
    // regarder la suite prévue par le moteur
    if (ev && ev.move === m && ev.pv && ev.pv.length >= 3) {
      var made = 0, found = null;
      for (var j = 1; j < ev.pv.length && j < 5; j++) {
        var mm = ev.pv[j];
        if (pos.legalMoves().indexOf(mm) < 0) break;
        var inf = pos.info(mm), sn = pos.san(mm);
        pos.make(mm); made++;
        if (j % 2 === 0 && (inf.captured && VAL[inf.captured] >= 300 || (pos.inCheck() && !pos.legalMoves().length))) { found = { san: sn, cap: inf.captured, mate: pos.inCheck() && !pos.legalMoves().length }; break; }
      }
      while (made--) pos.unmake();
      if (found) return done('prepare', 'prépare ' + found.san + (found.mate ? ', échec et mat.' : ', qui gagnera ' + NAME_UN[found.cap] + '.'));
    }
    if (t === KING && pos.material(0) + pos.material(1) < 20) return done('roi-actif', 'rapproche ' + OWN[KING] + ' : en fin de partie, le roi devient une pièce qui se bat.');
    if (t === PAWN) return done('position', 'avance un pion pour gagner de la place.');
    return done('position', 'place ' + OWN[t] + ' sur une meilleure case.');
  }
  function C_isDefended(pos, sq, color) { return pos.attackers(sq, color).length > 0; }
  function cheapestAttacker(pos, sq, by) {
    var a = pos.attackers(sq, by), v = 99999;
    for (var i = 0; i < a.length; i++) { var t = pos.b[a[i]] & 7; v = Math.min(v, t === KING ? 2000 : VAL[t]); }
    return v;
  }
  /* Attaque à la découverte : une pièce longue portée se retrouve à attaquer une cible de valeur */
  function discovered(posIn, m) {
    var pos = posIn.copy(), us = pos.turn, them = us ^ 1, from = m & 127, to = (m >> 7) & 127;
    var before = {}, s, i;
    for (s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      var p = pos.b[s];
      if (!p || (p >> 3) !== us || s === from || !DIRS[p & 7]) continue;
      before[s] = pos.pieceAttacks(s);
    }
    pos.make(m);
    var best = null;
    for (s in before) {
      s = +s;
      var now = pos.pieceAttacks(s);
      for (i = 0; i < now.length; i++) {
        var q = pos.b[now[i]];
        if (!q || (q >> 3) !== them || before[s].indexOf(now[i]) >= 0) continue;
        var qt = q & 7;
        if (qt === KING || VAL[qt] > VAL[pos.b[s] & 7] || (VAL[qt] >= 300 && !C_isDefended(pos, now[i], them))) {
          if (!best || (qt === KING ? 99999 : VAL[qt]) > (best.target === KING ? 99999 : VAL[best.target])) best = { by: pos.b[s] & 7, target: qt };
        }
      }
    }
    return best;
  }

  /* Pourquoi un coup était mauvais + la question qui aurait aidé.
     pos : position avant le coup ; ev / evA : recherches avant et après le coup. */
  function describeMistake(posIn, played, ev, evA) {
    var pos = posIn.copy(), us = pos.turn;
    var th = threats(pos);
    var pInfo = pos.info(played), arrows = [];
    var best = ev && ev.move, bestDesc = best && best !== played ? describeMove(pos, best, { ev: ev, threats: th }) : null;
    var tactical = { mat: 1, 'mat-n': 1, gratuit: 1, fourchette: 1, clouage: 1, enfilade: 1, decouverte: 1, sacrifice: 1, promotion: 1 };
    pos.make(played);
    var res = { why: '', question: 3, theme: 'autre', arrows: arrows, bestDesc: bestDesc };
    var legalAfter = pos.legalMoves();
    if (!legalAfter.length && !pos.inCheck()) {
      pos.unmake();
      res.why = 'Ton coup fait pat : le roi adverse ne peut plus bouger, mais il n\'est pas en échec. La partie est nulle !';
      res.theme = 'pat'; res.question = 3;
      return res;
    }
    var reply = evA && evA.move, oppMate = evA ? mateIn(evA.score) : 0;
    var after = evA ? -evA.score : 0;
    var missed = bestDesc && tactical[bestDesc.theme] && after > -150;
    if (reply && legalAfter.indexOf(reply) >= 0) {
      var r = pos.info(reply), rSan = pos.san(reply, legalAfter);
      arrows.push({ from: r.from, to: r.to, color: 'orange' });
      if (oppMate > 0) {
        if (th.mate) { res.why = 'L\'adversaire menaçait de faire échec et mat (' + th.mateSan + '), et ton coup ne l\'en empêche pas.'; res.question = 1; res.theme = 'menace-ignoree'; }
        else if (oppMate === 1) { res.why = 'Après ton coup, l\'adversaire peut faire échec et mat avec ' + rSan + '.'; res.theme = 'mat-adverse'; }
        else { res.why = 'Après ton coup, l\'adversaire a une attaque qui fait échec et mat en ' + oppMate + ' coups. Elle commence par ' + rSan + '.'; res.theme = 'mat-adverse'; }
      } else if (r.captured && (VAL[r.captured] >= 300 || (!missed && ev && cpClip(ev.score) - cpClip(after) >= 150))) {
        var lost = r.captured, cs = r.capSq, F = FEM[lost];
        var wasDanger = th.danger.filter(function (d) { return d.sq === cs; })[0];
        var protectedBefore = posIn.attackers(cs, us).indexOf(pInfo.from) >= 0 && pos.attackers(cs, us).length === 0;
        if (cs === pInfo.to && pInfo.captured && VAL[pInfo.captured] < VAL[pInfo.piece]) {
          res.why = 'Tu as pris ' + NAME_UN[pInfo.captured] + ' qui était protégé' + (FEM[pInfo.captured] ? 'e' : '') + ' : l\'adversaire reprend ' + NAME_TON[lost] + ' (' + rSan + ').'; res.theme = 'mauvaise-prise';
        } else if (cs === pInfo.to) {
          res.why = cap1(NAME_TON[lost]) + ' est allé' + (F ? 'e' : '') + ' sur une case attaquée : ' + NAME_SON[r.piece] + ' peut ' + (F ? 'la' : 'le') + ' prendre (' + rSan + ').'; res.theme = 'piece-en-prise';
        } else if (wasDanger) {
          res.why = cap1(NAME_TON[lost]) + ' en ' + sqName(cs) + ' était déjà attaqué' + (F ? 'e' : '') + ', et ton coup ne l\'a pas sauvé' + (F ? 'e' : '') + ' : l\'adversaire peut ' + (F ? 'la' : 'le') + ' prendre (' + rSan + ').'; res.question = 1; res.theme = 'menace-ignoree';
        } else if (protectedBefore) {
          res.why = cap1(NAME_TON[pInfo.piece]) + ' protégeait ' + NAME_TON[lost] + ' en ' + sqName(cs) + '. En ' + (FEM[pInfo.piece] ? 'la' : 'le') + ' déplaçant, tu l\'as laissé' + (F ? 'e' : '') + ' sans défense : l\'adversaire peut ' + (F ? 'la' : 'le') + ' prendre (' + rSan + ').'; res.theme = 'protection-abandonnee';
        } else {
          res.why = 'Après ton coup, l\'adversaire peut prendre ' + NAME_TON[lost] + ' en ' + sqName(cs) + ' (' + rSan + ').'; res.theme = 'piece-perdue';
        }
      } else if (!missed) {
        var rd = describeMove(pos, reply, { who: 'il', ev: evA });
        if (rd.theme === 'fourchette' || rd.theme === 'clouage' || rd.theme === 'enfilade' || rd.theme === 'decouverte' || rd.theme === 'sacrifice' || rd.theme === 'prepare' || rd.theme === 'attaque' || rd.theme === 'pion-passe' || rd.theme === 'promotion') {
          res.why = 'Après ton coup, l\'adversaire peut jouer ' + rSan + ', qui ' + rd.text; res.theme = rd.theme + '-adverse';
        }
      }
    }
    pos.unmake();
    if (!res.why && missed) {
      var occ = { mat: 'faire échec et mat', 'mat-n': 'lancer une attaque gagnante', gratuit: 'gagner une pièce', fourchette: 'faire une fourchette', clouage: 'clouer une pièce', enfilade: 'faire une enfilade', decouverte: 'faire une attaque à la découverte', sacrifice: 'faire un sacrifice gagnant', promotion: 'faire une nouvelle dame' }[bestDesc.theme];
      res.why = 'Tu avais une belle occasion de ' + occ + ', et tu ne l\'as pas vue.'; res.question = 2; res.theme = 'occasion-ratee';
    }
    if (!res.why) {
      if (th.danger.length && th.danger[0].type >= KNIGHT && th.danger[0].sq !== pInfo.from) { res.why = cap1(NAME_TON[th.danger[0].type]) + ' en ' + sqName(th.danger[0].sq) + ' était attaqué' + (FEM[th.danger[0].type] ? 'e' : '') + ', et ton coup ne s\'en occupe pas.'; res.question = 1; res.theme = 'menace-ignoree'; }
      else { res.why = 'Ce coup laisse l\'adversaire prendre l\'avantage.'; res.theme = 'autre'; }
    }
    return res;
  }

  var QUESTIONS = ['', 'Que menace mon adversaire ?', 'Quelles sont mes possibilités ?', 'Quel est mon meilleur coup, et pourquoi ?'];

  function explainMove(posBefore, played, ev, evAfter) {
    var pos = posBefore.copy(), legal = pos.legalMoves();
    var best = ev.move, pInfo = pos.info(played), bInfo = best ? pos.info(best) : null;
    var bestSan = best ? pos.san(best, legal) : '';
    var mk = describeMistake(pos, played, ev, evAfter);
    var arrows = [{ from: pInfo.from, to: pInfo.to, color: 'red' }];
    if (best && best !== played) arrows.push({ from: bInfo.from, to: bInfo.to, color: 'green' });
    mk.arrows.forEach(function (a) { arrows.push(a); });
    var idea = mk.bestDesc ? bestSan + '. Ce coup ' + mk.bestDesc.text : '';
    return {
      msgs: idea ? [mk.why, 'La bonne idée : ' + idea] : [mk.why], arrows: arrows, bestSan: bestSan,
      why: mk.why, idea: idea, ideaTheme: mk.bestDesc ? mk.bestDesc.theme : '', question: mk.question, theme: mk.theme
    };
  }

  function analyzeGame(fen, ucis, side, opts, progress) {
    opts = opts || {};
    var pos = new Position(fen), evals = [], moves = [], i;
    for (i = 0; i <= ucis.length; i++) {
      var r = think(pos, { depth: opts.depth || 4, time: opts.time || 400 });
      evals.push(r);
      if (progress) progress((i + 1) / (ucis.length + 1));
      if (i < ucis.length) {
        var m = pos.parseUci(ucis[i]);
        if (!m) break;
        moves.push(m);
        pos.make(m);
      }
    }
    pos = new Position(fen);
    var out = [];
    for (i = 0; i < moves.length; i++) {
      var m2 = moves[i], mover = pos.turn, san = pos.san(m2);
      var item = { ply: i, color: mover, san: san, uci: pos.uci(m2) };
      var ev = evals[i], evA = evals[i + 1];
      var before = ev.score, after = -evA.score;
      if (!evA.move) after = evA.score === -MATE ? MATE : 0;
      item.scoreWhite = mover ? -after : after;
      if (mover === side) {
        var drop = winChance(before) - winChance(after);
        var cls = null;
        if (drop >= 0.3) cls = 'gaffe';
        else if (drop >= 0.18) cls = 'erreur';
        else if (drop >= 0.1) cls = 'imprecision';
        if (before > 700 && after > 500 && mateIn(before) <= 0) cls = (cpClip(before) - cpClip(after) >= 300) ? 'erreur' : null;
        if (mateIn(before) > 0 && mateIn(after) <= 0 && after < 900) cls = cls || 'erreur';
        if (mateIn(before) > 0 && mateIn(after) > 0) cls = null;
        if ((cls === 'gaffe' || cls === 'erreur') && ev.move && ev.move !== m2) {
          var ex = explainMove(pos, m2, ev, evA);
          item.msgs = ex.msgs; item.arrows = ex.arrows; item.bestSan = ex.bestSan; item.best = pos.uci(ev.move);
          item.why = ex.why; item.idea = ex.idea; item.ideaTheme = ex.ideaTheme; item.question = ex.question; item.theme = ex.theme;
          item.fen = pos.fen();
          item.pv = pvUci(pos, ev.pv.slice(0, 5));
        } else {
          if (cls === 'gaffe' || cls === 'erreur') cls = null;
          var oppBefore = i >= 1 ? -evals[i - 1].score : null; // notre score avant le coup adverse
          var gained = oppBefore !== null ? before - oppBefore : 0;
          if (drop < 0.06 && (m2 === ev.move || drop < 0.02)) {
            var dm = describeMove(pos, m2, { ev: ev });
            var good = dm.theme === 'mat' || dm.theme === 'mat-n' || dm.theme === 'promotion' ||
              (dm.theme === 'gratuit' && gained >= 200) ||
              ((dm.theme === 'fourchette' || dm.theme === 'clouage' || dm.theme === 'enfilade' || dm.theme === 'decouverte' || dm.theme === 'sacrifice') && after > 150 && after - before > -40) ||
              (dm.theme === 'pare-mat' && after > -300);
            if (good) { item.cls = 'super'; item.idea = san + '. Ce coup ' + dm.text; item.ideaTheme = dm.theme; item.msgs = [dm.theme === 'mat' ? 'Échec et mat ! Bravo !' : 'Bravo ! ' + san + '. Ce coup ' + dm.text]; }
          }
        }
        if (cls) item.cls = cls;
        item.drop = Math.round(drop * 100);
      }
      out.push(item);
      pos.make(m2);
    }
    return out;
  }

  /* ======================= Tâches (worker ou direct) ======================= */
  function buildPos(fen, ucis) {
    var pos = new Position(fen);
    for (var i = 0; ucis && i < ucis.length; i++) {
      var m = pos.parseUci(ucis[i]);
      if (!m) throw new Error('Coup illégal ' + ucis[i] + ' dans ' + pos.fen());
      pos.make(m);
    }
    return pos;
  }

  function runTask(task, progress) {
    var pos, r, i;
    if (task.type === 'think') {
      pos = buildPos(task.fen, task.moves);
      r = think(pos, task.opts);
      return {
        best: r.move ? pos.uci(r.move) : null, san: r.move ? pos.san(r.move) : null, score: r.score, mate: mateIn(r.score), depth: r.depth,
        pv: pvUci(pos, r.pv),
        scores: (r.scores || []).map(function (x) { return { uci: pos.uci(x.m), s: x.s }; })
      };
    }
    if (task.type === 'scoreMoves') {
      pos = buildPos(task.fen, task.moves);
      var res = [];
      for (i = 0; i < task.cands.length; i++) {
        var m = pos.parseUci(task.cands[i]);
        if (!m) { res.push({ uci: task.cands[i], s: -INF }); continue; }
        pos.make(m);
        r = think(pos, { depth: Math.max(1, (task.depth || 4) - 1), time: task.time || 600 });
        res.push({ uci: task.cands[i], s: -r.score, reply: r.move ? pos.uci(r.move) : null });
        pos.unmake();
      }
      return res;
    }
    if (task.type === 'analyzeGame') {
      return analyzeGame(task.fen, task.moves, task.side, task.opts, progress);
    }
    if (task.type === 'coachCheck') {
      // Le coup proposé est-il une grosse erreur ? (filet de sécurité pendant une partie)
      pos = buildPos(task.fen, task.moves);
      var played = pos.parseUci(task.uci);
      if (!played) return { drop: 0 };
      var ev = think(pos, { depth: task.depth || 3, time: task.time || 500 });
      pos.make(played);
      var evA = think(pos, { depth: task.depth || 3, time: task.time || 500 });
      var after = evA.move ? -evA.score : (evA.score === -MATE ? MATE : 0);
      pos.unmake();
      var drop = winChance(ev.score) - winChance(after);
      var cpLoss = cpClip(ev.score) - cpClip(after);
      var out = { drop: Math.round(drop * 100), loss: cpLoss, before: ev.score, after: after, best: ev.move ? pos.uci(ev.move) : null };
      out.warn = (drop >= 0.25 || cpLoss >= 250) && ev.move !== played;
      if (out.warn) {
        var mk = describeMistake(pos, played, ev, evA);
        out.question = mk.question; out.theme = mk.theme;
        if (mk.theme === 'occasion-ratee') { out.msgs = ['Il y a peut-être beaucoup mieux ! Pose-toi la question 2 : quelles sont mes possibilités ?']; out.arrows = []; }
        else { out.msgs = [mk.why]; out.arrows = mk.arrows; }
      }
      return out;
    }
    throw new Error('Tâche inconnue');
  }

  function pvUci(pos, pv) {
    var out = [], i;
    for (i = 0; i < pv.length; i++) { out.push(pos.uci(pv[i])); pos.make(pv[i]); }
    for (i = 0; i < pv.length; i++) pos.unmake();
    return out;
  }

  return {
    Position: Position, START: START, PAWN: PAWN, KNIGHT: KNIGHT, BISHOP: BISHOP, ROOK: ROOK, QUEEN: QUEEN, KING: KING,
    F_CAP: F_CAP, F_EP: F_EP, F_CASTLE: F_CASTLE, F_PROMO: F_PROMO, VAL: VAL, MATE: MATE,
    NAME: NAME, NAME_LE: NAME_LE, NAME_UN: NAME_UN, NAME_TON: NAME_TON, NAME_SON: NAME_SON, FR_LETTER: FR_LETTER,
    sqName: sqName, sqFrom: sqFrom, mFrom: mFrom, mTo: mTo, mFlags: mFlags, mPromo: mPromo,
    evaluate: evaluate, think: think, mateIn: mateIn, dangers: dangers, threats: threats, possibilities: possibilities,
    forkTargets: forkTargets, isDefended: isDefended, explainMove: explainMove, describeMove: describeMove, describeMistake: describeMistake, QUESTIONS: QUESTIONS, discovered: discovered, analyzeGame: analyzeGame, runTask: runTask, buildPos: buildPos,
    winChance: winChance
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ChessCore;

