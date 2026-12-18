// table.js — la Table de jeu : deuxième mode de l'Arrangeur, à côté de la Liste.
// On pose librement des blocs (un pattern, un dé, un compteur, un silence…) sur une toile, on les relie par des flèches,
// et la lecture suit les flèches. Tout se modifie pendant la lecture : le changement compte au prochain passage de bloc.
//
// Ce fichier contient :
//   - le modèle (state.board, nettoyé par clean) : { blocks, links, end, next }
//       bloc  : { id, k : 'pat' | 'dice' | 'count' | 'rest', x, y, p (pattern), r (mesures), g (porte), v (variation),
//                 m (sorties : 'rnd' hasard, 'alt' alternance, 'pick' au choix), n (compteur), s (départ), lane (tête : 'all' | 'd' | 'm') }
//       flèche : { id, a (bloc de départ), b (bloc d'arrivée), w (poids 1–5), fx (transition sur le dernier temps) }
//   - le moteur de parcours (une ou deux têtes de lecture), appelé pas à pas par sequencer.js ;
//   - l'interface (toile, palette, inspecteur, mini-carte, mode performance).
// sequencer.js le branche avec SeqTable.init(deps).

const SeqTable = (function () {
'use strict';

const G = 24, BH = 72, IW = 72;                       // pas de la grille, hauteur d'un bloc, largeur d'un bloc instantané
const REPS = [1, 2, 4, 8], KINDS = ['pat', 'dice', 'count', 'rest'], MODES = ['rnd', 'alt', 'pick'], LANES = ['all', 'd', 'm'];
const FX = [['', 'Aucune'], ['lp', 'Filtre ↓'], ['hp', 'Filtre ↑'], ['echo', 'Écho'], ['verb', 'Réverb'], ['roll', 'Roulement'],
    ['brake', 'Freinage'], ['stutter', 'Répétition'], ['crush', 'Bitcrush']];
const FX_IDS = FX.map(f => f[0]);
const PAT_COLORS = ['#3b82f6', '#a855f7', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#84cc16'];
const NAMES = 'ABCDEFGH';
const SNAP_KEY = 'sequenceur-table-aimant-v1', VIEW_KEY = 'sequenceur-table-vue-v1';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const blockW = b => (b.k === 'pat' || b.k === 'rest') ? 112 + 40 * Math.log2(b.r || 1) : IW;
const playable = b => !!b && (b.k === 'pat' || b.k === 'rest');
const SELF = { self: true };

/* ---------- Modèle ---------- */
function clean(raw) {
    const out = { blocks: [], links: [], end: 'loop', next: 1 };
    if (!raw || typeof raw !== 'object') return out;
    if (raw.end === 'stop') out.end = 'stop';
    const ids = new Set();
    let max = 0;
    (Array.isArray(raw.blocks) ? raw.blocks : []).slice(0, 300).forEach(b => {
        if (!b || typeof b !== 'object' || !Number.isFinite(b.id) || ids.has(Math.round(b.id))) return;
        const k = KINDS.indexOf(b.k) !== -1 ? b.k : 'pat';
        const o = { id: Math.round(b.id), k,
            x: Number.isFinite(b.x) ? Math.round(clamp(b.x, -50000, 50000)) : 0,
            y: Number.isFinite(b.y) ? Math.round(clamp(b.y, -50000, 50000)) : 0 };
        if (k === 'pat') {
            o.p = Number.isFinite(b.p) ? clamp(Math.round(b.p), 0, 7) : 0;
            o.g = !!b.g; o.v = !!b.v;
            o.m = MODES.indexOf(b.m) !== -1 ? b.m : 'rnd';
        }
        if (k === 'pat' || k === 'rest') o.r = REPS.indexOf(b.r) !== -1 ? b.r : 1;
        if (k === 'count') o.n = Number.isFinite(b.n) ? clamp(Math.round(b.n), 1, 16) : 3;
        o.s = !!b.s;
        o.lane = LANES.indexOf(b.lane) !== -1 ? b.lane : 'all';
        ids.add(o.id); max = Math.max(max, o.id);
        out.blocks.push(o);
    });
    const pairs = new Set();
    (Array.isArray(raw.links) ? raw.links : []).slice(0, 600).forEach(l => {
        if (!l || !Number.isFinite(l.id) || !ids.has(l.a) || !ids.has(l.b)) return;
        const key = l.a + '>' + l.b;
        if (pairs.has(key)) return;
        pairs.add(key);
        const o = { id: Math.round(l.id), a: l.a, b: l.b, w: Number.isFinite(l.w) ? clamp(Math.round(l.w), 1, 5) : 1,
            fx: FX_IDS.indexOf(l.fx) !== -1 ? l.fx : '' };
        max = Math.max(max, o.id);
        out.links.push(o);
    });
    out.next = Math.max(max + 1, Number.isFinite(raw.next) ? Math.round(raw.next) : 1);
    return out;
}

let D = null;                                       // dépendances (sequencer.js)
const B_ = () => D.board();
const byId = (B, id) => B.blocks.find(b => b.id === id) || null;
const outsOf = (B, id) => B.links.filter(l => l.a === id).sort((x, y) => x.id - y.id);
const insOf = (B, id) => B.links.filter(l => l.b === id);
const linkOf = (B, id) => B.links.find(l => l.id === id) || null;
const hasPlayable = () => !!D && B_().blocks.some(playable);

/* ---------- Moteur de parcours ---------- */
// Une tête de lecture : le bloc qui joue (cur), quand il a commencé (start, en pas), sa durée (len), le prochain bloc décidé (nx).
// Le prochain bloc est choisi dès l'entrée dans un bloc (pour annoncer la suite à l'écran, raccorder les notes tenues et lancer
// la transition de la flèche) ; si la table a changé entre-temps, on le choisit à nouveau à la fin du bloc.
let rev = 0;                                        // numéro de version de la table (chaque modification l'augmente)
const W = { heads: [], from: null, take: null };

const mkHead = (startId, part) => ({ startId, part, cur: null, snap: null, start: 0, len: 1, nx: null, rev: -1,
    cnt: {}, alt: {}, open: false, pick: null, queued: null, jump: null, ended: false });

// Flèche prise à la sortie du bloc b (ou SELF : le bloc recommence ; null : fin du chemin). det : choix sans hasard (export, envoi vers la liste)
function choose(h, B, b, det) {
    if (b.k === 'pat' && b.g && !h.open && !det) return SELF;          // porte fermée : le pattern tourne
    const outs = outsOf(B, b.id);
    if (!outs.length) return null;
    if (b.k === 'count') {
        const c = h.cnt[b.id] || 0;
        if (outs.length < 2 || c < b.n) { h.cnt[b.id] = outs.length < 2 ? 0 : c + 1; return outs[0]; }
        h.cnt[b.id] = 0;
        return outs[1];
    }
    if (outs.length === 1) {
        if (b.k === 'pat' && b.m === 'pick' && !det && h.pick !== outs[0].id) return SELF;
        return outs[0];
    }
    const mode = b.k === 'dice' ? 'rnd' : b.m;
    if (mode === 'pick') {
        if (det) return outs[0];
        return outs.find(l => l.id === h.pick) || SELF;
    }
    if (mode === 'alt') { const i = (h.alt[b.id] || 0) % outs.length; h.alt[b.id] = i + 1; return outs[i]; }
    if (det) return outs.reduce((m, l) => l.w > m.w ? l : m, outs[0]);
    let r = Math.random() * outs.reduce((t, l) => t + l.w, 0);
    for (const l of outs) { r -= l.w; if (r < 0) return l; }
    return outs[outs.length - 1];
}
// Suit une flèche jusqu'au prochain bloc qui dure (à travers dés et compteurs) → { id, link } ou null
function resolve(h, B, link, det) {
    let l = link, hops = 0;
    while (l && hops++ < 32) {
        const t = byId(B, l.b);
        if (!t) return null;
        if (playable(t)) return { id: t.id, link: link && link.id != null ? link : null };
        const c = choose(h, B, t, det);
        if (!c || c === SELF) return null;
        l = c;
    }
    return null;
}
function decide(h, B) {
    const b = byId(B, h.cur);
    if (!b) return null;
    const c = choose(h, B, b, false);
    if (c === SELF) return { id: b.id, link: null, self: true };
    if (!c) return null;
    return resolve(h, B, c, false);
}
function enterAt(h, id, t0, B, depth) {
    let b = byId(B, id);
    if (b && !playable(b)) { const r = resolve(h, B, { b: id }, false); b = r ? byId(B, r.id) : null; }
    if (!b) {
        if (B.end === 'loop' && !depth && id !== h.startId && byId(B, h.startId)) return enterAt(h, h.startId, t0, B, 1);
        h.ended = true;
        return;
    }
    h.open = false; h.pick = null;
    h.cur = b.id;
    h.snap = { k: b.k, p: b.p, r: b.r || 1, v: !!b.v, g: !!b.g };
    h.start = t0;
    h.len = (b.r || 1) * D.div();
    h.nx = decide(h, B);
    h.rev = rev;
    if (W.take && h === W.heads[0]) W.take.push({ p: b.k === 'pat' ? b.p : -1, r: b.r || 1 });
}
function advance(h, B) {
    const t0 = h.start + h.len;
    let id = null;
    if (h.queued != null && byId(B, h.queued)) { id = h.queued; h.queued = null; }
    else {
        if (h.rev !== rev || (h.nx && !byId(B, h.nx.id))) h.nx = decide(h, B);
        if (h.nx) id = h.nx.id;
    }
    if (id == null) {
        if (B.end === 'loop' && byId(B, h.startId)) id = h.startId;
        else { h.ended = true; return; }
    }
    enterAt(h, id, t0, B);
}
// Têtes au départ : depuis un bloc choisi (« Jouer d'ici »), sinon les blocs « Départ » (un départ Batterie + un départ Mélodie
// = deux têtes), sinon le bloc le plus à gauche.
function headPlan(fromId) {
    const B = B_();
    if (fromId != null && byId(B, fromId)) return [{ id: fromId, part: 'all' }];
    const starts = B.blocks.filter(b => b.s);
    const dS = starts.find(b => b.lane === 'd'), mS = starts.find(b => b.lane === 'm');
    if (dS && mS) return [{ id: dS.id, part: 'd' }, { id: mS.id, part: 'm' }];
    if (starts.length) return [{ id: (starts.find(b => b.lane === 'all') || starts[0]).id, part: 'all' }];
    const first = B.blocks.slice().sort((a, b) => a.x - b.x || a.y - b.y)[0];
    return first ? [{ id: first.id, part: 'all' }] : [];
}
function reset(fromId) {
    W.heads = [];
    W.from = fromId == null ? null : fromId;
}
function step(t) {
    const B = B_(), div = D.div(), out = [];
    if (!W.heads.length) W.heads = headPlan(W.from).map(p => mkHead(p.id, p.part));
    W.heads.forEach(h => {
        if (h.ended) { out.push({ end: true, part: h.part }); return; }
        let entered = false;
        if (h.cur == null) { enterAt(h, h.startId, t, B); entered = true; }
        if (h.jump != null && !h.ended) { const j = h.jump; h.jump = null; enterAt(h, j, t, B); entered = true; }
        let guard = 0;
        while (!h.ended && t - h.start >= h.len && guard++ < 64) { advance(h, B); entered = true; }
        if (h.ended) { out.push({ end: true, part: h.part }); return; }
        const n = t - h.start, left = h.len - n, nb = h.nx ? byId(B, h.nx.id) : null, lk = h.nx && h.nx.link ? linkOf(B, h.nx.link.id) : null;
        out.push({
            bid: h.cur, pi: h.snap.k === 'pat' ? h.snap.p : -1, n, left, len: h.len, part: h.part, vary: h.snap.v,
            link: nb && nb.k === 'pat' ? nb.p : -1, next: h.nx ? h.nx.id : null, linkId: lk ? lk.id : null,
            trans: lk && lk.fx && left <= div / 4 ? lk.fx : '', enter: entered && n === 0, queued: h.queued,
            wait: !!(h.nx && h.nx.self && (h.snap.g || (byId(B, h.cur) || {}).m === 'pick'))
        });
    });
    return out;
}
// Têtes concernées par un clic sur le bloc id : celles qui jouent dans la même partie de la table (blocs reliés entre eux)
function headsFor(id) {
    const B = B_(), comp = new Set([id]), todo = [id];
    while (todo.length) {
        const x = todo.pop();
        B.links.forEach(l => {
            if (l.a === x && !comp.has(l.b)) { comp.add(l.b); todo.push(l.b); }
            if (l.b === x && !comp.has(l.a)) { comp.add(l.a); todo.push(l.a); }
        });
    }
    const live = W.heads.filter(h => !h.ended);
    const hs = live.filter(h => comp.has(h.cur));
    return hs.length ? hs : live.slice(0, 1);
}
function queueBlock(id) { headsFor(id).forEach(h => { h.queued = h.queued === id ? null : id; }); }
function jumpTo(id) { headsFor(id).forEach(h => { h.jump = id; h.queued = null; }); }
function openGate() {
    const B = B_();
    let any = false;
    W.heads.forEach(h => { if (!h.ended && h.snap && h.snap.g && !h.open) { h.open = true; h.nx = decide(h, B); h.rev = rev; any = true; } });
    return any;
}
function pickLink(lid) {
    const B = B_(), l = linkOf(B, lid);
    if (!l) return false;
    let any = false;
    W.heads.forEach(h => { if (!h.ended && h.cur === l.a) { h.pick = lid; h.nx = decide(h, B); h.rev = rev; any = true; } });
    return any;
}
// Chemin sans hasard depuis un départ (export, « Vers la liste ») : le plus gros poids, la 1re sortie « au choix », les portes
// ouvertes, les compteurs et les alternances comptés pour de vrai ; s'arrête au bout, à la première redite, ou à 64 mesures.
function simulate(startId, part) {
    const B = B_(), h = mkHead(startId, part), S = [], seen = new Set();
    let b = byId(B, startId);
    if (b && !playable(b)) { const r = resolve(h, B, { b: startId }, true); b = r ? byId(B, r.id) : null; }
    let bars = 0, guard = 0;
    while (b && bars < 64 && guard++ < 256) {
        const key = b.id + '|' + JSON.stringify(h.cnt) + '|' + JSON.stringify(h.alt);
        if (seen.has(key)) break;
        seen.add(key);
        S.push({ p: b.k === 'pat' ? b.p : -1, r: b.r || 1, v: !!b.v });
        bars += b.r || 1;
        const c = choose(h, B, b, true);
        if (!c || c === SELF) break;
        const r = resolve(h, B, c, true);
        b = r ? byId(B, r.id) : null;
    }
    return S;
}
function flattenHeads() {
    return headPlan(null).map(p => ({ part: p.part, S: simulate(p.id, p.part) })).filter(x => x.S.length);
}

/* ---------- Interface ---------- */
let built = false, dirty = true, wrap, world, svg, linkLayer, ballEl, tmpPath, miniCv, insp, lassoEl;
const V = { x: 40, y: 40, z: 1 };
let sel = new Set(), selLink = null, snapMode = 'magnet', lassoTool = false, clip = null, perf = false;
const els = new Map(), linkEls = new Map();
let lastHits = null, ballRaf = 0, lastClick = { id: null, t: 0 };

try { const s = localStorage.getItem(SNAP_KEY); if (['free', 'grid', 'magnet'].indexOf(s) !== -1) snapMode = s; } catch (e) { /* défaut */ }
let viewSaved = false;
try { const v = JSON.parse(localStorage.getItem(VIEW_KEY)); if (v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) { Object.assign(V, v); viewSaved = true; } } catch (e) { /* défaut */ }

const $ = id => document.getElementById(id);
const visible = () => document.body.dataset.view === 'arrange' && document.body.dataset.arr === 'table';
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); return e; };

function commit() {
    rev++;
    D.save();
    render();
}
function toWorld(cx, cy) { const r = wrap.getBoundingClientRect(); return { x: (cx - r.left - V.x) / V.z, y: (cy - r.top - V.y) / V.z }; }
const snapV = v => Math.round(v / G) * G;
function overlaps(B, x, y, w, skip) {
    return B.blocks.some(b => !skip.has(b.id) && x < b.x + blockW(b) + 8 && x + w + 8 > b.x && y < b.y + BH + 8 && y + BH + 8 > b.y);
}
function freeSpot(B, x, y, w, skip) {
    let yy = y, guard = 0;
    while (overlaps(B, x, yy, w, skip || new Set()) && guard++ < 40) yy += BH + G;
    return yy;
}
function addBlock(spec, x, y) {
    const B = B_(), b = Object.assign({ id: B.next++, k: 'pat', x: 0, y: 0, s: false, lane: 'all' }, spec);
    if (b.k === 'pat') { b.p = b.p == null ? D.cur() : b.p; b.g = !!b.g; b.v = !!b.v; b.m = b.m || 'rnd'; }
    if (b.k === 'pat' || b.k === 'rest') b.r = b.r || 1;
    if (b.k === 'count') b.n = b.n || 3;
    b.x = x; b.y = y;
    B.blocks.push(b);
    return b;
}
function linkExists(B, a, b) { return B.links.some(l => l.a === a && l.b === b); }
function addLink(a, b, w, fx) {
    const B = B_();
    if (linkExists(B, a, b)) return B.links.find(l => l.a === a && l.b === b);
    const l = { id: B.next++, a, b, w: w || 1, fx: fx || '' };
    B.links.push(l);
    return l;
}
// Retirer des blocs du chemin en le recousant : ce qui arrivait sur le bloc repart vers ce qui en sortait (A → X → B devient A → B)
function unthread(id) {
    const B = B_(), ins = insOf(B, id).filter(l => l.a !== id), outs = outsOf(B, id).filter(l => l.b !== id);
    B.links = B.links.filter(l => l.a !== id && l.b !== id);
    ins.forEach(p => outs.forEach(s => { if (!linkExists(B, p.a, s.b)) B.links.push({ id: B.next++, a: p.a, b: s.b, w: p.w, fx: p.fx }); }));
}
function removeBlocks(ids) {
    const B = B_();
    ids.forEach(id => { unthread(id); B.blocks = B.blocks.filter(b => b.id !== id); });
    ids.forEach(id => sel.delete(id));
}
function detach(ids) { ids.forEach(unthread); }
function insertInto(l, id) {
    const B = B_();
    B.links = B.links.filter(x => x !== l);
    addLink(l.a, id, l.w, l.fx);
    addLink(id, l.b, 1, '');
}
function duplicate(ids, dx, dy) {
    const B = B_(), map = new Map();
    ids.forEach(id => {
        const b = byId(B, id);
        if (!b) return;
        const c = Object.assign({}, b, { id: B.next++, x: b.x + dx, y: b.y + dy, s: false });
        B.blocks.push(c);
        map.set(id, c.id);
    });
    B.links.filter(l => map.has(l.a) && map.has(l.b)).forEach(l => B.links.push({ id: B.next++, a: map.get(l.a), b: map.get(l.b), w: l.w, fx: l.fx }));
    return Array.from(map.values());
}

function build() {
    built = true;
    wrap = $('tbWrap'); world = $('tbWorld'); insp = $('tbInsp'); miniCv = $('tbMini');
    svg = $('tbLinks');
    const defs = svgEl('defs');
    [['tbArr', '#6b7280'], ['tbArrTie', '#10b981'], ['tbArrSel', '#60a5fa'], ['tbArrNext', '#fbbf24']].forEach(([id, c]) => {
        const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' });
        m.setAttribute('markerWidth', '12'); m.setAttribute('markerHeight', '12');
        m.append(svgEl('path', { d: 'M0 0L10 5L0 10z', fill: c }));
        defs.append(m);
    });
    linkLayer = svgEl('g');
    tmpPath = svgEl('path', { class: 'ln tmp', 'marker-end': 'url(#tbArrSel)' });
    tmpPath.style.display = 'none';
    ballEl = svgEl('circle', { class: 'tb-ball', r: '7' });
    ballEl.style.display = 'none';
    svg.append(defs, linkLayer, tmpPath, ballEl);
    lassoEl = mk('div', 'tb-lasso'); lassoEl.hidden = true; wrap.append(lassoEl);

    // Palette : A à H
    const pal = $('tbPalette');
    for (let k = 0; k < 8; k++) {
        const c = mk('button', 'tb-chip', NAMES[k]);
        c.type = 'button'; c.dataset.add = 'pat'; c.dataset.p = k;
        c.style.setProperty('--c', PAT_COLORS[k]);
        c.title = 'Pattern ' + NAMES[k] + ' : glisser sur la table, ou cliquer pour l\'ajouter après le bloc choisi';
        pal.append(c);
    }
    document.querySelectorAll('#tbPalette, #tbSpecials').forEach(p => p.addEventListener('pointerdown', paletteDown));
    $('tbSnap').addEventListener('click', e => { const b = e.target.closest('[data-snap]'); if (!b) return; snapMode = b.dataset.snap; try { localStorage.setItem(SNAP_KEY, snapMode); } catch (er) { /* ignoré */ } renderBar(); });
    $('tbEnd').addEventListener('click', e => { const b = e.target.closest('[data-end]'); if (!b) return; B_().end = b.dataset.end; commit(); });
    $('tbLasso').addEventListener('click', () => { lassoTool = !lassoTool; renderBar(); });
    $('tbZoomIn').addEventListener('click', () => zoomAt(1.25));
    $('tbZoomOut').addEventListener('click', () => zoomAt(0.8));
    $('tbFit').addEventListener('click', fit);
    $('tbFromList').addEventListener('click', fromList);
    $('tbToList').addEventListener('click', toList);
    $('tbTake').addEventListener('click', () => setTake(!W.take));
    $('tbPerf').addEventListener('click', () => setPerf(!perf));
    $('tbPerfExit').addEventListener('click', () => setPerf(false));
    $('tbPerfPlay').addEventListener('click', () => D.toggle());
    $('tbPerfGate').addEventListener('click', () => { if (!openGate()) D.toast('Aucune porte ne joue en ce moment.'); });

    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onUp);
    wrap.addEventListener('wheel', onWheel, { passive: false });
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    insp.addEventListener('click', onInsp);
    insp.addEventListener('change', onInsp);
    insp.addEventListener('pointerdown', e => e.stopPropagation());
    miniCv.addEventListener('pointerdown', miniDown);
    window.addEventListener('resize', () => { if (visible()) { applyView(); } });
}

/* --- Dessin --- */
function applyView(keep) {
    world.style.transform = 'translate(' + V.x + 'px,' + V.y + 'px) scale(' + V.z + ')';
    wrap.style.backgroundSize = (G * V.z) + 'px ' + (G * V.z) + 'px';
    wrap.style.backgroundPosition = V.x + 'px ' + V.y + 'px';
    drawMini();
    if (!keep) return;                               // (seule une vue réglée — geste, zoom, « Tout voir » — est mémorisée)
    viewSaved = true;
    clearTimeout(applyView.t);
    applyView.t = setTimeout(() => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(V)); } catch (e) { /* ignoré */ } }, 300);
}
function blockEl(b) {
    const e = mk('div', 'tb-block k-' + b.k);
    e.dataset.id = b.id;
    e.setAttribute('role', 'button');
    e.tabIndex = -1;
    const head = mk('div', 'tb-head');
    if (b.k === 'pat') {
        e.style.setProperty('--c', PAT_COLORS[b.p]);
        head.append(mk('b', 'tb-name', NAMES[b.p]), mk('span', 'tb-rep', b.r > 1 ? '×' + b.r : ''));
        const fl = mk('span', 'tb-flags', (b.g ? '‖' : '') + (b.v ? '~' : '') + (b.m === 'pick' ? '☝' : b.m === 'alt' ? '⇅' : ''));
        head.append(fl);
        const cv = mk('canvas', 'tb-thumb');
        D.drawThumb(cv, b.p);
        e.append(head, cv);
        e.setAttribute('aria-label', 'Bloc ' + NAMES[b.p] + ', ' + b.r + ' mesure' + (b.r > 1 ? 's' : '') + (b.g ? ', porte' : '') + (b.v ? ', variation' : ''));
        if (!D.patHas(b.p)) e.classList.add('empty');
    } else if (b.k === 'rest') {
        head.append(mk('b', 'tb-name', 'Silence'), mk('span', 'tb-rep', b.r > 1 ? '×' + b.r : ''));
        e.append(head);
        e.setAttribute('aria-label', 'Silence, ' + b.r + ' mesure' + (b.r > 1 ? 's' : ''));
    } else if (b.k === 'dice') {
        e.append(mk('span', 'tb-glyph', '⚄'), mk('span', 'tb-cap', 'Dé'));
        e.setAttribute('aria-label', 'Dé : sortie au hasard');
    } else {
        e.append(mk('span', 'tb-glyph', b.n + '×'), mk('span', 'tb-cap', 'Compteur'));
        e.setAttribute('aria-label', 'Compteur : ' + b.n + ' fois par la première sortie, puis la deuxième');
    }
    if (b.k === 'pat' || b.k === 'rest') { const pr = mk('div', 'tb-prog'); pr.append(mk('i')); e.append(pr); }
    if (b.s) e.append(mk('span', 'tb-start', '▶' + (b.lane === 'd' ? ' Batterie' : b.lane === 'm' ? ' Mélodie' : '')));
    const port = mk('span', 'tb-port');
    port.title = 'Tirer une flèche vers un autre bloc';
    e.append(port);
    e.style.left = b.x + 'px'; e.style.top = b.y + 'px'; e.style.width = blockW(b) + 'px';
    return e;
}
function render() {
    if (!D) return;
    if (!built) build();
    if (!visible()) { dirty = true; renderBar(); return; }
    dirty = false;
    const B = B_();
    world.querySelectorAll('.tb-block').forEach(e => e.remove());
    els.clear();
    B.blocks.forEach(b => { const e = blockEl(b); els.set(b.id, e); world.append(e); });
    sel.forEach(id => { if (!els.has(id)) sel.delete(id); });
    if (selLink != null && !linkOf(B, selLink)) selLink = null;
    drawLinks();
    renderSel();
    applyView();
    renderBar();
    $('tbEmpty').hidden = B.blocks.length > 0;
    if (lastHits) markHits(lastHits.list, lastHits.time, lastHits.d);
    if (!viewSaved && B.blocks.length) { viewSaved = true; requestAnimationFrame(fit); }      // premier affichage : tout voir
}
// Tracé d'une flèche, au plus simple :
//   - vers un bloc franchement à droite : de la sortie (rond à droite) à l'entrée (bord gauche), courbe douce ;
//   - sinon : ligne directe d'un bord à l'autre, sur l'axe des deux centres ; si une flèche va aussi en sens inverse,
//     chacune s'écarte un peu de son côté pour qu'on les distingue ;
//   - un bloc qui pointe sur lui-même : petite anse au coin en haut à droite.
function edgePoint(b, tx, ty) {
    const w = blockW(b), cx = b.x + w / 2, cy = b.y + BH / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const t = Math.min(dx ? (w / 2) / Math.abs(dx) : Infinity, dy ? (BH / 2) / Math.abs(dy) : Infinity);
    return { x: cx + dx * t, y: cy + dy * t };
}
function pathD(B, l) {
    const a = byId(B, l.a), b = byId(B, l.b), wa = blockW(a);
    if (a === b) {
        const x = a.x + wa, y = a.y;
        return 'M' + (x - 26) + ' ' + y + ' C' + (x - 26) + ' ' + (y - 34) + ' ' + (x + 34) + ' ' + (y + 14) + ' ' + x + ' ' + (y + 16);
    }
    const x1 = a.x + wa, y1 = a.y + BH / 2, x2 = b.x, y2 = b.y + BH / 2;
    const both = linkExists(B, l.b, l.a);
    if (x2 >= x1 + 28 && !both) {                                // vers la droite : courbe douce de sortie à entrée
        const k = Math.min(50, (x2 - x1) / 2);
        return 'M' + x1 + ' ' + y1 + ' C' + (x1 + k) + ' ' + y1 + ' ' + (x2 - k) + ' ' + y2 + ' ' + x2 + ' ' + y2;
    }
    const ca = { x: a.x + wa / 2, y: a.y + BH / 2 }, cb = { x: b.x + blockW(b) / 2, y: b.y + BH / 2 };
    const p = edgePoint(a, cb.x, cb.y), q = edgePoint(b, ca.x, ca.y);
    if (!both) return 'M' + p.x + ' ' + p.y + ' L' + q.x + ' ' + q.y;
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1, off = 16;
    const nx = -dy / len * off, ny = dx / len * off;               // écart sur le côté (à droite du sens de marche)
    return 'M' + (p.x + nx * 0.6) + ' ' + (p.y + ny * 0.6) + ' Q' + ((p.x + q.x) / 2 + nx * 1.6) + ' ' + ((p.y + q.y) / 2 + ny * 1.6) + ' ' + (q.x + nx * 0.6) + ' ' + (q.y + ny * 0.6);
}
function linkLabel(B, l) {
    const a = byId(B, l.a), outs = outsOf(B, l.a), bits = [];
    if (a.k === 'count' && outs.length > 1) bits.push(outs[0] === l ? '1→' + a.n : 'puis');
    else if (outs.length > 1 && (a.k === 'dice' || (a.k === 'pat' && a.m === 'rnd'))) {
        const tot = outs.reduce((t, x) => t + x.w, 0);
        bits.push(Math.round(100 * l.w / tot) + ' %');
    } else if (outs.length > 1 && a.k === 'pat' && a.m === 'alt') bits.push((outs.indexOf(l) + 1) + 'ᵉ');
    if (l.fx) bits.push((FX.find(f => f[0] === l.fx) || ['', ''])[1]);
    return bits.join(' · ');
}
function drawLinks() {
    const B = B_();
    linkLayer.textContent = '';
    linkEls.clear();
    B.links.forEach(l => {
        if (!byId(B, l.a) || !byId(B, l.b)) return;
        const d = pathD(B, l), a = byId(B, l.a), b = byId(B, l.b);
        const tie = a.k === 'pat' && b.k === 'pat' && D.tie(a.p, a.r, b.p);
        const outs = outsOf(B, l.a), weighted = outs.length > 1 && (a.k === 'dice' || (a.k === 'pat' && a.m === 'rnd'));
        const ln = svgEl('path', { d, class: 'ln' + (tie ? ' tie' : '') + (l.id === selLink ? ' sel' : ''), 'marker-end': 'url(#' + (l.id === selLink ? 'tbArrSel' : tie ? 'tbArrTie' : 'tbArr') + ')' });
        ln.style.strokeWidth = weighted ? (1.4 + l.w * 0.7) + 'px' : '';
        const hit = svgEl('path', { d, class: 'hit' });
        hit.dataset.id = l.id;
        linkLayer.append(ln, hit);
        const txt = linkLabel(B, l);
        let lab = null;
        if (txt) {
            const len = ln.getTotalLength ? ln.getTotalLength() : 0;
            const pt = len ? ln.getPointAtLength(len / 2) : { x: 0, y: 0 };
            lab = svgEl('text', { x: pt.x, y: pt.y - 7, class: 'lab', 'text-anchor': 'middle' });
            lab.textContent = txt;
            linkLayer.append(lab);
        }
        linkEls.set(l.id, { ln, hit, lab, tie });
    });
}
function renderSel() {
    els.forEach((e, id) => e.classList.toggle('sel', sel.has(id)));
    renderInsp();
}
function seg(act, cur, opts) {
    return '<div class="seg tb-seg">' + opts.map(([v, t]) => '<button type="button" data-act="' + act + '" data-v="' + v + '" class="' + (String(cur) === String(v) ? 'on' : '') + '">' + t + '</button>').join('') + '</div>';
}
function renderInsp() {
    const B = B_();
    let h = '';
    if (selLink != null) {
        const l = linkOf(B, selLink);
        if (l) {
            const a = byId(B, l.a), b = byId(B, l.b), outs = outsOf(B, l.a);
            const nm = x => x.k === 'pat' ? NAMES[x.p] : x.k === 'dice' ? 'Dé' : x.k === 'count' ? 'Compteur' : 'Silence';
            h += '<div class="tb-i-title">Flèche ' + nm(a) + ' → ' + nm(b) + '</div>';
            if (outs.length > 1 && (a.k === 'dice' || (a.k === 'pat' && a.m === 'rnd'))) {
                const tot = outs.reduce((t, x) => t + x.w, 0);
                h += '<div class="tb-i-row"><span>Chance</span><button type="button" class="btn-sm" data-act="w" data-v="-1">−</button><b>' + Math.round(100 * l.w / tot) + ' %</b><button type="button" class="btn-sm" data-act="w" data-v="1">+</button></div>';
            }
            h += '<div class="tb-i-row"><span>Transition</span><select data-act="fx" aria-label="Transition sur le dernier temps">' +
                FX.map(([v, t]) => '<option value="' + v + '"' + (l.fx === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>';
            h += '<p class="tb-i-hint">La transition joue sur le dernier temps du bloc, quand la lecture prend cette flèche.</p>';
            h += '<div class="tb-i-acts"><button type="button" class="btn-sm" data-act="flip">Inverser</button><button type="button" class="btn-sm danger" data-act="delLink">Supprimer</button></div>';
        }
    } else if (sel.size === 1) {
        const b = byId(B, Array.from(sel)[0]);
        if (b) {
            const outs = outsOf(B, b.id);
            const title = b.k === 'pat' ? 'Bloc ' + NAMES[b.p] : b.k === 'dice' ? 'Dé' : b.k === 'count' ? 'Compteur' : 'Silence';
            h += '<div class="tb-i-title">' + title + '</div>';
            if (b.k === 'pat') h += '<div class="tb-i-row"><span>Pattern</span>' + seg('p', b.p, NAMES.split('').map((n, i) => [i, n])) + '</div>';
            if (b.k === 'pat' || b.k === 'rest') h += '<div class="tb-i-row"><span>Mesures</span>' + seg('r', b.r, REPS.map(r => [r, String(r)])) + '</div>';
            if (b.k === 'pat') {
                h += '<div class="tb-i-row"><span></span><button type="button" class="btn-sm btn-toggle" data-act="g" aria-pressed="' + b.g + '" title="Le pattern tourne en boucle jusqu\'à ce qu\'on ouvre la porte (clic sur le bloc pendant la lecture, ou touche O)">‖ Porte</button>' +
                    '<button type="button" class="btn-sm btn-toggle" data-act="v" aria-pressed="' + b.v + '" title="Rejoue le pattern avec quelques coups de batterie changés au hasard">~ Variation</button></div>';
                if (outs.length > 1 || b.m === 'pick') h += '<div class="tb-i-row"><span>Sorties</span>' + seg('m', b.m, [['rnd', 'Hasard'], ['alt', 'Alternance'], ['pick', 'Au choix']]) + '</div>';
            }
            if (b.k === 'count') h += '<div class="tb-i-row"><span>Fois</span><button type="button" class="btn-sm" data-act="n" data-v="-1">−</button><b>' + b.n + '</b><button type="button" class="btn-sm" data-act="n" data-v="1">+</button></div>' +
                '<p class="tb-i-hint">' + b.n + ' fois par la 1ʳᵉ sortie, puis une fois par la 2ᵉ.</p>';
            if (b.k === 'dice') h += '<p class="tb-i-hint">Part au hasard vers une de ses sorties ; cliquer une flèche règle sa chance.</p>';
            h += '<div class="tb-i-row"><span></span><button type="button" class="btn-sm btn-toggle" data-act="s" aria-pressed="' + b.s + '" title="La lecture part de ce bloc">▶ Départ</button></div>';
            if (b.s) h += '<div class="tb-i-row"><span>Tête</span>' + seg('lane', b.lane, [['all', 'Tout'], ['d', 'Batterie'], ['m', 'Mélodie']]) + '</div>' +
                '<p class="tb-i-hint">Un départ « Batterie » et un départ « Mélodie » : deux têtes de lecture, chacune sur son chemin.</p>';
            h += '<div class="tb-i-acts"><button type="button" class="btn-sm" data-act="playFrom">▶ Jouer d\'ici</button>' +
                (b.k === 'pat' ? '<button type="button" class="btn-sm" data-act="open">Composer</button>' : '') +
                '<button type="button" class="btn-sm" data-act="dup">Dupliquer</button>' +
                '<button type="button" class="btn-sm" data-act="detach">Détacher</button>' +
                '<button type="button" class="btn-sm danger" data-act="del">Supprimer</button></div>';
        }
    } else if (sel.size > 1) {
        h += '<div class="tb-i-title">' + sel.size + ' blocs</div><div class="tb-i-acts">' +
            '<button type="button" class="btn-sm" data-act="dup">Dupliquer</button><button type="button" class="btn-sm" data-act="detach">Détacher</button>' +
            '<button type="button" class="btn-sm danger" data-act="del">Supprimer</button></div>';
    }
    insp.innerHTML = h;
    insp.hidden = !h;
}
function onInsp(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (e.type === 'click' && t.tagName === 'SELECT') return;
    const B = B_(), act = t.dataset.act, v = t.dataset.v;
    if (selLink != null) {
        const l = linkOf(B, selLink);
        if (!l) return;
        if (act === 'w') l.w = clamp(l.w + (+v), 1, 5);
        else if (act === 'fx' && e.type === 'change') l.fx = t.value;
        else if (act === 'flip') { if (linkExists(B, l.b, l.a)) return; const a = l.a; l.a = l.b; l.b = a; }
        else if (act === 'delLink') { B.links = B.links.filter(x => x !== l); selLink = null; }
        else return;
        commit();
        return;
    }
    const ids = Array.from(sel);
    const b = ids.length === 1 ? byId(B, ids[0]) : null;
    switch (act) {
        case 'p': b.p = +v; break;
        case 'r': b.r = +v; break;
        case 'g': b.g = !b.g; break;
        case 'v': b.v = !b.v; break;
        case 'm': b.m = v; break;
        case 'n': b.n = clamp(b.n + (+v), 1, 16); break;
        case 's': b.s = !b.s; break;
        case 'lane': b.lane = v; break;
        case 'open': D.openPattern(b.p); return;
        case 'playFrom': D.playFrom(b.id); return;
        case 'dup': sel = new Set(duplicate(ids, 2 * G, 2 * G)); break;
        case 'detach': detach(ids); D.toast(ids.length > 1 ? 'Blocs détachés du chemin.' : 'Bloc détaché du chemin.'); break;
        case 'del': removeBlocks(ids); break;
        default: return;
    }
    commit();
}
function renderBar() {
    if (!built) return;
    const B = B_();
    $('tbSnap').querySelectorAll('[data-snap]').forEach(b => { const on = b.dataset.snap === snapMode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $('tbEnd').querySelectorAll('[data-end]').forEach(b => { const on = b.dataset.end === B.end; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $('tbLasso').setAttribute('aria-pressed', lassoTool ? 'true' : 'false');
    $('tbTake').setAttribute('aria-pressed', W.take ? 'true' : 'false');
    $('tbTake').classList.toggle('rec', !!W.take);
    $('tbPerf').setAttribute('aria-pressed', perf ? 'true' : 'false');
    $('tbPalette').querySelectorAll('[data-p]').forEach(c => c.classList.toggle('empty', !D.patHas(+c.dataset.p)));
    wrap.classList.toggle('lasso', lassoTool);
}
function bbox(B) {
    if (!B.blocks.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    B.blocks.forEach(b => { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y - 50); x1 = Math.max(x1, b.x + blockW(b)); y1 = Math.max(y1, b.y + BH + 50); });
    return { x0, y0, x1, y1 };
}
function drawMini() {
    if (!miniCv) return;
    const B = B_(), ctx = miniCv.getContext('2d'), W0 = miniCv.width, H0 = miniCv.height;
    ctx.clearRect(0, 0, W0, H0);
    const bb = bbox(B);
    miniCv.hidden = !bb;
    if (!bb) return;
    const r = wrap.getBoundingClientRect();
    const vx0 = -V.x / V.z, vy0 = -V.y / V.z, vx1 = vx0 + r.width / V.z, vy1 = vy0 + r.height / V.z;
    const X0 = Math.min(bb.x0, vx0) - 40, Y0 = Math.min(bb.y0, vy0) - 40, X1 = Math.max(bb.x1, vx1) + 40, Y1 = Math.max(bb.y1, vy1) + 40;
    const s = Math.min(W0 / (X1 - X0), H0 / (Y1 - Y0));
    const ox = (W0 - (X1 - X0) * s) / 2, oy = (H0 - (Y1 - Y0) * s) / 2;
    drawMini.map = { X0, Y0, s, ox, oy };
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W0, H0);
    B.blocks.forEach(b => {
        ctx.fillStyle = b.k === 'pat' ? PAT_COLORS[b.p] : '#94a3b8';
        ctx.fillRect(ox + (b.x - X0) * s, oy + (b.y - Y0) * s, Math.max(2, blockW(b) * s), Math.max(2, BH * s));
    });
    ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1;
    ctx.strokeRect(ox + (vx0 - X0) * s + 0.5, oy + (vy0 - Y0) * s + 0.5, (vx1 - vx0) * s, (vy1 - vy0) * s);
}
function miniDown(e) {
    e.stopPropagation(); e.preventDefault();
    const go = ev => {
        const m = drawMini.map, rc = miniCv.getBoundingClientRect();
        if (!m) return;
        const wx = m.X0 + (ev.clientX - rc.left - m.ox) / m.s, wy = m.Y0 + (ev.clientY - rc.top - m.oy) / m.s, r = wrap.getBoundingClientRect();
        V.x = r.width / 2 - wx * V.z; V.y = r.height / 2 - wy * V.z;
        applyView(true);
    };
    go(e);
    try { miniCv.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
    const mv = ev => go(ev), up = () => { miniCv.removeEventListener('pointermove', mv); miniCv.removeEventListener('pointerup', up); };
    miniCv.addEventListener('pointermove', mv);
    miniCv.addEventListener('pointerup', up);
}
function zoomAt(f, cx, cy) {
    const r = wrap.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const nz = clamp(V.z * f, 0.3, 2.5), px = cx - r.left, py = cy - r.top;
    V.x = px - (px - V.x) * nz / V.z; V.y = py - (py - V.y) * nz / V.z; V.z = nz;
    applyView(true);
}
function fit() {
    if (!built) return;
    const B = B_(), bb = bbox(B), r = wrap.getBoundingClientRect();
    if (!r.width) return;
    if (!bb) { V.x = 40; V.y = 60; V.z = 1; applyView(); return; }
    const pad = 40;
    V.z = clamp(Math.min((r.width - 2 * pad) / (bb.x1 - bb.x0), (r.height - 2 * pad - 30) / (bb.y1 - bb.y0)), 0.35, perf ? 2.2 : 1.4);
    V.x = (r.width - (bb.x1 - bb.x0) * V.z) / 2 - bb.x0 * V.z;
    V.y = (r.height - (bb.y1 - bb.y0) * V.z) / 2 - bb.y0 * V.z;
    applyView(true);
}

/* --- Gestes --- */
const ptrs = new Map();
let gest = null;
function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.tb-insp, .tb-mini')) return;
    try { wrap.focus({ preventScroll: true }); } catch (er) { /* ignoré */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { wrap.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
    if (ptrs.size === 2) {                           // deux doigts : zoom et déplacement
        if (gest && gest.t === 'move' && gest.moved) { render(); }
        const [p1, p2] = Array.from(ptrs.values());
        gest = { t: 'pinch', d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, z0: V.z, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2, vx: V.x, vy: V.y };
        return;
    }
    if (ptrs.size > 2) return;
    const port = e.target.closest('.tb-port'), blk = e.target.closest('.tb-block'), hit = e.target.closest('.hit');
    if (port && blk) {
        gest = { t: 'link', from: +blk.dataset.id };
        tmpPath.style.display = '';
        return;
    }
    if (blk) {
        const id = +blk.dataset.id;
        if (e.shiftKey) { if (sel.has(id)) sel.delete(id); else sel.add(id); }
        else if (!sel.has(id)) sel = new Set([id]);
        selLink = null;
        renderSel();
        gest = { t: 'move', id, sx: e.clientX, sy: e.clientY, moved: false, dup: e.altKey, shake: { last: 0, dir: 0, rev: [] } };
        return;
    }
    if (hit) { gest = { t: 'linkclick', id: +hit.dataset.id, sx: e.clientX, sy: e.clientY }; return; }
    if (lassoTool || e.shiftKey) { gest = { t: 'lasso', sx: e.clientX, sy: e.clientY, base: e.shiftKey ? new Set(sel) : new Set() }; return; }
    gest = { t: 'pan', sx: e.clientX, sy: e.clientY, vx: V.x, vy: V.y, moved: false };
}
function onMove(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gest) return;
    const B = B_();
    if (gest.t === 'pinch') {
        const [p1, p2] = Array.from(ptrs.values());
        if (!p2) return;
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2, r = wrap.getBoundingClientRect();
        const nz = clamp(gest.z0 * d / gest.d0, 0.3, 2.5), px = gest.mx - r.left, py = gest.my - r.top;
        V.z = nz;
        V.x = px - (px - gest.vx) * nz / gest.z0 + (mx - gest.mx);
        V.y = py - (py - gest.vy) * nz / gest.z0 + (my - gest.my);
        applyView(true);
        return;
    }
    if (gest.t === 'pan') {
        const dx = e.clientX - gest.sx, dy = e.clientY - gest.sy;
        if (!gest.moved && Math.hypot(dx, dy) < 4) return;
        gest.moved = true;
        wrap.classList.add('panning');
        V.x = gest.vx + dx; V.y = gest.vy + dy;
        applyView(true);
        return;
    }
    if (gest.t === 'move') {
        const dx = (e.clientX - gest.sx) / V.z, dy = (e.clientY - gest.sy) / V.z;
        if (!gest.moved) {
            if (Math.hypot(e.clientX - gest.sx, e.clientY - gest.sy) < 5) return;
            gest.moved = true;
            if (gest.dup) {                           // Alt + glisser : on emporte une copie
                const copies = duplicate(Array.from(sel), 0, 0);
                sel = new Set(copies);
                render();
            }
            gest.orig = new Map(Array.from(sel).map(id => { const b = byId(B, id); return [id, { x: b.x, y: b.y }]; }));
            wrap.classList.add('dragging');
        }
        const snap = snapMode !== 'free' && !e.shiftKey;
        gest.orig.forEach((o, id) => {
            const b = byId(B, id);
            if (!b) return;
            b.x = snap ? snapV(o.x + dx) : Math.round(o.x + dx);
            b.y = snap ? snapV(o.y + dy) : Math.round(o.y + dy);
            const el = els.get(id);
            if (el) { el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; }
        });
        drawLinks();
        const r = wrap.getBoundingClientRect(), out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        gest.out = out;
        sel.forEach(id => { const el = els.get(id); if (el) el.classList.toggle('trash', out); });
        // secouer un bloc le détache du chemin
        if (sel.size === 1) {
            const sh = gest.shake, now = performance.now(), mvx = e.clientX - (sh.x == null ? e.clientX : sh.x);
            sh.x = e.clientX;
            if (Math.abs(mvx) > 3) {
                const dir = Math.sign(mvx);
                if (sh.dir && dir !== sh.dir) { sh.rev.push(now); sh.rev = sh.rev.filter(t => now - t < 650); }
                sh.dir = dir;
                if (sh.rev.length >= 4) {
                    const id = Array.from(sel)[0];
                    if (B.links.some(l => l.a === id || l.b === id)) { detach([id]); rev++; gest.shaken = true; drawLinks(); D.toast('Bloc détaché du chemin.'); els.get(id).classList.add('shaken'); }
                    sh.rev = [];
                }
            }
        }
        markDropTarget();
        return;
    }
    if (gest.t === 'link') {
        const a = byId(B, gest.from), p = toWorld(e.clientX, e.clientY);
        const x1 = a.x + blockW(a), y1 = a.y + BH / 2, k = Math.max(30, Math.abs(p.x - x1) / 2);
        tmpPath.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + (x1 + k) + ' ' + y1 + ' ' + (p.x - k) + ' ' + p.y + ' ' + p.x + ' ' + p.y);
        const tgt = blockAt(e.clientX, e.clientY);
        els.forEach((el, id) => el.classList.toggle('target', id === tgt));
        return;
    }
    if (gest.t === 'lasso') {
        const x0 = Math.min(gest.sx, e.clientX), y0 = Math.min(gest.sy, e.clientY), x1 = Math.max(gest.sx, e.clientX), y1 = Math.max(gest.sy, e.clientY);
        const r = wrap.getBoundingClientRect();
        Object.assign(lassoEl.style, { left: (x0 - r.left) + 'px', top: (y0 - r.top) + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
        lassoEl.hidden = false;
        const a = toWorld(x0, y0), b = toWorld(x1, y1);
        sel = new Set(gest.base);
        B.blocks.forEach(bl => { if (bl.x < b.x && bl.x + blockW(bl) > a.x && bl.y < b.y && bl.y + BH > a.y) sel.add(bl.id); });
        selLink = null;
        renderSel();
    }
}
function blockAt(cx, cy) {
    const t = document.elementFromPoint(cx, cy), blk = t && t.closest && t.closest('.tb-block');
    return blk && wrap.contains(blk) ? +blk.dataset.id : null;
}
// Flèche sous le centre du bloc (pour l'insérer dedans)
function linkUnder(B, b) {
    const cx = b.x + blockW(b) / 2, cy = b.y + BH / 2, lim = 30;
    let best = null, bd = lim;
    linkEls.forEach((le, id) => {
        const l = linkOf(B, id);
        if (!l || l.a === b.id || l.b === b.id) return;
        const len = le.ln.getTotalLength();
        for (let s = 0; s <= len; s += 8) {
            const p = le.ln.getPointAtLength(s), d = Math.hypot(p.x - cx, p.y - cy);
            if (d < bd) { bd = d; best = l; }
        }
    });
    return best;
}
function magnetFor(B, b) {
    if (snapMode !== 'magnet') return null;
    let best = null, bd = Infinity;
    B.blocks.forEach(o => {
        if (o.id === b.id) return;
        const tx = o.x + blockW(o) + G, d = Math.abs(tx - b.x) + Math.abs(o.y - b.y);
        if (Math.abs(tx - b.x) < 60 && Math.abs(o.y - b.y) < 48 && d < bd) { bd = d; best = o; }
    });
    return best;
}
function markDropTarget() {
    const B = B_();
    linkEls.forEach(le => le.ln.classList.remove('drop'));
    els.forEach(el => el.classList.remove('magnet'));
    if (sel.size !== 1 || !gest || gest.shaken) return;
    const b = byId(B, Array.from(sel)[0]);
    if (!b) return;
    const free = !B.links.some(l => l.a === b.id || l.b === b.id);
    const l = free ? linkUnder(B, b) : null;
    if (l) { linkEls.get(l.id).ln.classList.add('drop'); return; }
    const m = magnetFor(B, b);
    if (m) els.get(m.id).classList.add('magnet');
}
// Lâcher un bloc seul : sur une flèche, il s'y insère ; près de la sortie d'un bloc (aimant), il s'y accroche.
function dropBlock(b, shift) {
    const B = B_();
    if (shift) return;
    const free = !B.links.some(l => l.a === b.id || l.b === b.id);
    const l = free ? linkUnder(B, b) : null;
    if (l) { insertInto(l, b.id); return; }
    const m = magnetFor(B, b);
    if (m) {
        b.x = m.x + blockW(m) + G; b.y = m.y;
        if (!linkExists(B, m.id, b.id) && !linkExists(B, b.id, m.id)) addLink(m.id, b.id);
    }
}
function onUp(e) {
    ptrs.delete(e.pointerId);
    wrap.classList.remove('panning', 'dragging');
    if (!gest) return;
    const g = gest;
    if (g.t === 'pinch') { if (ptrs.size < 2) gest = null; return; }
    gest = null;
    const B = B_();
    if (g.t === 'pan') { if (!g.moved) { sel.clear(); selLink = null; renderSel(); } return; }
    if (g.t === 'move') {
        if (!g.moved) { blockClick(g.id); return; }
        if (g.out) { const ids = Array.from(sel); removeBlocks(ids); D.toast(ids.length > 1 ? ids.length + ' blocs supprimés (⌘Z pour annuler).' : 'Bloc supprimé (⌘Z pour annuler).'); commit(); return; }
        if (sel.size === 1 && !g.shaken) dropBlock(byId(B, Array.from(sel)[0]), e.shiftKey);     // (un bloc qu'on vient de secouer reste à part)
        commit();
        return;
    }
    if (g.t === 'link') {
        tmpPath.style.display = 'none';
        els.forEach(el => el.classList.remove('target'));
        const tgt = blockAt(e.clientX, e.clientY);
        if (tgt != null) { const l = addLink(g.from, tgt); selLink = null; sel = new Set(); if (l) { selLink = l.id; } commit(); }
        return;
    }
    if (g.t === 'linkclick') {
        selLink = g.id; sel.clear();
        if (D.isPlaying() && pickLink(g.id)) D.toast('Chemin choisi.');
        drawLinks(); renderSel();
        return;
    }
    if (g.t === 'lasso') { lassoEl.hidden = true; renderSel(); }
}
function blockClick(id) {
    const now = performance.now(), dbl = lastClick.id === id && now - lastClick.t < 330;
    lastClick = { id: dbl ? null : id, t: now };
    const B = B_(), b = byId(B, id);
    if (!b) return;
    if (D.isPlaying()) {
        if (dbl) { jumpTo(id); D.toast('Saut vers ce bloc.'); return; }
        const gateHead = W.heads.find(h => !h.ended && h.cur === id && h.snap && h.snap.g && !h.open);
        if (gateHead) { openGate(); D.toast('Porte ouverte.'); return; }
        const inPick = W.heads.find(h => !h.ended && outsOf(B, h.cur).some(l => l.b === id) && (byId(B, h.cur) || {}).m === 'pick');
        if (inPick) { const l = outsOf(B, inPick.cur).find(x => x.b === id); pickLink(l.id); D.toast('Chemin choisi.'); return; }
        queueBlock(id);
        const q = W.heads.some(h => h.queued === id);
        if (lastHits) lastHits.list.forEach(h => { if (!h.end) h.queued = q ? id : null; });
        els.forEach((el, k) => el.classList.toggle('queued', q && k === id));
        return;
    }
    if (dbl && b.k === 'pat') D.openPattern(b.p);
}
function onWheel(e) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    else { V.x -= e.deltaX; V.y -= e.deltaY; applyView(true); }
}
// Palette : glisser un bloc sur la table, ou cliquer (ajouté après le bloc choisi, relié à lui)
function specOf(c) {
    const a = c.dataset.add;
    if (a === 'pat') return { k: 'pat', p: +c.dataset.p };
    if (a === 'dice') return { k: 'dice' };
    if (a === 'count') return { k: 'count', n: 3 };
    if (a === 'rest') return { k: 'rest', r: 1 };
    if (a === 'gate') return { k: 'pat', p: D.cur(), g: true };
    if (a === 'vary') return { k: 'pat', p: D.cur(), v: true };
    return null;
}
function paletteDown(e) {
    const c = e.target.closest('[data-add]');
    if (!c || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const spec = specOf(c), sx = e.clientX, sy = e.clientY;
    let ghost = null;
    const mv = ev => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        if (!ghost) { ghost = mk('div', 'tb-ghost', c.textContent); ghost.style.setProperty('--c', c.style.getPropertyValue('--c') || '#94a3b8'); document.body.append(ghost); }
        ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
    };
    const up = ev => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!ghost) { clickAdd(spec); return; }
        ghost.remove();
        const r = wrap.getBoundingClientRect();
        if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
        const p = toWorld(ev.clientX, ev.clientY), B = B_();
        const w = blockW(Object.assign({ r: 1 }, spec));
        let x = p.x - w / 2, y = p.y - BH / 2;
        if (snapMode !== 'free' && !ev.shiftKey) { x = snapV(x); y = snapV(y); }
        const b = addBlock(spec, x, y);
        drawLinks();
        dropBlock(b, ev.shiftKey);
        sel = new Set([b.id]); selLink = null;
        commit();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
}
function clickAdd(spec) {
    const B = B_();
    const w = blockW(Object.assign({ r: 1 }, spec));
    let b;
    const from = sel.size === 1 ? byId(B, Array.from(sel)[0]) : null;
    if (from) {
        const x = from.x + blockW(from) + G;
        b = addBlock(spec, x, freeSpot(B, x, from.y, w));
        addLink(from.id, b.id);
    } else {
        const r = wrap.getBoundingClientRect(), c = toWorld(r.left + r.width / 2, r.top + r.height / 2);
        const x = snapV(c.x - w / 2);
        b = addBlock(spec, x, freeSpot(B, x, snapV(c.y - BH / 2), w));
    }
    sel = new Set([b.id]); selLink = null;
    commit();
    ensureVisible(b);
}
function ensureVisible(b) {
    const r = wrap.getBoundingClientRect(), sx = V.x + b.x * V.z, sy = V.y + b.y * V.z, w = blockW(b) * V.z, h = BH * V.z;
    if (sx < 10 || sy < 10 || sx + w > r.width - 10 || sy + h > r.height - 10) {
        V.x += Math.min(0, r.width - 30 - (sx + w)) + Math.max(0, 30 - sx);
        V.y += Math.min(0, r.height - 30 - (sy + h)) + Math.max(0, 30 - sy);
        applyView(true);
    }
}

/* --- Ponts avec la Liste --- */
function fromList() {
    const S = D.song(), B = B_();
    if (!S.length) { D.toast('La liste est vide.'); return; }
    const bb = bbox(B), y = bb ? snapV(bb.y1 + G) : 0;
    let x = 0, prev = null;
    const made = [];
    S.forEach(e => {
        const b = addBlock({ k: 'pat', p: e.p, r: e.r }, x, y);
        made.push(b.id);
        if (prev) addLink(prev.id, b.id);
        prev = b;
        x += blockW(b) + G;
    });
    if (!B.blocks.some(b => b.s)) byId(B, made[0]).s = true;
    sel = new Set(made); selLink = null;
    commit();
    fit();
    D.toast('La liste est posée sur la table : ' + S.length + ' bloc' + (S.length > 1 ? 's' : '') + '.');
}
function toList() {
    const plan = flattenHeads();
    if (!plan.length) { D.toast('La table est vide.'); return; }
    const S = plan[0].S.filter(e => e.p >= 0).slice(0, 64).map(e => ({ p: e.p, r: e.r }));
    if (!S.length) { D.toast('Le chemin ne contient que des silences.'); return; }
    D.setSong(S, 'Le chemin principal est dans la liste : ' + S.length + ' étape' + (S.length > 1 ? 's' : '') + ' (⌘Z pour annuler).');
}
function setTake(on) {
    if (on) { W.take = []; D.toast(D.isPlaying() ? 'Prise en cours : le parcours joué sera mis dans la liste à l\'arrêt.' : 'Prise armée : lancez la lecture.'); }
    else {
        const t = W.take;
        W.take = null;
        applyTake(t);
    }
    renderBar();
}
function applyTake(t) {
    const S = (t || []).filter(e => e.p >= 0).slice(0, 64);
    if (!S.length) return;
    D.setSong(S, 'Prise enregistrée dans la liste : ' + S.length + ' étape' + (S.length > 1 ? 's' : '') + ' (⌘Z pour annuler).');
}
function onStop() {
    if (W.take && W.take.length) { const t = W.take; W.take = null; applyTake(t); renderBar(); }
    lastHits = null;
    clearHits();
    reset(null);
}
function setPerf(on) {
    perf = !!on;
    document.body.classList.toggle('tb-perf', perf);
    renderBar();
    requestAnimationFrame(fit);
}

/* --- Lecture à l'écran --- */
function clearHits() {
    els.forEach(el => { el.classList.remove('playing', 'next', 'queued', 'waiting'); const pr = el.querySelector('.tb-prog i'); if (pr) pr.style.width = '0'; });
    linkEls.forEach(le => le.ln.classList.remove('nextl'));
    if (ballEl) ballEl.style.display = 'none';
    cancelAnimationFrame(ballRaf); ballRaf = 0;
}
function markHits(list, time, d) {
    lastHits = { list, time, d };
    if (!built || !visible()) return;
    const playingIds = new Set(), nextIds = new Set(), queuedIds = new Set(), waitIds = new Set(), nextLinks = new Set();
    list.forEach(h => {
        if (h.end) return;
        playingIds.add(h.bid);
        if (h.next != null && h.next !== h.bid) nextIds.add(h.next);
        if (h.queued != null) queuedIds.add(h.queued);
        if (h.wait) waitIds.add(h.bid);
        if (h.linkId != null) nextLinks.add(h.linkId);
        const el = els.get(h.bid), pr = el && el.querySelector('.tb-prog i');
        if (pr) pr.style.width = (100 * (h.n + 1) / h.len) + '%';
    });
    els.forEach((el, id) => {
        el.classList.toggle('playing', playingIds.has(id));
        el.classList.toggle('next', nextIds.has(id));
        el.classList.toggle('queued', queuedIds.has(id));
        el.classList.toggle('waiting', waitIds.has(id));
    });
    linkEls.forEach((le, id) => le.ln.classList.toggle('nextl', nextLinks.has(id)));
    // bille : elle parcourt la flèche prise pendant le dernier temps du bloc
    const beat = D.div() / 4;
    const h = list.find(x => !x.end && x.linkId != null && x.left <= beat);
    ballHead = h ? { linkId: h.linkId, tEnd: time + h.left * d, dur: beat * d } : null;
    if (ballHead && !ballRaf) ballRaf = requestAnimationFrame(ballTick);
}
let ballHead = null;
function ballTick() {
    ballRaf = 0;
    const le = ballHead && linkEls.get(ballHead.linkId);
    if (!le || !D.isPlaying()) { ballEl.style.display = 'none'; return; }
    const u = clamp(1 - (ballHead.tEnd - D.now()) / ballHead.dur, 0, 1), len = le.ln.getTotalLength(), p = le.ln.getPointAtLength(u * len);
    ballEl.setAttribute('cx', p.x); ballEl.setAttribute('cy', p.y);
    ballEl.style.display = u >= 1 ? 'none' : '';
    if (u < 1) ballRaf = requestAnimationFrame(ballTick);
}

/* --- Clavier --- */
function handleKey(e) {
    if (!built || !visible()) return false;
    const t = e.target;
    if (t && t.closest && (t.closest('input, select, textarea, [contenteditable="true"]') || t.closest('#savedModal'))) return false;
    const mod = e.metaKey || e.ctrlKey, B = B_();
    if (e.key === 'Escape') {
        if (perf) { setPerf(false); return true; }
        if (sel.size || selLink != null) { sel.clear(); selLink = null; drawLinks(); renderSel(); return true; }
        return false;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !mod) {
        if (selLink != null) { B.links = B.links.filter(l => l.id !== selLink); selLink = null; commit(); return true; }
        if (sel.size) { removeBlocks(Array.from(sel)); commit(); return true; }
        return false;
    }
    if (/^Arrow/.test(e.key) && sel.size && !mod && !e.altKey) {
        const s = e.shiftKey ? 4 * G : G, dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
        sel.forEach(id => { const b = byId(B, id); if (b) { b.x += dx; b.y += dy; } });
        commit();
        return true;
    }
    if (mod && !e.altKey && !e.shiftKey) {
        const k = e.key.toLowerCase();
        if (k === 'a') { sel = new Set(B.blocks.map(b => b.id)); selLink = null; renderSel(); return true; }
        if (k === 'd' && sel.size) { sel = new Set(duplicate(Array.from(sel), 2 * G, 2 * G)); commit(); return true; }
        if (k === 'c' && sel.size) {
            const ids = new Set(sel);
            clip = { blocks: B.blocks.filter(b => ids.has(b.id)).map(b => Object.assign({}, b)), links: B.links.filter(l => ids.has(l.a) && ids.has(l.b)).map(l => Object.assign({}, l)) };
            D.toast(ids.size > 1 ? ids.size + ' blocs copiés.' : 'Bloc copié.');
            return true;
        }
        if (k === 'v' && clip) {
            const map = new Map(), made = [];
            clip.blocks.forEach(b => { const c = Object.assign({}, b, { id: B.next++, x: b.x + 2 * G, y: b.y + 2 * G, s: false }); B.blocks.push(c); map.set(b.id, c.id); made.push(c.id); });
            clip.links.forEach(l => B.links.push({ id: B.next++, a: map.get(l.a), b: map.get(l.b), w: l.w, fx: l.fx }));
            clip.blocks.forEach(b => { b.x += 2 * G; b.y += 2 * G; });
            sel = new Set(made); selLink = null;
            commit();
            return true;
        }
    }
    return false;
}

function init(deps) {
    D = deps;
    build();
    renderBar();
}
function show() {
    if (!built) return;
    render();
}
function touch() { rev++; }

return {
    clean, init, render, show, touch, handleKey, hasPlayable, fit,
    reset, step, flattenHeads, onStop, markHits, clearHits,
    openGate, queueBlock, jumpTo,
    toggleTake: () => setTake(!W.take), togglePerf: () => setPerf(!perf), isPerf: () => perf,
    renderPlay(playing) { if (!built) return; const b = $('tbPerfPlay'); b.classList.toggle('is-playing', playing); b.textContent = playing ? '■' : '▶'; b.setAttribute('aria-label', playing ? 'Arrêter' : 'Jouer'); }
};
})();
