/* Suggestions d'équipement pour un loadout, sans interface. Armes : classement de app/builds/remplacer.js, rolls notés par app/rolls/verdict.js.
   Armures : calcul de l'appli sur les stats hors mods, selon les stats que le build demande. Ce n'est pas l'avis d'un joueur. */
window.D2Suggerer = (() => {
  const MUNI = {Principale: 1, Spéciale: 2, Lourde: 3}, EMPL = {Cinétique: 'kinetic', Énergie: 'energy', Puissance: 'power'};
  const mission = l => /gm|nuit noire|solo/i.test(l.activity || '') ? 'survie' : /raid|donjon|panth/i.test(l.activity || '') ? 'boss' : 'vagues';
  /* Ce que le personnage peut prendre : pas ce qu'un autre personnage porte ou a au courrier */
  const prenables = (compte, perso) => compte ? compte.items.filter(i => !(i.characterId && i.characterId !== perso && (i.location === 'equipped' || i.location === 'postmaster'))) : [];

  /** Le build qui sert de référence et la ligne de ses armes pour cette case. Sans build : élément du loadout et munitions qui manquent. */
  function besoin(l, k, build, muniDe) {
    let i = (build?.armes || []).findIndex(a => EMPL[a.slot] === k);
    if (i < 0) { const libres = (build?.armes || []).map((a, n) => [a, n]).filter(([a]) => !EMPL[a.slot]); i = (k === 'kinetic' ? libres[0] : k === 'energy' ? libres[1] : null)?.[1] ?? -1; }
    if (i >= 0 && build.armes[i].besoin) return {b: build, i};
    const autre = k === 'kinetic' ? 'energy' : 'kinetic', m = muniDe(l.weapons[autre]);
    const muni = k === 'power' ? 3 : m === 1 ? 2 : m === 2 ? 1 : k === 'kinetic' ? 1 : 2, el = l.subclass.element;
    return {b: {mission: build?.mission || mission(l), armes: [{choix: [], besoin: {empl: k, muni, el: el === 'prismatic' ? null : el, types: [], perks: []}}]}, i: 0};
  }
  /** {miennes, mieux} pour une case. Une arme portée par un autre personnage n'est ni proposée, ni annoncée « à obtenir ». */
  function arme(l, k, o) {
    const x = choisir(l, k, o), ai = new Set(), noms = new Set();
    for (const i of o.compte?.items || []) if (i.slot === k) { ai.add(i.hash); noms.add(i.name?.en); }
    return {...x, mieux: x.mieux.filter(m => !m.arme.h.some(h => ai.has(h)) && !noms.has(m.arme.n.en)).slice(0, 3)};
  }
  /* `voulu` : arme déjà choisie, pour ne montrer que mieux qu'elle. `remplace` : l'exotique du build manque. */
  function choisir(l, k, {compte, perso, armes, scores, build, muniDe, voulu, remplace}) {
    const items = prenables(compte, perso).filter(x => x.slot === k), rien = {miennes: [], mieux: [], actuelle: null};
    if (voulu && !remplace) { // une arme est déjà choisie : on ne la compare qu'au même type d'arme et au même élément
      const w = armes.armes.find(x => x.h.includes(voulu.hash)); if (!w) return rien;
      const liste = noter({mission: build?.mission || mission(l), empl: k, muni: w.muni, el: w.el, type: w.g}, armes, [w]), a = liste.find(x => x.arme === w); if (!a) return rien;
      const r = D2Remplacer.pourMoi(liste, items, scores, 40), fiche = r.miennes.find(x => x.arme === w), porte = voulu.instanceId && items.find(i => i.instanceId === voulu.instanceId), moi = porte && D2Remplacer.pourMoi([a], [porte], scores, 1).miennes[0];
      const s = moi ? moi.roll : fiche?.roll ?? null, total = moi?.total ?? fiche?.total ?? a.points;
      if (fiche) fiche.meme = true; // un autre exemplaire de la même arme, mieux noté
      const mieuxQue = x => x.total > total && (x.arme !== w || (porte && s !== null && x.roll > s && x.item.instanceId !== voulu.instanceId));
      return {miennes: r.miennes.filter(mieuxQue).slice(0, 2), mieux: liste.filter(x => x.points > a.points && !r.miennes.some(y => y.arme === x.arme)), actuelle: {...a, roll: s, total}};
    }
    const {b, i} = besoin(l, k, build, muniDe), n = b.armes[i].besoin;
    const liste = b === build ? D2Remplacer.classer(b, i, armes) : noter({mission: b.mission, empl: k, muni: n.muni, el: n.el}, armes);
    const r = D2Remplacer.pourMoi(liste, items, scores, 40), libre = b !== build || !n.types?.length;
    if (libre) { const t = b === build ? D2Remplacer.pourMoi(noter({mission: b.mission, empl: k, muni: n.muni, el: n.el}, armes), items, scores, 40) : r; return {miennes: t.miennes.slice(0, 3), mieux: [], actuelle: null, libre: true}; }
    return {miennes: r.miennes.slice(0, 3), mieux: r.mieux, actuelle: null};
  }
  /* Armes notées S, A ou B par Aegis, dans l'ordre : force dans la méta, élément de la doctrine et usage. Ce n'est pas un conseil de build. Avec `type`, l'élément et le type sont imposés */
  const PTS = {S: 5, A: 4, B: 3, C: 2, D: 1, E: .5, F: 0}, USAGE = {vagues: ['G', 'forte en add clear'], boss: ['B', 'forte en DPS boss'], survie: ['SC', 'forte en survie ou contre les champions']};
  function noter({mission: m, empl, muni, el, type}, armes, garde = []) {
    const par = new Map(), [U, dit] = USAGE[m] || USAGE.vagues;
    for (const w of armes.armes) {
      if (w.exo || w.empl !== empl || w.muni !== muni || (!'SAB'.includes(w.meta || '-') && !garde.includes(w)) || (type && (w.g !== type || w.el !== el))) continue;
      const r = []; let p = 10 * (PTS[w.meta] ?? Math.max(0, (PTS[w.cat] ?? 1) - 1));
      if (type) r.push('même type d’arme, même élément'); else if (el && w.el === el) { r.push('bon élément pour ta doctrine'); p += 20; }
      if ([...U].some(x => w.top.includes(x))) { r.push(dit); p += 12; } else if ([...U].some(x => w.autre.includes(x))) p += 5;
      if ('SAB'.includes(w.meta || '-')) r.push(w.meta === 'S' ? 'excellente dans la méta' : 'bonne dans la méta');
      const x = {arme: w, points: Math.min(100, Math.round(p)), brut: p, raisons: r, cherches: []}, a = par.get(w.n.en); if (!a || a.brut < p) par.set(w.n.en, x);
    }
    return [...par.values()].sort((x, y) => y.brut - x.brut || x.arme.n.fr.localeCompare(y.arme.n.fr, 'fr'));
  }

  /** Stats à favoriser, avec leur poids : celles du build, sinon les objectifs du loadout, sinon celles que son armure monte déjà. */
  function priorites(l, build, stats, compte) {
    const ordre = build?.stats?.length ? build.stats.map(s => s[0]) : Object.entries(l.stats || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    if (!ordre.length && compte) { // aucun choix : les stats les plus fortes de l'armure du loadout
      const p = Object.values(l.armor || {}).map(o => o?.instanceId && compte.items.find(i => i.instanceId === o.instanceId)?.statsBase).filter(Boolean);
      if (p.length > 2) ordre.push(...stats.map(x => [x.key, p.reduce((n, b) => n + (b[x.hash] || 0), 0)]).sort((a, b) => b[1] - a[1]).map(([k]) => k));
    }
    return ordre.slice(0, 3).map((k, n) => ({s: stats.find(x => x.key === k), p: [3, 2, 1][n]})).filter(x => x.s);
  }
  /** Armures légendaires possédées (ou, avec `exo`, les exemplaires de cet exotique), la meilleure d'abord. Une pièce dont Bungie n'a pas donné les stats n'est pas classée. */
  function armure(l, k, {compte, perso, build, stats, exo}) {
    const pr = priorites(l, build, stats, compte), sets = new Set((build?.set || []).map(s => s.name.fr));
    return prenables(compte, perso).filter(i => i.slot === k && (exo ? i.hash === exo : !i.exotic) && (i.classType === l.classType || i.classType === 3) && i.statsBase).map(i => {
      const v = h => i.statsBase[h] || 0, total = Object.values(i.statsBase).reduce((a, b) => a + b, 0);
      const ens = sets.has(i.set);
      return {item: i, points: pr.reduce((n, x) => n + x.p * v(x.s.hash), 0) + total * .5 + (ens ? 25 : 0), total, ens, vues: (pr.length ? pr.map(x => x.s) : [...stats].sort((a, b) => v(b.hash) - v(a.hash)).slice(0, 2)).map(s => ({nom: s.name, v: v(s.hash)}))};
    }).sort((a, b) => b.points - a.points || (b.item.power || 0) - (a.item.power || 0));
  }
  return {arme, armure, priorites, MUNI};
})();
