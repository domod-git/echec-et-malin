/* ==========================================================================
   CONTENU : mondes, leçons et défis. Toutes les positions sont vérifiées
   par test/validate.js (coups légaux, mats exacts, meilleurs coups).
   Formats d'étapes :
   info   : explication avec flèches, surbrillances et animation
   select : toucher des cases (ex. « quelle pièce est attaquée ? »)
   find   : trouver un coup (exact, best = proche du meilleur, mate = mat en n)
   choose : choisir entre plusieurs coups ou réponses
   play   : jouer contre l'ordinateur jusqu'au but (mat, promotion)
   line   : jouer une ouverture coup par coup
   ========================================================================== */
var CONTENT = (function () {
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  var worlds = [
    /* ------------------------------------------------------------------ */
    {
      id: 'methode', title: 'L\'école du champion', short: 'Méthode', piece: 'k', color: 'sun',
      blurb: 'Les 3 questions à se poser avant chaque coup.',
      lessons: [
        {
          id: 'trois-questions', title: 'Les 3 questions', piece: 'k',
          steps: [
            { t: 'info', fen: 'r2qk2r/pp3ppp/8/1b2n3/2B5/3P1N2/PPP2PPP/R2QK2R w KQkq - 0 1', questions: true,
              text: 'Avant de jouer, un champion se pose toujours 3 questions. Elles t\'empêchent de faire des gaffes et t\'aident à trouver les bons coups.' },
            { t: 'select', fen: 'r5k1/5ppp/8/8/3p4/2N5/PP3PPP/4R1K1 w - - 0 1', q: 1, targets: ['c3'],
              text: 'Le pion noir vient d\'avancer. Touche ta pièce qui est en danger.',
              win: 'Oui ! Le pion noir attaque ton cavalier.', hint: 'Regarde quelles cases le pion noir attaque : il prend en diagonale, vers le bas.' },
            { t: 'find', fen: 'r5k1/5ppp/8/8/3p4/2N5/PP3PPP/4R1K1 w - - 0 1', mode: 'best', sol: [['c3e4', 'c3b5', 'c3e2', 'c3d5', 'c3a4', 'c3b1', 'c3d1']], tol: 100,
              text: 'Mets ton cavalier à l\'abri sur une case où il ne peut pas être pris.',
              win: 'Bravo ! Ton cavalier est sauvé.', hint: 'Touche ton cavalier : les points montrent où il peut aller.' },
            { t: 'select', fen: 'r2qk2r/pp3ppp/8/1b2n3/2B5/3P1N2/PPP2PPP/R2QK2R w KQkq - 0 1', q: 2, targets: ['e5', 'b5', 'f7'],
              text: 'Touche toutes les pièces noires que tu peux prendre.',
              win: 'Tu as tout trouvé : 3 prises possibles !', hint: 'Regarde ce que touchent ton cavalier en f3 et ton fou en c4.' },
            { t: 'find', fen: 'r2qk2r/pp3ppp/8/1b2n3/2B5/3P1N2/PPP2PPP/R2QK2R w KQkq - 0 1', q: 3, mode: 'best', sol: [['f3e5', 'c4b5']],
              alt: { 'c4f7': 'Le pion f7 est protégé par le roi noir : il prendrait ton fou. Tu donnerais un fou (3 points) pour un pion (1 point).' },
              text: 'Une des prises est un piège. Choisis une prise qui gagne une pièce, et demande-toi pourquoi.',
              win: 'Excellent ! Tu gagnes une pièce sans rien perdre.', hint: 'Une pièce est gratuite quand personne ne la protège.' },
            { t: 'info', fen: 'r2qk2r/pp3ppp/8/1b2N3/2B5/3P4/PPP2PPP/R2QK2R b KQkq - 0 1', questions: true,
              text: 'Retiens bien ces 3 questions et pose-les avant chaque coup. Pendant tes parties, les boutons des 3 questions t\'aideront.' }
          ]
        },
        {
          id: 'defends-toi', title: 'Défends-toi !', piece: 'q',
          steps: [
            { t: 'info', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
              arrows: [['h5', 'f7', 'r'], ['c4', 'f7', 'r']], hl: { red: ['f7'] },
              text: 'Les blancs menacent quelque chose de terrible : la dame et le fou visent tous les deux la case f7. Si tu ne fais rien, la dame prend f7 et c\'est échec et mat !' },
            { t: 'find', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', mode: 'best', sol: ['g7g6'],
              alt: { 'g8f6': 'Oh non ! Ton cavalier attaque la dame, mais elle prend f7 : échec et mat !' },
              text: 'Tu as les noirs. Défends-toi contre la menace de mat !',
              win: 'Bien joué ! Tu as paré la menace.', hint: 'Tu peux chasser la dame avec un pion, ou protéger f7 avec ta dame.' },
            { t: 'find', fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4', mode: 'best', sol: [['h5f3', 'h5e2', 'h5d1']],
              text: 'Avec les blancs maintenant : ta dame est attaquée par un pion ! Mets-la à l\'abri.',
              win: 'Parfait, ta dame est sauvée.', hint: 'La dame ne doit pas rester sur une case attaquée par le pion g6.' },
            { t: 'find', fen: '3r2k1/5ppp/8/8/8/8/1P3PPP/2B3K1 w - - 0 1', mode: 'best', sol: [['h2h3', 'g2g3', 'h2h4', 'g2g4', 'g1f1', 'f2f3', 'f2f4']], tol: 100,
              arrows: [['d8', 'd1', 'r']],
              alt: { 'c1d2': 'Ton fou bloque la colonne, mais la tour noire le prend. Mieux vaut donner de l\'air au roi.' },
              text: 'La tour noire menace d\'aller en d1 : ton roi, enfermé derrière ses pions, serait mat ! Que fais-tu ?',
              win: 'Super ! Ton roi a maintenant une case pour s\'échapper.', hint: 'Avance un pion devant ton roi pour lui ouvrir une porte de sortie.' }
          ]
        }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'tactique', title: 'L\'île des tactiques', short: 'Tactique', piece: 'n', color: 'coral',
      blurb: 'Fourchettes, clouages, enfilades et mats.',
      lessons: [
        {
          id: 'gratuit', title: 'Les pièces gratuites', piece: 'p',
          steps: [
            { t: 'info', fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', arrows: [['f3', 'h4', 'g']],
              text: 'Une pièce attaquée que personne ne protège, c\'est un cadeau ! Ici, la dame noire s\'est posée sur une case que ton cavalier attaque.' },
            { t: 'find', fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', mode: 'exact', sol: ['f3h4'],
              text: 'Prends la dame !', win: 'Miam ! Une dame pour rien.', hint: 'Touche ton cavalier en f3.' },
            { t: 'find', fen: '5rk1/5ppp/4p3/3p4/1b6/8/PPPQ1PPP/5RK1 w - - 0 1', mode: 'exact', sol: ['d2b4'],
              alt: { 'd2d5': 'Attention, le pion d5 est protégé par le pion e6 : il prendrait ta dame !' },
              text: 'Ta dame peut prendre deux choses. L\'une est gratuite, l\'autre est un piège. Laquelle choisis-tu ?',
              win: 'Exact ! Le fou n\'était protégé par personne.', hint: 'Pour chaque pièce noire, demande-toi : qui la protège ?' },
            { t: 'find', fen: '6k1/4qppp/8/4N3/8/8/5PPP/6K1 b - - 0 1', mode: 'exact', sol: ['e7e5'],
              text: 'Tu as les noirs. Trouve la pièce blanche gratuite.', win: 'Bravo ! Le cavalier blanc n\'était pas protégé.', hint: 'Ta dame regarde tout droit vers le bas.' }
          ]
        },
        {
          id: 'fourchette', title: 'La fourchette', piece: 'n',
          steps: [
            { t: 'info', fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', anim: ['b5c7'], after: { arrows: [['c7', 'e8', 'r'], ['c7', 'a8', 'r']] },
              text: 'Une fourchette, c\'est une pièce qui attaque deux pièces en même temps. L\'adversaire ne peut en sauver qu\'une ! Regarde le cavalier.' },
            { t: 'find', fen: 'r3k2r/pp3ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1', mode: 'exact', sol: ['b5c7'],
              text: 'Trouve la fourchette du cavalier !', win: 'Échec au roi ET attaque de la tour. Le roi doit bouger, puis tu prends la tour !',
              winArrows: [['c7', 'e8', 'r'], ['c7', 'a8', 'r']], hint: 'Cherche une case d\'où le cavalier attaque le roi et la tour.' },
            { t: 'find', fen: '5rk1/ppp2ppp/3n1n2/8/3PP3/8/PPP2PPP/5RK1 w - - 0 1', mode: 'exact', sol: ['e4e5'],
              text: 'Même un petit pion peut faire une fourchette ! Trouve-la.', win: 'Le pion attaque les deux cavaliers. Tu vas en gagner un !',
              winArrows: [['e5', 'd6', 'r'], ['e5', 'f6', 'r']], hint: 'Un pion attaque en diagonale. Quel pion peut avancer entre les deux cavaliers ?' },
            { t: 'find', fen: '7k/7p/1r4p1/8/8/8/5PPP/3Q2K1 w - - 0 1', mode: 'best', sol: ['d1d4'],
              text: 'La dame aussi adore les fourchettes. Donne échec et attaque la tour en même temps !', win: 'Bravo ! Le roi doit se protéger et la tour tombe.',
              winArrows: [['d4', 'h8', 'r'], ['d4', 'b6', 'r']], hint: 'Cherche une case d\'où la dame vise le roi en diagonale et la tour sur l\'autre diagonale.' },
            { t: 'find', fen: '2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', mode: 'exact', sol: ['d5e7'],
              text: 'La fourchette royale : ton cavalier peut attaquer le roi ET la dame !', win: 'Fourchette royale ! La dame noire est perdue.',
              winArrows: [['e7', 'g8', 'r'], ['e7', 'c8', 'r']], hint: 'Le cavalier doit sauter sur une case qui touche g8 et c8.' }
          ]
        },
        {
          id: 'clouage', title: 'Le clouage', piece: 'b',
          steps: [
            { t: 'info', fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', arrows: [['b5', 'e8', 'r']], hl: { red: ['c6'] },
              text: 'Le fou attaque le cavalier. Derrière le cavalier, il y a le roi. Le cavalier n\'a pas le droit de bouger, sinon son roi serait en échec. On dit qu\'il est cloué !' },
            { t: 'find', fen: '4k3/pp3ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1', mode: 'exact', sol: ['f2f4'], arrows: [['e1', 'e8', 'b']],
              text: 'Le cavalier noir est cloué par ta tour. Attaque-le avec un pion : il ne pourra pas s\'enfuir !', win: 'Le cavalier est coincé. Tu vas le gagner !',
              hint: 'Quel pion peut attaquer la case e5 ?' },
            { t: 'find', fen: '6k1/6pp/8/3q4/8/1P6/P4PPP/5BK1 w - - 0 1', mode: 'exact', sol: ['f1c4'],
              text: 'Cloue la dame noire contre son roi !', win: 'La dame est clouée : elle va être perdue !',
              winArrows: [['c4', 'g8', 'r']], hint: 'Ton fou peut se placer sur la même diagonale que la dame et le roi.' }
          ]
        },
        {
          id: 'enfilade', title: 'L\'enfilade', piece: 'r',
          steps: [
            { t: 'info', fen: '8/8/8/2k4r/8/8/5PPP/R5K1 w - - 0 1', arrows: [['a1', 'a5', 'g'], ['a5', 'h5', 'r']],
              text: 'L\'enfilade, c\'est le contraire du clouage : la pièce la plus forte est devant. Quand elle se sauve, tu prends celle qui était cachée derrière.' },
            { t: 'find', fen: '8/8/8/2k4r/8/8/5PPP/R5K1 w - - 0 1', mode: 'exact', sol: ['a1a5', '*', 'a5h5'],
              text: 'Fais une enfilade avec ta tour, puis prends la tour noire !', win: 'Bravo ! Le roi s\'est sauvé et tu as pris la tour.',
              hint: 'Donne échec au roi sur sa rangée : la tour noire est derrière lui.' },
            { t: 'find', fen: '5B2/8/8/4k3/8/8/1q4PP/7K w - - 0 1', mode: 'exact', sol: ['f8g7', '*', 'g7b2'],
              text: 'Ton fou peut faire une enfilade sur le roi et la dame. Trouve-la, puis prends la dame !', win: 'Génial ! La dame noire est à toi.',
              hint: 'Le roi et la dame noirs sont sur la même diagonale.' }
          ]
        },
        {
          id: 'double', title: 'L\'attaque double', piece: 'q',
          steps: [
            { t: 'info', fen: '6k1/5pp1/7p/n6b/8/8/2Q2PPP/6K1 w - - 0 1', hl: { red: ['a5', 'h5'] },
              text: 'Une attaque double : un seul coup crée deux menaces. L\'adversaire ne peut pas tout sauver ! Les deux pièces noires en rouge ne sont protégées par personne.' },
            { t: 'find', fen: '6k1/5pp1/7p/n6b/8/8/2Q2PPP/6K1 w - - 0 1', mode: 'best', sol: [['c2c5', 'c2e4']],
              text: 'Trouve une case où ta dame attaque les deux pièces noires à la fois.', win: 'Bien vu ! Les noirs ne peuvent en sauver qu\'une.',
              hint: 'Les deux pièces noires sont sur la même rangée.' },
            { t: 'info', fen: '4k3/pq3ppp/8/8/4B3/8/5PPP/4R1K1 w - - 0 1', arrows: [['e1', 'e8', 'b']],
              text: 'L\'attaque à la découverte : ta tour est cachée derrière ton fou. Si le fou bouge, la tour donne échec. Le fou peut alors faire ce qu\'il veut !' },
            { t: 'find', fen: '4k3/pq3ppp/8/8/4B3/8/5PPP/4R1K1 w - - 0 1', mode: 'exact', sol: ['e4b7'],
              text: 'Bouge ton fou pour donner échec avec la tour ET prendre la dame !', win: 'Échec à la découverte : tu as pris la dame !', hint: 'Le fou peut aller loin sur la diagonale.' }
          ]
        },
        {
          id: 'couloir', title: 'Le mat du couloir', piece: 'r',
          steps: [
            { t: 'info', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', hl: { red: ['f7', 'g7', 'h7'] }, arrows: [['d1', 'd8', 'g']],
              text: 'Le roi noir est enfermé derrière ses propres pions, comme dans un couloir. Une tour ou une dame sur la dernière rangée, et c\'est mat !' },
            { t: 'find', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', mode: 'mate', mate: 1, sol: ['d1d8'],
              text: 'Fais échec et mat !', win: 'Échec et mat ! Le roi ne peut aller nulle part.', hint: 'La tour monte tout en haut.' },
            { t: 'find', fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', mode: 'mate', mate: 1, sol: ['d8d1'],
              text: 'À toi avec les noirs : mat en 1 !', win: 'Mat du couloir ! Bravo.', hint: 'Le roi blanc aussi est enfermé derrière ses pions.' },
            { t: 'info', fen: '6k1/5ppp/8/8/8/7P/5PP1/3R2K1 w - - 0 1', hl: { green: ['h2'] },
              text: 'Pour éviter ce mat, donne de l\'air à ton roi : avance un pion devant lui (h3 par exemple). Il aura une porte de sortie.' }
          ]
        },
        {
          id: 'baiser', title: 'La dame et son amie', piece: 'q',
          steps: [
            { t: 'info', fen: '5rk1/5pp1/8/7Q/8/3B4/5PPP/6K1 w - - 0 1', arrows: [['d3', 'h7', 'b'], ['h5', 'h7', 'g']],
              text: 'La dame peut faire mat juste à côté du roi, à condition d\'être protégée par une amie. Le roi ne peut pas la prendre !' },
            { t: 'find', fen: '5rk1/5pp1/8/7Q/8/3B4/5PPP/6K1 w - - 0 1', mode: 'mate', mate: 1, sol: ['h5h7'],
              text: 'Fais mat avec la dame, protégée par le fou.', win: 'Échec et mat !', hint: 'Le fou en d3 protège la case h7.' },
            { t: 'find', fen: '5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1', mode: 'mate', mate: 1, sol: ['h6g7'],
              text: 'Cette fois, c\'est un pion qui aide la dame. Mat en 1 !', win: 'Échec et mat ! Le pion f6 protège ta dame.', hint: 'Quelle case touche le roi et est protégée par ton pion f6 ?' }
          ]
        },
        {
          id: 'etouffee', title: 'Le mat à l\'étouffée', piece: 'n',
          steps: [
            { t: 'info', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', hl: { red: ['g8', 'g7', 'h7'] },
              text: 'Le roi noir est entouré de ses propres pièces : il ne peut pas bouger. Un cavalier peut l\'étouffer !' },
            { t: 'find', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', mode: 'mate', mate: 1, sol: ['g5f7'],
              text: 'Fais le mat à l\'étouffée !', win: 'Étouffé ! Le roi est prisonnier de ses propres pièces.', hint: 'Quelle case permet au cavalier de toucher h8 ?' },
            { t: 'find', fen: '5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1', mode: 'mate', mate: 2, sol: ['d5g8', 'f8g8', 'h6f7'],
              text: 'Plus difficile : mat en 2 ! Indice : un sacrifice de dame.', win: 'Magnifique ! Le sacrifice de dame, puis le cavalier étouffe le roi.',
              hint: 'Donne ta dame en g8 : la tour noire doit la prendre, et elle bouche la dernière case du roi.' }
          ]
        },
        {
          id: 'attraction', title: 'L\'attraction', piece: 'r',
          steps: [
            { t: 'info', fen: '3q2k1/pp4p1/8/6N1/8/8/PP3PP1/6KR w - - 0 1', arrows: [['h1', 'h8', 'b'], ['g5', 'f7', 'g']], hl: { red: ['h8', 'd8'] },
              text: 'L\'attraction, c\'est un sacrifice qui oblige une pièce adverse à venir sur une case piégée. Si le roi noir était en h8, ton cavalier pourrait sauter en f7 et attaquer le roi ET la dame.' },
            { t: 'find', fen: '3q2k1/pp4p1/8/6N1/8/8/PP3PP1/6KR w - - 0 1', mode: 'exact', sol: ['h1h8', 'g8h8', 'g5f7', '*', 'f7d8'],
              alt: { 'g5f7': 'Le roi noir peut prendre ton cavalier en f7 : il n\'est pas protégé. Attire d\'abord le roi ailleurs !' },
              text: 'Attire le roi en h8, puis fais la fourchette et prends la dame !', win: 'Bravo ! Le roi a dû prendre ta tour, et ta fourchette a gagné la dame.',
              hint: 'Sacrifie ta tour en h8 : le roi est obligé de la prendre.' },
            { t: 'info', fen: '5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1', anim: ['d5g8', 'f8g8', 'h6f7'],
              text: 'Tu connais déjà une attraction : dans le mat à l\'étouffée, la dame se sacrifie en g8 pour attirer la tour noire. La tour bouche la dernière case du roi, et le cavalier fait mat.' }
          ]
        },
        {
          id: 'defenseur', title: 'Éliminer le défenseur', piece: 'b',
          steps: [
            { t: 'info', fen: '6k1/pp3ppp/2n5/1B6/3b4/8/PP3PPP/3R3K w - - 0 1', arrows: [['d1', 'd4', 'r'], ['c6', 'd4', 'b']],
              text: 'Ta tour attaque le fou noir en d4, mais le cavalier le protège. Si tu fais disparaître ce défenseur, le fou devient une pièce gratuite !' },
            { t: 'find', fen: '6k1/pp3ppp/2n5/1B6/3b4/8/PP3PPP/3R3K w - - 0 1', mode: 'exact', sol: ['b5c6'],
              alt: { 'd1d4': 'Si ta tour prend le fou, le cavalier reprend ta tour. Une tour (5 points) contre un fou (3 points), c\'est perdant.' },
              text: 'Élimine le défenseur du fou.', win: 'Bravo ! Le cavalier a disparu : le fou en d4 n\'est plus protégé, ta tour va le prendre.',
              winArrows: [['d1', 'd4', 'g']], hint: 'Quelle pièce noire protège le fou ? Ton fou peut la prendre.' },
            { t: 'find', fen: '2r3k1/pb3ppp/8/8/8/8/PPQ2PPP/4R1K1 w - - 0 1', mode: 'mate', mate: 2, sol: ['c2c8', 'b7c8', 'e1e8'],
              alt: { 'e1e8': 'La tour noire en c8 protège e8 : elle prend ta tour. Il faut d\'abord éliminer ce défenseur.' },
              text: 'La tour noire en c8 garde la dernière rangée. Élimine-la, même si ça coûte ta dame : mat en 2 !', win: 'Magnifique ! Sans la tour, plus personne ne gardait la case e8.',
              hint: 'Prends la tour c8 avec ta dame. Ensuite, ta tour descend en e8.' }
          ]
        }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'strategie', title: 'Le château des stratèges', short: 'Stratégie', piece: 'b', color: 'sky',
      blurb: 'Centre, développement, roi à l\'abri, échanges.',
      lessons: [
        {
          id: 'centre', title: 'Le centre', piece: 'p',
          steps: [
            { t: 'info', fen: START, hl: { gold: ['d4', 'e4', 'd5', 'e5'] },
              text: 'Les 4 cases du milieu forment le centre. C\'est le sommet de la montagne : de là, tes pièces voient loin et vont partout très vite.' },
            { t: 'info', fen: '7k/8/8/8/4N3/8/8/N6K w - - 0 1', reach: ['e4', 'a1'],
              text: 'Ce cavalier au centre attaque 8 cases. Celui du coin, seulement 2 ! On dit : « cavalier au bord, cavalier mort ».' },
            { t: 'choose', fen: START, text: 'Quel premier coup est le meilleur ?',
              opts: [
                { u: 'e2e4', ok: true, why: 'Le pion prend le centre et ouvre la route à ta dame et à ton fou.' },
                { u: 'a2a4', why: 'Ce pion ne s\'occupe pas du centre.' },
                { u: 'h2h4', why: 'Ce pion ne s\'occupe pas du centre et laisse un trou devant ton roi.' }] },
            { t: 'choose', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', text: 'Les noirs ont aussi pris le centre. Quel est le meilleur coup ?',
              opts: [
                { u: 'g1f3', ok: true, why: 'Le cavalier sort vers le centre et attaque le pion e5.' },
                { u: 'g1h3', why: 'Cavalier au bord, cavalier mort : il est mal placé.' },
                { u: 'd1h5', why: 'Sortir la dame si tôt est risqué : les pièces noires vont la chasser en se développant.' }] },
            { t: 'find', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', mode: 'exact', sol: ['d2d4'],
              alt: { 'd2d3': 'd3 est solide, mais d4 prend beaucoup plus de place au centre !' },
              text: 'Ton pion c3 a préparé un grand coup. Avance un pion au centre !', win: 'Bravo ! Tes pions occupent le centre.',
              hint: 'Le pion c3 protège la case d4.' }
          ]
        },
        {
          id: 'developpement', title: 'Sortir ses pièces', piece: 'n',
          steps: [
            { t: 'info', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', hl: { green: ['f3', 'c4'] },
              text: 'Au début de la partie, chaque coup doit faire entrer une nouvelle pièce dans le jeu : les cavaliers et les fous d\'abord. Ici, tu as déjà sorti deux pièces.' },
            { t: 'choose', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', text: 'Quels coups sont bons ici ? (Il y en a deux !)', multi: true,
              opts: [
                { u: 'e1g1', ok: true, why: 'Super : ton roi est à l\'abri et ta tour se réveille.' },
                { u: 'b1c3', ok: true, why: 'Bien : une pièce de plus entre dans le jeu.' },
                { u: 'a2a3', why: 'Ce coup ne sort aucune pièce : tu perds du temps.' },
                { u: 'f3g5', why: 'Le cavalier attaque f7 tout seul... et la dame noire peut le prendre en g5 !' }] },
            { t: 'find', fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', mode: 'exact', sol: [['b1c3', 'g1f3']],
              alt: { 'c1g5': 'Attention, ton fou en g5 serait pris par la dame noire ! Commence plutôt par un cavalier.', 'c1f4': 'Bonne idée de sortir une pièce ! Mais ici, commence par un cavalier : il protège ton centre.' },
              text: 'À toi : sors un cavalier !', win: 'Très bien, une pièce de plus est prête à se battre.', hint: 'Tes cavaliers et tes fous sont encore à la maison.' }
          ]
        },
        {
          id: 'roi-abri', title: 'Le roi à l\'abri', piece: 'k',
          steps: [
            { t: 'info', fen: 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7', hl: { green: ['g1', 'g8'] },
              text: 'Ton roi est bien plus en sécurité dans un coin, derrière ses pions. Pour l\'y mettre, il existe un coup spécial : le roque.' },
            { t: 'info', fen: '4k3/8/8/8/8/8/PPPPPPPP/RN1QK2R w K - 0 1', anim: ['e1g1'],
              text: 'Le roque : le roi fait deux pas vers la tour, et la tour saute par-dessus le roi. C\'est le seul coup où deux pièces bougent en même temps !' },
            { t: 'choose', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', text: 'Quel coup protège le mieux ton roi ?',
              opts: [
                { u: 'e1g1', ok: true, why: 'Le roque met ton roi dans le coin, protégé par ses pions.' },
                { u: 'e1f1', why: 'Le roi a bougé : il ne pourra plus jamais roquer.' },
                { u: 'g2g4', why: 'Ce pion laisse des trous devant ton roi.' }] },
            { t: 'find', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', mode: 'exact', sol: ['e1g1'],
              text: 'Fais le petit roque : touche ton roi, puis la case g1.', win: 'Ton roi est à l\'abri !', hint: 'Le roi va en g1 et la tour saute en f1 toute seule.' }
          ]
        },
        {
          id: 'echanges', title: 'La valeur des pièces', piece: 'r',
          steps: [
            { t: 'info', fen: '8/8/8/8/8/8/8/8 w - - 0 1', values: true,
              text: 'Chaque pièce a une valeur en points. Quand tu prends et que l\'adversaire reprend, compte les points pour savoir qui gagne l\'échange. Le roi n\'a pas de prix : on ne peut jamais le perdre !' },
            { t: 'choose', fen: '4k3/ppp2ppp/3p4/4n3/3P4/8/PPP2PPP/4R1K1 w - - 0 1', text: 'Le cavalier noir est protégé par un pion. Avec quoi le prends-tu ?',
              opts: [
                { u: 'd4e5', ok: true, why: 'Tu prends un cavalier (3) avec un pion (1). Même s\'il reprend, tu gagnes 2 points !' },
                { u: 'e1e5', why: 'Ta tour (5) contre un cavalier (3) : après dxe5, tu perds 2 points.' }] },
            { t: 'choose', fen: '3q1rk1/5ppp/8/8/8/2N5/P4PPP/3Q2K1 w - - 0 1', text: 'Tu as un cavalier de plus. Que fais-tu ?',
              opts: [
                { u: 'd1d8', ok: true, why: 'Quand tu as plus de pièces, échange ! Avec moins de pièces sur l\'échiquier, ton cavalier de plus compte encore plus.' },
                { u: 'd1e2', why: 'Ce n\'est pas une erreur, mais en évitant l\'échange, tu laisses à l\'adversaire sa dame pour t\'embêter.' }] }
          ]
        },
        {
          id: 'equipe', title: 'Les pièces en équipe', piece: 'r',
          steps: [
            { t: 'info', fen: 'r4rk1/pp3ppp/2p1p3/8/8/4P3/PPP2PPP/R4RK1 w - - 0 1', hl: { gold: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'] },
              text: 'Une colonne sans aucun pion s\'appelle une colonne ouverte. Les tours adorent les colonnes ouvertes : elles peuvent filer jusqu\'au camp adverse.' },
            { t: 'choose', fen: 'r4rk1/pp3ppp/2p1p3/8/8/4P3/PPP2PPP/R4RK1 w - - 0 1', text: 'Où places-tu ta tour ?',
              opts: [
                { u: 'f1d1', ok: true, why: 'Ta tour prend la colonne ouverte !' },
                { u: 'a1b1', why: 'Sur la colonne b, ta tour est bloquée par ton propre pion.' },
                { u: 'f1e1', why: 'La colonne e est bouchée par ton pion e3.' }] },
            { t: 'info', fen: '3qr1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', arrows: [['e1', 'e2', 'b'], ['e2', 'e8', 'g']],
              text: 'Deux tours l\'une derrière l\'autre sont très fortes : on dit qu\'elles sont doublées. Elles s\'aident mutuellement.' },
            { t: 'find', fen: '3qr1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', mode: 'mate', mate: 2, sol: ['e2e8', 'd8e8', 'e1e8'],
              text: 'Grâce à tes tours doublées, il y a un mat en 2. Trouve-le !', win: 'Bravo ! La deuxième tour a fini le travail.', hint: 'Prends la tour noire en e8 : si la dame reprend, ta deuxième tour arrive.' }
          ]
        }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'ouvertures', title: 'La forêt des ouvertures', short: 'Ouvertures', piece: 'p', color: 'leaf',
      blurb: 'Bien commencer, en comprenant chaque coup.',
      lessons: [
        {
          id: 'regles-or', title: 'Les 3 règles d\'or', piece: 'p',
          steps: [
            { t: 'info', fen: START, hl: { gold: ['d4', 'e4', 'd5', 'e5'] },
              text: 'Au début de la partie : 1. Prends le centre avec un pion. 2. Sors tes cavaliers et tes fous. 3. Mets ton roi à l\'abri avec le roque. Et ne sors pas ta dame trop tôt !' },
            { t: 'choose', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', text: 'Quel coup respecte les règles d\'or ?',
              opts: [
                { u: 'f1c4', ok: true, why: 'Le fou sort sur une belle diagonale et vise f7.' },
                { u: 'd1e2', why: 'La dame sort trop tôt et bouche la route de ton fou.' },
                { u: 'h2h3', why: 'Ce coup ne sort aucune pièce.' }] },
            { t: 'choose', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', text: 'Tu as les noirs. Que réponds-tu à 1.e4 ?',
              opts: [
                { u: 'e7e5', ok: true, why: 'Toi aussi, tu prends le centre !' },
                { u: 'a7a6', why: 'Ce coup ne s\'occupe pas du centre.' },
                { u: 'f7f6', why: 'Ce coup affaiblit ton roi et prend la place de ton cavalier.' }] }
          ]
        },
        {
          id: 'italienne', title: 'La partie italienne', piece: 'b', side: 'w',
          steps: [
            { t: 'line', fen: START, side: 'w', text: 'Joue l\'ouverture avec les blancs. À chaque coup, une question t\'aide à trouver l\'idée.',
              win: 'Bravo ! Tu connais la partie italienne : toutes tes pièces sont prêtes et ton roi est à l\'abri.',
              moves: [
                { u: 'e2e4', q: 'Prends le centre avec le pion devant ton roi.' },
                { u: 'e7e5', why: 'Ils prennent aussi le centre.' },
                { u: 'g1f3', q: 'Sors un cavalier qui attaque le pion e5.', alt: { 'b1c3': 'Bon coup aussi, mais ici on attaque e5 avec l\'autre cavalier.' } },
                { u: 'b8c6', why: 'Ils protègent leur pion e5.' },
                { u: 'f1c4', q: 'Sors ton fou sur la diagonale qui vise f7, la case faible près du roi noir.' },
                { u: 'f8c5', why: 'Ils sortent leur fou, eux aussi.' },
                { u: 'e1g1', q: 'Ton cavalier et ton fou sont sortis : mets ton roi à l\'abri !', alt: { 'f3g5': 'Le cavalier seul en g5 ne fait pas peur, et la dame noire peut le prendre !' } },
                { u: 'g8f6', why: 'Ils attaquent ton pion e4.' },
                { u: 'd2d3', q: 'Protège ton pion e4 avec un autre pion. En plus, ça ouvre la route à ton deuxième fou.' },
                { u: 'd7d6', why: 'Ils protègent e5 de la même façon.' },
                { u: 'c2c3', q: 'Prépare d4 pour avoir plus tard un grand centre.' },
                { u: 'e8g8', why: 'Ils mettent aussi leur roi à l\'abri.' }] }
          ]
        },
        {
          id: 'noirs-e4', title: 'Les noirs contre 1.e4', piece: 'n', side: 'b',
          steps: [
            { t: 'line', fen: START, side: 'b', text: 'Cette fois, tu as les noirs. Les blancs commencent par 1.e4.',
              win: 'Parfait ! Tu as pris le centre, sorti tes pièces et roqué. C\'est comme ça qu\'on joue une ouverture.',
              moves: [
                { u: 'e2e4', why: 'Ils prennent le centre.' },
                { u: 'e7e5', q: 'Réponds en prenant toi aussi le centre.' },
                { u: 'g1f3', why: 'Ils attaquent ton pion e5.' },
                { u: 'b8c6', q: 'Ton pion e5 est attaqué : protège-le en sortant un cavalier.', alt: { 'd7d6': 'Ça protège e5, mais un cavalier qui sort, c\'est encore mieux.' } },
                { u: 'f1c4', why: 'Le fou blanc vise f7.' },
                { u: 'g8f6', q: 'Sors ton autre cavalier : il attaque le pion e4 et protège ton roi.' },
                { u: 'd2d3', why: 'Ils protègent leur pion e4.' },
                { u: 'f8e7', q: 'Sors ton fou pour pouvoir roquer. Une case tranquille près de ton roi fera l\'affaire.', alt: { 'f8c5': 'Bon coup aussi ! Ici, on choisit une case plus tranquille pour le fou.' } },
                { u: 'e1g1', why: 'Ils mettent leur roi à l\'abri.' },
                { u: 'e8g8', q: 'À ton tour : mets ton roi à l\'abri !' }] }
          ]
        },
        {
          id: 'londres', title: 'Le système de Londres', piece: 'b', side: 'w',
          steps: [
            { t: 'info', fen: 'rnbq1rk1/ppp1bppp/4pn2/3p4/3P1B2/3BPN2/PPP2PPP/RN1Q1RK1 b - - 0 6', hl: { green: ['d4', 'e3', 'f4', 'd3', 'f3', 'g1'] },
              text: 'Le Londres, c\'est toujours le même plan avec les blancs : d4, Ff4, e3, Cf3, Fd3 et roque. Facile à retenir, et toutes tes pièces sont bien placées !' },
            { t: 'line', fen: START, side: 'w', text: 'Joue le Londres coup par coup.',
              win: 'Bravo ! Tu as joué le système de Londres. Tu pourras utiliser ce plan dans beaucoup de parties.',
              moves: [
                { u: 'd2d4', q: 'Cette fois, prends le centre avec le pion devant ta dame.' },
                { u: 'd7d5', why: 'Ils prennent aussi le centre.' },
                { u: 'c1f4', q: 'Sors d\'abord le fou qui est derrière ton pion d2... avant de bloquer sa route avec e3 !' },
                { u: 'g8f6', why: 'Ils sortent un cavalier.' },
                { u: 'e2e3', q: 'Protège ton pion d4 avec un pion et ouvre la route à ton autre fou.' },
                { u: 'e7e6', why: 'Ils font pareil.' },
                { u: 'g1f3', q: 'Sors ton cavalier vers le centre.' },
                { u: 'f8e7', why: 'Ils sortent leur fou.' },
                { u: 'f1d3', q: 'Sors ton deuxième fou sur une belle diagonale.' },
                { u: 'e8g8', why: 'Leur roi est maintenant à l\'abri.' },
                { u: 'e1g1', q: 'Et maintenant ? Mets ton roi à l\'abri !' }] }
          ]
        },
        {
          id: 'berger', title: 'Le piège du berger', piece: 'q', side: 'b',
          steps: [
            { t: 'info', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', anim: ['h5f7'],
              text: 'Le coup du berger : la dame, aidée par le fou, prend f7 et fait mat. Beaucoup d\'enfants tombent dans ce piège... mais pas toi ! Apprends à te défendre.' },
            { t: 'line', fen: START, side: 'b', text: 'Tu as les noirs. Les blancs vont essayer le coup du berger.',
              win: 'Bravo ! Tu sais te défendre contre le coup du berger. Retiens : surveille toujours la case f7 !',
              moves: [
                { u: 'e2e4', why: 'Ils prennent le centre.' },
                { u: 'e7e5', q: 'Réponds en prenant le centre.' },
                { u: 'd1h5', why: 'La dame blanche sort très tôt. Elle attaque ton pion e5... et vise f7 !' },
                { u: 'b8c6', q: 'Ton pion e5 est attaqué : protège-le en sortant un cavalier.' },
                { u: 'f1c4', why: 'Danger ! La dame et le fou visent f7 : ils menacent Dxf7 mat !' },
                { u: 'g7g6', q: 'Chasse la dame avec un pion : il bloque aussi sa route vers f7.',
                  alt: { 'g8f6': 'Non ! Après Cf6, la dame prend f7 : échec et mat !', 'd8e7': 'Bonne idée, ça protège f7. Mais il y a mieux : chasse la dame avec un pion !', 'd8f6': 'Bonne idée, ça protège f7. Mais il y a mieux : chasse la dame avec un pion !' } },
                { u: 'h5f3', why: 'La dame recule mais vise encore f7 !' },
                { u: 'g8f6', q: 'Bloque la route de la dame vers f7 avec ton cavalier.' }] }
          ]
        }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'finales', title: 'La montagne des finales', short: 'Finales', piece: 'q', color: 'grape',
      blurb: 'Promouvoir un pion et faire mat à coup sûr.',
      lessons: [
        {
          id: 'course', title: 'La course du pion', piece: 'p',
          steps: [
            { t: 'info', fen: '8/8/8/1P6/8/8/6k1/K7 w - - 0 1', anim: ['b5b6', 'g2f3', 'b6b7', 'f3e4', 'b7b8q'],
              text: 'Un pion qui arrive tout au bout de l\'échiquier se transforme ! On choisit presque toujours une dame. C\'est la promotion.' },
            { t: 'info', fen: '8/8/8/8/2P5/8/6k1/K7 w - - 0 1', hl: { gold: ['c4', 'd4', 'e4', 'f4', 'g4', 'c5', 'd5', 'e5', 'f5', 'g5', 'c6', 'd6', 'e6', 'f6', 'g6', 'c7', 'd7', 'e7', 'f7', 'g7', 'c8', 'd8', 'e8', 'f8', 'g8'] },
              text: 'La règle du carré : imagine un carré entre le pion et la dernière rangée. Si le roi adverse peut entrer dans le carré à son tour, il attrape le pion. Sinon, le pion gagne la course !' },
            { t: 'choose', fen: '8/8/8/8/2P5/8/6k1/K7 w - - 0 1', text: 'Les blancs jouent. Le roi noir peut-il attraper le pion ?',
              opts: [
                { label: 'Non, le pion gagne', ok: true, why: 'Exact ! Le roi est trop loin, en dehors du carré.' },
                { label: 'Oui, le roi l\'attrape', why: 'Regarde le carré : le roi noir est dehors, il n\'arrivera jamais à temps.' }] },
            { t: 'play', fen: '8/8/8/8/2P5/8/6k1/K7 w - - 0 1', goal: 'promote', max: 8, eng: { time: 200 },
              text: 'Pousse ton pion jusqu\'au bout et fais une dame !', win: 'Promotion ! Ton pion est devenu une dame.' }
          ]
        },
        {
          id: 'roi-pion', title: 'Le roi aide son pion', piece: 'k',
          steps: [
            { t: 'info', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', hl: { green: ['e6'] },
              text: 'Quand le roi adverse est tout près, ton roi doit aider ton pion. La règle : ton roi passe DEVANT ton pion et lui ouvre le chemin.' },
            { t: 'play', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', max: 12, eng: { time: 300 },
              text: 'Fais une dame ! Attention au pat : si le roi noir ne peut plus bouger sans être en échec, c\'est match nul.', win: 'Bravo ! Ton roi a bien escorté ton pion.' }
          ]
        },
        {
          id: 'opposition', title: 'L\'opposition', piece: 'k',
          steps: [
            { t: 'info', fen: '8/8/8/3k4/8/3K4/4P3/8 b - - 0 1', orient: 'w', hl: { gold: ['d4'] }, anim: ['d5e5', 'd3c4'],
              text: 'Les deux rois sont face à face, avec une case vide entre eux : c\'est l\'opposition. Le roi qui doit jouer est obligé de s\'écarter... et l\'autre roi passe à côté !' },
            { t: 'choose', fen: '8/8/8/3k4/8/8/3KP3/8 w - - 0 1', text: 'C\'est à toi. Quel coup prend l\'opposition ?',
              opts: [
                { u: 'd2d3', ok: true, why: 'Ton roi se place face au roi noir, avec une case entre eux. C\'est le roi noir qui devra céder le passage.' },
                { u: 'd2e3', why: 'Le roi noir répond Re5 : c\'est lui qui prend l\'opposition, et ton roi ne peut plus avancer.' },
                { u: 'd2c3', why: 'Le roi noir passe devant ton pion avec Re4 : ton pion ne pourra plus avancer.' }] },
            { t: 'play', fen: '8/8/8/3k4/8/8/3KP3/8 w - - 0 1', goal: 'promote', max: 18, eng: { time: 300 },
              text: 'À toi : prends l\'opposition, fais passer ton roi devant ton pion, puis fais une dame !', win: 'Champion ! Grâce à l\'opposition, ton roi a ouvert la route à ton pion.' }
          ]
        },
        {
          id: 'escalier', title: 'Le mat de l\'escalier', piece: 'r',
          steps: [
            { t: 'info', fen: 'R2k4/1R6/8/8/8/8/8/4K3 b - - 0 1', arrows: [['a8', 'h8', 'r'], ['b7', 'h7', 'b']],
              text: 'Avec deux tours, c\'est facile : une tour bloque une rangée, l\'autre donne échec sur la rangée suivante. Elles montent chacune à leur tour, comme les marches d\'un escalier.' },
            { t: 'find', fen: '7k/R7/8/8/8/8/1R6/6K1 w - - 0 1', mode: 'mate', mate: 1, sol: ['b2b8'],
              text: 'La dernière marche : mat en 1 !', win: 'Échec et mat avec les deux tours !', hint: 'Une tour garde la 7e rangée. L\'autre monte en haut.' },
            { t: 'play', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', goal: 'mate', max: 15, eng: { time: 250 },
              text: 'Fais l\'escalier jusqu\'au mat ! Garde tes tours loin du roi noir pour qu\'il ne puisse pas les prendre.', win: 'Mat de l\'escalier réussi !' }
          ]
        },
        {
          id: 'mat-dame', title: 'Le mat avec la dame', piece: 'q',
          steps: [
            { t: 'info', fen: '7k/8/6QK/8/8/8/8/8 b - - 0 1', hl: { red: ['h8'] },
              text: 'Attention au pat ! Ici, le roi noir n\'est pas en échec, mais il ne peut aller nulle part. C\'est match nul ! La dame doit toujours laisser une case au roi, jusqu\'au mat.' },
            { t: 'find', fen: '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', mode: 'mate', mate: 1, sol: ['g5g7'],
              alt: { 'g5g6': 'Pat ! Le roi noir ne peut plus bouger mais il n\'est pas en échec : match nul.' },
              text: 'Trouve le mat... et évite le pat !', win: 'Échec et mat, sans pat. Bravo !', hint: 'Ton roi peut protéger ta dame.' },
            { t: 'play', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', max: 20, eng: { time: 250 },
              text: 'Fais mat avec ta dame et ton roi. Pousse le roi noir vers le bord, puis approche ton roi.', win: 'Superbe ! Tu sais faire mat avec la dame.' }
          ]
        },
        {
          id: 'mat-tour', title: 'Le mat avec la tour', piece: 'r',
          steps: [
            { t: 'info', fen: '8/8/8/4k3/8/8/8/3RK3 w - - 0 1', arrows: [['d1', 'd8', 'b']],
              text: 'Avec une seule tour, c\'est plus long. La tour coupe le roi noir, ton roi s\'approche, et ensemble ils le poussent vers le bord. Prends ton temps et utilise les indices !' },
            { t: 'play', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', max: 40, eng: { time: 250 },
              text: 'Fais mat avec ta tour et ton roi.', win: 'Champion ! Le mat avec la tour, c\'est du travail d\'équipe.' }
          ]
        },
        {
          id: 'convertir', title: 'Gagner avec plus de pièces', piece: 'q',
          steps: [
            { t: 'info', fen: '6k1/5ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1',
              text: 'Quand tu as plus de pièces : 1. échange les pièces (pas les pions !), 2. pousse tes pions vers la promotion, 3. fais mat. Et surveille toujours tes pièces pour ne rien perdre.' },
            { t: 'play', fen: '6k1/5ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', goal: 'win', max: 60, eng: { time: 200 },
              text: 'Tu as une tour de plus. Gagne la partie !', win: 'Victoire ! Tu as su transformer ton avantage.' }
          ]
        }
      ]
    }
  ];

  /* ------------------------------------------------------------------ */
  var puzzleSets = [
    {
      id: 'mat1', title: 'Mat en 1', mate: 1, color: 'coral',
      puzzles: [
        { fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', sol: ['e1e8'] },
        { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', sol: ['h5f7'] },
        { fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2', sol: ['d8h4'] },
        { fen: 'r5rk/6pp/8/4N3/8/8/PP6/1K6 w - - 0 1', sol: ['e5f7'] },
        { fen: '7k/8/5N2/8/8/8/8/6RK w - - 0 1', sol: ['g1g8'] },
        { fen: '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', sol: ['g5g7'] },
        { fen: '6k1/5ppp/8/8/8/8/r4PPP/6K1 b - - 0 1', sol: ['a2a1'] },
        { fen: '5rk1/5ppp/8/7Q/8/3B4/5PPP/6K1 w - - 0 1', sol: ['h5h7'] },
        { fen: '5rk1/5p1p/6pQ/8/8/8/1B3PPP/6K1 w - - 0 1', sol: ['h6g7'] },
        { fen: '7k/R7/8/8/8/8/1R6/6K1 w - - 0 1', sol: ['b2b8'] }
      ]
    },
    {
      id: 'meilleur', title: 'Le meilleur coup', color: 'sky',
      puzzles: [
        { fen: '4k3/8/8/8/1n6/8/8/R3K3 b - - 0 1', sol: ['b4c2'], hint: 'Un cavalier peut attaquer deux pièces à la fois.' },
        { fen: '6r1/8/8/3k4/8/8/2Q3PP/6K1 w - - 0 1', sol: [['c2b3', 'c2a2'], '*', 'b3g8'], hint: 'Le roi et la tour noirs sont sur la même diagonale.' },
        { fen: '7k/3p4/8/8/2N1N3/8/8/4K3 b - - 0 1', sol: ['d7d5'], hint: 'Un pion peut faire une fourchette.' },
        { fen: '4k3/8/8/2q5/4N3/8/5PPP/4R1K1 w - - 0 1', sol: ['e4c5'], hint: 'Si ton cavalier bouge, ta tour donne échec.' },
        { fen: 'r1q1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', sol: ['b5d6'], hint: 'Cherche une fourchette royale.' },
        { fen: '4k3/8/8/4q3/8/8/5PPP/2R2K2 w - - 0 1', sol: ['c1e1'], hint: 'La dame noire est devant son roi.' },
        { fen: 'r3k3/8/8/8/3K4/8/8/3Q4 b - - 0 1', sol: ['a8d8', '*', 'd8d1'], hint: 'Le roi blanc est devant sa dame.' },
        { fen: '7k/7p/1r4p1/8/8/8/5PPP/3Q2K1 w - - 0 1', sol: ['d1d4'], mode: 'best', hint: 'Une dame peut attaquer dans deux directions à la fois.' }
      ]
    },
    {
      id: 'mat2', title: 'Mat en 2', mate: 2, color: 'grape',
      puzzles: [
        { fen: '3r2k1/5ppp/1q6/8/8/8/3Q1PPP/3R2K1 w - - 0 1', sol: ['d2d8', 'b6d8', 'd1d8'], hint: 'Un sacrifice de dame sur la dernière rangée.' },
        { fen: '5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1', sol: ['d5g8', 'f8g8', 'h6f7'], hint: 'Le roi noir peut être étouffé.' },
        { fen: '7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', sol: ['a2a7', '*', 'b1b8'], hint: 'Une tour bloque, l\'autre fait mat.' },
        { fen: '3qr1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', sol: ['e2e8', 'd8e8', 'e1e8'], hint: 'Tes deux tours sont doublées.' },
        { fen: '6k1/8/8/8/8/Q7/8/1R4K1 w - - 0 1', sol: ['a3a7', '*', 'b1b8'], hint: 'La dame bloque une rangée.' },
        { fen: '3r2k1/3q1ppp/8/8/8/1Q6/5PPP/3R2K1 b - - 0 1', sol: ['d7d1', 'b3d1', 'd8d1'], hint: 'Le roi blanc est enfermé derrière ses pions.' },
        { fen: '7k/5ppp/1r3b2/5B2/8/8/2R2PPP/6K1 w - - 0 1', sol: ['c2c8', 'f6d8', 'c8d8'], hint: 'Le roi noir est enfermé derrière ses pions.' },
        { fen: '7k/p1n2ppp/8/8/8/8/P3QPPP/4R1K1 w - - 0 1', sol: ['e2e8', 'c7e8', 'e1e8'], hint: 'Ta dame et ta tour sont sur la même colonne.' },
        { fen: '6k1/p4ppp/3n4/2R1Q3/8/8/P4PPP/6K1 w - - 0 1', sol: ['c5c8', 'd6c8', 'e5e8'], hint: 'Si le cavalier prend ta tour, il quitte une case importante.' },
        { fen: '7k/n5pp/8/6B1/8/2Q4R/5PPP/6K1 w - - 0 1', sol: ['g5h6'], hint: 'Le pion g7 est attaqué deux fois : par ta dame... et par qui d\'autre ?' }
      ]
    },
    {
      id: 'mat3', title: 'Mat en 3', mate: 3, color: 'leaf',
      puzzles: [
        { fen: '5rk1/5Npp/8/8/2Q5/8/5PPP/6K1 w - - 0 1', sol: ['f7h6', 'g8h8', 'c4g8', 'f8g8', 'h6f7'], hint: 'Un échec double, puis un sacrifice de dame.' },
        { fen: '6k1/5pp1/7p/1R6/8/5B1Q/5PPP/6K1 w - - 0 1', sol: ['b5b8'], hint: 'Commence par un échec sur la dernière rangée.' },
        { fen: '6k1/p4p2/6p1/7p/5B2/8/P4PPP/Q5K1 w - - 0 1', sol: ['f4h6'], hint: 'Ta dame et ton fou peuvent viser la case g7 ensemble.' },
        { fen: '7k/p4ppp/8/1n2B3/6N1/6Q1/P4PPP/6K1 w - - 0 1', sol: ['g4h6'], hint: 'Ton fou vise g7. Ton cavalier peut menacer f7 et g8.' }
      ]
    }
  ];

  /* Adversaires de l'ordinateur */
  var levels = [
    { id: 1, name: 'Pépin', animal: 'poussin', desc: 'Il vient d\'apprendre les règles.', opts: { depth: 1, quiesce: false, noise: 220, randomPct: 0.3 } },
    { id: 2, name: 'Noisette', animal: 'lapin', desc: 'Elle prend tout ce qui traîne.', opts: { depth: 1, noise: 110, randomPct: 0.1 } },
    { id: 3, name: 'Filou', animal: 'renard', desc: 'Il voit les coups simples.', opts: { depth: 2, noise: 55 } },
    { id: 4, name: 'Hulotte', animal: 'hibou', desc: 'Elle réfléchit un peu plus loin.', opts: { depth: 3, noise: 25 } },
    { id: 5, name: 'Bruno', animal: 'ours', desc: 'Un adversaire solide.', opts: { depth: 4, noise: 10, time: 1500 } },
    { id: 6, name: 'Draco', animal: 'dragon', desc: 'Le grand champion de l\'île.', opts: { time: 2000 } }
  ];

  var ranks = [
    { xp: 0, name: 'Petit pion', piece: 'p' },
    { xp: 120, name: 'Cavalier', piece: 'n' },
    { xp: 300, name: 'Fou', piece: 'b' },
    { xp: 550, name: 'Tour', piece: 'r' },
    { xp: 900, name: 'Dame', piece: 'q' },
    { xp: 1400, name: 'Roi', piece: 'k' },
    { xp: 2200, name: 'Grand maître', piece: 'k' }
  ];

  var badges = [
    { id: 'premier-pas', name: 'Premier pas', desc: 'Terminer une première leçon.', icon: 'p' },
    { id: 'premier-mat', name: 'Premier mat', desc: 'Faire un premier échec et mat.', icon: 'k' },
    { id: 'parfait', name: 'Sans faute', desc: 'Obtenir 3 étoiles à une leçon.', icon: 'star' },
    { id: 'fourchette', name: 'Fourchette d\'or', desc: 'Terminer la leçon sur la fourchette.', icon: 'n' },
    { id: 'defis-10', name: 'Chercheur', desc: 'Réussir 10 défis.', icon: 'b' },
    { id: 'defis-25', name: 'Détective', desc: 'Réussir 25 défis.', icon: 'q' },
    { id: 'victoire-1', name: 'Première victoire', desc: 'Battre un adversaire.', icon: 'r' },
    { id: 'victoire-3', name: 'Rusé comme Filou', desc: 'Battre Filou le renard.', icon: 'n' },
    { id: 'victoire-5', name: 'Plus fort que l\'ours', desc: 'Battre Bruno l\'ours.', icon: 'q' },
    { id: 'victoire-6', name: 'Dompteur de dragon', desc: 'Battre Draco le dragon.', icon: 'k' },
    { id: 'penseur', name: 'Grand penseur', desc: 'Utiliser 20 fois les 3 questions.', icon: 'think' },
    { id: 'analyste', name: 'Analyste', desc: 'Analyser 3 de tes parties.', icon: 'search' },
    { id: 'serie-3', name: 'Régulier', desc: 'Jouer 3 jours de suite.', icon: 'flame' },
    { id: 'monde-tactique', name: 'Maître tacticien', desc: 'Finir l\'île des tactiques.', icon: 'n' },
    { id: 'monde-finales', name: 'Alpiniste', desc: 'Finir la montagne des finales.', icon: 'q' },
    { id: 'corrige-5', name: 'Je corrige mes erreurs', desc: 'Corriger 5 erreurs de tes parties.', icon: 'retry' },
    { id: 'defis-100', name: 'Chasseur de défis', desc: 'Réussir 100 défis.', icon: 'r' },
    { id: 'niveau-900', name: 'Œil de lynx', desc: 'Atteindre le niveau 900 aux défis.', icon: 'search' }
  ];

  var puzzleThemes = [
    { id: 'mat1', title: 'Mat en 1', piece: 'k', color: 'coral', ask: 'fais échec et mat en 1 coup', min: 0 },
    { id: 'gratuit', title: 'Pièces gratuites', piece: 'p', color: 'sun', ask: 'gagne une pièce', min: 0 },
    { id: 'fourchette', title: 'Fourchettes', piece: 'n', color: 'sky', ask: 'trouve la fourchette', min: 0 },
    { id: 'clouage', title: 'Clouages', piece: 'b', color: 'grape', ask: 'trouve le clouage', min: 0 },
    { id: 'enfilade', title: 'Enfilades', piece: 'r', color: 'leaf', ask: 'trouve l\'enfilade', min: 0 },
    { id: 'decouverte', title: 'À la découverte', piece: 'b', color: 'sky', ask: 'trouve l\'attaque à la découverte', min: 0 },
    { id: 'defenseur', title: 'Éliminer le défenseur', piece: 'b', color: 'coral', ask: 'élimine le défenseur', min: 0 },
    { id: 'promotion', title: 'Promotion', piece: 'p', color: 'leaf', ask: 'fais avancer ton pion', min: 0 },
    { id: 'mat2', title: 'Mat en 2', piece: 'q', color: 'grape', ask: 'fais échec et mat en 2 coups', min: 600 },
    { id: 'sacrifice', title: 'Sacrifices', piece: 'q', color: 'coral', ask: 'trouve le sacrifice gagnant', min: 650 },
    { id: 'mat3', title: 'Mat en 3', piece: 'k', color: 'leaf', ask: 'fais échec et mat en 3 coups', min: 800 }
  ];
  var bank = typeof CONTENT_BANK !== 'undefined' ? CONTENT_BANK : [];
  if (!bank.length && typeof require === 'function') { try { bank = require('./bank.js'); } catch (e) { bank = []; } }

  return { worlds: worlds, puzzleSets: puzzleSets, levels: levels, ranks: ranks, badges: badges, puzzleThemes: puzzleThemes, bank: bank, START: START };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CONTENT;

