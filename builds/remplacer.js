/* Armes de remplacement d'un build. Sans interface : sert à Builds et à Loadouts. Mode d'emploi : outils/README.md
   Le classement est un calcul de l'appli, pas l'avis d'un joueur. Il s'appuie sur la note d'Aegis, l'élément, le type et l'usage. */
const D2Remplacer = (() => {
  const PTS = {S: 5, A: 4, B: 3, C: 2, D: 1, E: .5, F: 0}, USAGE = {vagues: 'G', boss: 'B', survie: 'SC'};
  const DIT = {vagues: 'forte en add clear', boss: 'forte en DPS boss', survie: 'forte en survie ou contre les champions'};
  /** Les légendaires qui vont dans cette case, la meilleure d'abord : [{arme, points sur 100, raisons, citee}]. */
  function classer(b, i, armes) {
    const n = b.armes[i].besoin; if (!n || n.pivot) return [];
    const cite = new Set(b.armes[i].choix.filter(c => !c.exotique).map(c => c.name.en)), par = new Map();
    for (const w of armes.armes) {
      if (w.exo || w.muni !== n.muni || (n.empl && w.empl !== n.empl) || (!n.empl && w.empl === 'power')) continue;
      const type = n.types.includes(w.g), perks = n.perks.filter(p => w.perks.includes(p)), citee = cite.has(w.n.en);
      if (n.oblige && (!type || (n.perks.length && !perks.length))) continue;
      const r = []; let p = 10 * (PTS[w.meta] ?? Math.max(0, (PTS[w.cat] ?? 1) - 1)); // 50 : force de l'arme
      if (citee) { r.push('conseillée par ce build'); p += 25; }
      if (n.el ? w.el === n.el : false) { r.push('bon élément pour ce build'); p += 20; }
      if (type) { r.push('type d’arme conseillé'); p += 10; }
      const u = [...USAGE[b.mission]]; if (u.some(x => w.top.includes(x))) { r.push(DIT[b.mission]); p += 12; } else if (u.some(x => w.autre.includes(x))) p += 5;
      if (n.perks.length) { if (perks.length === n.perks.length) { r.push(perks.length > 1 ? 'peut avoir les perks cherchés' : 'peut avoir le perk cherché'); p += 15; } else if (perks.length) p += 7; }
      if (w.meta) r.push(`${w.meta} dans la méta`);
      const x = {arme: w, points: Math.min(100, Math.round(p)), brut: p, raisons: r, citee}, a = par.get(w.n.en);
      if (!a || a.brut < p) par.set(w.n.en, x);
    }
    return [...par.values()].sort((x, y) => y.brut - x.brut || x.arme.n.fr.localeCompare(y.arme.n.fr, 'fr'));
  }
  /** Les exotiques qui peuvent remplacer l'arme exotique du build : même case, mêmes munitions, utile dans cette activité. */
  function exotiques(b, i, armes) {
    const n = b.armes[i].besoin; if (!n?.exo || n.pivot) return [];
    const ici = new Set(b.armes[i].choix.map(c => c.name.en));
    return armes.armes.filter(w => w.exo && w.empl === n.empl && w.muni === n.muni && !ici.has(w.n.en) && (w.scores?.[b.mission] ?? 0) >= 1).map(w => {
      const el = !!n.el && w.el === n.el, s = w.scores[b.mission], r = [];
      if (el) r.push('bon élément pour ce build'); if (s > 1) r.push(DIT[b.mission]); if (w.meta) r.push(`${w.meta} parmi les exotiques`);
      const p = 20 * s + 25 * el + 3 * (PTS[w.meta] ?? 0); return {arme: w, points: Math.min(100, Math.round(p)), brut: p, raisons: r};
    }).sort((x, y) => y.brut - x.brut || x.arme.n.fr.localeCompare(y.arme.n.fr, 'fr'));
  }
  /** items : c.items de D2Compte.lire(). scores : {instanceId: note sur 100 du roll} (facultatif). liste : classer() ou exotiques().
      Rend tes armes, la meilleure d'abord (75 % l'arme, 25 % le roll), et ce qui est mieux classé et que tu n'as pas. */
  function pourMoi(liste, items, scores = {}, nb = 3) {
    const miennes = [];
    for (const x of liste) {
      const l = items.filter(i => x.arme.h.includes(i.hash) || (i.name?.en === x.arme.n.en && !!i.exotic === !!x.arme.exo)); if (!l.length) continue;
      const best = l.map(i => ({i, s: scores[i.instanceId] ?? null})).sort((a, c) => (c.s ?? -1) - (a.s ?? -1))[0];
      miennes.push({...x, item: best.i, roll: best.s, total: best.s === null ? x.points : Math.round(.75 * x.points + .25 * best.s)});
    }
    miennes.sort((a, c) => c.total - a.total);
    const ai = new Set(miennes.map(m => m.arme.n.en)), seuil = miennes[0]?.points ?? -1;
    return {miennes: miennes.slice(0, nb), mieux: liste.filter(x => !ai.has(x.arme.n.en) && x.points > seuil).slice(0, nb)};
  }
  return {classer, exotiques, pourMoi};
})();
if (typeof module !== 'undefined') module.exports = D2Remplacer;
