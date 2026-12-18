// audio/cs-voices.js — sons repris de Chord Scales : les chaînes de timbre (égaliseur, compresseur, cabine Leslie, ampli de
// guitare…) et les instruments synthétisés (orgue à tirettes, string machine, piano électrique) que Chord Scales utilise dans
// ses orchestres. Les instruments eux-mêmes sont dans audio/rock-synths.js et audio/vpo-brass.js (fichiers identiques à ceux de
// Chord Scales) ; ce fichier ne fait que les brancher sur la chaîne de chaque instrument de la mélodie (audio-engine.js).
// Aucun accès au DOM. Chargé par index.html après rock-synths.js et vpo-brass.js.
//
// Une « chaîne de timbre » (TONES) se place en tête de la chaîne de l'instrument : note → (verrous du pas) → couper/isoler →
// chaîne de timbre → réglages de l'éditeur de son (saturation, filtre, chorus, écho, panoramique, volume, réverbération).
// Les réglages des chaînes sont ceux de Chord Scales (index.html : _getGuitarBus, _tuneGuitarBus, _getAccordionBus,
// _getPzBuses, _getBrassBuses, _addViolinRoom ; vpo-brass.js : VPO_TONE_LOWPASS).

const CsVoices = (() => {
    'use strict';

    // Égaliseur : [type, fréquence, gain (dB), Q] ; compresseur : [seuil, genou, rapport, attaque, relâchement]
    const COMP_SOFT = [-24, 16, 2.5, 0.008, 0.2];
    // Guitare classique (nylon, MusyngKite) : chaîne commune, réglée selon le jeu (orchestres Guitare, Flamenco, Baden Powell, Cuba)
    const nylonEq = (body, warm, ping, air, lp) => [['highpass', 70, null, 0.7], ['peaking', 115, body, 1.1], ['lowshelf', 260, warm],
        ['peaking', 2900, ping, 0.9], ['highshelf', 4200, air], ['lowpass', lp, null, 0.5]];
    const NYLON_COMP = [-26, 18, 2.5, 0.006, 0.18];
    // Passe-bas de timbre des échantillons Virtual Playing Orchestra (vpo-brass.js) : deux Butterworth en série
    const vpoLp = (name) => {
        const fc = (typeof VPO_TONE_LOWPASS !== 'undefined' && VPO_TONE_LOWPASS[name]) || null;
        return fc ? [['lowpass', fc, null, -3.0103, true], ['lowpass', fc, null, -3.0103, true]] : [];
    };
    // Section de cuivres : compresseur doux, puis le bus (Chord Scales : _getBrassBuses)
    const BRASS_COMP = [-22, 14, 3, 0.01, 0.22];

    const TONES = {
        // --- guitares (Chord Scales : orchestre Guitare et ses variantes)
        nylon:    { eq: nylonEq(2, 1.5, -3.5, -4.5, 8500), comp: NYLON_COMP, makeup: 1.35 },          // guitare seule
        flamenca: { eq: nylonEq(1, 0, -1.5, -1.5, 10000), comp: NYLON_COMP, makeup: 1.35 },          // plus sèche, plus claire
        violao:   { eq: nylonEq(1.6, 1, -2.2, -3, 9200), comp: NYLON_COMP, makeup: 1.35 },           // violão (Baden Powell)
        tres:     { eq: nylonEq(1.2, 0.5, -1, -2.5, 9500), comp: NYLON_COMP, makeup: 1.35 },         // tres cubain, plus mordant
        jazzgtr:  { eq: [['highpass', 85, null, 0.7], ['peaking', 220, 2, 1], ['peaking', 2200, 2.5, 0.9], ['highshelf', 4500, -6], ['lowpass', 6500, null, 0.5]],
                    comp: COMP_SOFT, makeup: 1.3 },                                                   // guitare électrique claire de jazz (quinteto)
        amp:      { amp: true },                                                                      // ampli : voir AMP_TONES (rock-synths.js)
        // --- claviers synthétisés (rock-synths.js)
        organ:    { organ: true },                                                                    // cabine Leslie
        organDrive: { organ: true, drive: true },                                                     // Leslie + saturation de la lampe
        machine:  { strings: true },                                                                  // chœur d'ensemble
        epiano:   { epiano: true },                                                                   // graves nettoyés, trémolo léger
        // --- anches
        accordion: { eq: [['highpass', 130, null, 0.7], ['peaking', 1800, 2.5, 0.9], ['lowshelf', 300, 1.5], ['highshelf', 5000, -4], ['lowpass', 7500, null, 0.5]],
                     comp: COMP_SOFT, makeup: 1.3 },
        bandoneon: { eq: [['highpass', 110, null, 0.7], ['peaking', 1400, 3, 0.9], ['lowshelf', 280, 1.5], ['highshelf', 5000, -5], ['lowpass', 7000, null, 0.5]],
                     comp: COMP_SOFT, makeup: 1.3 },
        // --- cordes frottées (VPO)
        violin:   { eq: [['highpass', 160, null, 0.7], ['peaking', 280, 2, 1.1], ['peaking', 550, 1.5, 1.2], ['peaking', 1600, -1.5, 1.4], ['peaking', 3100, -3, 1],
                    ['highshelf', 5500, -5], ['lowpass', 8000, null, 0.6]], comp: [-24, 16, 1.6, 0.008, 0.2], makeup: 1.25, room: true },
        // --- cuivres (VPO)
        trumpet:  { eq: vpoLp('trumpet').concat([['highpass', 200, null, 0.7], ['peaking', 1100, 1.5, 0.9], ['peaking', 2900, -4.5, 1], ['highshelf', 3800, -3], ['lowpass', 5200, null, 0.5]]),
                    vib: [4.7, 0.00011], comp: BRASS_COMP, makeup: 1.25 },
        horn:     { eq: vpoLp('french_horn').concat([['highpass', 100, null, 0.7], ['lowshelf', 250, 2], ['lowpass', 4600, null, 0.5]]), comp: BRASS_COMP, makeup: 1.25 },
        trombone: { eq: vpoLp('trombone').concat([['highpass', 70, null, 0.7], ['lowshelf', 200, 2.5], ['peaking', 900, 1.5, 1], ['lowpass', 4800, null, 0.5]]), comp: BRASS_COMP, makeup: 1.25 },
        tuba:     { eq: vpoLp('tuba').concat([['highpass', 38, null, 0.7], ['lowshelf', 140, 2], ['peaking', 650, -2, 1], ['lowpass', 2600, null, 0.5]]) }
    };

    // Petite salle du violon (Chord Scales : _addViolinRoom), en parallèle du son direct
    function violinRoom(ctx, input, out, keep) {
        if (typeof ctx.createConvolver !== 'function') return;
        const sr = ctx.sampleRate, len = Math.floor(sr * 0.6);
        const ir = ctx.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
            const data = ir.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const k = 0.25 + 0.6 * Math.exp(-t / 0.08);
                lp += k * ((Math.random() * 2 - 1) - lp);
                data[i] = lp * Math.exp(-t / 0.16) * (t < 0.004 ? t / 0.004 : 1);
            }
            [[0.011, 0.5], [0.019, 0.38], [0.027, 0.3], [0.041, 0.22]].forEach(([d, g], n) => {
                const at = Math.floor(sr * (d + (ch ? 0.0025 * (n + 1) : 0)));
                if (at < len) data[at] += g * (n % 2 === ch ? 1 : 0.7);
            });
        }
        const conv = ctx.createConvolver();
        conv.normalize = true;
        conv.buffer = ir;
        const tone = ctx.createBiquadFilter();
        tone.type = 'lowpass'; tone.frequency.value = 5000; tone.Q.value = 0.5;
        const wet = ctx.createGain();
        wet.gain.value = 0.32;
        input.connect(conv); conv.connect(tone); tone.connect(wet); wet.connect(out);
        keep.push(conv, tone, wet);
    }

    // Construit la chaîne de timbre `name` dont la sortie va vers `dest`. Renvoie { input, amp?, organ?, dispose() } ou null (pas de chaîne).
    //   opts.tier : niveau de qualité (0 complet, 1 allégé, 2 minimal) · opts.ampTone : son de l'ampli (AMP_TONES)
    function buildTone(ctx, name, dest, opts) {
        const spec = TONES[name];
        if (!spec || !ctx || !dest) return null;
        opts = opts || {};
        const tier = opts.tier || 0;
        const tail = ctx.createGain();                  // un seul point de sortie : facile à débrancher quand l'instrument change de son
        tail.connect(dest);
        const keep = [tail];
        const res = { input: null, tail };
        const filt = (t) => {
            const f = ctx.createBiquadFilter();
            f.type = t[0]; f.frequency.value = t[1];
            if (t[2] !== null && t[2] !== undefined) f.gain.value = t[2];
            if (t[3] !== undefined) f.Q.value = t[3];
            keep.push(f);
            return f;
        };
        if (spec.amp && typeof createGuitarAmp === 'function') {
            res.amp = createGuitarAmp(ctx, tail, { tier, tone: opts.ampTone || 'clean' });
            res.input = res.amp.input;
            keep.push.apply(keep, res.amp.nodes);
        } else if (spec.organ && typeof createOrganBus === 'function') {
            res.organ = createOrganBus(ctx, tail, { tier, drive: !!spec.drive });
            res.input = res.organ.input;
            keep.push.apply(keep, res.organ.nodes);
        } else if (spec.strings && typeof createStringsBus === 'function') {
            const b = createStringsBus(ctx, tail, { tier });
            res.input = b.input; keep.push.apply(keep, b.nodes);
        } else if (spec.epiano && typeof createEPianoBus === 'function') {
            const b = createEPianoBus(ctx, tail, { tier });
            res.input = b.input; keep.push.apply(keep, b.nodes);
        } else if (spec.eq) {
            const chain = spec.eq.map(filt);
            if (spec.vib && tier < 2) {                   // léger vibrato du pupitre (ligne à retard modulée)
                const d = ctx.createDelay(0.05);
                d.delayTime.value = 0.004;
                const lfo = ctx.createOscillator();
                lfo.frequency.value = spec.vib[0];
                const lg = ctx.createGain();
                lg.gain.value = spec.vib[1];
                lfo.connect(lg); lg.connect(d.delayTime);
                lfo.start();
                keep.push(d, lfo, lg);
                chain.push(d);
            }
            let last = chain[chain.length - 1];
            if (spec.comp) {
                const c = ctx.createDynamicsCompressor();
                c.threshold.value = spec.comp[0]; c.knee.value = spec.comp[1]; c.ratio.value = spec.comp[2];
                c.attack.value = spec.comp[3]; c.release.value = spec.comp[4];
                keep.push(c);
                chain.push(c);
            }
            if (spec.makeup) {
                const m = ctx.createGain();
                m.gain.value = spec.makeup;
                keep.push(m);
                chain.push(m);
            }
            for (let i = 0; i + 1 < chain.length; i++) chain[i].connect(chain[i + 1]);
            last = chain[chain.length - 1];
            last.connect(tail);
            if (spec.room && tier < 2) violinRoom(ctx, last, tail, keep);
            res.input = chain[0];
        }
        if (!res.input) { tail.disconnect(); return null; }
        res.dispose = () => {
            try { tail.disconnect(); } catch (e) { /* déjà débranché */ }
            keep.forEach((n) => { if (n && typeof n.stop === 'function') { try { n.stop(); } catch (e) { /* déjà arrêté */ } } });
        };
        return res;
    }

    // Instrument synthétisé de rock-synths.js : 'organ' (registration), 'strings' (string machine), 'epiano'.
    // Les notes de ces instruments partent vers holder.input, qu'on règle juste avant chaque note (verrous du pas, couper / isoler).
    function createSynth(ctx, make, opts) {
        opts = opts || {};
        const holder = { input: null };
        let inst = null;
        if (make === 'organ' && typeof createOrganInstrument === 'function') inst = createOrganInstrument(ctx, holder, { tier: opts.tier, registration: opts.reg || 'rock' });
        else if (make === 'strings' && typeof createStringsInstrument === 'function') inst = createStringsInstrument(ctx, holder, { tier: opts.tier });
        else if (make === 'epiano' && typeof createEPianoInstrument === 'function') inst = createEPianoInstrument(ctx, holder, { tier: opts.tier });
        if (!inst) return null;
        return {
            play(note, when, dest, o) {
                holder.input = dest;
                return inst.play(note, when, o);
            }
        };
    }

    // Clic de métronome de Chord Scales : enregistrement d'un vrai métronome mécanique (METRONOME_CLICK, audio-config.js).
    // Accent : lecture à vitesse normale ; autres temps : un peu plus lent et moins fort (Chord Scales : _clickVoices).
    const CLICK_VOICES = { accent: { rate: 1.0, gain: 1.26 }, normal: { rate: 0.88, gain: 0.93 } };
    const clickBuffers = new WeakMap();
    function clickBuffer(ctx) {
        if (typeof METRONOME_CLICK === 'undefined') return null;
        if (clickBuffers.has(ctx)) return clickBuffers.get(ctx);
        const bin = atob(METRONOME_CLICK.pcm);
        const n = bin.length >> 1;
        const buffer = ctx.createBuffer(1, n, METRONOME_CLICK.rate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < n; i++) {
            let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
            if (v >= 0x8000) v -= 0x10000;
            data[i] = v / 32768;
        }
        clickBuffers.set(ctx, buffer);
        return buffer;
    }
    // Programme un clic à l'instant `when` vers `dest` ; renvoie la source (pour l'arrêter), ou null si l'échantillon manque.
    function playClick(ctx, dest, when, accent, level) {
        const buf = clickBuffer(ctx);
        if (!buf) return null;
        const v = CLICK_VOICES[accent ? 'accent' : 'normal'];
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = v.rate;
        const g = ctx.createGain();
        g.gain.value = v.gain * (level == null ? 0.5 : level);
        src.connect(g); g.connect(dest);
        const lead = (METRONOME_CLICK.lead / METRONOME_CLICK.rate) / v.rate;   // l'attaque tombe pile sur le temps
        src.start(Math.max(ctx.currentTime, when - lead));
        return src;
    }

    return { TONES, buildTone, createSynth, playClick, clickBuffer };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CsVoices };
}
