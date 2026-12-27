# Parties complètes contre l'ordinateur : coups faibles pour déclencher le coach, fin de partie, fenêtre de fin, analyse.
import json, sys, time
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, move, VOICE_STUB

errors = []
prof = {"name": "Test", "avatar": "🦊", "updatedAt": 1, "settings": {"sound": False, "voice": True, "coach": True}}
GAMES = [(1, 'w', '{depth: 1, noise: 220}'), (2, 'b', '{depth: 2, noise: 60}'), (4, 'w', '{depth: 3}')]

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={'width': 1180, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' and 'fonts' not in m.text and 'ERR_' not in m.text else None)
    pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    pg.goto(URL); pg.wait_for_timeout(800)
    for gi, (level, color, opts) in enumerate(GAMES):
        pg.evaluate(f"window.EchecEtMalin.App.go('game', {{level: {level}, color: '{color}'}})"); pg.wait_for_timeout(600)
        kid = 0 if color == 'w' else 1
        warns, kmoves, t0 = 0, 0, time.time()
        while time.time() - t0 < 300:
            st = pg.evaluate("(() => { const d = window.EchecEtMalin.App.debug; return { over: d.over, thinking: d.thinking, turn: d.pos.turn, n: d.pos.keys.length } })()")
            if st['over']: break
            if pg.get_by_role('button', name='Je le joue quand même').count():
                warns += 1
                if warns == 1: pg.screenshot(path=OUT + f'g{gi + 1}-coach.png')
                pg.get_by_role('button', name='Je le joue quand même').click(); pg.wait_for_timeout(500); continue
            if st['thinking'] or st['turn'] != kid or pg.locator('.board.disabled, .board[aria-disabled="true"]').count():
                pg.wait_for_timeout(250); continue
            if kmoves >= 70:
                pg.get_by_role('button', name='Abandonner').click(); pg.wait_for_timeout(300)
                pg.get_by_role('button', name="Oui, j'abandonne").click(); pg.wait_for_timeout(800); break
            u = pg.evaluate(f"(() => {{ const p = window.EchecEtMalin.App.debug.pos.copy(); const r = ChessCore.think(p, {opts}); return p.uci(r.move); }})()")
            n0 = st['n']
            move(pg, u + ('q' if len(u) == 4 and False else ''), 300)
            kmoves += 1
            # attendre que le coup soit validé (ou qu'un avertissement apparaisse)
            for _ in range(60):
                if pg.get_by_role('button', name='Je le joue quand même').count(): break
                if pg.evaluate("window.EchecEtMalin.App.debug.pos.keys.length") > n0: break
                pg.wait_for_timeout(150)
        pg.wait_for_timeout(1200)
        modal = pg.locator('.modal h2')
        title = modal.inner_text() if modal.count() else None
        print(f'partie {gi + 1} niveau {level} ({color}) : {kmoves} coups, {warns} avertissement(s) du coach, fin : {title}')
        if not title: errors.append(f'partie {gi + 1}: pas de fenêtre de fin'); continue
        pg.screenshot(path=OUT + f'g{gi + 1}-fin.png')
        pg.get_by_role('button', name='Analyser la partie').click(); pg.wait_for_timeout(500)
        try:
            pg.wait_for_function("() => document.querySelectorAll('.move-row, .an-row, .an-list > *').length > 0 || /super coup/.test(document.body.textContent)", timeout=120000)
        except Exception:
            errors.append(f'partie {gi + 1}: analyse non affichée')
        pg.wait_for_timeout(800)
        chips = pg.locator('.chip').all_inner_texts()
        print('   analyse :', ' | '.join(c.strip() for c in chips[:3]))
        pg.screenshot(path=OUT + f'g{gi + 1}-analyse.png')
    ms = pg.evaluate("(window.EchecEtMalin.Store.d.mistakes || []).length")
    print('erreurs gardées pour les défis :', ms)
    json.dump(pg.evaluate('window.__spokenT'), open('/home/claude/echecs/gen/spokenT-game.json', 'w'), ensure_ascii=False)
    br.close()

print('\nERREURS :' if errors else '\nAucune erreur.')
for e in errors: print('  ', e)
sys.exit(1 if errors else 0)
