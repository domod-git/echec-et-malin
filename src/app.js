(function () {
  'use strict';
  var C = ChessCore, K = CONTENT;
  var BANK = (K.bank || []).map(function (x) { return { fen: x[0], sol: x[1].split(' '), theme: x[2], rating: x[3], id: x[4], mate: /^mat\d$/.test(x[2]) ? +x[2].charAt(3) : 0 }; });
  var BANK_BY_ID = {}; BANK.forEach(function (p) { BANK_BY_ID[p.id] = p; });
  var PZT = {}; (K.puzzleThemes || []).forEach(function (t) { PZT[t.id] = t; });

  /* =====================================================================
     Outils
     ===================================================================== */
  function h(tag, attrs) {
    var el = document.createElement(tag), i, k, v;
    attrs = attrs || {};
    for (k in attrs) {
      v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') { for (var sk in v) { if (sk.slice(0, 2) === '--') el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function svgEl(markup) { var d = document.createElement('div'); d.innerHTML = markup.trim(); return d.firstChild; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sq(n) { return C.sqFrom(n); }
  function sqn(s) { return C.sqName(s); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function yesterday() { var d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function hash(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return Math.abs(x); }
  var TYPE_LETTER = ' pnbrqk';

  var ICON = {
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="#FFC23D" stroke="#C98A00" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    starOff: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    first: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 5l-7 7 7 7M7 5v14"/></svg>',
    last: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5l7 7-7 7M17 5v14"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    retry: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 2.5c1 3.4-1.5 5-1.5 7.6 0 1.4 1 2.4 2.2 2.4 1.7 0 2.4-1.6 1.9-3.4 2.4 1.7 4 4.3 4 7.1A6.6 6.6 0 0 1 12 22.6a6.6 6.6 0 0 1-6.6-6.4c0-5 6.6-7.8 6.6-13.7z" fill="#FF7A2F"/><path d="M12 22.6a3.6 3.6 0 0 1-3.6-3.6c0-2.7 3.6-4.2 3.6-7.4 1.9 1.6 3.6 3.8 3.6 7.4a3.6 3.6 0 0 1-3.6 3.6z" fill="#FFC23D"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></svg>',
    tabLearn: '<svg viewBox="0 0 40 40"><path d="M6 10c5-2 10-2 14 1v21c-4-3-9-3-14-1z" fill="#4A97FF" stroke="#1D2347" stroke-width="2" stroke-linejoin="round"/><path d="M34 10c-5-2-10-2-14 1v21c4-3 9-3 14-1z" fill="#8EC1FF" stroke="#1D2347" stroke-width="2" stroke-linejoin="round"/></svg>',
    tabPuzzle: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#FF6A5C" stroke="#1D2347" stroke-width="2"/><circle cx="20" cy="20" r="8.5" fill="#fff" stroke="#1D2347" stroke-width="2"/><circle cx="20" cy="20" r="3.5" fill="#FF6A5C" stroke="#1D2347" stroke-width="2"/></svg>',
    tabPlay: '<svg viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" rx="5" fill="#EED8B0" stroke="#1D2347" stroke-width="2"/><path d="M6 13h7V6M13 13h7v7h-7zM20 20h7v7h-7zM27 13h7v7h-7zM6 27h7v7M27 27v7M20 6v7h7V6M13 20v7H6M20 27v7" fill="#B88A5A"/><rect x="6" y="6" width="28" height="28" rx="5" fill="none" stroke="#1D2347" stroke-width="2"/></svg>',
    tabTrophy: '<svg viewBox="0 0 40 40"><path d="M12 7h16v8a8 8 0 0 1-16 0z" fill="#FFC23D" stroke="#1D2347" stroke-width="2" stroke-linejoin="round"/><path d="M12 10H7c0 5 2.5 7.5 6 7.5M28 10h5c0 5-2.5 7.5-6 7.5" fill="none" stroke="#1D2347" stroke-width="2"/><path d="M17 23h6v5h-6zM13 28h14v5H13z" fill="#FFC23D" stroke="#1D2347" stroke-width="2" stroke-linejoin="round"/></svg>',
    think: '<svg viewBox="0 0 24 24" fill="none" stroke="#1D2347" stroke-width="2"><circle cx="12" cy="10" r="6.5" fill="#fff"/><circle cx="7" cy="19" r="2" fill="#fff"/><circle cx="4" cy="22" r="1"/><path d="M10 8.5a2 2 0 1 1 2.5 1.9c-.5.2-.5.6-.5 1.1M12 13.5v.3" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="#1D2347" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5" fill="#fff"/><path d="M15.5 15.5L21 21"/></svg>'
  };
  function icon(name, cls) { var e = svgEl(ICON[name]); if (cls) e.setAttribute('class', cls); e.setAttribute('aria-hidden', 'true'); return e; }
  function pieceIcon(type, color, cls) {
    var t = typeof type === 'number' ? TYPE_LETTER[type] : type;
    return svgEl('<svg class="pcicon ' + (color ? 'b' : 'w') + ' ' + (cls || '') + '" viewBox="0 0 45 45" aria-hidden="true"><use href="#pc-' + t + '"/></svg>');
  }
  function mascot(cls) {
    return svgEl('<svg class="mascot ' + (cls || '') + '" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="var(--sun)"/>' +
      '<svg x="5" y="4" width="54" height="54" viewBox="0 0 45 45" style="--pf:#FFF6E8;--ps:#1D2347;--pdc:#1D2347;--peye:#1D2347"><use href="#pc-n"/></svg>' +
      '<circle cx="25.6" cy="21.4" r="4.4" fill="#fff" stroke="#1D2347" stroke-width="1.6"/><circle cx="24.6" cy="21.8" r="2.1" fill="#1D2347"/>' +
      '<path d="M22.5 37.5c6 3 13 3 19.5-.5" stroke="#FF6A5C" stroke-width="4.5" fill="none" stroke-linecap="round"/></svg>');
  }
  function starsRow(n, total) {
    var w = h('span', { class: 'stars', 'aria-label': n + ' étoile' + (n > 1 ? 's' : '') + ' sur ' + (total || 3) });
    for (var i = 0; i < (total || 3); i++) w.appendChild(icon(i < n ? 'star' : 'starOff'));
    return w;
  }

  /* ---------- Sons (synthétisés, aucun fichier) ---------- */
  var Sound = {
    ctx: null,
    init: function () {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    ok: function () { return this.ctx && Store.d.settings.sound; },
    tone: function (f, dur, type, vol, when) {
      if (!this.ok()) return;
      var c = this.ctx, t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    knock: function (freq, vol, dur) {
      if (!this.ok()) return;
      var c = this.ctx, t = c.currentTime, len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
    },
    move: function () { this.knock(1500, 0.9, 0.06); },
    capture: function () { this.knock(700, 1.2, 0.1); this.knock(1800, 0.5, 0.05); },
    check: function () { this.tone(660, 0.12, 'triangle', 0.1); this.tone(880, 0.16, 'triangle', 0.09, 0.1); },
    good: function () { var s = this; [523, 659, 784].forEach(function (f, i) { s.tone(f, 0.2, 'triangle', 0.11, i * 0.08); }); },
    bad: function () { this.tone(240, 0.18, 'triangle', 0.1); this.tone(190, 0.22, 'triangle', 0.08, 0.12); },
    win: function () { var s = this; [523, 659, 784, 1046, 1318].forEach(function (f, i) { s.tone(f, 0.24, 'triangle', 0.1, i * 0.09); }); },
    click: function () { this.tone(900, 0.03, 'square', 0.03); }
  };

  /* ---------- Voix d'Hector : synthèse vocale du navigateur ---------- */
  var SPK_PIECE = { R: 'roi', D: 'dame', T: 'tour', F: 'fou', C: 'cavalier' };
  function spokenMove(tok) {
    var suffix = /#$/.test(tok) ? ', échec et mat' : /\+$/.test(tok) ? ', échec' : '';
    var core = tok.replace(/[+#?!]+$/, '');
    if (core === 'O-O-O') return 'grand roque' + suffix;
    if (core === 'O-O') return 'petit roque' + suffix;
    var m = core.match(/^([RDTFC])?([a-h]?[1-8]?)(x)?([a-h])([1-8])(?:=([DTFC]))?$/);
    if (!m) return tok;
    var out = m[1] ? SPK_PIECE[m[1]] + (m[3] ? ' prend ' : ' ') : (m[3] ? 'le pion prend ' : '');
    out += m[4] + ' ' + m[5];
    if (m[6]) out += ', promotion en ' + SPK_PIECE[m[6]];
    return out + suffix;
  }
  function toSpeech(text) {
    return String(text || '')
      .replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF]/gu, '')
      .replace(/(^|[\s(«\u00a0])\d+\.(\.\.)?\s?(?=O-O|[RDTFC]?[a-h]?[1-8]?x?[a-h][1-8])/g, '$1') // « 1.e4 » se lit « e 4 »
      .replace(/(^|[\s(«\u00a0])(O-O-O|O-O|[RDTFC]?[a-h]?[1-8]?x?[a-h][1-8](?:=[DTFC])?[+#]?)(?=$|[\s,.;:!?)»\u00a0])/g, function (all, pre, tok) { return pre + spokenMove(tok); })
      .replace(/\+\s?(\d+) XP/g, 'plus $1 points').replace(/\bXP\b/g, 'points')
      .replace(/\s+/g, ' ').trim();
  }
  var QUIET_RE = /réfléchit|regarde ton coup|vérifie ton coup|analyse ta partie|termine l'analyse|Regarde bien la solution/;
  var Voice = {
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined',
    voice: null, list: [], timer: 0, until: 0, waiters: [],
    /* Appelle cb quand la phrase en cours est finie (ou tout de suite si la voix est coupée), et au plus tôt après min ms. */
    wait: function (cb, min) {
      var self = this, t0 = Date.now(), done = false, timer = 0;
      function fire() {
        if (done) return; done = true; clearTimeout(timer);
        var k = self.waiters.indexOf(fire); if (k >= 0) self.waiters.splice(k, 1);
        setTimeout(cb, Math.max(0, (min || 0) - (Date.now() - t0)));
      }
      if (!this.supported || !Store.d.settings.voice || Date.now() >= this.until) { setTimeout(cb, min || 0); return; }
      this.waiters.push(fire);
      timer = setTimeout(fire, this.until - Date.now());
    },
    idle: function () { this.until = 0; this.waiters.slice().forEach(function (f) { f(); }); },
    pick: function () {
      if (!this.supported) return;
      var vs = [];
      try { vs = window.speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
      var fr = vs.filter(function (v) { return /^fr/i.test(v.lang); });
      var score = function (v) {
        var n = v.name || '', s = 0;
        if (/fr[-_]FR/i.test(v.lang)) s += 3; else if (/fr[-_]CH/i.test(v.lang)) s += 2;
        if (/natural|neural|online|premium|enhanced/i.test(n)) s += 6;
        if (/google/i.test(n)) s += 4;
        if (/am[ée]lie|thomas|audrey|aur[ée]lie|denise|henri|vivienne|remy|eloise|marie/i.test(n)) s += 2;
        return s;
      };
      fr.sort(function (a, b) { return score(b) - score(a); });
      this.list = fr;
      var want = typeof Store !== 'undefined' && Store.d.settings.voiceName;
      this.voice = (want && fr.filter(function (v) { return v.name === want; })[0]) || fr[0] || null;
    },
    speak: function (text, force) {
      if (!this.supported || (!force && !Store.d.settings.voice)) return;
      var t = toSpeech(text);
      if (!t) return;
      var self = this;
      try { window.speechSynthesis.cancel(); } catch (e) { /* rien */ }
      clearTimeout(this.timer);
      // durée estimée de la lecture, au cas où le navigateur ne signale pas la fin de la phrase
      var rate = { lente: 0.78, normale: 0.95, rapide: 1.12 }[Store.d.settings.voiceRate] || 0.95;
      this.until = Date.now() + 500 + Math.min(16000, t.length * 68 * 0.95 / rate);
      this.timer = setTimeout(function () {
        try {
          var u = new SpeechSynthesisUtterance(t);
          self.current = u;
          u.onend = u.onerror = function () { if (self.current === u) self.idle(); };
          if (!self.voice) self.pick();
          if (self.voice) { u.voice = self.voice; u.lang = self.voice.lang; } else u.lang = 'fr-FR';
          u.rate = rate; u.pitch = 1.05;
          window.speechSynthesis.speak(u);
        } catch (e) { /* voix indisponible */ }
      }, 80);
    },
    stop: function () { clearTimeout(this.timer); this.current = null; if (this.supported) { try { window.speechSynthesis.cancel(); } catch (e) { /* rien */ } } this.idle(); }
  };
  if (Voice.supported) { Voice.pick(); try { window.speechSynthesis.addEventListener('voiceschanged', function () { Voice.pick(); }); } catch (e) { /* rien */ } }
  function spokenText(el) {
    if (el.nodeType === 3) return el.textContent;
    if (el.nodeType !== 1 || el.hasAttribute('data-nospeak')) return '';
    var parts = Array.prototype.map.call(el.childNodes, spokenText);
    if (/^(P|B|SPAN|I|EM|STRONG|SMALL)$/.test(el.tagName)) return parts.join('').replace(/\s+/g, ' ');
    // entre deux paragraphes, une petite pause même si le premier n'a pas de ponctuation
    return parts.map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean).reduce(function (acc, t) {
      return acc ? acc + (/[.!?:…»]$/.test(acc) ? ' ' : '. ') + t : t;
    }, '');
  }

  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var box = h('div', { class: 'confetti', 'aria-hidden': 'true' }), cols = ['#FFC23D', '#FF6A5C', '#4A97FF', '#34B874', '#8E6AF0', '#FF7A2F'];
    for (var i = 0; i < 70; i++) {
      var e = h('i');
      e.style.left = (Math.random() * 100) + '%';
      e.style.background = cols[i % cols.length];
      e.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      e.style.animationDelay = (Math.random() * 0.3) + 's';
      e.style.setProperty('--dx', ((Math.random() - 0.5) * 200) + 'px');
      e.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
      box.appendChild(e);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 3400);
  }

  // les messages s'affichent l'un après l'autre, jamais les uns sur les autres
  var toastQ = [], toastBusy = false;
  function toast(text, ico) {
    if (toastQ.some(function (x) { return x[0] === text; })) return;
    toastQ.push([text, ico]);
    if (!toastBusy) nextToast();
  }
  function nextToast() {
    var x = toastQ.shift();
    if (!x) { toastBusy = false; return; }
    toastBusy = true;
    var t = h('div', { class: 'toast', role: 'status' }, x[1] ? h('span', { class: 'toast-ico' }, x[1]) : null, h('span', { text: x[0] }));
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); nextToast(); }, 2900);
  }

  function modal(content, opts) {
    opts = opts || {};
    if (opts.speak) Voice.speak(opts.speak);
    var back = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' });
    var box = h('div', { class: 'modal card' }, content);
    back.appendChild(box);
    if (opts.dismiss) back.addEventListener('click', function (e) { if (e.target === back) close(); });
    document.body.appendChild(back);
    function close() { back.remove(); }
    var f = box.querySelector('button, input'); if (f) setTimeout(function () { f.focus(); }, 50);
    return { close: close, box: box };
  }

  /* =====================================================================
     Profil et sauvegarde
     ===================================================================== */
  var KEY = 'echec-et-malin-v1';
  function defaultProfile() {
    return {
      v: 1, name: '', avatar: '🦊', created: Date.now(), updatedAt: 0, xp: 0,
      lessons: {}, puzzles: {}, bank: {}, bankSeen: {}, recentPz: [], prating: 500, pcount: 0, mistakes: [], ai: { wins: {}, played: 0, draws: 0, losses: 0 }, games: [], badges: {},
      stats: { questions: 0, hints: 0, analyses: 0, mates: 0, puzzles: 0, lessons: 0, takebacks: 0, corrections: 0, mastered: 0 },
      streak: { last: '', count: 0 }, daily: { date: '', key: '', done: false },
      settings: { sound: true, voice: true, voiceRate: 'normale', voiceName: '', coach: true, reflect: true, theme: 'bois', unlockAll: false }
    };
  }
  function merge(base, over) {
    if (!over || typeof over !== 'object') return base;
    for (var k in over) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], over[k]);
      else base[k] = over[k];
    }
    return base;
  }
  /* Plusieurs joueurs sur le même appareil. Le premier joueur (p0) garde l'ancienne clé de sauvegarde : rien n'est perdu à la mise à jour. */
  var IDX = 'echec-et-malin-joueurs', MAX_PLAYERS = 8;
  var Players = {
    cur: 'p0', ids: ['p0'],
    key: function (id) { return id === 'p0' ? KEY : KEY + '-' + id; },
    init: function () {
      try {
        var x = JSON.parse(localStorage.getItem(IDX) || 'null');
        if (x && Array.isArray(x.ids) && x.ids.length) { this.ids = x.ids.filter(function (i) { return typeof i === 'string'; }); this.cur = this.ids.indexOf(x.cur) >= 0 ? x.cur : this.ids[0]; }
      } catch (e) { /* un seul joueur */ }
    },
    saveIndex: function () { try { localStorage.setItem(IDX, JSON.stringify({ cur: this.cur, ids: this.ids })); } catch (e) { /* rien */ } },
    list: function () {
      var self = this;
      return this.ids.map(function (id) {
        var d = null;
        try { d = JSON.parse(localStorage.getItem(self.key(id)) || 'null'); } catch (e) { d = null; }
        return { id: id, name: (d && d.name) || 'Nouveau joueur', avatar: (d && d.avatar) || '🦊', xp: (d && d.xp) || 0, fresh: !(d && d.name) };
      });
    },
    // changer de joueur en cours de route : on recharge la page pour repartir d'un état propre
    use: function (id) {
      if (this.ids.indexOf(id) < 0) return;
      this.cur = id; this.saveIndex();
      try { sessionStorage.setItem('eem-joueur-choisi', '1'); } catch (e) { /* rien */ }
      location.reload();
    },
    add: function () {
      if (this.ids.length >= MAX_PLAYERS) return null;
      var id = 'p' + Date.now().toString(36);
      this.ids.push(id);
      return id;
    },
    remove: function (id) {
      if (this.ids.length < 2) return;
      try { localStorage.removeItem(this.key(id)); } catch (e) { /* rien */ }
      this.ids = this.ids.filter(function (i) { return i !== id; });
      if (this.cur === id) this.cur = this.ids[0];
      this.saveIndex();
    },
    picked: function () { try { return sessionStorage.getItem('eem-joueur-choisi') === '1'; } catch (e) { return false; } }
  };
  var Store = {
    d: defaultProfile(),
    load: function () {
      var d = null;
      try { var raw = localStorage.getItem(Players.key(Players.cur)); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
      this.d = merge(defaultProfile(), d || {});
    },
    save: function () {
      this.d.updatedAt = Date.now();
      try { localStorage.setItem(Players.key(Players.cur), JSON.stringify(this.d)); } catch (e) { /* stockage indisponible */ }
      Cloud.push();
    }
  };
  /* Sauvegarde en ligne (si la page tourne dans claude.ai) : la progression suit l'enfant d'un appareil à l'autre. */
  var Cloud = {
    ref: null, writing: false, pending: false, timer: 0,
    init: function () {
      var self = this;
      if (!window.claude || typeof window.claude.use !== 'function' || Players.cur !== 'p0') return;
      Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
        var db = r[0], user = r[1];
        if (!db || !user) return null;
        return user.id().then(function (id) {
          if (!id) return null;
          self.ref = db.doc('data/users/' + id + '/progress');
          return self.ref.get();
        });
      }).then(function (snap) {
        if (!snap) return;
        var data = snap.exists ? snap.data() : null;
        var remote = null;
        try { remote = data && data.json ? JSON.parse(data.json) : null; } catch (e) { remote = null; }
        if (remote && (remote.updatedAt || 0) > (Store.d.updatedAt || 0)) {
          Store.d = merge(defaultProfile(), remote);
          try { localStorage.setItem(Players.key('p0'), JSON.stringify(Store.d)); } catch (e) { /* rien */ }
          App.externalUpdate();
        } else if (Store.d.updatedAt && (!remote || (remote.updatedAt || 0) < Store.d.updatedAt)) self.push();
      }).catch(function () { self.ref = null; });
    },
    push: function () {
      if (!this.ref) return;
      var self = this;
      clearTimeout(this.timer);
      this.timer = setTimeout(function () { self.flush(); }, 2500);
    },
    flush: function () {
      var self = this;
      if (!this.ref) return;
      if (this.writing) { this.pending = true; return; }
      this.writing = true;
      this.ref.set({ json: JSON.stringify(Store.d), updatedAt: Store.d.updatedAt }).catch(function (e) {
        if (e && e.code === 'invalid_argument') self.ref = null;
      }).then(function () {
        self.writing = false;
        if (self.pending) { self.pending = false; self.flush(); }
      });
    }
  };

  /* ---------- Rangs, XP, badges ---------- */
  var THEMES = [
    { id: 'bois', name: 'Bois', light: '#EED8B0', dark: '#B88A5A', rank: 0 },
    { id: 'glacier', name: 'Glacier', light: '#E4F0FA', dark: '#7FA6C8', rank: 1 },
    { id: 'jungle', name: 'Jungle', light: '#E9F2CC', dark: '#78A562', rank: 2 },
    { id: 'bonbon', name: 'Bonbon', light: '#FFE4EE', dark: '#E08AAE', rank: 3 },
    { id: 'nuit', name: 'Nuit étoilée', light: '#CFD2F6', dark: '#5D61AE', rank: 4 },
    { id: 'volcan', name: 'Volcan', light: '#FFE1C4', dark: '#D4603E', rank: 5 }
  ];
  function rankIndex(xp) { var r = 0; K.ranks.forEach(function (x, i) { if (xp >= x.xp) r = i; }); return r; }
  function applyTheme() {
    var t = THEMES.filter(function (x) { return x.id === Store.d.settings.theme; })[0] || THEMES[0];
    var s = document.documentElement.style;
    s.setProperty('--sq-light', t.light); s.setProperty('--sq-dark', t.dark);
    s.setProperty('--coord-light', t.dark); s.setProperty('--coord-dark', t.light);
  }
  var pendingRewards = [];
  function addXP(n) {
    var before = rankIndex(Store.d.xp);
    Store.d.xp += n;
    var after = rankIndex(Store.d.xp);
    if (after > before) pendingRewards.push({ type: 'rank', rank: after });
  }
  function award(id) {
    if (Store.d.badges[id]) return false;
    Store.d.badges[id] = today();
    var b = K.badges.filter(function (x) { return x.id === id; })[0];
    if (b) pendingRewards.push({ type: 'badge', badge: b });
    return true;
  }
  function badgeIcon(b) {
    if (b.icon === 'retry') { var ri = icon('retry'); ri.style.color = '#1D2347'; return ri; }
    if (b.icon === 'star') return icon('star');
    if (b.icon === 'think') return icon('think');
    if (b.icon === 'search') return icon('search');
    if (b.icon === 'flame') return icon('flame');
    return pieceIcon(b.icon, 0);
  }
  function rewardsNodes() {
    var out = pendingRewards.map(function (r) {
      if (r.type === 'badge') return h('div', { class: 'newbadge' }, h('div', { class: 'medal' }, badgeIcon(r.badge)), h('div', null, h('b', { text: 'Nouveau badge : ' + r.badge.name }), h('div', { class: 'muted', text: r.badge.desc })));
      var rk = K.ranks[r.rank], th = THEMES.filter(function (t) { return t.rank === r.rank; })[0];
      return h('div', { class: 'newbadge' }, h('div', { class: 'medal' }, pieceIcon(rk.piece, 0)), h('div', null, h('b', { text: 'Tu deviens ' + rk.name + ' !' }), th ? h('div', { class: 'muted', text: 'Nouvel échiquier débloqué : ' + th.name }) : null));
    });
    pendingRewards = [];
    return out;
  }
  function flushRewardsAsToasts() {
    pendingRewards.forEach(function (r, i) {
      setTimeout(function () {
        if (r.type === 'badge') toast('Nouveau badge : ' + r.badge.name, badgeIcon(r.badge));
        else toast('Tu deviens ' + K.ranks[r.rank].name + ' !', pieceIcon(K.ranks[r.rank].piece, 0));
      }, i * 1500);
    });
    pendingRewards = [];
  }
  function touchStreak() {
    var s = Store.d.streak, t = today();
    if (s.last === t) return;
    s.count = s.last === yesterday() ? s.count + 1 : 1;
    s.last = t;
    if (s.count >= 3) award('serie-3');
    Store.save();
  }

  /* ---------- Déblocages ---------- */
  function allLessons() {
    var out = [];
    K.worlds.forEach(function (w) { w.lessons.forEach(function (l, i) { out.push({ w: w, l: l, i: i }); }); });
    return out;
  }
  function lessonDone(id) { return !!Store.d.lessons[id]; }
  function worldDoneCount(w) { return w.lessons.filter(function (l) { return lessonDone(l.id); }).length; }
  function worldUnlocked(wi) {
    if (Store.d.settings.unlockAll || wi === 0) return true;
    var prev = K.worlds[wi - 1];
    return worldDoneCount(prev) >= Math.min(2, prev.lessons.length);
  }
  function lessonUnlocked(wi, li) {
    if (Store.d.settings.unlockAll) return true;
    if (!worldUnlocked(wi)) return false;
    return li === 0 || lessonDone(K.worlds[wi].lessons[li - 1].id);
  }
  function nextLesson() {
    var all = allLessons();
    for (var i = 0; i < all.length; i++) {
      var wi = K.worlds.indexOf(all[i].w);
      if (!lessonDone(all[i].l.id) && lessonUnlocked(wi, all[i].i)) return all[i];
    }
    return null;
  }
  function puzzleKey(setId, i) { return setId + '#' + i; }
  function setSolvedCount(set) { var n = 0; set.puzzles.forEach(function (p, i) { if (Store.d.puzzles[puzzleKey(set.id, i)]) n++; }); return n; }
  function setUnlocked(si) {
    if (Store.d.settings.unlockAll || si === 0) return true;
    var req = { meilleur: ['mat1', 3], mat2: ['mat1', 5], mat3: ['mat2', 4] }[K.puzzleSets[si].id];
    if (!req) return true;
    var s = K.puzzleSets.filter(function (x) { return x.id === req[0]; })[0];
    return setSolvedCount(s) >= req[1];
  }
  function setLockText(si) {
    var req = { meilleur: ['Mat en 1', 3], mat2: ['Mat en 1', 5], mat3: ['Mat en 2', 4] }[K.puzzleSets[si].id];
    return req ? 'Réussis ' + req[1] + ' défis « ' + req[0] + ' » pour ouvrir.' : '';
  }
  function levelUnlocked(id) {
    if (Store.d.settings.unlockAll || id === 1) return true;
    return (Store.d.ai.wins[id - 1] || 0) > 0;
  }
  function solvedCount() { return Object.keys(Store.d.puzzles).length + Object.keys(Store.d.bank || {}).length; }
  function checkPuzzleBadges() {
    var n = solvedCount();
    if (n >= 10) award('defis-10');
    if (n >= 25) award('defis-25');
    if (n >= 100) award('defis-100');
    if ((Store.d.prating || 0) >= 900) award('niveau-900');
  }
  function themeOpen(t) {
    var th = PZT[t];
    return Store.d.settings.unlockAll || !th || !th.min || (Store.d.prating || 500) >= th.min;
  }
  function pushRecent(id) {
    var r = Store.d.recentPz || (Store.d.recentPz = []);
    var i = r.indexOf(id); if (i >= 0) r.splice(i, 1);
    r.push(id); if (r.length > 20) r.shift();
  }
  function pickBankPuzzle(theme) {
    var d = Store.d, rating = d.prating || 500, recent = d.recentPz || [];
    var pool = BANK.filter(function (p) { return theme ? p.theme === theme : themeOpen(p.theme); });
    if (!pool.length) return null;
    var fresh = pool.filter(function (p) { return !d.bankSeen[p.id]; });
    if (!fresh.length) fresh = pool.filter(function (p) { return (d.bank[p.id] || 0) < 3 && recent.indexOf(p.id) < 0; });
    if (!fresh.length) fresh = pool.filter(function (p) { return recent.indexOf(p.id) < 0; });
    if (!fresh.length) fresh = pool;
    var target = rating + 40;
    fresh.sort(function (a, b) { return Math.abs(a.rating - target) - Math.abs(b.rating - target); });
    var top = fresh.slice(0, Math.min(6, fresh.length));
    return top[Math.floor(Math.random() * top.length)];
  }
  function updateRating(pz, result) {
    var d = Store.d, kr = d.prating || 500, E = 1 / (1 + Math.pow(10, (pz.rating - kr) / 400));
    var Kf = (d.pcount || 0) < 20 ? 48 : 32;
    var nr = Math.round(clamp(kr + Kf * (result - E), 250, 2200));
    d.prating = nr; d.pcount = (d.pcount || 0) + 1;
    return nr - kr;
  }
  function dailyPuzzle() {
    if (!BANK.length) return null;
    var d = Store.d.daily, t = today();
    if (d.date !== t || !/^bank:/.test(d.key) || !BANK_BY_ID[d.key.slice(5)]) {
      var r = Store.d.prating || 500;
      var cands = BANK.filter(function (p) { return !Store.d.bankSeen[p.id] && themeOpen(p.theme) && Math.abs(p.rating - r) <= 150; });
      if (!cands.length) cands = BANK.filter(function (p) { return themeOpen(p.theme); });
      d.date = t; d.key = 'bank:' + cands[hash(t + ':' + Store.d.created) % cands.length].id; d.done = false;
      Store.save();
    }
    var pz = BANK_BY_ID[d.key.slice(5)];
    return pz ? { pz: pz, done: d.done } : null;
  }

  /* ---------- Mes erreurs : révisions espacées ---------- */
  function dayNum() { var x = new Date(); return Math.floor((x.getTime() - x.getTimezoneOffset() * 60000) / 864e5); }
  function mistakesActive() { return (Store.d.mistakes || []).filter(function (m) { return !m.done; }); }
  function mistakesDue() {
    var n = dayNum(), all = Store.d.settings.unlockAll;
    return mistakesActive().filter(function (m) { return all || m.due <= n; });
  }
  function harvestMistakes(g, items) {
    var d = Store.d, kid = g.color === 'b' ? 1 : 0, added = 0;
    d.mistakes = d.mistakes || [];
    items.forEach(function (it, k) {
      if (it.color !== kid || (it.cls !== 'gaffe' && it.cls !== 'erreur') || !it.fen || !it.best) return;
      var key = it.fen.split(' ').slice(0, 4).join(' ');
      if (d.mistakes.some(function (m) { return m.key === key; })) return;
      d.mistakes.push({
        id: 'e' + Date.now().toString(36) + k, key: key, fen: it.fen, best: it.best, bestSan: it.bestSan,
        played: it.uci, playedSan: it.san, why: it.why || (it.msgs || [])[0] || '', idea: it.idea || '', question: it.question || 0,
        theme: it.theme || '', game: g.id, level: g.level, moveNo: Math.ceil((it.ply + 1) / 2), created: today(), due: dayNum(), box: 0
      });
      added++;
    });
    // garder une liste raisonnable : 40 erreurs en cours au maximum
    var act = mistakesActive();
    while (act.length > 40) { var old = act.shift(); d.mistakes.splice(d.mistakes.indexOf(old), 1); }
    if (d.mistakes.length > 120) d.mistakes = d.mistakes.filter(function (m) { return !m.done; }).concat(d.mistakes.filter(function (m) { return m.done; }).slice(-40));
    return added;
  }
  var REVIEW_DAYS = [1, 3, 7];
  function reviewMistake(m, outcome) {
    var d = Store.d, n = dayNum();
    m.tries = (m.tries || 0) + 1;
    if (outcome === 'clean') {
      if (!m.fixed) { m.fixed = 1; d.stats.corrections = (d.stats.corrections || 0) + 1; if (d.stats.corrections >= 5) award('corrige-5'); }
      m.box = (m.box || 0) + 1;
      if (m.box > REVIEW_DAYS.length) { m.done = today(); d.stats.mastered = (d.stats.mastered || 0) + 1; return 'Tu la maîtrises : elle quitte ta liste !'; }
      var days = REVIEW_DAYS[m.box - 1];
      m.due = n + days;
      return days === 1 ? 'On la revoit demain.' : days === 7 ? 'On la revoit dans une semaine.' : 'On la revoit dans ' + days + ' jours.';
    }
    if (outcome === 'shown') m.box = 0;
    m.due = n + 1;
    return 'On la revoit demain.';
  }
  function nextDueText() {
    var act = mistakesActive(), n = dayNum();
    if (!act.length) return '';
    var min = Math.min.apply(null, act.map(function (m) { return m.due; })), k = min - n;
    return k <= 0 ? 'aujourd\'hui' : k === 1 ? 'demain' : 'dans ' + k + ' jours';
  }

  /* =====================================================================
     Moteur dans un Web Worker (repli : exécution directe)
     ===================================================================== */
  var Engine = {
    url: null, worker: null, bg: null, seq: 0, pending: {}, ok: false,
    spawn: function (kind) {
      var self = this, w = new Worker(this.url);
      w.onmessage = function (e) {
        var d = e.data;
        if (d.pong) { if (kind === 'main') self.ok = true; return; }
        var p = self.pending[d.id]; if (!p) return;
        if (d.progress != null) { if (p.onProgress) p.onProgress(d.progress); return; }
        delete self.pending[d.id];
        if (d.error) p.reject(new Error(d.error)); else p.resolve(d.result);
      };
      w.postMessage({ ping: 1 });
      return w;
    },
    init: function () {
      var self = this;
      try {
        var src = document.getElementById('core-src').textContent +
          '\nself.onmessage=function(e){var d=e.data;if(d.ping){self.postMessage({pong:1});return;}try{var r=ChessCore.runTask(d.task,function(p){self.postMessage({id:d.id,progress:p});});self.postMessage({id:d.id,result:r});}catch(err){self.postMessage({id:d.id,error:String(err&&err.message||err)});}};';
        this.url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        this.worker = this.spawn('main');
        this.worker.onerror = function () { self.fail(); };
        setTimeout(function () { if (!self.ok) self.fail(); }, 2500);
      } catch (e) { this.worker = null; }
    },
    fail: function () {
      if (!this.worker) return;
      try { this.worker.terminate(); } catch (e) { /* rien */ }
      this.worker = null; this.ok = false;
      this.killBg();
      for (var id in this.pending) { var p = this.pending[id]; if (p.kind === 'main') { delete this.pending[id]; this.direct(p.task, p); } }
    },
    killBg: function () {
      if (this.bg) { try { this.bg.terminate(); } catch (e) { /* rien */ } }
      this.bg = null;
      for (var id in this.pending) { var p = this.pending[id]; if (p.kind === 'bg') { delete this.pending[id]; p.reject(new Error('arrière-plan indisponible')); } }
    },
    direct: function (task, p) {
      setTimeout(function () {
        try { p.resolve(C.runTask(task, p.onProgress)); } catch (e) { p.reject(e); }
      }, 30);
    },
    run: function (task, onProgress) {
      var self = this;
      return new Promise(function (resolve, reject) {
        var p = { task: task, resolve: resolve, reject: reject, onProgress: onProgress, kind: 'main' };
        if (self.worker) { var id = ++self.seq; self.pending[id] = p; self.worker.postMessage({ id: id, task: task }); }
        else self.direct(task, p);
      });
    },
    /* Calcul long en arrière-plan (analyse des parties) : un second worker, pour ne pas ralentir le jeu. */
    runBg: function (task, onProgress) {
      var self = this;
      return new Promise(function (resolve, reject) {
        if (!self.worker || !self.ok || !self.url) { reject(new Error('arrière-plan indisponible')); return; }
        if (!self.bg) {
          try { self.bg = self.spawn('bg'); self.bg.onerror = function () { self.killBg(); }; }
          catch (e) { reject(e); return; }
        }
        var id = ++self.seq;
        self.pending[id] = { task: task, resolve: resolve, reject: reject, onProgress: onProgress, kind: 'bg' };
        self.bg.postMessage({ id: id, task: task });
      });
    }
  };

  /* ---------- Analyse des parties (au premier plan ou en arrière-plan) ---------- */
  var ANALYSIS_V = 2;
  function findGame(id) { return Store.d.games.filter(function (x) { return x.id === id; })[0]; }
  var Analysis = {
    pending: {}, listeners: {},
    ready: function (g) { return !!(g && g.analysis && g.analysisV === ANALYSIS_V); },
    start: function (gid, foreground) {
      if (this.pending[gid]) return this.pending[gid];
      var g = findGame(gid); if (!g) return Promise.reject(new Error('partie introuvable'));
      var self = this;
      var task = { type: 'analyzeGame', fen: C.START, moves: g.moves, side: g.color === 'b' ? 1 : 0, opts: { depth: 4, time: 350 } };
      var prog = function (pr) { (self.listeners[gid] || []).forEach(function (fn) { fn(pr); }); };
      var pr = (foreground ? Engine.run(task, prog) : Engine.runBg(task, prog)).then(function (res) {
        delete self.pending[gid];
        var g2 = findGame(gid);
        if (!g2) return { res: res, harvested: 0 };
        g2.analysis = res; g2.analysisV = ANALYSIS_V;
        var n = harvestMistakes(g2, res);
        Store.save();
        return { res: res, harvested: n };
      }, function (e) { delete self.pending[gid]; throw e; });
      this.pending[gid] = pr;
      return pr;
    },
    listen: function (gid, fn) { (this.listeners[gid] = this.listeners[gid] || []).push(fn); },
    unlisten: function (gid, fn) { var l = this.listeners[gid] || []; var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); },
    /* Au démarrage : analyser les dernières parties qui ne l'ont pas encore été, pour remplir « Mes erreurs ». */
    backfill: function () {
      var self = this;
      var todo = Store.d.games.filter(function (g) { return !self.ready(g); }).slice(0, 5).map(function (g) { return g.id; });
      (function next() {
        var id = todo.shift(); if (!id) return;
        self.start(id, false).then(function () { setTimeout(next, 500); }, function () { /* pas d'arrière-plan : on attend que l'enfant ouvre l'analyse */ });
      })();
    }
  };

  /* =====================================================================
     Échiquier
     ===================================================================== */
  var ARROW_COL = { g: '#14A867', r: '#E2343A', b: '#3A74F0', o: '#FF8A1F', y: '#E9B200', p: '#9B4DE0', green: '#14A867', red: '#E2343A', orange: '#FF8A1F', blue: '#3A74F0' };

  function Board(opts) {
    opts = opts || {};
    var self = this;
    this.orient = 0;
    this.el = h('div', { class: 'board', role: 'grid', 'aria-label': 'Échiquier' });
    this.sqWrap = h('div', { class: 'squares' });
    this.piecesEl = h('div', { class: 'pieces' });
    this.arrowsEl = svgEl('<svg class="arrows" viewBox="0 0 800 800" aria-hidden="true"></svg>');
    this.el.appendChild(this.sqWrap); this.el.appendChild(this.piecesEl); this.el.appendChild(this.arrowsEl);
    this.sqEls = {};
    this.pieceEls = {};
    this.pos = null;
    this.interactive = null; // {color, onMove(m)}
    this.selectFn = null;
    this.selected = -1;
    this.targets = [];
    this.marks = {};
    this.buildSquares();
    this.el.addEventListener('pointerdown', function (e) { self.down(e); });
    this.el.addEventListener('pointermove', function (e) { self.moveP(e); });
    this.el.addEventListener('pointerup', function (e) { self.up(e); });
    this.el.addEventListener('pointercancel', function () { self.cancelDrag(); });
  }
  var B = Board.prototype;
  B.cell = function (s) { var f = s & 7, r = s >> 4; return this.orient ? { c: 7 - f, r: r } : { c: f, r: 7 - r }; };
  B.buildSquares = function () {
    this.sqWrap.innerHTML = ''; this.sqEls = {};
    for (var row = 0; row < 8; row++) for (var col = 0; col < 8; col++) {
      var f = this.orient ? 7 - col : col, r = this.orient ? row : 7 - row, s = r * 16 + f;
      var e = h('div', { class: 'sq ' + (((f + r) & 1) ? 'l' : 'd'), 'data-sq': s, role: 'gridcell', 'aria-label': sqn(s) });
      if (row === 7) e.appendChild(h('span', { class: 'co f', text: 'abcdefgh'[f] }));
      if (col === 0) e.appendChild(h('span', { class: 'co r', text: String(r + 1) }));
      this.sqWrap.appendChild(e);
      this.sqEls[s] = e;
    }
  };
  B.setOrient = function (o) {
    if (o === this.orient) return;
    this.orient = o; this.buildSquares();
    for (var s in this.pieceEls) this.placeEl(this.pieceEls[s], +s);
    this.applyMarks(); this.drawArrows();
  };
  B.placeEl = function (el, s) { var c = this.cell(s); el.style.transform = 'translate(' + (c.c * 100) + '%,' + (c.r * 100) + '%)'; };
  B.makePiece = function (code) {
    var el = h('div', { class: 'pc ' + (code >> 3 ? 'b' : 'w') });
    el.appendChild(svgEl('<svg viewBox="0 0 45 45" aria-hidden="true"><use href="#pc-' + TYPE_LETTER[code & 7] + '"/></svg>'));
    el._code = code;
    return el;
  };
  /* Affiche une position en animant les pièces qui bougent. */
  B.setPos = function (pos, o) {
    o = o || {};
    var anim = o.animate !== false, self = this;
    this.pos = pos;
    var want = {}, s;
    for (s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (pos.b[s]) want[s] = pos.b[s]; }
    var keep = {}, removed = [], added = [];
    for (s in this.pieceEls) { s = +s; if (want[s] === this.pieceEls[s]._code) keep[s] = this.pieceEls[s]; else removed.push(s); }
    for (s in want) { s = +s; if (!keep[s]) added.push(s); }
    var next = {};
    for (s in keep) next[s] = keep[s];
    // apparier les pièces disparues et apparues
    var mv = o.move ? { from: o.move & 127, to: (o.move >> 7) & 127 } : null;
    var used = {};
    added.forEach(function (a) {
      var best = -1, bd = 99;
      removed.forEach(function (r) {
        if (used[r]) return;
        var el = self.pieceEls[r], ok = el._code === want[a];
        if (!ok && mv && r === mv.from && a === mv.to) ok = true; // promotion
        if (!ok) return;
        var d = Math.abs((r & 7) - (a & 7)) + Math.abs((r >> 4) - (a >> 4));
        if (mv && r === mv.from && a === mv.to) d = -1;
        if (d < bd) { bd = d; best = r; }
      });
      if (best >= 0 && anim) {
        used[best] = 1;
        var el = self.pieceEls[best];
        if (el._code !== want[a]) { var ne = self.makePiece(want[a]); ne.style.transform = el.style.transform; self.piecesEl.replaceChild(ne, el); el = ne; void el.offsetWidth; }
        el.classList.remove('drag');
        self.placeEl(el, a);
        next[a] = el;
      } else {
        var e2 = self.makePiece(want[a]);
        self.placeEl(e2, a);
        if (anim) { e2.classList.add('fade'); self.piecesEl.appendChild(e2); void e2.offsetWidth; e2.classList.remove('fade'); }
        else self.piecesEl.appendChild(e2);
        next[a] = e2;
      }
    });
    removed.forEach(function (r) {
      if (used[r]) return;
      var el = self.pieceEls[r];
      if (anim) { el.style.zIndex = 0; el.classList.add('fade'); setTimeout(function () { el.remove(); }, 260); } else el.remove();
    });
    this.pieceEls = next;
    // dernier coup et échec
    this.marks.last = o.move ? [o.move & 127, (o.move >> 7) & 127] : (o.keepLast ? this.marks.last : []);
    this.marks.check = (!o.noCheck && pos.kings[pos.turn] >= 0 && pos.inCheck()) ? [pos.kings[pos.turn]] : [];
    this.deselect();
    this.applyMarks();
  };
  B.setMarks = function (name, list) { this.marks[name] = (list || []).map(function (x) { return typeof x === 'string' ? sq(x) : x; }); this.applyMarks(); };
  B.clearMarks = function () { var keep = { last: this.marks.last, check: this.marks.check }; this.marks = keep; this.applyMarks(); };
  B.applyMarks = function () {
    var cls = { last: 'last', check: 'check', sel: 'sel', gold: 'hl-gold', red: 'hl-red', green: 'hl-green', blue: 'hl-blue', pulse: 'pulse', found: 'found', reach: 'reach' };
    for (var s in this.sqEls) {
      var e = this.sqEls[s];
      for (var k in cls) e.classList.remove(cls[k]);
      var d = e.querySelector('.dot, .ring'); if (d) d.remove();
    }
    for (var name in this.marks) {
      var c = cls[name]; if (!c) continue;
      var list = this.marks[name] || [];
      for (var i = 0; i < list.length; i++) if (this.sqEls[list[i]]) this.sqEls[list[i]].classList.add(c);
    }
    var self = this;
    (this.marks.reach || []).forEach(function (s) { if (self.sqEls[s]) self.sqEls[s].appendChild(h('span', { class: 'dot' })); });
    this.targets.forEach(function (m) {
      var to = (m >> 7) & 127, e = self.sqEls[to];
      if (e && !e.querySelector('.dot, .ring')) e.appendChild(h('span', { class: self.pos && self.pos.b[to] ? 'ring' : 'dot' }));
    });
  };
  B.flash = function (s, cls) { var e = this.sqEls[typeof s === 'string' ? sq(s) : s]; if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); setTimeout(function () { e.classList.remove(cls); }, 700); };
  B.setArrows = function (list) { this.arrows = (list || []).map(function (a) { return Array.isArray(a) ? { from: sq(a[0]), to: sq(a[1]), color: a[2] || 'g', label: a[3] } : { from: typeof a.from === 'string' ? sq(a.from) : a.from, to: typeof a.to === 'string' ? sq(a.to) : a.to, color: a.color || 'g', label: a.label }; }); this.drawArrows(); };
  B.drawArrows = function () {
    var svg = this.arrowsEl, self = this, out = '';
    (this.arrows || []).forEach(function (a) {
      var p1 = self.cell(a.from), p2 = self.cell(a.to);
      var x1 = p1.c * 100 + 50, y1 = p1.r * 100 + 50, x2 = p2.c * 100 + 50, y2 = p2.r * 100 + 50;
      var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy); if (!len) return;
      var ux = dx / len, uy = dy / len, head = 42, wid = 23;
      var sx = x1 + ux * 22, sy = y1 + uy * 22, ex = x2 - ux * head, ey = y2 - uy * head;
      var col = ARROW_COL[a.color] || a.color;
      out += '<g opacity=".86"><line x1="' + sx + '" y1="' + sy + '" x2="' + ex + '" y2="' + ey + '" stroke="' + col + '" stroke-width="' + wid + '" stroke-linecap="round"/>' +
        '<polygon points="' + (x2 - ux * 8) + ',' + (y2 - uy * 8) + ' ' + (ex - uy * 30) + ',' + (ey + ux * 30) + ' ' + (ex + uy * 30) + ',' + (ey - ux * 30) + '" fill="' + col + '"/></g>';
      if (a.label) {
        var mx = (sx + ex) / 2, my = (sy + ey) / 2;
        out += '<circle cx="' + mx + '" cy="' + my + '" r="27" fill="' + col + '" stroke="#fff" stroke-width="5"/><text class="lbl" x="' + mx + '" y="' + (my + 12) + '" text-anchor="middle" fill="#fff">' + a.label + '</text>';
      }
    });
    svg.innerHTML = out;
  };
  B.enable = function (color, onMove) { this.interactive = { color: color, onMove: onMove }; this.selectFn = null; };
  B.disable = function () { this.interactive = null; this.deselect(); };
  B.selectMode = function (fn) { this.selectFn = fn; this.interactive = null; this.deselect(); };
  B.sqAt = function (e) {
    var r = this.el.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * 8), row = Math.floor((e.clientY - r.top) / r.height * 8);
    if (c < 0 || c > 7 || row < 0 || row > 7) return -1;
    var f = this.orient ? 7 - c : c, rk = this.orient ? row : 7 - row;
    return rk * 16 + f;
  };
  B.select = function (s) {
    this.selected = s;
    var legal = this.pos.legalMoves();
    this.targets = legal.filter(function (m) { return (m & 127) === s; });
    this.marks.sel = [s];
    this.applyMarks();
  };
  B.deselect = function () { this.selected = -1; this.targets = []; this.marks.sel = []; if (this.sqEls) this.applyMarks(); };
  B.down = function (e) {
    Sound.init();
    var s = this.sqAt(e); if (s < 0) return;
    if (this.selectFn) { this.selectFn(s); return; }
    if (!this.interactive || !this.pos) return;
    var p = this.pos.b[s];
    if (this.selected >= 0 && this.targets.some(function (m) { return ((m >> 7) & 127) === s; })) { this.tryMove(this.selected, s); return; }
    if (p && (p >> 3) === this.interactive.color && (p >> 3) === this.pos.turn) {
      if (this.selected === s) { this.deselect(); return; }
      this.select(s);
      this.drag = { s: s, x: e.clientX, y: e.clientY, el: this.pieceEls[s], on: false, id: e.pointerId };
      try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    } else this.deselect();
  };
  B.moveP = function (e) {
    var d = this.drag; if (!d || !d.el) return;
    if (!d.on && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 8) return;
    d.on = true;
    var r = this.el.getBoundingClientRect(), size = r.width / 8;
    d.el.classList.add('drag');
    d.el.style.transform = 'translate(' + (e.clientX - r.left - size / 2) + 'px,' + (e.clientY - r.top - size / 2) + 'px)';
  };
  B.up = function (e) {
    var d = this.drag; this.drag = null;
    if (!d || !d.on) return;
    var s = this.sqAt(e);
    if (s >= 0 && s !== d.s && this.targets.some(function (m) { return ((m >> 7) & 127) === s; })) this.tryMove(d.s, s);
    else { d.el.classList.remove('drag'); this.placeEl(d.el, d.s); }
  };
  B.cancelDrag = function () { var d = this.drag; this.drag = null; if (d && d.el) { d.el.classList.remove('drag'); this.placeEl(d.el, d.s); } };
  B.tryMove = function (from, to) {
    var self = this, cands = this.targets.filter(function (m) { return (m & 127) === from && ((m >> 7) & 127) === to; });
    if (!cands.length || !this.interactive) return;
    var cb = this.interactive.onMove;
    if (cands.length > 1) {
      // promotion : choisir la pièce
      var color = this.pos.turn, el = this.pieceEls[from];
      if (el) { el.classList.remove('drag'); this.placeEl(el, from); }
      var m = modal([h('h2', { text: 'Ton pion devient...' }), h('div', { class: 'promo' }, [5, 4, 3, 2].map(function (t) {
        return h('button', { 'aria-label': C.NAME[t], onclick: function () { m.close(); var mv = cands.filter(function (x) { return ((x >> 14) & 7) === t; })[0]; self.deselect(); cb(mv); } }, pieceIcon(t, color));
      }))]);
      return;
    }
    this.deselect();
    cb(cands[0]);
  };

  /* =====================================================================
     Application
     ===================================================================== */
  var root;
  var App = {
    screen: 'learn', params: {}, cleanup: null,
    go: function (screen, params) {
      if (this.cleanup) { try { this.cleanup(); } catch (e) { /* rien */ } this.cleanup = null; }
      Voice.stop();
      this.screen = screen; this.params = params || {};
      render();
      window.scrollTo(0, 0);
    },
    externalUpdate: function () {
      applyTheme();
      if (['learn', 'puzzles', 'play', 'trophies'].indexOf(this.screen) >= 0) render();
    }
  };

  function render() {
    root.innerHTML = '';
    var s = App.screen, p = App.params;
    if (s === 'learn') root.appendChild(tabScreen(learnScreen(), 'learn'));
    else if (s === 'puzzles') root.appendChild(tabScreen(puzzlesScreen(), 'puzzles'));
    else if (s === 'play') root.appendChild(tabScreen(playScreen(), 'play'));
    else if (s === 'trophies') root.appendChild(tabScreen(trophiesScreen(), 'trophies'));
    else if (s === 'lesson') root.appendChild(lessonScreen(p));
    else if (s === 'puzzle') root.appendChild(p.src === 'bank' ? bankPuzzleScreen(p) : p.src === 'erreurs' ? mistakeScreen(p) : puzzleScreen(p));
    else if (s === 'game') root.appendChild(gameScreen(p));
    else if (s === 'analysis') root.appendChild(analysisScreen(p));
    if (!Store.d.name && !App.onboarding) onboarding();
  }

  /* Auteur et licence */
  var AUTHOR = 'Dominique Berthold', YEAR = '2026', CONTACT = 'dom.berthold@gmail.com';
  var LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-nd/4.0/deed.fr';
  var COPYRIGHT = '© ' + YEAR + ' ' + AUTHOR;
  var RELEASE = typeof APP_RELEASE !== 'undefined' ? APP_RELEASE : { v: '?', date: '' };
  function about() {
    var m = modal([mascot(), h('h2', { text: 'À propos' }),
      h('p', { text: 'Échec et Malin, une application pour apprendre les échecs en s\'amusant.' }),
      h('p', { class: 'about-copy', text: COPYRIGHT }),
      h('p', null, 'Tu peux partager cette application librement, à condition de garder le nom de l\'auteur, de ne pas la modifier et de ne pas la vendre. ',
        h('a', { href: LICENSE_URL, target: '_blank', rel: 'noopener license' }, 'Licence Creative Commons Attribution, Pas d\'utilisation commerciale, Pas de modification 4.0 International (CC BY-NC-ND 4.0).')),
      h('p', null, 'Une remarque, une erreur repérée ? Écris à ', h('a', { href: 'mailto:' + CONTACT + '?subject=' + encodeURIComponent('Échec et Malin') }, CONTACT), '.'),
      h('p', { class: 'muted about-small', text: 'Réalisée avec l\'aide de Claude (Anthropic). Polices Fredoka et Atkinson Hyperlegible, sous licence SIL Open Font License 1.1.' }),
      h('p', { class: 'muted about-small', id: 'about-version', text: 'Version ' + RELEASE.v + ' du ' + RELEASE.date }),
      h('button', { class: 'btn primary wide', onclick: function () { m.close(); } }, 'Fermer')], { dismiss: true });
  }
  function credit() {
    return h('footer', { class: 'credit' }, h('span', { text: COPYRIGHT + ' · CC BY-NC-ND 4.0' }), h('button', { class: 'link', onclick: about }, 'À propos'));
  }

  function tabScreen(content, tab) {
    var frag = document.createDocumentFragment();
    var scr = h('main', { class: 'screen' }, topbar(), content, credit());
    frag.appendChild(scr);
    var tabs = [['learn', 'Apprendre', 'tabLearn'], ['puzzles', 'Défis', 'tabPuzzle'], ['play', 'Jouer', 'tabPlay'], ['trophies', 'Trophées', 'tabTrophy']];
    frag.appendChild(h('div', { class: 'tabbar' }, h('nav', { 'aria-label': 'Menu principal' }, tabs.map(function (t) {
      var dot = t[0] === 'puzzles' && mistakesDue().length ? h('span', { class: 'tab-dot', 'aria-label': 'Des erreurs à rejouer' }) : null;
      return h('button', { class: 'tab', 'aria-current': t[0] === tab ? 'page' : null, onclick: function () { Sound.init(); Sound.click(); App.go(t[0]); } }, icon(t[2]), h('span', { text: t[1] }), dot);
    }))));
    return frag;
  }

  function topbar() {
    var d = Store.d, ri = rankIndex(d.xp), rk = K.ranks[ri], nx = K.ranks[ri + 1];
    var pct = nx ? Math.round((d.xp - rk.xp) / (nx.xp - rk.xp) * 100) : 100;
    return h('header', { class: 'topbar' },
      h('div', { class: 'logo' }, mascot(), h('span', { text: 'Échec et Malin' })),
      h('div', { class: 'spacer' }),
      d.streak.count > 1 ? h('span', { class: 'chip flame', title: 'Jours de suite' }, icon('flame'), String(d.streak.count)) : null,
      h('button', { class: 'who', onclick: function () { App.go('trophies'); }, 'aria-label': 'Ma progression' },
        h('span', { class: 'avatar', text: d.avatar }),
        h('span', { class: 'rankbox' }, h('b', { text: rk.name }),
          h('span', { class: 'xpbar' }, h('i', { style: { width: pct + '%' } })),
          h('span', { class: 'xptext', text: d.xp + ' XP' + (nx ? ' · encore ' + (nx.xp - d.xp) : '') }))));
  }

  /* ---------- Accueil : le parcours ---------- */
  function learnScreen() {
    var wrap = h('div'), d = Store.d, nl = nextLesson();
    var hello = d.name ? 'Bonjour ' + d.name + ' !' : 'Bonjour !';
    var sub = nl ? 'Prochaine leçon : ' + nl.l.title + '.' : 'Tu as terminé toutes les leçons. Bravo, champion !';
    wrap.appendChild(h('section', { class: 'hero card' }, mascot(),
      h('div', null, h('h1', { text: hello }), h('p', { text: sub })),
      h('div', { class: 'hero-actions' },
        nl ? h('button', { class: 'btn primary', onclick: function () { App.go('lesson', { w: nl.w.id, l: nl.l.id }); } }, icon('play'), 'Continuer') : null,
        h('button', { class: 'btn', onclick: function () { App.go('play'); } }, 'Jouer une partie'))));
    K.worlds.forEach(function (w, wi) {
      var unlocked = worldUnlocked(wi), done = worldDoneCount(w);
      var sec = h('section', { class: 'world' + (unlocked ? '' : ' locked'), style: { '--wc': 'var(--' + w.color + ')' }, 'aria-label': w.title });
      sec.appendChild(h('div', { class: 'world-head' }, h('div', { class: 'world-badge' }, pieceIcon(w.piece, 0)),
        h('div', null, h('h2', { text: w.title }), h('p', { text: w.blurb })),
        h('span', { class: 'count', text: done + ' / ' + w.lessons.length })));
      if (!unlocked) sec.appendChild(h('div', { class: 'lockline' }, icon('lock'), h('span', { text: 'Termine 2 leçons de « ' + K.worlds[wi - 1].title + ' » pour ouvrir ce monde.' })));
      var path = h('div', { class: 'path' });
      w.lessons.forEach(function (l, li) {
        var rec = d.lessons[l.id], un = lessonUnlocked(wi, li), isNext = nl && nl.l.id === l.id;
        path.appendChild(h('button', { class: 'node' + (rec ? ' done' : '') + (un ? '' : ' locked') + (isNext ? ' next' : ''), onclick: function () { Sound.init(); App.go('lesson', { w: w.id, l: l.id }); }, 'aria-label': l.title + (rec ? ', ' + rec.stars + ' étoiles' : un ? '' : ', verrouillée') },
          h('span', { class: 'disc' }, pieceIcon(l.piece, 0, 'pcicon')),
          h('span', { class: 'name', text: l.title }),
          starsRow(rec ? rec.stars : 0)));
      });
      sec.appendChild(path);
      wrap.appendChild(sec);
    });
    return wrap;
  }

  /* ---------- Défis ---------- */
  function puzzlesScreen() {
    var wrap = h('div'), d = Store.d, dp = dailyPuzzle();
    var top = h('div', { class: 'top-cards' });
    if (dp) {
      top.appendChild(h('section', { class: 'daily card' }, h('div', { class: 'badge-ico' }, pieceIcon('k', 0)),
        h('div', null, h('h3', { text: 'Défi du jour' }), h('p', { text: dp.done ? 'Réussi ! Reviens demain pour un nouveau défi.' : (PZT[dp.pz.theme] ? PZT[dp.pz.theme].title : 'Meilleur coup') + ' · +15 XP bonus' })),
        dp.done ? h('span', { class: 'chip' }, icon('check'), 'Fait') : h('button', { class: 'btn primary', onclick: function () { App.go('puzzle', { src: 'bank', id: dp.pz.id, daily: true }); } }, icon('play'), 'Jouer')));
    }
    var due = mistakesDue(), act = mistakesActive(), mastered = d.stats.mastered || 0;
    var mtext;
    if (!act.length && !mastered) mtext = 'Quand tu fais une erreur dans une partie, Hector la garde ici pour que tu la rejoues plus tard.';
    else if (due.length) mtext = due.length + (due.length > 1 ? ' erreurs à rejouer aujourd\'hui.' : ' erreur à rejouer aujourd\'hui.');
    else if (act.length) mtext = 'Rien à rejouer aujourd\'hui. Prochaine révision : ' + nextDueText() + '.';
    else mtext = 'Toutes tes erreurs sont corrigées. Bravo !';
    top.appendChild(h('section', { class: 'daily mistakes card' }, h('div', { class: 'badge-ico' }, icon('retry')),
      h('div', null, h('h3', { text: 'Mes erreurs' }), h('p', { text: mtext }),
        act.length || mastered ? h('p', { class: 'mini', text: act.length + ' en cours · ' + mastered + ' maîtrisée' + (mastered > 1 ? 's' : '') }) : null),
      due.length ? h('button', { class: 'btn primary', onclick: function () { Sound.init(); App.go('puzzle', { src: 'erreurs' }); } }, icon('play'), 'Rejouer') : null));
    wrap.appendChild(top);

    if (BANK.length) {
      wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Entraîne-toi' }),
        h('span', { class: 'chip level-chip', title: 'Il monte quand tu réussis du premier coup' }, 'Ton niveau : ' + (d.prating || 500))));
      var grid = h('div', { class: 'ptheme-grid' });
      var surpriseN = BANK.filter(function (p) { return d.bank[p.id]; }).length;
      grid.appendChild(h('button', { class: 'ptheme surprise card', style: { '--wc': 'var(--accent)' }, onclick: function () { Sound.init(); App.go('puzzle', { src: 'bank' }); } },
        h('span', { class: 'ico' }, icon('star')),
        h('span', { class: 'txt' }, h('b', { text: 'Défis surprise' }), h('small', { text: 'Tous les thèmes mélangés, comme dans une vraie partie. ' + surpriseN + ' réussis.' }))));
      (K.puzzleThemes || []).forEach(function (t) {
        var pool = BANK.filter(function (p) { return p.theme === t.id; });
        if (pool.length < 5) return;
        var n = pool.filter(function (p) { return d.bank[p.id]; }).length, open = themeOpen(t.id);
        grid.appendChild(h('button', { class: 'ptheme card' + (open ? '' : ' locked'), style: { '--wc': 'var(--' + t.color + ')' }, disabled: !open, onclick: function () { Sound.init(); App.go('puzzle', { src: 'bank', theme: t.id }); } },
          h('span', { class: 'ico' }, pieceIcon(t.piece, 0)),
          h('b', { text: t.title }),
          h('small', { text: open ? n + ' / ' + pool.length + ' réussis' : 'Dès le niveau ' + t.min })));
      });
      wrap.appendChild(grid);
    }

    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Les premiers défis' }), h('span', { text: 'Pour bien commencer.' })));
    var sets = h('div', { class: 'sets' });
    K.puzzleSets.forEach(function (set, si) {
      var un = setUnlocked(si), n = setSolvedCount(set);
      var card = h('section', { class: 'set card' + (un ? '' : ' locked'), style: { '--wc': 'var(--' + set.color + ')' } },
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '10px' } }, h('h3', { text: set.title }), h('span', { class: 'counter', text: n + ' / ' + set.puzzles.length })));
      if (!un) card.appendChild(h('div', { class: 'lockline' }, icon('lock'), h('span', { text: setLockText(si) })));
      var g = h('div', { class: 'grid' });
      set.puzzles.forEach(function (p, i) {
        var st = Store.d.puzzles[puzzleKey(set.id, i)];
        g.appendChild(h('button', { class: 'pz' + (st ? ' solved' : ''), disabled: !un, onclick: function () { Sound.init(); App.go('puzzle', { set: set.id, i: i }); }, 'aria-label': 'Défi ' + (i + 1) + (st ? ', réussi' : '') },
          String(i + 1), st ? h('span', { class: 'mini-stars' }, [0, 1, 2].map(function (k) { return icon(k < st ? 'star' : 'starOff'); })) : null));
      });
      card.appendChild(g);
      sets.appendChild(card);
    });
    wrap.appendChild(sets);
    return wrap;
  }

  /* ---------- Jouer : choix de l'adversaire ---------- */
  var playSetup = { level: 1, color: 'w' };
  var ANIMALS = { poussin: '🐥', lapin: '🐰', renard: '🦊', hibou: '🦉', ours: '🐻', dragon: '🐲' };
  function playScreen() {
    var wrap = h('div'), d = Store.d;
    // proposer le plus haut niveau débloqué au premier affichage
    if (!playSetup.touched) { K.levels.forEach(function (l) { if (levelUnlocked(l.id)) playSetup.level = l.id; }); }
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Choisis ton adversaire' }), h('span', { text: 'Bats-le pour débloquer le suivant.' })));
    var opps = h('div', { class: 'opponents' });
    K.levels.forEach(function (l) {
      var un = levelUnlocked(l.id), wins = d.ai.wins[l.id] || 0;
      opps.appendChild(h('button', { class: 'opp card' + (un ? '' : ' locked'), 'aria-pressed': playSetup.level === l.id ? 'true' : 'false', disabled: !un,
        onclick: function () { playSetup.level = l.id; playSetup.touched = true; Sound.init(); Sound.click(); App.go('play'); } },
        h('span', { class: 'ava', text: ANIMALS[l.animal] }),
        h('span', null, h('span', { class: 'lvl', text: 'Niveau ' + l.id + (wins ? ' · ' + wins + ' victoire' + (wins > 1 ? 's' : '') : '') }), h('b', { text: l.name }), h('small', { text: un ? l.desc : 'Bats ' + K.levels[l.id - 2].name + ' pour le défier.' }))));
    });
    wrap.appendChild(opps);
    var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Couleur' }, [['w', 'Blancs', pieceIcon('k', 0)], ['b', 'Noirs', pieceIcon('k', 1)], ['r', 'Au hasard', null]].map(function (c) {
      return h('button', { 'aria-pressed': playSetup.color === c[0] ? 'true' : 'false', onclick: function () { playSetup.color = c[0]; playSetup.touched = true; App.go('play'); } }, c[2], c[1]);
    }));
    wrap.appendChild(h('div', { class: 'setup-row' }, seg,
      toggle('opt-coach', 'Le coach me prévient avant une gaffe', 'Il t\'arrête si ton coup perd une pièce.', d.settings.coach, function (v) { d.settings.coach = v; Store.save(); }),
      toggle('opt-reflect', 'Afficher les 3 questions', 'Pour bien réfléchir avant chaque coup.', d.settings.reflect, function (v) { d.settings.reflect = v; Store.save(); })));
    wrap.appendChild(h('div', { style: { marginTop: '20px' } }, h('button', { class: 'btn primary', style: { minWidth: '260px' }, onclick: function () {
      Sound.init();
      var col = playSetup.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : playSetup.color;
      App.go('game', { level: playSetup.level, color: col });
    } }, icon('play'), 'Commencer la partie')));
    if (d.games.length) {
      wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Mes parties' }), h('span', { text: 'Analyse-les pour comprendre tes erreurs.' })));
      var list = h('div', { class: 'games-list' });
      d.games.forEach(function (g) {
        var lv = K.levels[g.level - 1], res = g.result === 'win' ? ['win', 'Gagnée'] : g.result === 'loss' ? ['loss', 'Perdue'] : ['draw', 'Nulle'];
        list.appendChild(h('div', { class: 'game-row card' }, h('span', { class: 'ava', text: ANIMALS[lv.animal] }),
          h('div', null, h('b', { text: 'Contre ' + lv.name }), h('div', { class: 'muted', text: (g.color === 'w' ? 'Blancs' : 'Noirs') + ' · ' + Math.ceil(g.moves.length / 2) + ' coups' + (g.analysis ? ' · analysée' : '') })),
          h('span', { class: 'res ' + res[0], text: res[1] }),
          h('button', { class: 'btn small', onclick: function () { App.go('analysis', { id: g.id }); } }, icon('eye'), 'Analyser')));
      });
      wrap.appendChild(list);
    }
    return wrap;
  }
  function toggle(id, label, sub, val, onchange) {
    var inp = h('input', { type: 'checkbox', id: id });
    inp.checked = !!val;
    inp.addEventListener('change', function () { onchange(inp.checked); });
    return h('label', { class: 'toggle', for: id }, inp, h('span', { class: 'sw' }), h('span', null, label, sub ? h('small', { text: sub }) : null));
  }

  /* ---------- Bilan : un résumé que l'enfant peut montrer ou envoyer à son entraîneur ---------- */
  function reportText() {
    var d = Store.d, rk = K.ranks[rankIndex(d.xp)], MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], now = new Date();
    var total = 0, done = 0, parts = K.worlds.map(function (w) {
      var n = w.lessons.filter(function (l) { return d.lessons[l.id]; }).length;
      total += w.lessons.length; done += n;
      return w.title + ' ' + n + '/' + w.lessons.length;
    });
    var wins = 0, best = 0; for (var k in d.ai.wins) { if (d.ai.wins[k] > 0) { wins += d.ai.wins[k]; best = Math.max(best, +k); } }
    var act = mistakesActive().length, lines = [
      'Échec et Malin · Bilan de ' + (d.name || 'ce joueur') + ' (' + now.getDate() + ' ' + MOIS[now.getMonth()] + ' ' + now.getFullYear() + ')',
      'Rang : ' + rk.name + ' (' + d.xp + ' XP)',
      'Leçons terminées : ' + done + ' sur ' + total,
      parts.join(' · '),
      'Défis réussis : ' + solvedCount() + ' · niveau aux défis : ' + (d.prating || 500),
      'Erreurs de ses parties : ' + act + ' à rejouer, ' + (d.stats.mastered || 0) + ' maîtrisée' + ((d.stats.mastered || 0) > 1 ? 's' : ''),
      'Parties contre l\'ordinateur : ' + wins + ' gagnée' + (wins > 1 ? 's' : '') + ', ' + (d.ai.losses || 0) + ' perdue' + ((d.ai.losses || 0) > 1 ? 's' : '') + ', ' + (d.ai.draws || 0) + ' nulle' + ((d.ai.draws || 0) > 1 ? 's' : ''),
      best ? 'Meilleur adversaire battu : ' + K.levels[best - 1].name + ' (niveau ' + best + ' sur ' + K.levels.length + ')' : 'Aucun adversaire battu pour l\'instant',
      'Jours de suite : ' + d.streak.count
    ];
    return lines;
  }
  function showReport() {
    var lines = reportText(), text = lines.join('\n');
    var box = h('textarea', { class: 'report', readonly: true, 'aria-label': 'Bilan', rows: '13' });
    box.value = text;
    var m = modal([h('h2', { text: 'Mon bilan' }),
      h('p', { class: 'muted', text: 'Montre cet écran à ton entraîneur, ou envoie-lui le texte.' }), box,
      h('div', { class: 'actions' },
        h('button', { class: 'btn small', onclick: function () {
          box.select();
          if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Bilan copié !', icon('check')); }, function () { /* sélection manuelle */ });
        } }, 'Copier'),
        navigator.share ? h('button', { class: 'btn small', onclick: function () { try { navigator.share({ title: 'Échec et Malin', text: text }).catch(function () { /* annulé */ }); } catch (e) { /* partage indisponible */ } } }, 'Envoyer') : null),
      h('button', { class: 'btn primary wide', onclick: function () { m.close(); } }, 'Fermer')], { dismiss: true });
  }

  /* ---------- Trophées et réglages ---------- */
  function trophiesScreen() {
    var d = Store.d, wrap = h('div'), ri = rankIndex(d.xp), rk = K.ranks[ri], nx = K.ranks[ri + 1];
    wrap.appendChild(h('section', { class: 'rank-card card' }, h('div', { class: 'big' }, pieceIcon(rk.piece, 0)),
      h('div', null, h('span', { class: 'muted', text: 'Ton rang' }), h('h1', { text: rk.name, style: { fontSize: '30px' } }),
        h('div', { class: 'xptext', text: d.xp + ' XP' + (nx ? ' · prochain rang : ' + nx.name + ' à ' + nx.xp + ' XP' : ' · rang maximum !') }),
        h('div', { class: 'ladder' }, K.ranks.map(function (r, i) { return h('span', { class: i <= ri ? 'on' : '' }, pieceIcon(r.piece, 0), r.name); })))));
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Mes badges' }), h('span', { text: Object.keys(d.badges).length + ' / ' + K.badges.length })));
    wrap.appendChild(h('div', { class: 'badges' }, K.badges.map(function (b) {
      var got = d.badges[b.id];
      return h('div', { class: 'badge card' + (got ? '' : ' off') }, h('div', { class: 'medal' }, badgeIcon(b)), h('b', { text: b.name }), h('small', { text: b.desc }));
    })));
    var lessonsDone = Object.keys(d.lessons).length, puzzlesDone = solvedCount();
    var wins = 0; for (var k in d.ai.wins) wins += d.ai.wins[k];
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Mes chiffres' })));
    wrap.appendChild(h('div', { class: 'stats' }, [[lessonsDone, 'leçons terminées'], [puzzlesDone, 'défis réussis'], [d.prating || 500, 'niveau aux défis'], [wins, 'parties gagnées'], [d.stats.mates, 'échecs et mats'], [d.stats.corrections || 0, 'erreurs corrigées'], [d.stats.questions, 'fois les 3 questions'], [d.streak.count, 'jours de suite']].map(function (s) {
      return h('div', { class: 'stat card' }, h('b', { text: String(s[0]) }), h('span', { text: s[1] }));
    })));
    wrap.appendChild(h('div', { class: 'actions', style: { marginTop: '12px' } }, h('button', { class: 'btn small', id: 'btn-bilan', onclick: showReport }, icon('eye'), 'Mon bilan pour l\'entraîneur')));
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Mon échiquier' }), h('span', { text: 'Monte de rang pour en débloquer.' })));
    wrap.appendChild(h('div', { class: 'themes' }, THEMES.map(function (t) {
      var un = ri >= t.rank || d.settings.unlockAll;
      return h('button', { class: 'theme' + (un ? '' : ' locked'), 'aria-pressed': d.settings.theme === t.id ? 'true' : 'false', disabled: !un, onclick: function () { d.settings.theme = t.id; Store.save(); applyTheme(); App.go('trophies'); } },
        h('span', { class: 'sw4' }, [t.light, t.dark, t.dark, t.light].map(function (c) { return h('i', { style: { background: c } }); })),
        un ? t.name : 'Rang ' + K.ranks[t.rank].name);
    })));
    var players = Players.list(), delZone = h('div');
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Joueurs' }), h('p', { class: 'muted', text: 'Chaque joueur a sa propre progression sur cet appareil.' })));
    wrap.appendChild(h('section', { class: 'settings card' },
      h('div', { class: 'players' }, players.map(function (pl) {
        return h('button', { class: 'player' + (pl.id === Players.cur ? ' on' : ''), 'aria-pressed': pl.id === Players.cur ? 'true' : 'false', onclick: function () { if (pl.id !== Players.cur) Players.use(pl.id); } },
          h('span', { class: 'avatar', text: pl.avatar }), h('b', { text: pl.name }),
          h('small', { text: pl.id === Players.cur ? 'C\'est toi' : pl.fresh ? 'Pas encore commencé' : K.ranks[rankIndex(pl.xp)].name + ' · ' + pl.xp + ' XP' }));
      })),
      h('div', { class: 'actions' },
        players.length < MAX_PLAYERS ? h('button', { class: 'btn small', onclick: function () { var id = Players.add(); if (id) Players.use(id); } }, icon('plus'), 'Ajouter un joueur') : null),
      players.length > 1 ? h('div', null, h('button', { class: 'link', onclick: function () {
        delZone.innerHTML = '';
        delZone.appendChild(h('div', { class: 'feedback bad' }, icon('info'), h('div', null, h('b', { text: 'Supprimer ' + (d.name || 'ce joueur') + ' ?' }), h('span', { text: 'Sa progression sera effacée de cet appareil.' }), h('div', { class: 'actions', style: { marginTop: '8px' } },
          h('button', { class: 'btn small', onclick: function () { var id = Players.cur; Players.remove(id); Players.use(Players.cur); } }, 'Oui, supprimer'),
          h('button', { class: 'btn small', onclick: function () { delZone.innerHTML = ''; } }, 'Non')))));
      } }, 'Supprimer ce joueur'), delZone) : null));
    wrap.appendChild(h('div', { class: 'section-title' }, h('h2', { text: 'Réglages' })));
    var name = h('input', { id: 'set-name', type: 'text', maxlength: '20', value: d.name, autocomplete: 'off' });
    name.addEventListener('change', function () { d.name = name.value.trim(); Store.save(); });
    var avs = h('div', { class: 'avatars' }, AVATARS.map(function (a) { return h('button', { 'aria-pressed': d.avatar === a ? 'true' : 'false', 'aria-label': 'Avatar ' + a, onclick: function () { d.avatar = a; Store.save(); App.go('trophies'); } }, a); }));
    var exportBox = h('textarea', { id: 'set-export', readonly: true, 'aria-label': 'Code de sauvegarde', hidden: true });
    var importBox = h('textarea', { id: 'set-import', placeholder: 'Colle ici un code de sauvegarde', 'aria-label': 'Importer un code' });
    var resetZone = h('div');
    function showReset() {
      resetZone.innerHTML = '';
      resetZone.appendChild(h('div', { class: 'feedback bad' }, icon('info'), h('div', null, h('b', { text: 'Tout effacer ?' }), h('span', { text: 'Les étoiles, badges et parties seront perdus.' }), h('div', { class: 'actions', style: { marginTop: '8px' } },
        h('button', { class: 'btn small', onclick: function () { var keep = Store.d.settings.sound, keepV = Store.d.settings.voice; Store.d = defaultProfile(); Store.d.settings.sound = keep; Store.d.settings.voice = keepV; Store.save(); applyTheme(); App.go('learn'); } }, 'Oui, tout effacer'),
        h('button', { class: 'btn small', onclick: function () { resetZone.innerHTML = ''; } }, 'Non')))));
    }
    wrap.appendChild(h('section', { class: 'settings card' },
      h('label', { class: 'field', for: 'set-name' }, 'Prénom', name),
      h('div', { class: 'field' }, 'Avatar', avs),
      toggle('set-sound', 'Sons', null, d.settings.sound, function (v) { d.settings.sound = v; Store.save(); if (v) { Sound.init(); Sound.good(); } }),
      Voice.supported ? toggle('set-voice', 'Hector lit à voix haute', 'Il lit ses bulles. Touche Hector pour réécouter.', d.settings.voice, function (v) { d.settings.voice = v; Store.save(); if (v) Voice.speak('Bonjour ! Je lirai mes bulles à voix haute.'); else Voice.stop(); App.go('trophies'); })
        : h('p', { class: 'muted', style: { margin: 0 }, text: 'La lecture à voix haute n\'est pas disponible dans ce navigateur.' }),
      Voice.supported && d.settings.voice ? h('div', { class: 'field' }, 'Vitesse de la voix', h('div', { class: 'seg', role: 'group', 'aria-label': 'Vitesse de la voix' }, [['lente', 'Lente'], ['normale', 'Normale'], ['rapide', 'Rapide']].map(function (r) {
        return h('button', { 'aria-pressed': (d.settings.voiceRate || 'normale') === r[0] ? 'true' : 'false', onclick: function () { d.settings.voiceRate = r[0]; Store.save(); App.go('trophies'); Voice.speak('Bonjour, je suis Hector. Je parle à cette vitesse.', true); } }, r[1]);
      }))) : null,
      Voice.supported && d.settings.voice && Voice.list.length > 1 ? (function () {
        var sel = h('select', { id: 'set-voice-name' }, [h('option', { value: '', text: 'Automatique' })].concat(Voice.list.map(function (v) { return h('option', { value: v.name, text: v.name.replace(/\s*\(.*\)\s*$/, '') }); })));
        sel.value = d.settings.voiceName || '';
        sel.addEventListener('change', function () { d.settings.voiceName = sel.value; Store.save(); Voice.pick(); Voice.speak('Bonjour, je suis Hector. Voici ma voix.', true); });
        return h('label', { class: 'field', for: 'set-voice-name' }, 'Voix d\'Hector', sel);
      })() : null,
      toggle('set-unlock', 'Mode parent : tout débloquer', 'Ouvre toutes les leçons, défis et adversaires.', d.settings.unlockAll, function (v) { d.settings.unlockAll = v; Store.save(); }),
      h('div', { class: 'field' }, 'Sauvegarde', h('span', { class: 'muted', style: { fontWeight: 400, fontSize: '15px' }, text: 'Ta progression est enregistrée automatiquement. Pour la copier sur un autre appareil, copie ce code puis colle-le là-bas.' }),
        h('div', { class: 'actions' },
          h('button', { class: 'btn small', onclick: function () {
            exportBox.hidden = false;
            exportBox.value = btoa(unescape(encodeURIComponent(JSON.stringify(Store.d))));
            exportBox.select();
            if (navigator.clipboard) navigator.clipboard.writeText(exportBox.value).then(function () { toast('Code copié !', icon('check')); }, function () { /* sélection manuelle */ });
          } }, 'Copier mon code'),
          h('button', { class: 'btn small', onclick: function () {
            try { var data = JSON.parse(decodeURIComponent(escape(atob(importBox.value.trim())))); Store.d = merge(defaultProfile(), data); Store.save(); applyTheme(); toast('Progression importée !', icon('check')); App.go('learn'); }
            catch (e) { toast('Ce code ne fonctionne pas. Vérifie qu\'il est complet.', icon('info')); }
          } }, 'Importer')),
        exportBox, importBox),
      h('div', null, h('button', { class: 'link', onclick: showReset }, 'Recommencer à zéro'), resetZone),
      h('div', null, h('button', { class: 'link', onclick: about }, 'À propos et droits d\'auteur'))));
    return wrap;
  }
  var AVATARS = ['🦊', '🐼', '🦁', '🐸', '🐯', '🐧', '🐨', '🦄'];

  /* « Qui joue ? » : au démarrage s'il y a plusieurs joueurs, ou depuis les réglages. onPick(id) reçoit le joueur choisi. */
  function whoPlays(onPick, opts) {
    opts = opts || {};
    var list = Players.list();
    var m = modal([mascot(), h('h2', { text: 'Qui joue ?' }),
      h('div', { class: 'players' }, list.map(function (pl) {
        return h('button', { class: 'player' + (pl.id === Players.cur && opts.mark ? ' on' : ''), onclick: function () { Sound.init(); m.close(); onPick(pl.id); } },
          h('span', { class: 'avatar', text: pl.avatar }), h('b', { text: pl.name }),
          h('small', { text: pl.fresh ? 'Pas encore commencé' : K.ranks[rankIndex(pl.xp)].name + ' · ' + pl.xp + ' XP' }));
      })),
      list.length < MAX_PLAYERS ? h('button', { class: 'btn wide', onclick: function () { Sound.init(); var id = Players.add(); m.close(); if (id) onPick(id); } }, icon('plus'), 'Nouveau joueur') : null,
      opts.cancel ? h('button', { class: 'link', onclick: function () { m.close(); } }, 'Annuler') : null], { dismiss: !!opts.cancel });
  }

  function onboarding() {
    App.onboarding = true;
    var chosen = Store.d.avatar || '🦊';
    var inp = h('input', { id: 'ob-name', type: 'text', maxlength: '20', placeholder: 'Ton prénom', autocomplete: 'off' });
    var avs = h('div', { class: 'avatars', style: { justifyContent: 'center' } });
    function drawAv() {
      avs.innerHTML = '';
      AVATARS.forEach(function (a) { avs.appendChild(h('button', { 'aria-pressed': chosen === a ? 'true' : 'false', 'aria-label': 'Avatar ' + a, onclick: function () { chosen = a; drawAv(); } }, a)); });
    }
    drawAv();
    var m = modal([mascot(), h('h2', { text: 'Bienvenue !' }),
      h('p', { text: 'Je suis Hector, ton coach. Je vais t\'aider à devenir un champion des échecs. Comment t\'appelles-tu ?' }),
      h('label', { class: 'field', for: 'ob-name', style: { width: '100%' } }, inp),
      h('div', { class: 'muted', text: 'Choisis ton avatar' }), avs,
      h('button', { class: 'btn primary wide', onclick: function () {
        Sound.init();
        Store.d.name = inp.value.trim() || 'Champion'; Store.d.avatar = chosen; Store.save(); m.close(); App.onboarding = false; Sound.good(); render();
      } }, 'C\'est parti !'),
      h('p', { class: 'muted about-small', text: COPYRIGHT })]);
  }

  /* =====================================================================
     Écran de jeu partagé (échiquier + panneau)
     ===================================================================== */
  function PlayLayout(o) {
    var self = this;
    this.board = new Board();
    this.topBar = h('div', { class: 'board-bar' });
    this.bottomBar = h('div', { class: 'board-bar' });
    this.bubble = h('div', { class: 'bubble', 'aria-live': 'polite' });
    this.interact = h('div', { class: 'interact' });
    this.fb = h('div', { 'aria-live': 'polite' });
    this.actions = h('div', { class: 'actions' });
    this.dots = h('div', { class: 'dots', 'aria-hidden': 'true' });
    var voiceBtn = null;
    function drawVoiceBtn() {
      if (!voiceBtn) return;
      var on = !!Store.d.settings.voice;
      voiceBtn.innerHTML = '';
      voiceBtn.appendChild(icon(on ? 'sound' : 'mute'));
      voiceBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      voiceBtn.setAttribute('aria-label', on ? 'Couper la voix d\'Hector' : 'Activer la voix d\'Hector');
    }
    if (Voice.supported) {
      voiceBtn = h('button', { class: 'btn icon voice-toggle', onclick: function () {
        Store.d.settings.voice = !Store.d.settings.voice; Store.save(); drawVoiceBtn();
        if (Store.d.settings.voice) Voice.speak(spokenText(self.bubble)); else Voice.stop();
      } });
      drawVoiceBtn();
    }
    this.head = h('div', { class: 'panel-head' },
      h('button', { class: 'btn icon', 'aria-label': 'Retour', onclick: function () { o.onBack(); } }, icon('back')),
      h('h2', null, o.kicker ? h('span', { class: 'kicker', text: o.kicker }) : null, h('span', { class: 'ttl', text: o.title })),
      voiceBtn);
    var coachFace = Voice.supported
      ? h('button', { class: 'mascot-btn', 'aria-label': 'Réécouter Hector', onclick: function () { Sound.init(); Voice.speak(spokenText(self.bubble), true); } }, mascot(), h('span', { class: 'spk' }, icon('sound')))
      : mascot();
    this.el = h('main', { class: 'screen full' }, h('div', { class: 'play' },
      this.head,
      h('div', { class: 'board-col' }, this.topBar, this.board.el, this.bottomBar),
      h('aside', { class: 'panel' }, this.dots, h('div', { class: 'coach' }, coachFace, this.bubble), this.interact, this.fb, this.actions)));
    this.say = function (parts, opt) {
      self.bubble.innerHTML = '';
      (Array.isArray(parts) ? parts : [parts]).forEach(function (p) {
        if (p == null) return;
        if (typeof p === 'string') self.bubble.appendChild(h('p', { text: p })); else self.bubble.appendChild(p);
      });
      var t = spokenText(self.bubble);
      if (!(opt && opt.quiet) && !QUIET_RE.test(t)) Voice.speak(t);
    };
    this.feedback = function (type, title, text, opt) {
      self.fb.innerHTML = '';
      if (!type) return;
      var nb = function (x) { return x.replace(/[\u00a0\u202f]/g, ' '); };
      if (text && nb(text).indexOf(nb(title)) === 0 && text.length > title.length) text = text.slice(title.length).replace(/^\s+/, '');
      self.fb.appendChild(h('div', { class: 'feedback ' + type }, icon(type === 'good' ? 'check' : type === 'bad' ? 'cross' : 'info'), h('div', null, h('b', { text: title }), text ? h('span', { text: text }) : null)));
      if (!(opt && opt.quiet) && !QUIET_RE.test(title)) Voice.speak((opt && opt.speak) || title + (/[!?.:]$/.test(title) ? ' ' : '. ') + (text || ''));
    };
    this.setActions = function (list) {
      self.actions.innerHTML = '';
      list.forEach(function (a) { if (a) self.actions.appendChild(a); });
    };
    this.setDots = function (n, cur) {
      self.dots.innerHTML = '';
      for (var i = 0; i < n; i++) self.dots.appendChild(h('i', { class: i < cur ? 'done' : i === cur ? 'on' : '' }));
    };
  }
  function btn(label, ico, onclick, cls) { return h('button', { class: 'btn ' + (cls || ''), onclick: function () { Sound.init(); onclick(); } }, ico ? icon(ico) : null, label); }

  /* Pourquoi un coup est mauvais (analyse rapide, sans moteur) */
  function quickWhyBad(pos, m) {
    var us = pos.turn, msg = null;
    pos.make(m);
    var po = C.possibilities(pos);
    if (po.mate) msg = 'Attention : après ce coup, ton adversaire peut faire échec et mat (' + pos.san(po.mate) + ') !';
    else {
      var dg = C.dangers(pos, us).filter(function (d) { return d.type >= 2; });
      if (dg.length) msg = 'Attention : après ce coup, ' + C.NAME_TON[dg[0].type] + ' en ' + sqn(dg[0].sq) + ' peut être pris.';
    }
    pos.unmake();
    return msg;
  }

  /* =====================================================================
     Exercices : trouver le coup (leçons et défis)
     ===================================================================== */
  function runFind(L, st, api) {
    // api : {onSolved(), mistake(), hint(), canSolution}
    var pos = new C.Position(st.fen), kid = pos.turn, hist = [], idx = 0, off = false;
    var mode = st.mode || (st.mate ? 'mate' : 'exact'), rem = st.mate || 0, tries = 0, hintLevel = 0, busy = false, dead = false, token = 0;
    var b = L.board, bubbleInit = null;
    App.debug = { pos: pos, kind: 'find' };
    b.setOrient(kid);
    b.setPos(pos, { animate: false });
    b.setArrows(st.arrows || []);
    b.clearMarks();
    applyHl(b, st.hl);
    setTimeout(function () { bubbleInit = L.bubble.innerHTML; }, 0);
    function restoreSay() { if (bubbleInit != null) L.bubble.innerHTML = bubbleInit; }
    function expected() {
      if (off) return null;
      var e = st.sol[idx];
      if (e == null || e === '*') return null;
      return Array.isArray(e) ? e : [e];
    }
    function enable() { if (!dead) b.enable(kid, onMove); }
    enable();
    function engineBest() {
      return Engine.run({ type: 'think', fen: st.fen, moves: hist, opts: mode === 'mate' ? { depth: 2 * rem + 1, time: 3000 } : { depth: 5, time: 1500 } }).then(function (r) { return r.best; });
    }
    function onMove(m) {
      if (busy || dead) return;
      busy = true; b.disable();
      var uci = pos.uci(m), exp = expected(), my = ++token;
      var altText = idx === 0 && st.alt && st.alt[uci];
      var check;
      if (exp && exp.indexOf(uci) >= 0) {
        if (uci !== exp[0]) { off = true; if (mode === 'exact') mode = 'best'; }
        check = Promise.resolve(true);
      } else if (altText) check = Promise.resolve(false);
      else if (mode === 'mate') {
        pos.make(m);
        var isMate = pos.inCheck() && !pos.legalMoves().length;
        pos.unmake();
        if (isMate) check = Promise.resolve(true);
        else if (rem <= 1) check = Promise.resolve(false);
        else {
          L.bubble.appendChild(h('p', { class: 'muted', text: 'Hector vérifie ton coup...' }));
          check = Engine.run({ type: 'think', fen: st.fen, moves: hist.concat([uci]), opts: { depth: 2 * (rem - 1) + 1, time: 4000 } }).then(function (r) {
            return r.mate < 0 && -r.mate <= rem - 1;
          });
        }
      } else if (mode === 'best') {
        check = Engine.run({ type: 'think', fen: st.fen, moves: hist, opts: { depth: 4, all: true, time: 2500 } }).then(function (r) {
          var mine = r.scores.filter(function (x) { return x.uci === uci; })[0], best = r.scores[0];
          var ref = best;
          if (exp) { var e0 = r.scores.filter(function (x) { return x.uci === exp[0]; })[0]; if (e0) ref = e0; }
          return !!mine && mine.s >= Math.min(ref.s, best.s) - (st.tol || 60) && (Math.abs(ref.s) < C.MATE - 500 || mine.s > C.MATE - 500);
        });
      } else check = Promise.resolve(false);
      check.then(function (ok) {
        if (dead || my !== token) return;
        restoreSay();
        var cap = pos.b[(m >> 7) & 127] || ((m >> 17) & C.F_EP);
        pos.make(m); hist.push(uci);
        b.setPos(pos, { move: m });
        if (pos.inCheck()) Sound.check(); else if (cap) Sound.capture(); else Sound.move();
        if (ok) {
          L.feedback(null);
          var mated = pos.inCheck() && !pos.legalMoves().length;
          idx++; if (rem) rem--;
          if (mated || (mode !== 'mate' && idx >= st.sol.length)) { busy = false; return solved(mated); }
          if (mode === 'mate' && rem <= 0) { busy = false; return solved(false); }
          // réponse de l'adversaire
          var e = off ? null : st.sol[idx];
          var replyP = (e && e !== '*' && !Array.isArray(e)) ? Promise.resolve(e) : Engine.run({ type: 'think', fen: st.fen, moves: hist, opts: mode === 'mate' ? { depth: 2 * rem, time: 2500 } : { depth: 4, time: 1200 } }).then(function (r) { return r.best; });
          L.feedback('good', 'Bien joué !', 'À l\'adversaire de répondre...', { quiet: true });
          Promise.all([replyP, sleep(650)]).then(function (res) {
            if (dead) return;
            var ru = res[0], rm = ru && pos.parseUci(ru);
            if (!rm) { busy = false; return solved(false); }
            if (e && e !== '*' && !Array.isArray(e) && ru !== e) off = true;
            if (off && mode === 'exact') mode = 'best';
            var rcap = pos.b[(rm >> 7) & 127];
            pos.make(rm); hist.push(ru); idx++;
            b.setPos(pos, { move: rm });
            if (pos.inCheck()) Sound.check(); else if (rcap) Sound.capture(); else Sound.move();
            if (mode !== 'mate' && idx >= st.sol.length) { busy = false; return solved(false); }
            var cont = mode === 'mate' ? 'Continue : mat en ' + rem + (rem > 1 ? ' coups.' : ' coup.') : 'Continue, trouve le coup suivant.';
            L.feedback('info', 'À toi !', cont, { speak: 'Bien joué ! ' + cont });
            hintLevel = 0; tries = 0; busy = false; b.setMarks('pulse', []); b.setArrows([]); enable();
          });
        } else {
          tries++; api.mistake(); Sound.bad();
          pos.unmake(); hist.pop();
          var why = altText || quickWhyBad(pos, m) || (mode === 'mate' ? 'Ce coup ne fait pas mat. Cherche un échec qui enferme le roi.' : 'Ce n\'est pas le meilleur coup. Pose-toi les 3 questions et réessaie !');
          pos.make(m);
          L.feedback('bad', tries >= 3 ? 'Pas encore. Tu peux demander un indice !' : 'Essaie encore !', why);
          setTimeout(function () {
            if (dead) return;
            pos.unmake();
            b.setPos(pos, { animate: true, keepLast: true });
            busy = false; enable();
            if (tries === 2 && hintLevel === 0) giveHint();
          }, 1500);
        }
      });
    }
    function solved(mated) {
      b.disable();
      if (mated) { Store.d.stats.mates++; award('premier-mat'); }
      if (st.winArrows) b.setArrows(st.winArrows);
      b.el.classList.remove('flash-good'); void b.el.offsetWidth; b.el.classList.add('flash-good');
      Sound.good();
      api.onSolved(mated);
    }
    function giveHint() {
      if (busy || dead) return;
      hintLevel++; api.hint();
      var exp = expected();
      var stages = (st.hint && idx === 0) ? ['text', 'pulse', 'arrow'] : ['pulse', 'arrow'];
      var stage = stages[Math.min(hintLevel - 1, stages.length - 1)];
      if (stage === 'text') { L.feedback('info', 'Indice', st.hint); return; }
      var p = exp ? Promise.resolve(exp[0]) : (L.feedback('info', 'Hector réfléchit...', null), engineBest());
      p.then(function (u) {
        if (dead || !u) return;
        if (stage === 'pulse') {
          b.setMarks('pulse', [u.slice(0, 2)]);
          L.feedback('info', 'Indice', 'Regarde la pièce qui clignote : c\'est elle qu\'il faut jouer.');
          return;
        }
        b.setMarks('pulse', []);
        b.setArrows([[u.slice(0, 2), u.slice(2, 4), 'b']]);
        L.feedback('info', 'Voici le coup', 'Joue le coup de la flèche bleue, et essaie de comprendre pourquoi il est bon.');
      });
    }
    return {
      hint: giveHint,
      destroy: function () { dead = true; b.disable(); }
    };
  }

  function applyHl(b, hl) {
    if (!hl) return;
    ['gold', 'red', 'green', 'blue'].forEach(function (k) { if (hl[k]) b.setMarks(k, hl[k]); });
  }

  /* =====================================================================
     Leçons
     ===================================================================== */
  function findLesson(wid, lid) {
    var w = K.worlds.filter(function (x) { return x.id === wid; })[0];
    var l = w && w.lessons.filter(function (x) { return x.id === lid; })[0];
    return { w: w, l: l, wi: K.worlds.indexOf(w), li: w ? w.lessons.indexOf(l) : -1 };
  }

  function lessonScreen(p) {
    var f = findLesson(p.w, p.l);
    if (!f.l) { setTimeout(function () { App.go('learn'); }); return h('div'); }
    var L = new PlayLayout({ title: f.l.title, kicker: f.w.short + ' · leçon ' + (f.li + 1), onBack: function () { App.go('learn'); } });
    L.el.style.setProperty('--wc', 'var(--' + f.w.color + ')');
    var stepIdx = 0, mistakes = 0, hints = 0, ctrl = null;
    App.cleanup = function () { if (ctrl && ctrl.destroy) ctrl.destroy(); };
    function runStep() {
      if (ctrl && ctrl.destroy) ctrl.destroy();
      ctrl = null;
      var st = f.l.steps[stepIdx];
      L.setDots(f.l.steps.length, stepIdx);
      L.feedback(null); L.interact.innerHTML = ''; L.board.setArrows([]); L.board.clearMarks(); L.board.disable();
      L.topBar.innerHTML = ''; L.bottomBar.innerHTML = '';
      var last = stepIdx === f.l.steps.length - 1;
      var nextBtn = btn(last ? 'Terminer' : 'Suivant', 'next', function () { if (last) finish(); else { stepIdx++; runStep(); } }, 'primary grow');
      var api = {
        mistake: function () { mistakes++; },
        hint: function () { hints++; Store.d.stats.hints++; },
        onSolved: function () {
          nextBtn.disabled = false;
          L.feedback('good', 'Bravo !', st.win || 'Tu as réussi.');
          L.setActions([retryBtn, nextBtn]);
          nextBtn.focus();
        }
      };
      var hintBtn = btn('Indice', 'bulb', function () { if (ctrl && ctrl.hint) ctrl.hint(); });
      var retryBtn = btn('Recommencer', 'retry', function () { runStep(); });
      var side = st.side ? (st.side === 'b' ? 1 : 0) : (st.fen ? new C.Position(st.fen).turn : 0);
      if (st.t === 'info') {
        L.say(st.text);
        ctrl = runInfo(L, st);
        L.setActions([st.anim ? btn('Revoir', 'retry', function () { runStep(); }) : null, nextBtn]);
      } else {
        nextBtn.disabled = true;
        L.say(st.q ? [h('p', { class: 'q', text: ['', 'Que menace mon adversaire ?', 'Quelles sont mes possibilités ?', 'Quel est mon meilleur coup ?'][st.q] }), st.text] : st.text);
        L.bottomBar.appendChild(h('span', { class: 'muted', text: 'Tu joues les ' + (side ? 'noirs' : 'blancs') }));
        if (st.t === 'find') ctrl = runFind(L, st, api);
        else if (st.t === 'select') ctrl = runSelect(L, st, api);
        else if (st.t === 'choose') ctrl = runChoose(L, st, api);
        else if (st.t === 'play') ctrl = runPlayGoal(L, st, api);
        else if (st.t === 'line') ctrl = runLine(L, st, api);
        L.setActions([st.t === 'choose' ? null : hintBtn, retryBtn, nextBtn]);
      }
    }
    function finish() {
      var errs = mistakes + hints, stars = errs === 0 ? 3 : errs <= 2 ? 2 : 1;
      var rec = Store.d.lessons[f.l.id], gain;
      if (!rec) { gain = 30 + stars * 10; Store.d.stats.lessons++; }
      else gain = Math.max(0, stars - rec.stars) * 10 + 5;
      Store.d.lessons[f.l.id] = { stars: Math.max(stars, rec ? rec.stars : 0), date: today() };
      addXP(gain);
      award('premier-pas');
      if (stars === 3) award('parfait');
      if (f.l.id === 'fourchette') award('fourchette');
      if (worldDoneCount(f.w) === f.w.lessons.length) { if (f.w.id === 'tactique') award('monde-tactique'); if (f.w.id === 'finales') award('monde-finales'); }
      touchStreak();
      Store.save();
      Sound.win(); confetti();
      var nl = nextLesson();
      var lTitle = stars === 3 ? 'Parfait !' : stars === 2 ? 'Très bien !' : 'Leçon terminée !';
      var m = modal([mascot(), h('h2', { text: lTitle }),
        h('div', { class: 'big-stars' }, [0, 1, 2].map(function (i) { var e = icon(i < stars ? 'star' : 'starOff'); if (i < stars) e.setAttribute('class', 'got'); return e; })),
        h('div', { class: 'xp', text: '+' + gain + ' XP' }),
        stars < 3 ? h('p', { class: 'muted', text: 'Refais la leçon sans erreur ni indice pour gagner 3 étoiles.' }) : null,
        rewardsNodes(),
        h('div', { class: 'actions' },
          btn('Parcours', 'back', function () { m.close(); App.go('learn'); }),
          nl ? btn('Leçon suivante', 'next', function () { m.close(); App.go('lesson', { w: nl.w.id, l: nl.l.id }); }, 'primary') : null)], { speak: lTitle + ' Tu gagnes ' + gain + ' points.' });
    }
    setTimeout(runStep, 0);
    return L.el;
  }

  function runInfo(L, st) {
    var b = L.board, pos = new C.Position(st.fen), dead = false;
    b.setOrient(st.orient ? (st.orient === 'b' ? 1 : 0) : (st.anim ? pos.turn : 0));
    b.setPos(pos, { animate: false });
    b.setArrows(st.arrows || []);
    applyHl(b, st.hl);
    if (st.reach) {
      var r = [];
      st.reach.forEach(function (n) { pos.pieceAttacks(sq(n)).forEach(function (s) { if (!pos.b[s]) r.push(s); }); });
      b.setMarks('reach', r);
    }
    if (st.values) {
      L.interact.appendChild(h('div', { class: 'values' }, [[1, 1], [2, 3], [3, 3], [4, 5], [5, 9], [6, '∞']].map(function (v) { return h('div', null, pieceIcon(v[0], 0), String(v[1])); })));
      // montrer les pièces sur l'échiquier
      var demo = new C.Position('8/pnbrqk2/8/8/8/8/PNBRQK2/8 w - - 0 1');
      b.setPos(demo, { animate: false, noCheck: true });
    }
    if (st.questions) {
      L.interact.appendChild(h('div', { class: 'questions' }, ['Que menace mon adversaire ?', 'Quelles sont mes possibilités ?', 'Quel est mon meilleur coup, et pourquoi ?'].map(function (q, i) {
        return h('div', { class: 'qbtn static' }, h('span', { class: 'n', text: String(i + 1) }), q);
      })));
    }
    if (st.anim) {
      var i = 0;
      var step = function () {
        if (dead) return;
        if (i >= st.anim.length) { if (st.after) b.setArrows(st.after.arrows || []); return; }
        var m = pos.parseUci(st.anim[i++]);
        var cap = pos.b[(m >> 7) & 127];
        pos.make(m); b.setPos(pos, { move: m });
        if (cap) Sound.capture(); else Sound.move();
        setTimeout(step, 850);
      };
      setTimeout(step, 900);
    }
    return { destroy: function () { dead = true; } };
  }

  function runSelect(L, st, api) {
    var b = L.board, pos = new C.Position(st.fen), found = [], dead = false, hl = 0;
    b.setOrient(pos.turn); b.setPos(pos, { animate: false }); b.setArrows(st.arrows || []);
    var targets = st.targets.map(sq);
    b.selectMode(function (s) {
      if (dead) return;
      if (targets.indexOf(s) >= 0) {
        if (found.indexOf(s) >= 0) return;
        found.push(s); b.setMarks('found', found); b.setMarks('pulse', []); Sound.good();
        if (found.length === targets.length) { dead = true; b.selectMode(null); api.onSolved(); }
        else L.feedback('good', 'Oui !', 'Encore ' + (targets.length - found.length) + ' à trouver.');
      } else {
        api.mistake(); Sound.bad(); b.flash(s, 'wrong');
        var p = pos.b[s];
        L.feedback('bad', 'Pas celle-là', p ? (st.q === 2 ? 'Tu ne peux pas prendre cette pièce maintenant.' : 'Cette pièce n\'est pas en danger.') : 'Touche une pièce, pas une case vide.');
      }
    });
    return {
      hint: function () {
        hl++; api.hint();
        var miss = targets.filter(function (t) { return found.indexOf(t) < 0; });
        if (hl === 1 && st.hint) L.feedback('info', 'Indice', st.hint);
        else { b.setMarks('pulse', [miss[0]]); L.feedback('info', 'Indice', 'Regarde la case qui clignote.'); }
      },
      destroy: function () { dead = true; b.selectMode(null); }
    };
  }

  function runChoose(L, st, api) {
    var b = L.board, pos = new C.Position(st.fen), dead = false, letters = 'ABCD', okLeft = st.opts.filter(function (o) { return o.ok; }).length;
    b.setOrient(pos.turn); b.setPos(pos, { animate: false });
    applyHl(b, st.hl);
    var cols = ['b', 'p', 'o', 'y'];
    function drawArrows() {
      b.setArrows(st.opts.map(function (o, i) { return o.u && !o._done ? { from: o.u.slice(0, 2), to: o.u.slice(2, 4), color: cols[i], label: letters[i] } : null; }).filter(Boolean));
    }
    drawArrows();
    var box = h('div', { class: 'opts' });
    st.opts.forEach(function (o, i) {
      var san = o.u ? pos.san(pos.parseUci(o.u)) : null;
      var el = h('button', { class: 'opt' }, h('span', { class: 'letter', text: letters[i], style: { background: o.u ? ARROW_COL[cols[i]] : null } }), h('span', null, san ? h('span', { class: 'mv', text: san }) : h('span', { class: 'mv', text: o.label })));
      el.addEventListener('click', function () {
        if (dead || el.classList.contains('ok') || el.classList.contains('no')) return;
        Sound.init();
        if (o.ok) {
          el.classList.add('ok'); Sound.good(); okLeft--;
          el.querySelector('span:last-child').appendChild(h('small', { text: o.why }));
          if (o.u) {
            var m = pos.parseUci(o.u), p2 = pos.copy(); p2.make(m); b.setPos(p2, { move: m });
            if (okLeft > 0) setTimeout(function () { if (!dead) { b.setPos(pos, { animate: true }); o._done = true; drawArrows(); } }, 1300);
          }
          if (okLeft <= 0) { dead = true; api.onSolved(); L.feedback('good', 'Bravo !', o.why); }
          else L.feedback('good', 'Oui !', o.why + ' Il y a encore un bon coup à trouver.');
        } else {
          el.classList.add('no'); Sound.bad(); api.mistake();
          el.querySelector('span:last-child').appendChild(h('small', { text: o.why }));
          L.feedback('bad', 'Pas le meilleur', o.why);
        }
      });
      box.appendChild(el);
    });
    L.interact.appendChild(box);
    return { destroy: function () { dead = true; } };
  }

  /* Jouer contre l'ordinateur jusqu'à un but (finales) */
  function runPlayGoal(L, st, api) {
    var b = L.board, pos = new C.Position(st.fen), kid = pos.turn, hist = [], dead = false, busy = false, hintLevel = 0, hintMove = null;
    App.debug = { pos: pos, kind: 'play' };
    b.setOrient(kid); b.setPos(pos, { animate: false });
    var counter = h('span', { class: 'counter' });
    L.topBar.appendChild(counter);
    function kidMoves() { return Math.ceil(hist.length / 2); }
    function upd() { counter.textContent = 'Coup ' + Math.min(kidMoves() + 1, st.max) + ' sur ' + st.max; }
    upd();
    function hasQueen() { for (var s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (pos.b[s] === (5 | (kid << 3))) return true; } return false; }
    var startQueens = hasQueen();
    function checkEnd() {
      var stt = pos.status();
      if (st.goal === 'promote' && !startQueens && hasQueen()) { win(); return true; }
      if (stt.over) {
        if (stt.reason === 'mat' && stt.winner === kid && st.goal !== 'promote') { Store.d.stats.mates++; award('premier-mat'); win(); return true; }
        if (stt.reason === 'mat' && stt.winner === kid) { win(); return true; }
        fail(stt.reason === 'pat' ? 'Pat ! Le roi noir ne peut plus bouger mais il n\'est pas en échec : c\'est match nul.' : stt.reason === 'materiel' ? 'Il ne reste plus assez de pièces pour faire mat : match nul.' : 'La partie est nulle.');
        return true;
      }
      if (pos.turn === kid && kidMoves() >= st.max) { fail('Tu as utilisé tes ' + st.max + ' coups. Essaie d\'aller plus vite !'); return true; }
      return false;
    }
    function win() { dead = true; b.disable(); Sound.good(); api.onSolved(); }
    function fail(msg) { dead = true; b.disable(); api.mistake(); Sound.bad(); L.feedback('bad', 'Pas cette fois', msg + ' Appuie sur « Recommencer ».'); }
    function enable() { if (!dead) b.enable(kid, onMove); }
    function onMove(m) {
      if (busy || dead) return;
      busy = true;
      var cap = pos.b[(m >> 7) & 127], u0 = uciOf(m);
      pos.make(m); hist.push(u0);
      b.setPos(pos, { move: m }); b.setArrows([]); b.setMarks('pulse', []); hintLevel = 0; hintMove = null;
      if (pos.inCheck()) Sound.check(); else if (cap) Sound.capture(); else Sound.move();
      L.feedback(null);
      if (checkEnd()) { busy = false; return; }
      Promise.all([Engine.run({ type: 'think', fen: st.fen, moves: hist, opts: st.eng || { time: 300 } }), sleep(450)]).then(function (r) {
        if (dead) return;
        var rm = pos.parseUci(r[0].best);
        var rc = pos.b[(rm >> 7) & 127];
        pos.make(rm); hist.push(r[0].best);
        b.setPos(pos, { move: rm });
        if (pos.inCheck()) Sound.check(); else if (rc) Sound.capture(); else Sound.move();
        upd();
        busy = false;
        if (!checkEnd()) enable();
      });
    }
    function uciOf(m) { return C.sqName(m & 127) + C.sqName((m >> 7) & 127) + (((m >> 17) & C.F_PROMO) ? ' pnbrq'[(m >> 14) & 7] : ''); }
    enable();
    return {
      hint: function () {
        if (busy || dead) return;
        api.hint(); hintLevel++;
        var go = function (u) {
          if (dead) return;
          if (hintLevel === 1) { b.setMarks('pulse', [u.slice(0, 2)]); L.feedback('info', 'Indice', 'Joue la pièce qui clignote.'); }
          else { b.setMarks('pulse', []); b.setArrows([[u.slice(0, 2), u.slice(2, 4), 'b']]); L.feedback('info', 'Indice', 'Joue le coup de la flèche bleue.'); }
        };
        if (hintMove) return go(hintMove);
        L.feedback('info', 'Hector réfléchit...', null);
        Engine.run({ type: 'think', fen: st.fen, moves: hist, opts: { time: 1200 } }).then(function (r) { hintMove = r.best; go(r.best); });
      },
      destroy: function () { dead = true; b.disable(); }
    };
  }

  /* Ouverture jouée coup par coup */
  function runLine(L, st, api) {
    var b = L.board, pos = new C.Position(st.fen), side = st.side === 'b' ? 1 : 0, i = 0, dead = false, tries = 0, hintLevel = 0;
    App.debug = { pos: pos, kind: 'line' };
    b.setOrient(side); b.setPos(pos, { animate: false });
    var movesBox = h('div', { class: 'moves', 'aria-label': 'Coups joués' });
    L.interact.appendChild(movesBox);
    var sans = [];
    function drawMoves() {
      movesBox.innerHTML = '';
      if (!sans.length) { movesBox.appendChild(h('span', { class: 'muted', text: 'Les coups apparaîtront ici.' })); return; }
      sans.forEach(function (s, k) { if (k % 2 === 0) movesBox.appendChild(h('span', { class: 'n', text: (k / 2 + 1) + '.' })); movesBox.appendChild(h('span', { text: s })); });
    }
    drawMoves();
    function play(u) {
      var m = pos.parseUci(u), cap = pos.b[(m >> 7) & 127];
      sans.push(pos.san(m)); pos.make(m); b.setPos(pos, { move: m }); drawMoves();
      if (pos.inCheck()) Sound.check(); else if (cap) Sound.capture(); else Sound.move();
    }
    var oppP = null;
    function step() {
      if (dead) return;
      if (i >= st.moves.length) { b.disable(); api.onSolved(); return; }
      var mv = st.moves[i];
      if (pos.turn !== side) {
        setTimeout(function () {
          if (dead) return;
          play(mv.u);
          // l'annonce nomme déjà le camp : l'explication ne le répète pas (« Les noirs jouent e5. Ils prennent le centre. »)
          var camp = side ? 'Les blancs' : 'Les noirs';
          var why = mv.why && mv.why.indexOf(camp + ' ') === 0 ? 'Ils ' + mv.why.slice(camp.length + 1) : (mv.why || '');
          oppP = h('p', null, h('b', { text: camp + ' jouent ' + sans[sans.length - 1] + '. ' }), why);
          i++;
          // dernier coup de la ligne : on laisse Hector finir sa phrase avant de féliciter
          if (i >= st.moves.length) { L.say([oppP]); oppP = null; Voice.wait(step, 900); }
          else setTimeout(step, 350);
        }, 600);
      } else {
        tries = 0; hintLevel = 0;
        // une seule bulle, dite une seule fois : le coup adverse et son idée (ou la consigne au premier coup), puis la question
        var lead = oppP || (i === 0 && st.text ? h('p', { text: st.text }) : null);
        oppP = null;
        L.say([lead, h('p', { class: 'q', text: 'À toi : ' + mv.q.charAt(0).toLowerCase() + mv.q.slice(1) })]);
        b.enable(side, onMove);
      }
    }
    function onMove(m) {
      if (dead) return;
      var mv = st.moves[i], u = pos.uci(m);
      if (u === mv.u) {
        b.disable(); L.feedback('good', 'Bravo !', null, { quiet: i + 1 >= st.moves.length }); Sound.good();
        play(u); i++;
        b.setArrows([]); b.setMarks('pulse', []);
        setTimeout(function () { L.feedback(null); step(); }, 500);
      } else {
        tries++; api.mistake(); Sound.bad();
        var t = (mv.alt && mv.alt[u]) || quickWhyBad(pos, m) || 'Ce n\'est pas le coup de cette ouverture. Relis bien la question !';
        L.feedback('bad', 'Pas tout à fait', t);
        b.flash((m >> 7) & 127, 'wrong');
        if (tries >= 2) { b.setArrows([[mv.u.slice(0, 2), mv.u.slice(2, 4), 'b']]); }
      }
    }
    // si l'enfant commence, la consigne et la première question forment une seule bulle ; sinon Hector finit sa consigne avant le premier coup adverse
    if (pos.turn === side) step(); else Voice.wait(step, 300);
    return {
      hint: function () {
        if (dead || i >= st.moves.length || pos.turn !== side) return;
        api.hint(); hintLevel++;
        var u = st.moves[i].u;
        if (hintLevel === 1) { b.setMarks('pulse', [u.slice(0, 2)]); L.feedback('info', 'Indice', 'C\'est cette pièce qui doit bouger.'); }
        else { b.setArrows([[u.slice(0, 2), u.slice(2, 4), 'b']]); L.feedback('info', 'Indice', 'Joue le coup de la flèche bleue.'); }
      },
      destroy: function () { dead = true; b.disable(); }
    };
  }

  /* =====================================================================
     Défis
     ===================================================================== */
  function puzzleScreen(p) {
    var set = K.puzzleSets.filter(function (s) { return s.id === p.set; })[0];
    if (!set) { setTimeout(function () { App.go('puzzles'); }); return h('div'); }
    var pz = set.puzzles[p.i], si = K.puzzleSets.indexOf(set);
    var L = new PlayLayout({ title: set.title, kicker: (p.daily ? 'Défi du jour · ' : 'Défi ') + (p.i + 1) + ' / ' + set.puzzles.length, onBack: function () { App.go('puzzles'); } });
    var pos = new C.Position(pz.fen), side = pos.turn, mistakes = 0, hints = 0, ctrl;
    var who = side ? 'Les noirs jouent' : 'Les blancs jouent';
    var text = set.mate ? who + ' et font échec et mat en ' + set.mate + (set.mate > 1 ? ' coups.' : ' coup.') : who + ' : trouve le meilleur coup !';
    if (set.mate && set.mate > 1) text += ' L\'ordinateur jouera la meilleure défense.';
    L.setDots(set.puzzles.length, p.i);
    L.say(text);
    L.bottomBar.appendChild(h('span', { class: 'muted', text: 'Tu joues les ' + (side ? 'noirs' : 'blancs') }));
    var st = { fen: pz.fen, sol: pz.sol, mode: pz.mode || (set.mate ? 'mate' : 'exact'), mate: set.mate, hint: pz.hint, text: text };
    var nextBtn = btn('Défi suivant', 'next', function () {
      var ni = p.i + 1;
      if (ni < set.puzzles.length) App.go('puzzle', { set: set.id, i: ni }); else App.go('puzzles');
    }, 'primary grow');
    var api = {
      mistake: function () { mistakes++; if (mistakes === 2) L.setActions([hintBtn, solBtn, retryBtn]); },
      hint: function () { hints++; Store.d.stats.hints++; },
      onSolved: function (mated) {
        var key = puzzleKey(set.id, p.i), errs = mistakes + hints, stars = errs === 0 ? 3 : errs === 1 ? 2 : 1;
        var prev = Store.d.puzzles[key];
        var base = { mat1: 10, meilleur: 15, mat2: 20, mat3: 30 }[set.id] || 10, gain;
        if (!prev) { gain = errs === 0 ? base : Math.round(base * 0.6); Store.d.stats.puzzles++; } else gain = 2;
        Store.d.puzzles[key] = Math.max(stars, prev || 0);
        if (p.daily && !Store.d.daily.done) { Store.d.daily.done = true; gain += 15; }
        addXP(gain);
        checkPuzzleBadges();
        touchStreak();
        Store.save();
        L.feedback('good', mated ? 'Échec et mat !' : 'Bravo, tu as trouvé !', '+' + gain + ' XP');
        var sr = starsRow(stars); sr.style.marginTop = '4px';
        L.fb.firstChild.querySelector('div').appendChild(sr);
        if (stars === 3) confetti();
        L.setActions([retryBtn, nextBtn]);
        flushRewardsAsToasts();
        // déblocage d'une nouvelle série ?
        K.puzzleSets.forEach(function (s2, j) { if (j > si && setUnlocked(j) && setSolvedCount(s2) === 0 && !Store.d.badges['set-' + s2.id]) { Store.d.badges['set-' + s2.id] = today(); toast('Nouvelle série débloquée : ' + s2.title, icon('star')); } });
      }
    };
    var hintBtn = btn('Indice', 'bulb', function () { if (ctrl) ctrl.hint(); });
    var retryBtn = btn('Recommencer', 'retry', function () { App.go('puzzle', p); });
    var solBtn = btn('Solution', 'eye', function () {
      hints += 3;
      if (ctrl) ctrl.destroy();
      L.say(text);
      L.feedback('info', 'Regarde bien la solution...', null);
      var sp = new C.Position(pz.fen), b = L.board;
      b.setPos(sp, { animate: false }); b.setArrows([]); b.clearMarks();
      Engine.run({ type: 'think', fen: pz.fen, moves: [], opts: set.mate ? { depth: 2 * set.mate + 1, time: 4000 } : { depth: 5, time: 2000 } }).then(function (r) {
        var line = r.pv.slice(0, set.mate ? 2 * set.mate - 1 : Math.max(1, pz.sol.length)), k = 0, sans = [];
        (function nxt() {
          if (k >= line.length) { L.feedback('info', 'Solution : ' + sans.join(' '), 'Recommence pour la trouver toi-même !'); return; }
          var m = sp.parseUci(line[k++]); sans.push(sp.san(m)); sp.make(m); b.setPos(sp, { move: m }); Sound.move();
          setTimeout(nxt, 1100);
        })();
      });
      L.setActions([retryBtn, nextBtn]);
    });
    L.setActions([hintBtn, retryBtn]);
    App.cleanup = function () { if (ctrl) ctrl.destroy(); };
    setTimeout(function () { ctrl = runFind(L, st, api); L.say(text); }, 0);
    return L.el;
  }

  /* Déroulé commun d'un défi : indice, solution, recommencer, suivant. */
  function puzzleRunner(L, st, cfg) {
    var mistakes = 0, hints = 0, ctrl = null, finished = false;
    var nextBtn = btn(cfg.nextLabel || 'Défi suivant', 'next', cfg.next, 'primary grow');
    var hintBtn = btn('Indice', 'bulb', function () { if (ctrl) ctrl.hint(); });
    var retryBtn = btn('Recommencer', 'retry', cfg.retry);
    var solBtn = btn('Solution', 'eye', function () {
      if (finished) return;
      finished = true;
      if (ctrl) ctrl.destroy();
      if (cfg.onShown) cfg.onShown();
      L.feedback('info', 'Regarde bien la solution...', null);
      var sp = new C.Position(st.fen), b = L.board, k = 0, sans = [];
      b.setPos(sp, { animate: false }); b.setArrows([]); b.clearMarks();
      var lineP = cfg.line ? Promise.resolve(cfg.line) : Engine.run({ type: 'think', fen: st.fen, moves: [], opts: st.mate ? { depth: 2 * st.mate + 1, time: 4000 } : { depth: 5, time: 2000 } }).then(function (r) { return r.pv.slice(0, st.mate ? 2 * st.mate - 1 : Math.max(1, st.sol.length)); });
      lineP.then(function (line) {
        (function nxt() {
          if (k >= line.length) { L.feedback('info', 'Solution : ' + sans.join(' '), cfg.shownText || 'Recommence pour la trouver toi-même !'); return; }
          var m = sp.parseUci(line[k++]); if (!m) return;
          sans.push(sp.san(m)); sp.make(m); b.setPos(sp, { move: m }); Sound.move();
          setTimeout(nxt, 1100);
        })();
      });
      L.setActions([retryBtn, nextBtn]);
    });
    var api = {
      mistake: function () { mistakes++; if (mistakes === 2) L.setActions([hintBtn, solBtn, retryBtn]); },
      hint: function () { hints++; Store.d.stats.hints++; },
      onSolved: function (mated) {
        if (finished) return;
        finished = true;
        var r = cfg.onSolved({ mistakes: mistakes, hints: hints, mated: mated });
        L.feedback('good', r.title, r.text);
        if (r.stars) { var sr = starsRow(r.stars); sr.style.marginTop = '4px'; L.fb.firstChild.querySelector('div').appendChild(sr); }
        if (r.stars === 3) confetti();
        L.setActions([retryBtn, nextBtn]);
        flushRewardsAsToasts();
      }
    };
    L.setActions([hintBtn, retryBtn]);
    App.cleanup = function () { if (ctrl) ctrl.destroy(); };
    setTimeout(function () { ctrl = runFind(L, st, api); L.say(cfg.say || st.text); }, 0);
  }

  var GOOD_IDEAS = { gratuit: 1, fourchette: 1, clouage: 1, enfilade: 1, decouverte: 1, defenseur: 1, sacrifice: 1, promotion: 1, 'pare-mat': 1 };
  function bankPuzzleScreen(p) {
    var theme = p.theme ? PZT[p.theme] : null;
    var pz = p.id ? BANK_BY_ID[p.id] : pickBankPuzzle(p.theme);
    if (!pz) { setTimeout(function () { App.go('puzzles'); }); return h('div'); }
    if (!p.id) { p.id = pz.id; App.params = p; }
    var d = Store.d, pos = new C.Position(pz.fen), side = pos.turn, ask = PZT[pz.theme];
    var who = side ? 'Tu as les noirs' : 'Tu as les blancs';
    var text = who + ' : ' + (pz.mate ? 'fais échec et mat en ' + pz.mate + (pz.mate > 1 ? ' coups.' : ' coup.') : (theme && ask ? ask.ask + ' !' : 'trouve le meilleur coup !'));
    if (pz.mate > 1 || (!pz.mate && pz.sol.length > 1)) text += ' L\'ordinateur jouera la meilleure défense.';
    var title = p.daily ? 'Défi du jour' : theme ? theme.title : 'Défis surprise';
    var L = new PlayLayout({ title: title, kicker: 'Défi de niveau ' + pz.rating, onBack: function () { App.go('puzzles'); } });
    L.bottomBar.appendChild(h('span', { class: 'muted', text: 'Tu joues les ' + (side ? 'noirs' : 'blancs') + ' · ton niveau : ' + (d.prating || 500) }));
    var st = { fen: pz.fen, sol: pz.sol, mode: pz.mate ? 'mate' : 'best', mate: pz.mate, tol: 80, text: text,
      hint: pz.mate ? 'Cherche d\'abord tous les échecs possibles.' : 'Pose-toi la question 2 : quelles sont mes possibilités ? Regarde les échecs, les prises et les attaques.' };
    function idea() {
      if (pz.mate) return pz.mate === 1 ? '' : 'Ton attaque a forcé le mat en ' + pz.mate + ' coups.';
      var q = new C.Position(pz.fen), m = q.parseUci(pz.sol[0]), dm = C.describeMove(q, m);
      return GOOD_IDEAS[dm.theme] ? dm.san + '. Ce coup ' + dm.text : '';
    }
    puzzleRunner(L, st, {
      line: pz.sol,
      next: function () { App.go('puzzle', { src: 'bank', theme: p.theme }); },
      nextLabel: p.daily ? 'Autres défis' : 'Défi suivant',
      retry: function () { App.go('puzzle', { src: 'bank', theme: p.theme, id: pz.id, daily: p.daily }); },
      onShown: function () {
        if (!d.bankSeen[pz.id]) { d.bankSeen[pz.id] = 1; updateRating(pz, 0); }
        pushRecent(pz.id); Store.save();
      },
      onSolved: function (s) {
        var errs = s.mistakes + s.hints, stars = errs === 0 ? 3 : errs === 1 ? 2 : 1;
        var first = !d.bankSeen[pz.id], prev = d.bank[pz.id];
        d.bankSeen[pz.id] = 1; d.bank[pz.id] = Math.max(stars, prev || 0);
        pushRecent(pz.id);
        var delta = first ? updateRating(pz, errs === 0 ? 1 : errs === 1 ? 0.6 : 0.3) : 0;
        var gain = first ? Math.round((6 + pz.rating / 80) * (errs === 0 ? 1 : 0.6)) : 2;
        if (p.daily && !d.daily.done) { d.daily.done = true; gain += 15; }
        if (first) d.stats.puzzles++;
        if (s.mated) d.stats.mates++;
        addXP(gain); checkPuzzleBadges(); touchStreak(); Store.save();
        var lvl = delta ? ' Ton niveau : ' + d.prating + ' (' + (delta > 0 ? '+' : '') + delta + ').' : '';
        var id = idea();
        return { title: s.mated ? 'Échec et mat !' : 'Bravo, tu as trouvé !', text: (id ? id + ' ' : '') + '+' + gain + ' XP.' + lvl, stars: stars };
      }
    });
    return L.el;
  }

  function mistakeScreen(p) {
    var queue = p.queue || mistakesDue().map(function (m) { return m.id; });
    if (!p.queue) { p.queue = queue; App.params = p; }
    var i = p.i || 0;
    var item = (Store.d.mistakes || []).filter(function (m) { return m.id === queue[i]; })[0];
    if (!item) { setTimeout(function () { App.go('puzzles'); }); return h('div'); }
    var lv = K.levels[(item.level || 1) - 1];
    var L = new PlayLayout({ title: 'Mes erreurs', kicker: 'Erreur ' + (i + 1) + ' sur ' + queue.length, onBack: function () { App.go('puzzles'); } });
    L.setDots(queue.length, i);
    var pos = new C.Position(item.fen), side = pos.turn, pm = pos.parseUci(item.played);
    L.bottomBar.appendChild(h('span', { class: 'muted', text: 'Tu joues les ' + (side ? 'noirs' : 'blancs') }));
    var say = [h('p', { class: 'q', text: 'Une erreur à corriger' }),
      h('p', { text: 'Contre ' + lv.name + ', au coup ' + item.moveNo + ', tu avais joué ' + item.playedSan + ' (flèche rouge). Trouve un meilleur coup !' })];
    var q = item.question;
    var st = { fen: item.fen, sol: [item.best], mode: 'best', tol: 100, text: 'Trouve un meilleur coup que ' + item.playedSan + ' !',
      arrows: pm ? [[sqn(pm & 127), sqn((pm >> 7) & 127), 'r']] : [],
      hint: q ? 'Pose-toi la question ' + q + ' : ' + C.QUESTIONS[q].charAt(0).toLowerCase() + C.QUESTIONS[q].slice(1) : null };
    var last = i >= queue.length - 1;
    puzzleRunner(L, st, {
      say: say,
      nextLabel: last ? 'Terminer' : 'Erreur suivante',
      next: function () {
        if (!last) { App.go('puzzle', { src: 'erreurs', queue: queue, i: i + 1 }); return; }
        App.go('puzzles'); toast('Bravo, tu as rejoué tes erreurs du jour !', icon('check'));
      },
      retry: function () { App.go('puzzle', { src: 'erreurs', queue: queue, i: i }); },
      line: [item.best],
      shownText: item.idea || 'Recommence pour le jouer toi-même !',
      onShown: function () { reviewMistake(item, 'shown'); Store.save(); },
      onSolved: function (s) {
        var clean = s.mistakes + s.hints === 0;
        var next = reviewMistake(item, clean ? 'clean' : 'ok');
        var gain = clean ? 8 : 4;
        addXP(gain); touchStreak(); Store.save();
        return { title: clean ? 'Erreur corrigée !' : 'Bien joué !', text: (item.idea ? item.idea + ' ' : '') + next + ' +' + gain + ' XP', stars: clean ? 3 : 2 };
      }
    });
    return L.el;
  }

  /* =====================================================================
     Partie contre l'ordinateur
     ===================================================================== */
  function gameScreen(p) {
    var lv = K.levels[(p.level || 1) - 1], kid = p.color === 'b' ? 1 : 0, d = Store.d;
    var L = new PlayLayout({ title: 'Contre ' + lv.name, kicker: 'Partie · niveau ' + lv.id, onBack: function () { if (hist.length && !over) confirmLeave(); else App.go('play'); } });
    var pos = new C.Position(), hist = p.hist ? p.hist.slice() : [], sans = [], over = false, thinking = false, token = 0, dead = false;
    App.debug = { kind: 'game', get pos() { return pos; }, get thinking() { return thinking; }, get over() { return over; } };
    var hintLevel = 0, hintMove = null, qUsed = {}, takebacks = 0, pendingWarn = null;
    hist.forEach(function (u) { var m = pos.parseUci(u); sans.push(pos.san(m)); pos.make(m); });
    var b = L.board;
    b.setOrient(kid); b.setPos(pos, { animate: false });
    var think = h('span', { class: 'thinking', hidden: true }, h('i'), h('i'), h('i'));
    L.topBar.appendChild(h('span', { class: 'ava', text: ANIMALS[lv.animal] }));
    L.topBar.appendChild(h('span', { text: lv.name }));
    L.topBar.appendChild(think);
    L.bottomBar.appendChild(h('span', { class: 'ava', text: d.avatar }));
    L.bottomBar.appendChild(h('span', { text: (d.name || 'Toi') + ' · ' + (kid ? 'noirs' : 'blancs') }));
    var answer = h('div', { class: 'answer', hidden: true });
    var qBox = h('div', { class: 'questions' });
    var qs = ['Que menace mon adversaire ?', 'Quelles sont mes possibilités ?', 'Quel est mon meilleur coup ?'];
    var qBtns = qs.map(function (q, i) { return h('button', { class: 'qbtn', 'aria-pressed': 'false', onclick: function () { askQ(i + 1); } }, h('span', { class: 'n', text: String(i + 1) }), q); });
    qBtns.forEach(function (x) { qBox.appendChild(x); });
    if (d.settings.reflect) { L.interact.appendChild(qBox); L.interact.appendChild(answer); }
    var movesBox = h('div', { class: 'moves', 'aria-label': 'Coups joués' });
    var hintBtn = btn('Indice', 'bulb', hint), undoBtn = btn('Annuler', 'undo', undo), resignBtn = btn('Abandonner', 'flag', resign);
    L.setActions([hintBtn, undoBtn, resignBtn]);
    L.actions.parentNode.appendChild(movesBox);
    App.cleanup = function () { dead = true; b.disable(); };
    function drawMoves() {
      movesBox.innerHTML = '';
      if (!sans.length) { movesBox.appendChild(h('span', { class: 'muted', text: 'Les coups apparaîtront ici.' })); return; }
      sans.forEach(function (s, k) { if (k % 2 === 0) movesBox.appendChild(h('span', { class: 'n', text: (k / 2 + 1) + '.' })); movesBox.appendChild(h('span', { class: k === sans.length - 1 ? 'cur' : '', text: s })); });
      movesBox.scrollTop = movesBox.scrollHeight;
    }
    function resetHelp() {
      hintLevel = 0; hintMove = null;
      b.setArrows([]); b.setMarks('pulse', []); b.setMarks('red', []); b.setMarks('green', []);
      qBtns.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      answer.hidden = true;
    }
    function apply(m, uci) {
      var cap = pos.b[(m >> 7) & 127] || ((m >> 17) & C.F_EP);
      sans.push(pos.san(m)); pos.make(m); hist.push(uci);
      b.setPos(pos, { move: m });
      if (pos.inCheck()) Sound.check(); else if (cap) Sound.capture(); else Sound.move();
      drawMoves();
    }
    function kidTurn() {
      if (dead || over) return;
      resetHelp();
      var t = C.threats(pos);
      if (t.inCheck) L.say([h('p', { class: 'q', text: 'Échec !' }), 'Ton roi est attaqué. Tu dois le sauver : bouge-le, bloque l\'échec ou prends la pièce qui attaque.']);
      else if (sans.length === 0) L.say(['À toi de commencer ! ' + (d.settings.reflect ? 'Avant chaque coup, pose-toi les 3 questions.' : '')]);
      else L.say([h('p', null, h('b', { text: lv.name + ' a joué ' + sans[sans.length - 1] + '.' })),
        !d.settings.reflect ? 'À toi de jouer !'
          : h('p', null, 'À toi ! ', h('span', sans.length > 4 ? { 'data-nospeak': '' } : null, 'Commence par la question 1 : que menace ton adversaire ?'))]);
      b.enable(kid, onKidMove);
    }
    function onKidMove(m) {
      if (dead || over || thinking) return;
      var uci = pos.uci(m);
      b.disable();
      if (d.settings.coach && hist.length >= 1) {
        // le coach regarde le coup avant de le valider
        var my = ++token;
        L.say('Le coach regarde ton coup...');
        var preview = pos.copy(); preview.make(m); b.setPos(preview, { move: m }); Sound.move();
        Engine.run({ type: 'coachCheck', fen: C.START, moves: hist, uci: uci, depth: 3, time: 450 }).then(function (r) {
          if (dead || my !== token) return;
          if (r.warn && r.msgs) {
            Sound.bad();
            b.setArrows((r.arrows || []).map(function (a) { return { from: a.from, to: a.to, color: 'o' }; }));
            L.say([h('p', { class: 'q', text: 'Attends ! Es-tu sûr ?' }), r.msgs.join(' ')]);
            pendingWarn = { m: m, uci: uci };
            L.setActions([btn('Changer de coup', 'undo', function () { pendingWarn = null; b.setArrows([]); b.setPos(pos, { animate: true, keepLast: true }); L.setActions([hintBtn, undoBtn, resignBtn]); kidTurn(); }, 'primary'),
              btn('Je le joue quand même', null, function () { pendingWarn = null; b.setArrows([]); L.setActions([hintBtn, undoBtn, resignBtn]); b.setPos(pos, { animate: false, keepLast: true }); commit(m, uci); })]);
          } else { b.setPos(pos, { animate: false, keepLast: true }); commit(m, uci, true); }
        });
      } else commit(m, uci);
    }
    function commit(m, uci, quiet) {
      if (quiet) { sans.push(pos.san(m)); pos.make(m); hist.push(uci); b.setPos(pos, { move: m, animate: false }); if (pos.inCheck()) Sound.check(); drawMoves(); }
      else apply(m, uci);
      resetHelp();
      if (checkOver()) return;
      engineTurn();
    }
    function engineTurn() {
      if (dead || over) return;
      thinking = true; think.hidden = false; b.disable();
      L.say(lv.name + ' réfléchit...');
      var my = ++token, t0 = Date.now();
      Promise.all([Engine.run({ type: 'think', fen: C.START, moves: hist, opts: lv.opts }), sleep(700 + Math.random() * 500)]).then(function (r) {
        if (dead || my !== token) return;
        thinking = false; think.hidden = true;
        var m = pos.parseUci(r[0].best);
        if (!m) return;
        apply(m, r[0].best);
        if (!checkOver()) kidTurn();
        void t0;
      });
    }
    function checkOver() {
      var st = pos.status();
      if (!st.over) return false;
      over = true; b.disable();
      var res = st.reason === 'mat' ? (st.winner === kid ? 'win' : 'loss') : 'draw';
      finish(res, st.reason);
      return true;
    }
    function finish(res, reason) {
      over = true; b.disable(); think.hidden = true;
      var gid = 'g' + Date.now();
      d.games.unshift({ id: gid, date: today(), level: lv.id, color: kid ? 'b' : 'w', moves: hist.slice(), result: res, reason: reason });
      if (d.games.length > 12) d.games.length = 12;
      d.ai.played++;
      var gain = 5;
      var unlockedBefore = levelUnlocked(lv.id + 1);
      if (res === 'win') {
        d.ai.wins[lv.id] = (d.ai.wins[lv.id] || 0) + 1; gain += 20 * lv.id;
        award('victoire-1'); if (lv.id >= 3) award('victoire-3'); if (lv.id >= 5) award('victoire-5'); if (lv.id >= 6) award('victoire-6');
        if (reason === 'mat') { d.stats.mates++; award('premier-mat'); }
      } else if (res === 'draw') { d.ai.draws++; gain += 8 * lv.id; } else d.ai.losses++;
      addXP(gain); touchStreak(); Store.save();
      var newLevel = !unlockedBefore && lv.id < 6 && levelUnlocked(lv.id + 1) ? K.levels[lv.id] : null;
      var title = res === 'win' ? 'Tu as gagné !' : res === 'draw' ? 'Match nul' : 'Perdu... mais tu progresses !';
      var why = { mat: res === 'win' ? 'Échec et mat ! Bravo.' : lv.name + ' a fait échec et mat.', pat: 'Pat : le roi ne peut plus bouger sans être en échec.', materiel: 'Il ne reste pas assez de pièces pour faire mat.', '50coups': '50 coups sans prise ni coup de pion.', repetition: 'La même position est revenue 3 fois.', abandon: 'Tu as abandonné. Ce n\'est pas grave : chaque partie t\'apprend quelque chose.' }[reason] || '';
      if (res === 'win') { Sound.win(); confetti(); } else Sound.bad();
      Analysis.start(gid, false).then(function (r) {
        if (r && r.harvested) toast('Hector a gardé ' + r.harvested + (r.harvested > 1 ? ' erreurs' : ' erreur') + ' de ta partie : retrouve-les dans Défis.', icon('retry'));
      }, function () { /* l'analyse se fera quand l'enfant l'ouvrira */ });
      var m = modal([h('div', { class: 'ava-big', text: ANIMALS[lv.animal] }), h('h2', { text: title }), h('p', { class: 'muted', text: why }),
        h('div', { class: 'xp', text: '+' + gain + ' XP' }),
        newLevel ? h('div', { class: 'newbadge' }, h('div', { class: 'medal', style: { fontSize: '26px' }, text: ANIMALS[newLevel.animal] }), h('div', null, h('b', { text: 'Nouvel adversaire : ' + newLevel.name }), h('div', { class: 'muted', text: newLevel.desc }))) : null,
        rewardsNodes(),
        h('p', { text: 'Regarde l\'analyse : Hector te montre tes meilleurs coups et tes erreurs.' }),
        h('div', { class: 'actions' },
          btn('Analyser la partie', 'eye', function () { m.close(); App.go('analysis', { id: gid }); }, 'primary'),
          btn('Rejouer', 'retry', function () { m.close(); App.go('game', { level: newLevel ? newLevel.id : lv.id, color: p.color }); }),
          btn('Menu', 'back', function () { m.close(); App.go('play'); }))], { speak: title + ' ' + why });
    }
    function hint() {
      if (over || thinking || pos.turn !== kid || pendingWarn) return;
      hintLevel++; d.stats.hints++;
      var go = function (u) {
        if (dead) return;
        if (hintLevel === 1) { b.setMarks('pulse', [u.slice(0, 2)]); L.say([h('p', { class: 'q', text: 'Indice' }), 'Regarde la pièce qui clignote. Où peut-elle aller pour être utile ?']); }
        else { b.setMarks('pulse', []); b.setArrows([[u.slice(0, 2), u.slice(2, 4), 'b']]); L.say([h('p', { class: 'q', text: 'Indice' }), 'Hector jouerait ' + pos.san(pos.parseUci(u)) + ' (flèche bleue). Comprends-tu pourquoi ?']); }
      };
      if (hintMove) return go(hintMove);
      L.say('Hector réfléchit...');
      Engine.run({ type: 'think', fen: C.START, moves: hist, opts: { depth: 6, time: 1200 } }).then(function (r) { hintMove = r.best; go(r.best); });
    }
    function undo() {
      if (over || thinking || pendingWarn) return;
      var n = pos.turn === kid ? 2 : 1;
      if (hist.length - n < (kid === 1 ? 1 : 0)) return;
      for (var i = 0; i < n; i++) { hist.pop(); sans.pop(); }
      pos = new C.Position(); hist.forEach(function (u) { pos.make(pos.parseUci(u)); });
      takebacks++; d.stats.takebacks++;
      b.setPos(pos, { animate: true }); drawMoves();
      if (pos.turn === kid) kidTurn(); else engineTurn();
    }
    function resign() {
      if (over) return;
      L.say([h('p', { class: 'q', text: 'Tu veux vraiment abandonner ?' }), 'Tu peux aussi demander un indice ou annuler ton dernier coup.']);
      L.setActions([btn('Oui, j\'abandonne', 'flag', function () { token++; finish('loss', 'abandon'); }), btn('Non, je continue', null, function () { L.setActions([hintBtn, undoBtn, resignBtn]); if (pos.turn === kid) kidTurn(); }, 'primary')]);
    }
    function confirmLeave() {
      L.say([h('p', { class: 'q', text: 'Quitter la partie ?' }), 'La partie ne sera pas enregistrée.']);
      L.setActions([btn('Quitter', 'back', function () { App.go('play'); }), btn('Continuer', null, function () { L.setActions([hintBtn, undoBtn, resignBtn]); if (pos.turn === kid && !thinking) kidTurn(); }, 'primary')]);
    }
    function askQ(n) {
      if (over || thinking || pos.turn !== kid) return;
      qBtns.forEach(function (x, i) { x.setAttribute('aria-pressed', i === n - 1 ? 'true' : 'false'); });
      var key = hist.length + ':' + n;
      if (!qUsed[key]) { qUsed[key] = 1; d.stats.questions++; if (d.stats.questions % 2 === 0) addXP(1); if (d.stats.questions >= 20) award('penseur'); Store.save(); flushRewardsAsToasts(); }
      answer.hidden = false; answer.innerHTML = '';
      b.setArrows([]); b.setMarks('red', []); b.setMarks('green', []); b.setMarks('pulse', []);
      if (n === 1) {
        var t = C.threats(pos), arrows = [], items = [];
        if (t.inCheck) items.push('Ton roi est en échec ! Sauve-le d\'abord.');
        if (t.mate) { arrows.push([sqn(t.mate & 127), sqn((t.mate >> 7) & 127), 'r']); items.push('Danger : ' + lv.name + ' menace de faire échec et mat avec ' + t.mateSan + ' !'); }
        t.danger.slice(0, 3).forEach(function (dg) {
          arrows.push([sqn(dg.by), sqn(dg.sq), 'o']);
          items.push(C.NAME_TON[dg.type].replace(/^t/, 'T') + ' en ' + sqn(dg.sq) + ' est attaqué' + (dg.type === 4 || dg.type === 5 ? 'e' : '') + (dg.defended ? ' par une pièce moins chère.' : ' et personne ne le protège.'));
        });
        b.setArrows(arrows); b.setMarks('red', t.danger.slice(0, 3).map(function (x) { return x.sq; }));
        if (!items.length) items.push('Rien de grave : aucune de tes pièces n\'est en danger. Tu peux penser à ton plan !');
        answer.appendChild(h('ul', null, items.map(function (x) { return h('li', { text: x }); })));
      } else if (n === 2) {
        var po = C.possibilities(pos), arr = [], lines = [];
        if (po.mate) { arr.push([sqn(po.mate & 127), sqn((po.mate >> 7) & 127), 'g']); lines.push('Tu peux faire échec et mat ! Cherche bien...'); }
        var good = po.captures.filter(function (c) { return c.good === true; });
        good.slice(0, 3).forEach(function (c) { arr.push([sqn(c.m & 127), sqn((c.m >> 7) & 127), 'g']); });
        po.checks.slice(0, 3).forEach(function (m) { if (m !== po.mate) arr.push([sqn(m & 127), sqn((m >> 7) & 127), 'p']); });
        po.attacks.slice(0, 2).forEach(function (a) { arr.push([sqn(a.m & 127), sqn((a.m >> 7) & 127), 'b']); });
        if (!po.mate) {
          lines.push(po.checks.length ? po.checks.length + ' échec' + (po.checks.length > 1 ? 's' : '') + ' possible' + (po.checks.length > 1 ? 's' : '') + ' (flèches violettes).' : 'Aucun échec possible.');
          lines.push(good.length ? good.length + ' prise' + (good.length > 1 ? 's' : '') + ' intéressante' + (good.length > 1 ? 's' : '') + ' (flèches vertes).' : (po.captures.length ? 'Des prises existent, mais attention : la pièce est protégée.' : 'Aucune prise possible.'));
          if (po.attacks.length) lines.push('Des coups qui attaquent une pièce adverse (flèches bleues).');
        }
        b.setArrows(arr.slice(0, 7));
        answer.appendChild(h('ul', null, lines.map(function (x) { return h('li', { text: x }); })));
      } else {
        answer.appendChild(h('p', { text: 'Choisis ton coup parmi tes idées. Avant de le jouer, vérifie : ma pièce sera-t-elle en sécurité sur sa nouvelle case ? Pourquoi ce coup est-il le meilleur ?' }));
      }
      Voice.speak(qs[n - 1] + ' ' + answer.textContent.replace(/\(flèches? [a-z]+\)/g, ''));
    }
    drawMoves();
    setTimeout(function () { if (pos.turn === kid) kidTurn(); else engineTurn(); }, 300);
    return L.el;
  }

  /* =====================================================================
     Analyse d'une partie
     ===================================================================== */
  function analysisScreen(p) {
    var g = Store.d.games.filter(function (x) { return x.id === p.id; })[0];
    if (!g) { setTimeout(function () { App.go('play'); }); return h('div'); }
    var lv = K.levels[g.level - 1], kid = g.color === 'b' ? 1 : 0;
    var L = new PlayLayout({ title: 'Analyse', kicker: 'Partie contre ' + lv.name, onBack: function () { App.go('play'); } });
    var b = L.board, ply = 0, dead = false, items = Analysis.ready(g) ? g.analysis : null, positions = [], sans = [], playing = null;
    b.setOrient(kid);
    var pos = new C.Position();
    positions.push(pos.copy());
    g.moves.forEach(function (u) { var m = pos.parseUci(u); sans.push(pos.san(m)); pos.make(m); positions.push(pos.copy()); });
    App.cleanup = function () { dead = true; clearTimeout(playing); };
    var nav = h('div', { class: 'actions' });
    var counter = h('span', { class: 'counter' });
    L.bottomBar.appendChild(counter);
    var movesBox = h('div', { class: 'moves' });
    var momentsBox = h('div', { class: 'moments' });
    function show(n, o) {
      ply = clamp(n, 0, positions.length - 1);
      var prevMove = ply > 0 ? positions[ply - 1].parseUci(g.moves[ply - 1]) : null;
      b.setPos(positions[ply], { move: prevMove, animate: !!(o && o.animate) });
      if (!(o && o.keepArrows)) b.setArrows([]);
      counter.textContent = ply === 0 ? 'Début de la partie' : 'Coup ' + Math.ceil(ply / 2) + ' · ' + sans[ply - 1];
      drawMoves();
    }
    function drawMoves() {
      movesBox.innerHTML = '';
      sans.forEach(function (s, k) {
        if (k % 2 === 0) movesBox.appendChild(h('span', { class: 'n', text: (k / 2 + 1) + '.' }));
        var it = items && items[k], cls = it && it.cls && (it.cls === 'gaffe' ? 'm-gaffe' : it.cls === 'erreur' ? 'm-erreur' : it.cls === 'super' ? 'm-super' : '');
        movesBox.appendChild(h('button', { class: (cls || '') + (k === ply - 1 ? ' cur' : ''), onclick: function () { show(k + 1); } }, s + (it && it.cls === 'gaffe' ? '??' : it && it.cls === 'erreur' ? '?' : it && it.cls === 'super' ? '!' : '')));
      });
    }
    function moment(it, el) {
      Array.prototype.forEach.call(momentsBox.children, function (x) { x.setAttribute('aria-pressed', x === el ? 'true' : 'false'); });
      show(it.ply);
      if (it.cls === 'super') {
        var m = positions[it.ply].parseUci(it.uci);
        b.setArrows([[sqn(m & 127), sqn((m >> 7) & 127), 'g']]);
        L.say([h('p', { class: 'q', text: 'Super coup : ' + it.san }), h('p', { text: it.idea ? 'Bravo ! ' + it.idea.replace(/^\S+\. Ce coup/, 'Ce coup') : (it.msgs || []).join(' ') })]);
        L.setActions([btn('Voir le coup', 'play', function () { show(it.ply + 1, { animate: true }); })]);
        return;
      }
      b.setArrows((it.arrows || []).map(function (a) { return { from: a.from, to: a.to, color: a.color === 'red' ? 'r' : a.color === 'green' ? 'g' : 'o' }; }));
      var cols = (it.arrows || []).map(function (a) { return a.color; });
      var legend = ['Flèche rouge : ton coup.'];
      if (cols.indexOf('green') >= 0) legend.push('Flèche verte : le meilleur coup.');
      if (cols.indexOf('orange') >= 0) legend.push('Flèche orange : la réponse dangereuse.');
      var parts = [h('p', { class: 'q', text: (it.cls === 'gaffe' ? 'Gaffe' : 'Erreur') + ' : ' + it.san })];
      if (it.why) {
        parts.push(h('p', null, h('b', { text: 'Ce qui s\'est passé : ' }), it.why));
        if (it.idea) parts.push(h('p', null, h('b', { text: 'La bonne idée : ' }), it.idea));
        if (it.question) parts.push(h('p', { class: 'qhint' }, h('span', { class: 'qnum q' + it.question, 'data-nospeak': '', text: String(it.question) }), 'La question qui t\'aurait aidé : « ' + C.QUESTIONS[it.question] + ' »'));
      } else parts.push(h('p', { text: (it.msgs || []).join(' ') }));
      parts.push(h('p', { class: 'muted', 'data-nospeak': '1', text: legend.join(' ') }));
      var key = it.fen ? it.fen.split(' ').slice(0, 4).join(' ') : null;
      if (key && (Store.d.mistakes || []).some(function (x) { return x.key === key && !x.done; })) parts.push(h('p', { class: 'muted', 'data-nospeak': '1', text: 'Hector a rangé cette erreur dans « Mes erreurs » : tu la rejoueras dans les défis.' }));
      L.say(parts);
      L.setActions([
        btn('Mon coup', 'play', function () { show(it.ply + 1, { animate: true }); }),
        btn('Le meilleur', 'eye', function () { playLine(it.ply, it.pv || [it.best]); }),
        btn('Rejoue ce moment', 'retry', function () { practice(it); }, 'primary')]);
    }
    function playLine(from, line) {
      clearTimeout(playing);
      var sp = positions[from].copy(), k = 0;
      b.setPos(sp, { animate: false }); b.setArrows([]);
      (function nxt() {
        if (dead || k >= line.length || k >= 5) return;
        var m = sp.parseUci(line[k++]); if (!m) return;
        sp.make(m); b.setPos(sp, { move: m }); Sound.move();
        playing = setTimeout(nxt, 1000);
      })();
    }
    var practiceCtrl = null;
    function practice(it) {
      if (practiceCtrl) practiceCtrl.destroy();
      show(it.ply);
      L.say('Trouve un meilleur coup que ' + it.san + ' !');
      var st = { fen: positions[it.ply].fen(), sol: [it.best], mode: 'best', tol: 80, text: 'Trouve un meilleur coup que ' + it.san + ' !' };
      practiceCtrl = runFind(L, st, {
        mistake: function () { }, hint: function () { },
        onSolved: function () { L.feedback('good', 'Bravo !', 'Tu as trouvé un bien meilleur coup. La prochaine fois, tu y penseras !'); }
      });
      L.setActions([btn('Indice', 'bulb', function () { practiceCtrl.hint(); }), btn('Retour', 'back', function () { practiceCtrl.destroy(); practiceCtrl = null; L.feedback(null); moment(it, momentsBox.querySelector('[aria-pressed="true"]')); })]);
    }
    function drawResults() {
      L.interact.innerHTML = '';
      var mine = items.filter(function (x) { return x.color === kid; });
      var nS = mine.filter(function (x) { return x.cls === 'super'; }).length, nE = mine.filter(function (x) { return x.cls === 'erreur'; }).length, nG = mine.filter(function (x) { return x.cls === 'gaffe'; }).length;
      L.interact.appendChild(h('div', { class: 'summary' },
        h('span', { class: 'chip', style: { color: 'var(--good-text)' } }, icon('check'), nS + ' super coup' + (nS > 1 ? 's' : '')),
        h('span', { class: 'chip', style: { color: 'var(--warn-text)' } }, nE + ' erreur' + (nE > 1 ? 's' : '')),
        h('span', { class: 'chip', style: { color: 'var(--bad-text)' } }, nG + ' gaffe' + (nG > 1 ? 's' : ''))));
      momentsBox.innerHTML = '';
      var keyItems = mine.filter(function (x) { return x.cls === 'super' || x.cls === 'gaffe' || x.cls === 'erreur'; });
      keyItems.forEach(function (it) {
        var el = h('button', { class: 'moment', 'aria-pressed': 'false' }, h('span', { class: 'tag ' + it.cls, text: it.cls === 'super' ? 'Super' : it.cls === 'gaffe' ? 'Gaffe' : 'Erreur' }), h('span', null, h('b', { text: 'Coup ' + Math.ceil((it.ply + 1) / 2) + ' : ' + it.san }), h('div', { class: 'muted', style: { fontSize: '14.5px' }, text: it.cls === 'super' ? (it.idea ? it.idea.replace(/^\S+\. Ce coup/, 'Ce coup') : (it.msgs || [])[0] || '') : (it.why || (it.msgs || [])[0] || '') })));
        el.addEventListener('click', function () { moment(it, el); });
        momentsBox.appendChild(el);
      });
      L.interact.appendChild(momentsBox);
      L.interact.appendChild(h('div', { class: 'actions' },
        h('button', { class: 'btn icon', 'aria-label': 'Début', onclick: function () { show(0); } }, icon('first')),
        h('button', { class: 'btn icon', 'aria-label': 'Coup précédent', onclick: function () { show(ply - 1); } }, icon('back')),
        h('button', { class: 'btn icon', 'aria-label': 'Coup suivant', onclick: function () { show(ply + 1, { animate: true }); } }, icon('next')),
        h('button', { class: 'btn icon', 'aria-label': 'Fin', onclick: function () { show(positions.length - 1); } }, icon('last'))));
      L.interact.appendChild(movesBox);
      if (!keyItems.length) L.say('Aucune grosse erreur dans cette partie. Bravo ! Navigue dans les coups pour revoir la partie.');
      else if (nG + nE) L.say(['Voici les moments importants de ta partie. Touche une erreur pour comprendre ce qui s\'est passé, puis rejoue-la pour trouver le bon coup.']);
      else L.say('Pas de grosse erreur, et de beaux coups ! Touche un moment pour le revoir.');
      L.setActions([]);
      drawMoves();
      if (keyItems.length) { var first = keyItems.filter(function (x) { return x.cls !== 'super'; })[0] || keyItems[0]; moment(first, momentsBox.children[keyItems.indexOf(first)]); }
    }
    show(positions.length - 1);
    function firstView() {
      if (!g.analyzedOnce) { g.analyzedOnce = true; Store.d.stats.analyses++; addXP(10); if (Store.d.stats.analyses >= 3) award('analyste'); Store.save(); flushRewardsAsToasts(); }
    }
    if (items) setTimeout(function () { firstView(); drawResults(); }, 0);
    else {
      var bar = h('div', { class: 'progress' }, h('i'));
      L.say(Analysis.pending[g.id] ? 'Hector termine l\'analyse de ta partie...' : 'Hector analyse ta partie coup par coup...');
      L.interact.appendChild(bar);
      var onProg = function (pr) { bar.firstChild.style.width = Math.round(pr * 100) + '%'; };
      Analysis.listen(g.id, onProg);
      var prevCleanup = App.cleanup;
      App.cleanup = function () { Analysis.unlisten(g.id, onProg); if (prevCleanup) prevCleanup(); };
      Analysis.start(g.id, !Analysis.pending[g.id]).then(function (r) {
        Analysis.unlisten(g.id, onProg);
        if (dead) return;
        items = r.res; firstView();
        drawResults();
        if (r.harvested) toast('Hector a gardé ' + r.harvested + (r.harvested > 1 ? ' erreurs' : ' erreur') + ' à rejouer dans Défis.', icon('retry'));
      }).catch(function () { if (!dead) L.say('L\'analyse n\'a pas pu se terminer. Réessaie plus tard.'); });
    }
    return L.el;
  }

  /* =====================================================================
     Démarrage
     ===================================================================== */
  function boot() {
    root = document.getElementById('app');
    Players.init();
    // plusieurs joueurs : on demande qui joue avant de charger une progression
    if (Players.ids.length > 1 && !Players.picked() && !boot.asked) {
      boot.asked = true;
      applyTheme();
      whoPlays(function (id) { Players.cur = id; Players.saveIndex(); boot(); });
      return;
    }
    Store.load();
    Voice.pick();
    applyTheme();
    Engine.init();
    touchStreak();
    var hot = window.claude && window.claude.hot;
    var start = function (data) {
      if (data && data.screen && ['learn', 'puzzles', 'play', 'trophies', 'lesson', 'puzzle'].indexOf(data.screen) >= 0) App.go(data.screen, data.params);
      else App.go('learn');
    };
    if (hot && hot.snapshot) { try { hot.snapshot(function () { return { screen: App.screen, params: App.params }; }); } catch (e) { /* rien */ } }
    if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : {});
    Cloud.init();
    setTimeout(function () { Analysis.backfill(); }, 4000);
    document.addEventListener('pointerdown', function () { Sound.init(); }, { once: true });
  }
  var lastOops = 0;
  window.addEventListener('error', function (e) {
    if (!e || !e.error || Date.now() - lastOops < 15000) return; // une erreur de notre programme, pas plus d'un message toutes les 15 secondes
    lastOops = Date.now();
    try { toast('Oups, un petit souci. Si l\'écran reste bloqué, ferme l\'application et rouvre-la.', icon('info')); } catch (err) { /* rien */ }
  });
  window.EchecEtMalin = { App: App, Store: Store, Engine: Engine, Players: Players, release: RELEASE };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

