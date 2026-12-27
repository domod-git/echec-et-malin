# Audit automatique : accessibilité (axe-core), cibles tactiles, débordements, vitesse sur un appareil lent.
import json, time, sys
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB, move
AXE = open('/home/claude/audit/node_modules/axe-core/axe.min.js').read()
GAME = ['e2e4', 'e7e5', 'g1f3', 'd8h4', 'b1c3', 'h4e4', 'f1e2', 'e4c2', 'e1g1', 'c2d1', 'f1d1', 'b8c6', 'd1d7', 'c8d7']
prof = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "xp": 640, "settings": {"sound": False, "voice": True},
        "games": [{"id": "g1", "date": "x", "level": 2, "color": "w", "moves": GAME, "result": "loss", "reason": "abandon"}]}
SCREENS = [('accueil-leçons', "window.EchecEtMalin.App.go('learn')"), ('défis', "window.EchecEtMalin.App.go('puzzles')"),
           ('jouer', "window.EchecEtMalin.App.go('play')"), ('partie', "window.EchecEtMalin.App.go('game', {level: 1, color: 'w'})"),
           ('leçon', "window.EchecEtMalin.App.go('lesson', {w: 'tactique', l: 'fourchette'})"),
           ('défi banque', "window.EchecEtMalin.App.go('puzzle', {src: 'bank', theme: 'mat1'})"),
           ('analyse', "window.EchecEtMalin.App.go('analysis', {id: 'g1'})"), ('trophées', "window.EchecEtMalin.App.go('trophies')")]
TAPS = """() => [...document.querySelectorAll('button, a, input, [role=button], .sq')].filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.disabled; })
  .map(e => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || e.className || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), sq: e.classList.contains('sq') }; })"""
SMALL = """() => { const seen = {}; [...document.querySelectorAll('body *')].forEach(e => { if (!e.childNodes.length) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const r = e.getBoundingClientRect(); if (!r.width) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 14) seen[f] = (seen[f] || 0) + 1; }); return seen; }"""
out = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, vp, scheme in [('téléphone clair', {'width': 390, 'height': 844}, 'light'), ('ordinateur sombre', {'width': 1180, 'height': 820}, 'dark')]:
        ctx = br.new_context(viewport=vp, color_scheme=scheme, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(VOICE_STUB)
        pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
        t0 = time.time(); pg.goto(URL); pg.wait_for_selector('.tabbar, .topbar'); ready = time.time() - t0
        pg.wait_for_timeout(600)
        res = {'prêt_s': round(ready, 2), 'écrans': {}}
        for sname, go in SCREENS:
            pg.evaluate("document.querySelectorAll('.modal-back').forEach(m => m.remove())")
            pg.evaluate(go); pg.wait_for_timeout(900)
            pg.add_script_tag(content=AXE) if not pg.evaluate("!!window.axe") else None
            ax = pg.evaluate("axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }).then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 2).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 150)) })))")
            taps = pg.evaluate(TAPS)
            small = [t for t in taps if not t['sq'] and min(t['w'], t['h']) < 44]
            sq = [t for t in taps if t['sq']]
            res['écrans'][sname] = {'axe': ax, 'petites_cibles': small, 'case_px': sq[0]['w'] if sq else None,
                                   'débordement': pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"), 'petit_texte': pg.evaluate(SMALL)}
        res['erreurs_js'] = errs
        out[name] = res
        ctx.close()
    # vitesse sur un appareil lent (processeur ralenti 4 fois)
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    pg = ctx.new_page(); pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    t0 = time.time(); pg.goto(URL); pg.wait_for_selector('.tabbar'); slow = {'prêt_s': round(time.time() - t0, 2)}
    t0 = time.time()
    pg.wait_for_function("() => { const g = window.EchecEtMalin.Store.d.games[0]; return !!(g && g.analysis); }", timeout=180000)
    slow['analyse_partie_7_coups_s'] = round(time.time() - t0, 1)
    for lvl in (1, 4, 6):
        pg.evaluate(f"window.EchecEtMalin.App.go('game', {{level: {lvl}, color: 'w'}})"); pg.wait_for_timeout(700)
        t0 = time.time(); move(pg, 'e2e4', 100)
        pg.wait_for_function("() => window.EchecEtMalin.App.debug.pos.keys.length >= 3", timeout=60000)
        slow[f'réponse_niveau_{lvl}_s'] = round(time.time() - t0, 2)
    pg.evaluate("window.EchecEtMalin.App.go('lesson', {w: 'finales', l: 'opposition'})"); pg.wait_for_timeout(500)
    t0 = time.time(); r = pg.evaluate("(() => { const t = performance.now(); ChessCore.think(new ChessCore.Position('8/8/8/3k4/8/8/3KP3/8 w - - 0 1'), { depth: 1 }); return performance.now() - t; })()")
    slow['table_roi_pion_ms'] = round(r)
    out['appareil lent (x4)'] = slow
    br.close()
json.dump(out, open('/home/claude/echecs/gen/audit.json', 'w'), ensure_ascii=False, indent=1)
for k, v in out.items():
    print('=====', k)
    if 'écrans' not in v: print(json.dumps(v, ensure_ascii=False)); continue
    print('prêt en', v['prêt_s'], 's | erreurs JS :', v['erreurs_js'])
    for s, d in v['écrans'].items():
        print(' --', s, '| case', d['case_px'], 'px | débordement', d['débordement'], '| petit texte', d['petit_texte'])
        for a in d['axe']: print('     axe', a['impact'], a['id'], 'x' + str(a['n']), '|', a['ex'][0][:230])
        if d['petites_cibles']: print('     cibles < 44 px :', ', '.join(f"{t['t']} ({t['w']}x{t['h']})" for t in d['petites_cibles'][:10]), '… total', len(d['petites_cibles']))
