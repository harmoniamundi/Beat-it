// shortcuts.js — raccourcis clavier personnalisables de Beat it. Même mécanique que dans Chord Scales et le Carnet de notes
// (ce fichier en reprend le moteur : ui/shortcuts.js de Chord Scales). Chaque action a un raccourci par défaut ; l'utilisateur
// peut en choisir un autre (bouton ⌨ de l'en-tête). Les choix sont gardés dans le navigateur de l'appareil
// (localStorage « beatit-shortcuts-v1 ») : { idAction: combinaison }, '' = aucun raccourci.
// Une seule portée : 'app' (hors saisie de texte). Combinaison : « Mod+Alt+Shift+touche », Mod = ⌘ sur Mac, Ctrl ailleurs ;
// touche en minuscule (lettres) ou nom de touche (ArrowUp, F2, Space…). Les chiffres de la rangée du haut marchent aussi
// sans Maj sur un clavier AZERTY (« & é " ' » donnent 1 2 3 4).
// Quelques touches restent fixes (⌘Z, Échap, Tab…) : elles ne peuvent pas être prises par une autre action.

const KB_STORAGE_KEY = 'beatit-shortcuts-v1';

// group : titre de la section dans le panneau ; def : raccourci par défaut ('' = aucun).
const KB_ACTIONS = [
    { id: 'play',      scope: 'app', group: 'Lecture', label: 'Jouer / arrêter', def: 'Space' },
    { id: 'tempoUp',   scope: 'app', group: 'Lecture', label: 'Tempo + 5', def: 'Alt+ArrowUp' },
    { id: 'tempoDown', scope: 'app', group: 'Lecture', label: 'Tempo − 5', def: 'Alt+ArrowDown' },
    { id: 'tap',       scope: 'app', group: 'Lecture', label: 'Tap tempo (taper en rythme)', def: 't' },
    { id: 'metro',     scope: 'app', group: 'Lecture', label: 'Clic du métronome', def: 'm' },
    { id: 'countIn',   scope: 'app', group: 'Lecture', label: 'Compte d\'une mesure avant de jouer', def: '' },
    { id: 'song',      scope: 'app', group: 'Patterns et chanson', label: 'Mode Chanson', def: 'c' },
    { id: 'follow',    scope: 'app', group: 'Patterns et chanson', label: 'Suivre la lecture (mode Chanson)', def: 'Shift+s' },
    { id: 'pat1',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern A', def: '1' },
    { id: 'pat2',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern B', def: '2' },
    { id: 'pat3',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern C', def: '3' },
    { id: 'pat4',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern D', def: '4' },
    { id: 'pat5',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern E', def: '5' },
    { id: 'pat6',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern F', def: '6' },
    { id: 'pat7',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern G', def: '7' },
    { id: 'pat8',      scope: 'app', group: 'Patterns et chanson', label: 'Pattern H', def: '8' },
    { id: 'patPrev',   scope: 'app', group: 'Patterns et chanson', label: 'Pattern précédent', def: 'ArrowLeft' },
    { id: 'patNext',   scope: 'app', group: 'Patterns et chanson', label: 'Pattern suivant', def: 'ArrowRight' },
    { id: 'patCopy',   scope: 'app', group: 'Patterns et chanson', label: 'Copier le pattern affiché', def: 'Alt+c' },
    { id: 'patPaste',  scope: 'app', group: 'Patterns et chanson', label: 'Coller sur le pattern affiché', def: 'Alt+v' },
    { id: 'editSteps', scope: 'app', group: 'Édition', label: 'Régler les pas (afficher / masquer)', def: 'e' },
    { id: 'accents',   scope: 'app', group: 'Édition', label: 'Accents (batterie)', def: 'a' },
    { id: 'drumGen',   scope: 'app', group: 'Édition', label: 'Générer la batterie', def: 'g' },
    { id: 'melGen',    scope: 'app', group: 'Édition', label: 'Générer la mélodie', def: 'Shift+g' },
    { id: 'drumRand',  scope: 'app', group: 'Édition', label: 'Batterie au hasard', def: '' },
    { id: 'melRand',   scope: 'app', group: 'Édition', label: 'Mélodie au hasard', def: '' },
    { id: 'melUp',     scope: 'app', group: 'Édition', label: 'Mélodie : un degré plus haut', def: 'Alt+Shift+ArrowUp' },
    { id: 'melDown',   scope: 'app', group: 'Édition', label: 'Mélodie : un degré plus bas', def: 'Alt+Shift+ArrowDown' },
    { id: 'insPrev',   scope: 'app', group: 'Édition', label: 'Instrument des cases précédent', def: '' },
    { id: 'insNext',   scope: 'app', group: 'Édition', label: 'Instrument des cases suivant', def: 'i' },
    { id: 'viewCompose', scope: 'app', group: 'Affichage', label: 'Vue Composer', def: 'Alt+1' },
    { id: 'viewArrange', scope: 'app', group: 'Affichage', label: 'Vue Arranger', def: 'Alt+2' },
    { id: 'viewTable', scope: 'app', group: 'Affichage', label: 'Arranger : Liste / Table de jeu', def: 'Alt+3' },
    { id: 'fsAll',     scope: 'app', group: 'Affichage', label: 'Plein écran : les deux grilles', def: 'Shift+f' },
    { id: 'fsDrum',    scope: 'app', group: 'Affichage', label: 'Plein écran : batterie seule', def: '' },
    { id: 'fsMel',     scope: 'app', group: 'Affichage', label: 'Plein écran : mélodie seule', def: '' },
    { id: 'foldDrums', scope: 'app', group: 'Affichage', label: 'Replier / déplier la batterie', def: 'd' },
    { id: 'foldMel',   scope: 'app', group: 'Affichage', label: 'Replier / déplier la gamme et les instruments', def: 'Shift+d' },
    { id: 'aside',     scope: 'app', group: 'Affichage', label: 'Masquer / afficher la colonne de réglages', def: 'Mod+b' },
    { id: 'tabRythme', scope: 'app', group: 'Affichage', label: 'Colonne : onglet Rythme', def: '' },
    { id: 'tabMix',    scope: 'app', group: 'Affichage', label: 'Colonne : onglet Mixage', def: 'x' },
    { id: 'tabOptions', scope: 'app', group: 'Affichage', label: 'Colonne : onglet Options', def: '' },
    { id: 'tableGate', scope: 'app', group: 'Table de jeu', label: 'Ouvrir la porte qui joue', def: 'o' },
    { id: 'tablePerf', scope: 'app', group: 'Table de jeu', label: 'Mode performance (plein écran)', def: 'p' },
    { id: 'tableFit',  scope: 'app', group: 'Table de jeu', label: 'Tout voir', def: '0' },
    { id: 'tableTake', scope: 'app', group: 'Table de jeu', label: 'Enregistrer la prise', def: 'r' },
    { id: 'save',      scope: 'app', group: 'Projet', label: 'Sauvegarder le projet', def: 'Mod+s' },
    { id: 'saveAs',    scope: 'app', group: 'Projet', label: 'Sauvegarder sous…', def: 'Mod+Shift+s' },
    { id: 'newProject', scope: 'app', group: 'Projet', label: 'Nouveau projet', def: 'Alt+n' },
    { id: 'saved',     scope: 'app', group: 'Projet', label: 'Fenêtre Sauvegardes', def: 'Mod+o' },
    { id: 'export',    scope: 'app', group: 'Projet', label: 'Exporter (projet, son, MIDI)', def: 'Mod+e' },
    { id: 'import',    scope: 'app', group: 'Projet', label: 'Importer un projet', def: 'Mod+i' },
    { id: 'title',     scope: 'app', group: 'Projet', label: 'Modifier le titre du morceau', def: 'Shift+t' },
    { id: 'newProject', scope: 'app', group: 'Projet', label: 'Nouveau projet', def: '' }
];

// Raccourcis fixes (affichés dans le panneau, non modifiables) et combinaisons qu'aucune action ne peut prendre.
const KB_FIXED = [
    ['Mod+z', 'Annuler'], ['Mod+Shift+z', 'Rétablir'], ['Escape', 'Fermer la fenêtre ou les réglages du pas ; quitter le plein écran'],
    ['Enter', 'Titre : valider'], ['Tab', 'Passer d\'un bouton à l\'autre'],
    ['Delete', 'Table de jeu : supprimer la sélection'], ['Mod+d', 'Table de jeu : dupliquer'], ['Mod+c', 'Table de jeu : copier (puis ⌘V)']
];
const KB_RESERVED = new Set(['Mod+d', 'Delete', 'Backspace', 'Mod+z', 'Mod+Shift+z', 'Mod+y', 'Mod+c', 'Mod+x', 'Mod+v', 'Mod+a',
    'Escape', 'Tab', 'Shift+Tab', 'Enter', 'Shift+Enter', 'Mod+q', 'Mod+w', 'Mod+r', 'Mod+t', 'Mod+n']);

const KB_MODIFIER_KEYS = new Set(['Shift', 'Control', 'Meta', 'Alt', 'AltGraph', 'CapsLock', 'Fn', 'OS', 'Dead', 'Unidentified', 'Process']);

let KB_OVERRIDES = {};

function kbStore() { try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; } }

function kbLoad() {
    KB_OVERRIDES = {};
    const s = kbStore();
    if (!s) return;
    try {
        // Réglages enregistrés avant la correction AZERTY : une combinaison ⌥+lettre y désignait la position QWERTY de la touche
        // (⌥A noté ⌥Q) ; on la retire, l'action revient à son raccourci par défaut.
        const OLD = KB_STORAGE_KEY;            // (Chord Scales migrait ici une ancienne version ; rien à reprendre dans Beat it)
        if (OLD !== KB_STORAGE_KEY && s.getItem(OLD) !== null && s.getItem(KB_STORAGE_KEY) === null) {
            let o1 = {};
            try { o1 = JSON.parse(s.getItem(OLD) || '{}') || {}; } catch (e) { o1 = {}; }
            Object.keys(o1).forEach((k) => { if (/(^|\+)Alt\+([^+]*\+)?[a-z]$/.test(String(o1[k]))) delete o1[k]; });
            s.setItem(KB_STORAGE_KEY, JSON.stringify(o1));
            s.removeItem(OLD);
        }
        const o = JSON.parse(s.getItem(KB_STORAGE_KEY) || '{}');
        if (o && typeof o === 'object') KB_ACTIONS.forEach((a) => { if (typeof o[a.id] === 'string' && (o[a.id] === '' || !KB_RESERVED.has(o[a.id]))) KB_OVERRIDES[a.id] = o[a.id]; });
    } catch (e) { /* réglage illisible : défauts */ }
}

function kbSave() {
    const s = kbStore();
    if (!s) return;
    try { if (Object.keys(KB_OVERRIDES).length) s.setItem(KB_STORAGE_KEY, JSON.stringify(KB_OVERRIDES)); else s.removeItem(KB_STORAGE_KEY); } catch (e) { /* stockage plein ou interdit */ }
}

// Disposition du clavier : lettre produite par chaque touche physique (code « KeyQ »…). Avec ⌥ (Mac), la touche donne un caractère
// spécial (⌥A → « æ ») : on retrouve la lettre par la touche physique, mais la position physique n'est pas la même lettre selon
// le clavier (sur AZERTY, la touche « A » a le code KeyQ). On part donc d'une disposition supposée (AZERTY pour un navigateur
// en français de France ou de Belgique), corrigée par celle que donne le navigateur (Chrome) et par chaque lettre tapée.
const KB_LAYOUT = {};
const KB_AZERTY = { KeyQ: 'a', KeyA: 'q', KeyW: 'z', KeyZ: 'w', Semicolon: 'm', KeyM: '' };
function kbLayoutGuess() {
    let langs = [];
    try { langs = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []; } catch (e) { langs = []; }
    const first = String(langs[0] || '').toLowerCase();
    if (/^fr(-(fr|be|lu|mc))?$/.test(first)) Object.assign(KB_LAYOUT, KB_AZERTY);
}
function kbLearn(ev) {
    if (!ev || ev.altKey || ev.metaKey || ev.ctrlKey || typeof ev.code !== 'string' || typeof ev.key !== 'string') return;
    if ((/^Key[A-Z]$/.test(ev.code) || ev.code === 'Semicolon') && ev.key.length === 1) KB_LAYOUT[ev.code] = /^[a-z]$/i.test(ev.key) ? ev.key.toLowerCase() : '';
}
function kbLetterOf(code) {
    if (Object.prototype.hasOwnProperty.call(KB_LAYOUT, code)) return KB_LAYOUT[code] || null;
    const m = /^Key([A-Z])$/.exec(code);
    return m ? m[1].toLowerCase() : null;
}
kbLayoutGuess();
try {
    if (typeof navigator !== 'undefined' && navigator.keyboard && navigator.keyboard.getLayoutMap) {
        navigator.keyboard.getLayoutMap().then((map) => map.forEach((v, k) => { if ((/^Key[A-Z]$/.test(k) || k === 'Semicolon') && typeof v === 'string' && v.length === 1) KB_LAYOUT[k] = /^[a-z]$/i.test(v) ? v.toLowerCase() : ''; })).catch(() => {});
    }
} catch (e) { /* pas d'API de disposition */ }
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', kbLearn, true);

// Combinaison d'un événement clavier ({ key, code, shiftKey|shift, metaKey|meta, ctrlKey|ctrl, altKey|alt }) ; null pour une touche de modification seule.
function kbCombo(ev) {
    if (!ev || typeof ev.key !== 'string' || KB_MODIFIER_KEYS.has(ev.key)) return null;
    const shift = !!(ev.shiftKey || ev.shift), meta = !!(ev.metaKey || ev.meta), ctrl = !!(ev.ctrlKey || ev.ctrl), alt = !!(ev.altKey || ev.alt);
    let key = ev.key;
    // Avec ⌥ (Mac), la touche donne un caractère spécial (⌥N → « ˜ ») : on garde la touche physique, plus lisible.
    if (alt && typeof ev.code === 'string') {
        let m;
        const letter = kbLetterOf(ev.code);
        if (/^[a-z]$/i.test(key)) key = key.toLowerCase(); // Windows / Linux : Alt laisse la lettre telle quelle (selon la disposition)
        else if (letter) key = letter;                    // Mac : ⌥ donne un caractère spécial ; lettre de la touche selon la disposition
        else if ((m = /^Digit(\d)$/.exec(ev.code))) key = m[1];
        else if (ev.code === 'Space') key = ' '; // ⌥Espace donne une espace insécable
    }
    if (key === ' ') key = 'Space';
    const printable = key.length === 1;
    const letter = printable && /^[a-z]$/i.test(key);
    if (printable) key = key.toLowerCase();
    const parts = [];
    if (meta || ctrl) parts.push('Mod');
    if (alt) parts.push('Alt');
    if (shift && (!printable || letter)) parts.push('Shift'); // « # », « . »… s'obtiennent souvent avec Maj : Maj ne compte pas pour eux
    parts.push(key);
    return parts.join('+');
}

function kbBinding(id) {
    if (Object.prototype.hasOwnProperty.call(KB_OVERRIDES, id)) return KB_OVERRIDES[id];
    const a = KB_ACTIONS.find(x => x.id === id);
    return a ? a.def : '';
}

function kbBindings() { const o = {}; KB_ACTIONS.forEach((a) => { o[a.id] = kbBinding(a.id); }); return o; }

// Action liée à une combinaison (dans la portée `scope` si donnée) ; une lettre avec Maj retombe sur la lettre seule si Maj+lettre n'est pas pris.
function kbActionFor(combo, scope) {
    if (!combo) return null;
    const find = (c) => { const a = KB_ACTIONS.find(x => (!scope || x.scope === scope) && kbBinding(x.id) === c); return a ? a.id : null; };
    let id = find(combo);
    if (!id && /(^|\+)Shift\+[a-z]$/.test(combo)) {
        const plain = combo.replace('Shift+', '');
        if (!KB_ACTIONS.some(x => (!scope || x.scope === scope) && kbBinding(x.id) === combo)) id = find(plain);
    }
    return id;
}

// Action d'un événement clavier : la combinaison telle quelle, puis, pour une touche de la rangée des chiffres sans Maj qui donne
// un autre signe (AZERTY : « & é " ' ( »…), le chiffre de la touche — sauf si ce signe a lui-même un raccourci (« - » = bémol).
function kbActionForEvent(ev, scope) {
    const c = kbCombo(ev);
    if (!c) return null;
    const id = kbActionFor(c, scope);
    if (id) return id;
    const m = typeof ev.code === 'string' && /^Digit(\d)$/.exec(ev.code);
    if (m && ev.key !== m[1] && !(ev.altKey || ev.alt)) {
        const parts = c.split('+'); parts[parts.length - 1] = m[1];
        return kbActionFor(parts.filter(x => x !== 'Shift').join('+'), scope);
    }
    return null;
}

function kbMatch(ev, id) { const a = KB_ACTIONS.find(x => x.id === id); return !!a && kbActionForEvent(ev, a.scope) === id; }

// Change le raccourci d'une action. Renvoie { ok, error?, replaced? } ; une action qui avait déjà cette combinaison la perd (replaced = son id).
function kbSet(id, combo) {
    const a = KB_ACTIONS.find(x => x.id === id);
    if (!a) return { ok: false, error: 'Action inconnue.' };
    if (combo && KB_RESERVED.has(combo)) return { ok: false, error: `${kbLabel(combo)} est réservé (raccourci fixe ou du navigateur).` };
    let replaced = null; // seule une action de la même portée perd la touche (portées distinctes : touches indépendantes)
    if (combo) KB_ACTIONS.forEach((x) => { if (x.id !== id && x.scope === a.scope && kbBinding(x.id) === combo) { replaced = x.id; KB_OVERRIDES[x.id] = ''; } });
    if (combo === a.def) delete KB_OVERRIDES[id]; else KB_OVERRIDES[id] = combo || '';
    kbTidy();
    kbSave();
    return { ok: true, replaced };
}

function kbReset(id) {
    if (id) {
        const a = KB_ACTIONS.find(x => x.id === id);
        if (!a) return { ok: false };
        return kbSet(id, a.def);
    }
    KB_OVERRIDES = {};
    kbSave();
    return { ok: true };
}

// Les surcharges égales au défaut ne sont pas gardées.
function kbTidy() { Object.keys(KB_OVERRIDES).forEach((k) => { const a = KB_ACTIONS.find(x => x.id === k); if (a && KB_OVERRIDES[k] === a.def) delete KB_OVERRIDES[k]; }); }

function kbIsMac() {
    try { return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || ''); } catch (e) { return true; }
}

const KB_KEY_NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espace', Enter: 'Entrée', Escape: 'Échap', Delete: 'Suppr.', Backspace: '⌫', Tab: 'Tab',
    PageUp: 'Page ↑', PageDown: 'Page ↓', Home: 'Début', End: 'Fin', Insert: 'Inser' };

// Texte lisible d'une combinaison : « ⌘S », « ⇧N », « Ctrl+S » hors Mac ; '—' sans raccourci.
function kbLabel(combo, mac) {
    if (!combo) return '—';
    if (mac === undefined) mac = kbIsMac();
    const parts = combo.split('+');
    let key = parts.pop();
    if (key === '') key = '+'; // touche « + » : « Mod++ »
    key = KB_KEY_NAMES[key] || (key.length === 1 ? key.toUpperCase() : key);
    const mods = parts.filter(Boolean);
    if (mac) return mods.map(m => ({ Mod: '⌘', Alt: '⌥', Shift: '⇧' })[m] || m).join('') + key;
    return mods.map(m => ({ Mod: 'Ctrl', Alt: 'Alt', Shift: 'Maj' })[m] || m).concat([key]).join('+');
}

// « (clavier : N) » pour les infobulles, ou '' si l'action n'a pas de raccourci.
function kbHint(id) { const c = kbBinding(id); return c ? ` (clavier : ${kbLabel(c)})` : ''; }

kbLoad();

const Shortcuts = { KB_ACTIONS, KB_FIXED, KB_RESERVED, KB_STORAGE_KEY, kbLoad, kbCombo, kbBinding, kbBindings, kbActionFor, kbActionForEvent, kbMatch, KB_LAYOUT, kbSet, kbReset, kbLabel, kbHint, kbIsMac };

if (typeof module !== 'undefined' && module.exports) module.exports = Shortcuts;
