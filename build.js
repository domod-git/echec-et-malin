const fs = require('fs');
const raw = f => fs.readFileSync(__dirname + '/src/' + f, 'utf8');
const NB = ' ';
const typo = s => s.replace(/« /g, '«' + NB).replace(/ »/g, NB + '»');
const r = f => f === 'content.js' ? typo(raw(f)).replace(/ ([!?:;])(?=[^\n]*['"])/g, NB + '$1') : f === 'app.js' ? typo(raw(f)) : raw(f);
['core.js', 'content.js', 'app.js', 'bank.js'].forEach(f => { if (fs.existsSync(__dirname + '/src/' + f) && /<\/script/i.test(raw(f))) throw new Error('</script> dans ' + f); });
const bank = fs.existsSync(__dirname + '/src/bank.js') ? raw('bank.js') : 'var CONTENT_BANK = [];';
const NOTICE = 'Échec et Malin © 2026 Dominique Berthold (dom.berthold@gmail.com). Licence Creative Commons BY-NC-ND 4.0 : https://creativecommons.org/licenses/by-nc-nd/4.0/ . Réalisée avec l\'aide de Claude (Anthropic).';
const banner = `/* ${NOTICE} */`;
const head = `<!-- ${NOTICE} -->
<title>Échec et Malin</title>
<meta name="author" content="Dominique Berthold">
<meta name="copyright" content="© 2026 Dominique Berthold, licence CC BY-NC-ND 4.0">
<link rel="license" href="https://creativecommons.org/licenses/by-nc-nd/4.0/">
<meta name="description" content="Apprendre les échecs en s'amusant : leçons, défis et parties contre l'ordinateur.">
`;
// Version affichée dans « À propos » : à augmenter à chaque publication
const RELEASE = { v: '3.1', date: '28 décembre 2026' };
// Polices rangées avec l'application (SIL Open Font License 1.1) : rien n'est chargé chez Google
const FONTS = [['Fredoka', 500, 'fredoka-latin-500-normal.woff2'], ['Fredoka', 600, 'fredoka-latin-600-normal.woff2'], ['Fredoka', 700, 'fredoka-latin-700-normal.woff2'],
  ['Atkinson Hyperlegible', 400, 'atkinson-hyperlegible-latin-400-normal.woff2'], ['Atkinson Hyperlegible', 700, 'atkinson-hyperlegible-latin-700-normal.woff2']];
const fontFace = (src) => FONTS.map(f => `@font-face { font-family: '${f[0]}'; font-style: normal; font-weight: ${f[1]}; font-display: swap; src: url(${src(f[2])}) format('woff2'); }`).join('\n');
const fontsInline = fontFace(f => 'data:font/woff2;base64,' + fs.readFileSync(__dirname + '/src/fonts/' + f).toString('base64'));
const fontsFiles = fontFace(f => 'fonts/' + f);
const styleWith = fonts => `<style>\n${banner}\n${fonts}\n${r('style.css')}\n</style>`;
const style = styleWith(fontsInline);
const body = `${r('pieces.svg')}
<div id="app"></div>
<script id="core-src">
${banner}
${r('core.js')}
</script>
<script>
${banner}
${bank}
${r('content.js')}
</script>
<script>
${banner}
var APP_RELEASE = ${JSON.stringify(RELEASE)};
${r('app.js')}
</script>
`;
fs.mkdirSync(__dirname + '/dist', { recursive: true });
// document complet, commun au fichier autonome et à l'artifact
const page = (extraHead) => '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + head.replace('<title>Échec et Malin</title>', '<title>Échec et Malin</title>' + (extraHead || '')) +
  '\n<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}img{max-width:100%}</style>\n' + style + '\n</head>\n<body>\n' + body + '</body>\n</html>\n';
// version artifact claude.ai
const artifact = page('\n<meta name="claude:search" content="Échec et Malin est une application pour apprendre les échecs, pensée pour les enfants qui connaissent déjà les règles. On y suit des leçons de tactique, de stratégie, d\'ouvertures et de finales, on résout des défis adaptés à son niveau et on joue contre l\'ordinateur avec un coach, Hector le cavalier, qui explique les erreurs à voix haute. Jeu éducatif coloré, en français, avec un échiquier tactile.">\n<meta name="claude:viewport-fit-sides" content="cover">');
fs.writeFileSync(__dirname + '/dist/echec-et-malin.html', artifact);
// version fichier autonome
const standalone = page('');
fs.writeFileSync(__dirname + '/dist/standalone.html', standalone);
fs.writeFileSync(__dirname + '/dist/test.html', standalone);
console.log('OK artifact', (artifact.length / 1024).toFixed(1) + ' Ko', '· autonome', (standalone.length / 1024).toFixed(1) + ' Ko');

// version installable (application web pour GitHub Pages) : même page + manifeste, icônes et fonctionnement hors ligne
const VERSION = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const pwaHead = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#EDF1FA" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#12162E" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Échec et Malin">
<meta name="apple-mobile-web-app-status-bar-style" content="default">`;
const swReg = `<script>
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne indisponible */ }); });
}
</script>
`;
const pwa = standalone.replace(style, styleWith(fontsFiles)).replace('<title>Échec et Malin</title>', '<title>Échec et Malin</title>\n' + pwaHead).replace('</body>', swReg + '</body>');
if (pwa.indexOf('data:font/woff2') >= 0) throw new Error('polices encore incluses dans la version installable');
const P = __dirname + '/pwa';
fs.mkdirSync(P + '/icons', { recursive: true });
fs.mkdirSync(P + '/fonts', { recursive: true });
FONTS.map(f => f[2]).concat(['OFL.txt']).forEach(f => fs.copyFileSync(__dirname + '/src/fonts/' + f, P + '/fonts/' + f));
fs.writeFileSync(P + '/index.html', pwa);
fs.writeFileSync(P + '/manifest.webmanifest', JSON.stringify({
  name: 'Échec et Malin', short_name: 'Échec et Malin', lang: 'fr', dir: 'ltr',
  description: "Apprendre les échecs en s'amusant : leçons, défis et parties contre l'ordinateur.",
  start_url: './', scope: './', id: './', display: 'standalone', orientation: 'any',
  background_color: '#EDF1FA', theme_color: '#EDF1FA', categories: ['games', 'education'],
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2) + '\n');
fs.writeFileSync(P + '/sw.js', `/* ${NOTICE} */
// Fonctionnement hors ligne : la page vient du réseau quand il est là (mises à jour immédiates), sinon de la copie gardée.
const CACHE = 'echec-et-malin-${VERSION}';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'].concat(${JSON.stringify(FONTS.map(f => './fonts/' + f[2]))});
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('echec-et-malin-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
`);
fs.writeFileSync(P + '/.nojekyll', '');
fs.writeFileSync(P + '/LICENSE.md', `# Licence

**Échec et Malin** © 2026 Dominique Berthold

Cette application est mise à disposition selon les termes de la licence Creative Commons Attribution, Pas d'Utilisation Commerciale, Pas de Modification 4.0 International (CC BY-NC-ND 4.0).

Vous pouvez la partager librement, à condition de citer l'auteur, de ne pas la modifier et de ne pas en faire un usage commercial.

Texte de la licence : https://creativecommons.org/licenses/by-nc-nd/4.0/deed.fr

Contact : dom.berthold@gmail.com

Réalisée avec l'aide de Claude (Anthropic). Polices Fredoka et Atkinson Hyperlegible, sous licence SIL Open Font License 1.1 (texte dans fonts/OFL.txt).
`);
fs.writeFileSync(P + '/README.md', `# Échec et Malin

Une application pour apprendre les échecs en s'amusant, pensée pour les enfants qui connaissent déjà les règles : leçons (tactique, stratégie, ouvertures, finales), défis adaptés au niveau du joueur, parties contre l'ordinateur avec un coach, analyse des parties et lecture à voix haute.

**Jouer :** https://domod-git.github.io/echec-et-malin/

## L'installer sur un téléphone ou une tablette

- **iPhone, iPad :** ouvrir l'adresse dans Safari, toucher le bouton Partager, puis « Sur l'écran d'accueil ».
- **Android :** ouvrir l'adresse dans Chrome, toucher le menu ⋮, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».

L'application s'ouvre alors en plein écran, comme une application ordinaire, et fonctionne aussi sans connexion. La progression reste enregistrée sur l'appareil. Plusieurs joueurs peuvent partager le même appareil : chacun a son profil (Trophées, puis Joueurs).

## Auteur et licence

© 2026 Dominique Berthold, licence [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.fr) (voir [LICENSE.md](LICENSE.md)). Contact : dom.berthold@gmail.com

Réalisée avec l'aide de Claude (Anthropic).
`);
console.log('OK application installable', (pwa.length / 1024).toFixed(1) + ' Ko', '· version', RELEASE.v, 'du', RELEASE.date);
