import json, sys
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, click_sq, move, VOICE_STUB
errors = []
# une partie avec des gaffes évidentes (les noirs offrent la dame, les blancs ne la prennent pas, etc.)
GAME = ['e2e4', 'e7e5', 'g1f3', 'd8h4', 'b1c3', 'h4e4', 'f1e2', 'e4c2', 'e1g1', 'c2d1', 'f1d1', 'b8c6', 'd1d7', 'c8d7']
prof = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "settings": {"sound": False, "voice": True},
        "games": [{"id": "g1", "date": "x", "level": 2, "color": "w", "moves": GAME, "result": "loss", "reason": "abandon"}]}
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={'width': 1180, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' and 'fonts' not in m.text and 'ERR_' not in m.text else None)
    pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    pg.goto(URL); pg.wait_for_timeout(800)
    # l'analyse automatique au démarrage remplit « Mes erreurs »
    pg.wait_for_function("() => (window.EchecEtMalin.Store.d.mistakes || []).length > 0", timeout=90000)
    ms = pg.evaluate("window.EchecEtMalin.Store.d.mistakes.map(m => [m.playedSan, m.bestSan, m.question, m.why, m.idea])")
    print('erreurs gardées :', len(ms))
    for m in ms: print('  ', m)
    pg.locator('.tab', has_text='Défis').click(); pg.wait_for_timeout(400)
    print('point rouge sur Défis :', pg.locator('.tab-dot').count())
    pg.screenshot(path=OUT + 'n1-defis.png', full_page=True)
    # rejouer les erreurs
    pg.get_by_role('button', name='Rejouer', exact=True).click(); pg.wait_for_timeout(500)
    pg.screenshot(path=OUT + 'n2-erreur.png')
    n = len(ms)
    for k in range(n):
        best = pg.evaluate("(() => { const p = window.EchecEtMalin.App.params; const m = window.EchecEtMalin.Store.d.mistakes.filter(x => x.id === p.queue[p.i || 0])[0]; return m.best; })()")
        move(pg, best, 300)
        pg.wait_for_function("() => document.querySelector('.panel .feedback.good')", timeout=20000)
        print('  erreur', k + 1, ':', pg.locator('.panel .feedback').inner_text().replace('\n', ' ')[:160])
        if k == 0: pg.screenshot(path=OUT + 'n3-corrigee.png')
        pg.get_by_role('button', name='Terminer' if k == n - 1 else 'Erreur suivante').click(); pg.wait_for_timeout(500)
    print('corrections :', pg.evaluate("window.EchecEtMalin.Store.d.stats.corrections"), '| à rejouer maintenant :', pg.evaluate("(() => { const d = window.EchecEtMalin.Store.d; return d.mistakes.filter(m => !m.done && m.due <= Math.floor((Date.now() - new Date().getTimezoneOffset()*60000)/864e5)).length; })()"))
    # analyse de la partie
    pg.evaluate("window.EchecEtMalin.App.go('analysis', {id: 'g1'})"); pg.wait_for_timeout(1200)
    print('analyse :', pg.locator('.bubble').inner_text().replace('\n', ' | ')[:400])
    pg.screenshot(path=OUT + 'n4-analyse.png')
    # défis de la banque : surprise, puis un thème
    for theme in [None, 'mat2']:
        pg.evaluate("window.EchecEtMalin.App.go('puzzles')"); pg.wait_for_timeout(300)
        pg.evaluate(f"window.EchecEtMalin.App.go('puzzle', {{src: 'bank'{', theme: ' + repr(theme) if theme else ''}}})"); pg.wait_for_timeout(500)
        pid = pg.evaluate("window.EchecEtMalin.App.params.id")
        row = pg.evaluate(f"CONTENT.bank.filter(r => r[4] === '{pid}')[0]")
        sol = row[1].split(' ')
        print('défi', row[2], row[3], sol)
        for i in range(0, len(sol), 2):
            move(pg, sol[i], 300)
            if i + 2 < len(sol):
                pg.wait_for_function(f"() => window.EchecEtMalin.App.debug.pos.keys.length >= {i + 3}", timeout=20000)
                pg.wait_for_timeout(300)
        pg.wait_for_function("() => document.querySelector('.panel .feedback.good') && /Bravo|mat/.test(document.querySelector('.panel .feedback').textContent)", timeout=20000)
        print('  ->', pg.locator('.panel .feedback').inner_text().replace('\n', ' ')[:200])
        pg.screenshot(path=OUT + f'n5-banque-{theme or "surprise"}.png')
    # nouvelle leçon : opposition (choix)
    pg.evaluate("window.EchecEtMalin.App.go('lesson', {w: 'finales', l: 'opposition'})"); pg.wait_for_timeout(3500)
    pg.screenshot(path=OUT + 'n6-opposition.png')
    spoken = pg.evaluate("window.__spoken")
    print('voix : ', len(spoken), 'phrases dites. Exemples :')
    for t in [x for x in spoken if any(w in x for w in ['prend', 'roque', 'échec', 'Erreur', 'question'])][:8]: print('   «', t[:150], '»')
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    pg.screenshot(path=OUT + 'n7-trophees.png', full_page=True)
    json.dump(pg.evaluate('window.__spokenT'), open('/home/claude/echecs/gen/spokenT-new.json', 'w'), ensure_ascii=False)
    br.close()
print('\n'.join(errors) if errors else 'aucune erreur JS')
