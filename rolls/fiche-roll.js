/* Note et résumé d'un exemplaire du compte, pour n'importe quelle page. Demande common/d2.js, rolls/verdict.js et rolls/data/*.json.
   const R = await D2Roll.charger();            // une fois
   const n = R.noter(await D2Compte.lire());    // à refaire à chaque d2compte:maj
   n.niveau(item)  -> 5 à 1, ou 0 si pas de note (à passer à D2.niveau)
   n.html(item)    -> contenu prêt pour D2.panneau(html, titre) ; marche aussi pour un exotique ou une arme non notée
   n.decision(item) -> {garder: true | false | null, court, pourquoi, contre} ou null. Règle : decider() de verdict.js. noter(compte, {utilisee}) : utilisee(item) = nom du loadout ou null
   n.par.get(instanceId) -> {weapon, owned, res, autreVersion} */
const D2Roll = (() => {
  const nivArme = w => w.niveau || D2.rangNiveau(w.notes.meta || w.notes.categorie), nivExo = x => x.niveau || D2.rangNiveau(x.notes.meta, true);
  /** Du meilleur au moins bon */
  const ordre = (a, b) => b.res.niveau - a.res.niveau || b.res.score - a.res.score;
  function conseil(x, perks) {
    const n = x.res.niveau, w = x.weapon;
    if (x.autreVersion) return 'Autre version de l\'arme : note moins sûre.';
    if (x.res.ancien) return 'Ancien god roll, dépassé aujourd\'hui selon Aegis.';
    if (n > 3) return nivArme(w) === 1 ? 'Bon roll, mais l\'arme elle-même est nulle.' : '';
    const m = ['t1', 't2'].filter(k => !'SA'.includes(x.res.choix[k]?.note || 'F') && w.reco[k].length).map(k => perks[w.reco[k][0]].name).map(o => o.fr || o.en);
    return m.length ? `Vise ${m.join(' et ')}.` : '';
  }
  const COL = [['t1', 'Perk 1'], ['t2', 'Perk 2'], ['b', 'Canon'], ['m', 'Chargeur'], ['o', 'Origine']];
  /** Les perks d'un exemplaire, prêts pour D2.roll. ok : 3 meilleur choix, 2 conseillé, 1 correct, 0 pas conseillé, null sans avis. tous : garde les canons et chargeurs en double */
  function lignes(x, perks, tous) {
    const w = x.weapon, nom = h => perks[h].name.fr || perks[h].name.en, sort = [];
    // les deux perks d'un combo recommandé présent sur l'exemplaire comptent comme conseillés
    const duo = [...(w.combos || []).filter(c => c.n || c.vid).map(c => [c.a, c.b]), ...(w.cites || []), ...(x.res.combo?.roll.rank === 'god' && x.res.choix.t1 && x.res.choix.t2 ? [[x.res.choix.t1.h, x.res.choix.t2.h]] : [])].filter(c => x.owned.includes(c[0]) && x.owned.includes(c[1]));
    for (const [k, sous] of COL) {
      const r = w.reco[k] || [], i = h => r.indexOf(h) < 0 ? 99 : r.indexOf(h), c = x.res.choix[k];
      let l = 'bmo'.includes(k) ? x.owned.filter(h => w.pool[k].includes(h)).sort((a, b) => i(a) - i(b)) : c ? [c.h] : [];
      if (tous && !'bmo'.includes(k)) l = [...new Set([...l, ...x.owned.filter(h => w.pool[k].includes(h) && !w.pool[k == 't1' ? 't2' : 't1'].includes(h))])];
      for (const h of tous ? l : l.slice(0, 1)) {
        let ok, mot;
        if (!r.length) { ok = null; mot = 'Pas d\'avis'; }
        else if (r[0] === h) { ok = 3; mot = 'Le meilleur choix'; }
        else if (r.includes(h) || duo.some(d => d[k == 't1' ? 0 : k == 't2' ? 1 : 9] === h)) { ok = 2; mot = 'Conseillé'; }
        else { ok = 'bmo'.includes(k) || c?.h === h && 'BA'.includes(c.note) || c?.h === h && c.raison === 'second choix' ? 1 : 0; mot = `Mieux : ${nom(r[0])}`; }
        sort.push({k, hash: h, nom: nom(h), en: perks[h].name.en, texte: perks[h].effet || perks[h].officiel || '', sous, ok, mot});
      }
    }
    return sort;
  }
  async function charger(base = '../rolls/') {
    const lire = f => fetch(base + 'data/' + f, {cache: 'no-cache'}).then(r => r.json());
    const [data, exo] = await Promise.all([lire('rolls.json'), lire('exotiques.json').catch(() => ({armes: []}))]);
    const nom = o => o.name.fr || o.name.en, P = h => data.perks[h];
    const slot = h => D2.slot({hash: h, nom: nom(P(h)), en: P(h).name.en, type: 'Perk', texte: P(h).effet || P(h).officiel || '', forme: 'nu'}, 44);
    const paire = l => `<div class="d-paire">${l.map(h => `<div>${slot(h)}${D2.esc(nom(P(h)))}</div>`).join('')}</div>`;
    const vue = (h, n, l, exo) => `<div class="d-vue${exo ? ' exo' : ''}"><img src="${D2.vignette(h)}" alt="" onerror="this.remove()">${D2.icone(h)}${D2.verdictN(n, l)}</div>`;
    const exotique = i => exo.armes.find(x => x.hashes.includes(i.hash));
    function noter(compte, {utilisee} = {}) {
      const r = evaluerCompte(compte.items, data, D2Compte.attributsPourVerdict), par = new Map(r.items.map(x => [x.id, x])), g = new Map();
      for (const x of r.items) { if (!g.has(x.weapon)) g.set(x.weapon, []); g.get(x.weapon).push(x); }
      const DEC = decider(r.items, compte.items, data.perks, utilisee), decision = i => DEC.get(String(i.instanceId)) || null, g1 = x => { const d = DEC.get(String(x.id)); return d?.garder === true ? 0 : d?.garder === null ? 1 : 2; };
      for (const l of g.values()) l.sort((a, b) => g1(a) - g1(b) || ordre(a, b));
      const niveau = i => { const x = par.get(i.instanceId); if (x) return x.res.niveau; const e = i.exotic && exotique(i); return e ? nivExo(e) : 0; };
      function html(i) {
        const lien = (h, t) => `<p><a class="d-btn" href="${base}index.html#${h}">${t}</a></p>`, x = par.get(i.instanceId);
        if (x) {
          const w = x.weapon, c = conseil(x, data.perks), but = (w.combos || []).filter(c => c.n && !(x.owned.includes(c.a) && x.owned.includes(c.b)));
          return `${vue(w.hashes[0], x.res.niveau, decision(i)?.court || '')}${decision(i) ? `<p>${D2.esc(decision(i).pourquoi)}</p>` : c ? `<p>${D2.esc(c)}</p>` : ''}${D2.roll(lignes(x, data.perks), {liste: true})}
            <p>L'arme elle-même : <b>${D2.NIVEAUX[nivArme(w)] || 'pas de note'}</b>.${w.raison ? ' ' + D2.esc(w.raison) : ''}</p>${x.res.niveau < 5 && but.length ? `<h3>${but.length > 1 ? 'Les rolls à viser' : 'Le roll à viser'}</h3>${but.map(c => paire([c.a, c.b])).join('<br>')}` : ''}${lien('arme=' + i.instanceId, 'Voir la fiche complète')}`;
        }
        const e = i.exotic && exotique(i);
        if (e) return `${vue(e.hashes[0], nivExo(e), 'Parmi les exotiques', 1)}${e.raison || e.avis ? `<p>${D2.esc(e.raison || e.avis)}</p>` : ''}${D2.roll((e.effets || []).map(f => ({hash: f.ico || f.hash, src: f.src, nom: f.nom, type: 'Perk exotique', texte: f.officiel, sous: f.varie ? `${f.varie} perks possibles` : 'Perk exotique', ok: 'e', detail: f.officiel})), {liste: true})}${lien('w=' + e.hashes[0], 'Voir la fiche complète')}`;
        return `${D2.niveau(0)}<p>Cette arme ou ce roll n'est pas dans les classements que Catalyst utilise. Ça ne veut pas dire qu'elle est mauvaise.</p>`;
      }
      return {par, niveau, html, decision, avis: i => decision(i)?.court || ''};
    }
    return {data, noter};
  }
  return {charger, conseil, ordre, nivArme, nivExo, lignes, COL};
})();
