/* Calcul des meilleures combinaisons d'armures. Sans page ni réseau : sert dans la page, dans un worker et dans les tests (outils/test_calcul.js).
   Règles du jeu utilisées (vérifiées le 2026-12-29 sur le manifeste 245114 et le code de DIM, voir README.md) :
   - six stats, de 0 à 200 chacune ;
   - armure 3.0 : trois stats de base ; la pièce maîtresse ajoute 5 aux trois autres ; armure 2.0 : 2 partout ;
   - un mod général par pièce : +10 (3 d'énergie) ou +5 (1 d'énergie) ;
   - armure T5 : un mod d'ajustement, +5 / -5 ou « équilibré » (+1 aux trois stats sans base) ;
   - ancienne armure d'artifice : +3 dans une stat ; un seul exotique porté. */
const Calcul = (() => {
  const CLES = ['weapons', 'health', 'class', 'grenade', 'super', 'melee'], MAX = 200, GROS = 100;
  const RANG = [1.3, 1.24, 1.18, 1.12, 1.06, 1];

  /** Valeur d'un point dans chaque stat : fort sous l'objectif (le plus gros objectif d'abord), faible au-delà. */
  function poids(cibles, prio = null) {
    const ordre = [0, 1, 2, 3, 4, 5].sort((a, b) => cibles[b] - cibles[a] || a - b), w = Array(6), g = Array(6);
    ordre.forEach((i, n) => { w[i] = GROS * RANG[n]; g[i] = cibles[i] > 0 ? RANG[n] : .3; });
    if (prio !== null) for (let i = 0; i < 6; i++) if (i !== prio) w[i] *= GROS; // maximum d'une stat : les autres objectifs passent avant
    return {T: cibles, w, g, ordre: [0, 1, 2, 3, 4, 5].sort((a, b) => w[b] - w[a]), gmax: Math.max(...g)};
  }
  const val = (P, i, x) => { if (x > MAX) x = MAX; const t = P.T[i]; return x <= t ? x * P.w[i] : t * P.w[i] + (x - t) * P.g[i]; };
  const total = (P, s) => { let v = 0; for (let i = 0; i < 6; i++) v += val(P, i, s[i]); return v; };
  /** Au mieux, ce que valent `pts` points de plus répartis librement : jamais en dessous de la vraie valeur. */
  function borne(P, s, pts) {
    let v = 0;
    for (let i = 0; i < 6; i++) v += val(P, i, s[i]);
    for (let n = 0; n < 6 && pts > 0; n++) { const i = P.ordre[n], d = P.T[i] - s[i]; if (d > 0) { const k = d < pts ? d : pts; v += k * P.w[i]; pts -= k; } }
    return v + pts * P.gmax;
  }

  /* Pose des bonus de même taille, un par un, là où ils rapportent le plus */
  function poser(P, s, tailles, notes) {
    for (const k of tailles) {
      let m = -1, best = 0;
      for (let i = 0; i < 6; i++) { const x = val(P, i, s[i] + k) - val(P, i, s[i]); if (x > best + 1e-9) { best = x; m = i; } }
      if (m >= 0) s[m] += k; notes?.push([k, m]);
    }
  }
  /** Meilleurs mods pour cinq pièces. base : somme des pièces et des fragments. Rend {v, s, gen, art, aj}. */
  function regler(P, base, pieces, avecNotes) {
    const gen = [], T = []; let art = 0;
    for (const p of pieces) { if (p.g) gen.push(p.g); if (p.art) art++; if (p.t) T.push(p); }
    gen.sort((a, b) => b - a);
    let mieux = null; const s = Float64Array.from(base), choix = [];
    const fin = () => {
      for (const ordre of art ? [0, 1] : [0]) {
        const x = Float64Array.from(s), ng = avecNotes ? [] : null, na = avecNotes ? [] : null, a3 = Array(art).fill(3);
        if (ordre) { poser(P, x, a3, na); poser(P, x, gen, ng); } else { poser(P, x, gen, ng); poser(P, x, a3, na); }
        const v = total(P, x); if (!mieux || v > mieux.v + 1e-9) mieux = {v, s: x, gen: ng, art: na, aj: avecNotes ? choix.slice() : null};
      }
    };
    const libres = P.T.some(t => t === 0);
    const aller = n => {
      if (n === T.length) return fin();
      const p = T[n];
      for (let i = 0; i < 6; i++) if (p.z & (1 << i)) s[i]++;
      choix.push([p, 'eq', -1]); aller(n + 1); choix.pop();
      for (let i = 0; i < 6; i++) if (p.z & (1 << i)) s[i]--;
      for (const t of p.t) {
        if (s[t] >= MAX || (P.T[t] === 0 && libres && P.T.some(x => x > 0))) continue;
        /* Où prendre les 5 points : là où ils valent le moins. Deux essais si toutes les stats comptent */
        const c = []; for (let u = 0; u < 6; u++) if (u !== t && s[u] >= 5) c.push([val(P, u, s[u]) - val(P, u, s[u] - 5), u]);
        c.sort((a, b) => a[0] - b[0]);
        for (const [, u] of c.slice(0, c[0]?.[0] < GROS ? 1 : 3)) { s[t] += 5; s[u] -= 5; choix.push([p, t, u]); aller(n + 1); choix.pop(); s[t] -= 5; s[u] += 5; }
      }
    };
    aller(0); return mieux;
  }

  /** Regroupe les pièces identiques pour le calcul, et retire celles qu'une autre dépasse partout. */
  function reduire(liste, sets) {
    const par = new Map(), utile = s => sets.some(x => x.set === s) ? s : '';
    for (const p of liste) { const k = [p.b, p.t ? p.z + ':' + p.t : '', p.art ? 1 : 0, p.g, p.ex ? 1 : 0, utile(p.set)].join('|'), x = par.get(k); if (x) x.memes.push(p); else par.set(k, {...p, memes: [p]}); }
    const l = [...par.values()];
    const bat = (a, b) => a !== b && (!a.ex || b.ex) && (!utile(b.set) || a.set === b.set) && a.g >= b.g && (a.art || !b.art) && (!b.t || (a.t && a.z === b.z && b.t.every(t => a.t.includes(t)))) && a.b.every((x, i) => x >= b.b[i]);
    return l.filter(b => !l.some(a => bat(a, b)));
  }

  /** emplacements : cinq listes de pièces {id, b:[6], z, t:[stats]|null, art, g, ex, set}. o = {cibles, bonus:[6], sets:[{set,n}], garder, prio, avance}.
      Une pièce exotique au plus. Rend {resultats:[{v, s, pieces, gen, art, aj}], essais, possibles}. */
  function chercher(emplacements, o) {
    const P = poids(o.cibles, o.prio ?? null), sets = o.sets || [], N = o.garder || 40, bonus = o.bonus || [0, 0, 0, 0, 0, 0];
    const L = emplacements.map(l => reduire(l, sets));
    const possibles = emplacements.reduce((n, l) => n * l.length, 1);
    if (L.some(l => !l.length)) return {resultats: [], essais: 0, possibles: 0};
    const pts = p => p.g + (p.art ? 3 : 0) + (p.t ? 5 : 0);
    /* Les meilleures pièces d'abord : la barre monte vite, et le reste s'élimine sans être essayé */
    for (const l of L) l.sort((a, b) => borne(P, b.b.map((x, i) => x * 5), pts(b) * 5) - borne(P, a.b.map((x, i) => x * 5), pts(a) * 5));
    const ordre = [0, 1, 2, 3, 4].sort((a, b) => L[a].length - L[b].length), M = ordre.map(i => L[i]);
    /* Au mieux, ce que les emplacements suivants peuvent apporter : par stat, et en points de mods */
    const haut = Array.from({length: 6}, () => [0, 0, 0, 0, 0, 0]), hp = [0, 0, 0, 0, 0, 0], ht = [0, 0, 0, 0, 0, 0];
    const somme = b => b.reduce((x, y) => x + y, 0);
    for (let n = 4; n >= 0; n--) { for (let i = 0; i < 6; i++) haut[n][i] = haut[n + 1][i] + Math.max(...M[n].map(p => p.b[i])); hp[n] = hp[n + 1] + Math.max(...M[n].map(pts)); ht[n] = ht[n + 1] + Math.max(...M[n].map(p => somme(p.b))); }
    const reste = sets.map((x) => { const r = [0, 0, 0, 0, 0, 0]; for (let n = 4; n >= 0; n--) r[n] = r[n + 1] + (M[n].some(p => p.set === x.set) ? 1 : 0); return r; });
    /* Bornes linéaires : chaque stat a un prix entre sa valeur au-delà et en dessous de l'objectif. Une pièce devient un seul nombre, donc l'élimination est rapide et serrée */
    const but = [0, 1, 2, 3, 4, 5].filter(i => P.T[i] > 0), bas = Math.min(...but.map(i => P.w[i]));
    const prix = [P.g, ...(but.length ? [P.g.map((g, i) => P.T[i] > 0 ? bas : g), P.g.map((g, i) => P.T[i] > 0 ? P.w[i] : g)] : [])];
    const lin = prix.map(l => { const m = Math.max(...l), v = b => b.reduce((n, x, i) => n + x * l[i], 0); let c = v(bonus);
      for (let i = 0; i < 6; i++) c += Math.max(val(P, i, P.T[i]) - l[i] * P.T[i], val(P, i, MAX) - l[i] * MAX);
      const pc = M.map(q => q.map(p => v(p.b) + pts(p) * m)), apres = [0, 0, 0, 0, 0, 0]; for (let n = 4; n >= 0; n--) apres[n] = apres[n + 1] + Math.max(...pc[n]);
      return {c, pc, apres}; });
    let top = [], seuil = -Infinity, essais = 0; const vus = new Map();
    const garde = r => {
      const k = Array.from(r.s).join(), a = vus.get(k); if (a) { if (r.v <= a.v) return; top.splice(top.indexOf(a), 1); }
      vus.set(k, r); let i = top.length; while (i && top[i - 1].v < r.v) i--; top.splice(i, 0, r);
      if (top.length > N) vus.delete(Array.from(top.pop().s).join()); if (top.length === N) seuil = top[N - 1].v;
    };
    const S = Array.from({length: 6}, () => new Float64Array(6)), choisies = Array(5), compte = sets.map(() => 0), x = new Float64Array(6);
    S[0].set(bonus);
    let fini = false; // maximum d'une stat : 200 atteint avec tous les autres objectifs, rien ne peut faire mieux
    const aller = (n, ex, p0, v0, v1, v2) => {
      const Mn = M[n];
      for (let q = 0; q < Mn.length; q++) {
        const p = Mn[q];
        if (fini) return;
        if (p.ex && ex) continue;
        const a0 = v0 + lin[0].pc[n][q]; if (a0 + lin[0].apres[n + 1] <= seuil) continue;
        let a1 = 0, a2 = 0;
        if (lin.length > 1) { a1 = v1 + lin[1].pc[n][q]; if (a1 + lin[1].apres[n + 1] <= seuil) continue; a2 = v2 + lin[2].pc[n][q]; if (a2 + lin[2].apres[n + 1] <= seuil) continue; }
        const s = S[n + 1], a = S[n]; for (let i = 0; i < 6; i++) s[i] = a[i] + p.b[i];
        const pt = p0 + pts(p); let ok = true;
        for (let k = 0; k < sets.length; k++) { if (p.set === sets[k].set) compte[k]++; if (compte[k] + reste[k][n + 1] < sets[k].n) ok = false; }
        if (ok) {
          if (n === 4) { if (borne(P, s, pt) > seuil) { essais++; choisies[4] = p; const r = regler(P, s, choisies, false); if (r.v > seuil) { garde({...r, base: Float64Array.from(s), pieces: choisies.slice()}); if (o.prio != null && r.s.every((x, i) => x >= P.T[i])) fini = true; } } }
          else {
            let bon = borne(P, s, pt + hp[n + 1] + ht[n + 1]) > seuil;
            if (bon) { for (let i = 0; i < 6; i++) x[i] = s[i] + haut[n + 1][i]; bon = borne(P, x, pt + hp[n + 1]) > seuil; }
            if (bon) { choisies[n] = p; aller(n + 1, ex || p.ex, pt, a0, a1, a2); }
          }
        }
        for (let k = 0; k < sets.length; k++) if (p.set === sets[k].set) compte[k]--;
        if (n === 0) o.avance?.((q + 1) / M[0].length);
      }
    };
    for (const l of o.depart || []) { const p = ordre.map(i => l[i]), s = p.reduce((x, y) => x.map((v, i) => v + y.b[i]), bonus.slice()); garde({...regler(P, s, p, false), base: Float64Array.from(s), pieces: p}); } // combinaisons déjà trouvées : un bon point de départ
    aller(0, false, 0, lin[0].c, lin[1]?.c, lin[2]?.c);
    const resultats = top.map(r => { const f = regler(P, r.base, r.pieces, true), pieces = Array(5); r.pieces.forEach((p, n) => { pieces[ordre[n]] = p; }); return finir(f, pieces, r.base); });
    return {resultats, essais, possibles};
  }
  /** Rattache chaque mod à une pièce : {s, pieces, mods:[{gen:[taille, stat]|null, art:stat|null, aj:[+stat, -stat]|'eq'|null}]}. */
  function finir(f, pieces, base) {
    const gen = [...f.gen], art = [...f.art];
    const mods = pieces.map(p => {
      const m = {gen: null, art: null, aj: null};
      if (p.g) { const i = gen.findIndex(([k]) => k === p.g); if (i >= 0) { const [k, st] = gen.splice(i, 1)[0]; if (st >= 0) m.gen = [k, st]; } }
      if (p.art) { const [, st] = art.shift(); if (st >= 0) m.art = st; }
      const a = f.aj.find(([q]) => q === p); if (a) m.aj = a[1] === 'eq' ? 'eq' : [a[1], a[2]];
      return m;
    });
    return {v: f.v, s: Array.from(f.s), base: Array.from(base), pieces, mods};
  }
  const manque = (s, T) => T.reduce((n, t, i) => n + Math.max(0, t - s[i]), 0);

  /** Le plus haut possible dans chaque stat, en gardant les autres objectifs. null si les autres ne tiennent déjà pas. */
  function maximum(emplacements, o, i) {
    const cibles = o.cibles.slice(); cibles[i] = MAX;
    const r = chercher(emplacements, {...o, cibles, prio: i, garder: 1}).resultats[0]; if (!r) return null;
    return {max: Math.min(MAX, r.s[i]), tient: r.s.every((x, k) => k === i || x >= o.cibles[k])};
  }

  /** Quelle pièce farmer : pour chaque pièce non exotique du résultat, la meilleure T5 possible (30 / 25 / 20), sans compter son ajustement.
      archetypes : [[principale, secondaire], …]. Rend la meilleure idée, ou null si rien n'avance vers les objectifs. */
  function aFarmer(res, o, archetypes, taille = 10) {
    const P = poids(o.cibles), avant = manque(res.s, o.cibles); let best = null; if (!avant) return null;
    res.pieces.forEach((p, n) => {
      if (p.ex) return;
      const reste = res.base.map((x, i) => x - p.b[i]);
      archetypes.forEach(([a, b], k) => { for (let c = 0; c < 6; c++) {
        if (c === a || c === b) continue;
        const bb = [5, 5, 5, 5, 5, 5]; bb[a] = 30; bb[b] = 25; bb[c] = 20;
        const l = res.pieces.slice(); l[n] = {b: bb, z: 0, t: null, art: false, g: p.g || taille, ex: false};
        const r = regler(P, reste.map((x, i) => x + bb[i]), l, false), m = manque(r.s, o.cibles);
        if (m < avant && (!best || r.v > best.v)) best = {v: r.v, n, archetype: k, troisieme: c, gain: avant - m, manque: m, s: Array.from(r.s)};
      } });
    });
    return best;
  }
  return {CLES, chercher, maximum, aFarmer, manque, poids, regler, borne, total, reduire};
})();
/* Dans un worker : {n, emplacements, options, maxima, archetypes} -> messages {n, type, ...} */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({data: d}) => {
  const t = Date.now(); let dernier = 0;
  const avance = x => { if (Date.now() - dernier > 100) { dernier = Date.now(); postMessage({n: d.n, type: 'avance', x}); } };
  const r = Calcul.chercher(d.emplacements, {...d.options, avance});
  postMessage({n: d.n, type: 'resultats', ...r, ms: Date.now() - t, farmer: r.resultats[0] ? Calcul.aFarmer(r.resultats[0], d.options, d.archetypes) : null});
  if (r.resultats.length) for (let i = 0; i < 6; i++) postMessage({n: d.n, type: 'maximum', i, ...(Calcul.maximum(d.emplacements, {...d.options, depart: r.resultats.map(x => x.pieces)}, i) || {max: null})});
  postMessage({n: d.n, type: 'fini'});
};
if (typeof module !== 'undefined') module.exports = Calcul;
