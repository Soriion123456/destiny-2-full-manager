/* Met un loadout du format commun dans le jeu, grâce à D2Compte (app/compte/bungie.js).
   planifier() ne change rien : il dit quels objets seront pris et ce qui manque. executer() agit, étape par étape.
   Règle : un emplacement vide du loadout garde ce que le personnage porte déjà.
   Limites de Bungie : équiper et régler demandent l'orbite, un lieu social ou le jeu fermé. Les transferts marchent partout :
   en activité, tout arrive donc sur le personnage et il reste à l'équiper en jeu. Artéfact non modifiable ici. */
window.D2Appliquer = (() => {
  const ARMES = ['kinetic', 'energy', 'power'], ARMURE = ['helmet', 'arms', 'chest', 'legs', 'classItem'], TOUS = [...ARMES, ...ARMURE];
  const NOMS = {kinetic: 'Arme cinétique', energy: 'Arme énergétique', power: 'Arme lourde', helmet: 'Casque', arms: 'Gantelets', chest: 'Torse', legs: 'Jambes', classItem: 'Objet de classe'};
  /* Emplacements vides (manifeste Bungie) : mod général, mods par pièce, ajustement, fragments, aspects */
  const VIDE = {general: [1980618587], ajustement: [2121121504], helmet: [1078080765], arms: [3820147479], chest: [1803434835], legs: [2269836811], classItem: [3200810407],
    fragments: [3251563851, 1372656116, 424005861, 1826298670, 2111549310, 2808665197],
    aspects: [1715180370, 321296654, 3819991001, 2801436041, 662916127, 3834374608, 3875863236, 3416473448, 2352766955, 2802541735, 2789698445, 3472368310, 4037640975, 3207138885, 2164407902, 518663192, 3635963100, 1080004479]};
  const BLOQUE = ['droits', 'expire', 'lieu', 'attente', 'maintenance', 'cle', 'origine', 'reseau', 'config'];
  const portable = (i, s, classe) => i.slot === s && (ARMES.includes(s) || i.classType === classe || i.classType === 3);
  const valeur = i => (i.gearTier || 0) * 1e5 + (i.masterwork ? 5e4 : 0) + (i.power || 0);

  /** ctx = {jeu: jeu.json, memes(hash) -> hash équivalents}. choix = {slot: instanceId} pour imposer un exemplaire. */
  function planifier(l, compte, characterId, ctx, choix = {}) {
    const perso = compte.characters.find(c => c.id === characterId), items = compte.items, classe = perso?.classType ?? l.classType;
    const porte = s => items.find(i => i.slot === s && i.location === 'equipped' && i.characterId === characterId);
    /* Objet porté par un autre personnage : une pièce non exotique rangée sur lui prend sa place, puis l'objet voyage */
    const porteAilleurs = i => i.location === 'equipped' && i.characterId !== characterId;
    const relais = i => { const cl = compte.characters.find(c => c.id === i.characterId)?.classType; return items.filter(x => x.characterId === i.characterId && x.location === 'inventory' && x !== i && !x.exotic && portable(x, i.slot, cl)).sort((a, b) => valeur(b) - valeur(a))[0]; };
    const pieces = [], manque = [];
    for (const s of TOUS) {
      const o = (ARMES.includes(s) ? l.weapons : l.armor)[s]; if (!o) continue;
      const h = new Set([o.hash, ...ctx.memes(o.hash)].filter(Boolean)), tous = items.filter(i => h.has(i.hash) && portable(i, s, classe));
      const libres = tous.filter(i => !porteAilleurs(i) || relais(i));
      const note = i => (porteAilleurs(i) ? -5e6 : 0) + (i.instanceId === choix[s] ? 1e8 : 0) + (i.instanceId === o.instanceId ? 1e7 : 0) + (ARMES.includes(s) ? (ctx.roll?.(i.instanceId) || 0) * 1e4 : 0) + valeur(i) + (i.location === 'equipped' ? 1 : 0);
      libres.sort((a, b) => note(b) - note(a));
      if (libres.length) pieces.push({slot: s, nom: NOMS[s], voulu: o, item: libres[0], autres: libres, relais: porteAilleurs(libres[0]) ? relais(libres[0]) : null});
      else { const raison = tous.length ? 'porté par un autre personnage, qui n’a rien d’autre à mettre à la place' : ctx.collection?.(o.hash) || 'pas trouvé sur ton compte'; manque.push({slot: s, nom: NOMS[s], voulu: o, raison}); }
    }
    /* Un seul exotique par groupe : si l'ancien est ailleurs, une pièce non exotique prend sa place */
    for (const g of [ARMES, ARMURE]) {
      const exo = pieces.find(p => g.includes(p.slot) && p.item.exotic); if (!exo) continue;
      for (const s of g) {
        const p = porte(s); if (s === exo.slot || !p?.exotic || pieces.some(x => x.slot === s)) continue;
        const r = items.filter(i => portable(i, s, classe) && !i.exotic && i.hash !== p.hash && (i.location === 'vault' || (i.location === 'inventory' && i.characterId === characterId)))
          .sort((a, b) => (b.location === 'inventory') - (a.location === 'inventory') || valeur(b) - valeur(a))[0];
        if (r) pieces.push({slot: s, nom: NOMS[s], voulu: null, item: r, autres: [r], remplace: p});
        else manque.push({slot: exo.slot, nom: exo.nom, voulu: exo.voulu, raison: `il faut d’abord retirer ${p.name.fr}, et aucune autre pièce ne peut le remplacer`, bloque: true});
      }
      if (manque.some(m => m.bloque && m.slot === exo.slot)) pieces.splice(pieces.indexOf(exo), 1);
    }
    const d = ctx.jeu.doctrines[classe]?.[l.subclass.element], s = l.subclass, veutDoctrine = !!(s.super || s.aspects.length || s.fragments.length || s.grenade || s.melee || s.classAbility || s.jump || l.vider?.some(k => k in s));
    const doctrine = veutDoctrine && d ? items.find(i => i.slot === 'subclass' && i.hash === d.hash && i.characterId === characterId) : null;
    if (veutDoctrine && !doctrine) manque.push({slot: 'subclass', nom: 'Doctrine', voulu: null, raison: `${d?.name || 'cette doctrine'} n’est pas disponible sur ce personnage`});
    const plan = {l, characterId, classe, pieces, manque, doctrine, d, place: [], artefact: !!l.artifact?.item};
    /* Énergie : 11 sur une armure de palier 5, 10 sinon. Le dernier mod qui ne rentre pas est sauté et annoncé */
    plan.mods = {};
    for (const k of ARMURE) {
      const i = pieces.find(p => p.slot === k)?.item || porte(k), max = i?.energie || (i?.gearTier >= 5 ? 11 : 10), m = [...(l.mods[k] || [])];
      while (m.reduce((n, o) => n + ctx.cout(o.hash), 0) > max) { const x = m.splice(m.findLastIndex(o => ctx.cout(o.hash) > 0), 1)[0]; manque.push({slot: k, nom: NOMS[k], voulu: x, mod: true, raison: `${NOMS[k].toLowerCase()} trop chargé en énergie, ${max} au maximum`}); }
      plan.mods[k] = m;
    }
    /* Place : 9 objets rangés au plus par emplacement, en plus de celui porté */
    for (const p of pieces) {
      if (p.item.characterId === characterId && p.item.location !== 'postmaster') continue;
      const la = items.filter(i => !pieces.some(x => x.item === i) && i.slot === p.slot && i.characterId === characterId && i.location === 'inventory');
      const n = items.filter(i => i.slot === p.slot && i.characterId === characterId && i.location === 'inventory').length; if (n >= 9 && la.length) { const x = la.sort((a, b) => valeur(a) - valeur(b))[0]; plan.place.push(x); }
    }
    /* Passer d'un personnage à l'autre, ou ranger une pièce, demande une place au coffre */
    plan.coffrePlein = !!compte.coffre && compte.coffre.occupe >= compte.coffre.max && (plan.place.length > 0 || pieces.some(p => p.item.characterId && p.item.characterId !== characterId));
    return plan;
  }

  /* Répartit des choix dans des châsses en gardant ce qui est déjà bon */
  function affecter(chasses, voulus, vide, cout = () => 0) {
    const reste = [...voulus], libres = [], poses = [];
    for (const c of chasses) { const i = reste.indexOf(c.plugHash); if (i >= 0) reste.splice(i, 1); else libres.push(c); }
    libres.sort((a, b) => cout(b.plugHash) - cout(a.plugHash));
    for (const c of libres) { const v = !reste.length, h = v ? c.vide || vide : reste.shift(); if (h && h !== c.plugHash) poses.push({index: c.index, h, v, delta: cout(h) - cout(c.plugHash)}); }
    return {poses, reste};
  }

  /* Vitesse : les lectures partent dès le début, et la doctrine ou les armures déjà portées se règlent pendant les transferts
     (Bungie compte séparément les transferts, les mods et les loadouts). L'enregistrement attend toujours la fin de tout. */
  async function executer(plan, ctx, {etape = () => {}, emplacement = null, identite = {}, envoiSeul = false} = {}) {
    const E = D2Compte.ecriture, {characterId, l} = plan, faits = [], echecs = [], T = [];
    let arret = null, lieu = envoiSeul ? {code: 'lieu'} : null, total = 0, fait = 0; // lieu : en activité, seuls les transferts continuent
    const nom = h => ctx.nom(h);
    async function tenter(quoi, f, transfert = false) {
      if (arret || (lieu && !transfert)) return false; etape({quoi, fait: fait++, total: Math.max(total, fait)});
      try { await f(); faits.push(quoi); return true; }
      catch (e) { if (e.code === 'deja') { faits.push(quoi); return true; } rate(quoi, e); return false; }
    }
    function rate(quoi, e) { echecs.push({quoi, raison: e.message || 'refusé par Bungie', code: e.code || 'bungie'}); if (e.code === 'lieu') lieu ??= e; else if (BLOQUE.includes(e.code)) arret ??= e; }
    /* Bungie répond objet par objet. Après « Va en orbite », plus rien n'est équipé : tout serait refusé, un par un */
    const refuse = (quoi, m) => rate(quoi, {message: m, code: /^Va en orbite/.test(m || '') ? 'lieu' : 'refus'});
    const aPrendre = plan.pieces.filter(p => p.item.characterId !== characterId || p.item.location === 'postmaster');
    total = plan.place.length + aPrendre.length + 2 + (plan.doctrine ? 6 : 0) + ARMURE.filter(k => plan.mods[k].length).length * 3 + (emplacement !== null ? 1 : 0);
    const vers = (i, c, versCoffre) => E.transferer({instanceId: i.instanceId, hash: i.hash, characterId: c, versCoffre});
    const cibles = ARMURE.filter(k => plan.mods[k].length || l.vider?.includes(k)).map(k => { const p = plan.pieces.find(x => x.slot === k), i = p?.item || ctx.porte(k, characterId); return {k, p, id: i?.instanceId, porte: !p || (i.location === 'equipped' && i.characterId === characterId)}; }).filter(x => x.id);
    const lireTot = ids => { const p = D2Compte.chasses(ids); p.catch(() => {}); return p; };
    const luDoc = plan.doctrine ? lireTot([plan.doctrine.instanceId]) : null, luMods = cibles.length ? lireTot(cibles.map(x => x.id)) : null;
    const rates = new Set();
    async function deplacer() {
    for (const x of plan.place) await tenter(`Ranger ${x.name.fr} au coffre`, () => vers(x, characterId, true), true);
    for (const p of aPrendre) {
      const i = p.item, ok = await tenter(`Prendre ${i.name.fr}`, async () => {
        if (i.location === 'postmaster') { await E.recupererCourrier({instanceId: i.instanceId, hash: i.hash, characterId: i.characterId || characterId}); if (!i.characterId || i.characterId === characterId) return; }
        if (p.relais) {
          /* Un refus ici concerne l'autre personnage : il ne dit rien de celui qu'on équipe */
          let x; try { [x] = await E.equiper(i.characterId, [p.relais.instanceId]); } catch (e) { if (e.code !== 'lieu') throw e; x = {message: 'Va en orbite'}; }
          if (!x?.ok) throw Object.assign(new Error(/^Va en orbite/.test(x?.message || '') ? 'porté par ton autre personnage, impossible à lui retirer pendant une activité' : x?.message || 'ton autre personnage ne peut pas le lâcher'), {code: 'refus'});
        }
        if (i.location !== 'vault') await vers(i, i.characterId, true);
        await vers(i, characterId, false);
      }, true);
      if (!ok) rates.add(p);
    }
    const aMettre = plan.pieces.filter(p => !rates.has(p) && !(p.item.location === 'equipped' && p.item.characterId === characterId));
    for (const lot of [aMettre.filter(p => !p.item.exotic), aMettre.filter(p => p.item.exotic)]) {
      if (!lot.length || arret || lieu) continue;
      const quoi = lot.some(p => p.item.exotic) ? 'Équiper l’exotique' : 'Équiper les objets'; etape({quoi, fait: fait++, total});
      try {
        for (const r of await E.equiper(characterId, lot.map(p => p.item.instanceId))) {
          const i = lot.find(p => p.item.instanceId === r.instanceId)?.item, n = i ? i.name.fr : 'un objet';
          r.ok ? faits.push(`Équiper ${n}`) : refuse(`Équiper ${n}`, r.message);
        }
      } catch (e) { rate(quoi, e); }
    }
    }
    const poser = (id, p, quoi) => tenter(quoi, () => E.insererPlug({instanceId: id, characterId, socketIndex: p.index, plugHash: p.h}));
    async function regleDoctrine() {
    /* Doctrine : capacités, puis aspects, puis fragments (les aspects ouvrent leurs emplacements) */
    const docPrete = plan.doctrine && !echecs.some(x => x.quoi === `Équiper ${plan.doctrine.name.fr}`);
    if (docPrete && !arret && !lieu) {
      const id = plan.doctrine.instanceId, d = plan.d, s = l.subclass, lire = async () => (await D2Compte.chasses([id]))[id] || []; let ouvert = false;
      const de = (cs, liste, vides) => cs.filter(c => liste.includes(c.plugHash) || vides.includes(c.plugHash) || (c.choix || []).some(h => liste.includes(h)));
      try {
        let cs = (await luDoc)[id] || [];
        for (const [k, li] of [['super', 'supers'], ['classAbility', 'classAbilities'], ['jump', 'jumps'], ['melee', 'melees'], ['grenade', 'grenades']]) {
          const h = s[k]?.hash; if (!h) continue; const c = de(cs, d[li], [])[0];
          if (!c) echecs.push({quoi: `Mettre ${nom(h)}`, raison: 'emplacement introuvable'}); else if (c.plugHash !== h) await poser(id, {index: c.index, h}, `Mettre ${nom(h)}`);
        }
        for (const k of ['aspects', 'fragments']) {
          const veut = s[k].map(o => o.hash); if (!veut.length && !l.vider?.includes(k)) continue;
          if (k === 'fragments' && ouvert) cs = await lire(); // les aspects viennent de changer : les emplacements aussi
          const S = de(cs, d[k], VIDE[k]).filter(c => k === 'aspects' || c.actif !== false), v = S.map(c => c.plugHash).find(h => VIDE[k].includes(h)) || S.flatMap(c => c.choix || []).find(h => VIDE[k].includes(h));
          /* Un fragment voulu peut dormir dans une châsse fermée : on la vide d'abord. Un refus ici n'est pas grave, la pose dira la suite */
          if (k === 'fragments') for (const c of cs.filter(c => c.actif === false && veut.includes(c.plugHash))) if (c.vide || v || VIDE.fragments[0]) try { await E.insererPlug({instanceId: id, characterId, socketIndex: c.index, plugHash: c.vide || v || VIDE.fragments[0]}); } catch (e) { if (BLOQUE.includes(e.code)) throw e; }
          const r = affecter(S, veut, v);
          if (k === 'aspects' && r.poses.length) ouvert = true;
          /* Build qui laisse un fragment au choix : celui déjà en place reste */
          if (k === 'fragments' && l.fragLibre) r.poses = r.poses.filter(p => !p.v);
          for (const p of r.poses) await poser(id, p, p.v ? `Libérer un emplacement de ${k === 'aspects' ? 'l’aspect' : 'fragment'}` : `Mettre ${nom(p.h)}`);
          for (const h of r.reste) echecs.push({quoi: `Mettre ${nom(h)}`, raison: 'pas assez d’emplacements'});
        }
      } catch (e) { rate('Lire la doctrine', e); }
    }
    }
    /* Mods : on retire d'abord ce qui coûte le plus, pour ne jamais dépasser l'énergie */
    async function regleMods(lot) {
    if (lot.length && !arret && !lieu) try {
      const lu = await luMods, M = ctx.jeu.mods, cout = h => ctx.cout(h);
      for (const {k, id} of lot) {
        const cs = (lu[id] || []).filter(c => c.visible !== false), pris = new Set(), poses = [], veut = plan.mods[k].map(o => o.hash);
        for (const [liste, vides] of [[M.general, VIDE.general], [ctx.jeu.ajustements, VIDE.ajustement], [M[k], VIDE[k]]]) {
          const w = veut.filter(h => liste.includes(h)), S = cs.filter(c => !pris.has(c.index) && (liste.includes(c.plugHash) || vides.includes(c.plugHash) || (c.choix || []).some(h => liste.includes(h)))); S.forEach(c => pris.add(c.index));
          const r = affecter(S, w, vides[0], cout); poses.push(...r.poses);
          for (const h of r.reste) echecs.push({quoi: `${NOMS[k]} : ${nom(h)}`, raison: liste === ctx.jeu.ajustements ? 'cette pièce n’a pas d’emplacement d’ajustement (armure T5 seulement)' : 'cette pièce n’a pas assez d’emplacements'});
        }
        for (const p of poses.sort((a, b) => a.delta - b.delta)) { await poser(id, p, p.v ? `${NOMS[k]} : retirer un ancien mod` : `${NOMS[k]} : ${nom(p.h)}`); }
      }
    } catch (e) { rate('Lire les mods', e); }
    }
    /* La doctrine passe devant : ses réglages se font pendant que les pièces arrivent du coffre */
    async function equiperDoctrine() {
      if (lieu) return;
      const n = plan.doctrine.name.fr; etape({quoi: `Équiper ${n}`, fait: fait++, total});
      try { const [x] = await E.equiper(characterId, [plan.doctrine.instanceId]); x?.ok ? faits.push(`Équiper ${n}`) : refuse(`Équiper ${n}`, x?.message); }
      catch (e) { rate(`Équiper ${n}`, e); }
    }
    const objets = deplacer(), docPortee = plan.doctrine?.location === 'equipped';
    await Promise.all([objets, !plan.doctrine ? null : docPortee ? regleDoctrine() : equiperDoctrine().then(regleDoctrine), regleMods(cibles.filter(x => x.porte)), objets.then(() => regleMods(cibles.filter(x => !x.porte && !rates.has(x.p))))]);
    let enregistre = false;
    /* Rien n'est écrasé si une étape a échoué : la page propose alors d'enregistrer quand même */
    if (emplacement !== null && !arret && !lieu && !echecs.length) enregistre = await tenter(`Enregistrer dans l’emplacement ${emplacement + 1}`, () => E.enregistrerLoadout(characterId, emplacement, identite));
    return {faits, echecs, enregistre, arret: arret || lieu};
  }
  /** L'emplacement du jeu déjà identique au loadout, ou null : il s'équipe alors en un seul appel.
      Pour l'emplacement où ce loadout a été enregistré (`lie`), une case laissée libre dans le loadout prend ce que l'emplacement contient. */
  function dejaEnJeu(l, loadouts, characterId, lie = null) {
    if (l.vider?.length) return null;
    const s = l.subclass;
    return loadouts.find(x => {
      if (x.characterId !== characterId || x.subclass.element !== s.element) return false;
      const souple = lie !== null && x.index === lie, un = (a, b) => (souple && !a) || (a?.hash || 0) === (b?.hash || 0);
      const liste = (a, b) => { const reste = (b || []).map(o => o.hash); return (a || []).every(o => { const i = reste.indexOf(o.hash); if (i < 0) return false; reste.splice(i, 1); return true; }) && (souple || !reste.length); };
      return ['super', 'classAbility', 'jump', 'melee', 'grenade'].every(k => un(s[k], x.subclass[k])) && ['aspects', 'fragments'].every(k => liste(s[k], x.subclass[k]))
        && TOUS.every(k => { const g = ARMES.includes(k) ? 'weapons' : 'armor', a = l[g][k], b = x[g][k]; return un(a, b) && (!a?.instanceId || a.instanceId === b?.instanceId) && (souple || !a || !!a.instanceId); })
        && ARMURE.every(k => liste(l.mods[k], x.mods[k]));
    }) || null;
  }
  /** Pièces du plan que le compte n'affiche pas encore comme portées */
  const pasPortees = (plan, compte) => plan.pieces.filter(p => !compte.items.some(i => i.instanceId === p.item.instanceId && i.location === 'equipped' && i.characterId === plan.characterId));
  return {planifier, executer, pasPortees, dejaEnJeu, affecter, NOMS};
})();
