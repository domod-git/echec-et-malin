# La page de test est servie par un petit serveur local : avec une adresse file://, le navigateur de test
# perd parfois la sauvegarde au rechargement, ce qui n'arrive pas dans un vrai navigateur.
import functools, http.server, socketserver, threading
class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
_srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(_Quiet, directory='/home/claude/echecs/dist'))
_srv.daemon_threads = True
threading.Thread(target=_srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/test.html' % _srv.server_address[1]
OUT = '/home/claude/echecs/shots/'
def idx(name): return (int(name[1]) - 1) * 16 + (ord(name[0]) - 97)
def click_sq(pg, name):
    b = pg.locator(f'.board .sq[data-sq="{idx(name)}"]').first.bounding_box()
    pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
def move(pg, uci, wait=350):
    click_sq(pg, uci[:2]); pg.wait_for_timeout(120); click_sq(pg, uci[2:4]); pg.wait_for_timeout(150)
    if len(uci) > 4 and pg.locator('.promo').count():
        name = {'q': 'dame', 'r': 'tour', 'b': 'fou', 'n': 'cavalier'}[uci[4]]
        pg.locator(f'.promo button[aria-label="{name}"]').click()
    pg.wait_for_timeout(wait)
VOICE_STUB = """
window.__spoken = []; window.__spokenT = []; window.__lastTap = 0;
window.addEventListener('pointerdown', function () { window.__lastTap = performance.now(); }, true);
window.addEventListener('click', function () { window.__lastTap = performance.now(); }, true);
Object.defineProperty(window, 'speechSynthesis', { value: { speak: function (u) { window.__spoken.push(u.text); window.__rates = window.__rates || []; window.__rates.push([u.rate, u.voice && u.voice.name]); window.__spokenT.push({ t: performance.now(), tap: window.__lastTap, text: u.text, where: location.hash + '|' + ((document.querySelector('.kicker, h1') || {}).textContent || '') }); }, cancel: function () {}, getVoices: function () { return [{ name: 'Test fr', lang: 'fr-FR' }, { name: 'Amélie (Premium)', lang: 'fr-CA' }, { name: 'English', lang: 'en-US' }]; }, addEventListener: function () {} }, configurable: true });
window.SpeechSynthesisUtterance = function (t) { this.text = t; };
"""
