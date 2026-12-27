# Échec et Malin : code source

Cette branche `source` contient le code qui sert à fabriquer l'application. La branche `main` contient l'application assemblée, servie par GitHub Pages : https://domod-git.github.io/echec-et-malin/

© 2026 Dominique Berthold, licence CC BY-NC-ND 4.0. Réalisée avec l'aide de Claude (Anthropic).

Ce dossier contient tout ce qu'il faut pour refabriquer l'application. État : 28 décembre 2026 (version 3.0).

## Contenu
- `src/` : le code de l'application.
  - `core.js` : règles des échecs, moteur, coach, explications, analyse de partie.
  - `content.js` : leçons, défis guidés, adversaires, rangs, badges.
  - `bank.js` : banque de 306 défis vérifiés (fichier généré).
  - `app.js` : interface, voix, sauvegarde.
  - `style.css`, `pieces.svg` : apparence et pièces.
  - `fonts/` : polices Fredoka et Atkinson Hyperlegible (SIL Open Font License 1.1), rangées avec l'application.
- `build.js` : assemble le tout. Commande : `node build.js`.
  - `dist/echec-et-malin.html` : version pour l'artifact claude.ai.
  - `dist/standalone.html` : fichier autonome à ouvrir dans un navigateur.
  - `pwa/` : version installable, celle du dépôt GitHub `domod-git/echec-et-malin` (GitHub Pages).
- `pwa/` : la dernière version installable fabriquée.
- `test/` : vérifications.
  - `node test/validate.js` : toutes les positions des leçons et des défis guidés.
  - `python3 test/all.py` : résout toutes les leçons et tous les défis dans un navigateur (Playwright).
  - `python3 test/game.py`, `new.py`, `about.py`, `players.py`, `pwa.py` : parties complètes, erreurs et banque, mention d'auteur, profils de joueurs, version installable hors ligne.
  - `python3 test/audit.py` : accessibilité (axe-core), cibles tactiles, vitesse sur appareil lent.
  - `gen_bank.js`, `finalize_bank.js`, `merge_bank.js` : génération, vérification et agrandissement de la banque de défis.

## Publier une mise à jour
1. Augmenter le numéro de version (`RELEASE` dans `build.js`), puis `node build.js`
2. Copier le contenu de `pwa/` à la racine du dépôt GitHub, puis commit et push sur `main`.
3. Les joueurs reçoivent la mise à jour à la prochaine ouverture avec une connexion.
