// sequencer.js — état, grilles, lecture et événements du Séquenceur pas à pas.
// Une mesure à 4 temps qui tourne en boucle : la batterie (9 pistes) et une mélodie (grille note × pas, sur la
// gamme choisie ; chaque case porte son instrument). Le son est dans audio-engine.js, les gammes dans theory.js.

(() => {
'use strict';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAXSTEPS = 16, MAXROWS = 25;      // 25 lignes : la gamme chromatique sur 2 octaves (12 × 2 + 1)
const KEY = 'sequenceur-pas-a-pas-v2';

/* ---------- Données ---------- */
const DRUMS = [
    { id: 'kick',  drum: 'kick',  name: 'Grosse caisse',  fam: 'body'  },
    { id: 'snare', drum: 'snare', name: 'Caisse claire',  fam: 'body'  },
    { id: 'rim',   drum: 'rim',   name: 'Rim',            fam: 'body'  },
    { id: 'hat',   drum: 'hat',   name: 'Charley fermé',  fam: 'metal' },
    { id: 'ohat',  drum: 'ohat',  name: 'Charley ouvert', fam: 'metal' },
    { id: 'ride',  drum: 'ride',  name: 'Ride',           fam: 'metal' },
    { id: 'bell',  drum: 'bell',  name: 'Cloche',         fam: 'metal' },
    { id: 'tom',   drum: 'tom2',  name: 'Tom',            fam: 'skin'  },
    { id: 'clave', drum: 'clave', name: 'Claves',         fam: 'skin'  }
];

// Sons possibles de chaque piste (percussions de Chord Scales, audio/drum-synths.js) : [nom du coup, libellé].
// Le premier est le son d'origine de la piste. Le choix vaut pour tous les patterns (state.dsnd ; seul un son différent est gardé).
const DRUM_SOUNDS = {
    kick:  [['kick', 'Standard'], ['rkick', 'Rock'], ['bdrum', 'Grosse caisse de fanfare'], ['cajonb', 'Cajón (grave)'], ['surdo', 'Surdo'],
            ['zab', 'Zabumba'], ['tamb', 'Tambora (cumbia)'], ['tapan', 'Tapan (Balkans)'], ['dum', 'Darbuka (dum)']],
    snare: [['snare', 'Standard'], ['rsnare', 'Rock'], ['clap', 'Clap'], ['cajont', 'Cajón (claqué)'], ['palma', 'Palmas'],
            ['golpe', 'Golpe (tango)'], ['tek', 'Darbuka (tek)']],
    rim:   [['rim', 'Rim'], ['pito', 'Claquement de doigts'], ['sorda', 'Palmas sourdes'], ['shell', 'Cáscara'], ['palo', 'Baguette sur le bois'],
            ['bacal', 'Bacalhau'], ['stick', 'Baguette (tapan)'], ['ka', 'Darbuka (ka)']],
    hat:   [['hat', 'Charley fermé'], ['pedal', 'Charley au pied'], ['shaker', 'Shaker'], ['ganza', 'Ganzá'], ['pandj', 'Pandeiro (platinelas)'],
            ['tmbs', 'Tambourin (secousse)'], ['guirot', 'Güiro (court)'], ['guacu', 'Guacharaca (montante)'], ['trim', 'Triangle fermé']],
    ohat:  [['ohat', 'Charley ouvert'], ['tmb', 'Tambourin'], ['guiro', 'Güiro (long)'], ['guacd', 'Guacharaca (descendante)'],
            ['tri', 'Triangle ouvert'], ['chich', 'Chicharra (tango)']],
    ride:  [['ride', 'Ride'], ['crash', 'Crash'], ['clash', 'Cymbales de fanfare']],
    bell:  [['bell', 'Cloche'], ['agogoh', 'Agogô aigu'], ['agogol', 'Agogô grave']],
    tom:   [['tom2', 'Tom médium'], ['tom1', 'Tom aigu'], ['tom3', 'Tom basse'], ['rtom1', 'Tom rock 1 (aigu)'], ['rtom2', 'Tom rock 2'],
            ['rtom3', 'Tom rock 3'], ['rtom4', 'Tom rock 4 (basse)'], ['conga1', 'Conga aiguë'], ['conga2', 'Conga grave'], ['slap', 'Conga claquée'],
            ['bongoh', 'Bongó aigu'], ['bongol', 'Bongó grave'], ['tamborim', 'Tamborim'], ['surdom', 'Surdo étouffé'], ['zabm', 'Zabumba étouffée'],
            ['pandg', 'Pandeiro (pouce)'], ['pandt', 'Pandeiro (tapa)'], ['llam', 'Llamador (étouffé)'], ['llamo', 'Llamador (ouvert)'], ['daire', 'Daire']],
    clave: [['clave', 'Claves'], ['latigo', 'Látigo (fouet)']]
};
const drumOf = dr => state.dsnd[dr.id] || dr.drum;
// Sons que Chord Scales joue en couche sous un autre (clap avec la caisse claire, güiro et guacharaca sous les congas…) :
// seuls sur une piste, ils seraient trop discrets ; on les remonte au niveau des autres.
const DRUM_TRIM = { clap: 3, guirot: 2.5, guiro: 2, guacu: 1.6, ka: 1.5, stick: 1.4 };
const drumTrim = drum => DRUM_TRIM[drum] || 1;
const drumLabel = (id, drum) => { const o = (DRUM_SOUNDS[id] || []).find(x => x[0] === drum); return o ? o[1] : ''; };

// Noms courts des pistes : sur téléphone, en vue Composer, le nom tient à gauche des cases (une ligne par piste)
const DRUM_SHORT = { kick: 'GC', snare: 'CC', rim: 'Rim', hat: 'Ch.f', ohat: 'Ch.o', ride: 'Ride', bell: 'Clo', tom: 'Tom', clave: 'Clav' };

// Pistes : les 9 de la batterie + la mélodie (une seule piste, toutes ses notes ensemble)
const MEL = 'mel';
const LANES = DRUMS.map(d => d.id).concat(MEL);

// Sens de lecture d'une piste
const DIRS = [
    ['fwd', '→', 'Avant'],
    ['bwd', '←', 'Arrière'],
    ['pp',  '↔', 'Aller-retour'],
    ['rnd', '?', 'Aléatoire']
];
const dirSym = id => (DIRS.find(d => d[0] === id) || DIRS[0])[1];
// Conditions « A:B » : le pas ne joue qu'au tour A de chaque série de B tours de la boucle de sa piste
const CONDS = ['', '1:2', '2:2', '1:3', '2:3', '3:3', '1:4', '2:4', '3:4', '4:4', '1:8', '8:8'];
const RATS = [1, 2, 3, 4, 6, 8];
// Réglages d'un pas ; seules les valeurs différentes de la valeur par défaut sont gardées
//   prob : chance de jouer (%) · cond/inv : condition · rat : répétitions · vol, flt (filtre, 100 = ouvert), pan, rev : verrous · oct : octave (mélodie)
const EXT_SPEC = { prob: [0, 100, 100], vol: [0, 100, 100], flt: [0, 100, 100], pan: [-100, 100, 0], rev: [0, 100, 0] };

// Patterns : 8 motifs (A à H) qui partagent le tempo, la gamme et les sons. Chacun a sa batterie, sa mélodie, ses réglages de pas et de piste.
const NPAT = 8, PAT_NAMES = 'ABCDEFGH';
const PAT_FIELDS = ['pat', 'mel', 'ext', 'len', 'dir', 'off'];
const SONG_REPS = [1, 2, 4, 8], SONG_MAX = 64;
// Force d'un coup de batterie (valeur d'une case allumée) : 1 normal, 2 accent, 3 fantôme
const LV_GAIN = [0, 1, 1.15, 0.42];
const LV_NAME = ['', 'Normal', 'Accent', 'Fantôme'];
// Humanisation : écart maximal de placement (en secondes) et de force (part du niveau) quand le curseur est à 100
const HUM_TIME = 0.018, HUM_VEL = 0.3;
const SHIFT_MAX = 40;      // décalage d'une piste : ±40 % d'un pas

const DIVS = [
    [8,  'Croches',  '2 par temps', 'Croches'],
    [12, 'Triolets', '3 par temps', 'Triolets de croches'],
    [16, 'Doubles',  '4 par temps', 'Doubles-croches']
];

const E8 = [0, 2, 4, 6, 8, 10, 12, 14];
const ALL16 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

// « feel » : la façon dont « Au hasard » compose la mélodie dans ce style (voir randomMelody)
//   dens : densité générale (0–1) · first : chance d'une note sur le 1er pas · beat / off / weak : chance d'une note sur un temps,
//   sur un contretemps (le « + », ou le 3e pas d'un triolet) et sur les autres pas · lock : attirance vers les pas où la grosse caisse,
//   la caisse claire ou les instruments rythmiques de la batterie jouent · leap : saut maximal, en lignes de la grille
//   tie : chance de tenir la note sur le pas suivant · chord : poids des notes d'accord (1, 3, 5 de la gamme)
//   run : tendance à continuer dans le même sens (lignes en gammes) · again : tendance à répéter la même note
//   rep : longueur du motif en temps, ensuite répété jusqu'à la fin de la mesure (0 = pas de répétition)
const DEFAULT_FEEL = { dens: 1, first: 0.85, beat: 0.75, off: 0.4, weak: 0.1, lock: 0.3, leap: 2, tie: 0.2, chord: 2, run: 1.2, again: 0.5, rep: 0 };

const PRESETS = {
    rock:    { label: 'Rock',      bpm: 108, div: 16, swing: 0,  map: { kick: [0, 8, 10], snare: [4, 12], hat: E8 },
               feel: { beat: 0.8, off: 0.45, weak: 0.06, first: 0.9, lock: 0.4, tie: 0.2, run: 1, again: 1, rep: 2 } },
    punk:    { label: 'Punk',      bpm: 180, div: 16, swing: 0,  map: { kick: [0, 2, 8, 10], snare: [4, 12], hat: E8 },
               feel: { beat: 0.85, off: 0.6, weak: 0.03, first: 0.95, lock: 0.3, leap: 1, tie: 0.05, chord: 2.5, again: 1.6, rep: 2 } },
    disco:   { label: 'Disco',     bpm: 118, div: 16, swing: 0,  map: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15], ohat: [2, 6, 10, 14] },
               feel: { beat: 0.5, off: 0.7, weak: 0.2, first: 0.8, lock: 0.25, leap: 3, tie: 0.1, chord: 2.5, run: 1.5, again: 0.8, rep: 2 } },
    house:   { label: 'House',     bpm: 124, div: 16, swing: 0,  map: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [1, 5, 9, 13], ohat: [2, 6, 10, 14] },
               feel: { beat: 0.45, off: 0.65, weak: 0.1, first: 0.8, lock: 0.2, leap: 3, tie: 0.15, chord: 3, again: 1.2, rep: 2 } },
    funk:    { label: 'Funk',      bpm: 100, div: 16, swing: 12, map: { kick: [0, 3, 6, 10], snare: [4, 12], hat: E8, ohat: [15] },
               feel: { beat: 0.5, off: 0.45, weak: 0.4, first: 0.7, lock: 0.5, leap: 3, tie: 0.03, chord: 1.5, again: 1.4, rep: 2 } },
    boombap: { label: 'Boom bap',  bpm: 90,  div: 16, swing: 30, map: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12], ohat: [14] },
               feel: { dens: 0.9, beat: 0.35, off: 0.15, weak: 0.12, first: 0.85, lock: 0.55, tie: 0.4, chord: 2.5 } },
    trap:    { label: 'Trap',      bpm: 140, div: 16, swing: 0,  map: { kick: [0, 6, 10], snare: [8], hat: ALL16, ohat: [14] },
               feel: { beat: 0.3, off: 0.15, weak: 0.2, first: 0.7, lock: 0.45, leap: 4, tie: 0.45, again: 0.7 } },
    dnb:     { label: 'Drum & bass', bpm: 172, div: 16, swing: 0, map: { kick: [0, 10], snare: [4, 12], hat: E8 },
               feel: { beat: 0.5, off: 0.45, weak: 0.3, lock: 0.45, leap: 3, tie: 0.2, run: 1.8, rep: 2 } },
    reggae:  { label: 'Reggae',    bpm: 76,  div: 16, swing: 10, map: { kick: [8], rim: [8], hat: E8 },
               feel: { beat: 0.1, off: 0.6, weak: 0.02, first: 0.15, lock: 0.15, tie: 0.1, chord: 3, again: 1.5, rep: 2 } },
    bossa:   { label: 'Bossa',     bpm: 118, div: 16, swing: 0,  map: { kick: [0, 6, 8, 14], rim: [0, 3, 6, 10, 13], hat: E8 },
               feel: { beat: 0.55, off: 0.5, weak: 0.12, lock: 0.35, tie: 0.3, chord: 2.5, run: 1.6 } },
    salsa:   { label: 'Salsa (clave 3-2)', bpm: 170, div: 16, swing: 0, map: { clave: [0, 3, 6, 10, 12], bell: [0, 4, 8, 12], tom: [6, 10, 14], kick: [0, 8] },
               feel: { beat: 0.4, off: 0.5, weak: 0.3, lock: 0.6, tie: 0.1, again: 1.3, rep: 2 } },
    jazz:    { label: 'Jazz',      bpm: 132, div: 12, swing: 0,  map: { ride: [0, 3, 5, 6, 9, 11], hat: [3, 9], kick: [0, 6] },
               feel: { beat: 0.7, off: 0.6, weak: 0.06, first: 0.7, lock: 0.15, leap: 4, tie: 0.1, chord: 1.6, run: 2.2, again: 0.2 } },
    shuffle: { label: 'Shuffle blues', bpm: 100, div: 12, swing: 0, map: { kick: [0, 6], snare: [3, 9], hat: [0, 2, 3, 5, 6, 8, 9, 11] },
               feel: { beat: 0.7, off: 0.6, weak: 0.05, lock: 0.3, leap: 3, tie: 0.2, run: 1.3, again: 1, rep: 2 } },
    afro:    { label: 'Afro 12/8', bpm: 96,  div: 12, swing: 0,  map: { bell: [0, 2, 4, 5, 7, 9, 11], kick: [0, 6], tom: [3, 9] },
               feel: { beat: 0.55, off: 0.4, weak: 0.3, lock: 0.45, tie: 0.15, chord: 2.5, again: 0.9, rep: 2 } },
    ballad:  { label: 'Ballade 12/8', bpm: 66, div: 12, swing: 0, map: { kick: [0, 6], rim: [3], snare: [9], hat: [0, 3, 6, 9] },
               feel: { beat: 0.5, off: 0.15, weak: 0.15, first: 0.9, lock: 0.3, tie: 0.5, chord: 3, run: 1.4 } }
};

// Mélodie d'exemple : [pas, ligne] sur la gamme pentatonique mineure de Do (0 = Do, 1 = Mi♭, 2 = Fa, 3 = Sol, 4 = Si♭)
const DEFAULT_RIFF = [[0, 0], [3, 1], [4, 2], [6, 1], [8, 3], [10, 2], [11, 1], [12, 0], [14, 4], [15, 4]];

const mkPat = (map) => {
    const p = {};
    DRUMS.forEach(d => {
        const a = Array(MAXSTEPS).fill(0);
        (map[d.id] || []).forEach(i => { a[i] = 1; });
        p[d.id] = a;
    });
    return p;
};
const LAYERS = 3;      // un même degré peut porter jusqu'à 3 notes superposées (3 instruments) au même pas
const emptyMel = () => Array.from({ length: MAXROWS }, () => Array(MAXSTEPS).fill(0));
const emptyMelLayers = () => Array.from({ length: LAYERS }, () => emptyMel());
// Une case de la mélodie vaut 0 (vide) ou l'identifiant de son instrument ('piano', 'bass'…).
const mkMel = (notes, ins) => {
    const m = emptyMel();
    notes.forEach(([step, row]) => { m[row][step] = ins; });
    return m;
};

/* ---------- État ---------- */
// Un pattern neuf : batterie vide, mélodie vide, aucun réglage de pas ni de piste
//   ext : réglages de pas · len : longueur de boucle (0 = toute la mesure) · dir : sens de lecture · off : décalage de la piste (% d'un pas)
function freshPattern() {
    const p = { pat: mkPat({}), mel: emptyMelLayers(), ext: {}, len: {}, dir: {}, off: {} };
    LANES.forEach(id => { p.ext[id] = {}; p.len[id] = 0; p.dir[id] = 'fwd'; p.off[id] = 0; });
    return p;
}
// state.pat, state.mel, state.ext, state.len, state.dir et state.off renvoient au pattern affiché (pats[cur]) : tout le code
// de l'édition continue de parler de « la grille » sans savoir quel pattern c'est. Ils ne sont pas énumérables : seuls `pats` et `cur` sont enregistrés.
function liveFields(st) {
    PAT_FIELDS.forEach(f => Object.defineProperty(st, f, {
        get() { return this.pats[this.cur][f]; },
        set(v) { this.pats[this.cur][f] = v; },
        configurable: true, enumerable: false
    }));
    return st;
}
// freshState() : un projet neuf (le motif d'exemple). Sert au démarrage, à « Nouveau » et avant de charger un projet,
// pour que tout réglage absent d'un fichier retrouve sa valeur d'origine.
function freshState() {
    const st = {
        bpm: PRESETS.rock.bpm, swing: 0, div: 16, preset: 'rock', style: 'rock',      // style : dernier style choisi (« Générer » le suit, même si le rythme a été modifié ensuite)
        mute: {}, solo: {}, vol: {}, drumVol: 80, melVol: 70,
        pats: Array.from({ length: NPAT }, freshPattern),      // les 8 patterns ; pats[cur] est celui qu'on voit et qu'on modifie (state.pat, state.mel… y renvoient)
        cur: 0,
        songOn: false, song: [],                               // chanson : suite de { p : pattern, r : nombre de mesures }
        songSrc: 'list',                                       // ce que joue le mode Chanson : la Liste ou la Table de jeu (deux modes de l'Arrangeur)
        board: SeqTable.clean(null),                           // Table de jeu : blocs posés librement et flèches (voir table.js)
        hum: { t: 0, v: 0 },                                   // humanisation : écart de placement et de force (0–100)
        same: 'hold',                                          // cases voisines d'un même instrument : 'hold' = une note tenue, 'repeat' = une note par case
        tie: true,                                             // notes tenues reliées d'une boucle à la suivante (fin de boucle → début)
        root: 'C', scale: 'pentMin', octave: 4, range: 1,
        timbre: 'piano',          // instrument des prochaines cases posées
        insOct: {},               // décalage d'octaves de chaque instrument (−3…+3)
        insVol: {},               // niveau de chaque instrument dans le mélange (0–150 %, 100 = niveau d'origine)
        snd: {},                  // son de chaque instrument : patch FM (ou enveloppe pour les échantillons) + réglages de sortie (éditeur de son)
        insMute: {},              // instrument coupé dans le mélange (bouton M)
        insSolo: {},              // instrument écouté seul (bouton S) ; plusieurs solos s'additionnent
        dsnd: {},                 // son choisi pour une piste de batterie (voir DRUM_SOUNDS), seulement s'il diffère du son d'origine
    };
    st.pats[0].pat = mkPat(PRESETS.rock.map);
    st.pats[0].mel = [mkMel(DEFAULT_RIFF, 'piano'), emptyMel(), emptyMel()];       // couches de grilles [couche][degré][pas] ; la couche 0 est la ligne principale
    liveFields(st);
    Object.keys(SeqAudio.TIMBRES).forEach(k => { st.insOct[k] = SeqAudio.TIMBRES[k].shift; st.insVol[k] = 100; st.insMute[k] = false; st.insSolo[k] = false; st.snd[k] = SoundLib.defaultSound(k); });
    DRUMS.forEach(d => { st.mute[d.id] = false; st.solo[d.id] = false; st.vol[d.id] = 80; });
    return st;
}
const state = freshState();

function cleanExt(o) {
    if (!o || typeof o !== 'object') return null;
    const e = {};
    Object.keys(EXT_SPEC).forEach(k => {
        const sp = EXT_SPEC[k];
        if (Number.isFinite(o[k])) { const v = clamp(Math.round(o[k]), sp[0], sp[1]); if (v !== sp[2]) e[k] = v; }
    });
    if (CONDS.indexOf(o.cond) > 0) { e.cond = o.cond; if (o.inv) e.inv = true; }
    if (RATS.indexOf(o.rat) > 0) e.rat = o.rat;
    if (o.oct === 1 || o.oct === -1) e.oct = o.oct;
    return Object.keys(e).length ? e : null;
}

// Reprend dans `state` ce qui est valide dans s (sauvegarde du navigateur, projet enregistré ou fichier importé) ;
// tout le reste garde sa valeur actuelle.
function parseInto(s) {
    if (!s || typeof s !== 'object') return;
    if ([8, 12, 16].indexOf(s.div) !== -1) state.div = s.div;
    if (Number.isFinite(s.bpm)) state.bpm = clamp(Math.round(s.bpm), 40, 220);
    if (Number.isFinite(s.swing)) state.swing = clamp(Math.round(s.swing), 0, 100);
    state.preset = (typeof s.preset === 'string' && PRESETS[s.preset]) ? s.preset : '';
    state.style = PRESETS[s.style] ? s.style : (state.preset || 'rock');
    if (Number.isFinite(s.drumVol)) state.drumVol = clamp(Math.round(s.drumVol), 0, 100);
    if (Number.isFinite(s.melVol)) state.melVol = clamp(Math.round(s.melVol), 0, 100);
    state.dsnd = {};
    DRUMS.forEach(d => {
        if (s.vol && Number.isFinite(s.vol[d.id])) state.vol[d.id] = clamp(s.vol[d.id], 0, 100);
        state.mute[d.id] = !!(s.mute && s.mute[d.id]);
        state.solo[d.id] = !!(s.solo && s.solo[d.id]);
        const ds = s.dsnd && s.dsnd[d.id];
        if (typeof ds === 'string' && ds !== d.drum && (DRUM_SOUNDS[d.id] || []).some(x => x[0] === ds)) state.dsnd[d.id] = ds;
    });
    if (Theory.ROOTS.indexOf(s.root) !== -1) state.root = s.root;
    if (Theory.SCALES.some(sc => sc.id === s.scale)) state.scale = s.scale;
    if ([2, 3, 4, 5].indexOf(s.octave) !== -1) state.octave = s.octave;
    if ([1, 2].indexOf(s.range) !== -1) state.range = s.range;
    if (SeqAudio.TIMBRES[s.timbre]) state.timbre = s.timbre;
    if (s.insOct && typeof s.insOct === 'object') {
        Object.keys(state.insOct).forEach(k => { if (Number.isFinite(s.insOct[k])) state.insOct[k] = clamp(Math.round(s.insOct[k]), -3, 3); });
    }
    if (s.insVol && typeof s.insVol === 'object') {
        Object.keys(state.insVol).forEach(k => { if (Number.isFinite(s.insVol[k])) state.insVol[k] = clamp(Math.round(s.insVol[k]), 0, 150); });
    }
    if (s.snd && typeof s.snd === 'object') Object.keys(state.snd).forEach(k => { state.snd[k] = SoundLib.cleanSound(k, s.snd[k]); });
    ['insMute', 'insSolo'].forEach(f => {
        if (s[f] && typeof s[f] === 'object') Object.keys(state[f]).forEach(k => { state[f][k] = !!s[f][k]; });
    });
    if (Array.isArray(s.pats)) {
        for (let k = 0; k < NPAT; k++) if (s.pats[k] && typeof s.pats[k] === 'object') parsePattern(s.pats[k], state.pats[k]);
        if (Number.isFinite(s.cur)) state.cur = clamp(Math.round(s.cur), 0, NPAT - 1);
    } else {
        parsePattern(s, state.pats[0]);         // anciennes sauvegardes : un seul motif, qui devient le pattern A
    }
    state.songOn = !!s.songOn;
    state.tie = s.tie !== false;
    state.same = s.same === 'repeat' ? 'repeat' : 'hold';
    if (Array.isArray(s.song)) {
        state.song = s.song.slice(0, SONG_MAX)
            .filter(e => e && Number.isFinite(e.p) && e.p >= 0 && e.p < NPAT)
            .map(e => ({ p: Math.round(e.p), r: SONG_REPS.indexOf(e.r) !== -1 ? e.r : 1 }));
    }
    state.songSrc = s.songSrc === 'table' ? 'table' : 'list';
    state.board = SeqTable.clean(s.board);
    if (s.hum && typeof s.hum === 'object') {
        if (Number.isFinite(s.hum.t)) state.hum.t = clamp(Math.round(s.hum.t), 0, 100);
        if (Number.isFinite(s.hum.v)) state.hum.v = clamp(Math.round(s.hum.v), 0, 100);
    }
}
// Reprend dans le pattern p ce qui est valide dans s (batterie, mélodie, réglages de pas et de piste).
function parsePattern(s, p) {
    DRUMS.forEach(d => {
        const a = s.pat && s.pat[d.id];
        if (Array.isArray(a)) p.pat[d.id] = Array.from({ length: MAXSTEPS }, (_, i) => (a[i] === 2 || a[i] === 3) ? a[i] : (a[i] ? 1 : 0));
    });
    if (Array.isArray(s.mel)) {
        // Les anciennes sauvegardes notent 1 pour une case allumée : elle prend l'instrument alors choisi (state.timbre).
        // Elles n'ont qu'une grille (degré × pas) : elle devient la couche 0.
        const cell = v => (typeof v === 'string' && SeqAudio.TIMBRES[v]) ? v : (v ? state.timbre : 0);
        const src = (Array.isArray(s.mel[0]) && Array.isArray(s.mel[0][0])) ? s.mel : [s.mel];
        p.mel = Array.from({ length: LAYERS }, (_, l) => Array.from({ length: MAXROWS }, (_, r) =>
            Array.from({ length: MAXSTEPS }, (_, i) => cell(src[l] && src[l][r] && src[l][r][i]))));
        tidyLayers(p.mel);                       // chaque instrument sur sa ligne (voir tidyLayers)
    }
    LANES.forEach(id => {
        if (s.len && Number.isFinite(s.len[id])) p.len[id] = clamp(Math.round(s.len[id]), 0, MAXSTEPS);
        if (s.dir && DIRS.some(d => d[0] === s.dir[id])) p.dir[id] = s.dir[id];
        if (s.off && Number.isFinite(s.off[id])) p.off[id] = clamp(Math.round(s.off[id]), -SHIFT_MAX, SHIFT_MAX);
        const bag = s.ext && s.ext[id];
        if (bag && typeof bag === 'object') {
            Object.keys(bag).forEach(k => {
                const i = +k, e = cleanExt(bag[k]);
                if (i >= 0 && i < MAXSTEPS && e) p.ext[id][i] = e;
            });
        }
    });
}
function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) parseInto(JSON.parse(raw));
    } catch (e) { /* stockage indisponible : on garde les valeurs d'origine */ }
}

const anySolo = () => DRUMS.some(d => state.solo[d.id]);
const audible = id => !state.mute[id] && (!anySolo() || state.solo[id]);

let rowsInfo = [];
function refreshRows() {
    rowsInfo = Theory.rows(state.root, state.scale, state.octave, state.range);
}

/* ---------- Horloge ---------- */
// Un Web Worker bat la mesure : les minuteries de la page sont ralenties quand l'onglet est en arrière-plan,
// celles d'un worker beaucoup moins. Sans worker, on retombe sur setInterval.
function makeClock(cb, ms) {
    try {
        const src = 'let t=null;onmessage=function(e){clearInterval(t);if(e.data==="start"){t=setInterval(function(){postMessage(0)},' + ms + ');}};';
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const w = new Worker(url);
        w.onmessage = () => cb();
        return { start() { w.postMessage('start'); }, stop() { w.postMessage('stop'); } };
    } catch (e) {
        let t = null;
        return { start() { clearInterval(t); t = setInterval(cb, ms); }, stop() { clearInterval(t); } };
    }
}

/* ---------- Lecture ---------- */
// `tick` compte les pas depuis le départ ; chaque piste en déduit sa propre position (longueur et sens à elle),
// d'où la polymétrie : une piste de 15 pas et une de 16 se décalent à chaque tour.
let playing = false, tick = 0, nextTime = 0, raf = 0;
const queue = [];
// Tempo joué : le tempo du morceau (state.bpm), poussé par le variateur élastique et décalé par la dérive continue
// (« Tempo en direct », onglet Mixage). Ces deux-là ne sont pas enregistrés ; les exports se font sur le tempo du morceau.
const live = { elastic: 0, drift: 0, rate: 0, fx: {}, amount: 0.6, latch: false, stutter: null, brake: 1, route: { d: {}, m: {} } };
try { const r = JSON.parse(localStorage.getItem('sequenceur-effets-routage-v1')); if (r && r.d && r.m) live.route = { d: r.d, m: r.m }; } catch (e) { /* tout passe */ }
// Aiguillage des effets en direct : une piste ('d') ou un instrument ('m') passe-t-il par les effets ? (défaut : oui)
const fxRouted = (kind, k) => live.route[kind][k] !== false;
const effBpm = () => clamp((state.bpm * (1 + live.elastic) + live.drift) * (live.fx.half ? 0.5 : 1) * live.brake, 5, 300);
const stepDur = () => 60 / effBpm() / (state.div / 4);
const effBpmWith = drift => state.bpm * (1 + live.elastic) + drift;        // (sans demi-temps ni freinage : bornes de la dérive)
const baseStepDur = () => 60 / state.bpm / (state.div / 4);

// Les fonctions de lecture reçoivent le pattern `p` qui joue (celui de la chanson, pas forcément celui qu'on voit) ;
// sans `p`, c'est le pattern affiché, ce qui sert à l'écran.
const pat_ = p => p || state.pats[state.cur];
const effLen = (id, p) => { const l = pat_(p).len[id]; return l > 0 ? Math.min(l, state.div) : state.div; };
const stepExt = (id, i, p) => pat_(p).ext[id][i] || null;

// Position de la piste au pas n : { idx : case jouée, cycle : nombre de tours de boucle déjà faits }
function lanePos(id, n, p) {
    const L = effLen(id, p), dir = pat_(p).dir[id];
    if (dir === 'bwd') return { idx: L - 1 - (n % L), cycle: Math.floor(n / L) };
    if (dir === 'pp' && L > 1) {
        const P = 2 * L - 2, m = n % P;
        return { idx: m < L ? m : P - m, cycle: Math.floor(n / P) };
    }
    if (dir === 'rnd') return { idx: Math.floor(Math.random() * L), cycle: Math.floor(n / L) };
    return { idx: n % L, cycle: Math.floor(n / L) };
}

// Le pas joue-t-il à ce tour ? (condition d'abord, puis le tirage au sort de la probabilité)
function passes(e, cycle) {
    if (!e) return true;
    if (e.cond) {
        const ab = e.cond.split(':'), a = +ab[0], b = +ab[1];
        let ok = (cycle % b) === a - 1;
        if (e.inv) ok = !ok;
        if (!ok) return false;
    }
    if (e.prob != null && e.prob < 100 && Math.random() * 100 >= e.prob) return false;
    return true;
}

function fxOf(e) {
    if (!e || (e.flt == null && !e.pan && !e.rev)) return null;
    return { flt: e.flt == null ? 100 : e.flt, pan: e.pan || 0, rev: e.rev || 0 };
}

// Humanisation : petit écart aléatoire de placement (en secondes) et de force (facteur), selon les curseurs de la colonne de gauche
// AU : le moteur son qui reçoit les coups : celui de l'appli, ou, pendant un export, un enregistreur (voir recordEvents).
let AU = SeqAudio, humOn = true;
// Métronome : réglage de l'outil (pas du morceau) : gardé à part, hors projets et hors historique
const CLICK_KEY = 'sequenceur-clic-v1';
let clickOn = false, countIn = false;
try { const c = JSON.parse(localStorage.getItem(CLICK_KEY)); clickOn = !!(c && c.on); countIn = !!(c && c.count); } catch (e) { /* ignoré */ }
// « Suivre la lecture » (mode Chanson) : l'affichage passe au pattern qui joue. Toujours actif au départ de chaque lecture ;
// choisir soi-même un pattern pendant la lecture le met en pause jusqu'à l'arrêt (ou jusqu'à un clic sur « Suivre »). Rien n'est mémorisé.
let followOn = true;
try { localStorage.removeItem('sequenceur-suivre-v1'); } catch (e) { /* ancien réglage mémorisé : on l'efface */ }
// Densité des générations (« Générer », « Ajouter », « Au hasard ») : 0 à 100, 50 = celle du style. Réglage de l'outil,
// gardé dans le navigateur (ni projet, ni historique) : il ne change que ce qui sera généré ensuite.
const DENS_KEY = 'sequenceur-densite-v1';
const dens = { d: 50, m: 50 };
try { const o = JSON.parse(localStorage.getItem(DENS_KEY)); if (o) ['d', 'm'].forEach(k => { if (Number.isFinite(o[k])) dens[k] = clamp(Math.round(o[k]), 0, 100); }); } catch (e) { /* ignoré */ }
// Facteur multiplicatif des chances de jouer : ×0,25 tout à gauche, ×1 au milieu, ×4 tout à droite
const densF = k => Math.pow(2, (dens[k] - 50) / 25);
const densLabel = v => v === 50 ? 'Style' : v < 15 ? 'Peu' : v < 50 ? 'Moins' : v <= 85 ? 'Plus' : 'Max';
const humTime = () => humOn && state.hum.t ? (Math.random() * 2 - 1) * HUM_TIME * state.hum.t / 100 : 0;
const humVel = () => humOn && state.hum.v ? 1 + (Math.random() * 2 - 1) * HUM_VEL * state.hum.v / 100 : 1;
// Un son ne part jamais dans le passé : un décalage vers l'avant est limité par l'horloge audio
const safeWhen = t => Math.max(t, AU.now() + 0.003);

function playDrumHit(dr, e, when, d, lv, off) {
    let rat = (e && e.rat) || 1;
    const vol = e && e.vol != null ? e.vol / 100 : 1, fx = fxOf(e);
    if (live.fx.roll && AU === SeqAudio && fxRouted('d', dr.id)) rat = Math.max(rat, live.amount < 0.5 ? 2 : live.amount < 0.85 ? 3 : 4);   // effet « Roulement »
    const t0 = when + (off || 0) / 100 * d, g = LV_GAIN[lv] || 1;
    const drum = drumOf(dr), trim = drumTrim(drum);
    for (let k = 0; k < rat; k++) {
        AU.playDrum(dr.id, drum, safeWhen(t0 + k * d / rat + humTime()),
            Math.min(1.1, 0.9 * g * vol * humVel() * (k === 0 ? 1 : 0.78)) * trim, fx);
    }
}

// Mute / solo des instruments de la mélodie. Seuls les instruments affichés dans le mélangeur comptent pour le solo :
// un solo laissé sur un instrument qui n'a plus aucune note ne rend donc pas le reste muet sans qu'on puisse le défaire.
let mixKeys = [];
const anyInsSolo = () => mixKeys.some(k => state.insSolo[k]);
const insAudible = k => !state.insMute[k] && (!anyInsSolo() || !!state.insSolo[k]);
function refreshInsAudible() {
    Object.keys(SeqAudio.TIMBRES).forEach(k => SeqAudio.setInstrumentAudible(k, insAudible(k)));
    insMixEl.querySelectorAll('.ins-row').forEach(row => {
        const k = row.dataset.ins;
        row.querySelector('.ms.m').setAttribute('aria-pressed', state.insMute[k] ? 'true' : 'false');
        row.querySelector('.ms.s').setAttribute('aria-pressed', state.insSolo[k] ? 'true' : 'false');
        row.classList.toggle('silent', !insAudible(k));
    });
}

const insGain = ins => (state.insVol[ins] == null ? 100 : state.insVol[ins]) / 100;     // niveau de l'instrument dans le mélange

// L'instrument `ins` joue-t-il sur le degré r au pas i (sur n'importe quelle couche) ?
const stackHas = (r, i, ins, p) => pat_(p).mel.some(grid => grid[r][i] === ins);

// Notes tenues d'une boucle à la suivante : si des cases d'un même instrument touchent la fin de la boucle ET commencent
// la suivante, la note de fin de boucle est prolongée sur le début, et le début n'est pas rejoué (un seul son continu).
// Quand toute la boucle est tenue, on ne peut pas prolonger sans fin : chaque tour recommence la note, avec un léger recouvrement
// et une attaque courte (« legato »), ce qui raccorde sans trou.
// wrapCarry : degré|instrument → jusqu'à quand la note déjà partie couvre (en secondes de l'horloge qui joue, voir recordEvents).
let wrapCarry = {};
const WRAP_OVERLAP = 0.05;

// Notes de la mélodie jouées au pas `s` ; renvoie vrai si au moins une note part.
// left : nombre de pas qu'il reste avant de quitter le pattern en mode Chanson (rien ailleurs : la boucle revient toujours).
// np : en mode Chanson, pattern de l'étape suivante (null ailleurs).
// only : null, ou { fx: vrai/faux } pour ne jouer que les instruments aiguillés (ou non) vers les effets (effet « Répétition »)
function playMelodyStep(s, L, e, when, d, p, left, np, played, only) {
    const dir = p.dir[MEL], hold = (dir === 'fwd' || dir === 'bwd') && state.same !== 'repeat', sgn = dir === 'bwd' ? -1 : 1;
    const rat = (e && e.rat) || 1, vol = e && e.vol != null ? e.vol / 100 : 1, fx = fxOf(e), shift = 12 * ((e && e.oct) || 0);
    let any = false;
    const t0 = when + (p.off[MEL] || 0) / 100 * d + humTime();      // un seul écart pour toutes les notes du pas : l'accord reste groupé
    const hv = humVel();
    for (let r = 0; r < rowsInfo.length; r++) {
        for (let l = 0; l < LAYERS; l++) {
            const ins = p.mel[l][r][s];
            if (!ins || !insAudible(ins)) continue;     // instrument coupé (M) ou hors solo (S)
            if (only && fxRouted('m', ins) !== only.fx) continue;
            if (p.mel.some((grid, q) => q < l && grid[r][s] === ins)) continue;     // même instrument déjà joué sur ce degré et ce pas
            let len = 1, legato = false, extra = 0;
            if (hold) {
                // des cases voisines d'un même instrument ne font qu'une note tenue (quelle que soit la couche qui les porte) ;
                // un autre instrument en commence une nouvelle
                const prev = s - sgn, first = sgn > 0 ? 0 : L - 1, last = sgn > 0 ? L - 1 : 0, key = r + '|' + ins;
                if (prev >= 0 && prev < L && stackHas(r, prev, ins, p)) continue;     // suite d'une note tenue : déjà jouée
                if (s === first) {
                    const c = wrapCarry[key];
                    // début de boucle (ou d'une étape liée), juste après une note déjà prolongée jusqu'ici : un seul son continu
                    if (c && !c.full && c.until > when - 1e-6) continue;
                    if (state.tie && L > 1 && stackHas(r, last, ins, p) && c && c.full && Math.abs(when - c.until) < d) legato = true;
                }
                while (s + sgn * len >= 0 && s + sgn * len < L && stackHas(r, s + sgn * len, ins, p)) len++;
                if (state.tie && L > 1 && s + sgn * (len - 1) === last && (left == null || len < left)) {   // la note touche la fin de la boucle
                    if (len >= L) { extra = WRAP_OVERLAP; wrapCarry[key] = { until: when + len * d, full: true }; }
                    else if (stackHas(r, first, ins, p)) {
                        let h = 0;
                        while (h < L - len && stackHas(r, first + sgn * h, ins, p)) h++;
                        len += h;
                        wrapCarry[key] = { until: when + len * d, full: false };
                    }
                } else if (state.tie && np && left != null && s + sgn * (len - 1) === last && len >= left) {
                    // dernière note de l'étape, qui va jusqu'au bout : si le pattern de l'étape suivante commence par la même note
                    // (même degré, même instrument), on la prolonge d'une seule traite, comme d'une boucle à l'autre
                    const nL = effLen(MEL, np), nd = np.dir[MEL], ns = nd === 'bwd' ? -1 : 1, nFirst = ns > 0 ? 0 : nL - 1;
                    if ((nd === 'fwd' || nd === 'bwd') && stackHas(r, nFirst, ins, np)) {
                        let h = 0;
                        while (h < nL && stackHas(r, nFirst + ns * h, ins, np)) h++;
                        len += h;
                        wrapCarry[key] = { until: when + len * d, full: false };
                    }
                }
            }
            const liveOct = (AU === SeqAudio && fxRouted('m', ins)) ? (live.fx.octUp ? 12 : 0) - (live.fx.octDown ? 12 : 0) : 0;    // effets « Octave + / − »
            const span = len * d, midi = clamp(rowsInfo[r].midi + 12 * (state.insOct[ins] || 0) + shift + liveOct, 21, 108);
            for (let k = 0; k < rat; k++) {
                const part = span / rat;
                AU.playNote(midi, safeWhen(t0 + k * part), Math.max(0.05, part * (rat > 1 ? 0.8 : (len > 1 ? 0.98 : 0.86))) + (rat === 1 ? extra : 0),
                    Math.min(1.1, 0.9 * vol * hv * (k === 0 ? 1 : 0.85)), fx, ins, insGain(ins), k === 0 && legato);
            }
            if (played) played.add(ins);
            any = true;
        }
    }
    return any;
}

// Quel pattern joue au pas `t`, et à quel pas de sa propre boucle (n) ? Hors chanson, c'est le pattern affiché et n = t ;
// en chanson, on suit la suite de { pattern, mesures } et n repart de 0 à chaque nouvelle entrée (les polymétries repartent avec elle).
const sg = { on: false, i: 0, start: 0, from: 0 };      // from : étape de départ de la lecture (l'étape choisie dans la liste)
function resolveTick(t, g) {
    g = g || sg;
    const S = g.S || state.song;
    if (!g.S && (!state.songOn || !S.length)) { g.on = false; return { pi: state.cur, n: t, si: -1 }; }
    if (!g.on) { g.on = true; g.i = g.from > 0 && g.from < S.length ? g.from : 0; g.start = t; }
    if (g.i >= S.length) g.i = 0;
    let len = S[g.i].r * state.div;
    while (t - g.start >= len) { g.start += len; g.i = (g.i + 1) % S.length; len = S[g.i].r * state.div; }
    // link : pattern de l'étape suivante (une note tenue jusqu'au bout de l'étape continue dans ce pattern s'il commence par la même note)
    const link = S[(g.i + 1) % S.length].p;
    return { pi: S[g.i].p, n: t - g.start, si: g.i, left: len - (t - g.start), link, v: !!S[g.i].v };
}

// Export : « joue » la mesure (ou la chanson entière) à blanc et note chaque coup, avec son instant en secondes depuis le début.
// Même chemin que la lecture (probabilités, conditions, ratchets, accents, décalages, swing, mute / solo…) ; seul le destinataire change.
function recordEvents(o) {
    const events = [], g = { on: false, i: 0, start: 0 };
    const rec = {
        now: () => -1,                                  // rien ne part « dans le passé » : les instants restent ceux du motif
        playDrum: (track, drum, when, vel, fx) => { events.push({ k: 'd', track, drum, when: Math.max(0, when), vel, fx }); },
        playNote: (midi, when, dur, vel, fx, key, trim, legato) => { events.push({ k: 'n', midi, when: Math.max(0, when), dur, vel, fx, key, trim, legato: !!legato }); }
    };
    // Table de jeu : le chemin sans hasard de chaque tête (voir SeqTable.flattenHeads) ; deux têtes = batterie et mélodie à part
    const plan = tableOn() ? SeqTable.flattenHeads() : null;
    const song = !!plan || (state.songOn && state.song.length > 0);
    const bars = plan ? Math.max(1, ...plan.map(h => h.S.reduce((t, e) => t + e.r, 0)))
        : song ? state.song.reduce((t, e) => t + e.r, 0) : Math.max(1, o.bars | 0);
    const ticks = bars * state.div, d = baseStepDur();
    const heads = plan ? plan.map(h => ({ part: h.part === 'all' ? null : h.part, g: { on: false, i: 0, start: 0, S: h.S } })) : null;
    const savedAU = AU, savedHum = humOn, savedCarry = wrapCarry;
    AU = rec; humOn = !!o.human; wrapCarry = {};
    try {
        for (let t = 0; t < ticks; t++) {
            const lag = (state.div !== 12 && t % 2 === 1) ? (state.swing / 100) * 0.5 * d : 0;
            if (heads) {
                heads.forEach(h => {
                    const rt = resolveTick(t, h.g);
                    if (rt.pi >= 0) triggerTick(rt.n, t * d + lag, d, rt.pi, rt.left, rt.link, null, h.part, rt.v);
                });
                continue;
            }
            const rt = resolveTick(t, g);
            triggerTick(rt.n, t * d + lag, d, rt.pi, rt.left, rt.link);
        }
    } finally { AU = savedAU; humOn = savedHum; wrapCarry = savedCarry; }
    return { events, bars, ticks, seconds: ticks * d, bpm: state.bpm, song };
}

// Joue tout ce qui tombe sur ce pas ; renvoie la position et les pistes déclenchées (pour l'affichage).
// part : 'd' (batterie seule) ou 'm' (mélodie seule) quand la Table de jeu a deux têtes de lecture ; vary : bloc « Variation »
// (quelques coups de batterie sautés, quelques notes fantômes ajoutées, au hasard).
function triggerTick(n, when, d, pi, left, link, only, part, vary) {
    const p = state.pats[pi], idx = [], fired = [], ins = new Set();
    if (part !== 'm') DRUMS.forEach((dr, ti) => {
        if (only && fxRouted('d', dr.id) !== only.fx) return;
        const pos = lanePos(dr.id, n, p);
        idx[ti] = pos.idx;
        let lv = p.pat[dr.id][pos.idx];
        if (vary) {
            if (lv && dr.id !== 'kick' && Math.random() < 0.18) lv = 0;
            else if (!lv && dr.fam !== 'body' && Math.random() < 0.07) lv = 3;
            else if (lv === 1 && Math.random() < 0.12) lv = 2;
        }
        if (!lv || !audible(dr.id)) return;
        const e = stepExt(dr.id, pos.idx, p);
        if (!passes(e, pos.cycle)) return;
        playDrumHit(dr, e, when, d, lv, p.off[dr.id]);
        fired[ti] = true;
    });
    if (part === 'd') return { idx, fired, ins };
    const mp = lanePos(MEL, n, p), me = stepExt(MEL, mp.idx, p);
    idx[DRUMS.length] = mp.idx;
    if (passes(me, mp.cycle) && playMelodyStep(mp.idx, effLen(MEL, p), me, when, d, p, left, link >= 0 ? state.pats[link] : null, ins, only)) fired[DRUMS.length] = true;
    return { idx, fired, ins };
}

function schedule() {
    const t = SeqAudio.now();
    if (nextTime < t - 0.05) nextTime = t + 0.02;             // l'horloge a pris du retard : on se recale
    const horizon = t + 0.14;
    while (nextTime < horizon) {
        if (live.rate && tick >= 0) {               // dérive continue : tant de BPM par mesure, réparti sur chaque pas
            const next = live.drift + live.rate / state.div;
            if (effBpmWith(next) > 30 && effBpmWith(next) < 300) live.drift = next;
        }
        const d = stepDur();
        if (Math.abs(d - (live.lastStep || 0)) > 1e-4) { live.lastStep = d; SeqAudio.setLiveTempo(d, state.div / 4); }    // écho, ping-pong, wah, hachoir calés
        const lag = (state.div !== 12 && tick % 2 === 1) ? (state.swing / 100) * 0.5 * d : 0;
        const when = nextTime + lag;
        const g4 = state.div / 4;
        if ((clickOn || tick < 0) && ((tick % g4) + g4) % g4 === 0) SeqAudio.click(nextTime, ((tick % state.div) + state.div) % state.div === 0);
        if (tick >= 0 && tableOn()) {                          // Table de jeu : une ou deux têtes suivent les flèches
            const hs = SeqTable.step(tick);
            let r = null, pi = -1, n = 0;
            hs.forEach((h, k) => {
                if (h.end || h.pi < 0) return;
                const res = playRt({ pi: h.pi, n: h.n, left: h.left, link: h.link }, when, d, h.part === 'all' ? null : h.part, h.vary, k);
                if (!r) { r = res; pi = res.pi; n = res.n; return; }
                res.idx.forEach((x, i) => { if (r.idx[i] == null) r.idx[i] = x; });
                res.fired.forEach((f, i) => { if (f) r.fired[i] = true; });
                res.ins.forEach(x => r.ins.add(x));
            });
            if (hs.length && hs.every(h => h.end)) queue.push({ time: when, end: true });
            else queue.push({ tick: n, time: when, idx: r ? r.idx : [], fired: r ? r.fired : [], ins: r ? r.ins : new Set(), pi, si: -1, song: true, tbl: hs, d });
            if (queue.length > 96) queue.shift();
        } else if (tick >= 0) {                                // (avant 0 : la mesure de compte, clic seul)
            const rt = resolveTick(tick);                      // (la chanson avance aussi pendant une répétition)
            const r = playRt(rt, when, d, null, false, 0);
            queue.push({ tick: live.stutter ? r.n : tick, time: when, idx: r.idx, fired: r.fired, ins: r.ins, pi: r.pi, si: live.stutter ? r.si : rt.si, song: rt.si >= 0 });
            if (queue.length > 96) queue.shift();
        }
        nextTime += d;
        tick++;
    }
}
// Joue un pas d'une tête de lecture. Effet « Répétition » : les sons aiguillés rebouclent le morceau de temps saisi
// (chaque tête garde le sien), les autres continuent.
function playRt(rt, when, d, part, vary, k) {
    const st = live.stutter;
    if (!st) { const r = triggerTick(rt.n, when, d, rt.pi, rt.left, rt.link, null, part, vary); r.pi = rt.pi; r.n = rt.n; r.si = rt.si; return r; }
    const hs = st.h || (st.h = {});
    const s = hs[k] || (hs[k] = { tick, pi: rt.pi, si: rt.si, n0: rt.n - (rt.n % st.len) });
    const plain = triggerTick(rt.n, when, d, rt.pi, rt.left, rt.link, { fx: false }, part, vary);
    const n = s.n0 + ((tick - s.tick) % st.len);
    const r = triggerTick(n, when, d, s.pi, undefined, -1, { fx: true }, part, vary);
    plain.fired.forEach((f, i) => { if (f) r.fired[i] = true; });
    plain.ins.forEach(x => r.ins.add(x));
    r.pi = s.pi; r.n = n; r.si = s.si;
    return r;
}
// La Table de jeu joue-t-elle ? (mode Chanson, source « Table », au moins un bloc qui dure)
const tableOn = () => state.songOn && state.songSrc === 'table' && SeqTable.hasPlayable();
const songPlaying = () => state.songOn && (state.songSrc === 'table' ? SeqTable.hasPlayable() : state.song.length > 0);
// Transitions des flèches : l'effet est allumé pendant le dernier temps du bloc, puis éteint (sauf s'il était déjà allumé à la main)
const transOwned = new Set();
function transSync(want) {
    want.forEach(name => { if (!live.fx[name]) { setFx(name, true); if (live.fx[name]) transOwned.add(name); } });
    Array.from(transOwned).forEach(name => { if (!want.has(name)) { transOwned.delete(name); setFx(name, false); } });
}
const clock = makeClock(schedule, 25);

function draw() {
    if (!playing) return;
    const t = SeqAudio.now();
    let hit = null;
    while (queue.length && queue[0].time <= t) hit = queue.shift();
    if (hit && hit.end) { stop(); return; }                // Table de jeu : toutes les têtes sont arrivées au bout
    if (hit) {
        if (followOn && hit.song && hit.pi >= 0 && hit.pi !== state.cur) followPattern(hit.pi);       // mode Chanson : l'affichage suit le pattern qui joue
        if (hit.pi === state.cur) { setNow(hit); flash(hit.fired); } else clearNow();     // la tête de lecture ne se montre que sur le pattern affiché
        flashMix(hit.fired, hit.ins);                     // pastilles du mixeur : quel que soit le pattern affiché
        markPlaying(hit.pi, hit.si);
        if (hit.tbl) {
            SeqTable.markHits(hit.tbl, hit.time, hit.d);
            transSync(new Set(hit.tbl.map(h => h.trans).filter(Boolean)));
        }
        if (live.rate) renderLiveTempo();
    }
    raf = requestAnimationFrame(draw);
}

// skipCount : pas de mesure de compte (saut vers une étape pendant la lecture)
let tableFrom = null;                    // Table de jeu : bloc de départ demandé (« Jouer d'ici »), pour la prochaine lecture
function start(skipCount) {
    if (!SeqAudio.init()) return;
    playing = true;
    if (!followOn) setFollow(true);          // chaque lecture repart en suivant la chanson
    tick = countIn && !skipCount ? -state.div : 0;
    sg.on = false;
    sg.from = songSel >= 0 ? songSel : 0;    // mode Chanson : la lecture part de l'étape choisie (sinon de la première)
    SeqTable.reset(tableFrom);               // Table de jeu : depuis les départs (ou le bloc « Jouer d'ici »)
    tableFrom = null;
    wrapCarry = {};
    nextTime = SeqAudio.now() + 0.08;
    queue.length = 0;
    schedule();
    clock.start();
    raf = requestAnimationFrame(draw);
    updatePlayUI();
}
function stop() {
    playing = false;
    clock.stop();
    cancelAnimationFrame(raf);
    queue.length = 0;
    transSync(new Set());
    SeqTable.onStop();
    SeqAudio.stopAll();
    clearNow();
    markPlaying(-1, -1);
    updatePlayUI();
}
const toggle = () => { if (playing) stop(); else start(); };

/* ---------- Grilles ---------- */
const mainEl = $('main'), drumRowsEl = $('drumRows'), melRowsEl = $('melRows');
let dBtns = [], dCols = [], dRows = [], leds = [], rcsD = [], chips = [];
let accMode = false;                   // mode « Accents » : toucher un pas de batterie change sa force
let sel = null, editing = false;       // pas ou piste ouverts dans le panneau de réglage ; mode « régler les pas »
let mBtns = [], mCols = [], rcsM = [];       // mBtns[couche][degré][pas] ; mCols[pas] = toutes les cases de la colonne
let shownExtra = new Set();                  // lignes de couches supplémentaires affichées (« couche:degré »)

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

// Compte des pas, sous la grille : « 1 e + a 2 e + a… » (croches : « 1 + 2 + », triolets : « 1 · · 2 · · »)
function stepLabel(i) {
    const g = state.div / 4, k = i % g;
    if (k === 0) return String(i / g + 1);
    if (g === 2) return '+';
    if (g === 4) return ['', 'e', '+', 'a'][k];
    return '·';
}
function buildRuler(host) {
    host.textContent = '';
    const g = state.div / 4, cells = [];
    for (let b = 0; b < 4; b++) {
        const grp = el('div', 'grp');
        for (let k = 0; k < g; k++) {
            const i = b * g + k;
            const c = el('span', 'rc' + (k === 0 ? ' beat' : ''), stepLabel(i));
            cells[i] = c;
            grp.append(c);
        }
        host.append(grp);
    }
    return cells;
}

function makeStep(group, row, i, N, label, on) {
    const g = N / 4;
    const sb = el('button', 'step' + (group === 'm' ? ' mstep' : ''));
    sb.type = 'button';
    sb.dataset.g = group;
    sb.dataset.r = row;
    sb.dataset.i = i;
    if (Math.floor(i / g) % 2 === 1) sb.dataset.alt = '1';
    sb.setAttribute('aria-pressed', on ? 'true' : 'false');
    sb.setAttribute('aria-label', label + ', pas ' + (i + 1) + ' sur ' + N);
    return sb;
}

function buildDrums() {
    const N = state.div, g = N / 4;
    mainEl.style.setProperty('--g', g);
    drumRowsEl.textContent = '';
    dBtns = []; dRows = []; leds = []; chips = [];
    dCols = Array.from({ length: N }, () => []);
    rcsD = buildRuler($('drumRuler'));

    const frag = document.createDocumentFragment();
    DRUMS.forEach((dr, ti) => {
        const row = el('div', 'row track' + (ti > 0 && DRUMS[ti - 1].fam !== dr.fam ? ' fam-start' : ''));
        row.dataset.t = ti;
        row.dataset.fam = dr.fam;

        const th = el('div', 'th');
        const nameBtn = el('button', 'name');
        nameBtn.type = 'button';
        nameBtn.setAttribute('aria-label', 'Écouter : ' + dr.name);
        nameBtn.title = drumLabel(dr.id, drumOf(dr));
        const led = el('i', 'led');
        nameBtn.append(led, el('span', 'nm-full', dr.name), el('span', 'nm-short', DRUM_SHORT[dr.id] || dr.name));

        const m = el('button', 'ms m', 'M');
        m.type = 'button';
        m.title = 'Couper la piste';
        m.setAttribute('aria-label', 'Couper : ' + dr.name);
        m.setAttribute('aria-pressed', state.mute[dr.id] ? 'true' : 'false');
        const s = el('button', 'ms s', 'S');
        s.type = 'button';
        s.title = 'Écouter seule';
        s.setAttribute('aria-label', 'Solo : ' + dr.name);
        s.setAttribute('aria-pressed', state.solo[dr.id] ? 'true' : 'false');

        const vol = el('input', 'vol');
        vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = state.vol[dr.id];
        vol.setAttribute('aria-label', 'Volume : ' + dr.name);
        const chip = el('button', 'lane');
        chip.type = 'button';
        chips[ti] = chip;
        th.append(nameBtn, chip, m, s, vol);

        const steps = el('div', 'steps');
        dBtns[ti] = [];
        for (let b = 0; b < 4; b++) {
            const grp = el('div', 'grp');
            for (let k = 0; k < g; k++) {
                const i = b * g + k;
                const sb = makeStep('d', ti, i, N, dr.name, state.pat[dr.id][i]);
                paintLevel(sb, state.pat[dr.id][i]);
                dBtns[ti][i] = sb;
                dCols[i].push(sb);
                grp.append(sb);
            }
            steps.append(grp);
        }
        row.append(th, steps);
        dRows.push(row);
        leds.push(led);
        frag.append(row);
    });
    drumRowsEl.append(frag);
    refreshAudible();
    decorate();
}

// Une ligne de la grille mélodique : le degré r, couche l (la couche 0 est la ligne principale ; les autres se
// montrent sous elle, quand elles contiennent des notes).
function makeMelRow(l, r) {
    const N = state.div, g = N / 4, info = rowsInfo[r];
    const row = el('div', 'mrow' + (info.isRoot ? ' root' : '') + (l ? ' layer' : ''));
    row.dataset.r = r;
    row.dataset.l = l;

    const lab = el('button', 'mlabel');
    lab.type = 'button';
    lab.dataset.r = r;
    lab.setAttribute('aria-label', 'Écouter : ' + info.name + (info.isRoot ? info.octave : '') + (l ? ' (couche ' + (l + 1) + ')' : ''));
    const nn = el('span', 'nname', info.name);
    if (info.isRoot) nn.append(el('sup', 'oct', String(info.octave)));
    lab.append(el('span', 'deg', info.degree), nn);

    const steps = el('div', 'steps');
    mBtns[l][r] = [];
    for (let b = 0; b < 4; b++) {
        const grp = el('div', 'grp');
        for (let k = 0; k < g; k++) {
            const i = b * g + k;
            const sb = makeStep('m', r, i, N, info.name + info.octave, 0);
            sb.dataset.l = l;
            mBtns[l][r][i] = sb;
            paintMelCell(l, r, i, sb);
            mCols[i].push(sb);
            grp.append(sb);
        }
        steps.append(grp);
    }
    row.append(lab, steps);
    return row;
}

// Rangement des couches : sur un degré où plusieurs instruments jouent en même temps (ce qui ouvre une 2e ou 3e ligne),
// chaque instrument garde sa propre ligne, pour toutes ses notes de ce degré, et pas seulement celles qui tombent en même
// temps qu'un autre. La ligne principale va à l'instrument qui a le plus de notes sur ce degré (à égalité : celui qui était
// déjà le plus haut, puis le premier dans le temps). Un degré sans notes simultanées tient sur la ligne principale. Au-delà de
// 3 instruments sur un même degré, les suivants prennent une ligne libre au cas par cas. Le son ne change pas (une note
// tenue d'un instrument est reconnue d'une ligne à l'autre) : seul l'affichage est plus lisible.
// Range les couches de la mélodie `mel` ([couche][degré][pas]) ; renvoie vrai si quelque chose a bougé.
function tidyLayers(mel) {
    let changed = false;
    for (let r = 0; r < MAXROWS; r++) {
        const steps = [];
        let need = 0;
        const info = new Map();                       // instrument → { n : nombre de notes, l : couche la plus haute, i : premier pas }
        for (let i = 0; i < MAXSTEPS; i++) {
            const here = [];
            for (let l = 0; l < LAYERS; l++) {
                const ins = mel[l] && mel[l][r] && mel[l][r][i];
                if (!ins) continue;
                here.push(ins);
                const o = info.get(ins);
                if (o) { o.n++; o.l = Math.min(o.l, l); } else info.set(ins, { n: 1, l, i });
            }
            steps.push(here);
            need = Math.max(need, here.length);
        }
        if (!need) continue;
        const pref = new Map();
        if (need > 1) {
            Array.from(info.keys())
                .sort((a, b) => info.get(b).n - info.get(a).n || info.get(a).l - info.get(b).l || info.get(a).i - info.get(b).i)
                .slice(0, LAYERS).forEach((ins, k) => pref.set(ins, k));
        }
        for (let i = 0; i < MAXSTEPS; i++) {
            const place = Array(LAYERS).fill(0), rest = [];
            steps[i].forEach(ins => {
                const k = need > 1 ? pref.get(ins) : 0;
                if (k !== undefined && !place[k]) place[k] = ins; else rest.push(ins);
            });
            rest.forEach(ins => { const k = place.indexOf(0); if (k >= 0) place[k] = ins; });
            for (let l = 0; l < LAYERS; l++) {
                if ((mel[l][r][i] || 0) !== place[l]) { mel[l][r][i] = place[l]; changed = true; }
            }
        }
    }
    return changed;
}

// Lignes de couches à montrer : celles qui contiennent des notes (et, pendant un geste, celles déjà affichées, pour que
// la grille ne bouge pas sous le doigt).
// En mode Chanson, on prend les lignes de TOUS les patterns de la chanson (plus celui affiché) : la grille a donc la même
// taille pour chaque pattern, et rien ne saute à l'écran quand l'affichage passe d'un pattern à l'autre pendant la lecture.
function wantExtra(keepShown) {
    const want = new Set();
    const pis = new Set([state.cur]);
    if (state.songOn && state.songSrc === 'table') state.board.blocks.forEach(b => { if (b.k === 'pat') pis.add(b.p); });
    else if (state.songOn) state.song.forEach(e => pis.add(e.p));
    pis.forEach(pi => {
        const mel = state.pats[pi].mel;
        for (let l = 1; l < LAYERS; l++) {
            for (let r = 0; r < rowsInfo.length; r++) {
                if (mel[l][r].slice(0, state.div).some(Boolean)) want.add(l + ':' + r);
            }
        }
    });
    if (keepShown) shownExtra.forEach(k => want.add(k));
    return want;
}
function buildMelody() {
    const N = state.div;
    state.pats.forEach(p => tidyLayers(p.mel));
    shownExtra = wantExtra(false);
    melRowsEl.textContent = '';
    mBtns = Array.from({ length: LAYERS }, () => []);
    mCols = Array.from({ length: N }, () => []);
    rcsM = buildRuler($('melRuler'));

    const frag = document.createDocumentFragment();
    for (let r = rowsInfo.length - 1; r >= 0; r--) {
        for (let l = 0; l < LAYERS; l++) {
            if (l && !shownExtra.has(l + ':' + r)) continue;
            frag.append(makeMelRow(l, r));
        }
    }
    melRowsEl.append(frag);
    decorate();
}
// Ajoute ou retire les lignes de couches sans reconstruire la grille (les cases en cours de geste restent en place).
// `final` : fin de geste, on retire aussi les lignes devenues vides.
function syncRows(final) {
    const tidied = final && tidyLayers(state.mel);      // fin de geste : chaque instrument reprend sa ligne
    const want = wantExtra(!final);
    let changed = false;
    shownExtra.forEach(k => {
        if (want.has(k)) return;
        const [l, r] = k.split(':').map(Number);
        const row = melRowsEl.querySelector('.mrow[data-r="' + r + '"][data-l="' + l + '"]');
        if (row) {
            mCols.forEach((col, i) => { mCols[i] = col.filter(b => !row.contains(b)); });
            row.remove();
        }
        mBtns[l][r] = undefined;
        shownExtra.delete(k);
        changed = true;
    });
    want.forEach(k => {
        if (shownExtra.has(k)) return;
        const [l, r] = k.split(':').map(Number);
        const row = makeMelRow(l, r);
        let ref = null;
        for (let q = l - 1; q >= 0 && !ref; q--) ref = melRowsEl.querySelector('.mrow[data-r="' + r + '"][data-l="' + q + '"]');
        if (ref) ref.after(row); else melRowsEl.append(row);
        shownExtra.add(k);
        changed = true;
    });
    if (changed) decorate();
    if (tidied) refreshMelSteps();
    renderMixer();
}

function buildAll() {
    shownIdx = [];
    shownTick = -1;
    buildDrums();
    buildMelody();
    if (typeof foldInsSig !== 'undefined') renderFoldIns();       // autre pattern : ses instruments
}

function refreshDrumSteps() {
    const N = state.div;
    DRUMS.forEach((dr, ti) => {
        for (let i = 0; i < N; i++) paintLevel(dBtns[ti][i], state.pat[dr.id][i]);
    });
}
// Case de batterie : éteinte (0), normale (1), accent (2) ou fantôme (3)
function paintLevel(b, v) {
    b.setAttribute('aria-pressed', v ? 'true' : 'false');
    if (v > 1) { b.dataset.lv = String(v); b.title = LV_NAME[v]; } else { delete b.dataset.lv; b.removeAttribute('title'); }
}
function refreshMelSteps() {
    const N = state.div;
    for (let l = 0; l < LAYERS; l++) {
        for (let r = 0; r < rowsInfo.length; r++) {
            if (mBtns[l][r]) for (let i = 0; i < N; i++) paintMelCell(l, r, i);
        }
    }
}
// Remplace toute la mélodie par la grille m (couche 0) : les couches supplémentaires sont vidées.
function setMelody(m) {
    state.mel = [m, emptyMel(), emptyMel()];
    syncRows(true);
    refreshMelSteps();
    save();
}
// Case de la mélodie : allumée dans la couleur de son instrument, ou éteinte.
function paintMelCell(l, r, i, btn) {
    const b = btn || (mBtns[l] && mBtns[l][r] && mBtns[l][r][i]);
    if (!b) return;
    const ins = state.mel[l][r][i], def = ins && SeqAudio.TIMBRES[ins];
    b.setAttribute('aria-pressed', def ? 'true' : 'false');
    if (def) { b.style.setProperty('--on', def.color); b.dataset.ins = ins; } else { b.style.removeProperty('--on'); delete b.dataset.ins; }
    const info = rowsInfo[r];
    b.setAttribute('aria-label', (info ? info.name + info.octave : 'Note') + (def ? ' (' + def.label + ')' : '') + (l ? ', couche ' + (l + 1) : '') + ', pas ' + (i + 1) + ' sur ' + state.div);
    b.title = def ? def.label : '';
}
// Nom du son choisi pour chaque piste de batterie : bulle d'aide sur le nom de la piste, et dans l'onglet Mixage
function paintDrumNames() {
    dRows.forEach((row, ti) => { const b = row.querySelector('.name'); if (b) b.title = drumLabel(DRUMS[ti].id, drumOf(DRUMS[ti])); });
    if (typeof renderDrumMix === 'function' && drumMixEl && drumMixEl.children.length) renderDrumMix();
}
function refreshAudible() {
    dRows.forEach((row, i) => row.classList.toggle('silent', !audible(DRUMS[i].id)));
    const dm = document.getElementById('drumMix');            // la table de mixage de la batterie suit aussi
    if (dm) dm.querySelectorAll('.drum-row').forEach(row => row.classList.toggle('silent', !audible(DRUMS[+row.dataset.t].id)));
}

/* ---------- Tête de lecture ---------- */
// Chaque piste a sa propre case « en cours » (longueurs et sens différents) ; la règle (1 e + a…) suit la mesure.
let shownIdx = [], shownTick = -1;
function nowCells(k, i) {
    if (i == null || i < 0) return [];
    if (k < DRUMS.length) return dBtns[k] && dBtns[k][i] ? [dBtns[k][i]] : [];
    return mCols[i] || [];
}
function clearNow() {
    shownIdx.forEach((i, k) => nowCells(k, i).forEach(b => b.classList.remove('now')));
    [rcsD[shownTick], rcsM[shownTick]].forEach(c => { if (c) c.classList.remove('now'); });
    shownIdx = [];
    shownTick = -1;
}
function setNow(hit) {
    const t = hit.tick % state.div;
    if (t !== shownTick) {
        [rcsD[shownTick], rcsM[shownTick]].forEach(c => { if (c) c.classList.remove('now'); });
        [rcsD[t], rcsM[t]].forEach(c => { if (c) c.classList.add('now'); });
        shownTick = t;
    }
    hit.idx.forEach((i, k) => {
        if (shownIdx[k] === i) return;
        nowCells(k, shownIdx[k]).forEach(b => b.classList.remove('now'));
        nowCells(k, i).forEach(b => b.classList.add('now'));
        shownIdx[k] = i;
    });
}
function blink(ti) {
    const l = leds[ti];
    if (!l) return;
    l.classList.remove('on');
    void l.offsetWidth;
    l.classList.add('on');
}
function flash(fired) {
    fired.forEach((on, ti) => { if (on && ti < DRUMS.length) blink(ti); });
}
// Pastilles de l'onglet Mixage : la même animation que celles de la grille (pistes de batterie et instruments de la mélodie)
function blinkEl(l) {
    if (!l) return;
    l.classList.remove('on');
    void l.offsetWidth;
    l.classList.add('on');
}
function flashMix(fired, ins) {
    const dm = $('drumMix'), im = $('insMix');
    if (dm && dm.offsetParent) fired.forEach((on, ti) => { if (on && ti < DRUMS.length) blinkEl(dm.querySelector('.drum-row[data-t="' + ti + '"] .dot')); });
    if (im && im.offsetParent && ins) ins.forEach(k => blinkEl(im.querySelector('.ins-row[data-ins="' + k + '"] .dot')));
}
function auditionDrum(ti, lv) {
    if (!SeqAudio.init()) return;
    const drum = drumOf(DRUMS[ti]);
    SeqAudio.playDrum(DRUMS[ti].id, drum, SeqAudio.now() + 0.01, 0.9 * (LV_GAIN[lv] || 1) * drumTrim(drum));
    blink(ti);
    const dm = $('drumMix');
    if (dm) blinkEl(dm.querySelector('.drum-row[data-t="' + ti + '"] .dot'));
}
function auditionNote(r, ins) {
    if (!SeqAudio.init() || !rowsInfo[r]) return;
    const k = ins || state.timbre;
    SeqAudio.playNote(clamp(rowsInfo[r].midi + 12 * (state.insOct[k] || 0), 21, 108), SeqAudio.now() + 0.01, 0.6, 0.9, null, k, insGain(k));
}

/* ---------- Affichage des réglages ---------- */
const fmtVal = v => String(v);
function paintRange(input) {
    const min = +input.min, max = +input.max;
    input.style.setProperty('--sl-p', String((+input.value - min) / (max - min)));
}

function renderTempo() {
    $('bpm').value = state.bpm;
    $('bpmBig').value = state.bpm;
    $('tempo').value = state.bpm;
    paintRange($('tempo'));
    if (document.activeElement !== $('ltFixed')) $('ltFixed').value = state.bpm;
    paintRange($('ltFixed'));
    renderLiveTempo();
}
// Tempo joué (variateurs du direct) : affiché en haut du bloc « Tempo en direct », et dans l'en-tête s'il diffère
function renderLiveTempo() {
    const e = Math.round(effBpm()), diff = e !== state.bpm;
    $('ltNow').textContent = e;
    $('ltBase').textContent = diff ? ' · morceau : ' + state.bpm : '';
    $('ltNow').parentElement.classList.toggle('moved', diff);
    $('ltReset').hidden = !diff;                    // « Revenir au tempo du morceau » : visible dès que les deux tempos diffèrent
    $('hdrTempoReset').hidden = !diff;
    $('bpm').parentElement.classList.toggle('live-moved', diff);
    $('bpm').parentElement.title = diff ? 'Tempo joué en direct : ' + e + ' BPM' : '';
    const r = live.rate;
    $('ltRateOut').textContent = (r > 0 ? '+' : r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ',') + ' BPM / mesure';
}
function renderSwing() {
    const tri = state.div === 12;
    $('swing').value = state.swing;
    paintRange($('swing'));
    $('swing').disabled = tri;
    $('swingBadge').textContent = tri ? '—' : state.swing + ' %';
    $('swingBlock').classList.toggle('off', tri);
    $('swingHint').hidden = !tri;
}
function renderDiv() {
    $('seg').querySelectorAll('button').forEach(b => {
        const on = +b.dataset.div === state.div;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('divBadge').textContent = state.div + ' pas';
    renderSwing();
}
function renderPreset() {
    $('preset').value = state.preset;
    const label = PRESETS[state.style].label;
    $('styleBadge').textContent = label;
    $('drumGen').title = 'Autre proposition de batterie dans le style : ' + label;
    $('melGen').title = 'Autre phrase dans le style : ' + label + ' (tient compte de la batterie posée)';
}
function renderVolumes() {
    $('volDrums').value = state.drumVol;
    $('volMel').value = state.melVol;
    $('volDrumsOut').textContent = fmtVal(state.drumVol);
    $('volMelOut').textContent = fmtVal(state.melVol);
    paintRange($('volDrums'));
    paintRange($('volMel'));
}
function renderTie() {
    $('tieWrap').checked = state.tie;
    $('tieWrap').disabled = state.same === 'repeat';
    $('sameMode').querySelectorAll('button').forEach(b => {
        const on = b.dataset.v === state.same;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}
function renderHum() {
    $('humT').value = state.hum.t;
    $('humV').value = state.hum.v;
    $('humTOut').textContent = fmtVal(state.hum.t);
    $('humVOut').textContent = fmtVal(state.hum.v);
    paintRange($('humT'));
    paintRange($('humV'));
}
function renderMelodyControls() {
    $('selRoot').value = state.root;
    $('selScale').value = state.scale;
    renderInstruments();
    $('selOct').value = String(state.octave);
    $('selRange').value = String(state.range);
    $('rootBadge').textContent = Theory.rootLabel(state.root);
    $('scaleBadge').textContent = Theory.scaleById(state.scale).name;
}
function updatePlayUI() {
    $('playLabel').textContent = playing ? 'Arrêter' : 'Jouer';
    $('icoPlay').hidden = playing;
    $('icoStop').hidden = !playing;
    $('play').classList.toggle('is-playing', playing);
    const fp = $('fsPlay');
    fp.classList.toggle('is-playing', playing);
    fp.querySelector('.i-play').hidden = playing;
    fp.querySelector('.i-stop').hidden = !playing;
    SeqTable.renderPlay(playing);
}
function renderAll() {
    renderTempo();
    renderDiv();
    renderPreset();
    renderVolumes();
    renderDrumMix();
    renderHum();
    renderTie();
    renderMelodyControls();
    renderPatterns();
}

/* ---------- Actions ---------- */
function setBpm(v) {
    state.bpm = clamp(Math.round(+v || state.bpm), 40, 220);
    renderTempo();
    save();
}

// Que fait un clic sur la case (g, r, i), couche l ? Batterie : allumée / éteinte. Mélodie, selon le geste :
//   « paint »    : pose l'instrument choisi (sur une couche libre, sous la note déjà là, s'il y en a une d'un autre instrument)
//   « erase »    : retire l'instrument choisi de ce degré et de ce pas (c'est le cas si on clique là où il est déjà)
//   « replace »  : (Alt + clic) remplace la case cliquée par l'instrument choisi
//   « eraseAny » : (Maj + clic) efface la case cliquée, quel que soit son instrument
function nextVal(g, r, i, l, e) {
    if (g === 'd') {
        const cur = state.pat[DRUMS[r].id][i];
        if (accMode) return (cur + 1) % 4;                 // mode « Accents » : éteint → normal → accent → fantôme → éteint
        if (e && e.altKey && cur) return cur % 3 + 1;      // Alt + clic sur un pas allumé : normal → accent → fantôme
        return cur ? 0 : 1;
    }
    if (e && e.shiftKey) return 'eraseAny';
    if (e && e.altKey) return 'replace';
    return stackHas(r, i, state.timbre) ? 'erase' : 'paint';
}

// Applique un geste de mélodie ; renvoie vrai si quelque chose a changé.
function applyMel(mode, l, r, i) {
    const ins = state.timbre, M = state.mel;
    if (mode === 'eraseAny') {
        if (!M[l][r][i]) return false;
        M[l][r][i] = 0;
    } else if (mode === 'erase') {
        const k = M.findIndex(grid => grid[r][i] === ins);
        if (k < 0) return false;
        M[k][r][i] = 0;
    } else if (mode === 'replace') {
        if (M[l][r][i] === ins) return false;
        M.forEach(grid => { if (grid[r][i] === ins) grid[r][i] = 0; });
        M[l][r][i] = ins;
    } else {
        if (stackHas(r, i, ins)) return false;
        let t = l;
        if (M[l][r][i]) { const f = M.findIndex(grid => !grid[r][i]); if (f >= 0) t = f; }      // case prise : couche libre (sinon, on remplace)
        M[t][r][i] = ins;
    }
    return true;
}

function apply(g, r, i, v, l) {
    if (g === 'd') {
        const val = clamp(v | 0, 0, 3), id = DRUMS[r].id;
        if (state.pat[id][i] === val) return;
        state.pat[id][i] = val;
        paintLevel(dBtns[r][i], val);
        if (state.preset) { state.preset = ''; renderPreset(); }
        if (val && !playing) auditionDrum(r, val);
    } else {
        if (!applyMel(v, l || 0, r, i)) return;
        for (let q = 0; q < LAYERS; q++) paintMelCell(q, r, i);
        syncRows(false);
        if ((v === 'paint' || v === 'replace') && !playing) auditionNote(r, state.timbre);
    }
    save();
}

function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    state.pat = mkPat(p.map);
    state.bpm = p.bpm;
    state.swing = p.swing;
    state.preset = key;
    state.style = key;
    DRUMS.forEach(dr => { state.ext[dr.id] = {}; state.len[dr.id] = 0; state.dir[dr.id] = 'fwd'; state.off[dr.id] = 0; });
    const changed = state.div !== p.div;
    state.div = p.div;
    if (changed) {
        queue.length = 0;
        buildAll();
    } else {
        refreshDrumSteps();
    }
    decorate();
    renderInsp();
    renderAll();
    save();
}

function drumProb(id, i, g) {
    const beat = i % g === 0, strong = i % (2 * g) === 0, back = i % (2 * g) === g;
    const mid = g % 2 === 0 && i % g === g / 2;
    switch (id) {
        case 'kick':  return strong ? 0.92 : beat ? 0.35 : 0.1;
        case 'snare': return back ? 0.92 : beat ? 0.05 : 0.07;
        case 'rim':   return back ? 0.12 : 0.07;
        case 'hat':   return beat ? 0.85 : mid ? 0.7 : 0.3;
        case 'ohat':  return mid ? 0.16 : 0.03;
        case 'ride':  return 0.04;
        case 'bell':  return 0.1;
        case 'tom':   return 0.06;
        default:      return 0.09;
    }
}
function randomDrums() {
    const N = state.div, g = N / 4;
    DRUMS.forEach(dr => {
        const a = Array(MAXSTEPS).fill(0);
        for (let i = 0; i < N; i++) a[i] = Math.random() < Math.min(0.97, drumProb(dr.id, i, g) * densF('d')) ? 1 : 0;
        state.pat[dr.id] = a;
    });
    state.preset = '';
    refreshDrumSteps();
    renderPreset();
    save();
}
function clearDrums() {
    DRUMS.forEach(dr => { state.pat[dr.id] = Array(MAXSTEPS).fill(0); state.ext[dr.id] = {}; });
    state.preset = '';
    refreshDrumSteps();
    decorate();
    renderInsp();
    renderPreset();
    save();
}

// « Générer » : phrase dans l'esprit du dernier style de batterie choisi (voir `feel` dans PRESETS). Une note est tirée à chaque pas selon sa place dans la mesure (temps, contretemps, autres) et selon la batterie :
// les pas où jouent la grosse caisse, la caisse claire ou un instrument rythmique (rim, claves, cloche, tom) sont favorisés.
// La hauteur marche de proche en proche sur les lignes de la gamme (notes d'accord favorisées, saut limité), une note peut être
// tenue, et le motif peut être répété sur la mesure. L'instrument est celui de la palette.
function generateMelody() {
    setMelody(stylePhrase());
}
// Phrase dans le style (grille degré × pas, instrument de la palette). `around` (facultatif) : la mélodie déjà en place, dont on
// tient compte pour « Ajouter » : on évite un peu les cases déjà prises (pas d'unisson collé à l'autre instrument) et on
// joue un peu moins là où l'autre instrument joue déjà, pour que les deux se répondent.
function stylePhrase(around) {
    const N = state.div, g = N / 4, R = rowsInfo.length, n = Theory.scaleById(state.scale).tokens.length;
    const fm = densF('m');                   // densité choisie (onglet Rythme)
    const taken = (r, i) => !!around && around.some(grid => grid[r][i] && grid[r][i] !== state.timbre);
    const busy = i => !!around && around.some(grid => grid.some(row => row[i] && row[i] !== state.timbre));
    const feel = Object.assign({}, DEFAULT_FEEL, (PRESETS[state.style] || {}).feel);
    const M = feel.rep ? Math.min(N, feel.rep * g) : N;
    const m = emptyMel();
    const hit = i => {
        const P = state.pat, on = id => P[id] && P[id][i];
        return Math.max(on('kick') ? 1 : 0, on('snare') ? 0.7 : 0, (on('rim') || on('clave') || on('bell')) ? 0.55 : 0, on('tom') ? 0.4 : 0);
    };
    // notes d'accord : fondamentale, tierce (mineure ou majeure) et quinte, quelle que soit la gamme
    const chordRow = r => [0, 3, 4, 7].indexOf((rowsInfo[r].midi - rowsInfo[0].midi) % 12) !== -1;
    let prev = clamp(Math.round((R - 1) / (2 * n)) * n, 0, R - 1), dir = 0;
    for (let i = 0; i < M; i++) {
        const k = i % g;
        const base = i === 0 ? feel.first : k === 0 ? feel.beat : (g === 2 || k === 2) ? feel.off : feel.weak;
        if (Math.random() >= clamp((base * feel.dens + feel.lock * hit(i)) * fm, 0, 0.97) * (busy(i) ? 0.75 : 1)) continue;
        const cand = [];
        for (let d = -feel.leap; d <= feel.leap; d++) {
            const r = prev + d;
            if (r < 0 || r >= R) continue;
            let w = chordRow(r) ? feel.chord * (k === 0 ? 1.5 : 1) : 1;
            if (d === 0) w *= feel.again;
            else {
                w /= 1 + 0.6 * (Math.abs(d) - 1);
                if (dir && Math.sign(d) === dir) w *= feel.run;
            }
            if (taken(r, i)) w *= 0.25;
            cand.push({ r, w });
        }
        let x = Math.random() * cand.reduce((t, c) => t + c.w, 0), pick = cand[0].r;
        for (const c of cand) { x -= c.w; if (x <= 0) { pick = c.r; break; } }
        dir = pick > prev ? 1 : pick < prev ? -1 : dir;
        prev = pick;
        m[pick][i] = state.timbre;
        if (i + 1 < M && Math.random() < feel.tie / Math.sqrt(fm)) { m[pick][i + 1] = state.timbre; i++; }     // note tenue (moins souvent quand c'est dense)
    }
    if (M < N) m.forEach(row => { for (let i = M; i < N; i++) row[i] = row[i % M]; });          // motif répété
    return m;
}
// « Ajouter » : une phrase dans le style pour l'instrument de la palette, posée par-dessus la mélodie en place. Les autres
// instruments ne bougent pas ; si l'instrument choisi était déjà dans la grille, ses anciennes notes sont remplacées par
// la nouvelle phrase (un nouveau clic en propose une autre). Une note qui tomberait sur une case déjà pleine (3 instruments
// sur le même degré au même pas) est laissée de côté.
function addMelody() {
    const ins = state.timbre, M = state.mel;
    M.forEach(grid => grid.forEach(row => { for (let i = 0; i < MAXSTEPS; i++) if (row[i] === ins) row[i] = 0; }));
    const m = stylePhrase(M);
    for (let r = 0; r < m.length; r++) {
        for (let i = 0; i < state.div; i++) {
            if (!m[r][i]) continue;
            const l = M.findIndex(grid => !grid[r][i]);
            if (l >= 0) M[l][r][i] = ins;
        }
    }
    if (state.div < MAXSTEPS) M.forEach(grid => grid.forEach(row => { for (let i = state.div; i < MAXSTEPS; i++) if (row[i] === ins) row[i] = 0; }));
    syncRows(true);           // range les couches (une ligne par instrument) et affiche les lignes ouvertes
    refreshMelSteps();
    renderFoldIns();
    save();
}
// « Au hasard » : phrase libre, indépendante du style : marche sur les lignes de la gamme (de proche en proche), plutôt sur les
// temps, avec des silences. Toutes les cases prennent l'instrument de la palette.
function randomMelody() {
    const N = state.div, g = N / 4, R = rowsInfo.length, n = Theory.scaleById(state.scale).tokens.length;
    const m = emptyMel();
    let prev = Math.floor(R / 2);
    for (let i = 0; i < N; i++) {
        if (Math.random() > Math.min(0.97, (i % g === 0 ? 0.78 : 0.36) * densF('m'))) continue;
        const cand = [];
        for (let d = -2; d <= 2; d++) {
            const r = prev + d;
            if (r < 0 || r >= R) continue;
            const w = ([0, 2, 4].indexOf(r % n) !== -1 ? 2 : 1) - (d === 0 ? 0.5 : 0);
            cand.push({ r, w });
        }
        let x = Math.random() * cand.reduce((s, c) => s + c.w, 0), pick = cand[0].r;
        for (const c of cand) { x -= c.w; if (x <= 0) { pick = c.r; break; } }
        m[pick][i] = state.timbre;
        prev = pick;
    }
    setMelody(m);
}

// « Générer » (batterie) : une autre proposition dans le dernier style choisi. On part du rythme du style, dont on garde
// l'ossature (grosse caisse sur le 1, caisse claire sur les contretemps, claves intactes), puis on varie : coups retirés
// ou ajoutés près de ceux du style (reprises de grosse caisse, doubles-croches de charleston, notes fantômes), et parfois
// un petit roulement sur le dernier temps. Les pistes absentes du style restent vides. Le style règle aussi la subdivision.
const GEN = {         // keep : chance de garder un coup du style · near / far : chance d'en ajouter à côté d'un coup du style / ailleurs
    kick:  { keep: 0.85, near: 0.12, far: 0.03 },
    snare: { keep: 1,    near: 0.03, far: 0.02 },
    rim:   { keep: 0.9,  near: 0.06, far: 0.03 },
    hat:   { keep: 0.92, near: 0.1,  far: 0.06 },
    ohat:  { keep: 0.8,  near: 0.04, far: 0.04 },
    ride:  { keep: 0.95, near: 0.05, far: 0.02 },
    bell:  { keep: 0.95, near: 0.03, far: 0.02 },
    tom:   { keep: 0.85, near: 0.06, far: 0.03 },
    clave: { keep: 1,    near: 0,    far: 0 }
};
function generateDrums() {
    const style = PRESETS[state.style] || PRESETS.rock;
    if (state.div !== style.div) {
        state.div = style.div;
        queue.length = 0;
        buildAll();
        renderDiv();
    }
    const N = state.div, g = N / 4, fd = densF('d');
    // densité choisie : en dessous du style, on garde moins de coups du style (l'ossature reste) ; au-dessus, on en ajoute plus
    const keepOf = cfg => fd < 1 ? cfg.keep * Math.pow(fd, 0.6) : cfg.keep;
    const addOf = p => Math.min(0.9, p * fd + (fd > 1 ? 0.04 * (fd - 1) : 0));
    DRUMS.forEach(dr => {
        const a = Array(MAXSTEPS).fill(0), steps = (style.map[dr.id] || []).filter(i => i < N), cfg = GEN[dr.id];
        if (steps.length) {
            const base = Array(N).fill(0), snareBase = i => (style.map.snare || []).indexOf(i) !== -1;
            steps.forEach(i => { base[i] = 1; });
            for (let i = 0; i < N; i++) {
                if (base[i]) {
                    const backbone = (dr.id === 'kick' && i === 0) || (dr.id === 'snare' && i % (2 * g) === g);
                    a[i] = (backbone || Math.random() < keepOf(cfg)) ? 1 : 0;
                } else {
                    const near = base[(i + N - 1) % N] || base[(i + 1) % N];
                    if (dr.id === 'kick' && snareBase(i)) continue;          // pas de grosse caisse sur la caisse claire
                    if (Math.random() < addOf(near ? cfg.near : cfg.far)) a[i] = 1;
                }
            }
        }
        state.pat[dr.id] = a;
    });
    const fillLane = style.map.tom ? 'tom' : style.map.snare ? 'snare' : null;      // roulement sur le dernier temps
    if (fillLane && Math.random() < Math.min(0.9, 0.4 * fd)) {
        for (let i = N - g + 1; i < N; i++) if (Math.random() < 0.45) state.pat[fillLane][i] = 1;
    }
    state.preset = state.style;
    refreshDrumSteps();
    renderPreset();
    renderInsp();
    save();
}

function clearMelody() {
    state.mel = emptyMelLayers();
    syncRows(true);
    state.ext[MEL] = {};
    decorate();
    renderInsp();
    refreshMelSteps();
    save();
}

function rebuildMelody() {
    refreshRows();
    buildMelody();
    clearNow();
    renderMelodyControls();
    renderInsp();
    save();
}

/* ---------- Réglages de pas et de piste ---------- */
const laneIdx = id => LANES.indexOf(id);                          // 0..8 : batterie, 9 : mélodie
const laneName = id => id === MEL ? 'Mélodie' : DRUMS[laneIdx(id)].name;
const laneOfBtn = b => b.dataset.g === 'd' ? DRUMS[+b.dataset.r].id : MEL;
const hasMod = e => !!(e && (e.cond || e.rat || e.vol != null || e.flt != null || e.pan || e.rev || e.oct));

function stepCells(id, i) {
    if (id === MEL) return mCols[i] || [];
    const k = laneIdx(id);
    return dBtns[k] && dBtns[k][i] ? [dBtns[k][i]] : [];
}
// Probabilité = transparence du pas allumé ; coin marqué = condition, répétitions ou verrous.
function paintStep(id, i) {
    const e = stepExt(id, i);
    stepCells(id, i).forEach(b => {
        if (e && e.prob != null) b.style.setProperty('--pa', (0.32 + 0.68 * e.prob / 100).toFixed(2));
        else b.style.removeProperty('--pa');
        if (hasMod(e)) b.dataset.mod = '1'; else delete b.dataset.mod;
    });
}
function paintLen() {
    const N = state.div;
    LANES.forEach(id => {
        const L = effLen(id), custom = L !== N || state.dir[id] !== 'fwd' || !!state.off[id];
        const chip = id === MEL ? $('melLane') : chips[laneIdx(id)];
        if (chip) {
            chip.textContent = (id === MEL ? 'Boucle ' + L + ' ' : L) + dirSym(state.dir[id]);
            chip.classList.toggle('custom', custom);
            chip.title = 'Boucle de ' + L + ' pas, sens : ' + DIRS.find(d => d[0] === state.dir[id])[2].toLowerCase() + ' — régler la longueur et le sens';
            chip.setAttribute('aria-label', laneName(id) + ' : boucle de ' + L + ' pas. Régler la boucle.');
        }
        for (let i = 0; i < N; i++) stepCells(id, i).forEach(b => b.classList.toggle('beyond', i >= L));
    });
}
function paintSel() {
    mainEl.querySelectorAll('.step.sel').forEach(b => b.classList.remove('sel'));
    chips.forEach(c => c.classList.remove('open'));
    $('melLane').classList.remove('open');
    if (!sel) return;
    if (sel.step != null && sel.step < state.div) stepCells(sel.lane, sel.step).forEach(b => b.classList.add('sel'));
    const c = sel.lane === MEL ? $('melLane') : chips[laneIdx(sel.lane)];
    if (c && sel.step == null) c.classList.add('open');
}
// Remet à jour tout l'aspect lié aux réglages (après une reconstruction de grille, un rythme prêt, etc.)
function decorate() {
    LANES.forEach(id => { for (let i = 0; i < state.div; i++) paintStep(id, i); });
    paintLen();
    paintSel();
}

const insp = $('insp');
const SLIDERS = { prob: ['iProb', 100], vol: ['iVol', 100], flt: ['iFlt', 100], pan: ['iPan', 0], rev: ['iRev', 0] };
function fmtExt(k, v) {
    if (k === 'flt') return v >= 100 ? 'ouvert' : v + ' %';
    if (k === 'pan') return v === 0 ? 'centre' : (v < 0 ? 'G ' : 'D ') + Math.abs(v);
    return v + ' %';
}
function setSeg(host, val) {
    host.querySelectorAll('button').forEach(b => {
        const on = b.dataset.v === String(val);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}
function renderInsp() {
    if (!sel) return;
    const id = sel.lane, isMel = id === MEL;
    if (sel.step != null && sel.step >= state.div) { sel.step = null; paintSel(); }
    const st = sel.step;
    $('inspTitle').textContent = laneName(id) + (st != null ? ' · pas ' + (st + 1) : ' · boucle');
    $('inspStep').hidden = st == null;
    $('iOctBlock').hidden = !isMel;
    $('iMelHint').hidden = !isMel;
    $('iLvBlock').hidden = isMel;
    if (st != null) {
        if (!isMel) setSeg($('iLv'), state.pat[id][st] || 0);
        const e = stepExt(id, st) || {};
        Object.keys(SLIDERS).forEach(k => {
            const inp = $(SLIDERS[k][0]), v = e[k] != null ? e[k] : SLIDERS[k][1];
            inp.value = v;
            paintRange(inp);
            $(SLIDERS[k][0] + 'Out').textContent = fmtExt(k, v);
        });
        $('iCond').value = e.cond || '';
        $('iInv').checked = !!e.inv;
        $('iInv').disabled = !e.cond;
        setSeg($('iRat'), e.rat || 1);
        setSeg($('iOct'), e.oct || 0);
    }
    $('iSndBlock').hidden = isMel;
    if (!isMel) {
        const selEl = $('iSnd'), list = DRUM_SOUNDS[id] || [];
        if (selEl.dataset.lane !== id) {
            selEl.textContent = '';
            list.forEach(([v, label]) => { const o = el('option', null, label); o.value = v; selEl.append(o); });
            selEl.dataset.lane = id;
        }
        selEl.value = drumOf(DRUMS[laneIdx(id)]);
    }
    $('iLen').value = effLen(id);
    $('iLen').max = state.div;
    setSeg($('iDir'), state.dir[id]);
    $('iOff').value = state.off[id] || 0;
    paintRange($('iOff'));
    $('iOffOut').textContent = fmtOff(state.off[id] || 0);
}
function openInspector(id, step) {
    sel = { lane: id, step };
    insp.hidden = false;
    document.body.classList.add('insp-open');
    paintSel();
    renderInsp();
    // Téléphone : le panneau couvre le bas de l'écran ; on remonte le pas choisi pour qu'il reste visible
    if (window.innerWidth < 1024 && step != null) {
        const c = stepCells(id, step)[0];
        if (c) {
            const r = c.getBoundingClientRect();
            if (r.top < 70 || r.top > window.innerHeight * 0.36) window.scrollBy({ top: r.top - 130, behavior: 'smooth' });
        }
    }
}
function closeInspector() {
    sel = null;
    insp.hidden = true;
    document.body.classList.remove('insp-open');
    paintSel();
}
function setAccMode(v) {
    accMode = v;
    mainEl.classList.toggle('accenting', v);
    $('accMode').setAttribute('aria-pressed', v ? 'true' : 'false');
    $('accHint').hidden = !v;
    if (v) setEditing(false);
}
function setEditing(v) {
    if (v && accMode) setAccMode(false);
    editing = v;
    mainEl.classList.toggle('editing', v);
    ['editDrums', 'editMel'].forEach(id => $(id).setAttribute('aria-pressed', v ? 'true' : 'false'));
}

function setExt(k, val) {
    if (!sel || sel.step == null) return;
    const id = sel.lane, i = sel.step, bag = state.ext[id];
    const e = bag[i] || (bag[i] = {});
    const sp = EXT_SPEC[k];
    const isDef = sp ? val === sp[2] : (k === 'cond' || k === 'inv') ? !val : k === 'rat' ? val === 1 : val === 0;
    if (isDef) delete e[k]; else e[k] = val;
    if (k === 'cond' && !val) delete e.inv;
    if (!Object.keys(e).length) delete bag[i];
    paintStep(id, i);
    renderInsp();
    save();
}
// Faire tourner les pas de la piste d'un cran dans sa boucle (les réglages de pas suivent)
function rotateLane(dir) {
    if (!sel) return;
    const id = sel.lane, L = effLen(id);
    if (L < 2) return;
    const rot = a => { const c = a.slice(0, L); for (let i = 0; i < L; i++) a[(i + dir + L) % L] = c[i]; };
    if (id === MEL) state.mel.forEach(grid => grid.forEach(rot)); else rot(state.pat[id]);
    const bag = state.ext[id], nb = {};
    Object.keys(bag).forEach(k => { const i = +k; nb[i < L ? (i + dir + L) % L : i] = bag[k]; });
    state.ext[id] = nb;
    if (id === MEL) refreshMelSteps(); else { state.preset = ''; renderPreset(); refreshDrumSteps(); }
    decorate();
    renderInsp();
    save();
}
function clearLane() {
    if (!sel) return;
    const id = sel.lane;
    if (id === MEL) { clearMelody(); return; }
    state.pat[id] = Array(MAXSTEPS).fill(0);
    state.ext[id] = {};
    state.preset = '';
    renderPreset();
    refreshDrumSteps();
    decorate();
    renderInsp();
    save();
}
// Un petit message passager (même pastille que l'état du chargement des sons)
let toastT = 0;
function toast(text) {
    const chip = $('audioStatus');
    chip.textContent = text;
    chip.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { chip.hidden = true; chip.textContent = ''; }, 2600);
}
// Monter ou descendre toute la mélodie d'un degré de la gamme (une ligne de la grille), couches comprises
function shiftMelody(dir) {
    const R = rowsInfo.length;
    const blocked = state.mel.some(grid => grid[dir > 0 ? R - 1 : 0].some(Boolean));
    if (blocked) { toast(dir > 0 ? 'Une note est déjà tout en haut de la grille.' : 'Une note est déjà tout en bas de la grille.'); return; }
    state.mel = state.mel.map(grid => {
        const g = grid.map(row => row.slice());
        for (let r = 0; r < R; r++) g[r] = Array(MAXSTEPS).fill(0);
        for (let r = 0; r < R; r++) if (r + dir >= 0 && r + dir < R) g[r + dir] = grid[r].slice();
        return g;
    });
    buildMelody();
    renderInsp();
    save();
}
const fmtOff = v => v === 0 ? '0 %' : (v > 0 ? '+' : '−') + Math.abs(v) + ' %';
// Force du coup (pas de batterie choisi dans le panneau) : 3 fantôme, 1 normal, 2 accent ; allume le pas s'il était éteint
function setLevel(v) {
    if (!sel || sel.step == null || sel.lane === MEL) return;
    state.pat[sel.lane][sel.step] = v;
    paintLevel(dBtns[laneIdx(sel.lane)][sel.step], v);
    if (state.preset) { state.preset = ''; renderPreset(); }
    renderInsp();
    save();
}
function setOff(v) {
    if (!sel) return;
    state.off[sel.lane] = clamp(Math.round(+v) || 0, -SHIFT_MAX, SHIFT_MAX);
    paintLen();
    renderInsp();
    save();
}
function setLen(v) {
    if (!sel) return;
    const n = clamp(Math.round(+v) || 1, 1, state.div);
    state.len[sel.lane] = n === state.div ? 0 : n;
    paintLen();
    renderInsp();
    save();
}
function setDir(v) {
    if (!sel || !DIRS.some(d => d[0] === v)) return;
    state.dir[sel.lane] = v;
    paintLen();
    renderInsp();
    save();
}

insp.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k;
    if (!k || !sel) return;
    if (t.type === 'range') setExt(k, +t.value);
    else if (k === 'cond') setExt('cond', t.value);
    else if (k === 'inv') setExt('inv', t.checked);
});
$('iLen').addEventListener('change', () => setLen($('iLen').value));
// Son de la piste de batterie choisie : on l'entend aussitôt
function setDrumSound(v) {
    if (!sel || sel.lane === MEL) return;
    const ti = laneIdx(sel.lane), dr = DRUMS[ti];
    if (!(DRUM_SOUNDS[dr.id] || []).some(x => x[0] === v)) return;
    if (v === dr.drum) delete state.dsnd[dr.id]; else state.dsnd[dr.id] = v;
    paintDrumNames();
    auditionDrum(ti);
    save();
}
$('iSnd').addEventListener('change', () => setDrumSound($('iSnd').value));
$('iOff').addEventListener('input', () => setOff($('iOff').value));
$('iRotL').addEventListener('click', () => rotateLane(-1));
$('iRotR').addEventListener('click', () => rotateLane(1));
$('iClearLane').addEventListener('click', clearLane);
$('melUp').addEventListener('click', () => shiftMelody(1));
$('melDown').addEventListener('click', () => shiftMelody(-1));
$('tieWrap').addEventListener('change', () => { state.tie = $('tieWrap').checked; save(); });
$('sameMode').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === state.same) return;
    state.same = b.dataset.v;
    renderTie();
    save();
});
$('clickOn').checked = clickOn;
$('countIn').checked = countIn;
function saveClick() { try { localStorage.setItem(CLICK_KEY, JSON.stringify({ on: clickOn, count: countIn })); } catch (e) { /* ignoré */ } }
$('clickOn').addEventListener('change', () => { clickOn = $('clickOn').checked; saveClick(); });
$('countIn').addEventListener('change', () => { countIn = $('countIn').checked; saveClick(); });
insp.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !sel) return;
    if (b.id === 'inspClose') { closeInspector(); return; }
    if (b.id === 'iLenDown') { setLen(effLen(sel.lane) - 1); return; }
    if (b.id === 'iLenUp') { setLen(effLen(sel.lane) + 1); return; }
    if (b.id === 'iResetStep') {
        if (sel.step != null) { delete state.ext[sel.lane][sel.step]; paintStep(sel.lane, sel.step); renderInsp(); save(); }
        return;
    }
    if (b.id === 'iSndPlay') { if (sel.lane !== MEL) auditionDrum(laneIdx(sel.lane)); return; }
    if (b.id === 'iResetLane') { state.len[sel.lane] = 0; state.dir[sel.lane] = 'fwd'; state.off[sel.lane] = 0; paintLen(); renderInsp(); save(); return; }
    const k = b.dataset.k, v = b.dataset.v;
    if (k === 'lv') setLevel(+v);
    else if (k === 'rat' || k === 'oct') setExt(k, +v);
    else if (k === 'dir') setDir(v);
});

/* ---------- Construction des menus et des boutons ---------- */
(function buildControls() {
    const seg = $('seg');
    DIVS.forEach(d => {
        const b = el('button', null, d[1]);
        b.type = 'button';
        b.dataset.div = d[0];
        b.title = d[3] + ' : ' + d[2];
        seg.append(b);
    });

    const pre = $('preset');
    const custom = el('option', null, 'Personnalisé');
    custom.value = '';
    pre.append(custom);
    Object.keys(PRESETS).forEach(k => {
        const o = el('option', null, PRESETS[k].label);
        o.value = k;
        pre.append(o);
    });

    Theory.ROOTS.forEach(k => {
        const o = el('option', null, Theory.rootLabel(k));
        o.value = k;
        $('selRoot').append(o);
    });
    let group = null, og = null;
    Theory.SCALES.forEach(sc => {
        if (sc.group !== group) { group = sc.group; og = document.createElement('optgroup'); og.label = group; $('selScale').append(og); }
        const o = el('option', null, sc.name);
        o.value = sc.id;
        og.append(o);
    });
    [2, 3, 4, 5].forEach(n => {
        const o = el('option', null, 'Octave ' + n);
        o.value = String(n);
        $('selOct').append(o);
    });
    [[1, '1 octave'], [2, '2 octaves']].forEach(r => {
        const o = el('option', null, r[1]);
        o.value = String(r[0]);
        $('selRange').append(o);
    });
})();

/* ---------- Événements ---------- */
$('play').addEventListener('click', toggle);

$('bpm').addEventListener('change', () => setBpm($('bpm').value));
$('bpmBig').addEventListener('change', () => setBpm($('bpmBig').value));
[$('bpm'), $('bpmBig')].forEach(inp => inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); }));
$('tempo').addEventListener('input', () => setBpm($('tempo').value));

function holdRepeat(btn, delta) {
    let to = 0, iv = 0;
    const halt = () => { clearTimeout(to); clearInterval(iv); };
    btn.addEventListener('pointerdown', () => {
        setBpm(state.bpm + delta);
        to = setTimeout(() => { iv = setInterval(() => setBpm(state.bpm + delta), 70); }, 380);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, halt));
    btn.addEventListener('click', e => { if (e.detail === 0) setBpm(state.bpm + delta); });
}
holdRepeat($('bpmDown'), -1);
holdRepeat($('bpmUp'), 1);

let taps = [];
function tap() {
    const n = performance.now();
    if (taps.length && n - taps[taps.length - 1] > 2000) taps = [];
    taps.push(n);
    if (taps.length > 6) taps.shift();
    if (taps.length >= 2) setBpm(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
}
$('tap').addEventListener('pointerdown', tap);
$('tap').addEventListener('click', e => { if (e.detail === 0) tap(); });

$('swing').addEventListener('input', () => {
    state.swing = clamp(Math.round(+$('swing').value || 0), 0, 100);
    renderSwing();
    save();
});

$('seg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = +b.dataset.div;
    if (d === state.div) return;
    state.div = d;
    queue.length = 0;
    buildAll();
    renderDiv();
    renderInsp();
    save();
});

// Densité des générations
function renderDens() {
    [['denD', 'd'], ['denM', 'm']].forEach(([id, k]) => {
        $(id).value = dens[k];
        $(id + 'Out').textContent = densLabel(dens[k]);
        paintRange($(id));
    });
}
[['denD', 'd'], ['denM', 'm']].forEach(([id, k]) => $(id).addEventListener('input', () => {
    dens[k] = clamp(+$(id).value, 0, 100);
    renderDens();
    try { localStorage.setItem(DENS_KEY, JSON.stringify(dens)); } catch (e) { /* ignoré */ }
}));
$('denD').addEventListener('dblclick', () => { dens.d = 50; renderDens(); try { localStorage.setItem(DENS_KEY, JSON.stringify(dens)); } catch (e) { /* ignoré */ } });
$('denM').addEventListener('dblclick', () => { dens.m = 50; renderDens(); try { localStorage.setItem(DENS_KEY, JSON.stringify(dens)); } catch (e) { /* ignoré */ } });
renderDens();
[['humT', 't'], ['humV', 'v']].forEach(([id, k]) => $(id).addEventListener('input', () => {
    state.hum[k] = clamp(Math.round(+$(id).value) || 0, 0, 100);
    renderHum();
    save();
}));
$('accMode').addEventListener('click', () => setAccMode(!accMode));

$('volDrums').addEventListener('input', () => {
    state.drumVol = +$('volDrums').value;
    SeqAudio.setDrumVolume(state.drumVol / 100);
    renderVolumes();
    save();
});
$('volMel').addEventListener('input', () => {
    state.melVol = +$('volMel').value;
    SeqAudio.setMelodyVolume(state.melVol / 100);
    renderVolumes();
    save();
});

$('asideToggle').addEventListener('click', () => {
    const open = $('aside').classList.toggle('open');
    $('asideToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
});

// Texte d'aide du bas de page : replié derrière un petit bouton à icône ; l'état est gardé d'une visite à l'autre.
(function () {
    const KEY = 'sequenceur-pas-a-pas-aide-v1', btn = $('helpToggle'), body = $('helpBody');
    function set(open, remember) {
        body.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        const label = open ? 'Masquer l\'aide' : 'Afficher l\'aide';
        btn.title = label;
        btn.setAttribute('aria-label', label);
        if (remember) { try { localStorage.setItem(KEY, open ? '1' : '0'); } catch (e) { /* ignoré */ } }
    }
    let was = false;
    try { was = localStorage.getItem(KEY) === '1'; } catch (e) { /* ignoré */ }
    set(was, false);
    btn.addEventListener('click', () => set(body.hidden, true));
})();

// Replier la batterie, et les réglages de la mélodie (gamme + instrument des cases) : réglage de l'outil, gardé d'une visite à l'autre
(function () {
    const KEY = 'sequenceur-replis-v1';
    let st = {};
    try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
    function fold(id, btnId, bodyId, panel, openLabel, closeLabel) {
        const btn = $(btnId), body = $(bodyId);
        function set(open, remember) {
            body.hidden = !open;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.title = open ? closeLabel : openLabel;
            if (panel) panel.classList.toggle('folded', !open);
            if (remember) {
                st[id] = !open;
                try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignoré */ }
            }
        }
        set(!st[id], false);
        btn.addEventListener('click', () => {
            if (!body.hidden && sel) closeInspector();         // on replie la grille dont un pas est ouvert dans les réglages
            set(body.hidden, true);
        });
    }
    fold('drums', 'drumFold', 'drumBody', $('drumPanel'), 'Déplier la batterie', 'Replier la batterie');
    fold('melSet', 'melSetFold', 'melSetBody', null, 'Déplier la gamme et l\'instrument des cases', 'Replier la gamme et l\'instrument des cases');
})();

$('preset').addEventListener('change', () => { if ($('preset').value) applyPreset($('preset').value); });
$('drumRand').addEventListener('click', randomDrums);
$('drumGen').addEventListener('click', generateDrums);
$('drumClear').addEventListener('click', clearDrums);
$('melRand').addEventListener('click', randomMelody);
$('melGen').addEventListener('click', generateMelody);
$('melAdd').addEventListener('click', addMelody);
$('melClear').addEventListener('click', clearMelody);
$('editDrums').addEventListener('click', () => setEditing(!editing));
$('editMel').addEventListener('click', () => setEditing(!editing));
$('melLane').addEventListener('click', () => openInspector(MEL, null));

$('selRoot').addEventListener('change', () => { state.root = $('selRoot').value; rebuildMelody(); });
$('selScale').addEventListener('change', () => { state.scale = $('selScale').value; rebuildMelody(); });
$('selOct').addEventListener('change', () => { state.octave = +$('selOct').value; rebuildMelody(); });
$('selRange').addEventListener('change', () => { state.range = +$('selRange').value; rebuildMelody(); });

/* ---------- Instruments de la mélodie ---------- */
// Palette : l'instrument choisi est celui des prochaines cases posées (chacune garde le sien et sa couleur).
const palEl = $('insPalette');
function buildPalette() {
    Object.keys(SeqAudio.TIMBRES).forEach(k => {
        const def = SeqAudio.TIMBRES[k];
        const b = el('button', 'ins');
        b.type = 'button';
        b.dataset.ins = k;
        b.setAttribute('role', 'radio');
        b.style.setProperty('--ic', def.color);
        const dot = el('i', 'dot');
        b.append(dot, el('span', null, def.label));
        palEl.append(b);
    });
}
function renderInstruments() {
    renderMixer();
    const k = state.timbre, def = SeqAudio.TIMBRES[k];
    palEl.querySelectorAll('.ins').forEach(b => {
        const on = b.dataset.ins === k;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
        const sn = state.snd && state.snd[b.dataset.ins];
        if (window.SoundLib && sn) b.title = SeqAudio.TIMBRES[b.dataset.ins].label + ' · ' + SoundLib.voice(b.dataset.ins, sn.voice).label;
    });
    $('insName').textContent = def.label;
    $('melAdd').title = 'Ajouter une phrase de ' + def.label + ' dans le style, sans toucher aux autres instruments'
        + ' (si ' + def.label + ' est déjà dans la grille, ses notes sont remplacées)';
    $('insName').style.setProperty('--ic', def.color);
    renderFoldIns();
    const o = state.insOct[k] || 0;
    $('insOctOut').value = (o > 0 ? '+' : o < 0 ? '−' : '') + Math.abs(o);
}
// Mélangeur : un curseur par instrument qui joue dans la mélodie (plus l'instrument de la palette, pour le régler avant de poser).
const insMixEl = $('insMix');
let mixSig = '';
function usedInstruments() {
    const used = new Set([state.timbre]);
    state.pats.forEach(p => p.mel.forEach(grid => {
        for (let r = 0; r < rowsInfo.length; r++) for (let i = 0; i < state.div; i++) if (grid[r][i]) used.add(grid[r][i]);
    }));
    return Object.keys(SeqAudio.TIMBRES).filter(k => used.has(k));
}
// Pistes de batterie dans l'onglet Mixage : nom (un clic l'écoute), M, S, volume
const drumMixEl = $('drumMix');
function renderDrumMix() {
    if (!drumMixEl.children.length) {
        DRUMS.forEach((dr, ti) => {
            const row = el('div', 'vrow ins-row drum-row');
            row.dataset.t = ti;
            row.dataset.fam = dr.fam;
            const name = el('button', 'ins-name');
            name.type = 'button';
            name.title = 'Écouter';
            name.append(el('i', 'dot'), el('span', 'dn', dr.name));
            const inp = el('input', 'rng');
            inp.type = 'range'; inp.min = 0; inp.max = 100; inp.step = 1;
            inp.setAttribute('aria-label', 'Volume : ' + dr.name);
            const out = el('output');
            const m = el('button', 'ms m', 'M');
            m.type = 'button'; m.title = 'Couper la piste'; m.setAttribute('aria-label', 'Couper : ' + dr.name);
            const so = el('button', 'ms s', 'S');
            so.type = 'button'; so.title = 'Écouter seule'; so.setAttribute('aria-label', 'Solo : ' + dr.name);
            row.append(name, inp, out, m, so);
            drumMixEl.append(row);
        });
    }
    drumMixEl.querySelectorAll('.drum-row').forEach(row => {
        const dr = DRUMS[+row.dataset.t], id = dr.id, inp = row.querySelector('input');
        row.querySelector('.dn').textContent = dr.name + (state.dsnd[id] ? ' · ' + drumLabel(id, state.dsnd[id]) : '');
        if (document.activeElement !== inp) inp.value = state.vol[id];
        row.querySelector('output').textContent = String(state.vol[id]);
        paintRange(inp);
        row.querySelector('.ms.m').setAttribute('aria-pressed', state.mute[id] ? 'true' : 'false');
        row.querySelector('.ms.s').setAttribute('aria-pressed', state.solo[id] ? 'true' : 'false');
        row.classList.toggle('silent', !audible(id));
    });
}
drumMixEl.addEventListener('click', e => {
    const row = e.target.closest('.drum-row');
    if (!row) return;
    const ti = +row.dataset.t, id = DRUMS[ti].id, ms = e.target.closest('.ms');
    if (ms) {
        const k = ms.classList.contains('m') ? 'mute' : 'solo';
        state[k][id] = !state[k][id];
        refreshAudible();
        renderDrumMix();
        save();
    } else if (e.target.closest('.ins-name')) auditionDrum(ti);
});
drumMixEl.addEventListener('input', e => {
    const row = e.target.closest('.drum-row');
    if (!row || !e.target.matches('input')) return;
    const id = DRUMS[+row.dataset.t].id;
    state.vol[id] = clamp(+e.target.value, 0, 100);
    SeqAudio.setTrackVolume(id, state.vol[id] / 100);
    row.querySelector('output').textContent = String(state.vol[id]);
    paintRange(e.target);
    save();
});
drumMixEl.addEventListener('change', e => {      // au relâchement, on entend la piste à son nouveau niveau
    const row = e.target.closest('.drum-row');
    if (row && e.target.matches('input')) auditionDrum(+row.dataset.t);
});

// Ligne de résumé de la mélodie : tous les instruments présents dans la grille affichée (toutes couches), et celui des
// cases s'il n'y est pas encore ; celui des cases est mis en avant. Un clic en fait l'instrument des cases (comme la palette).
let foldInsSig = '';
function renderFoldIns() {
    const box = $('foldIns'), used = new Set();
    state.mel.forEach(grid => { for (let r = 0; r < rowsInfo.length; r++) for (let i = 0; i < state.div; i++) if (grid[r] && grid[r][i]) used.add(grid[r][i]); });
    const keys = Object.keys(SeqAudio.TIMBRES).filter(k => used.has(k) || k === state.timbre);
    const sig = keys.join(',') + '|' + state.timbre + '|' + [...used].join(',');
    if (sig === foldInsSig) return;
    foldInsSig = sig;
    box.textContent = '';
    keys.forEach(k => {
        const def = SeqAudio.TIMBRES[k], b = el('button', 'fold-chip' + (k === state.timbre ? ' on' : '') + (used.has(k) ? '' : ' unused'));
        b.type = 'button';
        b.dataset.ins = k;
        b.style.setProperty('--ic', def.color);
        b.title = k === state.timbre ? def.label + ' : instrument des cases' + (used.has(k) ? '' : ' (pas encore dans la grille)') : def.label + ' — cliquer pour poser des cases de cet instrument';
        b.setAttribute('aria-pressed', k === state.timbre ? 'true' : 'false');
        b.append(el('span', 'dot'), el('span', null, def.label));
        box.append(b);
    });
}
$('foldIns').addEventListener('click', e => {
    const b = e.target.closest('.fold-chip');
    if (b && b.dataset.ins !== state.timbre) setInstrument(b.dataset.ins);
});

function renderMixer() {
    const keys = usedInstruments(), sig = keys.join(',');
    mixKeys = keys;
    if ($('fxRoute').dataset.sig !== undefined) renderFxRoute();       // (après le démarrage) l'aiguillage suit les instruments utilisés
    if (sig === mixSig) return;
    mixSig = sig;
    insMixEl.textContent = '';
    keys.forEach(k => {
        const def = SeqAudio.TIMBRES[k], row = el('div', 'vrow ins-row');
        row.dataset.ins = k;
        const name = el('span', 'ins-name');
        name.append(el('i', 'dot'), el('span', null, def.label));
        name.firstChild.style.setProperty('--c', def.color);
        const inp = el('input', 'rng');
        inp.type = 'range'; inp.min = 0; inp.max = 150; inp.step = 1; inp.value = state.insVol[k];
        inp.style.setProperty('--sl-accent', def.color);
        inp.setAttribute('aria-label', 'Niveau : ' + def.label);
        paintRange(inp);
        const out = el('output', null, String(state.insVol[k]));
        const m = el('button', 'ms m', 'M');
        m.type = 'button'; m.title = 'Couper l’instrument';
        m.setAttribute('aria-label', 'Couper : ' + def.label);
        const so = el('button', 'ms s', 'S');
        so.type = 'button'; so.title = 'Écouter l’instrument seul';
        so.setAttribute('aria-label', 'Solo : ' + def.label);
        row.append(name, inp, out, m, so);
        insMixEl.append(row);
    });
    refreshInsAudible();
}
insMixEl.addEventListener('click', e => {
    const b = e.target.closest('.ms');
    const row = b && b.closest('.ins-row');
    if (!row) return;
    const f = b.classList.contains('m') ? 'insMute' : 'insSolo', k = row.dataset.ins;
    state[f][k] = !state[f][k];
    refreshInsAudible();
    save();
});
insMixEl.addEventListener('input', e => {
    const row = e.target.closest('.ins-row');
    if (!row || !e.target.matches('input')) return;
    const k = row.dataset.ins;
    state.insVol[k] = clamp(+e.target.value, 0, 150);
    row.querySelector('output').textContent = String(state.insVol[k]);
    paintRange(e.target);
    save();
});
insMixEl.addEventListener('change', e => {                  // au relâchement : on entend l'instrument à son nouveau niveau
    const row = e.target.closest('.ins-row');
    if (row && !playing) auditionNote(0, row.dataset.ins);
});

function setInstrument(k) {
    if (!SeqAudio.TIMBRES[k]) return;
    state.timbre = k;
    SeqAudio.setTimbre(k);
    renderInstruments();
    save();
    if (!playing) auditionNote(0);                 // on entend l'instrument sur la fondamentale
}
function shiftInstrumentOctave(d) {
    const k = state.timbre;
    state.insOct[k] = clamp((state.insOct[k] || 0) + d, -3, 3);
    renderInstruments();
    save();
    if (!playing) auditionNote(0);
}
// Éditeur de son : choix du son de l'instrument, attaque, brillance, écho… (voir editor.js)
SoundEditor.init({
    timbres: SeqAudio.TIMBRES,
    getSound: k => state.snd[k],
    commit: k => { SeqAudio.setSound(k, state.snd[k]); save(); renderInstruments(); },
    replace: (k, s) => { state.snd[k] = s; SeqAudio.setSound(k, s); save(); },
    audition: (midi, k, dur, delay) => {
        if (!SeqAudio.init()) return;
        SeqAudio.want([k]);
        SeqAudio.playNote(midi, SeqAudio.now() + 0.01 + (delay || 0), dur || 0.7, 0.9, null, k, 1);
    },
    baseNote: k => clamp(60 + 12 * (state.insOct[k] || 0), 24, 96),
    isPlaying: () => playing,
    select: k => { if (k !== state.timbre) setInstrument(k); }
});
$('insEdit').addEventListener('click', () => SoundEditor.open(state.timbre));
insMixEl.addEventListener('click', e => {                   // clic sur le nom d'un instrument du mélange : son éditeur
    const n = e.target.closest('.ins-name'), row = n && n.closest('.ins-row');
    if (row) SoundEditor.open(row.dataset.ins);
});
buildPalette();
palEl.addEventListener('click', e => {
    const b = e.target.closest('.ins');
    if (b) setInstrument(b.dataset.ins);
});
palEl.addEventListener('keydown', e => {                 // flèches : instrument précédent / suivant
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) === -1) return;
    const keys = Object.keys(SeqAudio.TIMBRES), i = keys.indexOf(state.timbre);
    const n = keys[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + keys.length) % keys.length];
    e.preventDefault();
    setInstrument(n);
    const nb = palEl.querySelector('.ins[data-ins="' + n + '"]');
    if (nb) nb.focus();
});
$('insOctDown').addEventListener('click', () => shiftInstrumentOctave(-1));
$('insOctUp').addEventListener('click', () => shiftInstrumentOctave(1));

// Clics dans les grilles : noms de pistes, M / S, volumes, étiquettes de notes, pas (clavier)
mainEl.addEventListener('click', e => {
    const step = e.target.closest('.step');
    if (step) {
        if (e.detail === 0) {      // activation au clavier (la souris et le doigt passent par les événements « pointer »)
            const g = step.dataset.g, r = +step.dataset.r, i = +step.dataset.i, l = +step.dataset.l || 0;
            if (editing) { openInspector(laneOfBtn(step), i); return; }
            apply(g, r, i, nextVal(g, r, i, l, e), l);
            if (g === 'm') syncRows(true);
        }
        return;
    }
    const lab = e.target.closest('.mlabel');
    if (lab) { auditionNote(+lab.dataset.r); return; }
    const row = e.target.closest('.track');
    if (!row) return;
    const ti = +row.dataset.t, id = DRUMS[ti].id;
    if (e.target.closest('.lane')) { openInspector(id, null); return; }
    const ms = e.target.closest('.ms');
    if (ms) {
        const k = ms.classList.contains('m') ? 'mute' : 'solo';
        state[k][id] = !state[k][id];
        ms.setAttribute('aria-pressed', state[k][id] ? 'true' : 'false');
        refreshAudible();
        save();
        return;
    }
    if (e.target.closest('.name')) auditionDrum(ti);
});
mainEl.addEventListener('input', e => {
    const v = e.target.closest('.vol');
    if (!v) return;
    const id = DRUMS[+v.closest('.track').dataset.t].id;
    state.vol[id] = clamp(+v.value, 0, 100);
    SeqAudio.setTrackVolume(id, state.vol[id] / 100);
    save();
});
// Clic droit (ou appui long au doigt) sur un pas : ouvre ses réglages
mainEl.addEventListener('contextmenu', e => {
    const b = e.target.closest('.step');
    if (!b) return;
    e.preventDefault();
    openInspector(laneOfBtn(b), +b.dataset.i);
});

// Activer ou peindre des pas : souris, doigt ou stylet. Au doigt, le pas ne change qu'au relâchement (pour pouvoir
// faire défiler la page) ; en glissant le long d'une ligne, on peint tous les pas traversés (cases voisines d'une
// ligne mélodique = une note tenue).
if (typeof Keepalive !== 'undefined') Keepalive.install(() => SeqAudio.init()); // iPhone : son malgré le mode silencieux, écran allumé

let drag = null;
mainEl.addEventListener('pointerdown', e => {
    const b = e.target.closest('.step');
    if (!b) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    SeqAudio.init();
    const g = b.dataset.g, r = +b.dataset.r, i = +b.dataset.i, l = +b.dataset.l || 0, lane = laneOfBtn(b);
    if (editing) {            // mode « régler les pas » : on choisit le pas, on ne le change pas
        if (e.pointerType === 'mouse') { openInspector(lane, i); drag = null; }
        else drag = { edit: true, lane, start: i, x: e.clientX, y: e.clientY };
        return;
    }
    drag = { g, r, l, start: i, value: nextVal(g, r, i, l, e), applied: false, x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') {
        apply(g, r, i, drag.value, l);
        drag.applied = true;
    } else {
        // appui long au doigt (sans bouger) : réglages du pas
        drag.lp = setTimeout(() => {
            if (!drag || drag.applied) return;
            const d = drag;
            drag = null;
            openInspector(lane, d.start);
            if (navigator.vibrate) navigator.vibrate(12);
        }, 520);
    }
});
window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.lp && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { clearTimeout(drag.lp); drag.lp = 0; }
    if (drag.edit) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const b = hit && hit.closest ? hit.closest('.step') : null;
    if (!b || b.dataset.g !== drag.g || +b.dataset.r !== drag.r || (+b.dataset.l || 0) !== drag.l) return;
    const i = +b.dataset.i;
    if (!drag.applied) {
        if (i === drag.start) return;
        apply(drag.g, drag.r, drag.start, drag.value, drag.l);
        drag.applied = true;
    }
    apply(drag.g, drag.r, i, drag.value, drag.l);
});
window.addEventListener('pointerup', () => {
    if (!drag) return;
    clearTimeout(drag.lp);
    if (drag.edit) openInspector(drag.lane, drag.start);
    else if (!drag.applied) apply(drag.g, drag.r, drag.start, drag.value, drag.l);
    if (drag.g === 'm') syncRows(true);            // fin du geste : on retire les lignes de couches devenues vides
    drag = null;
});
window.addEventListener('pointercancel', () => { if (drag) { clearTimeout(drag.lp); if (drag.g === 'm') syncRows(true); } drag = null; });

document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key)) {      // ⌘Z / Ctrl+Z : annuler ; ⇧⌘Z, Ctrl+Maj+Z ou Ctrl+Y : refaire
        if (e.target && e.target.matches && e.target.matches('textarea, input[type="text"], input[type="number"], input[type="search"], [contenteditable]')) return;    // un champ de texte garde son propre « annuler »
        if (Projects.isOpen() || Exporter.isOpen()) return;
        e.preventDefault();
        stepHistory(e.key.toLowerCase() === 'y' || e.shiftKey ? 1 : -1);
        return;
    }
    if (e.key === 'Escape' && sel) { closeInspector(); return; }
    if (e.key === 'Escape' && fsMode) { setFs(''); return; }
});

// Pastille d'état du chargement des sons de la mélodie
SeqAudio.onStatus(text => {
    const chip = $('audioStatus');
    chip.textContent = text;
    chip.hidden = !text;
});

/* ---------- Sauvegarde, annuler / refaire, projets ---------- */
// Tout changement passe par save() : l'état est gardé dans le navigateur (le motif reste au prochain lancement) et
// ajouté à l'historique. Les gestes rapprochés (glisser un curseur, peindre plusieurs cases) ne font qu'une étape.
// L'historique vit le temps de la session ; les projets enregistrés (projects.js) et les fichiers exportés restent.
const HIST_MAX = 80;
let saveT = null, hist = [], hi = -1;
// Instantané de l'état. L'instrument choisi dans la palette n'en fait pas partie : c'est un outil, pas un contenu.
function snap() {
    const c = Object.assign({}, state);
    delete c.timbre;
    return JSON.stringify(c);
}
function writeLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignoré */ }
}
function updateHistUI() {
    $('undo').disabled = hi <= 0;
    $('redo').disabled = hi >= hist.length - 1;
}
function commitHistory() {
    const s = snap();
    if (s !== hist[hi]) {
        hist.length = hi + 1;                 // un nouveau changement efface ce qu'il y avait à « refaire »
        hist.push(s);
        if (hist.length > HIST_MAX) hist.shift();
        hi = hist.length - 1;
    }
    updateHistUI();
    refreshPatHas();
    refreshSongTies();
    renderFoldIns();
    if (view === 'arrange') { renderArr(); SeqTable.render(); }
    if (typeof Projects !== 'undefined') Projects.refreshSaveButton();      // disquette : bleue dès qu'il y a des changements
}
function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { saveT = null; writeLocal(); commitHistory(); }, 250);
}
function flushSave() {                        // un changement en attente est enregistré tout de suite (avant d'annuler, d'ouvrir un projet…)
    if (!saveT) return;
    clearTimeout(saveT);
    saveT = null;
    writeLocal();
    commitHistory();
}

// Remet l'écran et le son d'aplomb après un changement de tout le contenu.
function syncAll() {
    if (sel) closeInspector();
    queue.length = 0;
    refreshRows();
    Object.keys(state.snd).forEach(k => SeqAudio.setSound(k, state.snd[k]));
    SeqAudio.setDrumVolume(state.drumVol / 100);
    SeqAudio.setMelodyVolume(state.melVol / 100);
    DRUMS.forEach(d => SeqAudio.setTrackVolume(d.id, state.vol[d.id] / 100));
    SeqAudio.setTimbre(state.timbre);
    SeqAudio.want(state.pats.flatMap(p => p.mel.flat(2)).filter(Boolean));    // charge les échantillons des instruments posés (tous patterns)
    mixSig = '';                                         // le mélangeur est reconstruit
    buildAll();
    renderAll();
    SeqTable.touch();
    SeqTable.render();
}
// Remplace tout le contenu par `data` (projet enregistré, fichier importé, étape de l'historique). Renvoie faux, sans
// rien changer, si les données sont inutilisables.
function applyData(data, keepTimbre) {
    const backup = JSON.stringify(state), timbre = state.timbre;
    try {
        Object.assign(state, freshState());
        parseInto(data);
    } catch (e) {
        Object.assign(state, freshState());
        parseInto(JSON.parse(backup));
        return false;
    }
    if (keepTimbre) state.timbre = timbre;
    syncAll();
    writeLocal();
    return true;
}
function stepHistory(d) {
    flushSave();
    const n = hi + d;
    if (n < 0 || n >= hist.length) return;
    if (!applyData(JSON.parse(hist[n]), true)) return;
    hi = n;
    updateHistUI();
    if (typeof Projects !== 'undefined') Projects.refreshSaveButton();
}
// Ouvre un projet : c'est une étape de l'historique comme une autre, on peut donc l'annuler.
function openData(data) {
    flushSave();
    if (!applyData(data, false)) return false;
    commitHistory();
    return true;
}
// Nouveau projet : grilles vides, réglages de pas remis à zéro ; les sons (patchs des instruments) sont conservés.
function blankData() {
    const d = JSON.parse(JSON.stringify(state)), f = freshState();
    d.pats = f.pats.map(p => Object.assign(p, { pat: mkPat({}), mel: emptyMelLayers() }));
    d.cur = 0; d.songOn = false; d.song = []; d.songSrc = 'list'; d.board = SeqTable.clean(null);
    d.preset = '';
    ['mute', 'solo'].forEach(k => { d[k] = f[k]; });
    return d;
}
function projectSummary(d) {
    const sc = d && Theory.SCALES.find(x => x.id === d.scale);
    return (Number.isFinite(d && d.bpm) ? Math.round(d.bpm) + ' BPM' : '') + (sc ? ' · ' + Theory.rootLabel(d.root) + ' ' + sc.name : '');
}

Exporter.init({
    record: recordEvents,
    projectFile: name => Projects.projectFile(name),
    fileBase: () => Projects.fileBase(),
    // Ce qu'il faut au moteur d'export pour sonner comme l'appli : sons édités et volumes
    engineOptions: () => {
        const track = {};
        DRUMS.forEach(d => { track[d.id] = state.vol[d.id] / 100; });
        return { sounds: JSON.parse(JSON.stringify(state.snd)), vols: { drum: state.drumVol / 100, mel: state.melVol / 100, track } };
    },
    info: () => {
        const plan = tableOn() ? SeqTable.flattenHeads() : null;
        const song = !!plan || (state.songOn && state.song.length > 0);
        return {
            bpm: state.bpm, div: state.div, song, table: !!plan,
            songBars: plan ? Math.max(1, ...plan.map(h => h.S.reduce((t, e) => t + e.r, 0))) : song ? state.song.reduce((t, e) => t + e.r, 0) : 0,
            drums: DRUMS.map(d => ({ id: d.id, name: d.name }))
        };
    }
});
$('expBtn').addEventListener('click', () => Exporter.open());
$('newBtn').addEventListener('click', () => Projects.newProject());
// Sauvegardes (projects.js) : lancées au démarrage, une fois le projet en cours relu (voir plus bas)
const projectDeps = {
    getData: () => JSON.parse(JSON.stringify(state)),
    open: openData,
    blank: () => openData(blankData()),
    fresh: () => openData(JSON.parse(JSON.stringify(freshState()))),
    isEmpty: () => !state.pats.some((p, k) => patHas(k)) && !state.song.length && !state.board.blocks.length,
    summary: projectSummary,
    isPlaying: () => playing
};
$('undo').addEventListener('click', () => stepHistory(-1));
$('redo').addEventListener('click', () => stepHistory(1));

/* ---------- Patterns et chanson ---------- */
const patBtnsEl = $('patBtns'), songListEl = $('songList');
let patClip = null, songSel = -1, lastPlay = '', songEditOpen = false;     // songEditOpen : réglages de l'étape dépliés (repliés par défaut)
const allPatBtns = () => document.querySelectorAll('#patBtns .pat-btn, #fsPats .pat-btn');
const patHas = k => {
    const p = state.pats[k];
    return DRUMS.some(d => p.pat[d.id].some(Boolean)) || p.mel.some(grid => grid.some(row => row.some(Boolean)));
};
function refreshPatHas() {
    allPatBtns().forEach(b => {
        const k = +b.dataset.p, has = patHas(k);
        b.classList.toggle('has', has);
        b.setAttribute('aria-label', 'Pattern ' + PAT_NAMES[k] + (has ? '' : ' (vide)'));
    });
}
function renderPatterns() {
    if (!patBtnsEl.children.length) {
        for (let k = 0; k < NPAT; k++) {
            const b = el('button', 'pat-btn', PAT_NAMES[k]);
            b.type = 'button'; b.dataset.p = k;
            patBtnsEl.append(b);
            $('fsPats').append(b.cloneNode(true));          // les mêmes lettres dans la barre du plein écran
        }
        for (let k = 0; k < NPAT; k++) {
            const b = el('button', null, PAT_NAMES[k]);
            b.type = 'button'; b.dataset.k = 'sp'; b.dataset.v = k;
            $('songPat').append(b);
        }
        SONG_REPS.forEach(n => {
            const b = el('button', null, '×' + n);
            b.type = 'button'; b.dataset.k = 'sr'; b.dataset.v = n;
            $('songRep').append(b);
        });
    }
    allPatBtns().forEach(b => {
        const on = +b.dataset.p === state.cur;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    refreshPatHas();
    $('patPaste').disabled = !patClip;
    $('songToggle').setAttribute('aria-pressed', state.songOn ? 'true' : 'false');
    $('songBox').hidden = !state.songOn || state.songSrc === 'table';
    songListEl.hidden = !state.songOn;
    renderArrMode();
    renderFollow();
    renderSong();
}
function renderSong() {
    songListEl.textContent = '';
    if (state.songSrc === 'table') {           // la lecture suit la Table de jeu : un seul bouton, qui y mène
        const c = el('button', 'song-chip table-chip', '⧉ Table de jeu');
        c.type = 'button'; c.id = 'songTableChip';
        c.title = 'La lecture suit la Table de jeu (Arranger) : y aller';
        songListEl.append(c);
        lastPlay = '';
        return;
    }
    if (songSel >= state.song.length) songSel = -1;
    state.song.forEach((e, i) => {
        const lk = songTie(i);
        const c = el('button', 'song-chip' + (i === songSel ? ' chosen' : '') + (lk ? ' linked' : ''), PAT_NAMES[e.p] + (e.r > 1 ? ' ×' + e.r : ''));
        c.type = 'button'; c.dataset.i = i;
        c.setAttribute('aria-label', 'Étape ' + (i + 1) + ' : pattern ' + PAT_NAMES[e.p] + ', ' + e.r + ' mesure' + (e.r > 1 ? 's' : '') + (lk ? ', note tenue vers l\'étape suivante' : ''));
        if (lk) c.title = 'Une note tenue continue sans coupure vers l\'étape suivante';
        songListEl.append(c);
    });
    const add = el('button', 'song-chip add', '+ Ajouter');
    add.type = 'button'; add.id = 'songAdd'; add.disabled = state.song.length >= SONG_MAX;
    add.title = 'Ajoute le pattern affiché à la fin de la chanson';
    songListEl.append(add);
    const e = state.song[songSel];
    if (e) {          // étape choisie : petit bouton pour déplier ses réglages (pattern, mesures, déplacer, retirer)
        const ed = el('button', 'song-chip edit', songEditOpen ? 'Fermer les réglages' : '✎ Régler l\'étape ' + (songSel + 1));
        ed.type = 'button'; ed.id = 'songEditToggle';
        ed.setAttribute('aria-expanded', songEditOpen ? 'true' : 'false');
        ed.setAttribute('aria-controls', 'songEdit');
        songListEl.append(ed);
    }
    $('songEmpty').hidden = state.song.length > 0;
    $('songEdit').hidden = !e || !songEditOpen;
    if (e) { setSeg($('songPat'), e.p); setSeg($('songRep'), e.r); }
    $('songLeft').disabled = songSel <= 0;
    $('songRight').disabled = songSel < 0 || songSel >= state.song.length - 1;
    lastPlay = '';
}
// L'étape i se raccorde-t-elle à la suivante ? (une note tenue jusqu'à sa dernière case, que le pattern suivant reprend à sa première)
// Sert au petit trait vert entre deux étapes ; la lecture applique la même règle (voir playMelodyStep).
function songTie(i) {
    const S = state.song;
    if (!S.length) return false;
    if (S.length === 1) return false;                         // une seule étape : c'est la boucle ordinaire
    return tieOK(S[i].p, S[i].r, S[(i + 1) % S.length].p);
}
// Le pattern pa, joué r mesures, se raccorde-t-il au pattern pb ? (même règle pour la Liste et les flèches de la Table)
function tieOK(pa, r, pb) {
    if (!state.tie || state.same === 'repeat') return false;
    const p = state.pats[pa], np = state.pats[pb];
    const d1 = p.dir[MEL], d2 = np.dir[MEL];
    if ((d1 !== 'fwd' && d1 !== 'bwd') || (d2 !== 'fwd' && d2 !== 'bwd')) return false;
    const L1 = effLen(MEL, p), L2 = effLen(MEL, np);
    if ((r * state.div) % L1) return false;                   // la boucle de la mélodie ne finit pas pile avec l'étape
    const last = d1 === 'bwd' ? 0 : L1 - 1, first = d2 === 'bwd' ? L2 - 1 : 0;
    for (let r = 0; r < rowsInfo.length; r++) {
        for (const grid of p.mel) { const ins = grid[r][last]; if (ins && stackHas(r, first, ins, np)) return true; }
    }
    return false;
}
// Met à jour les traits verts après une modification des grilles (sans reconstruire la liste des étapes)
function refreshSongTies() {
    songListEl.querySelectorAll('.song-chip[data-i]').forEach(c => {
        const i = +c.dataset.i, lk = i < state.song.length && songTie(i);
        c.classList.toggle('linked', lk);
        c.title = lk ? 'Une note tenue continue sans coupure vers l\'étape suivante' : '';
    });
}
// Pattern en cours de lecture (pastille sur la lettre) et étape de la chanson
function markPlaying(pi, si) {
    const key = pi + ':' + si;
    if (key === lastPlay) return;
    lastPlay = key;
    allPatBtns().forEach(b => b.classList.toggle('playing', +b.dataset.p === pi));
    songListEl.querySelectorAll('.song-chip[data-i]').forEach((c, i) => c.classList.toggle('playing', i === si));
}
function setPattern(k) {
    k = clamp(k | 0, 0, NPAT - 1);
    if (k === state.cur) return;
    flushSave();                      // les changements en attente restent attribués au pattern qu'on quitte
    if (sel) closeInspector();
    state.cur = k;
    buildAll();
    renderPreset();
    renderPatterns();
    save();
}
// Suivi de la lecture : on affiche le pattern qui joue, sans créer d'étape d'historique ni d'enregistrement
// (le pattern affiché n'est qu'une vue). Pas pendant un geste sur la grille : on attend qu'il soit fini.
function followPattern(k) {
    if (drag || k === state.cur) return;
    flushSave();
    if (sel) closeInspector();
    state.cur = k;
    buildAll();
    renderPreset();
    renderPatterns();
}
function renderFollow() {
    const b = $('songFollow');
    b.hidden = !state.songOn;
    b.setAttribute('aria-pressed', followOn ? 'true' : 'false');
}
function setFollow(on) {
    followOn = !!on;
    renderFollow();
}
function onPatClick(e) {
    const b = e.target.closest('.pat-btn');
    if (!b) return;
    // Choisir soi-même un autre pattern pendant la lecture de la chanson : on arrête de suivre, sinon l'affichage repartirait aussitôt
    if (playing && followOn && songPlaying() && +b.dataset.p !== state.cur) setFollow(false);
    setPattern(+b.dataset.p);
}
patBtnsEl.addEventListener('click', onPatClick);
$('fsPats').addEventListener('click', onPatClick);
$('songFollow').addEventListener('click', () => setFollow(!followOn));
function copyPattern(k) {
    patClip = JSON.stringify(state.pats[k]);
    $('patPaste').disabled = false;
    if (view === 'arrange') renderArr();
}
function pastePattern(k) {
    if (!patClip) return;
    const np = freshPattern();
    parsePattern(JSON.parse(patClip), np);
    flushSave();
    state.pats[k] = np;
    state.preset = '';
    SeqAudio.want(np.mel.flat(2).filter(Boolean));
    if (sel) closeInspector();
    mixSig = '';
    buildAll();
    renderAll();
    save();
}
function clearPattern(k) {
    if (!patHas(k) || !window.confirm('Vider le pattern ' + PAT_NAMES[k] + ' (batterie, mélodie et réglages de pas) ?')) return;
    flushSave();
    state.pats[k] = freshPattern();
    if (sel) closeInspector();
    buildAll();
    renderAll();
    save();
}
$('patCopy').addEventListener('click', () => {
    copyPattern(state.cur);
    const b = $('patCopy'), t = b.textContent;
    b.textContent = 'Copié : ' + PAT_NAMES[state.cur];
    setTimeout(() => { b.textContent = t; }, 1200);
});
$('patPaste').addEventListener('click', () => pastePattern(state.cur));
$('songToggle').addEventListener('click', () => {
    state.songOn = !state.songOn;
    if (state.songOn && !state.song.length) {      // première fois : les patterns non vides, dans l'ordre
        for (let k = 0; k < NPAT; k++) if (patHas(k)) state.song.push({ p: k, r: 1 });
        if (!state.song.length) state.song.push({ p: state.cur, r: 1 });
    }
    songSel = -1;
    renderPatterns();
    syncRows(true);           // les lignes de couches suivent les patterns de la chanson
    save();
});
songListEl.addEventListener('click', e => {
    const c = e.target.closest('.song-chip');
    if (!c) return;
    if (c.id === 'songTableChip') { setView('arrange', true); return; }
    if (c.id === 'songEditToggle') { songEditOpen = !songEditOpen; renderSong(); return; }
    if (c.id === 'songAdd') {
        if (state.song.length >= SONG_MAX) return;
        state.song.push({ p: state.cur, r: 1 });
        songSel = state.song.length - 1;
        renderSong();
        syncRows(true);
        save();
        return;
    }
    if (playing && state.songOn) {
        // pendant la lecture : on saute tout de suite au début de cette étape (elle reste choisie : la prochaine lecture partira d'elle)
        songSel = +c.dataset.i;
        renderSong();
        stop();
        start(true);
        return;
    }
    songSel = songSel === +c.dataset.i ? -1 : +c.dataset.i;      // à l'arrêt : choisir l'étape (départ de la lecture, et réglages en dessous)
    renderSong();
});
$('songEdit').addEventListener('click', e => {
    const b = e.target.closest('button');
    const en = state.song[songSel];
    if (!b || !en) return;
    if (b.dataset.k === 'sp') en.p = +b.dataset.v;
    else if (b.dataset.k === 'sr') en.r = +b.dataset.v;
    else if (b.id === 'songDel') { state.song.splice(songSel, 1); songSel = Math.min(songSel, state.song.length - 1); }
    else if (b.id === 'songLeft' && songSel > 0) { state.song.splice(songSel - 1, 0, state.song.splice(songSel, 1)[0]); songSel--; }
    else if (b.id === 'songRight' && songSel < state.song.length - 1) { state.song.splice(songSel + 1, 0, state.song.splice(songSel, 1)[0]); songSel++; }
    else return;
    renderSong();
    syncRows(true);
    save();
});

/* ---------- Vues : Composer · Arranger ---------- */
// Composer : patterns + chanson (une barre), batterie, mélodie. Arranger : les 8 patterns en vignettes, la chanson et les réglages
// de ses étapes. Le mixage est dans la colonne de gauche (onglet Mixage), visible avec les grilles.
// Réglage de l'outil (pas du morceau) : gardé dans le navigateur.
const VIEW_KEY = 'sequenceur-vue-v1';
let view = 'compose';
function setView(v, remember) {
    v = v === 'arrange' ? 'arrange' : 'compose';
    if (sel && v !== 'compose') closeInspector();
    if (v !== 'compose') { setEditing(false); setAccMode(false); }
    view = v;
    document.body.dataset.view = v;
    $('viewTabs').querySelectorAll('[data-view]').forEach(b => {
        const on = b.dataset.view === v;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (v === 'arrange') { renderArr(); SeqTable.show(); }
    if (typeof renderFsAllTip === 'function') renderFsAllTip();
    if (v !== 'arrange' && SeqTable.isPerf()) SeqTable.togglePerf();
    if (remember) { try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* ignoré */ } }
    mainEl.scrollTop = 0;
}
$('viewTabs').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view, true); });

// Deux modes de l'Arrangeur : la Liste (étapes à la suite) et la Table de jeu (blocs libres reliés par des flèches).
// Le mode choisi est aussi ce que joue le mode Chanson ; il est enregistré avec le projet.
function renderArrMode() {
    const m = state.songSrc;
    document.body.dataset.arr = m;
    if (typeof renderFsAllTip === 'function') renderFsAllTip();
    $('arrModes').querySelectorAll('[data-arr]').forEach(b => {
        const on = b.dataset.arr === m;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}
function setArrMode(m) {
    m = m === 'table' ? 'table' : 'list';
    if (m === state.songSrc) return;
    state.songSrc = m;
    if (m === 'table') {
        state.songOn = true;                         // la Table joue en mode Chanson
        if (!state.board.blocks.length && state.song.length) {       // première fois : la liste est posée sur la table
            let x = 0, prev = null;
            state.song.forEach((e, i) => {
                const b = { id: state.board.next++, k: 'pat', p: e.p, r: e.r, x, y: 0, g: false, v: false, m: 'rnd', s: i === 0, lane: 'all' };
                state.board.blocks.push(b);
                if (prev) state.board.links.push({ id: state.board.next++, a: prev.id, b: b.id, w: 1, fx: '' });
                prev = b;
                x += 112 + 40 * Math.log2(e.r) + 24;
            });
        }
    }
    sg.on = false;
    SeqTable.touch();
    if (playing) SeqTable.reset(null);
    renderPatterns();
    syncRows(true);
    if (view === 'arrange') { renderArr(); SeqTable.show(); if (m === 'table') requestAnimationFrame(() => SeqTable.fit()); }
    save();
}
$('arrModes').addEventListener('click', e => { const b = e.target.closest('[data-arr]'); if (b) setArrMode(b.dataset.arr); });
SeqTable.init({
    board: () => state.board,
    div: () => state.div,
    cur: () => state.cur,
    save: () => save(),
    patHas: k => patHas(k),
    drawThumb: (cv, k) => drawThumb(cv, k),
    tie: (pa, r, pb) => tieOK(pa, r, pb),
    openPattern: k => { setPattern(k); setView('compose', true); },
    toast: t => toast(t),
    isPlaying: () => playing,
    toggle: () => toggle(),
    now: () => SeqAudio.now(),
    song: () => state.song,
    setSong: (list, msg) => {
        state.song = list.slice(0, SONG_MAX).map(e => ({ p: e.p, r: SONG_REPS.indexOf(e.r) !== -1 ? e.r : 1 }));
        state.songOn = true;
        songSel = -1;
        setArrModeForce('list');
        toast(msg);
    },
    playFrom: id => {
        if (!tableOn()) { state.songOn = true; renderPatterns(); }
        if (playing) stop();
        tableFrom = id;
        start(true);
    }
});
function setArrModeForce(m) {
    state.songSrc = m;
    sg.on = false;
    renderPatterns();
    syncRows(true);
    if (view === 'arrange') { renderArr(); SeqTable.show(); }
    save();
}

// Vignettes de la vue Arranger : un aperçu de chaque pattern (batterie en haut, mélodie en bas, aux couleurs des instruments)
const arrGridEl = $('arrGrid');
function drawThumb(cv, k) {
    const p = state.pats[k], N = state.div, nR = rowsInfo.length;
    const W = cv.width = 192, H = cv.height = 96, cw = W / N;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1c1c1e'; ctx.fillRect(0, 0, W, H);
    const dH = 40, mTop = dH + 6, rh = (H - mTop) / nR, dh = dH / DRUMS.length;
    for (let i = 0; i < N; i += N / 4) { ctx.fillStyle = '#2a2a2d'; ctx.fillRect(i * cw, 0, cw * N / 4 - 1, H); }
    const famCol = { body: '#3b82f6', metal: '#a855f7', skin: '#10b981' };
    DRUMS.forEach((dr, ti) => {
        for (let i = 0; i < N; i++) {
            const v = p.pat[dr.id][i];
            if (!v) continue;
            ctx.globalAlpha = v === 3 ? 0.45 : 1;
            ctx.fillStyle = famCol[dr.fam];
            ctx.fillRect(i * cw + 1, ti * dh + 0.5, cw - 2, Math.max(1, dh - 1));
        }
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a3a3c'; ctx.fillRect(0, dH + 2, W, 1);
    for (let r = 0; r < nR; r++) {
        for (let i = 0; i < N; i++) {
            const ins = p.mel.map(g => g[r][i]).find(Boolean);
            if (!ins) continue;
            ctx.fillStyle = (SeqAudio.TIMBRES[ins] || {}).color || '#fff';
            ctx.fillRect(i * cw + 0.5, H - (r + 1) * rh, cw - 1, Math.max(1, rh - 0.5));
        }
    }
}
function renderArr() {
    if (!arrGridEl.children.length) {
        for (let k = 0; k < NPAT; k++) {
            const card = el('div', 'arr-card');
            card.dataset.p = k;
            const head = el('div', 'arr-head');
            head.append(el('strong', 'arr-name', PAT_NAMES[k]), el('span', 'arr-info hint'));
            const cv = el('canvas', 'arr-thumb');
            cv.setAttribute('role', 'img');
            const acts = el('div', 'arr-acts');
            [['edit', 'Éditer', 'Afficher ce pattern dans la vue Composer'], ['add', '+ Chanson', 'Ajouter ce pattern à la fin de la chanson'],
             ['copy', 'Copier', 'Copier ce pattern'], ['paste', 'Coller', 'Coller par-dessus ce pattern'], ['clear', 'Vider', 'Vider ce pattern']].forEach(([a, t, ti]) => {
                const b = el('button', 'btn-sm', t);
                b.type = 'button'; b.dataset.a = a; b.title = ti;
                acts.append(b);
            });
            card.append(head, cv, acts);
            arrGridEl.append(card);
        }
    }
    arrGridEl.querySelectorAll('.arr-card').forEach(card => {
        const k = +card.dataset.p, has = patHas(k), uses = state.song.filter(e => e.p === k).length;
        card.classList.toggle('on', k === state.cur);
        card.classList.toggle('empty', !has);
        card.querySelector('.arr-info').textContent = !has ? 'vide' : (state.songOn && uses ? uses + ' fois dans la chanson' : '');
        card.querySelector('canvas').setAttribute('aria-label', 'Aperçu du pattern ' + PAT_NAMES[k] + (has ? '' : ' (vide)'));
        card.querySelector('[data-a="paste"]').disabled = !patClip;
        card.querySelector('[data-a="clear"]').disabled = !has;
        drawThumb(card.querySelector('canvas'), k);
    });
}
arrGridEl.addEventListener('click', e => {
    const card = e.target.closest('.arr-card');
    if (!card) return;
    const k = +card.dataset.p, b = e.target.closest('button[data-a]');
    const a = b ? b.dataset.a : (e.target.closest('canvas') ? 'edit' : '');
    if (a === 'edit') { setPattern(k); setView('compose', true); }
    else if (a === 'add') {
        if (state.song.length >= SONG_MAX) return;
        if (!state.songOn) { state.songOn = true; }
        state.song.push({ p: k, r: 1 });
        songSel = -1;
        renderPatterns();
        syncRows(true);
        save();
        renderArr();
    }
    else if (a === 'copy') { copyPattern(k); b.textContent = 'Copié'; setTimeout(() => { b.textContent = 'Copier'; }, 1000); }
    else if (a === 'paste') pastePattern(k);
    else if (a === 'clear') clearPattern(k);
});

// Colonne de réglages : onglets Rythme / Options ; sur grand écran, on peut la masquer (bouton de l'en-tête)
(function () {
    const KEY = 'sequenceur-colonne-v1';
    let st = {};
    try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignoré */ } };
    function tab(t) {
        t = ['rythme', 'mix', 'options'].indexOf(t) !== -1 ? t : 'rythme';
        st.tab = t;
        $('asideTabs').querySelectorAll('[data-tab]').forEach(b => {
            const on = b.dataset.tab === t;
            b.classList.toggle('on', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.querySelectorAll('#asideBody .tab-pane').forEach(p => { p.hidden = p.dataset.pane !== t; });
    }
    function shut(closed) {
        st.closed = !!closed;
        document.body.classList.toggle('aside-closed', st.closed);
        const b = $('asideBtn'), label = st.closed ? 'Afficher la colonne de réglages' : 'Masquer la colonne de réglages';
        b.setAttribute('aria-expanded', st.closed ? 'false' : 'true');
        b.title = label; b.setAttribute('aria-label', label);
        requestAnimationFrame(() => fitSoon());      // (plein écran : la largeur change)
    }
    tab(st.tab);
    shut(st.closed);
    $('asideTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab(b.dataset.tab); keep(); } });
    $('asideBtn').addEventListener('click', () => { shut(!st.closed); keep(); });
})();

// Menus « ⋯ » : les actions moins fréquentes. Un clic sur une action referme le menu (sauf ↑ / ↓ Degré, qu'on enchaîne).
function closeMenus(except) {
    document.querySelectorAll('.more-menu').forEach(m => {
        if (m === except) return;
        m.hidden = true;
        m.parentElement.querySelector('.more-btn').setAttribute('aria-expanded', 'false');
    });
}
document.addEventListener('click', e => {
    const btn = e.target.closest('.more-btn');
    if (btn) {
        const menu = btn.parentElement.querySelector('.more-menu');
        closeMenus(menu);
        menu.hidden = !menu.hidden;
        btn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
        return;
    }
    const item = e.target.closest('.more-menu button');
    if (item && !item.hasAttribute('data-keep')) { closeMenus(); return; }
    if (!e.target.closest('.more-menu')) closeMenus();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); }, true);

// Rubriques repliables du panneau de gauche (onglets Rythme, Mixage, Options) et du panneau de réglages des pas :
// un clic sur le titre d'une rubrique (chevron) replie ou déplie son contenu ; ce qui est à droite du titre (badge, bouton)
// reste visible. Les rubriques repliées sont gardées dans le navigateur (réglage de l'outil : ni projet, ni historique).
(function () {
    const KEY = 'sequenceur-plis-v1';
    let shut = {};
    try { shut = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { shut = {}; }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(shut)); } catch (e) { /* ignoré */ } };
    const CHEV = '<svg class="fold-chev" width="11" height="11" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5l4 4 4-4"/></svg>';
    let n = 0;
    // title : élément du titre ; body : éléments à replier ; id : clé de mémorisation
    function foldable(title, items, id) {
        if (!title || !items.length) return;
        const body = el('div', 'fold-body');
        body.id = 'fold-' + (++n);
        items[0].before(body);
        items.forEach(x => body.append(x));
        title.classList.add('fold-title');
        title.insertAdjacentHTML('afterbegin', CHEV);
        title.setAttribute('role', 'button');
        title.tabIndex = 0;
        title.setAttribute('aria-controls', body.id);
        const set = (closed) => {
            body.hidden = closed;
            title.setAttribute('aria-expanded', closed ? 'false' : 'true');
            title.closest('.block, .fold-group, .insp-body') && title.parentElement.classList.toggle('is-folded', closed);
        };
        set(!!shut[id]);
        const toggle = (e) => {
            if (e.target.closest('.qbtn')) return;                     // le « ? » des explications garde son rôle
            e.preventDefault();
            const closed = !body.hidden;
            set(closed);
            if (closed) shut[id] = 1; else delete shut[id];
            keep();
        };
        title.addEventListener('click', toggle);
        title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggle(e); });
    }
    const name = t => t.textContent.trim();
    // Colonne de gauche : chaque bloc d'un onglet ; le titre est son premier .lbl (seul, ou dans une ligne avec un badge ou un bouton)
    document.querySelectorAll('#asideBody .tab-pane > .block').forEach(b => {
        if (b.hidden) return;
        const t = b.querySelector('.lbl');
        if (!t) return;
        const line = t.parentElement === b ? t : t.closest('.row-between');
        if (!line || line.parentElement !== b) return;
        foldable(t, Array.from(b.children).filter(x => x !== line), 'a:' + (b.closest('.tab-pane').dataset.pane) + ':' + name(t));
    });
    // Panneau des réglages des pas : chaque groupe ouvert par un titre bleu (.fx-title), jusqu'au titre suivant
    document.querySelectorAll('#insp .fx-title').forEach(t => {
        const items = [];
        for (let x = t.nextElementSibling; x && !x.classList.contains('fx-title') && !(x.tagName === 'BUTTON' && x.parentElement.classList.contains('insp-body')); x = x.nextElementSibling) items.push(x);
        t.parentElement.classList.add('fold-group');
        foldable(t, items, 'i:' + name(t));
    });
})();

// Aides : les explications sont repliées ; un petit « ? » à côté du titre de chaque bloc les montre.
// « Afficher toutes les explications » (Options) les montre toutes. Les messages d'état (avec un id) ne sont pas concernés.
(function () {
    const KEY = 'sequenceur-aides-v1';
    document.querySelectorAll('p.hint:not([id])').forEach(h => {
        h.classList.add('tip');
        const box = h.closest('.block, .fx, .ins-bar, .song-box, .panel') || h.parentElement;
        if (box.dataset.tipBox) return;             // un seul « ? » par bloc : il montre toutes ses explications
        box.dataset.tipBox = '1';
        let title = box.querySelector('.lbl, .ins-title, h2');
        if (box.classList.contains('song-box')) title = $('patTitle');
        const q = el('button', 'qbtn', '?');
        q.type = 'button';
        q.title = 'Explications';
        q.setAttribute('aria-label', 'Afficher les explications');
        q.setAttribute('aria-expanded', 'false');
        q.addEventListener('click', ev => {
            ev.preventDefault(); ev.stopPropagation();
            const open = !box.classList.contains('tips-open');
            box.classList.toggle('tips-open', open);
            q.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        if (title) title.append(q); else h.before(q);
    });
    const cb = $('hintsAll');
    let on = false;
    try { on = localStorage.getItem(KEY) === '1'; } catch (e) { /* ignoré */ }
    function set(v) { cb.checked = v; document.body.classList.toggle('hints-on', v); }
    set(on);
    cb.addEventListener('change', () => { set(cb.checked); try { localStorage.setItem(KEY, cb.checked ? '1' : '0'); } catch (e) { /* ignoré */ } });
})();

/* ---------- Raccourcis clavier (shortcuts.js, panneau ⌨ de l'en-tête) ---------- */
// Même fonctionnement que dans Chord Scales : chaque action a une touche par défaut, modifiable ; les raccourcis ne jouent
// pas pendant une saisie de texte. La sauvegarde (⌘S) marche partout, même pendant la saisie du titre.
let kbModal = null, kbSwallowUp = null;
function choosePattern(k) {
    k = ((k % NPAT) + NPAT) % NPAT;
    if (playing && followOn && songPlaying() && k !== state.cur) setFollow(false);
    setPattern(k);
}
function openAside(tabName) {
    if (window.innerWidth >= 1024) { if (document.body.classList.contains('aside-closed')) $('asideBtn').click(); }
    else if (!$('aside').classList.contains('open')) $('asideToggle').click();
    if (tabName) { const b = $('asideTabs').querySelector('[data-tab="' + tabName + '"]'); if (b) b.click(); }
}
function cycleInstrument(d) {
    const keys = Object.keys(SeqAudio.TIMBRES), i = keys.indexOf(state.timbre);
    setInstrument(keys[(i + d + keys.length) % keys.length]);
}
// En vue Arranger, mode Table de jeu, le plein écran général (bouton de l'en-tête, ⇧F) est celui de la Table
const tableView = () => view === 'arrange' && state.songSrc === 'table';
const fsToggle = m => { if (m === 'all' && tableView()) { SeqTable.togglePerf(); return; } setFs(fsMode === m ? '' : m); };
function runShortcut(id) {
    const click = x => { const b = $(x); if (b && !b.disabled) b.click(); };
    const pm = /^pat(\d)$/.exec(id);
    if (pm) { choosePattern(+pm[1] - 1); return; }
    switch (id) {
        case 'play': toggle(); break;
        case 'tempoUp': setBpm(state.bpm + 5); break;
        case 'tempoDown': setBpm(state.bpm - 5); break;
        case 'tap': tap(); break;
        case 'metro': click('clickOn'); break;
        case 'countIn': click('countIn'); break;
        case 'song': click('songToggle'); break;
        case 'follow': if (state.songOn) click('songFollow'); break;
        case 'patPrev': choosePattern(state.cur - 1); break;
        case 'patNext': choosePattern(state.cur + 1); break;
        case 'patCopy': copyPattern(state.cur); break;
        case 'patPaste': pastePattern(state.cur); break;
        case 'editSteps': if (view === 'compose') click('editDrums'); break;
        case 'accents': if (view === 'compose') click('accMode'); break;
        case 'drumGen': click('drumGen'); break;
        case 'melGen': click('melGen'); break;
        case 'drumRand': click('drumRand'); break;
        case 'melRand': click('melRand'); break;
        case 'melUp': click('melUp'); break;
        case 'melDown': click('melDown'); break;
        case 'insPrev': cycleInstrument(-1); break;
        case 'insNext': cycleInstrument(1); break;
        case 'viewCompose': setView('compose', true); break;
        case 'viewArrange': setView('arrange', true); break;
        case 'viewTable': setView('arrange', true); setArrMode(state.songSrc === 'table' ? 'list' : 'table'); break;
        case 'tableGate': if (!SeqTable.openGate()) toast('Aucune porte ne joue en ce moment.'); else toast('Porte ouverte.'); break;
        case 'tablePerf': if (view !== 'arrange' || state.songSrc !== 'table') { setView('arrange', true); setArrMode('table'); } SeqTable.togglePerf(); break;
        case 'tableFit': if (view === 'arrange' && state.songSrc === 'table') SeqTable.fit(); break;
        case 'tableTake': if (state.songSrc === 'table') SeqTable.toggleTake(); break;
        case 'fsAll': fsToggle('all'); break;
        case 'fsDrum': fsToggle('drum'); break;
        case 'fsMel': fsToggle('mel'); break;
        case 'foldDrums': if (view === 'compose') click('drumFold'); break;
        case 'foldMel': if (view === 'compose') click('melSetFold'); break;
        case 'aside': if (window.innerWidth >= 1024) click('asideBtn'); else click('asideToggle'); break;
        case 'tabRythme': openAside('rythme'); break;
        case 'tabMix': openAside('mix'); break;
        case 'tabOptions': openAside('options'); break;
        case 'save': Projects.saveByShortcut(); break;
        case 'saveAs': Projects.saveAs(); break;
        case 'saved': Projects.toggle(); break;
        case 'newProject': Projects.newProject(); break;
        case 'export': Exporter.open(); break;
        case 'import': Projects.pickImport(); break;
        case 'title': { if (fsMode) setFs(''); const t = $('songTitle'); t.focus(); t.select(); break; }
        case 'newProject': Projects.newProject(); break;
    }
}
const KB_NON_TEXT = ['range', 'checkbox', 'radio', 'button', 'file', 'color'];
document.addEventListener('keydown', e => {
    if (kbModal || e.defaultPrevented || e.isComposing) return;
    if (Exporter.isOpen() || SoundEditor.isOpen && SoundEditor.isOpen()) return;
    if (!Projects.isOpen() && SeqTable.handleKey(e)) { e.preventDefault(); e.stopPropagation(); return; }     // Table de jeu : Suppr, flèches, ⌘D, ⌘C / ⌘V, Échap
    // Sauvegarde (⌘S) : partout, même pendant une saisie (sinon le navigateur proposerait d'enregistrer la page)
    const id0 = Shortcuts.kbActionForEvent(e, 'app');
    if (id0 === 'save' || id0 === 'saveAs') { e.preventDefault(); if (!e.repeat) runShortcut(id0); return; }
    const t = e.target;
    if (t && t.closest && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.closest('[contenteditable="true"]'))) return;
    if (t && t.tagName === 'INPUT' && KB_NON_TEXT.indexOf(t.type) === -1) return;
    if (Projects.isOpen() && t && t.closest && t.closest('#savedModal')) return;
    if (t && t.closest && t.closest('#asideGrip, #fxPads')) return;          // la poignée et les effets gardent leurs touches
    const combo = Shortcuts.kbCombo(e);
    if (!combo) return;
    // liste déroulante : ses lettres et ses flèches servent à choisir ; curseur : ses flèches le déplacent
    if (t && t.tagName === 'SELECT' && !/^(Shift\+)?Space$|^(Mod|Alt)\+/.test(combo)) return;
    if (t && t.tagName === 'INPUT' && t.type === 'range' && /^(Shift\+)?Arrow/.test(combo)) return;
    if (t && t.closest && t.closest('#insPalette') && /^Arrow/.test(combo)) return;     // la palette garde ses flèches
    const id = Shortcuts.kbActionForEvent(e, 'app');
    if (!id) return;
    e.preventDefault();
    if (t && (t.tagName === 'BUTTON' || t.tagName === 'SELECT' || t.tagName === 'INPUT')) { try { t.blur(); } catch (er) { /* ignoré */ } }
    kbSwallowUp = e.code || e.key;                  // Espace ne doit pas aussi « cliquer » le bouton qui avait le focus
    if (e.repeat && ['tempoUp', 'tempoDown', 'patPrev', 'patNext', 'melUp', 'melDown', 'insPrev', 'insNext'].indexOf(id) === -1) return;
    runShortcut(id);
}, true);
document.addEventListener('keyup', e => {
    if (kbSwallowUp && (e.code || e.key) === kbSwallowUp) { e.preventDefault(); kbSwallowUp = null; }
}, true);

// Infobulles : chaque bouton qui a un raccourci l'affiche à la fin de son titre (« Générer … (G) »).
const KB_TITLES = {
    '#play': 'play', '#fsPlay': 'play', '#bpmUp': 'tempoUp', '#bpmDown': 'tempoDown', '#tap': 'tap', '#songToggle': 'song', '#songFollow': 'follow',
    '#patCopy': 'patCopy', '#patPaste': 'patPaste', '#editDrums': 'editSteps', '#editMel': 'editSteps', '#accMode': 'accents',
    '#drumGen': 'drumGen', '#melGen': 'melGen', '#drumRand': 'drumRand', '#melRand': 'melRand', '#melUp': 'melUp', '#melDown': 'melDown',
    '.fs-open[data-fs="drum"]': 'fsDrum', '.fs-open[data-fs="mel"]': 'fsMel', '#drumFold': 'foldDrums', '#melSetFold': 'foldMel',
    '#asideBtn': 'aside', '#savedBtn': 'saved', '#expBtn': 'export', '#importBtn': 'import', '#songTitle': 'title',
    '#newBtn': 'newProject',
    '#viewTabs [data-view="compose"]': 'viewCompose', '#viewTabs [data-view="arrange"]': 'viewArrange',
    '#arrModes [data-arr="table"]': 'viewTable', '#tbPerf': 'tablePerf', '#tbFit': 'tableFit', '#tbTake': 'tableTake', '#tbPerfGate': 'tableGate'
};
let kbTitleObs = null;
function kbDecorate(elm) {
    if (!elm || !elm.dataset || !elm.dataset.kbAction) return;
    const cur = elm.getAttribute('title') || '';
    const base = elm._kbSuffix && cur.endsWith(elm._kbSuffix) ? cur.slice(0, -elm._kbSuffix.length) : cur;
    const keys = elm.dataset.kbAction.split(',').map(i => Shortcuts.kbBinding(i)).filter(Boolean).map(c => Shortcuts.kbLabel(c));
    const suffix = keys.length ? ` (${keys.join(' / ')})` : '';
    elm._kbSuffix = suffix;
    if (base + suffix !== cur) elm.setAttribute('title', base + suffix);
}
function applyShortcutTitles() {
    if (!kbTitleObs && typeof MutationObserver !== 'undefined') kbTitleObs = new MutationObserver(list => list.forEach(m => kbDecorate(m.target)));
    Object.keys(KB_TITLES).forEach(q => document.querySelectorAll(q).forEach(elm => {
        elm.dataset.kbAction = KB_TITLES[q];
        kbDecorate(elm);
        if (kbTitleObs && !elm._kbObserved) { elm._kbObserved = true; kbTitleObs.observe(elm, { attributes: true, attributeFilter: ['title'] }); }
    }));
    document.querySelectorAll('#patBtns .pat-btn, #fsPats .pat-btn').forEach(b => {
        const c = Shortcuts.kbBinding('pat' + (+b.dataset.p + 1));
        b.title = 'Pattern ' + PAT_NAMES[+b.dataset.p] + (c ? ' (' + Shortcuts.kbLabel(c) + ')' : '');
    });
    Projects.refreshSaveButton();
    renderFsAllTip();                     // (son texte dépend de la vue : grilles ou Table de jeu)
}
function closeShortcutsPanel() {
    const m = kbModal;
    if (!m) return;
    kbModal = null;
    document.removeEventListener('keydown', m._onKey, true);
    m.remove();
    applyShortcutTitles();
    $('kbBtn').focus();
}
function openShortcutsPanel() {
    if (kbModal) return;
    const S = Shortcuts;
    const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const box = document.createElement('div');
    box.className = 'kb-modal';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'kb-h');
    let waiting = null;                               // action dont on attend la nouvelle touche
    const groups = [];
    S.KB_ACTIONS.forEach(a => { let g = groups.find(x => x.name === a.group); if (!g) groups.push(g = { name: a.group, list: [] }); g.list.push(a); });
    const label = id => { const a = S.KB_ACTIONS.find(x => x.id === id); return a ? a.label : id; };
    const render = (msg, isErr) => {
        const rows = groups.map(g => `<h3 class="kb-group">${esc(g.name)}</h3>` + g.list.map(a => {
            const c = S.kbBinding(a.id), custom = c !== a.def;
            return `<div class="kb-row${waiting === a.id ? ' is-wait' : ''}"><span class="kb-name">${esc(a.label)}</span>
                <button type="button" class="kb-key${custom ? ' is-custom' : ''}" data-kb="${a.id}" title="Cliquer puis appuyer sur la nouvelle touche (Échap : annuler ; Suppr. : aucun raccourci)">${waiting === a.id ? 'Appuyez sur une touche…' : esc(S.kbLabel(c))}</button>
                <button type="button" class="kb-reset" data-kb-reset="${a.id}" title="Revenir à ${esc(S.kbLabel(a.def))}" aria-label="Revenir au raccourci par défaut"${custom ? '' : ' hidden'}>↺</button></div>`;
        }).join('')).join('');
        const fixed = S.KB_FIXED.map(([c, t]) => `<div class="kb-row is-fixed"><span class="kb-name">${esc(t)}</span><span class="kb-key">${esc(S.kbLabel(c))}</span></div>`).join('');
        box.innerHTML = `<div class="kb-card">
            <h2 id="kb-h">Raccourcis clavier</h2>
            <p class="kb-p">Cliquez sur un raccourci puis appuyez sur la touche (ou la combinaison) voulue. Si elle servait déjà, l'autre action la perd. Les raccourcis ne jouent pas pendant la saisie de texte (le titre, la recherche) ; ⌘S sauvegarde partout. Réglage gardé sur cet appareil.</p>
            <div class="kb-status${isErr ? ' is-error' : ''}" role="status" aria-live="polite">${msg ? esc(msg) : ''}</div>
            <div class="kb-list">${rows}<h3 class="kb-group">Fixes</h3>${fixed}</div>
            <div class="kb-actions">
                <button type="button" class="kb-btn" data-kb-all="1">Tout rétablir</button>
                <button type="button" class="kb-btn kb-btn-primary" data-kb-close="1">Fermer</button>
            </div>
        </div>`;
        const w = waiting && box.querySelector(`[data-kb="${waiting}"]`);
        if (w) w.focus();
    };
    box.addEventListener('click', ev => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.kbClose) { closeShortcutsPanel(); return; }
        if (b.dataset.kbAll) { if (confirm('Rétablir tous les raccourcis par défaut ?')) { S.kbReset(); waiting = null; render('Raccourcis par défaut rétablis.'); } return; }
        if (b.dataset.kbReset) { S.kbReset(b.dataset.kbReset); waiting = null; render(`« ${label(b.dataset.kbReset)} » : ${S.kbLabel(S.kbBinding(b.dataset.kbReset))}`); return; }
        if (b.dataset.kb) { waiting = waiting === b.dataset.kb ? null : b.dataset.kb; render(waiting ? `Nouvelle touche pour « ${label(waiting)} » ?` : ''); }
    });
    box.addEventListener('pointerdown', ev => { if (ev.target === box) closeShortcutsPanel(); });
    const onKey = ev => {
        if (!kbModal) return;
        if (!waiting) {
            if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeShortcutsPanel(); }
            else if (ev.key !== 'Tab' && ev.key !== 'Enter' && ev.key !== ' ') ev.stopPropagation();
            return;
        }
        if (ev.key === 'Tab') return;
        ev.preventDefault();
        ev.stopPropagation();
        const id = waiting;
        if (ev.key === 'Escape') { waiting = null; render(''); return; }
        if (ev.key === 'Delete' || ev.key === 'Backspace') { waiting = null; S.kbSet(id, ''); render(`« ${label(id)} » n'a plus de raccourci.`); return; }
        const combo = S.kbCombo(ev);
        if (!combo) return;                           // touche de modification seule : on attend la suite
        const r = S.kbSet(id, combo);
        if (!r.ok) { render(r.error, true); return; }
        waiting = null;
        render(`« ${label(id)} » : ${S.kbLabel(combo)}${r.replaced ? ` — retiré de « ${label(r.replaced)} »` : ''}`);
    };
    box._onKey = onKey;
    document.addEventListener('keydown', onKey, true);
    kbModal = box;
    render('');
    document.body.append(box);
    const first = box.querySelector('.kb-btn-primary');
    if (first) first.focus({ preventScroll: true });
    const list = box.querySelector('.kb-card');
    if (list) list.scrollTop = 0;
}
$('kbBtn').addEventListener('click', openShortcutsPanel);

/* ---------- Tempo en direct (onglet Mixage) ---------- */
// Deux parties. « Tempo du morceau » (curseur et sauts) : modifie le projet, s'annule. « Variations en direct », provisoires :
// Élastique (écart qui revient à 0 au relâchement) et Continu (dérive en BPM par mesure).
// « Revenir au tempo du morceau » (dans le bloc et dans l'en-tête) annule tout ce qui écarte le tempo joué.
(function () {
    const KEY = 'sequenceur-tempo-direct-v1';
    let mode = 'elastic';
    try { mode = localStorage.getItem(KEY) || 'elastic'; } catch (e) { /* ignoré */ }
    function setMode(m) {
        mode = m === 'drift' ? 'drift' : 'elastic';
        $('ltModes').querySelectorAll('[data-lt]').forEach(b => { const on = b.dataset.lt === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
        document.querySelectorAll('.lt-pane').forEach(p => { p.hidden = p.dataset.ltp !== mode; });
        try { localStorage.setItem(KEY, mode); } catch (e) { /* ignoré */ }
    }
    setMode(mode);
    $('ltModes').addEventListener('click', e => { const b = e.target.closest('[data-lt]'); if (b) setMode(b.dataset.lt); });
    // Fixe
    $('ltFixed').addEventListener('input', e => { paintRange(e.target); setBpm(+e.target.value); });
    // Élastique : le curseur revient au centre (et le tempo à la base) quand on le lâche
    const el = $('ltElastic');
    let backEl = 0;
    const setElastic = v => { live.elastic = v / 100; el.value = v; paintRange(el); renderLiveTempo(); };
    el.addEventListener('input', () => { cancelAnimationFrame(backEl); setElastic(+el.value); });
    const release = () => {
        cancelAnimationFrame(backEl);
        const from = +el.value, t0 = performance.now(), dur = 350;
        const step = now => {
            const k = Math.min(1, (now - t0) / dur), v = Math.round(from * Math.pow(1 - k, 3));
            setElastic(v);
            if (k < 1) backEl = requestAnimationFrame(step);
        };
        backEl = requestAnimationFrame(step);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('change', release);
    el.addEventListener('keyup', e => { if (/^Arrow|Home|End|Page/.test(e.key)) release(); });
    // Continu
    $('ltRate').addEventListener('input', e => { live.rate = +e.target.value; paintRange(e.target); renderLiveTempo(); });
    $('ltStop').addEventListener('click', () => { live.rate = 0; $('ltRate').value = 0; paintRange($('ltRate')); renderLiveTempo(); });
    // Revenir au tempo du morceau : plus d'élastique, de dérive, de demi-temps ni de freinage
    const back = () => {
        cancelAnimationFrame(backEl);
        live.rate = 0; live.drift = 0; live.elastic = 0;
        el.value = 0; paintRange(el);
        $('ltRate').value = 0; paintRange($('ltRate'));
        if (live.fx.half) setFx('half', false);
        if (live.fx.brake) setFx('brake', false);
        renderLiveTempo();
    };
    $('ltReset').addEventListener('click', back);
    $('hdrTempoReset').addEventListener('click', back);
    $('ltKeep').addEventListener('click', () => {
        const e = Math.round(effBpm());
        live.rate = 0; live.drift = 0; $('ltRate').value = 0; paintRange($('ltRate'));
        setBpm(e);
    });
    // Par saut
    $('ltJumps').addEventListener('click', e => {
        const b = e.target.closest('[data-j]');
        if (!b) return;
        const j = b.dataset.j, v = state.bpm;
        setBpm(j === '/2' ? v / 2 : j === '*2' ? v * 2 : v + (+j));
    });
    paintRange(el); paintRange($('ltRate'));
})();

/* ---------- Effets en direct (onglet Mixage) ---------- */
// Un effet joue tant qu'on appuie sur son bouton ; avec « Verrou », un appui l'allume et un autre l'éteint.
// L'intensité règle chaque effet (fréquence du filtre, retour de l'écho, dose de disto, longueur de la répétition…).
const STUTTER_LEN = a => Math.max(1, Math.round(state.div / 4 / (a < 0.34 ? 1 : a < 0.67 ? 2 : 4)));    // un temps, un demi, un quart
// Effets du séquenceur (jeu, hauteur) ; tous les autres sont dans le moteur son (SeqAudio.setLiveFx)
const SEQ_FX = ['stutter', 'roll', 'half', 'brake', 'octUp', 'octDown'];
let brakeRaf = 0;
function runBrake(on) {                                  // « Freinage » : le tempo tombe presque à l'arrêt (bande qui ralentit), puis repart
    cancelAnimationFrame(brakeRaf);
    if (!on) { live.brake = 1; renderLiveTempo(); return; }
    const t0 = performance.now(), dur = 1600 - 1100 * live.amount, from = live.brake;
    const step = now => {
        const k = Math.min(1, (now - t0) / dur);
        live.brake = from + (0.06 - from) * (1 - Math.pow(1 - k, 2));
        renderLiveTempo();
        if (k < 1 && live.fx.brake) brakeRaf = requestAnimationFrame(step);
    };
    brakeRaf = requestAnimationFrame(step);
}
function setFx(name, on) {
    on = !!on;
    if (!!live.fx[name] === on) return;
    if (on && !SeqAudio.init()) return;
    live.fx[name] = on;
    if (name === 'stutter') live.stutter = on ? { len: STUTTER_LEN(live.amount), tick: null } : null;
    else if (name === 'brake') runBrake(on);
    else if (name === 'half') renderLiveTempo();
    else if (SEQ_FX.indexOf(name) === -1) {
        SeqAudio.setLiveTempo(stepDur(), state.div / 4);
        SeqAudio.setLiveFx(name, on, live.amount);
    }
    const b = $('fxPads').querySelector('[data-fx="' + name + '"]');
    if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
}
(function () {
    const pads = $('fxPads');
    pads.querySelectorAll('.fx-pad').forEach(b => b.setAttribute('aria-pressed', 'false'));
    const held = new Map();                            // pointeur → effet tenu
    pads.addEventListener('pointerdown', e => {
        const b = e.target.closest('.fx-pad');
        if (!b) return;
        e.preventDefault();
        const name = b.dataset.fx;
        if (live.latch) { setFx(name, !live.fx[name]); return; }
        try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
        held.set(e.pointerId, name);
        setFx(name, true);
    });
    const up = e => { const name = held.get(e.pointerId); if (!name) return; held.delete(e.pointerId); if (!live.latch) setFx(name, false); };
    pads.addEventListener('pointerup', up);
    pads.addEventListener('pointercancel', up);
    pads.addEventListener('lostpointercapture', up);
    pads.addEventListener('contextmenu', e => { if (e.target.closest('.fx-pad')) e.preventDefault(); });
    pads.addEventListener('keydown', e => {           // clavier : Entrée / Espace allument ou éteignent
        const b = e.target.closest('.fx-pad');
        if (!b || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault(); e.stopPropagation();
        setFx(b.dataset.fx, !live.fx[b.dataset.fx]);
    });
    pads.addEventListener('click', e => e.preventDefault());
    $('fxLatch').addEventListener('click', () => {
        live.latch = !live.latch;
        $('fxLatch').setAttribute('aria-pressed', live.latch ? 'true' : 'false');
        if (!live.latch) Object.keys(live.fx).forEach(k => setFx(k, false));     // sortir du verrou éteint tout
    });
    const amt = $('fxAmount');
    amt.addEventListener('input', () => {
        live.amount = +amt.value / 100;
        $('fxAmountOut').textContent = amt.value;
        paintRange(amt);
        Object.keys(live.fx).forEach(k => {
            if (!live.fx[k]) return;
            if (k === 'stutter') { if (live.stutter) live.stutter.len = STUTTER_LEN(live.amount); }
            else if (SEQ_FX.indexOf(k) === -1) SeqAudio.setLiveFx(k, true, live.amount);
        });
    });
    paintRange(amt);
})();

// Aiguillage : quelles pistes et quels instruments passent par les effets (pastilles à cocher ; « Tout », « Batterie »,
// « Mélodie », « Rien »). Réglage de l'outil, gardé dans le navigateur.
function saveRoute() { try { localStorage.setItem('sequenceur-effets-routage-v1', JSON.stringify(live.route)); } catch (e) { /* ignoré */ } }
function setRoute(kind, k, on) { live.route[kind][k] = !!on; SeqAudio.setFxRoute(kind, k, !!on); }
function renderFxRoute() {
    const box = $('fxRoute');
    if (!box) return;
    const mel = usedInstruments();
    const sig = mel.join(',') + '|' + JSON.stringify(live.route);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    const allD = DRUMS.every(d => fxRouted('d', d.id)), allM = mel.every(k => fxRouted('m', k));
    const noneD = DRUMS.every(d => !fxRouted('d', d.id)), noneM = mel.every(k => !fxRouted('m', k));
    const quick = [['all', 'Tout', allD && allM], ['drums', 'Batterie', allD && noneM], ['mel', 'Mélodie', allM && noneD], ['none', 'Rien', noneD && noneM]];
    const famCol = { body: 'var(--blue-600)', metal: 'var(--purple-600)', skin: 'var(--emerald-600)' };
    const chip = (kind, k, label, color) => `<button type="button" class="route-chip${fxRouted(kind, k) ? ' on' : ''}" data-kind="${kind}" data-k="${k}" style="--ic:${color}" aria-pressed="${fxRouted(kind, k)}" title="${label} : ${fxRouted(kind, k) ? 'passe par les effets' : 'son direct'}"><span class="dot"></span>${label}</button>`;
    box.innerHTML = `<div class="route-quick seg">${quick.map(([v, t, on]) => `<button type="button" data-q="${v}" class="${on ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="route-chips">${DRUMS.map(d => chip('d', d.id, d.name, famCol[d.fam])).join('')}</div>
        <div class="route-chips">${mel.map(k => chip('m', k, SeqAudio.TIMBRES[k].label, SeqAudio.TIMBRES[k].color)).join('')}</div>`;
}
$('fxRoute').addEventListener('click', e => {
    const q = e.target.closest('[data-q]'), c = e.target.closest('.route-chip');
    if (q) {
        const v = q.dataset.q;
        DRUMS.forEach(d => setRoute('d', d.id, v === 'all' || v === 'drums'));
        Object.keys(SeqAudio.TIMBRES).forEach(k => setRoute('m', k, v === 'all' || v === 'mel'));
    } else if (c) setRoute(c.dataset.kind, c.dataset.k, !fxRouted(c.dataset.kind, c.dataset.k));
    else return;
    saveRoute();
    renderFxRoute();
});
Object.keys(live.route.d).forEach(k => SeqAudio.setFxRoute('d', k, live.route.d[k] !== false));
Object.keys(live.route.m).forEach(k => SeqAudio.setFxRoute('m', k, live.route.m[k] !== false));

/* ---------- Colonne de réglages : largeur réglable (poignée entre la colonne et les grilles) ---------- */
(function () {
    const KEY = 'sequenceur-colonne-largeur-v1', grip = $('asideGrip'), DEF = 300, MIN = 220, MAX = 640, SHUT = 150;
    let w = DEF;
    try { const v = +localStorage.getItem(KEY); if (v >= MIN && v <= MAX) w = v; } catch (e) { /* ignoré */ }
    const apply = v => {
        w = clamp(Math.round(v), MIN, Math.min(MAX, window.innerWidth - 420));
        document.documentElement.style.setProperty('--aside-w', w + 'px');
        grip.setAttribute('aria-valuenow', w);
        requestAnimationFrame(() => fitSoon());          // (plein écran : la largeur change)
    };
    const keep = () => { try { localStorage.setItem(KEY, String(w)); } catch (e) { /* ignoré */ } };
    grip.setAttribute('aria-valuemin', MIN); grip.setAttribute('aria-valuemax', MAX);
    apply(w);
    grip.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        e.preventDefault();
        const x0 = e.clientX, w0 = w;
        try { grip.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
        document.body.classList.add('aside-resizing');
        const move = ev => {
            const nw = w0 + ev.clientX - x0;
            grip.classList.toggle('will-close', nw < SHUT);
            apply(nw);
        };
        const end = ev => {
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', end);
            grip.removeEventListener('pointercancel', end);
            document.body.classList.remove('aside-resizing');
            grip.classList.remove('will-close');
            if (w0 + ev.clientX - x0 < SHUT) { apply(w0); $('asideBtn').click(); }       // tirée presque jusqu'au bord : la colonne se replie
            keep();
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);
    });
    grip.addEventListener('dblclick', () => { apply(DEF); keep(); });
    grip.addEventListener('keydown', e => {
        const d = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0;
        if (e.key === 'Home') { e.preventDefault(); apply(DEF); keep(); return; }
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        apply(w + (e.shiftKey ? d * 4 : d)); keep();
    });
    window.addEventListener('resize', () => apply(w));
})();

/* ---------- Faux plein écran ---------- */
// 'all' : les deux grilles · 'drum' : la batterie seule · 'mel' : la mélodie seule · '' : affichage normal.
// Rien d'autre que les grilles (et une barre fine : choix des grilles, patterns, lecture, sortie) ; la hauteur des cases
// s'ajuste pour remplir l'écran (sans descendre sous un minimum lisible : au-delà, on fait défiler).
let fsMode = '', fsRaf = 0;
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
function fitFs() {
    fsRaf = 0;
    const m = mainEl;
    m.style.removeProperty('--step-h');
    m.style.removeProperty('--mh');
    if (!fsMode) return;
    document.documentElement.style.setProperty('--fs-bar', $('fsBar').offsetHeight + 'px');
    const cs = getComputedStyle(m), rem = remPx();
    const baseD = parseFloat(cs.getPropertyValue('--step-h')) * rem, baseM = parseFloat(cs.getPropertyValue('--mh')) * rem;
    const nD = fsMode === 'mel' ? 0 : DRUMS.length;
    const nM = fsMode === 'drum' ? 0 : melRowsEl.querySelectorAll('.mrow').length;
    if (!nD && !nM) return;
    const panels = [fsMode !== 'mel' && $('drumPanel'), fsMode !== 'drum' && $('melPanel')].filter(Boolean);
    const room = m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4;
    // On ajoute (ou retire) la même hauteur à toutes les cases et on cherche, par dichotomie, la plus grande qui tient dans l'écran.
    // (La hauteur réelle d'une ligne ne suit pas toujours celle des cases : boutons M / S, nom au-dessus sur téléphone…)
    const minD = 1 * rem, maxD = 4.5 * rem, minM = 0.75 * rem, maxM = 3.5 * rem;
    const apply = inc => {
        if (nD) m.style.setProperty('--step-h', (clamp(baseD + inc, minD, maxD) / rem).toFixed(3) + 'rem');
        if (nM) m.style.setProperty('--mh', (clamp(baseM + inc, minM, maxM) / rem).toFixed(3) + 'rem');
        return panels.reduce((t, p) => t + p.offsetHeight, 0) <= room;
    };
    let lo = -Math.max(baseD, baseM), hi = 4 * rem;
    if (!apply(lo)) { apply(0); return; }                     // même au plus serré ça ne tient pas : tailles normales, et on fait défiler
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (apply(mid)) lo = mid; else hi = mid; }
    apply(lo);
}
const fitSoon = () => { if (fsMode && !fsRaf) fsRaf = requestAnimationFrame(fitFs); };
function setFs(mode) {
    mode = ['all', 'drum', 'mel'].indexOf(mode) !== -1 ? mode : '';
    if (sel) closeInspector();
    if (mode && view !== 'compose') setView('compose');
    fsMode = mode;
    if (mode) document.body.dataset.fs = mode; else delete document.body.dataset.fs;
    $('fsBar').hidden = !mode;
    $('fsSeg').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.fs === mode); b.setAttribute('aria-pressed', b.dataset.fs === mode ? 'true' : 'false'); });
    fitFs();
    if (mode) { mainEl.scrollTop = 0; $('fsExit').focus({ preventScroll: true }); }
}
document.querySelectorAll('[data-fs]').forEach(b => { if (b.tagName === 'BUTTON') b.addEventListener('click', () => { if (b.id === 'fsAllBtn' && tableView()) SeqTable.togglePerf(); else setFs(b.dataset.fs); }); });
// Bouton plein écran de l'en-tête : son infobulle dit ce qu'il agrandit
function renderFsAllTip() {
    const b = $('fsAllBtn'), t = tableView() ? 'Plein écran : la Table de jeu seule' : 'Plein écran : grilles de batterie et de mélodie';
    const kb = Shortcuts.kbBinding('fsAll');
    const tip = t + (kb ? ' (' + Shortcuts.kbLabel(kb) + ')' : '');
    if (b.title !== tip) { b.title = tip; b.setAttribute('aria-label', t); }
}
$('fsExit').addEventListener('click', () => setFs(''));
$('fsPlay').addEventListener('click', () => toggle());
window.addEventListener('resize', fitSoon);
new MutationObserver(fitSoon).observe(melRowsEl, { childList: true });     // lignes de couches ajoutées ou retirées, gamme, étendue
new MutationObserver(fitSoon).observe(drumRowsEl, { childList: true });

/* ---------- Démarrage ---------- */
renderFxRoute();
try { setView(localStorage.getItem(VIEW_KEY) || 'compose'); } catch (e) { setView('compose'); }
load();
syncAll();
commitHistory();
Projects.init(projectDeps);
applyShortcutTitles();
renderFsAllTip();
updatePlayUI();
setEditing(false);
})();
