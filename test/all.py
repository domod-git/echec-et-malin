# Résout toutes les leçons et toutes les séries de défis dans le navigateur, comme un enfant qui ne se trompe pas.
import json, sys, time
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, click_sq, move, VOICE_STUB

errors, report = [], []
prof = {"name": "Test", "avatar": "🦊", "updatedAt": 1, "settings": {"sound": False, "voice": True, "coach": True}}
ONLY = sys.argv[1] if len(sys.argv) > 1 else None

def state(pg):
    return pg.evaluate("(() => { const d = window.EchecEtMalin.App.debug, p = d && d.pos; return p ? { turn: p.turn, n: p.keys.length - 1, fen: p.fen() } : null; })()")

def best_uci(pg, opts='{depth: 5}'):
    return pg.evaluate(f"(() => {{ const p = window.EchecEtMalin.App.debug.pos.copy(); const r = ChessCore.think(p, {opts}); return p.uci(r.move); }})()")

def drive(pg, kid, solved, pick, where, limit=60):
    """Joue les coups de l'enfant tant que l'étape n'est pas réussie."""
    last_n, tries = -1, 0
    t0 = time.time()
    while not solved():
        if time.time() - t0 > 240: errors.append(f'{where}: délai dépassé'); return
        s = state(pg)
        if s is None or s['turn'] != kid:
            pg.wait_for_timeout(200); continue
        if s['n'] == last_n:
            tries += 1
            if tries > 40:  # on attend la réponse ou un retour en arrière
                errors.append(f'{where}: bloqué sur {s["fen"]}'); return
            if tries % 10 != 0:  # l'échiquier peut être encore verrouillé : on réessaie de temps en temps
                pg.wait_for_timeout(200); continue
        u = pick(s)
        if not u:  # plus de coup prévu : l'étape va se valider
            pg.wait_for_timeout(300); continue
        move(pg, u, 350)
        if s['n'] != last_n: tries = 0
        last_n = s['n']
        limit -= 1
        if limit <= 0: errors.append(f'{where}: trop de coups'); return

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={'width': 1180, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' and 'fonts' not in m.text and 'ERR_' not in m.text else None)
    pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    pg.goto(URL); pg.wait_for_timeout(800)
    worlds = pg.evaluate("CONTENT.worlds.map(w => ({ id: w.id, lessons: w.lessons.map(l => ({ id: l.id, steps: l.steps })) }))")
    for w in worlds:
        for l in w['lessons']:
            if ONLY and ONLY not in (w['id'], l['id'], 'lessons'): continue
            where0 = f"{w['id']}/{l['id']}"
            pg.evaluate("document.querySelectorAll('.modal-back').forEach(m => m.remove())")
            pg.evaluate(f"window.EchecEtMalin.App.go('lesson', {{w: '{w['id']}', l: '{l['id']}'}})"); pg.wait_for_timeout(500)
            print('leçon', where0, flush=True)
            for i, st in enumerate(l['steps']):
                where = f'{where0}#{i + 1}({st["t"]})'
                last = i == len(l['steps']) - 1
                nxt = pg.get_by_role('button', name='Terminer' if last else 'Suivant', exact=True)
                solved = lambda: nxt.count() > 0 and nxt.first.is_enabled()
                t = st['t']
                if t == 'select':
                    for s in st['targets']: click_sq(pg, s); pg.wait_for_timeout(250)
                elif t == 'choose':
                    for k, o in enumerate(st['opts']):
                        if o.get('ok'):
                            pg.locator('.opts .opt').nth(k).click(); pg.wait_for_timeout(1600)
                elif t in ('find', 'play', 'line'):
                    pg.wait_for_timeout(300)
                    kid = pg.evaluate("window.EchecEtMalin.App.debug.pos.turn") if t != 'line' else (1 if st.get('side') == 'b' else 0)
                    if t == 'find':
                        sol = st['sol']
                        def pick(s, sol=sol):
                            k = s['n']
                            if k < len(sol) and sol[k] != '*':
                                e = sol[k]
                                return e[0] if isinstance(e, list) else e
                            return best_uci(pg)
                    elif t == 'play':
                        pick = lambda s: best_uci(pg, '{time: 600}')
                    else:
                        moves = st['moves']
                        pick = lambda s, moves=moves: moves[s['n']]['u'] if s['n'] < len(moves) else None
                    drive(pg, kid, solved, pick, where)
                try:
                    pg.wait_for_function("(name) => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === name && !b.disabled)", arg='Terminer' if last else 'Suivant', timeout=20000)
                except Exception:
                    errors.append(f'{where}: étape non validée'); pg.screenshot(path=OUT + f'fail-{l["id"]}-{i + 1}.png'); break
                nxt.first.click(); pg.wait_for_timeout(350)
            stars = pg.evaluate(f"(window.EchecEtMalin.Store.d.lessons['{l['id']}'] || {{}}).stars")
            report.append(f'{where0}: {stars} étoile(s)')
            if stars != 3: errors.append(f'{where0}: {stars} étoile(s) au lieu de 3')
            pg.evaluate("document.querySelectorAll('.modal-back').forEach(m => m.remove())"); pg.wait_for_timeout(100)
    sets = pg.evaluate("CONTENT.puzzleSets.map(s => ({ id: s.id, n: s.puzzles.length, puzzles: s.puzzles }))")
    for s in sets:
        if ONLY and ONLY not in (s['id'], 'puzzles'): continue
        for i, pz in enumerate(s['puzzles']):
            where = f"defi/{s['id']}#{i + 1}"
            pg.evaluate(f"window.EchecEtMalin.App.go('puzzle', {{set: '{s['id']}', i: {i}}})"); pg.wait_for_timeout(400)
            kid = pg.evaluate("window.EchecEtMalin.App.debug.pos.turn")
            done = lambda: pg.get_by_role('button', name='Défi suivant', exact=True).count() > 0
            sol = pz['sol']
            def pick(st, sol=sol):
                k = st['n']
                if k < len(sol) and sol[k] != '*':
                    e = sol[k]; return e[0] if isinstance(e, list) else e
                return best_uci(pg)
            drive(pg, kid, done, pick, where, 12)
            if not done(): errors.append(f'{where}: non résolu')
        solvedn = pg.evaluate(f"Object.keys(window.EchecEtMalin.Store.d.puzzles).filter(k => k.indexOf('{s['id']}') === 0).length")
        report.append(f"defi/{s['id']}: {solvedn}/{s['n']} résolus")
        if solvedn != s['n']: errors.append(f"defi/{s['id']}: {solvedn}/{s['n']} résolus")
    json.dump(pg.evaluate('window.__spoken'), open('/home/claude/echecs/gen/spoken.json', 'w'), ensure_ascii=False, indent=0)
    json.dump(pg.evaluate('window.__spokenT'), open('/home/claude/echecs/gen/spokenT-all.json', 'w'), ensure_ascii=False)
    br.close()

print('\n'.join(report))
print('\nERREURS :' if errors else '\nAucune erreur.')
for e in errors: print('  ', e)
sys.exit(1 if errors else 0)
