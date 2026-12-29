/* Croise les offres d'un marchand (réponse brute de Bungie) avec les armes du compte. Sans interface.
   Demande rolls/verdict.js. M = data/marchands.json, rolls = rolls/data/rolls.json, exo = rolls/data/exotiques.json */
const D2Marchands = (() => {
  const XUR = '3751514131', ARSENAL = '153857624', BANSHEE = '672118013';
  const nomme = (n, q) => n && q > 1 && /^Pièce/.test(n) ? n.replace('Pièce', 'Pièces').replace(/étrange$/, 'étranges') : n;
  function lecteur(M, rolls, exo, compte) {
    const C = chercheur(rolls), X = new Map(exo.armes.flatMap(w => w.hashes.map(h => [h, w])));
    const eus = compte?.collections && new Set(compte.collections.exotiques), possede = new Map(), portes = new Set(), suivis = new Set(M.suivis);
    if (compte) {
      const r = evaluerCompte(compte.items, rolls, D2Compte.attributsPourVerdict);
      for (const i of compte.items) { const w = C.arme(i.hash); if (w && !possede.has(w)) possede.set(w, 0); if (i.exotic) portes.add(i.hash); }
      for (const i of r.items) possede.set(i.weapon, Math.max(possede.get(i.weapon) || 0, i.res.niveau));
    }
    /** Exotique débloqué ou porté ? null si les Collections n'ont pas été lues ou ne le suivent pas */
    const exotique = l => l.some(h => portes.has(+h)) ? {a: true, exo: true} : eus && l.some(h => suivis.has(+h)) ? {a: l.some(h => eus.has(+h)), exo: true} : null;
    /** Ce que la personne a déjà : null si on ne sait pas, sinon {a, niveau}. niveau = meilleur roll, 0 si non noté */
    function moi(hash) {
      if (!compte) return null;
      const x = X.get(+hash); if (x) { if (x.hashes.some(h => portes.has(h))) return {a: true, exo: true}; return exotique(x.hashes); }
      const w = C.arme(hash); if (!w) return null;
      return possede.has(w) ? {a: true, niveau: possede.get(w)} : {a: false, niveau: 0};
    }
    /** Armes et catalyseurs vendus par un marchand, dans l'ordre d'intérêt */
    function offres(rep, id) {
      const ventes = rep?.sales?.data?.[id]?.saleItems; if (!ventes || rep.vendors?.data?.[id]?.enabled === false) return null;
      const ic = rep.itemComponents?.[id] || {}, armes = [], catalyseurs = [], vus = new Set();
      for (const [k, v] of Object.entries(ventes)) {
        const refus = (v.failureIndexes || []).map(i => M.refus[id]?.[i]).filter(Boolean), prix = (v.costs || []).filter(c => c.quantity).map(c => [c.quantity, nomme(M.monnaies[c.itemHash], c.quantity)]);
        const base = {hash: v.itemHash, refus, prix: prix.every(p => p[1]) ? prix : []}, eu = refus.some(r => /^Déjà obtenu$/.test(r));
        if (M.catalyseurs[v.itemHash]) { catalyseurs.push({...base, arme: M.catalyseurs[v.itemHash], eu}); continue; }
        const w = C.arme(v.itemHash), x = X.get(v.itemHash); if (!w && !x) continue;
        if (id === BANSHEE && !v.costs?.length) continue; // récompenses de quête : montrées par le jeu, pas en vente
        const plugs = [...(ic.sockets?.data?.[k]?.sockets || []).filter(s => s.plugHash && s.isVisible !== false).map(s => s.plugHash), ...Object.values(ic.reusablePlugs?.data?.[k]?.plugs || {}).flat().filter(p => p.enabled !== false).map(p => p.plugItemHash)].map(h => M.perks[h] || h);
        const n = w && plugs.length ? C.noter(v.itemHash, w.name.en, plugs) : null, m = moi(v.itemHash), cle = v.itemHash + ':' + plugs.join(); if (vus.has(cle)) continue; vus.add(cle);
        const interet = !m ? 0 : !m.a ? (x ? 2 : !n || n.res.niveau >= 3 ? 2 : 1) : n && n.res.niveau >= 3 && n.res.niveau > m.niveau ? 2 : 0;
        armes.push({...base, w: w || x, exo: !!x, forme: w ? D2.rangNiveau(w.notes.meta || w.notes.categorie) : x.niveau, roll: n?.res || null, moi: m, interet});
      }
      const ordre = (a, b) => b.interet - a.interet || (b.roll?.niveau || 0) - (a.roll?.niveau || 0) || b.forme - a.forme;
      return {armes: armes.sort(ordre), catalyseurs, fin: Date.parse(rep.vendors?.data?.[id]?.nextRefreshDate) || null};
    }
    return {moi, offres, exotique};
  }
  return {lecteur, XUR, ARSENAL, BANSHEE};
})();
