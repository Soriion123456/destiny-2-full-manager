/* Note et résumé d'un exemplaire du compte, pour n'importe quelle page. Demande common/d2.js, rolls/verdict.js et rolls/data/*.json.
   const R = await D2Roll.charger();            // une fois
   const n = R.noter(await D2Compte.lire());    // à refaire à chaque d2compte:maj
   n.niveau(item)  -> 4 à 1, ou 0 si pas de note (à passer à D2.niveau)
   n.html(item)    -> contenu prêt pour D2.panneau(html, titre) ; marche aussi pour un exotique ou une arme non notée
   n.par.get(instanceId) -> {weapon, owned, res, autreVersion} */
const D2Roll = (() => {
  const PHRASES = ['', 'À démanteler', 'En attendant mieux', 'À garder', 'À garder'];
  const nivArme = w => w.niveau || D2.rangNiveau(w.notes.meta || w.notes.categorie), nivExo = x => x.niveau || D2.rangNiveau(x.notes.meta, true);
  /** Du meilleur au moins bon */
  const ordre = (a, b) => b.res.niveau - a.res.niveau || b.res.score - a.res.score;
  /** copies : tous les exemplaires notés de la même arme, triés avec ordre */
  function avis(x, copies) {
    const n = x.res.niveau, m = copies[0];
    if (n > 1 && copies.indexOf(x) > 0) return m.res.score === x.res.score && m.res.niveau === n ? 'Tu en as un aussi bon' : 'Tu as mieux';
    return PHRASES[n] + (copies.length > 1 && n > 1 ? ', ton meilleur' : '');
  }
  function conseil(x, perks) {
    const n = x.res.niveau, w = x.weapon;
    if (x.autreVersion) return 'Autre version de l\'arme : note moins sûre.';
    if (x.res.ancien) return 'Ancien god roll, dépassé aujourd\'hui selon Aegis.';
    if (n > 2) return nivArme(w) === 1 ? 'Bon roll, mais l\'arme est faible : à garder en attendant mieux.' : '';
    const m = ['t1', 't2'].filter(k => !'SA'.includes(x.res.choix[k]?.note || 'F') && w.reco[k].length).map(k => perks[w.reco[k][0]].name).map(o => o.fr || o.en);
    return m.length ? `Vise ${m.join(' et ')}.` : '';
  }
  async function charger(base = '../rolls/') {
    const lire = f => fetch(base + 'data/' + f, {cache: 'no-cache'}).then(r => r.json());
    const [data, exo] = await Promise.all([lire('rolls.json'), lire('exotiques.json').catch(() => ({armes: []}))]);
    const nom = o => o.name.fr || o.name.en, P = h => data.perks[h];
    const slot = h => D2.slot({hash: h, nom: nom(P(h)), en: P(h).name.en, type: 'Perk', texte: P(h).effet || P(h).officiel || '', forme: 'nu'}, 44);
    const paire = l => `<div class="d-paire">${l.map(h => `<div>${slot(h)}${D2.esc(nom(P(h)))}</div>`).join('')}</div>`;
    const exotique = i => exo.armes.find(x => x.hashes.includes(i.hash));
    function noter(compte) {
      const r = evaluerCompte(compte.items, data, D2Compte.attributsPourVerdict), par = new Map(r.items.map(x => [x.id, x])), g = new Map();
      for (const x of r.items) { if (!g.has(x.weapon)) g.set(x.weapon, []); g.get(x.weapon).push(x); }
      for (const l of g.values()) l.sort(ordre);
      const niveau = i => { const x = par.get(i.instanceId); if (x) return x.res.niveau; const e = i.exotic && exotique(i); return e ? nivExo(e) : 0; };
      function html(i) {
        const lien = (h, t) => `<p><a class="d-btn" href="${base}index.html#${h}">${t}</a></p>`, x = par.get(i.instanceId);
        if (x) {
          const w = x.weapon, c = conseil(x, data.perks), but = (w.combos || []).filter(c => c.n && !(x.owned.includes(c.a) && x.owned.includes(c.b)));
          return `${D2.niveau(x.res.niveau, {sous: 'ce roll'})}<p><b>${D2.esc(avis(x, g.get(w)))}.</b> ${D2.esc(c)}</p>${paire(['t1', 't2'].map(k => x.res.choix[k]?.h).filter(Boolean))}
            <p>L'arme elle-même : ${D2.NIVEAUX[nivArme(w)] || 'pas de note'}.</p>${x.res.niveau < 4 && but.length ? `<h3>${but.length > 1 ? 'Les rolls à viser' : 'Le roll à viser'}</h3>${but.map(c => paire([c.a, c.b])).join('<br>')}` : ''}${lien('arme=' + i.instanceId, 'Voir la fiche complète')}`;
        }
        const e = i.exotic && exotique(i);
        if (e) return `${D2.niveau(nivExo(e), {sous: 'parmi les exotiques'})}${e.avis ? `<p>${D2.esc(e.avis)}</p>` : ''}${(e.effets || []).map(f => D2.objet({hash:f.ico||f.hash,src:f.src,nom:f.nom, type: 'Perk exotique', texte: f.officiel, forme: 'nu'}, f.varie ? `${f.varie} perks possibles` : 'Voir l\'effet')).join('')}${lien('w=' + e.hashes[0], 'Voir la fiche complète')}`;
        return `${D2.niveau(0)}<p>Cette arme ou ce roll n'est pas dans les classements que Catalyst utilise. Ça ne veut pas dire qu'elle est mauvaise.</p>`;
      }
      return {par, niveau, html, avis: i => { const x = par.get(i.instanceId); return x ? avis(x, g.get(x.weapon)) : ''; }};
    }
    return {data, noter};
  }
  return {charger, avis, conseil, ordre, nivArme, nivExo};
})();
