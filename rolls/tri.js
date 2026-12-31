/* Tri des armes du compte : lesquelles lock, lesquelles démanteler, et pourquoi. Sans interface et sans effet : ne fait que proposer.
   Une arme démantelée est perdue, donc au moindre doute elle n'est pas proposée. */
const TRI_LANGUE = {fr: x => x.name.fr || x.name.en};

/** Loadouts qui utilisent chaque arme. loadouts : ceux du jeu et ceux de la page Loadouts. Un loadout sans exemplaire précis protège toutes les copies de l'arme. */
function armesDesLoadouts(loadouts) {
  const ids = new Map(), sansId = [];
  for (const l of loadouts) for (const o of Object.values(l.weapons || {})) {
    if (!o) continue;
    const nom = l.name || 'sans nom';
    if (o.instanceId) ids.set(String(o.instanceId), nom);
    else sansId.push({hash: o.hash, noms: [o.name?.fr, o.name?.en, typeof o.name === 'string' ? o.name : null].filter(Boolean), nom});
  }
  return i => ids.get(String(i.instanceId)) || sansId.find(o => o.hash === i.hash || o.noms.includes(i.name.fr) || o.noms.includes(i.name.en))?.nom || null;
}

/** armes : evaluerCompte(...).items. objets : c.items. utilisee(objet) : nom du loadout ou null. Même règle que partout : decider() de verdict.js.
    Renvoie {lock: [{x, i, pourquoi}], demanteler: [...], gardees: {lock, loadout, rares}} (gardees : armes à jeter laissées de côté car lock, dans un loadout, ou rares). */
function trier(armes, objets, perks, utilisee) {
  const par = new Map(objets.map(i => [String(i.instanceId), i])), avis = decider(armes, objets, perks, utilisee), lock = [], demanteler = [], gardees = {lock: 0, loadout: 0, rares: 0};
  for (const x of armes) {
    const i = par.get(String(x.id)), d = avis.get(String(x.id)); if (!i || !d) continue;
    const u = utilisee(i), n = x.res.brut;
    if (d.garder === false) {
      if (i.location === 'equipped' || i.location === 'postmaster') continue;
      if (u) gardees.loadout++; else if (i.locked) gardees.lock++; else if (d.rare) gardees.rares++; else demanteler.push({x, i, pourquoi: d.pourquoi});
      if (!u || i.locked) continue;
    }
    if (i.locked || i.location === 'postmaster') continue;
    if (u) lock.push({x, i, pourquoi: `Utilisée dans ton loadout ${u}.`});
    else if (d.garder && n >= 4) lock.push({x, i, pourquoi: d.pourquoi});
  }
  const nw = a => TRI_LANGUE.fr(a.x.weapon);
  lock.sort((a, b) => b.x.res.niveau - a.x.res.niveau || nw(a).localeCompare(nw(b), 'fr'));
  demanteler.sort((a, b) => nw(a).localeCompare(nw(b), 'fr') || a.x.res.niveau - b.x.res.niveau);
  return {lock, demanteler, gardees};
}

/** Place libre par emplacement sur un personnage : 9 armes rangées au plus, en plus de celle portée. */
function placeLibre(objets, characterId) {
  return s => Math.max(0, 9 - objets.filter(i => i.slot === s && i.characterId === characterId && i.location === 'inventory').length);
}
if (typeof module !== 'undefined') module.exports = {trier, armesDesLoadouts, placeLibre};
