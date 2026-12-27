# Captures d'écran sur téléphone, tablette en portrait et en mode sombre.
import json
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB
GAME = ['e2e4', 'e7e5', 'g1f3', 'd8h4', 'b1c3', 'h4e4', 'f1e2', 'e4c2', 'e1g1', 'c2d1', 'f1d1', 'b8c6', 'd1d7', 'c8d7']
prof = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "xp": 640, "settings": {"sound": False, "voice": True},
        "games": [{"id": "g1", "date": "x", "level": 2, "color": "w", "moves": GAME, "result": "loss", "reason": "abandon"}]}
errors = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, vp, scheme in [('phone', {'width': 390, 'height': 844}, 'light'), ('tab', {'width': 820, 'height': 1180}, 'light'), ('dark', {'width': 1180, 'height': 820}, 'dark')]:
        ctx = br.new_context(viewport=vp, color_scheme=scheme, device_scale_factor=1, has_touch=name != 'dark')
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(f'{name} pageerror: {e}'))
        pg.add_init_script(VOICE_STUB)
        pg.add_init_script(f"if (!localStorage.getItem('echec-et-malin-v1')) localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.wait_for_function("() => (window.EchecEtMalin.Store.d.mistakes || []).length > 0", timeout=90000)
        pg.evaluate("window.EchecEtMalin.App.go('puzzles')"); pg.wait_for_timeout(500)
        pg.screenshot(path=OUT + f's-{name}-defis.png', full_page=True)
        pg.evaluate("window.EchecEtMalin.App.go('puzzle', {src: 'erreurs'})"); pg.wait_for_timeout(700)
        pg.screenshot(path=OUT + f's-{name}-erreur.png', full_page=True)
        pg.evaluate("window.EchecEtMalin.App.go('analysis', {id: 'g1'})"); pg.wait_for_timeout(1500)
        pg.screenshot(path=OUT + f's-{name}-analyse.png', full_page=True)
        pg.evaluate("window.EchecEtMalin.App.go('puzzle', {src: 'bank', theme: 'fourchette'})"); pg.wait_for_timeout(700)
        pg.screenshot(path=OUT + f's-{name}-banque.png', full_page=True)
        pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(500)
        pg.screenshot(path=OUT + f's-{name}-trophees.png', full_page=True)
        ow = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        if ow: errors.append(f'{name}: défilement horizontal')
        ctx.close()
    br.close()
print('\n'.join(errors) if errors else 'aucune erreur')
