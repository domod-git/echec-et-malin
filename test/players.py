# Plusieurs joueurs sur le même appareil : migration, ajout, changement, suppression, écran « Qui joue ? ».
import json, sys
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB
errors = []
def check(cond, msg):
    print(('ok   ' if cond else 'ÉCHEC'), msg)
    if not cond: errors.append(msg)
old = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "xp": 640, "settings": {"sound": False, "voice": False}}
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    pg.add_init_script(VOICE_STUB)
    pg.goto(URL)
    # un joueur existant, enregistré par l'ancienne version
    pg.evaluate(f"localStorage.clear(); sessionStorage.clear(); localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(old)}))")
    pg.reload(); pg.wait_for_timeout(700)
    check(pg.locator('.modal').count() == 0 and 'Bonjour Léo' in pg.locator('.hero').inner_text(), "l'ancien profil s'ouvre directement, sans question")
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    check(pg.locator('.settings .player').count() == 1, 'la rubrique Joueurs montre 1 joueur')
    pg.screenshot(path=OUT + 'p1-joueurs.png', full_page=True)
    pg.get_by_role('button', name='Ajouter un joueur').click(); pg.wait_for_timeout(1000)
    check(pg.locator('#ob-name').count() == 1, "ajouter un joueur ouvre l'accueil « Bienvenue »")
    pg.fill('#ob-name', 'Mia'); pg.locator('.modal .avatars button').nth(1).click(); pg.get_by_role('button', name="C'est parti !").click(); pg.wait_for_timeout(500)
    check('Bonjour Mia' in pg.locator('.hero').inner_text(), 'le nouveau joueur Mia démarre à zéro')
    check(pg.evaluate("window.EchecEtMalin.Store.d.xp") == 0, 'Mia a 0 XP')
    check(json.loads(pg.evaluate("localStorage.getItem('echec-et-malin-v1')"))['xp'] == 640, 'la progression de Léo est intacte')
    # nouvelle visite : on demande qui joue
    pg.evaluate("sessionStorage.clear()"); pg.reload(); pg.wait_for_timeout(700)
    check(pg.locator('.modal h2').inner_text() == 'Qui joue ?' and pg.locator('.modal .player').count() == 2, 'au démarrage, « Qui joue ? » propose les 2 joueurs')
    pg.screenshot(path=OUT + 'p2-qui-joue.png')
    pg.locator('.modal .player', has_text='Léo').click(); pg.wait_for_timeout(700)
    check('Bonjour Léo' in pg.locator('.hero').inner_text() and pg.evaluate("window.EchecEtMalin.Store.d.xp") == 640, 'choisir Léo charge sa progression')
    # changer depuis les réglages
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    pg.locator('.settings .player', has_text='Mia').click(); pg.wait_for_timeout(1000)
    check(pg.locator('.modal').count() == 0 and 'Bonjour Mia' in pg.locator('.hero').inner_text(), 'changer de joueur dans les réglages, sans nouvelle question')
    # Mia gagne des points, Léo n'en reçoit pas
    pg.evaluate("window.EchecEtMalin.Store.d.xp = 50; window.EchecEtMalin.Store.save()")
    check(json.loads(pg.evaluate("localStorage.getItem('echec-et-malin-v1')"))['xp'] == 640, 'les points de Mia ne vont pas chez Léo')
    # supprimer Mia
    pg.evaluate("window.EchecEtMalin.App.go('trophies')"); pg.wait_for_timeout(400)
    pg.get_by_role('button', name='Supprimer ce joueur').click(); pg.wait_for_timeout(200)
    pg.screenshot(path=OUT + 'p3-supprimer.png', full_page=True)
    pg.get_by_role('button', name='Oui, supprimer').click(); pg.wait_for_timeout(1000)
    check('Bonjour Léo' in pg.locator('.hero').inner_text(), 'après suppression de Mia, on revient à Léo')
    idx = json.loads(pg.evaluate("localStorage.getItem('echec-et-malin-joueurs')"))
    check(idx['ids'] == ['p0'] and len([k for k in pg.evaluate("Object.keys(localStorage)") if k.startswith('echec-et-malin-v1')]) == 1, 'il ne reste que le profil de Léo')
    pg.evaluate("sessionStorage.clear()"); pg.reload(); pg.wait_for_timeout(700)
    check(pg.locator('.modal').count() == 0, 'un seul joueur : plus de question au démarrage')
    br.close()
print('\nERREURS :' if errors else '\nAucune erreur.')
for e in errors: print('  ', e)
sys.exit(1 if errors else 0)
