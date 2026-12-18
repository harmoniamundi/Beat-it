// projects.js — sauvegardes de Beat it, calquées sur celles de Chord Scales :
//  - le titre du morceau, en haut de la page, avec la disquette (grise : sauvegardé ; bleue : changements non enregistrés ;
//    coche verte un court instant après une sauvegarde) ;
//  - la fenêtre flottante « Sauvegardes » : recherche, dossiers (glisser une sauvegarde sur un dossier pour l'y ranger),
//    « Sauvegarder « nom » », « Sauvegarder sous… », nouveau projet ; copie de sécurité (Tout exporter / Restaurer…) ;
//    synchronisation entre appareils (avec un fichier, ou automatique avec un dépôt GitHub privé) ;
//  - l'import d'un fichier .json : un projet s'ajoute aux sauvegardes et s'ouvre ; une copie de sécurité se restaure.
// Les règles (dossiers, fusion, synchronisation) sont celles de Chord Scales : saved-library.js et saved-sync.js.
//
// Stockage (localStorage) : sauvegardes { nom: { grid: état du projet, settings: null, folder?, savedAt? } }.
// Un fichier de projet exporté : { app: 'sequenceur-pas-a-pas', format: 1, name, saved, data }.

const Projects = (() => {
    'use strict';

    const APP = 'sequenceur-pas-a-pas';
    const K = {
        saved: 'beatit-sauvegardes-v1', folders: 'beatit-dossiers-v1', collapsed: 'beatit-dossiers-replies-v1',
        meta: 'beatit-synchro-meta-v1', github: 'beatit-synchro-github-v1', fileName: 'beatit-synchro-fichier-v1',
        backupAt: 'beatit-copie-v1', title: 'beatit-titre-v1', sigs: 'beatit-empreintes-v1'
    };
    const OLD_LIST = 'sequenceur-pas-a-pas-projets-v1', OLD_NAME = 'sequenceur-pas-a-pas-nom-v1';
    const TITLE_MAX = 60;

    let deps = null, root = null, listEl = null, searchEl = null;
    let loadedName = '', query = '', moveFor = null, pos = null, sigs = {}, fileSync = null, syncNote = '';
    let syncState = null, syncBusy = false, syncAgain = false, syncT = 0, syncLastTry = 0, syncStarted = false;

    const $ = id => document.getElementById(id);
    const E = s => slEscape(s);
    const store = {
        get(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } },
        set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
        del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignoré */ } }
    };

    /* ---------- Bibliothèque ---------- */
    function getSaved() { const s = store.get(K.saved, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
    function getFolders() { const f = store.get(K.folders, []); return Array.isArray(f) ? f : []; }
    function getMeta() { return svsCleanMeta(store.get(K.meta, null)); }
    function getCollapsed() { const c = store.get(K.collapsed, []); return Array.isArray(c) ? c : []; }

    // Écrit les sauvegardes (et, si donnée, la liste des dossiers). Chaque changement est noté pour la synchronisation.
    // opts.track === false : résultat d'une synchronisation (opts.meta), qui ne compte pas comme un changement.
    function writeLib(saved, folders, opts) {
        const o = opts || {};
        try {
            const nextFolders = folders || getFolders();
            let toStore = saved, meta = o.meta || getMeta();
            if (o.track !== false) {
                const t = svsTrack(getSaved(), getFolders(), saved, nextFolders, meta, Date.now());
                toStore = t.saved; meta = t.meta;
            }
            store.set(K.saved, toStore);
            store.set(K.folders, slFolderList(toStore, nextFolders));
            store.set(K.meta, meta);
        } catch (e) {
            alert('Impossible d’enregistrer les sauvegardes (stockage du navigateur plein ou refusé). Exportez une copie de sécurité, puis supprimez des projets.');
            return false;
        }
        if (o.track !== false) syncSoon();
        return true;
    }

    // Un projet lisible (l'état de l'appli), ou null.
    function cleanProject(d) {
        if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
        return (Array.isArray(d.pats) || (d.pat && typeof d.pat === 'object')) ? d : null;
    }
    const cleanSettings = () => null;
    const dataOf = entry => (entry && typeof entry === 'object' && !Array.isArray(entry)) ? cleanProject(entry.grid) : null;

    // Empreinte du projet affiché : sans l'instrument de la palette ni le pattern affiché (ce sont des vues, pas du contenu).
    function sigOf(data) {
        try { const c = Object.assign({}, data); delete c.timbre; delete c.cur; return JSON.stringify(c); } catch (e) { return ''; }
    }
    function markSaved(name, data) {
        if (!name) return;
        sigs[name] = sigOf(data || deps.getData());
        try { store.set(K.sigs, sigs); } catch (e) { /* ignoré */ }
        refreshSaveButton();
    }

    // Anciens projets (fenêtre « Projets » d'avant) : repris une fois dans les sauvegardes.
    function migrate() {
        let old = null;
        try { old = JSON.parse(localStorage.getItem(OLD_LIST)); } catch (e) { old = null; }
        if (Array.isArray(old) && old.length) {
            const saved = getSaved();
            old.forEach(p => {
                const data = p && cleanProject(p.data);
                if (!data) return;
                const name = String(p.name || 'Projet').slice(0, 80);
                if (saved[name] && sigOf(dataOf(saved[name])) === sigOf(data)) return;
                const t = Date.parse(p.saved);
                saved[slUniqueName(name, saved)] = { grid: data, settings: null, savedAt: Number.isFinite(t) ? t : Date.now() };
            });
            if (writeLib(saved)) { try { localStorage.setItem(OLD_LIST + '-repris', localStorage.getItem(OLD_LIST)); localStorage.removeItem(OLD_LIST); } catch (e) { /* ignoré */ } }
        }
        try {
            const n = localStorage.getItem(OLD_NAME);
            if (n && localStorage.getItem(K.title) === null) store.set(K.title, n);
            localStorage.removeItem(OLD_NAME);
        } catch (e) { /* ignoré */ }
    }

    /* ---------- Titre et disquette ---------- */
    function setLoaded(name) {
        loadedName = String(name || '').trim().slice(0, TITLE_MAX);
        try { store.set(K.title, loadedName); } catch (e) { /* ignoré */ }
        renderTitle();
    }
    // Le champ du titre prend la largeur de son texte (la disquette reste juste à côté)
    let measureCtx = null;
    function fitTitle() {
        const inp = $('songTitle');
        if (!inp) return;
        try {
            if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
            const cs = getComputedStyle(inp);
            measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const w = measureCtx.measureText(inp.value || inp.placeholder || '').width;
            inp.style.width = Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 6) + 'px';
        } catch (e) { /* largeur par défaut */ }
    }
    function renderTitle() {
        const inp = $('songTitle');
        if (inp && document.activeElement !== inp) inp.value = loadedName;
        fitTitle();
        document.title = (loadedName ? loadedName + ' — ' : '') + 'Séquenceur pas à pas';
        const lbl = $('savedBtnLabel');
        if (lbl) lbl.textContent = 'Sauvegardes';
        refreshSaveButton();
    }
    function isClean() {
        return !!loadedName && !!getSaved()[loadedName] && sigs[loadedName] === sigOf(deps.getData());
    }
    function refreshSaveButton() {
        const btn = $('saveBtn'), inp = $('songTitle');
        if (!btn || !deps) return;
        const typing = !!(inp && document.activeElement === inp);
        const shown = typing ? inp.value.trim() : loadedName;
        btn.hidden = !shown;
        if (!shown) return;
        const titleChanged = typing && inp.value.trim() !== loadedName;
        const clean = !titleChanged && isClean();
        btn.classList.toggle('is-dirty', !clean);
        const kb = kbText('save');
        const tip = clean ? `Projet « ${loadedName} » sauvegardé${kb}` : `Sauvegarder le projet (modifications non enregistrées)${kb}`;
        if (btn.title !== tip) { btn.title = tip; btn.setAttribute('aria-label', tip); }
    }
    const kbText = id => (typeof Shortcuts !== 'undefined' && Shortcuts.kbBinding(id)) ? ` (${Shortcuts.kbLabel(Shortcuts.kbBinding(id))})` : '';

    // Valide le titre saisi. Si le projet est une sauvegarde, la sauvegarde est renommée avec lui.
    function commitTitle(raw) {
        const name = String(raw || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, TITLE_MAX);
        const old = loadedName;
        const revert = () => { const inp = $('songTitle'); if (inp) inp.value = old; fitTitle(); refreshSaveButton(); };
        if (name === old) { revert(); return; }
        const saved = getSaved();
        const isSaved = !!(old && saved[old]);
        if (!name) {                                   // un titre vide n'est possible que pour un projet non sauvegardé
            if (isSaved) { revert(); return; }
            setLoaded('');
        } else if (isSaved) {
            if (saved[name] && !confirm(`Un projet « ${name} » existe déjà dans les sauvegardes : le remplacer ?`)) { revert(); return; }
            const out = {};
            Object.keys(saved).forEach(k => { if (k === old) out[name] = saved[old]; else if (k !== name) out[k] = saved[k]; });
            if (!writeLib(out)) { revert(); return; }
            if (old in sigs) { sigs[name] = sigs[old]; delete sigs[old]; try { store.set(K.sigs, sigs); } catch (e) { /* ignoré */ } }
            setLoaded(name);
        } else {
            setLoaded(name);
        }
        renderList();
    }

    // Un clic sur la disquette enregistre le projet sous le titre affiché.
    function saveCurrent() {
        const inp = $('songTitle');
        if (inp && inp.value.trim() !== loadedName) commitTitle(inp.value);
        const name = loadedName;
        if (!name) { refreshSaveButton(); return; }
        const saved = getSaved();
        if (saved[name] && !(name in sigs) && !confirm(`Un projet « ${name} » existe déjà dans les sauvegardes : le remplacer ?`)) return;
        const data = deps.getData();
        saved[name] = slMakeEntry(saved[name], data, null, Date.now());     // garde son dossier
        if (!writeLib(saved)) return;
        markSaved(name, data);
        renderList();
        refreshSaveButton();
        const btn = $('saveBtn');
        if (btn) {
            btn.classList.add('just-saved');            // coche verte un court instant
            clearTimeout(btn._t);
            btn._t = setTimeout(() => btn.classList.remove('just-saved'), 1300);
        }
    }
    // « Sauvegarder sous… » : le nom est demandé ; la nouvelle sauvegarde se range dans le dossier du projet chargé.
    function saveAs() {
        const raw = prompt('Nom du projet à sauvegarder :', loadedName || '');
        const name = raw ? raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, TITLE_MAX) : '';
        if (!name) return;
        const saved = getSaved();
        if (saved[name] && !confirm(`Un projet « ${name} » existe déjà dans les sauvegardes : le remplacer ?`)) return;
        const from = saved[name] || (loadedName && saved[loadedName]) || null;
        const data = deps.getData();
        saved[name] = slMakeEntry(from, data, null, Date.now());
        if (!writeLib(saved)) return;
        setLoaded(name);
        markSaved(name, data);
        renderList();
    }
    // Sauvegarde au clavier : comme la disquette si le projet a un titre ; sinon « Sauvegarder sous… ».
    function saveByShortcut() {
        const inp = $('songTitle');
        if (loadedName || (inp && inp.value.trim())) saveCurrent(); else saveAs();
    }

    function loadSaved(name) {
        const data = dataOf(getSaved()[name]);
        if (!data) return;
        if (!deps.open(data)) { alert('Ce projet est illisible.'); return; }
        setLoaded(name);
        markSaved(name);                                // l'état tel que l'appli l'a relu (valeurs par défaut comprises)
        renderList();
        if (window.innerWidth <= 640) close();          // téléphone : la feuille du bas masquerait les grilles
    }
    function deleteSaved(name) {
        if (!name || !confirm(`Supprimer le projet « ${name} » ?`)) return;
        const saved = getSaved();
        delete saved[name];
        if (!writeLib(saved)) return;
        delete sigs[name];
        renderList();
        refreshSaveButton();
    }
    // Nouveau projet : une petite fenêtre claire. On choisit ce qu'on garde (les sons, volumes, tempo, gamme et style, ou rien),
    // on peut nommer le projet tout de suite, et sauvegarder d'abord le projet en cours s'il a des changements non enregistrés.
    let npEl = null;
    const npUnsaved = () => !deps.isEmpty() && !isClean();
    function renderNewWarn() {
        if (!npEl) return;
        const warn = npEl.querySelector('.np-warn'), un = npUnsaved();
        warn.hidden = !un;
        if (un) warn.querySelector('.np-warn-txt').textContent = (loadedName ? `« ${loadedName} »` : 'Le projet en cours (sans titre)') +
            ' a des changements non enregistrés. Ils restent récupérables avec ⌘Z, mais pas après avoir fermé l\'appli.';
    }
    function closeNew() {
        if (!npEl) return;
        npEl.remove();
        npEl = null;
        const b = $('newBtn');
        if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }
    }
    function newProject() {
        if (npEl) { closeNew(); return; }
        close();
        npEl = document.createElement('div');
        npEl.className = 'kb-modal np-modal';
        npEl.innerHTML = `
            <div class="kb-card np-card" role="dialog" aria-modal="true" aria-labelledby="npTitle">
                <h2 id="npTitle">Nouveau projet</h2>
                <div class="np-warn" hidden>
                    <p class="np-warn-txt"></p>
                    <button type="button" class="btn-sm np-save" data-np="save">Sauvegarder d'abord</button>
                </div>
                <label class="np-field"><span>Nom <small>(facultatif, modifiable ensuite)</small></span>
                    <input type="text" id="npName" maxlength="${TITLE_MAX}" placeholder="Sans titre" autocomplete="off" spellcheck="false"></label>
                <fieldset class="np-opts">
                    <legend>Partir de</legend>
                    <label class="np-opt"><input type="radio" name="npKeep" value="keep" checked>
                        <span><b>Grilles vides, mêmes sons</b><small>Patterns, chanson et Table de jeu vides. Les sons des instruments, les volumes, le tempo, la gamme et le style sont gardés.</small></span></label>
                    <label class="np-opt"><input type="radio" name="npKeep" value="fresh">
                        <span><b>Tout par défaut</b><small>Comme à la première ouverture de l'appli : sons, volumes, tempo et réglages d'origine.</small></span></label>
                </fieldset>
                <p class="kb-p np-note">Le projet n'est sauvegardé que quand vous cliquez sur la disquette, à côté du titre (ou ⌘S).</p>
                <div class="np-acts">
                    <button type="button" class="btn-sm" data-np="cancel">Annuler</button>
                    <button type="button" class="btn-sm np-go" data-np="go">Créer le projet</button>
                </div>
            </div>`;
        document.body.append(npEl);
        const b = $('newBtn');
        if (b) b.setAttribute('aria-expanded', 'true');
        renderNewWarn();
        npEl.addEventListener('click', e => {
            if (e.target === npEl) { closeNew(); return; }
            const t = e.target.closest('[data-np]');
            if (!t) return;
            if (t.dataset.np === 'cancel') closeNew();
            else if (t.dataset.np === 'save') { if (loadedName) saveCurrent(); else saveAs(); renderNewWarn(); }
            else if (t.dataset.np === 'go') createNew();
        });
        npEl.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeNew(); }
            else if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); e.stopPropagation(); createNew(); }
            else if (e.key === 'Tab') {                         // le focus reste dans la fenêtre
                const f = Array.from(npEl.querySelectorAll('button:not([hidden]), input')).filter(x => x.offsetParent);
                const i = f.indexOf(document.activeElement);
                if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
                else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
            }
            e.stopPropagation();                                 // pas de raccourcis de l'appli pendant la saisie
        });
        requestAnimationFrame(() => { const i = $('npName'); if (i) i.focus(); });
    }
    function createNew() {
        if (!npEl) return;
        const keep = npEl.querySelector('input[name="npKeep"]:checked').value === 'keep';
        const name = ($('npName').value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, TITLE_MAX);
        if (!(keep ? deps.blank() : deps.fresh())) return;
        closeNew();
        setLoaded(name);
        renderList();
    }

    /* ---------- Dossiers ---------- */
    function setCollapsed(folder, on) {
        let c = getCollapsed().filter(f => slNormalize(f) !== slNormalize(folder));
        if (on) c.push(folder);
        try { store.set(K.collapsed, c); } catch (e) { /* ignoré */ }
    }
    function moveTo(name, folder) {
        const saved = getSaved();
        if (!name || !saved[name]) return;
        const list = slFolderList(saved, getFolders());
        const dest = slResolveFolder(folder, list);
        if (slNormalize(slFolderOf(saved[name])) === slNormalize(dest)) { renderList(); return; }
        saved[name] = slWithFolder(saved[name], dest);
        if (dest) setCollapsed(dest, false);
        if (writeLib(saved, list)) renderList();
    }
    function newFolder(projectName) {
        const name = slCleanFolderName(prompt('Nom du nouveau dossier :', '') || '');
        if (!name) return;
        const saved = getSaved();
        const list = slFolderList(saved, getFolders());
        const dest = slResolveFolder(name, list);
        if (!list.includes(dest)) list.push(dest);
        if (projectName && saved[projectName]) saved[projectName] = slWithFolder(saved[projectName], dest);
        moveFor = null;
        setCollapsed(dest, false);
        if (writeLib(saved, list)) renderList();
    }
    function renameFolder(folder) {
        const name = slCleanFolderName(prompt('Nouveau nom du dossier :', folder) || '');
        if (!name || name === folder) return;
        const saved = getSaved();
        const others = slFolderList(saved, getFolders()).filter(f => slNormalize(f) !== slNormalize(folder));
        if (others.some(f => slNormalize(f) === slNormalize(name)) &&
            !confirm(`Un dossier « ${slResolveFolder(name, others)} » existe déjà : y réunir les projets des deux dossiers ?`)) return;
        const r = slRenameFolder(saved, getFolders(), folder, name);
        if (writeLib(r.saved, r.folders)) renderList();
    }
    function deleteFolder(folder) {
        const saved = getSaved();
        const n = Object.keys(saved).filter(k => slNormalize(slFolderOf(saved[k])) === slNormalize(folder)).length;
        const msg = n ? `Supprimer le dossier « ${folder} » ?\nSes ${n} projet${n > 1 ? 's' : ''} ${n > 1 ? 'sont gardés et reviennent' : 'est gardé et revient'} dans « Sans dossier ».`
            : `Supprimer le dossier vide « ${folder} » ?`;
        if (!confirm(msg)) return;
        const r = slDeleteFolder(saved, getFolders(), folder);
        if (writeLib(r.saved, r.folders)) renderList();
    }
    function toggleFolder(folder) {
        if (query) return;                              // en recherche, les dossiers trouvés restent ouverts
        const closed = getCollapsed().some(f => slNormalize(f) === slNormalize(folder));
        setCollapsed(folder, !closed);
        renderList();
    }

    /* ---------- Liste ---------- */
    const folderIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
    function renderList() {
        if (!listEl) return;
        const saved = getSaved(), folders = getFolders();
        const view = slBuildView(saved, folders, query, getCollapsed());
        const allFolders = slFolderList(saved, folders);
        let actions = '';
        if (loadedName && saved[loadedName]) actions += `<div class="sg-action" data-sg-act="update"><span class="truncate">Sauvegarder « ${E(loadedName)} »</span></div>`;
        actions += '<div class="sg-action" data-sg-act="save">＋ Sauvegarder sous…</div>';
        actions += '<div class="sg-action" data-sg-act="new" title="Grilles vides et chanson vide ; les sons, les volumes et le tempo sont gardés">＋ Nouveau projet</div>';
        actions += '<div class="sg-action" data-sg-act="import" title="Ouvrir un projet (fichier .json) : il s’ajoute aux sauvegardes">↓ Importer un fichier…</div>';
        const row = name => {
            const folder = slFolderOf(saved[name]);
            const data = dataOf(saved[name]);
            const info = data && deps.summary ? deps.summary(data) : '';
            let html = `<div class="sg-row${name === loadedName ? ' is-current' : ''}" draggable="true" data-sg-act="load" data-sg-name="${E(name)}" title="Ouvrir « ${E(name)} »${info ? ' — ' + E(info) : ''}">
                <span class="sg-name">${slHighlight(name, query)}</span>
                <span class="sg-tools">
                    <button type="button" class="sg-ico" data-sg-act="move" data-sg-name="${E(name)}" title="Ranger dans un dossier" aria-label="Ranger dans un dossier">${folderIcon}</button>
                    <button type="button" class="sg-ico sg-del" data-sg-act="delete" data-sg-name="${E(name)}" title="Supprimer" aria-label="Supprimer">×</button>
                </span>
            </div>`;
            if (moveFor === name) {
                const chip = (f, label) => `<button type="button" class="sg-chip${slNormalize(f) === slNormalize(folder) ? ' is-on' : ''}" data-sg-act="move-to" data-sg-name="${E(name)}" data-sg-folder="${E(f)}">${label}</button>`;
                html += `<div class="sg-move">${chip('', 'Sans dossier')}${allFolders.map(f => chip(f, E(f))).join('')}<button type="button" class="sg-chip sg-chip-new" data-sg-act="new-folder" data-sg-name="${E(name)}">＋ Nouveau dossier…</button></div>`;
            }
            return html;
        };
        let list = '';
        if (view.total === 0 && allFolders.length === 0) list = '<div class="sg-empty">Aucun projet sauvegardé</div>';
        else if (view.searching && view.shown === 0 && view.folders.length === 0) list = `<div class="sg-empty">Aucun projet ne correspond à « ${E(query)} »</div>`;
        else {
            if (view.loose.length || (!view.searching && view.folders.length)) {
                if (view.folders.length) list += '<div class="sg-folder sg-folder-none" data-sg-drop=""><span class="sg-fname">Sans dossier</span></div>';
                list += view.loose.map(row).join('');
            }
            view.folders.forEach(f => {
                list += `<div class="sg-folder${f.open ? ' is-open' : ''}" data-sg-act="toggle-folder" data-sg-folder="${E(f.name)}" data-sg-drop="${E(f.name)}">
                    <span class="sg-caret">▸</span>${folderIcon}<span class="sg-fname">${slHighlight(f.name, query)}</span><span class="sg-count">${f.count}</span>
                    <span class="sg-tools">
                        <button type="button" class="sg-ico" data-sg-act="rename-folder" data-sg-folder="${E(f.name)}" title="Renommer le dossier" aria-label="Renommer le dossier">✎</button>
                        <button type="button" class="sg-ico sg-del" data-sg-act="delete-folder" data-sg-folder="${E(f.name)}" title="Supprimer le dossier (les projets sont gardés)" aria-label="Supprimer le dossier">×</button>
                    </span>
                </div>`;
                if (f.open) list += f.grids.length ? `<div class="sg-in" data-sg-drop="${E(f.name)}">${f.grids.map(row).join('')}</div>`
                    : `<div class="sg-in" data-sg-drop="${E(f.name)}"><div class="sg-empty sg-empty-in">Dossier vide — y ranger un projet avec son bouton dossier ou en le glissant ici</div></div>`;
            });
        }
        listEl.innerHTML = `<div class="sg-actions">${actions}</div>` + list;
        if (searchEl) {
            if (searchEl.value !== query) searchEl.value = query;
            searchEl.placeholder = view.total ? `Rechercher parmi ${view.total} projet${view.total > 1 ? 's' : ''}…` : 'Rechercher…';
        }
        const clr = $('sgSearchClear');
        if (clr) clr.hidden = !query;
        renderBackupInfo();
        renderSyncUI();
        if (isOpen()) place();
    }

    function bindList() {
        listEl.addEventListener('click', ev => {
            const el = ev.target.closest && ev.target.closest('[data-sg-act]');
            if (!el || !listEl.contains(el)) return;
            ev.stopPropagation();
            const act = el.dataset.sgAct, name = el.dataset.sgName, folder = el.dataset.sgFolder;
            if (act === 'load') { moveFor = null; loadSaved(name); }
            else if (act === 'delete') deleteSaved(name);
            else if (act === 'update') saveCurrent();
            else if (act === 'save') saveAs();
            else if (act === 'new') newProject();
            else if (act === 'import') pickImport();
            else if (act === 'move') { moveFor = moveFor === name ? null : name; renderList(); }
            else if (act === 'move-to') { moveFor = null; moveTo(name, folder); }
            else if (act === 'new-folder') newFolder(name);
            else if (act === 'toggle-folder') toggleFolder(folder);
            else if (act === 'rename-folder') renameFolder(folder);
            else if (act === 'delete-folder') deleteFolder(folder);
        });
        // Glisser un projet sur un dossier (ou sur « Sans dossier ») pour l'y ranger (souris ; au doigt : bouton dossier)
        let dragName = null;
        const target = ev => ev.target.closest && ev.target.closest('[data-sg-drop]');
        listEl.addEventListener('dragstart', ev => {
            const r = ev.target.closest && ev.target.closest('.sg-row');
            if (!r) return;
            dragName = r.dataset.sgName;
            try { ev.dataTransfer.setData('text/plain', dragName); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { /* ignoré */ }
            r.classList.add('is-dragging');
        });
        listEl.addEventListener('dragend', () => {
            dragName = null;
            listEl.querySelectorAll('.is-dragging, .is-drop').forEach(n => n.classList.remove('is-dragging', 'is-drop'));
        });
        listEl.addEventListener('dragover', ev => {
            const t = target(ev);
            if (!t || dragName === null) return;
            ev.preventDefault();
            listEl.querySelectorAll('.is-drop').forEach(n => { if (n !== t) n.classList.remove('is-drop'); });
            t.classList.add('is-drop');
        });
        listEl.addEventListener('dragleave', ev => { const t = target(ev); if (t && !t.contains(ev.relatedTarget)) t.classList.remove('is-drop'); });
        listEl.addEventListener('drop', ev => {
            const t = target(ev);
            if (!t || dragName === null) return;
            ev.preventDefault();
            const name = dragName;
            dragName = null;
            moveTo(name, t.dataset.sgDrop || '');
        });
    }

    /* ---------- Copie de sécurité ---------- */
    function download(blob, fileName) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fileName;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    function exportAll() {
        const saved = getSaved();
        if (!Object.keys(saved).length) { alert('Aucun projet sauvegardé : rien à exporter.'); return; }
        const now = new Date();
        const data = svsSnapshot(saved, getFolders(), getMeta(), now.toISOString());    // sert aussi de fichier de synchronisation
        download(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), slBackupFileName(now));
        try { localStorage.setItem(K.backupAt, String(now.getTime())); } catch (e) { /* ignoré */ }
        renderBackupInfo();
    }
    function importBackupData(data) {
        const n = data.grids.length;
        if (!confirm(`Restaurer la copie de sécurité (${n} projet${n > 1 ? 's' : ''}) ?\nLes projets sont ajoutés aux sauvegardes actuelles, rien n'est écrasé : un projet déjà présent est ignoré, un projet différent portant le même nom est ajouté sous un autre nom.`)) return;
        const r = slMergeBackup(getSaved(), getFolders(), data, cleanProject, cleanSettings);
        if (!writeLib(r.saved, r.folders)) return;
        query = '';
        renderList();
        refreshSaveButton();
        alert('Copie de sécurité restaurée : ' + slMergeSummary(r));
    }
    function renderBackupInfo() {
        const el = $('sgBackupInfo');
        if (!el) return;
        const t = Number(localStorage.getItem(K.backupAt));
        const has = Object.keys(getSaved()).length > 0;
        el.textContent = t > 0 ? 'Dernière copie : ' + new Date(t).toLocaleDateString('fr-FR') : (has ? 'Aucune copie de sécurité exportée' : '');
        el.classList.toggle('sg-warn', has && !(t > 0));
    }

    /* ---------- Importer un fichier ---------- */
    function pickImport() { const f = $('importFile'); if (f) f.click(); }
    function readText(file) {
        return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsText(file); });
    }
    // Un projet s'ajoute aux sauvegardes (sous un nom libre) et s'ouvre ; une copie de sécurité se restaure ;
    // une ancienne « sauvegarde de tous les projets » (fenêtre Projets d'avant) ajoute ses projets.
    async function importFile(file) {
        let text;
        try { text = await readText(file); } catch (e) { alert('Impossible de lire ce fichier.'); return; }
        let obj;
        try { obj = JSON.parse(text); } catch (e) { alert('Ce fichier n’est pas un projet (.json) du séquenceur.'); return; }
        if (slIsBackup(obj)) { importBackupData(obj); return; }
        if (obj && Array.isArray(obj.projects)) {
            const saved = getSaved();
            let n = 0;
            obj.projects.forEach(p => {
                const data = p && cleanProject(p.data);
                if (!data) return;
                const t = Date.parse(p.saved);
                saved[slUniqueName(String(p.name || 'Projet importé').slice(0, 80), saved)] = { grid: data, settings: null, savedAt: Number.isFinite(t) ? t : Date.now() };
                n++;
            });
            if (!n) { alert('Aucun projet lisible dans ce fichier.'); return; }
            if (writeLib(saved)) { renderList(); alert(n + ' projet' + (n > 1 ? 's ajoutés' : ' ajouté') + ' aux sauvegardes.'); }
            return;
        }
        const data = cleanProject(obj && obj.app === APP && obj.data ? obj.data : obj);
        if (!data) { alert('Ce fichier ne contient pas de projet valide pour le séquenceur.'); return; }
        let name = (obj && typeof obj.name === 'string' && obj.name.trim()) ? obj.name.trim().slice(0, 80)
            : file.name.replace(/\.json$/i, '').replace(/\.sequenceur$/i, '');
        if (!name) name = 'Projet importé';
        const saved = getSaved();
        const same = saved[name] && sigOf(dataOf(saved[name])) === sigOf(data);
        const finalName = same ? name : slUniqueName(name, saved);
        if (!same) {
            saved[finalName] = { grid: data, settings: null, savedAt: Date.now() };
            if (!writeLib(saved)) return;
        }
        loadSaved(finalName);
        renderList();
    }

    /* ---------- Synchronisation (saved-sync.js) ---------- */
    const localState = () => ({ saved: getSaved(), folders: getFolders(), meta: getMeta() });
    function deviceLabel() {
        const ua = navigator.userAgent || '';
        if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
        if (/iPhone/.test(ua)) return 'iPhone';
        if (/Android/.test(ua)) return 'Android';
        if (/Mac/.test(ua)) return 'Mac';
        if (/Windows/.test(ua)) return 'Windows';
        if (/Linux/.test(ua)) return 'Linux';
        return 'appareil';
    }
    const syncDeps = () => ({ sanitizeGrid: cleanProject, sanitizeSettings: cleanSettings, now: Date.now(), message: `Beat it : synchronisation des sauvegardes (${deviceLabel()})` });
    // Le projet affiché suit s'il a changé ailleurs et n'a pas de modification en cours ici ; sinon il reste tel quel (disquette bleue).
    function applySyncResult(r) {
        const name = loadedName, wasClean = isClean();
        if (!writeLib(r.saved, r.folders, { track: false, meta: r.meta })) return;
        syncNote = '';
        if (name && (r.received || []).includes(name)) {
            if (wasClean && !(deps.isPlaying && deps.isPlaying())) {
                loadSaved(name);
                syncNote = `« ${name} » a été mis à jour depuis un autre appareil.`;
            } else {
                delete sigs[name];
                syncNote = `« ${name} » a été modifié sur un autre appareil. La version affichée ici n'est pas celle-là : rouvrez le projet depuis la liste, ou sauvegardez pour garder celle-ci.`;
            }
        } else if (name && (r.removed || []).includes(name)) {
            delete sigs[name];
            syncNote = `« ${name} » a été supprimé sur un autre appareil (le projet reste affiché ; sauvegardez-le pour le garder).`;
        }
        renderList();
        refreshSaveButton();
    }
    function getGithub() { try { return ghsCleanConfig(store.get(K.github, null)); } catch (e) { return null; } }
    function syncStart() {
        if (syncStarted) return;
        syncStarted = true;
        const again = () => { if (document.visibilityState === 'visible' && Date.now() - syncLastTry > 15000) syncSoon(200); };
        document.addEventListener('visibilitychange', again);
        window.addEventListener('focus', again);
        window.addEventListener('online', () => syncSoon(500));
        setInterval(() => { if (document.visibilityState === 'visible' && !(deps.isPlaying && deps.isPlaying())) syncSoon(0); }, 120000);
        syncSoon(800);
    }
    function syncSoon(delay) {
        if (!getGithub()) return;
        clearTimeout(syncT);
        syncT = setTimeout(() => syncNow(), delay === undefined ? 1500 : delay);
        if (!syncBusy && (!syncState || syncState.state === 'ok')) setSyncStatus('pending');
    }
    async function syncNow() {
        const cfg = getGithub();
        if (!cfg) return null;
        if (syncBusy) { syncAgain = true; return null; }
        syncBusy = true;
        syncLastTry = Date.now();
        setSyncStatus('busy');
        let result = null;
        try {
            for (let i = 0; i < 3 && !result; i++) {
                const before = JSON.stringify(localState());
                const r = await ghsSyncCycle(cfg, JSON.parse(before), (u, o) => fetch(u, o), syncDeps());
                if (JSON.stringify(localState()) !== before) continue;      // une sauvegarde faite ici pendant l'échange : on recommence
                if (r.localChanged) applySyncResult(r);
                result = r;
            }
            if (result) setSyncStatus('ok', result); else syncAgain = true;
        } catch (e) {
            setSyncStatus(e && e.kind === 'network' ? 'offline' : 'error', null, e);
        } finally {
            syncBusy = false;
            if (syncAgain) { syncAgain = false; syncSoon(300); }
        }
        return result;
    }
    function setSyncStatus(state, r, err) {
        const prev = syncState || {};
        syncState = { state, at: state === 'ok' ? Date.now() : prev.at, summary: r ? svsSummary(r) : prev.summary, error: err ? ghsErrorText(err) : '' };
        renderSyncUI();
    }
    function syncStatusText() {
        if (!getGithub()) return '';
        const st = syncState || { state: 'pending' };
        const hour = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        if (st.state === 'busy') return 'Synchronisation…';
        if (st.state === 'offline') return 'Hors ligne : reprendra au retour du réseau';
        if (st.state === 'error') return 'Erreur : ' + st.error;
        if (st.state === 'ok') return `Synchronisé à ${hour(st.at)}` + (st.summary && st.summary !== 'rien de nouveau' ? ` — ${st.summary}` : '');
        return 'En attente de synchronisation…';
    }
    function renderSyncUI() {
        const cfg = getGithub(), st = (syncState && syncState.state) || 'pending';
        const dot = $('sgSyncDot');
        if (dot) { dot.hidden = !cfg; dot.dataset.state = st; dot.title = cfg ? syncStatusText() : ''; }
        if (!root) return;
        const status = $('sgSyncStatus');
        if (status) { status.textContent = cfg ? syncStatusText() : (fileSync ? 'Fichier' : 'Désactivée'); status.dataset.state = cfg ? st : ''; }
        $('sgGhOn').hidden = !cfg;
        $('sgGhOff').hidden = !!cfg;
        if (cfg) $('sgGhWhere').textContent = `${cfg.repo} · ${cfg.path}`;
        const ghState = $('sgGhState');
        ghState.textContent = cfg ? syncStatusText() : '';
        ghState.dataset.state = st;
        const note = $('sgSyncNote');
        note.textContent = syncNote || '';
        note.hidden = !syncNote;
        $('sgFileInfo').textContent = (fileSync && fileSync.text) || '';
        $('sgFileSave').classList.toggle('sg-btn-hot', !!(fileSync && fileSync.needsSave));
    }
    async function enableGithub() {
        const raw = { repo: $('sgGhRepo').value, path: $('sgGhPath').value, token: $('sgGhToken').value };
        const cfg = svsParseConfigCode(raw.token) || svsParseConfigCode(raw.repo) || ghsCleanConfig(raw);
        if (!cfg) {
            if (!ghsParseRepo(raw.repo)) alert('Dépôt : indiquez « utilisateur/dépôt » (par exemple « harmoniamundi/beat-it-donnees »).');
            else if (!ghsCleanPath(raw.path)) alert('Nom de fichier invalide.');
            else alert('Jeton : collez le jeton d’accès GitHub (il commence par « github_pat_ »), ou un code de configuration copié sur un autre appareil.');
            return;
        }
        try { store.set(K.github, cfg); } catch (e) { alert('Impossible d’enregistrer le réglage.'); return; }
        syncState = null;
        const r = await syncNow();
        if (!r) {
            const msg = (syncState && syncState.error) || 'échec';
            store.del(K.github);
            syncState = null;
            renderSyncUI();
            alert('La synchronisation n’a pas pu être activée : ' + msg + '.');
            return;
        }
        $('sgGhToken').value = '';
        alert('Synchronisation activée sur cet appareil.\n' + (r.created ? 'Le fichier a été créé dans le dépôt.' : 'Résultat : ' + svsSummary(r) + '.'));
    }
    function disableGithub() {
        if (!confirm('Arrêter la synchronisation automatique sur cet appareil ?\nLes projets restent ici et dans le dépôt ; le jeton est effacé de cet appareil.')) return;
        store.del(K.github);
        clearTimeout(syncT);
        syncState = null;
        renderSyncUI();
    }
    function copySyncCode() {
        const code = svsConfigCode(getGithub());
        if (!code) return;
        const fallback = () => prompt('Copiez ce code, puis collez-le dans le champ « Jeton » de l’autre appareil (il contient le jeton : ne le partagez pas) :', code);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => alert('Code copié. Sur l’autre appareil : Sauvegardes › Synchronisation › collez-le dans le champ « Jeton », puis « Activer ».\nCe code contient le jeton : ne le partagez pas.'), fallback);
        } else fallback();
    }
    async function onSyncFile(file) {
        let doc;
        try { doc = JSON.parse(await readText(file)); } catch (e) { alert('Ce fichier n’est pas un JSON valide.'); return; }
        if (!slIsBackup(doc)) { alert('Ce fichier n’est pas un fichier de synchronisation (ou de copie de sécurité) de Beat it.'); return; }
        const d = syncDeps();
        const r = svsMerge(localState(), doc, d.sanitizeGrid, d.sanitizeSettings, d.now);
        if (r.localChanged) applySyncResult(r);
        try { localStorage.setItem(K.fileName, file.name); } catch (e) { /* ignoré */ }
        fileSync = {
            needsSave: r.remoteChanged,
            text: `« ${file.name} » lu : ${svsSummary(r)}. ` + (r.remoteChanged
                ? 'Enregistrez maintenant le fichier (bouton 2) à la place de l’ancien, pour y reporter les changements de cet appareil.'
                : 'Le fichier était déjà à jour.')
        };
        renderSyncUI();
    }
    function syncFileSave() {
        const st = localState();
        const doc = svsSnapshot(st.saved, st.folders, st.meta, new Date().toISOString());
        const name = localStorage.getItem(K.fileName) || SVS_DEFAULT_FILE;
        const blob = new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' });
        const done = () => {
            fileSync = { needsSave: false, text: `« ${name} » enregistré. Sur un autre appareil : 1. Lire le fichier, puis 2. Enregistrer s’il le demande.` };
            renderSyncUI();
        };
        // iPhone / iPad : feuille de partage, puis « Enregistrer dans Fichiers » (choisir le même dossier iCloud et remplacer)
        const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        let f = null;
        try { f = new File([blob], name, { type: 'application/json' }); } catch (e) { /* ignoré */ }
        if (touch && f && navigator.canShare && navigator.canShare({ files: [f] })) {
            navigator.share({ files: [f] }).then(done, e => { if (!e || e.name !== 'AbortError') { download(blob, name); done(); } });
            return;
        }
        download(blob, name);
        done();
    }

    /* ---------- Fenêtre flottante ---------- */
    function build() {
        root = document.createElement('div');
        root.id = 'savedModal';
        root.className = 'sg-modal';
        root.hidden = true;
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', 'Sauvegardes');
        root.innerHTML = `
        <div class="sg-card">
            <div id="sgHead" class="sg-head" title="Glisser pour déplacer">
                <span class="sg-title">Sauvegardes</span>
                <button type="button" class="sg-x" data-sg-close title="Fermer (Échap)" aria-label="Fermer">✕</button>
            </div>
            <div class="sg-searchbar">
                <div class="sg-search">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
                    <input type="search" id="sgSearch" autocomplete="off" spellcheck="false" placeholder="Rechercher…" aria-label="Rechercher un projet sauvegardé">
                    <button type="button" id="sgSearchClear" hidden title="Effacer la recherche" aria-label="Effacer la recherche">×</button>
                </div>
                <button type="button" class="sg-btn" data-sg-newfolder title="Créer un dossier pour ranger les projets">＋ Dossier</button>
            </div>
            <div id="sgList" class="sg-list"></div>
            <div class="sg-backup">
                <div class="sg-backup-head">
                    <span class="sg-backup-title" title="Tous les projets sauvegardés dans ce navigateur, avec leurs dossiers, dans un seul fichier : à garder en lieu sûr pour ne rien perdre si le cache du navigateur est vidé">Copie de sécurité</span>
                    <span id="sgBackupInfo"></span>
                </div>
                <div class="sg-backup-btns">
                    <button type="button" class="sg-btn" data-sg-exportall title="Enregistrer tous les projets sauvegardés (et leurs dossiers) dans un seul fichier .json">Tout exporter</button>
                    <button type="button" class="sg-btn" data-sg-restore title="Ajouter aux sauvegardes les projets d'une copie de sécurité (rien n'est écrasé)">Restaurer…</button>
                    <input type="file" id="sgBackupFile" accept=".json,application/json" hidden>
                </div>
            </div>
            <details class="sg-sync" id="sgSync">
                <summary><span class="sg-backup-title">Synchronisation</span><span id="sgSyncStatus"></span></summary>
                <div class="sg-sync-body">
                    <div id="sgSyncNote" class="sg-sync-alert" hidden></div>
                    <div class="sg-sync-block">
                        <div class="sg-sync-h">Avec un fichier <span>iCloud Drive, Dropbox, clé USB…</span></div>
                        <div class="sg-backup-btns">
                            <button type="button" class="sg-btn" data-sg-syncread title="Lire le fichier de synchronisation et fusionner : la version la plus récente de chaque projet l'emporte, les suppressions sont reportées">1. Lire le fichier…</button>
                            <button type="button" id="sgFileSave" class="sg-btn" title="Enregistrer le fichier de synchronisation, à la place de l'ancien (la première fois : pour le créer)">2. Enregistrer</button>
                            <input type="file" id="sgSyncFile" accept=".json,application/json" hidden>
                        </div>
                        <div id="sgFileInfo" class="sg-sync-info"></div>
                    </div>
                    <div class="sg-sync-block">
                        <div class="sg-sync-h">Automatique avec GitHub <span>dépôt privé</span></div>
                        <div id="sgGhOff" class="sg-sync-form">
                            <input type="text" id="sgGhRepo" placeholder="utilisateur/dépôt" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Dépôt GitHub">
                            <input type="text" id="sgGhPath" placeholder="${GHS_DEFAULT_PATH}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Fichier dans le dépôt">
                            <input type="password" id="sgGhToken" placeholder="Jeton (github_pat_…) ou code de configuration" autocomplete="off" aria-label="Jeton d'accès ou code de configuration">
                            <button type="button" class="sg-btn sg-btn-go" data-sg-ghon>Activer sur cet appareil</button>
                            <details class="sg-help">
                                <summary>Comment faire ?</summary>
                                <ol>
                                    <li>Sur github.com, créez un <b>dépôt privé</b> vide (par exemple « beat-it-donnees »).</li>
                                    <li>Créez un jeton : <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Settings › Developer settings › Fine-grained tokens › Generate new token</a>.</li>
                                    <li><i>Repository access</i> : <b>Only select repositories</b> › ce dépôt. <i>Permissions</i> › <i>Contents</i> : <b>Read and write</b>. Durée au choix (à l'échéance, il faudra un nouveau jeton).</li>
                                    <li>Collez le dépôt et le jeton ici, puis « Activer ». Le fichier est créé s'il n'existe pas.</li>
                                    <li>Sur vos autres appareils : « Copier le code » ici, puis collez ce code dans le champ « Jeton » là-bas (dans la webapp elle-même, pas dans Safari).</li>
                                </ol>
                                <p>Le jeton reste dans ce navigateur et ne donne accès qu'à ce dépôt. La synchronisation se fait à l'ouverture, à chaque sauvegarde et au retour dans l'appli.</p>
                            </details>
                        </div>
                        <div id="sgGhOn" hidden>
                            <div id="sgGhWhere" class="sg-sync-where"></div>
                            <div id="sgGhState" class="sg-sync-info"></div>
                            <div class="sg-backup-btns">
                                <button type="button" class="sg-btn" data-sg-syncnow>Synchroniser</button>
                                <button type="button" class="sg-btn" data-sg-copycode title="Copier un code pour activer la synchronisation sur un autre appareil (contient le jeton)">Copier le code</button>
                                <button type="button" class="sg-btn" data-sg-ghoff>Désactiver</button>
                            </div>
                        </div>
                    </div>
                </div>
            </details>
        </div>`;
        document.body.append(root);
        listEl = $('sgList');
        searchEl = $('sgSearch');
        bindList();
        root.addEventListener('click', ev => {
            const b = ev.target.closest('button');
            if (!b) return;
            if (b.hasAttribute('data-sg-close')) close();
            else if (b.hasAttribute('data-sg-newfolder')) newFolder();
            else if (b.hasAttribute('data-sg-exportall')) exportAll();
            else if (b.hasAttribute('data-sg-restore')) $('sgBackupFile').click();
            else if (b.hasAttribute('data-sg-syncread')) $('sgSyncFile').click();
            else if (b.id === 'sgFileSave') syncFileSave();
            else if (b.hasAttribute('data-sg-ghon')) enableGithub();
            else if (b.hasAttribute('data-sg-ghoff')) disableGithub();
            else if (b.hasAttribute('data-sg-syncnow')) syncNow();
            else if (b.hasAttribute('data-sg-copycode')) copySyncCode();
            else if (b.id === 'sgSearchClear') { query = ''; moveFor = null; renderList(); searchEl.focus(); }
        });
        $('sgBackupFile').addEventListener('change', async e => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            if (!f) return;
            let data;
            try { data = JSON.parse(await readText(f)); } catch (er) { alert('Ce fichier n’est pas un JSON valide.'); return; }
            if (slIsBackup(data)) importBackupData(data);
            else if (cleanProject(data && data.data) || cleanProject(data)) alert('Ce fichier contient un seul projet, pas une copie de sécurité : utilisez « Importer ».');
            else alert('Ce fichier n’est pas une copie de sécurité des sauvegardes de Beat it.');
        });
        $('sgSyncFile').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            if (f) onSyncFile(f);
        });
        searchEl.addEventListener('input', () => { query = searchEl.value || ''; moveFor = null; renderList(); });
        searchEl.addEventListener('keydown', ev => {
            if (ev.key === 'Escape') {
                ev.preventDefault(); ev.stopPropagation();
                if (query) { query = ''; renderList(); } else close();
            } else if (ev.key === 'Enter') {                     // Entrée : ouvre le premier projet trouvé
                ev.preventDefault();
                const first = listEl.querySelector('.sg-row');
                if (first) loadSaved(first.dataset.sgName);
            }
        });
        // Déplacement en glissant la barre de titre (souris ou doigt)
        const head = $('sgHead');
        head.addEventListener('pointerdown', ev => {
            if (ev.button > 0 || ev.target.closest('button') || root.classList.contains('sg-sheet')) return;
            const r = root.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
            try { head.setPointerCapture(ev.pointerId); } catch (e) { /* ignoré */ }
            root.classList.add('sg-dragging');
            const move = e => {
                const left = Math.min(Math.max(0, e.clientX - dx), Math.max(0, window.innerWidth - root.offsetWidth));
                const top = Math.min(Math.max(0, e.clientY - dy), Math.max(0, window.innerHeight - root.offsetHeight));
                root.style.left = left + 'px'; root.style.top = top + 'px';
                pos = { left, top };
            };
            const up = () => {
                root.classList.remove('sg-dragging');
                head.removeEventListener('pointermove', move);
                head.removeEventListener('pointerup', up);
                head.removeEventListener('pointercancel', up);
            };
            head.addEventListener('pointermove', move);
            head.addEventListener('pointerup', up);
            head.addEventListener('pointercancel', up);
            ev.preventDefault();
        });
        window.addEventListener('resize', () => { if (isOpen()) place(); });
        root.addEventListener('toggle', () => { if (isOpen()) place(); }, true);
        // Un clic en dehors ferme la fenêtre (le bouton « Sauvegardes » l'ouvre et la ferme lui-même)
        document.addEventListener('pointerdown', ev => {
            if (!isOpen()) return;
            if (ev.target.closest && ev.target.closest('#savedModal, #savedBtn')) return;
            if (document.querySelector('.kb-modal')) return;
            close();
        }, true);
        const typing = t => t && t.matches && t.matches('input[type="text"], input[type="search"], input[type="password"], textarea');
        root.addEventListener('keydown', ev => {
            ev.stopPropagation();                            // la barre d'espace ne lance pas la lecture ici
            if (ev.key === 'Escape' && !typing(ev.target)) close();
        });
        // Échap ferme aussi la fenêtre quand le focus est ailleurs (sauf dans un champ de saisie ou une autre fenêtre)
        document.addEventListener('keydown', ev => {
            if (ev.key !== 'Escape' || !isOpen() || typing(ev.target) || document.querySelector('.kb-modal')) return;
            if (ev.target.closest && ev.target.closest('#savedModal')) return;
            ev.stopPropagation();
            close();
        }, true);
    }
    // S'ouvre sous le bouton ; une fois déplacée, se rouvre où on l'a laissée. Téléphone : feuille du bas.
    function place() {
        const narrow = window.innerWidth <= 640;
        root.classList.toggle('sg-sheet', narrow);
        if (narrow) { root.style.left = ''; root.style.top = ''; return; }
        let p = pos;
        if (!p) {
            const btn = $('savedBtn');
            const r = btn ? btn.getBoundingClientRect() : { left: 16, bottom: 60 };
            p = { left: r.left, top: r.bottom + 6 };
        }
        root.style.left = Math.min(Math.max(0, p.left), Math.max(0, window.innerWidth - root.offsetWidth)) + 'px';
        root.style.top = Math.min(Math.max(0, p.top), Math.max(0, window.innerHeight - root.offsetHeight)) + 'px';
    }
    function open() {
        if (!root) build();
        renderList();
        root.hidden = false;
        place();
        $('savedBtn') && $('savedBtn').setAttribute('aria-expanded', 'true');
        if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) { try { searchEl.focus({ preventScroll: true }); } catch (e) { /* ignoré */ } }
    }
    function close() {
        if (!root || root.hidden) return;
        root.hidden = true;
        moveFor = null;
        $('savedBtn') && $('savedBtn').setAttribute('aria-expanded', 'false');
    }
    const isOpen = () => !!root && !root.hidden;
    const toggle = () => { if (isOpen()) close(); else open(); };

    // Nom du projet pour les fichiers exportés (sans les caractères refusés par les systèmes de fichiers)
    const fileBase = () => (loadedName || 'sequenceur').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'sequenceur';
    function projectFile(name) {
        return new Blob([JSON.stringify({ app: APP, format: 1, name: name || loadedName || 'Sans titre', saved: new Date().toISOString(), data: deps.getData() })], { type: 'application/json' });
    }

    /* ---------- Démarrage ---------- */
    function init(d) {
        deps = d;
        sigs = store.get(K.sigs, {}) || {};
        migrate();
        loadedName = String(store.get(K.title, '') || '').slice(0, TITLE_MAX);
        // les empreintes gardées ne valent que pour les projets encore sauvegardés
        const saved = getSaved();
        Object.keys(sigs).forEach(k => { if (!saved[k]) delete sigs[k]; });
        // au premier lancement après la mise à jour : le projet affiché est « propre » s'il est identique à sa sauvegarde
        if (loadedName && saved[loadedName] && !(loadedName in sigs) && sigOf(dataOf(saved[loadedName])) === sigOf(deps.getData())) markSaved(loadedName);
        const inp = $('songTitle');
        if (inp) {
            inp.maxLength = TITLE_MAX;
            inp.addEventListener('input', () => { fitTitle(); refreshSaveButton(); });
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
            inp.addEventListener('blur', () => commitTitle(inp.value));
            inp.addEventListener('keydown', e => {
                if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
                else if (e.key === 'Escape') { e.preventDefault(); inp.value = loadedName; inp.blur(); }
            });
        }
        const sb = $('saveBtn');
        if (sb) {
            sb.addEventListener('mousedown', e => e.preventDefault());       // le titre en cours de saisie est validé par saveCurrent
            sb.addEventListener('click', saveCurrent);
        }
        const btn = $('savedBtn');
        if (btn) btn.addEventListener('click', toggle);
        const imp = $('importFile');
        if (imp) imp.addEventListener('change', () => { const f = imp.files && imp.files[0]; imp.value = ''; if (f) importFile(f); });
        const ib = $('importBtn');
        if (ib) ib.addEventListener('click', pickImport);
        renderTitle();
        renderSyncUI();
        syncStart();
    }

    return {
        init, open, close, isOpen, toggle, saveCurrent, saveAs, saveByShortcut, newProject, pickImport, importFile,
        refreshSaveButton, renderTitle, projectFile, fileBase, title: () => loadedName,
        _cleanProject: cleanProject, _sigOf: sigOf
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Projects;
