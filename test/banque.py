# Résout dans le navigateur un échantillon de la banque de défis (chaque thème, du plus facile au plus dur).
import json, sys, random
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB, move
errors, done = [], 0
prof = {"name": "Test", "avatar": "🦊", "updatedAt": 1, "settings": {"sound": False, "voice": True, "unlockAll": True}}
PER = int(sys.argv[1]) if len(sys.argv) > 1 else 6
random.seed(7)
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={'width': 1180, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    pg.goto(URL); pg.wait_for_timeout(800)
    bank = pg.evaluate("CONTENT.bank")
    by = {}
    for r in bank: by.setdefault(r[2], []).append(r)
    for theme, rows in by.items():
        pick = [rows[0], rows[-1]] + random.sample(rows[1:-1], min(PER - 2, max(0, len(rows) - 2)))
        ok = 0
        for r in pick:
            sol = r[1].split(' ')
            pg.evaluate("document.querySelectorAll('.modal-back').forEach(m => m.remove())")
            pg.evaluate(f"window.EchecEtMalin.App.go('puzzle', {{src: 'bank', id: '{r[4]}'}})"); pg.wait_for_timeout(500)
            try:
                for i in range(0, len(sol), 2):
                    move(pg, sol[i], 300)
                    if i + 2 < len(sol):
                        pg.wait_for_function(f"() => window.EchecEtMalin.App.debug.pos.keys.length >= {i + 3}", timeout=20000)
                        pg.wait_for_timeout(350)
                pg.wait_for_function("() => document.querySelector('.panel .feedback.good') && /Bravo|mat/i.test(document.querySelector('.panel .feedback').textContent)", timeout=20000)
                ok += 1
            except Exception as e:
                errors.append(f'{theme} {r[4]} niveau {r[3]} : non résolu ({r[0]} | {r[1]})')
                pg.screenshot(path=OUT + f'banque-echec-{r[4]}.png')
            done += 1
        print(f'{theme:11s} {ok}/{len(pick)} résolus (niveaux {rows[0][3]} à {rows[-1][3]}, {len(rows)} défis)', flush=True)
    r2 = pg.evaluate("window.EchecEtMalin.Store.d.prating")
    print('niveau du joueur de test après', done, 'défis :', r2)
    br.close()
print('\nERREURS :' if errors else '\nAucune erreur.')
for e in errors: print('  ', e)
sys.exit(1 if errors else 0)
