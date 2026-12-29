/* Compte Bungie : connexion et lecture de l'équipement. Sans interface, réutilisable par toutes les pages.
   Mode d'emploi : README.md. Lecture seule : aucun appel ne modifie le compte. */
window.D2Compte = (() => {
  const BASE = 'https://www.bungie.net', API = BASE + '/Platform', ICONES = BASE + '/common/destiny2_content/icons/';
  const K = {conf: 'd2fm.compte.config', jeton: 'd2fm.compte.jeton', eq: 'd2fm.compte.equipement', etat: 'd2fm.compte.etat'};
  const racine = new URL('.', document.currentScript.src).href;
  const EMPL = {1498876634: 'kinetic', 2465295065: 'energy', 953998645: 'power', 3448274439: 'helmet', 3551918588: 'arms', 14239492: 'chest', 20886954: 'legs', 1585787867: 'classItem', 3284755031: 'subclass'};
  const ARMES = ['kinetic', 'energy', 'power'], ARMURE = ['helmet', 'arms', 'chest', 'legs', 'classItem'];
  const DEGATS = {1: 'kinetic', 2: 'arc', 3: 'solar', 4: 'void', 6: 'stasis', 7: 'strand'};
  const VIDE = 2166136261;
  const lireLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const oter = k => { try { localStorage.removeItem(k); } catch {} };
  class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }
  const MSG = {
    5: ['maintenance', 'Les serveurs de Bungie sont en maintenance. Réessaie plus tard.'],
    1601: ['sans-destiny', 'Aucun profil Destiny 2 n’a été trouvé sur ce compte.'],
    1665: ['prive', 'Bungie refuse la lecture de ce profil à cause de ses réglages de confidentialité.'],
    1672: ['attente', 'Bungie demande de patienter un peu. Réessaie dans une minute.'],
    2101: ['cle', 'La clé d’API n’est pas reconnue par Bungie. Vérifie-la dans les réglages.'],
    2102: ['cle', 'La clé d’API manque. Ajoute-la dans les réglages.'],
    2107: ['origine', 'L’« Origin Header » de ton application Bungie ne correspond pas à l’adresse de ce site.'],
    2108: ['droits', 'Ton application Bungie n’a pas le droit de lire l’inventaire. Coche cette autorisation sur le portail Bungie, puis reconnecte-toi.'],
  };
  const enLigne = () => location.protocol === 'https:' && !/(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
  const adresses = () => ({retour: racine, origine: new URL(racine).origin});
  /* Réglages du site (cle-bungie.json, communs à tous les visiteurs), sinon ceux saisis dans ce navigateur. */
  let site = null;
  const valide = c => c && /^[0-9a-f]{32}$/i.test(c.cle) && /^\d{1,9}$/.test(c.clientId) ? {cle: String(c.cle).toLowerCase(), clientId: String(c.clientId)} : null;
  const pret = fetch(racine + 'cle-bungie.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).then(c => { site = valide(c); }).catch(() => {});
  const config = () => site || lireLS(K.conf);
  function reglerConfig(cle, clientId) {
    cle = String(cle).trim().toLowerCase(); clientId = String(clientId).trim();
    if (!/^[0-9a-f]{32}$/.test(cle)) throw new Erreur('cle', 'La clé d’API doit contenir 32 caractères, de 0 à 9 et de a à f.');
    if (!/^\d{1,9}$/.test(clientId)) throw new Erreur('client', 'Le « client_id » est un nombre court, par exemple 12345.');
    if (!ecrire(K.conf, {cle, clientId})) throw new Erreur('stockage', 'Ce navigateur bloque l’enregistrement. Quitte la navigation privée.');
    oter(K.jeton);
  }
  const jeton = () => { const j = lireLS(K.jeton); return j && j.expire > Date.now() + 30000 ? j : null; };
  function statut() {
    const e = lireLS(K.eq), j = jeton();
    return {enLigne: enLigne(), configure: !!config(), siteRegle: !!site, connecte: !!j, expireA: j?.expire || null, pseudo: e?.pseudo || null, majA: e?.majA || null};
  }
  function connexion() {
    const c = config(); if (!c) throw new Erreur('config', 'Renseigne d’abord la clé d’API et le client_id.');
    const etat = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem(K.etat, etat);
    location.assign(`${BASE}/fr/OAuth/Authorize?client_id=${encodeURIComponent(c.clientId)}&response_type=code&state=${etat}`);
  }
  /** Traduit la raison donnée par Bungie, et la garde à la fin du message pour pouvoir dépanner. */
  function refusJeton(d) {
    const brut = String(d?.error_description || d?.error || 'aucune raison donnée'), code = String(d?.error || '');
    let t = 'Bungie a refusé la connexion.';
    if (/OriginHeader/i.test(brut)) t = `La case « Origin Header » de ton application Bungie doit contenir exactement ${adresses().origine}, sans barre à la fin.`;
    else if (/NotFound/i.test(brut)) t = 'Bungie ne connaît pas ce client_id. Vérifie-le dans les réglages.';
    else if (/not configured|client type/i.test(brut)) t = 'Ton application Bungie n’accepte pas encore les connexions. Choisis « Public » dans « OAuth Client Type », puis enregistre.';
    else if (code === 'invalid_client' || code === 'unauthorized_client' || /secret|credential/i.test(brut)) t = 'Ton application Bungie est sans doute de type « Confidential ». Choisis « Public » dans « OAuth Client Type », puis enregistre.';
    else if (/AuthorizationCode|invalid_grant/i.test(brut + code)) t = 'Le code de connexion a expiré. Clique à nouveau sur le bouton de connexion.';
    return new Erreur('jeton', `${t} (Réponse de Bungie : ${brut})`);
  }
  /** À appeler à l'ouverture de la page compte. Renvoie true si l'on revient de Bungie avec succès. */
  async function retour() {
    await pret;
    const u = new URL(location.href), code = u.searchParams.get('code'), refus = u.searchParams.get('error');
    if (!code && !refus) return false;
    const attendu = sessionStorage.getItem(K.etat); sessionStorage.removeItem(K.etat);
    history.replaceState(null, '', u.pathname);
    if (refus) throw new Erreur('refus', 'La connexion a été annulée sur Bungie.');
    if (!attendu || u.searchParams.get('state') !== attendu) throw new Erreur('etat', 'Cette connexion ne vient pas de cette page. Relance-la avec le bouton.');
    let r, d;
    try {
      r = await fetch(API + '/App/OAuth/Token/', {method: 'POST', body: new URLSearchParams({grant_type: 'authorization_code', code, client_id: config()?.clientId || ''})});
      d = await r.json();
    } catch { throw new Erreur('reseau', 'Bungie ne répond pas. Vérifie ta connexion, puis réessaie.'); }
    if (!r.ok || !d.access_token) throw refusJeton(d);
    ecrire(K.jeton, {valeur: d.access_token, expire: Date.now() + d.expires_in * 1000});
    return true;
  }
  const deconnexion = () => { oter(K.jeton); oter(K.eq); };
  const toutEffacer = () => { deconnexion(); oter(K.conf); };

  async function appel(chemin) {
    const j = jeton(), c = config(); if (!j || !c) throw new Erreur('expire', 'Ta connexion a expiré. Reconnecte-toi pour actualiser.');
    let r, d;
    try { r = await fetch(API + chemin, {headers: {'X-API-Key': c.cle, Authorization: 'Bearer ' + j.valeur}}); }
    catch { throw new Erreur('reseau', 'Bungie ne répond pas. Vérifie ta connexion, puis réessaie.'); }
    if (r.status === 401) { oter(K.jeton); throw new Erreur('expire', 'Ta connexion a expiré. Reconnecte-toi pour actualiser.'); }
    try { d = await r.json(); } catch { throw new Erreur('reponse', 'La réponse de Bungie est illisible (code ' + r.status + ').'); }
    if (d.ErrorCode !== 1) { const m = MSG[d.ErrorCode]; throw new Erreur(m?.[0] || 'bungie', m?.[1] || `Bungie a renvoyé une erreur (${d.ErrorStatus || d.ErrorCode}).`); }
    return d.Response;
  }

  let refs;
  const objets = () => refs ??= fetch(racine + 'data/objets.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { refs = null; throw new Erreur('donnees', 'Le fichier des objets n’a pas pu être chargé.'); });

  function choisirProfil(m) {
    const l = m.destinyMemberships || [];
    return l.find(x => x.membershipId === m.primaryMembershipId) || l.find(x => x.crossSaveOverride && x.crossSaveOverride === x.membershipType) || l[0];
  }
  /** Lit le compte et garde une copie dans ce navigateur. Renvoie le même résultat que lire(). */
  async function actualiser() {
    await pret;
    const o = await objets(), m = await appel('/User/GetMembershipsForCurrentUser/'), p = choisirProfil(m);
    if (!p) throw new Erreur('sans-destiny', MSG[1601][1]);
    const r = await appel(`/Destiny2/${p.membershipType}/Profile/${p.membershipId}/?components=100,102,200,201,205,206,300,304,305,310`);
    const brut = compacter(r, o);
    brut.pseudo = p.bungieGlobalDisplayName ? `${p.bungieGlobalDisplayName}#${String(p.bungieGlobalDisplayNameCode ?? '').padStart(4, '0')}` : p.displayName;
    brut.majA = Date.now();
    brut.inconnus = await completer(brut, o);
    oter(K.eq); brut.garde = ecrire(K.eq, brut);
    return habiller(brut, o);
  }
  /** Dernière copie enregistrée, même sans connexion active. null si le compte n'a jamais été lu. */
  async function lire() { const b = lireLS(K.eq); return b ? habiller(b, await objets()) : null; }

  function compacter(r, o) {
    const ic = r.itemComponents || {}, inst = ic.instances?.data || {}, soc = ic.sockets?.data || {}, reu = ic.reusablePlugs?.data || {}, sta = ic.stats?.data || {};
    if (!r.characters?.data || !r.characterEquipment?.data) throw new Erreur('prive', MSG[1665][1]);
    const items = [];
    const add = (l, lieu, perso) => (l || []).forEach(i => {
      const id = i.itemInstanceId, g = o.gear[i.itemHash], n = inst[id]; if (!id || (!g && !n?.primaryStat)) return;
      const empl = g?.[3] || EMPL[i.bucketHash]; if (!g && !empl && lieu !== 'vault') return;
      const x = {id, h: i.itemHash, l: i.location === 4 ? 'postmaster' : lieu, c: perso};
      if (n?.primaryStat) x.p = n.primaryStat.value;
      if (n?.damageType) x.d = n.damageType;
      if (n?.gearTier) x.t = n.gearTier;
      if (i.state) x.s = i.state;
      const s = (soc[id]?.sockets || []).filter(k => k.plugHash && k.isVisible !== false).map(k => k.plugHash);
      if (s.length) x.a = s.filter(h => o.plugs[h]);
      if (ARMES.includes(empl) && reu[id]?.plugs) {
        const opt = [...new Set(Object.values(reu[id].plugs).flat().map(k => k.plugItemHash))].filter(h => o.plugs[h]?.[3] === 'perk' && !x.a?.includes(h));
        if (opt.length) x.o = opt;
      }
      if (ARMURE.includes(empl) && sta[id]?.stats) x.v = Object.fromEntries(Object.entries(sta[id].stats).filter(([h]) => o.armorStats[h]).map(([h, v]) => [h, v.value]));
      items.push(x);
    });
    for (const [c, v] of Object.entries(r.characterEquipment.data)) add(v.items, 'equipped', c);
    for (const [c, v] of Object.entries(r.characterInventories?.data || {})) add(v.items, 'inventory', c);
    add(r.profileInventory?.data?.items, 'vault');
    const persos = Object.values(r.characters.data).sort((a, b) => String(b.dateLastPlayed).localeCompare(String(a.dateLastPlayed)))
      .map(c => ({id: c.characterId, classType: c.classType, light: c.light, embleme: c.emblemBackgroundPath || '', stats: Object.fromEntries(Object.entries(c.stats || {}).filter(([h]) => o.armorStats[h]))}));
    const loadouts = Object.entries(r.characterLoadouts?.data || {}).flatMap(([c, v]) => (v.loadouts || []).map((l, i) => ({c, i, n: l.nameHash, it: (l.items || []).filter(k => k.itemInstanceId && k.itemInstanceId !== '0').map(k => [k.itemInstanceId, (k.plugItemHashes || []).filter(h => h && h !== VIDE)])})).filter(l => l.it.length));
    return {items, persos, loadouts, coffreLu: !!r.profileInventory?.data, definitions: {}};
  }
  /** Objets plus récents que data/objets.json : leur fiche est demandée à Bungie, 40 au plus. */
  async function completer(b, o) {
    const h = [...new Set(b.items.map(i => i.h).filter(h => !o.gear[h]))];
    await Promise.all(h.slice(0, 40).map(async x => { try {
      const d = await appel(`/Destiny2/Manifest/DestinyInventoryItemDefinition/${x}/?lc=fr`), e = EMPL[d.inventory?.bucketTypeHash];
      if (e) b.definitions[x] = [d.displayProperties.name, 0, (d.displayProperties.icon || '').split('/icons/')[1] || '', e, d.classType, d.inventory.tierType, d.itemTypeDisplayName || '', 0, (d.iconWatermark || '').split('/icons/')[1] || ''];
    } catch {} }));
    b.items = b.items.filter(i => o.gear[i.h] || b.definitions[i.h]);
    return h.filter(x => !b.definitions[x]).length;
  }
  function habiller(b, o) {
    const nom = d => ({fr: d[0], en: d[1] || d[0]});
    const plug = h => { const d = o.plugs[h]; return d && {hash: h, name: nom(d), icon: d[2] ? ICONES + d[2] : null, kind: d[3], base: d[4] || h}; };
    const plugs = l => (l || []).map(plug).filter(Boolean);
    const classe = Object.fromEntries(b.persos.map(p => [p.id, p.classType]));
    const items = b.items.map(i => {
      const d = o.gear[i.h] || b.definitions[i.h];
      return {instanceId: i.id, hash: i.h, name: nom(d), icon: d[2] ? ICONES + d[2] : null, watermark: d[8] ? ICONES + d[8] : null, slot: d[3], classType: d[4], exotic: d[5] === 6, tier: d[5],
        type: typeof d[6] === 'number' ? o.types[d[6]] : d[6], element: d[7] || (ARMES.includes(d[3]) ? DEGATS[i.d] || null : null), location: i.l, characterId: i.c || null, power: i.p ?? null, gearTier: i.t || null,
        locked: !!(i.s & 1), masterwork: !!(i.s & 4), crafted: !!(i.s & 8), set: o.sets[i.h] || null, stats: i.v || null, plugs: plugs(i.a), options: plugs(i.o)};
    });
    const par = new Map(items.map(i => [i.instanceId, i]));
    const ref = x => x && {hash: x.hash, name: x.name};
    const loadouts = b.loadouts.map(l => {
      const r = {id: `jeu-${l.c}-${l.i}`, source: 'jeu', index: l.i, characterId: l.c, classType: classe[l.c], name: o.loadoutNames[l.n] || `Emplacement ${l.i + 1}`, activity: 'Toutes activités', mode: 'pve', notes: '', manquants: 0,
        subclass: {element: null, super: null, aspects: [], fragments: []}, weapons: {kinetic: null, energy: null, power: null}, armor: {}, mods: {}};
      for (const k of ARMURE) { r.armor[k] = null; r.mods[k] = []; }
      for (const [id, hs] of l.it) {
        const g = par.get(id), ps = plugs(hs); if (!g) { r.manquants++; continue; }
        if (g.slot === 'subclass') {
          const de = k => ps.filter(p => p.kind === k).map(ref);
          r.subclass = {hash: g.hash, element: g.element, super: de('super')[0] || null, aspects: de('aspect'), fragments: de('fragment'), abilities: ps.filter(p => ['grenade', 'melee', 'classAbility', 'movement'].includes(p.kind)).map(p => ({...ref(p), kind: p.kind}))};
        } else if (ARMES.includes(g.slot)) r.weapons[g.slot] = {...ref(g), instanceId: id, exotic: g.exotic, plugs: ps.filter(p => p.kind === 'perk').map(ref)};
        else { r.armor[g.slot] = {...ref(g), instanceId: id, exotic: g.exotic}; r.mods[g.slot] = ps.filter(p => p.kind === 'mod').map(ref); }
      }
      return r;
    });
    return {pseudo: b.pseudo, majA: b.majA, gardeEnMemoire: b.garde !== false, coffreLu: b.coffreLu, inconnus: b.inconnus || 0, armorStats: o.armorStats, loadouts, items,
      characters: b.persos.map(p => ({...p, embleme: p.embleme ? BASE + p.embleme : null}))};
  }
  /** Hash à donner à evaluer() de app/rolls/verdict.js : attributs actifs et options, versions améliorées ramenées à la version normale. */
  const attributsPourVerdict = arme => [...new Set([...arme.plugs, ...arme.options].filter(p => p.kind === 'perk').flatMap(p => [p.hash, p.base]))];
  return {pret, statut, adresses, config, reglerConfig, connexion, retour, deconnexion, toutEffacer, actualiser, lire, attributsPourVerdict, Erreur};
})();
