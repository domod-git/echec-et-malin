import json
from playwright.sync_api import sync_playwright
from helpers import URL, OUT, VOICE_STUB
GAME = ['e2e4', 'e7e5', 'g1f3', 'd8h4', 'b1c3', 'h4e4', 'f1e2', 'e4c2', 'e1g1', 'c2d1', 'f1d1', 'b8c6', 'd1d7', 'c8d7']
prof = {"name": "Léo", "avatar": "🦊", "updatedAt": 1, "xp": 640, "settings": {"sound": False, "voice": True},
        "games": [{"id": "g1", "date": "x", "level": 2, "color": "w", "moves": GAME, "result": "loss", "reason": "abandon"}]}
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 360, 320):
        ctx = br.new_context(viewport={'width': w, 'height': 800}, has_touch=True); pg = ctx.new_page()
        pg.add_init_script(VOICE_STUB); pg.add_init_script(f"localStorage.setItem('echec-et-malin-v1', JSON.stringify({json.dumps(prof)}))")
        pg.goto(URL); pg.wait_for_timeout(700)
        for scr in ['learn', 'puzzles', 'play', 'trophies']:
            pg.evaluate(f"window.EchecEtMalin.App.go('{scr}')"); pg.wait_for_timeout(500)
            r = pg.evaluate("""() => { const W = window.innerWidth; const bad = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > W + 1; }).map(e => e.tagName + '.' + e.className + ' → ' + Math.round(e.getBoundingClientRect().right) + ' | ' + (e.textContent || '').trim().slice(0, 40));
              return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 6) }; }""")
            if r['sw'] > r['W'] + 1 or r['bad']: print(w, scr, r)
            if scr == 'play' and w == 390: pg.screenshot(path=OUT + 'audit-play-390.png', full_page=True)
        ctx.close()
    br.close()
print('fin')
