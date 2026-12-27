import json
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB
errors = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, vp, scheme, prof in [('phone', {'width': 390, 'height': 844}, 'light', None), ('dark', {'width': 1180, 'height': 820}, 'dark', {"name": "Léo", "avatar": "🦊", "updatedAt": 1})]:
        ctx = br.new_context(viewport=vp, color_scheme=scheme, has_touch=True)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
        pg.add_init_script(VOICE_STUB)
        if prof: pg.add_init_script(f"localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
        pg.goto(URL); pg.wait_for_timeout(900)
        if not prof:
            pg.screenshot(path=OUT + f'a-{name}-accueil.png')
            pg.fill('#ob-name', 'Léo'); pg.get_by_role('button', name="C'est parti !").click(); pg.wait_for_timeout(500)
        pg.screenshot(path=OUT + f'a-{name}-learn.png', full_page=True)
        pg.get_by_role('button', name='À propos', exact=True).click(); pg.wait_for_timeout(500)
        pg.screenshot(path=OUT + f'a-{name}-apropos.png')
        print(name, '|', pg.locator('.modal').inner_text().replace('\n', ' | '))
        print('  liens :', pg.eval_on_selector_all('.modal a', 'els => els.map(e => e.href)'))
        pg.get_by_role('button', name='Fermer').click(); pg.wait_for_timeout(300)
        print('  fenêtre fermée :', pg.locator('.modal').count() == 0, '| voix pendant À propos :', [t for t in pg.evaluate('window.__spoken') if 'Licence' in t or 'propos' in t])
        ctx.close()
    br.close()
print('\n'.join(errors) if errors else 'aucune erreur JS')
