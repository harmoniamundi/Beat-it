# Séquenceur pas à pas

Un séquenceur de batterie et de mélodie, dans le même esprit que Chord Scales :
9 pistes de batterie, une piste mélodique (gamme et fondamentale au choix, un instrument par case),
tempo, swing, subdivisions (croches, triolets, doubles-croches), accents, humanisation, 8 patterns enchaînables en chanson,
export audio (WAV) et MIDI.
Il fonctionne sans connexion et s'installe sur l'écran d'accueil de l'iPhone.

## Essayer tout de suite (sur le Mac)

1. Décompressez le zip (double-clic).
2. Double-cliquez sur `index.html` : l'appli s'ouvre dans le navigateur.

Dans ce mode, les sons de la mélodie se chargent depuis le dossier. Le mode « hors ligne » et
l'installation sur iPhone demandent en revanche une publication sur un site (voir ci-dessous).

## Publier sur GitHub Pages (sans Terminal)

1. Dans GitHub Desktop : *File ▸ New repository…* — nom, par exemple `Sequenceur`,
   dossier local de votre choix. Cochez « Initialize with a README » seulement si vous le souhaitez.
2. Copiez **tout le contenu** du dossier décompressé (`index.html`, `sw.js`, `manifest.webmanifest`,
   `app/`, …) dans le dossier du dépôt.
3. Dans GitHub Desktop : *Commit to main*, puis *Publish repository* (décochez « Keep this code private »).
4. Sur github.com, dans le dépôt : *Settings ▸ Pages ▸ Build and deployment* :
   Source « Deploy from a branch », branche `main`, dossier `/ (root)`, puis *Save*.
5. Au bout d'une minute, l'appli est disponible à l'adresse
   `https://harmoniamundi.github.io/Sequenceur/` (adaptez au nom du dépôt).

## Installer sur l'iPhone

1. Ouvrez l'adresse ci-dessus dans **Safari**.
2. Laissez la page ouverte quelques secondes : une pastille « Sons hors ligne : x/26 » apparaît
   en bas à gauche pendant le téléchargement des instruments (environ 17 Mo), puis « Prêt hors ligne ».
3. Bouton Partager ▸ **Sur l'écran d'accueil**.

Ensuite l'appli s'ouvre comme une application et joue même sans réseau.

### Mode silencieux et écran allumé

- **Son malgré le mode silencieux** : l'appli déclare à iOS qu'elle « lit un média » (`navigator.audioSession`,
  iOS 16.4 et plus ; sur un iPhone plus ancien, une piste muette tourne en boucle pour obtenir le même effet).
  Le volume de l'iPhone (boutons latéraux) reste, lui, actif.
- **Écran qui ne s'éteint pas** tant que l'appli est affichée (API *Wake Lock*, iOS 16.4 et plus ; sur un iPhone
  plus ancien, une mini-vidéo muette invisible joue en boucle). Si on quitte l'appli ou verrouille l'iPhone à la main,
  l'écran se comporte normalement ; au retour, le maintien se réactive tout seul.
- Ces deux réglages démarrent au **premier toucher** de l'écran (règle d'iOS). Pensez à brancher l'iPhone si la
  séance est longue : écran allumé = batterie qui baisse plus vite. En mode économie d'énergie, iOS peut refuser de
  garder l'écran allumé.

## Organisation de l'écran

- **En-tête** : colonne de réglages (grand écran), annuler / refaire, **Sauvegardes**, **Exporter**, **Importer**, plein écran ;
  **⌨** (raccourcis clavier), le **tempo** (− / + ou saisie) et **Tap** (tapez en rythme, 4 fois ou plus) ; Jouer.
  Sur téléphone, les boutons n'ont que leur icône ; « Importer » est dans la fenêtre Sauvegardes et ⌨ est masqué.
- **Titre du morceau**, en haut de la page (cliquer pour le modifier ; Entrée pour valider, Échap pour annuler), avec la **disquette** :
  grise = projet sauvegardé, bleue = changements non enregistrés, coche verte un instant après la sauvegarde. Voir « Sauvegardes ».
- **Deux vues** (onglets à droite du titre), gardées dans le navigateur :
  - **Composer** : patterns et chanson (une seule barre), grilles de batterie et de mélodie. Les pistes de batterie n'y montrent que leur nom
    (M, S et volume sont dans l'onglet Mixage) ; le petit bouton de boucle « 16→ » apparaît en mode « Régler les pas ».
    Sur téléphone, chaque piste tient sur une ligne (nom court à gauche : GC, CC, Ch.f…).
  - **Arranger** : les 8 patterns en vignettes (batterie en haut, mélodie en bas, aux couleurs des instruments), avec *Éditer* (ou un clic sur la vignette),
    *+ Chanson*, *Copier*, *Coller*, *Vider* ; au-dessus, la chanson et les réglages de ses étapes.
- **Colonne de réglages**, en trois onglets, visible avec les grilles : **Rythme** (style, subdivision, swing, humanisation),
  **Mixage** (volumes généraux, instruments de la mélodie — niveau, M, S, un clic sur le nom ouvre l'éditeur de son —, pistes de batterie — M, S, volume ;
  un clic sur le nom fait entendre la piste) et **Options** (notes tenues, métronome, aides). Sur téléphone, bandeau « Réglages » à déplier.
  Dans Mixage, les pastilles des pistes et des instruments s'allument à chaque coup joué, comme celles de la grille (quel que soit le pattern affiché).
- **Largeur de la colonne** (grand écran) : glisser la poignée entre la colonne et les grilles ; double-clic (ou Début au clavier) : largeur normale ;
  flèches ← → au clavier quand la poignée a le focus. Tirée presque jusqu'au bord, la colonne se replie (le premier bouton de l'en-tête la rouvre).
  La largeur est gardée dans le navigateur.
- **Barres des grilles** : *Régler les pas* et *Générer* restent visibles ; les autres actions sont dans le menu **⋯**
  (batterie : Accents, Au hasard ; mélodie : Boucle, ↓ / ↑ Degré, Au hasard ; patterns : Copier, Coller).
- **Vider** : un bouton à côté de « Générer » dans la barre de chaque grille vide la batterie seule, ou la mélodie seule (couches comprises),
  du pattern affiché. ⌘Z annule.
- **Mélodie** : la ligne de résumé montre la fondamentale, la gamme, le style et **tous les instruments présents dans la grille** du pattern affiché ;
  l'instrument des cases y est mis en avant (en pointillés s'il n'est pas encore dans la grille). Un clic sur un instrument en fait l'instrument des cases.
  Le chevron replie ou déplie les menus de gamme et la palette d'instruments.
- **Explications** : repliées ; le petit **?** à côté d'un titre affiche celles du bloc. *Options ▸ Aides ▸ Afficher toutes les explications* les montre toutes.

## Tempo et effets en direct (onglet Mixage)

**Tempo** : deux tempos. Le *tempo du morceau* (celui de l'en-tête) fait partie du projet : enregistré, utilisé par les exports, annulable.
Le *tempo joué* est celui qu'on entend ; il est affiché en haut du bloc (en jaune, avec « · morceau : … », quand il diffère du tempo du morceau ;
le chiffre de l'en-tête passe aussi en jaune). Tempo joué = tempo du morceau, poussé par l'élastique, plus la dérive, puis ÷ 2 en Demi-temps et ralenti par le Freinage.
- **Tempo du morceau** (cadre plein) : le curseur, et les sauts ½, −10, −5, −1, +1, +5, +10, ×2. Ce sont les seuls réglages du bloc qui modifient le projet.
- **Variations en direct**, provisoires (cadre en pointillés) : *Élastique* (tant qu'on tient le curseur, le tempo joué est poussé ou retenu jusqu'à ±50 % ;
  on lâche, il revient) et *Continu* (dérive de −10 à +10 BPM par mesure pendant la lecture ; « Arrêter la dérive » fige le tempo joué,
  « Garder ce tempo » en fait le tempo du morceau). Rien de tout cela n'est enregistré ni exporté.
- **↺ Revenir au tempo du morceau** : apparaît dès que les deux tempos diffèrent, dans le bloc et dans l'en-tête (à côté du tempo, visible même onglet fermé).
  Il annule l'élastique, la dérive, le Demi-temps et le Freinage.

**Effets en direct**, comme sur un synthé (19 boutons, par familles) :
- *Filtres* : **Filtre ↓** (passe-bas résonant), **Filtre ↑** (passe-haut), **Wah** (bosse de fréquence qui balance au rythme des temps), **Phaser** ;
- *Espace* : **Écho** (calé sur le tempo : croche pointée), **Ping-pong** (écho qui saute de gauche à droite), **Réverb** (grande salle), **Flanger** ;
- *Grain* : **Disto**, **Bitcrush** (son numérique grossier : de 6 à 2 bits selon l'intensité), **Hachoir** (le son est coupé à chaque double-croche) ;
- *Jeu* : **Répét.** (reboucle le morceau de temps en cours : un temps, un demi ou un quart selon l'intensité ; la chanson continue d'avancer dessous),
  **Roulement** (chaque coup de batterie répété 2, 3 ou 4 fois), **Demi-temps** (tout deux fois plus lent), **Freinage** (le tempo tombe presque à l'arrêt,
  comme une bande qu'on arrête ; il repart au relâchement) ;
- *Hauteur et coupes* : **Octave +** / **Octave −** (la mélodie monte ou descend d'une octave), **Sans batt.** et **Sans mél.**

Un effet joue tant qu'on appuie sur son bouton (on peut en tenir plusieurs à la fois) ; avec **Verrou**, un appui l'allume et un autre l'éteint
(quitter le verrou éteint tout). **Intensité** règle chaque effet, même pendant qu'il joue.

**Passent dans les effets** : on choisit ce qui passe par les effets, piste de batterie par piste et instrument de la mélodie par instrument
(pastilles allumées = dans les effets, éteintes = son direct), ou d'un coup avec *Tout*, *Batterie*, *Mélodie*, *Rien*. Par défaut, tout passe.
Cela vaut pour tous les effets, y compris Répét. (seuls les sons aiguillés rebouclent, les autres continuent), Roulement (pistes aiguillées)
et Octave ± (instruments aiguillés) ; Demi-temps et Freinage changent le tempo, donc tout ; les deux coupes agissent toujours.
Le réglage est gardé dans le navigateur (ce n'est pas une partie du projet).

Le tempo élastique ou continu et les effets agissent sur ce qu'on entend : ils ne sont pas enregistrés avec le projet et les exports se font sans eux,
au tempo du morceau. Le clic du métronome ne passe pas par les effets.

## Raccourcis clavier

Même fonctionnement que dans Chord Scales (le moteur vient de Chord Scales : `app/shortcuts.js`). Le bouton **⌨** de l'en-tête montre tous les raccourcis
et permet d'en changer : cliquer sur la touche d'une action, puis appuyer sur la nouvelle touche (ou combinaison) ; Suppr. retire le raccourci,
↺ revient au défaut, « Tout rétablir » remet tout. Si la touche servait déjà, l'autre action la perd. Le réglage est gardé sur l'appareil.
Les infobulles des boutons indiquent leur raccourci. Les raccourcis ne jouent pas pendant une saisie de texte (titre, recherche) ; ⌘S sauvegarde partout.
Sur un clavier AZERTY, les chiffres marchent sans Maj (« & » = 1…).

Par défaut : Espace jouer / arrêter · ⌥↑ / ⌥↓ tempo ± 5 · T tap tempo · M clic · C mode Chanson · ⇧S suivre la lecture · 1 à 8 patterns A à H ·
← / → pattern précédent / suivant · ⌥C / ⌥V copier / coller le pattern · E régler les pas · A accents · G générer la batterie · ⇧G générer la mélodie ·
⌥⇧↑ / ⌥⇧↓ mélodie d'un degré · I instrument des cases suivant · ⌥1 / ⌥2 vues Composer / Arranger · ⇧F plein écran · D replier la batterie ·
⇧D replier la gamme et les instruments · ⌘B colonne de réglages · X onglet Mixage · ⌘S sauvegarder · ⇧⌘S sauvegarder sous… · ⌘O Sauvegardes ·
⌥N nouveau projet · ⌘E exporter · ⌘I importer · ⇧T titre du morceau · ⌥3 Arranger : Liste / Table de jeu · O ouvrir la porte · P plein écran de la Table · 0 tout voir ·
R enregistrer la prise. Fixes : ⌘Z annuler, ⇧⌘Z rétablir, Échap fermer ; dans la Table de jeu : Suppr, ⌘D, ⌘C / ⌘V, flèches.

## Gammes et modes

Le menu « Gamme » reprend les 74 gammes et modes de Mode Machine, avec les mêmes noms, les mêmes groupes et la même écriture des notes
(diatoniques, mineure mélodique, mineure harmonique et hongroises, exotiques, pentatoniques et blues, symétriques, maqâmat,
gammes indiennes et thātas carnatiques, dastgāhs, gamelans), plus la **gamme chromatique** (12 notes, groupe « Symétriques & Autres »).
La grille compte autant de lignes que la gamme a de notes (jusqu'à 25 : chromatique sur 2 octaves).
Les gammes sont décrites dans `app/theory.js` (liste `SCALES`) ; `node app/theory.test.js` vérifie leur écriture.

## Instruments de la mélodie (un par case)

Au-dessus de la grille mélodique, la palette « Instrument des cases » : on choisit un instrument, puis les cases
posées prennent **sa couleur et son son**, jusqu'à ce qu'on en choisisse un autre. Chaque case garde son instrument,
on peut donc mélanger (une ligne de basse, un accord d'orgue, une mélodie de flûte…).

- **Superposition** : cliquer une case déjà prise par un autre instrument ajoute l'instrument choisi sur une **ligne en dessous**, au même degré et au même pas (3 couches au plus par degré). La ligne apparaît quand elle contient une note et disparaît quand elle est vide.
  Recliquer là où l'instrument choisi est déjà présent le retire. **Alt + clic** remplace la case cliquée par l'instrument choisi ; **Maj + clic** efface la case cliquée, quel que soit son instrument.
  Un même instrument ne se pose qu'une fois par degré et par pas.
- **Une ligne par instrument** : quand deux ou trois instruments jouent la même note au même pas, le degré s'ouvre sur une 2e (ou 3e) ligne,
  et chaque instrument y garde sa propre ligne pour toutes ses notes de ce degré (la ligne principale va à celui qui en a le plus).
  Le rangement se fait à la fin de chaque geste, à l'ouverture d'un projet et après « Générer » ; il ne change rien au son.
- Des cases voisines d'un **même instrument** sur un même degré forment une note tenue (même si elles sont sur des couches différentes) ; un autre instrument recommence une note.
- « Octave » (à droite de la palette) décale tout un instrument de −3 à +3 octaves sans toucher à la grille
  (la basse est proposée 2 octaves plus bas, comme son registre naturel).
- 17 instruments, chacun avec **plusieurs sons au choix** (voir « Éditeur de son ») : Piano, Orgue, Guitare, Cordes, Basse, Basse synthé,
  Trompette, Cuivres (trombone, cor, tuba), Accordéon (accordéon, bandonéon), Flûte, Clarinette, Marimba, Vibraphone, Carillon, Synthé,
  Chiptune et Nappe.
- **Sons repris de Chord Scales** : quand un son existe aussi dans Chord Scales, c'est celui de Chord Scales qui joue (même échantillon,
  même chaîne de timbre) : guitare nylon (MusyngKite), guitare électrique dans l'ampli de Chord Scales, orgue à tirettes avec cabine Leslie,
  violon et trompette Virtual Playing Orchestra, clic du métronome. Les sons qui n'existaient que dans Chord Scales ont été ajoutés :
  piano électrique, orgue *Plein jeu* et *Doux*, guitares *Flamenca*, *Violão*, *Tres cubain*, *Électrique jazz*, *Crunch*, *Saturée*,
  *Lourde*, *Surf*, *Afro*, *Ronde*, *String machine*, contrebasse à l'archet, contrebasse (pizzicato), trombone, cor, tuba, accordéon,
  bandonéon, et toutes les percussions (voir « Son d'une piste de batterie »). Les sons propres à Beat it (orgue d'église, guitare acier,
  ensemble de cordes, violoncelle, pizzicato, flûtes, clarinette, hautbois, marimba, vibraphone, cloches, chœur, synthés) restent inchangés.
- Violon et tuba prennent d'eux-mêmes l'enregistrement des notes courtes (spiccato, staccato) pour les notes brèves.
- **Mélange** : dans l'onglet **Mixage** de la colonne de gauche, sous « Instruments de la mélodie », un curseur par instrument qui joue dans la mélodie (plus celui de la palette, pour le régler avant de poser des cases), à la couleur de l'instrument. De 0 à 150 % ; 100 = niveau d'origine. Le curseur « Mélodie » reste le niveau général de l'ensemble. Relâcher un curseur fait entendre l'instrument à son nouveau niveau ; les niveaux sont enregistrés avec le reste.
  Chaque instrument a aussi ses boutons **M** (couper) et **S** (l'écouter seul), comme les pistes de batterie : plusieurs solos s'additionnent, la ligne d'un instrument coupé ou hors solo s'estompe, et le son déjà parti (une nappe tenue) s'arrête aussitôt. Le solo ne concerne que les instruments de la mélodie, pas la batterie. Un solo laissé sur un instrument qui n'a plus aucune note est ignoré. Coupures et solos sont enregistrés avec le reste.
- Les anciennes sauvegardes sont reprises : leurs cases prennent l'instrument qui était alors choisi (elles forment la ligne principale).
- « Au hasard », « Générer » et « Vider » remplacent toute la mélodie, couches comprises.
- **Densité de la prochaine génération** : un petit curseur à droite du bouton « Générer » de chaque grille règle combien de coups
  (batterie) ou de notes (mélodie) poseront les prochains « Générer », « Ajouter » et « Au hasard ». Au milieu (*Style*) : la densité du style ;
  à gauche, jusqu'à 4 fois moins de chances de jouer ; à droite, jusqu'à 4 fois plus (la batterie garde toujours son ossature : grosse caisse
  sur le 1, caisse claire sur 2 et 4). Bouger le curseur ne change rien à ce qui est déjà dans la grille. Double-clic : retour au style.
  Réglage de l'outil, gardé dans le navigateur.
- **Ajouter** (barre de la mélodie, à côté de « Générer ») : ajoute une phrase dans le style pour l'instrument choisi dans la palette,
  sans toucher aux autres instruments. La phrase évite un peu les cases déjà prises et joue un peu moins là où les autres jouent,
  pour que les instruments se répondent. Si l'instrument est déjà dans la grille, ses notes sont remplacées (un nouveau clic propose
  une autre phrase). Une note qui tomberait sur une case déjà pleine (3 instruments sur le même degré au même pas) est laissée de côté.

## Éditeur de son

Bouton **crayon** ✎ (à côté du titre « Instrument des cases », au-dessus de la palette), ou clic sur le nom d'un instrument dans le mélangeur.
Une fenêtre s'ouvre ; en haut, la rangée des instruments (on peut en changer sans la fermer), en bas le bouton **Écouter** et les boutons *Annuler le changement* / *Réglages d'origine*.
Chaque réglage fait entendre le résultat un instant après ; pendant la lecture, il s'applique aux notes suivantes.

1. **Son** : des tuiles à toucher, par exemple pour l'orgue *Drawbar (jazz), Rock, Plein jeu, Doux, Église*, pour la guitare *Nylon, Flamenca,
   Violão, Tres cubain, Acier, Électrique clair, Électrique jazz, Crunch, Saturée, Lourde, Surf, Afro, Ronde*, pour les cordes *Ensemble,
   String machine, Violon, Violoncelle, Contrebasse (archet), Pizzicato*… Le dernier choix, « Synthé FM (DX7) », ouvre le moteur FM à 6 opérateurs (voir plus bas).
2. **Forme de la note** : une petite courbe qui suit les curseurs. *Attaque* (du coup sec au lever lent) et *Relâchement* (de la note coupée à la traîne longue) ; pour les synthés, *Descente* et *Maintien* en plus.
3. **Timbre** (*Brillance*, *Mordant*), **Mouvement** (*Vibrato*, *Chorus*), **Espace** (*Écho*, *Réverbération*), **Niveau** (*Volume*, *Position gauche-droite*, *Accord*) :
   des curseurs avec leur description en français et leurs deux extrémités (« sourd » ↔ « brillant »).
4. **Réglages avancés** (repliés) : pour les synthés, forme d'onde, voix superposées, filtre et enveloppe ; pour tous, résonance, vitesse du vibrato, temps et répétition de l'écho.

### Synthé FM (DX7), pour les connaisseurs

Chaque instrument qui avait un patch FM d'usine garde ce patch sous la tuile « Synthé FM (DX7) » : algorithmes 1 à 32, opérateurs OP1 à OP6 avec enveloppes à 4 vitesses et 4 niveaux
(à régler en tapant les nombres ou en tirant les points de la courbe), fréquences, mise à l'échelle du clavier, sensibilités, feedback, LFO, enveloppe de hauteur, patchs d'usine,
export / import du son en texte. Sur un champ, on peut **faire glisser l'étiquette** vers le haut ou le bas pour changer la valeur (Maj = plus vite).
Les 32 algorithmes sont ceux du DX7, redessinés de mémoire ; un schéma (surtout parmi les n° 7 à 18) pourrait différer d'un détail de l'original.

Les sons sont enregistrés avec le reste, dans le navigateur. Les anciennes sauvegardes sont reprises : un patch FM que vous aviez modifié est conservé (tuile « Synthé FM »),
les autres instruments prennent leur nouveau son ; les anciens réglages d'enveloppe des échantillons deviennent *Attaque* et *Relâchement*.

## Styles de batterie et mélodie « au hasard »

15 styles : Rock, Punk, Disco, House, Funk, Boom bap, Trap, Drum & bass, Reggae, Bossa, Salsa (clave 3-2), Jazz,
Shuffle blues, Afro 12/8 et Ballade 12/8 (les quatre derniers en triolets). Le style se choisit en haut de la colonne de gauche (onglet Rythme) ; il règle la batterie, le tempo,
le swing et la subdivision.

Deux boutons par zone (batterie et mélodie) :

- **Au hasard** : tirage libre, sans tenir compte du style (batterie : probabilités fixes par instrument ; mélodie : marche de proche en proche dans la gamme).
- **Générer** : une autre proposition **dans le dernier style choisi** (le style reste mémorisé, et affiché par la pastille violette dans la barre de la mélodie, même si vous modifiez ensuite le rythme).
  - Batterie : on part du rythme du style, dont on garde l'ossature (grosse caisse sur le 1, caisse claire, claves intactes), puis on varie : reprises de grosse caisse, doubles-croches de charleston, notes fantômes, parfois un roulement sur le dernier temps. Les pistes absentes du style restent vides. Le style règle aussi la subdivision (croches, triolets, doubles-croches) ; le tempo et le swing ne changent pas.
  - Mélodie : densité de notes, part des temps et des contretemps (reggae : surtout les contretemps ; ballade : peu de notes, tenues), notes tenues, motif court répété sur la mesure (rock, funk, salsa…), amplitude des sauts (jazz : larges et en gammes ; punk : notes répétées). Les notes sont attirées vers les pas où jouent la grosse caisse, la caisse claire et les instruments rythmiques (rim, claves, cloche, tom) : la mélodie colle à la batterie posée, même modifiée à la main.

La gamme, la fondamentale, l'étendue et l'instrument de la palette restent ceux que vous avez choisis.
Pour régler un style ou en créer un : `PRESETS` (champ `feel` pour la mélodie) et `GEN` (batterie) dans `app/sequencer.js`.

## Fonctions avancées (par pas et par piste)

Bouton **Régler les pas** (puis toucher un pas), ou clic droit, ou appui long au doigt : un panneau s'ouvre.

- **Probabilité** : chance (0–100 %) que le pas joue à chaque tour. Le pas devient plus transparent. Idéal pour les notes fantômes.
- **Condition « A:B »** : le pas ne joue qu'au tour A de chaque série de B tours (ex. 1:4 = seulement au 1er tour sur 4). « Sauf ce tour » inverse la règle.
- **Répétitions (ratchet)** : le pas est découpé en 2, 3, 4, 6 ou 8 coups rapides (roulements, bégaiements). Sur une note tenue de la mélodie, la note est répétée sur toute sa durée.
- **Verrous de paramètres** : volume, filtre, panoramique, réverbération (et octave pour la mélodie) ne valent que pour ce pas.
- **Longueur de boucle par piste** (polymétrie) : le petit bouton « 16→ » de chaque piste (« Boucle 16 → » pour la mélodie) règle sa longueur de 1 à 16 pas. Une piste de 15 pas contre une de 16 se décale à chaque tour.
- **Sens de lecture par piste** : avant, arrière, va-et-vient, hasard.

Un coin blanc sur un pas signale une condition, des répétitions ou un verrou. Pour la mélodie, les réglages d'un pas valent pour toutes les notes de ce pas.
Les conditions comptent les tours de la boucle de chaque piste, depuis le début de la lecture.

## Accents, notes fantômes, humanisation

- **Force d'un coup de batterie** : trois niveaux, *normal*, *accent* (anneau blanc) et *fantôme* (assombri, environ 40 % de la force).
  **Accents** (menu ⋯ de la batterie) : tant qu'il est allumé, chaque toucher fait passer le pas de éteint à normal, puis accent, puis fantôme, puis éteint ;
  en glissant, on applique la même force à plusieurs pas. **Alt + clic** sur un pas allumé fait passer de normal à accent, puis à fantôme, sans passer par le mode.
  Le panneau d'un pas (« Régler les pas », clic droit ou appui long) a aussi un choix *Fantôme / Normal / Accent*.
- **Humanisation** (colonne de gauche) : *Placement* (écart aléatoire jusqu'à ±18 ms) et *Force* (jusqu'à ±30 %), pour un jeu moins mécanique. À 0, rien ne change.
  Elle joue à la lecture et dans l'export WAV, pas dans le fichier MIDI.
- **Décalage d'une piste** : dans le réglage de boucle d'une piste (le petit bouton « 16→ »), curseur de −40 % à +40 % d'un pas ; vers le + la piste joue en retard (caisse claire
  « laid back »), vers le − en avance. Chaque piste de batterie, et la mélodie, a le sien.

## Outils de piste, degré, métronome

- **Pas de la piste** (dans le réglage de boucle d'une piste, le petit bouton « 16→ ») : *Décaler* ◀ ▶ fait tourner les pas d'un cran dans la boucle de la piste (les réglages de chaque pas
  les suivent, pour la batterie comme pour la mélodie) ; *Vider la piste* l'efface.
- **↑ Degré / ↓ Degré** (menu ⋯ de la mélodie) : monte ou descend toute la mélodie, couches comprises, d'une ligne de la gamme. Si une note est déjà tout en haut (ou en bas) de la grille, rien ne bouge
  et un message le dit. (Changer *Fondamentale* ou *Registre* transpose aussi, mais en gardant les mêmes degrés.)
- **Son d'une piste de batterie** (dans le réglage de boucle d'une piste, le petit bouton « 16→ ») : menu *Son de la piste* et bouton *Écouter*.
  Chaque piste peut prendre une percussion de Chord Scales de la même famille : grosse caisse rock, de fanfare, cajón, surdo, zabumba, tambora,
  tapan, darbuka ; caisse claire rock, clap, cajón claqué, palmas, golpe ; claquement de doigts, cáscara, bacalhau ; shaker, ganzá, pandeiro,
  tambourin, güiro, guacharaca, triangle ; crash, cymbales de fanfare ; agogô ; toms rock, congas, bongós, tamborim, llamador, daire ; látigo…
  Le son choisi vaut pour tous les patterns et s'enregistre avec le projet (« Annuler » le défait). Dans l'onglet Mixage, il s'affiche après le nom de la piste.
- **Métronome** (colonne de gauche, onglet Options) : *Clic pendant la lecture* (premier temps plus fort ; le son est celui du métronome mécanique de Chord Scales) et *Compte d'une mesure avant de jouer*. Ces deux réglages sont ceux de l'outil : gardés dans le navigateur,
  ils ne font pas partie des projets ni de l'historique, et le clic n'est pas dans les exports.

## Notes tenues et continuité de la boucle

- **Même note, même instrument** (colonne de gauche, onglet Options) : quand un même degré est posé sur plusieurs cases voisines avec le même instrument, choisissez *Note tenue* (une seule note qui dure, par défaut)
  ou *Répétition* (la note est rejouée à chaque case). Les sens de lecture autres qu'avant / arrière répètent toujours. Le choix est enregistré avec le projet et vaut pour les exports.
- En mode *Note tenue*, des cases voisines d'un même instrument (en lecture avant ou arrière) forment une seule note tenue. **Relier les notes d'une mesure à la suivante** (onglet Options, activé par défaut) : si une note
  tenue va jusqu'à la dernière case et que la même note recommence à la première, elle est jouée d'une seule traite (la fin est prolongée sur le début, qui n'est pas rejoué) ; pas de trou ni de
  nouvelle attaque au retour de la boucle. Si toute la boucle est tenue, chaque tour reprend la note avec un léger recouvrement et une attaque courte. En mode Chanson, la même règle vaut
  d'une étape à la suivante, même si le pattern change (voir « Patterns et chanson »). Le réglage est enregistré avec le projet et vaut aussi pour les exports.
- Les sons tenus à échantillons (flûte, orgue, cordes, clarinette, nappe…) **bouclent leur partie stable** : une note plus longue que l'enregistrement (3 à 4 s) continue sans s'éteindre. Les sons
  qui décroissent naturellement (piano, guitare, cloches, marimba…) ne bouclent pas. Les cuivres, le violon et la contrebasse à l'archet
  (Virtual Playing Orchestra) ont leurs propres boucles ; le violon enchaîne des passages de son enregistrement pour les notes très longues.

## Replier la batterie et les réglages de la mélodie

- Un clic sur le titre **Batterie** (petit chevron) replie toute la grille de batterie et ses boutons, pour laisser la place à la mélodie ; un autre clic la déplie.
- Dans la mélodie, la ligne de résumé (fondamentale, gamme, style et **instrument des cases**) replie les menus (fondamentale, gamme, registre, étendue) et la palette d'instruments.
  Repliée, elle rappelle l'instrument choisi (sa couleur et son nom) : les cases posées prennent toujours celui-là.
- Ces choix sont gardés dans le navigateur d'une visite à l'autre (hors projets et hors historique). La lecture, l'export et la batterie continuent de jouer normalement quand ils sont repliés.

## Plein écran (grilles seules)

Trois « pleins écrans » qui ne montrent que les grilles, avec des cases agrandies pour remplir l'écran :
- bouton **⛶ dans l'en-tête** (à droite d'« Exporter ») : les grilles de batterie et de mélodie ;
- bouton **⛶ à côté de « Batterie »** : la batterie seule ;
- bouton **⛶ à côté de « Mélodie »** : la mélodie seule.
- en vue Arranger, mode **Table de jeu** : le bouton ⛶ à côté de « Table de jeu », comme celui de l'en-tête, met la Table en plein écran (voir plus bas).

Une barre fine en haut permet de passer d'un mode à l'autre (Les deux / Batterie / Mélodie), de changer de pattern (A à H, avec la pastille
du pattern qui joue), de jouer / arrêter et de sortir (✕ ou Échap). Tout le reste (en-tête, colonne de gauche, patterns, réglages de la mélodie) est masqué ;
la batterie s'affiche même si elle est repliée. Le suivi de la chanson marche aussi en plein écran. Sur un écran trop petit pour tout faire tenir
(les deux grilles sur iPhone, par exemple), les cases gardent leur taille normale et on fait défiler.

## Patterns et chanson

- **8 patterns (A à H)**, en haut de la page : chacun a sa propre batterie, sa mélodie, ses réglages de pas et de piste (boucles, sens, décalages). Le tempo, le swing, la subdivision,
  la gamme, les volumes et les sons des instruments sont communs. Un point sur la lettre signale un pattern qui contient quelque chose.
  Choisir un autre pattern pendant la lecture change tout de suite ce qu'on entend.
- **Copier / Coller** (menu ⋯ de la barre des patterns, ou les vignettes de la vue Arranger) : copie un pattern et le colle par-dessus un autre (pour faire un B à partir de A, puis le varier).
- **Chanson** : un bouton qui enchaîne les patterns. Une étape = un pattern joué 1, 2, 4 ou 8 mesures ; on les ajoute (« + Ajouter » ajoute le pattern affiché), on les choisit pour changer
  leur pattern ou leur durée, les déplacer (← →) ou les retirer. La chanson reboucle à la fin ; une pastille verte marque le pattern et l'étape qui jouent.
  En mode Chanson, la lecture suit les étapes et le pattern affiché sert à les modifier ; à chaque nouvelle étape, les boucles de pistes (polymétrie) et les conditions A:B repartent du début.
  Le premier allumage préremplit la chanson avec les patterns non vides, dans l'ordre.
- **Réglages d'une étape** (son pattern, ses mesures, la déplacer, la retirer) : repliés par défaut. Choisir une étape fait apparaître « ✎ Régler l'étape n »
  au bout de la liste ; un clic les déplie, « Fermer les réglages » les replie.
- **Départ de la lecture** : la lecture part de l'étape choisie dans la liste (encadrée), ou de la première si aucune ne l'est (retoucher une étape la désélectionne).
- **Sauter pendant la lecture** : toucher une étape de la liste fait repartir la lecture tout de suite au début de cette étape (sans mesure de compte) ;
  elle reste choisie, la prochaine lecture partira donc d'elle.
- **Son continu d'un pattern au suivant** : rien à régler. Une note tenue jusqu'à la dernière case d'une étape, et reprise à la première case
  de l'étape suivante (même ligne, même instrument), sonne d'un seul tenant, sans être rejouée, comme d'une boucle à l'autre.
  Un petit trait vert entre deux étapes montre qu'une note passe de l'une à l'autre. On le coupe partout avec la case « Relier les notes d'une mesure à la suivante ».
- **Suivre** (à côté de « Chanson », visible en mode Chanson) : pendant la lecture, l'affichage passe tout seul au pattern qui joue, avec sa tête de lecture.
  Choisir soi-même un autre pattern pendant la lecture met le suivi en pause (pour le modifier tranquillement) ; un clic sur « Suivre » le relance,
  et chaque nouvelle lecture repart en suivant. Rien n'est mémorisé ; changer de pattern en suivant ne crée pas d'étape d'annulation.
- **Grilles fixes en mode Chanson** : la grille de mélodie montre les lignes de couches (2e, 3e instrument sur un même degré) de tous les patterns
  de la chanson, même vides dans le pattern affiché. Elle garde donc la même taille d'un pattern à l'autre : rien ne saute pendant la lecture.
- Tout est enregistré avec le projet (projets, export, annuler / refaire). Les anciennes sauvegardes sont reprises : leur motif devient le pattern A.

## Table de jeu (deuxième mode de l'Arrangeur)

Dans la vue **Arranger**, deux boutons à côté de « Patterns » : **Liste** (les étapes à la suite, ci-dessus) et **Table de jeu**. Le mode choisi est aussi
ce que joue le mode Chanson ; il est enregistré avec le projet. En vue Composer, la barre des patterns montre alors une puce « Table de jeu » qui y mène.
La première fois, la Liste est posée sur la table en une chaîne.

- **Blocs** : on glisse une lettre (A à H) sur la table, ou on la clique (elle s'ajoute après le bloc choisi, reliée à lui). Un bloc montre l'aperçu de son
  pattern ; sa largeur suit sa durée (1, 2, 4 ou 8 mesures). Double-clic : ouvrir le pattern dans Composer. Un même pattern peut être posé plusieurs fois.
- **Flèches** : on tire depuis le rond à droite d'un bloc vers un autre ; la lecture suit les flèches. Une flèche qui revient en arrière fait une boucle
  (un bloc peut pointer sur lui-même). Un bloc sans sortie termine le chemin : **Fin : arrêt** arrête la lecture, **Fin : départ** repart du départ.
  Une flèche verte : une note tenue passe d'un bloc à l'autre sans coupure (même règle que la Liste, case « Relier »).
- **Magnétisme** : **Libre**, **Grille** (les blocs s'alignent sur les points), **Aimant** (un bloc lâché près de la sortie d'un autre s'y accroche et crée la flèche).
  Maj pendant le geste coupe l'aimant et l'insertion.
- **Insérer** : un bloc libre lâché sur une flèche s'y glisse (A → B devient A → X → B). **Supprimer** : Suppr, bouton de l'inspecteur, ou glisser le bloc
  hors de la table ; le chemin se recoud (A → X → B redevient A → B). **Secouer** un bloc (ou « Détacher ») le sort du chemin sans le supprimer.
- **Sélection** : clic, Maj + clic, Maj + glisser sur le fond (ou bouton **Lasso**, pratique au doigt). Alt + glisser emporte une copie ; ⌘D duplique,
  ⌘C / ⌘V copient-collent, flèches du clavier : déplacer (Maj : plus loin).
- **Vue** : glisser le fond, molette ; ⌘ + molette ou pincer pour zoomer ; « Tout voir » ; mini-carte en bas à droite (clic : y aller).
- **Inspecteur** (en haut à droite, pour le bloc ou la flèche choisis) : pattern, mesures, Porte, Variation, sorties, Départ, tête de lecture ;
  pour une flèche : sa chance, sa transition, l'inverser.
- **Embranchements** : un bloc à plusieurs sorties part **au hasard** (la chance de chaque flèche se règle, et l'épaisseur de la flèche la montre),
  en **alternance**, ou **au choix** (il tourne jusqu'à ce qu'on clique la flèche voulue, ou le bloc d'arrivée, pendant la lecture).
- **Blocs spéciaux** : **Dé** (part au hasard, sans durée), **Compteur** (n fois par la 1re sortie, puis une fois par la 2e), **Porte** (le pattern tourne
  jusqu'à ce qu'on l'ouvre : clic sur le bloc qui joue, ou touche O), **Silence** (des mesures sans rien), **Variation** (le pattern rejoué avec quelques coups
  de batterie sautés, ajoutés en fantômes ou accentués, au hasard).
- **Transitions** : une flèche peut porter un effet en direct (filtre, écho, réverb, roulement, freinage, répétition, bitcrush), allumé pendant le dernier temps
  du bloc quand la lecture prend cette flèche, puis éteint (un effet déjà allumé à la main reste allumé).
- **Lecture** : le bloc qui joue s'allume avec une barre de progression, le suivant pulse, une bille parcourt la flèche sur le dernier temps.
  Un clic sur un bloc le met **en file** (il jouera à la fin du bloc en cours ; reclic : annulé), un double-clic y **saute** tout de suite.
  Tout se modifie pendant la lecture (déplacer, relier, insérer, supprimer) : le changement compte au prochain passage de bloc.
  La lecture part des blocs **Départ** (sinon du bloc le plus à gauche) ; « ▶ Jouer d'ici » dans l'inspecteur part du bloc choisi.
- **Deux têtes de lecture** : un départ réglé sur « Batterie » et un autre sur « Mélodie » : la batterie suit un chemin, la mélodie un autre
  (des boucles de longueurs différentes se décalent).
- **Ponts avec la Liste** : « Poser la liste » pose les étapes de la Liste en chaîne ; « Vers la liste » met dans la Liste le chemin principal (sans hasard :
  la plus grosse chance, la 1re sortie « au choix », portes ouvertes) ; **● Prise** enregistre le parcours réellement joué (hasards, clics, sauts)
  et le met dans la Liste à l'arrêt (⌘Z pour annuler). L'export d'une Table de jeu suit le chemin principal ; pour exporter un parcours joué, enregistrez la prise.
- **Plein écran** : le bouton ⛶ à côté de « Table de jeu », le bouton plein écran de l'en-tête (⇧F) quand la Table est affichée, ou la touche P.
  Seule la table reste, avec la palette, l'aimant, le zoom, la prise, Jouer et « Ouvrir » (la porte) ; gros blocs, faciles à toucher. ✕ ou Échap pour sortir.

## Exporter (audio et MIDI)

Bouton **Exporter** (en haut à gauche). On choisit la durée : le nombre de mesures du pattern affiché (1 à 16) ou, en mode Chanson, la chanson entière une fois.

- **Mix (WAV)** : 16 ou 24 bits entiers, ou 32 bits flottants, 44,1 kHz stéréo. Le rendu est fait par le navigateur, plus vite que le temps réel ; il tient compte des coupures (M), des solos (S),
  des volumes, des sons édités, de l'humanisation, du swing, des probabilités et conditions (tirées une fois pour toutes dans le fichier). *Boucle parfaite* (hors chanson) : la fin des sons
  (échos, réverbération) revient au début du fichier, pour qu'il boucle sans coupure. En entiers, un son qui dépasserait 0 dB est ramené juste en dessous.
- **Une piste par fichier (.zip)** : un WAV par piste de batterie et par instrument de la mélodie qui joue, tous de la même longueur, pour les mixer dans un logiciel de studio.
  Les pistes sont rendues sans le compresseur général de l'appli (le mix, lui, le garde) ; un avertissement apparaît si l'une dépasse 0 dB (choisir alors 32 bits flottants).
- **MIDI (.mid)** : batterie sur le canal 10 (notes GM : grosse caisse 36, caisse claire 38, rim 37, charleston 42 et 46, ride 51, cloche 56, tom 45, claves 75 ;
  un autre son choisi pour une piste prend sa note GM quand elle existe : clap 39, crash 49, congas 62-64, bongós 60-61, agogô 67-68, triangle 80-81…), un canal par instrument de la mélodie
  avec son programme GM le plus proche. Force 100 = normal, accent plus fort, fantôme plus faible ; le swing et les décalages de pistes sont inscrits dans les temps, l'humanisation non.
- Les exports sont limités à 10 minutes. Sur un téléphone, évitez les très longs exports en pistes séparées (la mémoire est comptée).

## Utilisation

- Une case = un pas. Clic (ou doigt) pour poser/retirer ; glisser le long d'une ligne pour peindre.
- Mélodie : des cases voisines d'un même instrument sur une même ligne forment une seule note tenue.
- Clic sur le nom d'une piste ou d'une note : on l'entend.
- M = couper la piste, S = l'écouter seule (onglet Mixage). Barre d'espace = jouer/arrêter.
- Tempo et Tap : en-tête. Style, subdivision, swing, humanisation : colonne de gauche (onglet Rythme). Volumes : onglet Mixage.
  Sur téléphone, bandeau « Réglages » à déplier.
- Tout est enregistré automatiquement dans le navigateur (le motif reste au prochain lancement).

## Annuler / refaire, sauvegardes, export / import

La gestion des sauvegardes reprend celle de Chord Scales (mêmes fenêtres, mêmes règles ; `app/saved-library.js` et `app/saved-sync.js` en viennent).

- **Annuler ↶ / Refaire ↷** (en haut à gauche) : ⌘Z ou Ctrl+Z pour annuler, ⇧⌘Z, Ctrl+Maj+Z ou Ctrl+Y pour refaire. Cela couvre tout : cases, réglages de pas, tempo,
  volumes, gamme, mélange, sons édités, ouverture d'un projet… Les gestes rapprochés (glisser un curseur, peindre plusieurs cases) ne font qu'une étape ;
  80 étapes sont gardées, le temps de la session (elles s'effacent en rechargeant la page). L'instrument choisi dans la palette n'est pas une étape.
- **Le projet en cours** est gardé automatiquement dans le navigateur, avec son titre : il se retrouve au prochain lancement.
- **Nouveau** (premier bouton de l'en-tête, ou ⌥N) : une petite fenêtre pour commencer un projet.
  - On peut lui donner un nom tout de suite (facultatif ; il reste modifiable dans le titre).
  - *Grilles vides, mêmes sons* : patterns, chanson et Table de jeu vides ; les sons des instruments, les volumes, le tempo, la gamme et le style sont gardés.
  - *Tout par défaut* : comme à la première ouverture de l'appli.
  - Si le projet en cours a des changements non enregistrés, un encadré le signale, avec un bouton « Sauvegarder d'abord ».
  - Le nouveau projet n'est sauvegardé qu'avec la disquette (ou ⌘S) ; ⌘Z ramène le projet d'avant.
- **Disquette** (à côté du titre) ou ⌘S : enregistre le projet sous son titre (sans titre : le nom est demandé). Changer le titre d'un projet sauvegardé renomme sa sauvegarde.
- **Sauvegardes** (bouton de l'en-tête) : une fenêtre flottante, qu'on déplace en glissant sa barre de titre (feuille du bas sur téléphone).
  - *Sauvegarder « titre »*, *＋ Sauvegarder sous…*, *＋ Nouveau projet* (ouvre la même fenêtre que le bouton Nouveau), *↓ Importer un fichier…* ;
  - la liste des projets : un clic l'ouvre (ce qui est une étape d'« Annuler ») ; **recherche** (sans tenir compte des accents ; Entrée ouvre le premier trouvé) ;
  - **dossiers** : « ＋ Dossier », bouton dossier d'un projet (ou glisser le projet sur un dossier) pour le ranger, ✎ renommer, × supprimer un dossier
    (ses projets reviennent dans « Sans dossier ») ;
  - **Copie de sécurité** : *Tout exporter* (tous les projets et leurs dossiers dans un fichier `beat-it-sauvegardes-AAAA-MM-JJ.json`) et *Restaurer…*
    (ajoute, sans rien écraser : un projet identique est ignoré, un projet différent du même nom est ajouté sous un autre nom) ;
  - **Synchronisation** entre appareils : *avec un fichier* (iCloud Drive, Dropbox… : 1. Lire le fichier, 2. Enregistrer) ou *automatique avec GitHub*
    (dépôt privé et jeton, comme dans Chord Scales ; « Copier le code » pour l'activer sur un autre appareil). La version la plus récente de chaque projet l'emporte.
- **Exporter** : *Projet (.json)* (tout le projet, à garder ou partager), *Son (.wav)* (le mix, ou une piste par fichier dans un .zip) ou *MIDI (.mid)* ;
  « Nom du fichier » reprend le titre du morceau.
- **Importer** : un projet (.json) s'ajoute aux sauvegardes et s'ouvre ; une copie de sécurité se restaure ; les fichiers des anciennes versions
  (`.sequenceur.json`, « tous les projets ») sont acceptés.
- Les projets enregistrés avec l'ancienne fenêtre « Projets » sont repris automatiquement dans les sauvegardes.

## Contenu

```
index.html              la page
sw.js                   mémoire hors ligne (doit rester à côté de index.html)
manifest.webmanifest    installation sur l'écran d'accueil
app/
  sequencer.js          la grille, la lecture, les réglages
  audio-engine.js       le son (batterie synthétisée, échantillons, synthé, notes FM) et la liste des instruments (TIMBRES) ; SeqAudio.create() en fabrique d'autres moteurs, pour l'export
  editor.js             l'éditeur de son (fenêtre « Éditer le son »)
  table.js              la Table de jeu : blocs, flèches, parcours des têtes de lecture, mode performance
  projects.js           titre du morceau, disquette, fenêtre « Sauvegardes » (dossiers, copie de sécurité, synchronisation), import
  saved-library.js      sauvegardes : dossiers, recherche, copie de sécurité (repris de Chord Scales)
  saved-sync.js         synchronisation des sauvegardes par fichier ou dépôt GitHub (repris de Chord Scales)
  shortcuts.js          raccourcis clavier personnalisables (moteur de Chord Scales)
  export.js             la fenêtre « Exporter » : rendu WAV hors ligne, pistes séparées (.zip), fichier MIDI (+ export.test.js : « node app/export.test.js »)
  theory.js             gammes et noms de notes (+ theory.test.js : « node app/theory.test.js »)
  style.css             la mise en forme
  offline.js            enregistrement du mode hors ligne
  keepalive.js          iPhone : son en mode silencieux, écran toujours allumé
  audio/                synthés de batterie (drum-synths.js), moteur FM (fm-synth.js, avec fm-synth.test.js : « node app/fm-synth.test.js »),
                        catalogue des sons de chaque instrument (sound-lib.js, avec sound-lib.test.js), synthé soustractif (synth-voices.js),
                        chargement local des sons ; repris tels quels de Chord Scales : drum-synths.js, rock-synths.js (ampli, orgue,
                        string machine, piano électrique), vpo-brass.js (Virtual Playing Orchestra), audio-config.js (clic du métronome) ;
                        cs-voices.js branche ces sons sur les instruments de Beat it (chaînes de timbre de Chord Scales)
  sounds/               FluidR3_GM/ et MusyngKite/ (piano, basses, guitares, accordéons, trompette), VPO/ (cuivres, violon, contrebasse)
                        et Bank/ : 18 échantillons légers de la banque TimGM6mb (environ 30 Mo en tout)
  vendor/, fonts/, icons/, licenses/
```

Si vous ajoutez ou enlevez un fichier, mettez à jour la liste `SHELL_FILES` dans `sw.js`.

### Ajouter un instrument ou un son

- **Un son de plus pour un instrument** : une entrée dans la liste `VOICES` de `app/audio/sound-lib.js` (nom, sorte `bank`, `sf`, `vpo`, `cs` ou `synth`, réglages de départ ;
  `tone` = chaîne de timbre de `app/audio/cs-voices.js`, `gain` = niveau).
  Pour un synthé, on y décrit forme d'onde, voix, filtre et enveloppe (`syn`) ; pour un échantillon, le nom du fichier de `app/sounds/Bank/`.
- **Un instrument de plus** : une ligne dans `TIMBRES` de `app/audio-engine.js` (nom, couleur, décalage d'octaves), son entrée dans `VOICES`,
  puis `node app/sound-lib.test.js` vérifie que tout est cohérent.
- **Échantillons** : un fichier `app/sounds/Bank/<nom>-<ton>.js` par note de référence (une note tous les 3 demi-tons suffit),
  à inscrire dans `LOCAL_BANK_NAMES` (`app/audio/local-soundfonts.js`) ; le mode hors ligne les récupère alors tout seul.
- **Piano, basses, guitares, accordéons, trompette** : fichiers MIDI.js (FluidR3_GM, MusyngKite) dans `app/sounds/`, listés dans `LOCAL_SOUNDFONT_INSTRUMENTS`.
- **Cuivres, violon, contrebasse à l'archet** : fichiers Virtual Playing Orchestra dans `app/sounds/VPO/` (voir `LISEZMOI.txt`), listés dans `vpo-brass.js`.

## Licences

Police Kalam (SIL OFL), échantillons MIDI.js Soundfonts (FluidR3_GM, MusyngKite), échantillons Virtual Playing Orchestra et
soundfont-player : voir le dossier `app/licenses/`.

**Attention, licence GPL-2** : les échantillons du dossier `app/sounds/Bank/` sont des notes enregistrées à partir de la banque de sons
**TimGM6mb** (Tim Brechbill, repris par David Bolton), publiée sous licence GNU GPL version 2 (texte dans `app/licenses/TimGM6mb-GPL2.txt`).
Si vous diffusez l'appli publiquement (GitHub Pages…), gardez ce fichier de licence avec les sons et indiquez la provenance.
Si vous préférez éviter la GPL, supprimez le dossier `Bank/` et les entrées correspondantes de `VOICES` : les instruments retombent alors sur le synthé.
