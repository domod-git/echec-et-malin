# Réglages de la voix (vitesse, choix) et bilan pour l'entraîneur.
import json, sys
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB
errors = []
def check(cond, msg):
    print(('ok   ' if cond else 'ÉCHEC'), msg)
    if not cond: errors.append(msg)
prof = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "xp": 640, "lessons": {"trois-questions": {"stars": 3}, "fourchette": {"stars": 2}}, "ai": {"wins": {"1": 2, "2": 1}, "played": 5, "draws": 1, "losses": 1},
        "streak": {"last": "", "count": 3}, "settings": {"sound": False, "voice": True}}
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.add_init_script(VOICE_STUB)
    pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
    pg.goto(URL); pg.wait_for_timeout(700)
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    pg.get_by_role('button', name='Lente', exact=True).click(); pg.wait_for_timeout(400)
    r = pg.evaluate("window.__rates.slice(-1)[0]")
    check(r[0] < 0.9, f'vitesse lente appliquée ({r[0]})')
    pg.get_by_role('button', name='Rapide', exact=True).click(); pg.wait_for_timeout(400)
    check(pg.evaluate("window.__rates.slice(-1)[0]")[0] > 1.05, 'vitesse rapide appliquée')
    check(pg.locator('#set-voice-name option').count() == 3, 'choix de la voix : Automatique + 2 voix françaises (la voix anglaise est écartée)')
    pg.select_option('#set-voice-name', 'Test fr'); pg.wait_for_timeout(400)
    check(pg.evaluate("window.__rates.slice(-1)[0]")[1] == 'Test fr', 'la voix choisie est utilisée')
    pg.reload(); pg.wait_for_timeout(700)
    pg.evaluate("window.EchecEtMalin.App.go('lesson', {w: 'methode', l: 'trois-questions'})"); pg.wait_for_timeout(1200)
    r = pg.evaluate("window.__rates.slice(-1)[0]")
    print('   après rechargement :', r, pg.evaluate("JSON.stringify(window.EchecEtMalin.Store.d.settings)"))
    check(r[1] == 'Test fr' and r[0] > 1.05, 'les réglages sont gardés après rechargement')
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    pg.screenshot(path=OUT + 'r1-reglages.png', full_page=True)
    pg.locator('#btn-bilan').click(); pg.wait_for_timeout(400)
    txt = pg.locator('.report').input_value()
    print(txt)
    check('Bilan de Léo' in txt and 'Leçons terminées : 2 sur 29' in txt and '3 gagnées, 1 perdue, 1 nulle' in txt and 'Noisette (niveau 2 sur 6)' in txt, 'le bilan reprend les bons chiffres')
    pg.screenshot(path=OUT + 'r2-bilan.png')
    check(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), 'pas de débordement sur téléphone')
    br.close()
print('\nERREURS :' if errors else '\nAucune erreur.')
for e in errors: print('  ', e)
sys.exit(1 if errors else 0)
