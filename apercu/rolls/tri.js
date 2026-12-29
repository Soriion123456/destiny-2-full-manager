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

/** armes : evaluerCompte(...).items. objets : c.items. utilisee(objet) : nom du loadout ou null. faible(arme) : l'arme elle-même est faible.
    Renvoie {lock: [{x, i, pourquoi}], demanteler: [...], gardees: {lock, loadout, rares}} (gardees : armes faibles laissées de côté). */
function trier(armes, objets, perks, utilisee, faible) {
  const par = new Map(objets.map(i => [i.instanceId, i])), groupes = new Map(), lock = [], demanteler = [], gardees = {lock: 0, loadout: 0, rares: 0};
  const nom = h => TRI_LANGUE.fr(perks[h]), roll = x => ['t1', 't2'].map(k => x.res.choix[k]).filter(Boolean).map(c => nom(c.h)).join(' + ');
  const NIV = ['', 'Faible', 'Situationnel', 'Bon', 'Excellent'];
  for (const x of armes) { const i = par.get(x.id); if (!i || i.exotic) continue; if (!groupes.has(x.weapon)) groupes.set(x.weapon, []); groupes.get(x.weapon).push({x, i}); }
  for (const [w, l] of groupes) {
    const attr = y => ['t1', 't2'].map(k => w.pool[k].filter(h => y.x.owned.includes(h)));
    l.sort((a, b) => b.x.res.niveau - a.x.res.niveau || b.i.locked - a.i.locked || !!utilisee(b.i) - !!utilisee(a.i) || b.x.res.score - a.x.res.score);
    const restent = [];
    for (const y of l) {
      const {x, i} = y, n = x.res.niveau, u = utilisee(i), sur = !x.autreVersion && x.res.complet;
      const mieux = sur && n <= 2 && restent.find(z => z.sur && z.x.res.niveau >= 3);
      const double = sur && restent.find(z => z.sur && z.x.res.score >= x.res.score && attr(y).every((c, k) => c.every(h => attr(z)[k].includes(h))));
      const pourquoi = !sur ? '' : n === 1 ? 'Aucun perk conseillé en PvE.' : double ? `Doublon : tu gardes déjà ${roll(double.x)}.` : mieux ? `Tu as mieux : ${roll(mieux.x)}, ${NIV[mieux.x.res.niveau]}.` : '';
      if (pourquoi && i.location !== 'equipped' && i.location !== 'postmaster') {
        if (u) gardees.loadout++;
        else if (i.locked) gardees.lock++;
        else if (i.masterwork || i.crafted || i.gearTier >= 5) gardees.rares++;
        else { demanteler.push({x, i, pourquoi}); continue; }
      }
      restent.push({...y, sur});
      if (i.locked || i.location === 'postmaster') continue;
      if (u) lock.push({x, i, pourquoi: `Utilisée dans ton loadout ${u}.`});
      else if (sur && !pourquoi && !faible(w) && (n === 4 || (n === 3 && y === l[0]))) lock.push({x, i, pourquoi: n === 4 ? 'Excellent roll.' : l.length > 1 ? 'Bon roll, le meilleur que tu as.' : 'Bon roll.'});
    }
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
