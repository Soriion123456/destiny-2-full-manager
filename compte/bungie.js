/* Compte Bungie : connexion et lecture de l'équipement. Sans interface, réutilisable par toutes les pages.
   Mode d'emploi : README.md. Rien n'est modifié dans le jeu en dehors des fonctions de `ecriture`, appelées sur demande de la personne. */
window.D2Compte = (() => {
  const BASE = 'https://www.bungie.net', API = BASE + '/Platform', ICONES = BASE + '/common/destiny2_content/icons/';
  const K = {conf: 'd2fm.compte.config', jeton: 'd2fm.compte.jeton', eq: 'd2fm.compte.equipement', etat: 'd2fm.compte.etat', lecture: 'd2fm.compte.lectureSeule'};
  const racine = new URL('.', document.currentScript.src).href;
  const EMPL = {1498876634: 'kinetic', 2465295065: 'energy', 953998645: 'power', 3448274439: 'helmet', 3551918588: 'arms', 14239492: 'chest', 20886954: 'legs', 1585787867: 'classItem', 3284755031: 'subclass'};
  const ARMES = ['kinetic', 'energy', 'power'], ARMURE = ['helmet', 'arms', 'chest', 'legs', 'classItem'];
  const DEGATS = {1: 'kinetic', 2: 'arc', 3: 'solar', 4: 'void', 6: 'stasis', 7: 'strand'};
  const VIDE = 2166136261;
  const lireLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const oter = k => { try { localStorage.removeItem(k); } catch {} };
  class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }
  const DROITS = 'Ton application Bungie n’a pas encore le droit de modifier l’équipement. Ajoute cette autorisation sur le portail Bungie, puis reconnecte-toi.';
  const MSG = {
    5: ['maintenance', 'Les serveurs de Bungie sont en maintenance. Réessaie plus tard.'],
    1601: ['sans-destiny', 'Aucun profil Destiny 2 n’a été trouvé sur ce compte.'],
    1665: ['prive', 'Bungie refuse la lecture de ce profil à cause de ses réglages de confidentialité.'],
    1672: ['attente', 'Bungie demande de patienter un peu. Réessaie dans une minute.'],
    1623: ['absent', 'Objet introuvable. Actualise, il a peut-être été déplacé ou démantelé.'],
    1634: ['lieu', 'Va en orbite ou à la Tour, ou quitte le jeu, puis réessaie.'],
    1637: ['plein', 'Il n’y a plus de place dans l’inventaire de ce personnage.'],
    1639: ['interdit', 'Ce personnage ne peut pas équiper cet objet.'],
    1640: ['interdit', 'Cet objet ne peut pas être équipé. Si ta dernière activité verrouillait ton équipement, reconnecte-toi avec ce personnage dans le jeu, puis réessaie.'],
    1641: ['exotique', 'Un autre exotique est déjà équipé. Il faut le retirer d’abord.'],
    1642: ['plein', 'Il n’y a plus de place à destination.'],
    1656: ['equipe', 'Cet objet est équipé sur un personnage. Équipe autre chose à sa place d’abord.'],
    1660: ['fixe', 'Cet objet ne peut pas être déplacé.'],
    1663: ['interdit', 'Bungie n’autorise pas cette action sur cet objet.'],
    1666: ['droits', DROITS],
    1671: ['lieu', 'Va en orbite ou à la Tour, ou quitte le jeu, puis réessaie.'],
    1675: ['cout', 'Ce changement coûte des matériaux : il se fait seulement dans le jeu.'],
    1676: ['regle', 'Le jeu refuse ce choix ici, par exemple par manque d’énergie ou parce qu’il est déjà utilisé.'],
    1677: ['absent', 'Cet emplacement n’existe pas sur cet objet.'],
    1678: ['interdit', 'Ce changement se fait seulement dans le jeu.'],
    1679: ['deja', 'C’est déjà en place.'],
    1680: ['verrou', 'Tu n’as pas encore débloqué cet élément.'],
    2101: ['cle', 'La clé d’API n’est pas reconnue par Bungie. Vérifie-la dans les réglages.'],
    2102: ['cle', 'La clé d’API manque. Ajoute-la dans les réglages.'],
    2107: ['origine', 'L’« Origin Header » de ton application Bungie ne correspond pas à l’adresse de ce site.'],
    2108: ['droits', 'Il manque une autorisation à ton application Bungie. Ajoute-la sur le portail Bungie, puis reconnecte-toi.'],
  };
  const enLigne = () => location.protocol === 'https:' && !/(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
  const adresses = () => ({retour: racine, origine: new URL(racine).origin});
  /* Réglages du site (cle-bungie.json, communs à tous les visiteurs), sinon ceux saisis dans ce navigateur. */
  let site = null;
  const valide = c => c && /^[0-9a-f]{32}$/i.test(c.cle) && /^\d{1,9}$/.test(c.clientId) ? {cle: String(c.cle).toLowerCase(), clientId: String(c.clientId)} : null;
  let relais = ''; // petit serveur qui garde le code secret et prolonge la connexion (relais.json, dossier serveur/)
  const lireJson = f => fetch(racine + f, {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null);
  const pret = Promise.all([lireJson('cle-bungie.json'), lireJson('relais.json?v=4425dfce')]).then(([c, s]) => { site = valide(c); if (/^https:\/\/[\w.-]+\.workers\.dev\/?$/.test(s?.adresse)) relais = s.adresse; });
  const config = () => site || lireLS(K.conf);
  function reglerConfig(cle, clientId) {
    cle = String(cle).trim().toLowerCase(); clientId = String(clientId).trim();
    if (!/^[0-9a-f]{32}$/.test(cle)) throw new Erreur('cle', 'La clé d’API doit contenir 32 caractères, de 0 à 9 et de a à f.');
    if (!/^\d{1,9}$/.test(clientId)) throw new Erreur('client', 'Le « client_id » est un nombre court, par exemple 12345.');
    if (!ecrire(K.conf, {cle, clientId})) throw new Erreur('stockage', 'Ce navigateur bloque l’enregistrement. Quitte la navigation privée.');
    oter(K.jeton);
  }
  const jeton = () => { const j = lireLS(K.jeton); return j && j.expire > Date.now() + 30000 ? j : null; };
  const prolongeable = () => { const j = lireLS(K.jeton); return relais && j?.suite && j.suiteExpire > Date.now() + 60000 ? j : null; };
  const connecte = () => !!(jeton() || prolongeable());
  const garderJeton = (d, avant) => ecrire(K.jeton, {valeur: d.access_token, expire: Date.now() + d.expires_in * 1000, ...(d.synchro && {synchro: d.synchro}),
    ...(d.refresh_token ? {suite: d.refresh_token, suiteExpire: Date.now() + (d.refresh_expires_in || 0) * 1000} : avant && {suite: avant.suite, suiteExpire: avant.suiteExpire})});
  const demander = corps => fetch(relais, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corps)});
  let renouvellement = null;
  /** Jeton valable, prolongé sans rien demander si besoin. `refuse` : jeton que Bungie vient de refuser. null s'il faut se reconnecter. */
  async function jetonFrais(refuse) {
    const bon = () => { const j = jeton(); return j && j.valeur !== refuse ? j : null; };
    if (bon()) return bon();
    if (!prolongeable()) return null;
    const faire = async () => {
      if (bon()) return; // un autre onglet vient de le faire
      const avant = prolongeable(); if (!avant) return;
      let r, d;
      try { r = await demander({refresh_token: avant.suite}); d = await r.json(); } catch { throw new Erreur('reseau', 'Bungie ne répond pas. Vérifie ta connexion, puis réessaie.'); }
      if (lireLS(K.jeton)?.suite !== avant.suite) return; // déconnexion ou nouvelle connexion entre-temps
      if (r.ok && d.access_token) { garderJeton(d, avant); return; }
      if (/AuthorizationRecord(Expired|Revoked)|AuthorizationCode(Invalid|Stale)|AccessTokenHasExpired|invalid_grant/i.test(`${d.error} ${d.error_description}`)) { oter(K.jeton); return; }
      throw new Erreur('reseau', 'Bungie n’a pas pu prolonger la connexion. Nouvel essai dans un instant.');
    };
    await (renouvellement ??= Promise.resolve(navigator.locks ? navigator.locks.request('d2fm.jeton', faire) : faire()).finally(() => { renouvellement = null; }));
    return bon();
  }
  function statut() {
    const e = lireLS(K.eq), j = jeton(), p = prolongeable();
    return {enLigne: enLigne(), configure: !!config(), siteRegle: !!site, connecte: !!(j || p), durable: !!p, expireA: p?.suiteExpire || j?.expire || null, pseudo: e?.pseudo || null, majA: e?.majA || null};
  }
  /** Envoie sur Bungie. Au retour, la page compte ramène ici si l'on venait d'une autre page du site. */
  function connexion() {
    const c = config(); if (!c) throw new Erreur('config', 'Renseigne d’abord la clé d’API et le client_id.');
    const etat = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    const depart = {etat, suite: location.href.startsWith(racine) ? '' : location.href, limite: Date.now() + 15 * 60000};
    try { sessionStorage.setItem(K.etat, JSON.stringify(depart)); } catch {}
    ecrire(K.etat, depart); // aussi ici : sur Android, le retour peut s'ouvrir dans l'appli installée
    location.assign(`${BASE}/fr/OAuth/Authorize?client_id=${encodeURIComponent(c.clientId)}&response_type=code&state=${etat}`);
  }
  /** Traduit la raison donnée par Bungie, et la garde à la fin du message pour pouvoir dépanner. */
  function refusJeton(d) {
    const brut = String(d?.error_description || d?.error || 'aucune raison donnée'), code = String(d?.error || '');
    let t = 'Bungie a refusé la connexion.';
    if (code === 'relais_non_regle') t = 'Le code secret n’est pas encore enregistré chez Cloudflare.';
    else if (relais && /secret|credential|invalid_client|unauthorized_client/i.test(brut + code)) t = 'Le code secret enregistré chez Cloudflare ne correspond pas à ton application Bungie.';
    else if (/OriginHeader/i.test(brut)) t = `La case « Origin Header » de ton application Bungie doit contenir exactement ${adresses().origine}, sans barre à la fin.`;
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
    let ici = null; try { ici = JSON.parse(sessionStorage.getItem(K.etat)); sessionStorage.removeItem(K.etat); } catch {}
    const recu = u.searchParams.get('state'), departs = [ici, lireLS(K.etat)]; oter(K.etat); // un seul usage
    const depart = recu && departs.find(d => d?.etat === recu && d.limite > Date.now());
    history.replaceState(null, '', u.pathname);
    if (refus) throw new Erreur('refus', 'La connexion a été annulée sur Bungie.');
    if (!depart) throw new Erreur('etat', 'Cette connexion ne vient pas de cette page. Relance-la avec le bouton.');
    let r, d;
    try {
      r = relais ? await demander({code}) : await fetch(API + '/App/OAuth/Token/', {method: 'POST', body: new URLSearchParams({grant_type: 'authorization_code', code, client_id: config()?.clientId || ''})});
      d = await r.json();
    } catch { throw new Erreur('reseau', 'Bungie ne répond pas. Vérifie ta connexion, puis réessaie.'); }
    if (!r.ok || !d.access_token) throw refusJeton(d);
    garderJeton(d); oter(K.lecture); suivre();
    const suite = depart.suite;
    if (suite && suite.startsWith(new URL('..', racine).href)) { location.replace(suite); return new Promise(() => {}); }
    return true;
  }
  const deconnexion = () => { oter(K.jeton); oter(K.eq); oter(K.lecture); suivi = false; clearTimeout(minuterie); profil = connu = null; };
  const toutEffacer = () => { deconnexion(); oter(K.conf); };

  const attendre = ms => new Promise(f => setTimeout(f, ms));
  async function appel(chemin, corps, essai = 0, ouvert = false, repris = false) {
    const j = ouvert ? null : await jetonFrais(), c = config(); if (ouvert && !c) throw new Erreur('config', 'Le site n’est pas encore réglé pour lire Bungie.'); if (!ouvert && (!j || !c)) throw new Erreur('expire', 'Ta connexion a expiré. Reconnecte-toi pour actualiser.');
    let r, d;
    try {
      r = await fetch(API + chemin, {method: corps ? 'POST' : 'GET', cache: 'no-store', headers: {'X-API-Key': c.cle, ...(j && {Authorization: 'Bearer ' + j.valeur}), ...(corps && {'Content-Type': 'application/json'})}, body: corps && JSON.stringify(corps)});
    } catch { throw new Erreur('reseau', 'Bungie ne répond pas. Vérifie ta connexion, puis réessaie.'); }
    try { d = await r.json(); } catch {}
    if (j && r.status === 401 && d?.ErrorCode !== 2108) {
      if (!repris && await jetonFrais(j.valeur)) return appel(chemin, corps, essai, ouvert, true); // refusé avant toute action : sans risque de la faire deux fois
      oter(K.jeton); throw new Erreur('expire', 'Ta connexion a expiré. Reconnecte-toi pour actualiser.');
    }
    if (!d) throw new Erreur('reponse', 'La réponse de Bungie est illisible (code ' + r.status + ').');
    if ([31, 35, 36, 37, 51, 54, 56, 57, 1672].includes(d.ErrorCode) && essai < 2 && (d.ThrottleSeconds || 0) <= 15) { await attendre(1000 * Math.max(d.ThrottleSeconds || 0, 1 + essai)); return appel(chemin, corps, essai + 1, ouvert); }
    if (d.ErrorCode !== 1) throw erreurBungie(d.ErrorCode, d.ErrorStatus, corps);
    return d.Response;
  }
  function erreurBungie(code, statut, ecriture) {
    if (ecriture && (code === 2108 || code === 1666)) { ecrire(K.lecture, 1); return new Erreur('droits', DROITS); }
    const m = MSG[code]; return new Erreur(m?.[0] || 'bungie', m?.[1] || `Bungie a renvoyé une erreur (${statut || code}).`);
  }

  let refs;
  const objets = () => refs ??= fetch(racine + 'data/objets.json?v=4a0ed6cf').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { refs = null; throw new Erreur('donnees', 'Le fichier des objets n’a pas pu être chargé.'); });

  function choisirProfil(m) {
    const l = m.destinyMemberships || [];
    return l.find(x => x.membershipId === m.primaryMembershipId) || l.find(x => x.crossSaveOverride && x.crossSaveOverride === x.membershipType) || l[0];
  }
  let profil = null, enCours = null;
  async function monProfil() {
    if (profil?.jeton === jeton()?.valeur && profil) return profil.p;
    const p = choisirProfil(await appel('/User/GetMembershipsForCurrentUser/'));
    if (!p) throw new Erreur('sans-destiny', MSG[1601][1]);
    profil = {jeton: jeton()?.valeur, p}; return p;
  }
  /** Lectures brutes pour les autres pages : la réponse de Bungie telle quelle. lirePublic marche sans connexion. */
  const lirePublic = async chemin => { await pret; return appel(chemin, null, 0, true); };
  const lireActivites = async () => { await pret; return lireProfil('200,204'); };
  const lireMarchands = async characterId => { await pret; const p = await monProfil(); return appel(`/Destiny2/${p.membershipType}/Profile/${p.membershipId}/Character/${characterId}/Vendors/?components=400,401,402,304,305,310`); };
  const lireProfil = async composants => { const p = await monProfil(); return appel(`/Destiny2/${p.membershipType}/Profile/${p.membershipId}/?components=${composants}`); };
  /** Lit le compte et garde une copie dans ce navigateur. Renvoie le même résultat que lire(), et prévient les pages (événement d2compte:maj). */
  const actualiser = () => {
    if (enCours && debutLecture < derniereEcriture) return enCours.catch(() => {}).then(actualiser); // lecture partie avant la dernière modification : on relit
    if (!enCours) { debutLecture = Date.now(); enCours = lectureComplete().finally(() => { enCours = null; }); }
    return enCours;
  };
  let debutLecture = 0;
  async function lectureComplete() {
    await pret;
    const o = await objets(), p = await monProfil(), r = await lireProfil('100,102,103,200,201,205,206,300,304,305,310,800');
    const avant = lireLS(K.eq), emis = Date.parse(r.responseMintedTimestamp) || 0;
    if (avant?.emis && emis && emis < avant.emis && avant.compte === p.membershipId) return habiller(avant, o); // réponse plus ancienne que la copie
    const brut = compacter(r, o);
    brut.compte = p.membershipId; brut.emis = emis;
    brut.pseudo = p.bungieGlobalDisplayName ? `${p.bungieGlobalDisplayName}#${String(p.bungieGlobalDisplayNameCode ?? '').padStart(4, '0')}` : p.displayName;
    brut.majA = Date.now(); brut.empreinte = signature(r);
    brut.inconnus = await completer(brut, o);
    brut.garde = ecrire(K.eq, brut); if (!brut.garde) oter(K.eq);
    return annoncer(avant, brut, o);
  }

  /* ---- Actualisation automatique ---- */
  const RYTHME = 10000; // Bungie n'envoie aucun signal quand le compte change : il faut demander régulièrement.
  let minuterie = null, suivi = false, dernierPassage = 0, pause = 0, ecritures = 0, derniereEcriture = 0, connu = null;
  const signature = r => resume(JSON.stringify([
    [...Object.entries(r.characterEquipment?.data || {}).map(([c, v]) => [c, 'e', v.items]), ...Object.entries(r.characterInventories?.data || {}).map(([c, v]) => [c, 'i', v.items]), ['coffre', 'c', r.profileInventory?.data?.items]]
      .map(([c, l, it]) => [c, l, (it || []).filter(i => i.itemInstanceId).map(i => i.itemInstanceId + ':' + (i.state || 0)).sort()]).sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1])),
    Object.entries(r.characterLoadouts?.data || {}).sort()]));
  function resume(t) { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function comparer(a, b) {
    if (!a || a.compte !== b.compte) return null;
    const vus = new Set(a.items.map(i => i.id)), porte = x => JSON.stringify(x.items.filter(i => i.l === 'equipped').map(i => [i.id, i.a]).sort());
    const doc = x => JSON.stringify(x.items.filter(i => i.l === 'equipped' && doctrine(i.h)).map(i => [i.id, i.a]).sort());
    return {nouveaux: b.items.filter(i => !vus.has(i.id)).map(i => i.id), loadouts: JSON.stringify(a.loadouts) !== JSON.stringify(b.loadouts), doctrine: doc(a) !== doc(b), equipement: porte(a) !== porte(b)};
  }
  let doctrine = () => false;
  function annoncer(avant, brut, o) {
    doctrine = h => o.gear[h]?.[3] === 'subclass';
    const c = habiller(brut, o), d = comparer(avant, brut); connu = brut;
    if (d) d.nouveaux = c.items.filter(i => d.nouveaux.includes(i.instanceId));
    window.dispatchEvent(new CustomEvent('d2compte:maj', {detail: {compte: c, changements: d}}));
    return c;
  }
  const etatSuivi = (etat, message, code) => window.dispatchEvent(new CustomEvent('d2compte:etat', {detail: {etat, message: message || '', code: code || ''}}));
  async function passage() {
    clearTimeout(minuterie); if (!suivi) return;
    let delai = RYTHME;
    if (!connecte()) { suivi = false; return etatSuivi('expire'); }
    if (document.hidden || ecritures || enCours || Date.now() - derniereEcriture < 3000) { minuterie = setTimeout(passage, 5000); return; }
    const tour = async verrou => { if (!verrou) return;
      const commun = lireLS(K.eq);
      if (!commun?.empreinte || Date.now() - commun.majA > 180000) await actualiser();
      else {
        const r = await lireProfil('102,201,205,206');
        let change = signature(r) !== commun.empreinte;
        if (!change) { // les fragments et aspects ne se voient que sur la doctrine portée
          const p = await monProfil(), portes = commun.items.filter(i => i.l === 'equipped' && doctrine(i.h)).slice(0, 3);
          const l = await Promise.all(portes.map(i => appel(`/Destiny2/${p.membershipType}/Profile/${p.membershipId}/Item/${i.id}/?components=305`).then(x => {
            const h = x.sockets?.data?.sockets?.filter(k => k.plugHash && k.isVisible !== false && connaitPlug(k.plugHash)).map(k => k.plugHash); return h && JSON.stringify(h) !== JSON.stringify(i.a || []); })));
          change = l.some(Boolean);
        }
        if (change && !ecritures) await actualiser();
      }
      pause = 0; dernierPassage = Date.now(); etatSuivi('ok');
    };
    try { await (navigator.locks ? navigator.locks.request('d2fm.suivi', {ifAvailable: true}, tour) : tour(true)); }
    catch (e) { if (e.code === 'expire') { suivi = false; return etatSuivi('expire', e.message); } pause = Math.min(Math.max(pause * 2, 60000), 600000); delai = pause; etatSuivi('erreur', e.message, e.code); }
    minuterie = setTimeout(passage, delai);
  }
  let connaitPlug = () => true;
  /** Démarre seul sur chaque page dès qu'une connexion est active. */
  async function suivre() { await pret; if (suivi || !connecte() || !enLigne()) return; const o = await objets(); connaitPlug = h => !!o.plugs[h]; doctrine = h => o.gear[h]?.[3] === 'subclass'; suivi = true; passage(); }
  const reveil = () => { if (!document.hidden && suivi && Date.now() - dernierPassage > 3000 && !pause && !enCours) passage(); };
  document.addEventListener('visibilitychange', reveil); window.addEventListener('focus', reveil);
  window.addEventListener('storage', async e => { // un autre onglet vient d'actualiser, de se connecter ou de se déconnecter
    if (e.key === K.eq && e.newValue) { const b = lireLS(K.eq); if (b && b.majA !== connu?.majA) annoncer(connu, b, await objets()); }
    if (e.key === K.jeton && e.newValue) suivre();
  });

  /* ---- Écriture : seulement sur demande de la personne ---- */
  const files = {};
  /** Une file par type d'action. Bungie impose un écart entre deux débuts d'une même action (openapi : 0,1 s objets, 0,5 s mods, 1 s loadouts) : on n'attend que le reste. */
  function action(chemin, corps, ecart) {
    const f = files[chemin] ??= {fin: Promise.resolve(), debut: -1e9};
    const suite = f.fin.then(async () => {
      ecritures++;
      try {
        const p = await monProfil(), reste = ecart - (performance.now() - f.debut); if (reste > 0) await attendre(reste);
        f.debut = performance.now(); return await appel('/Destiny2/Actions/' + chemin + '/', {...corps, membershipType: p.membershipType});
      } finally { ecritures--; derniereEcriture = Date.now(); }
    });
    f.fin = suite.catch(() => {}); return suite;
  }
  const peutEcrire = () => connecte() && !lireLS(K.lecture);
  const ecriture = {
    transferer: ({instanceId, hash, characterId, versCoffre}) => action('Items/TransferItem', {itemReferenceHash: hash, stackSize: 1, transferToVault: !!versCoffre, itemId: instanceId, characterId}, 120),
    recupererCourrier: ({instanceId, hash, characterId}) => action('Items/PullFromPostmaster', {itemReferenceHash: hash, stackSize: 1, itemId: instanceId, characterId}, 120),
    async equiper(characterId, ids) {
      const r = await action('Items/EquipItems', {itemIds: ids, characterId}, 120), m = new Map((r?.equipResults || []).map(x => [String(x.itemInstanceId), x.equipStatus]));
      return ids.map(id => { const c = m.get(String(id)); return {instanceId: id, ok: c === 1, message: c === 1 ? '' : c === undefined ? 'Cet objet n’est pas sur ce personnage.' : erreurBungie(c, 'code ' + c, true).message}; });
    },
    /** Verrouille (etat = true) ou déverrouille. characterId : le porteur, ou n'importe quel personnage si l'objet est au coffre. */
    verrouiller: async ({instanceId, characterId, etat}) => {
      const r = await action('Items/SetLockState', {state: !!etat, itemId: instanceId, characterId: characterId || connu?.persos?.[0]?.id}, 120);
      await corriger(instanceId, i => { i.s = etat ? (i.s | 1) : (i.s & ~1); }); return r;
    },
    insererPlug: ({instanceId, characterId, socketIndex, plugHash}) => action('Items/InsertSocketPlugFree', {plug: {socketIndex, socketArrayType: 0, plugItemHash: plugHash}, itemId: instanceId, characterId}, 520),
    equiperLoadout: (characterId, index) => action('Loadouts/EquipLoadout', {loadoutIndex: index, characterId}, 1030),
    enregistrerLoadout: async (characterId, index, i) => action('Loadouts/SnapshotLoadout', {...identite(i), loadoutIndex: index, characterId}, 1030),
    renommerLoadout: async (characterId, index, i) => action('Loadouts/UpdateLoadoutIdentifiers', {...identite(i), loadoutIndex: index, characterId}, 1030),
    viderLoadout: (characterId, index) => action('Loadouts/ClearLoadout', {loadoutIndex: index, characterId}, 1030),
  };
  /** Reporte dans la copie une modification acceptée par Bungie, sans attendre la prochaine lecture. Les pages reçoivent d2compte:maj. */
  async function corriger(id, f) {
    const avant = connu || lireLS(K.eq); if (!avant?.items.some(i => i.id === id)) return;
    const b = {...avant, majA: avant.majA + 1, items: avant.items.map(i => { if (i.id !== id) return i; const x = {...i}; f(x); return x; })};
    const auCoffre = l => l.filter(i => i.l === 'vault').length;
    if (Number.isInteger(b.occupe)) b.occupe += auCoffre(b.items) - auCoffre(avant.items);
    b.garde = ecrire(K.eq, b); annoncer(avant, b, await objets());
  }
  const PLACES = 9; // objets rangés par emplacement et par personnage, en plus de celui porté
  let deplacements = Promise.resolve();
  /** Déplace une arme ou une armure. vers : id d'un personnage, ou 'coffre'. equiper : la porter à l'arrivée. Un déplacement à la fois, étapes choisies ici. */
  function deplacer(instanceId, vers, {equiper = false} = {}) {
    const suite = deplacements.then(async () => {
      if (!connu) connu = lireLS(K.eq);
      const o = await objets(), def = h => o.gear[h] || connu.definitions[h], slot = i => def(i.h)?.[3], lu = () => connu?.items.find(i => i.id === instanceId);
      let i = lu(); if (!i) throw new Erreur('absent', MSG[1623][1]);
      const s = slot(i), coffre = vers === 'coffre', perso = connu.persos.find(p => p.id === vers);
      if (![...ARMES, ...ARMURE].includes(s)) throw new Erreur('fixe', MSG[1660][1]);
      if (!coffre && !perso) throw new Erreur('absent', 'Ce personnage est introuvable. Actualise, puis réessaie.');
      if (equiper && (coffre || (ARMURE.includes(s) && def(i.h)[4] !== 3 && def(i.h)[4] !== perso.classType))) throw new Erreur('interdit', MSG[1639][1]);
      const ranges = c => connu.items.filter(x => x.c === c && x.l === 'inventory' && slot(x) === s).length;
      const place = c => { if (ranges(c) >= PLACES) throw new Erreur('plein', MSG[1637][1]); };
      const porter = async (c, id) => {
        const r = (await ecriture.equiper(c, [id]))[0]; if (!r.ok) throw new Erreur('refus', r.message);
        const ancien = connu.items.find(x => x.c === c && x.l === 'equipped' && slot(x) === slot(connu.items.find(y => y.id === id)));
        if (ancien && ancien.id !== id) await corriger(ancien.id, x => { x.l = 'inventory'; });
        await corriger(id, x => { x.l = 'equipped'; });
      };
      const remplacant = p => { const cl = connu.persos.find(x => x.id === p.c)?.classType; // le plus puissant des non exotiques rangés sur le même personnage
        return connu.items.filter(x => x.c === p.c && x.l === 'inventory' && x.id !== instanceId && slot(x) === slot(p) && def(x.h)[5] !== 6 && (ARMES.includes(slot(p)) || def(x.h)[4] === 3 || def(x.h)[4] === cl)).sort((a, b) => (b.p || 0) - (a.p || 0))[0]; };
      const ici = !coffre && i.c === vers;
      if (!coffre && (!ici || i.l === 'postmaster')) place(vers); // vérifié avant de commencer, pour ne pas laisser l'objet en route
      if (i.l === 'postmaster') {
        if (!ici) place(i.c);
        await ecriture.recupererCourrier({instanceId, hash: i.h, characterId: i.c}); await corriger(instanceId, x => { x.l = 'inventory'; }); i = lu();
      }
      if (i.l === 'equipped' && !ici) { // Bungie refuse de déplacer un objet porté : un autre, non exotique et déjà sur le personnage, prend sa place
        const autre = remplacant(i);
        if (!autre) throw new Erreur('equipe', MSG[1656][1]);
        await porter(i.c, autre.id); i = lu();
      }
      const groupe = ARMES.includes(s) ? ARMES : ARMURE, exo = equiper && def(i.h)[5] === 6 && connu.items.find(x => x.c === vers && x.l === 'equipped' && x.id !== instanceId && slot(x) !== s && groupe.includes(slot(x)) && def(x.h)[5] === 6);
      const relais = exo && remplacant(exo); if (exo && !relais) throw new Erreur('exotique', MSG[1641][1]);
      if (!ici && i.l !== 'vault') { await ecriture.transferer({instanceId, hash: i.h, characterId: i.c, versCoffre: true}); await corriger(instanceId, x => { x.l = 'vault'; delete x.c; }); }
      if (!coffre && !ici) { await ecriture.transferer({instanceId, hash: i.h, characterId: vers, versCoffre: false}); await corriger(instanceId, x => { x.l = 'inventory'; x.c = vers; }); }
      if (equiper && lu().l !== 'equipped') { if (relais) await porter(vers, relais.id); await porter(vers, instanceId); }
    });
    deplacements = suite.catch(() => {}); return suite;
  }
  function identite({nameHash, iconHash, colorHash} = {}) {
    if (![nameHash, iconHash, colorHash].every(Number.isInteger)) throw new Erreur('identite', 'Choisis un nom, une icône et une couleur pour ce loadout.');
    return {nameHash, iconHash, colorHash};
  }
  /** Noms, icônes et couleurs que le jeu propose pour un loadout. */
  async function identites() { const o = await objets(), l = m => Object.entries(m); return {
    noms: l(o.loadoutNames).map(([h, nom]) => ({hash: +h, nom})), icones: l(o.loadoutIcons).map(([h, i]) => ({hash: +h, icon: ICONES + i})), couleurs: l(o.loadoutColors).map(([h, i]) => ({hash: +h, icon: ICONES + i}))}; }

  const fiches = new Map();
  const fiche = h => { if (!fiches.has(h)) fiches.set(h, appel(`/Destiny2/Manifest/DestinyInventoryItemDefinition/${h}/`).catch(e => { fiches.delete(h); throw e; })); return fiches.get(h); };
  /** Lecture fraîche des chasses : {instanceId: [{index, plugHash, visible, actif, vide, choix:[hash]}]}. choix = ce qui est débloqué et connu de l'app ; vide = hash qui vide la chasse. */
  async function chasses(ids) {
    const [o, p] = await Promise.all([objets(), monProfil()]), res = {};
    const lu = lireProfil('205,305'); for (const i of connu?.items || []) if (ids.includes(i.id)) fiche(i.h).catch(() => {}); // demandé en même temps que le reste
    await Promise.all(ids.map(async id => {
      const [base, r] = await Promise.all([lu, appel(`/Destiny2/${p.membershipType}/Profile/${p.membershipId}/Item/${id}/?components=305,307,310`)]), h = r.item?.data?.itemHash; if (!h) throw new Erreur('absent', MSG[1623][1]);
      const perso = base.characterPlugSets?.data || {}, commun = base.profilePlugSets?.data?.plugs || {};
      const def = (await fiche(h)).sockets?.socketEntries || [], propre = r.reusablePlugs?.data?.plugs || {}, c = r.characterId && r.characterId !== '0' ? [perso[r.characterId]] : Object.values(perso);
      res[id] = (r.sockets?.data?.sockets || []).map((k, i) => {
        const e = def[i] || {}, vide = o.plugs[e.singleInitialItemHash]?.[3] === 'vide' ? e.singleInitialItemHash : null;
        const l = [...(propre[i] || []), ...(e.reusablePlugSetHash ? [...(commun[e.reusablePlugSetHash] || []), ...c.flatMap(x => x?.plugs?.[e.reusablePlugSetHash] || [])] : [])];
        return {index: i, plugHash: k.plugHash || null, visible: k.isVisible !== false, actif: k.isEnabled !== false, vide, choix: [...new Set(l.filter(x => x.canInsert && o.plugs[x.plugItemHash] && o.plugs[x.plugItemHash][3] !== 'vide').map(x => x.plugItemHash))]};
      });
    }));
    return res;
  }

  /** Dernière copie enregistrée, même sans connexion active. null si le compte n'a jamais été lu. */
  async function lire() { const b = lireLS(K.eq); connu = b; return b ? habiller(b, await objets()) : null; }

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
      if (s.length && empl !== 'subclass') x.a = x.a.filter(h => o.plugs[h][3] !== 'vide');
      if (ARMES.includes(empl) && reu[id]?.plugs) {
        const opt = [...new Set(Object.values(reu[id].plugs).flat().map(k => k.plugItemHash))].filter(h => o.plugs[h]?.[3] === 'perk' && !x.a?.includes(h));
        if (opt.length) x.o = opt;
      }
      if (ARMURE.includes(empl) && sta[id]?.stats) x.v = Object.fromEntries(Object.entries(sta[id].stats).filter(([h]) => o.armorStats[h]).map(([h, v]) => [h, v.value]));
      if (ARMURE.includes(empl) && soc[id]?.sockets) { // stats sans mod, pour comparer deux pièces
        const b = {}; for (const k of [i.itemHash, ...soc[id].sockets.map(k => k.plugHash)]) for (const [h, v] of Object.entries(o.baseStats?.[k] || {})) b[h] = (b[h] || 0) + v;
        if (Object.keys(b).length) x.b = b;
        const vus = soc[id].sockets.map((k, n) => ({n, h: k.plugHash, vu: k.isVisible !== false})).filter(k => k.h && k.vu), aj = o.ajustements || [], ch = vus.find(k => aj.includes(k.h));
        if (ch && reu[id]?.plugs) { // mods d'ajustement acceptés : rang dans o.ajustements, ou 1 s'ils le sont tous (exotiques T5)
          const l = (reu[id].plugs[ch.n] || []).filter(k => k.canInsert).map(k => aj.indexOf(k.plugItemHash)).filter(n => n > 0);
          x.j = l.length >= aj.length - 1 ? 1 : l;
        }
        if (vus.some(k => o.artifice?.includes(k.h))) x.f = 1;
        if (n?.energy?.energyCapacity) x.e = n.energy.energyCapacity;
      }
      items.push(x);
    });
    for (const [c, v] of Object.entries(r.characterEquipment.data)) add(v.items, 'equipped', c);
    for (const [c, v] of Object.entries(r.characterInventories?.data || {})) add(v.items, 'inventory', c);
    add(r.profileInventory?.data?.items, 'vault');
    const persos = Object.values(r.characters.data).sort((a, b) => String(b.dateLastPlayed).localeCompare(String(a.dateLastPlayed)))
      .map(c => ({id: c.characterId, classType: c.classType, light: c.light, courrier: r.characterInventories?.data?.[c.characterId]?.items?.filter(i => i.bucketHash === 215593132).length ?? null, embleme: c.emblemBackgroundPath || '', stats: Object.fromEntries(Object.entries(c.stats || {}).filter(([h]) => o.armorStats[h]))}));
    const loadouts = Object.entries(r.characterLoadouts?.data || {}).flatMap(([c, v]) => (v.loadouts || []).map((l, i) => ({c, i, n: l.nameHash, it: (l.items || []).filter(k => k.itemInstanceId && k.itemInstanceId !== '0').map(k => [k.itemInstanceId, (k.plugItemHashes || []).filter(h => h && h !== VIDE)]), ...(l.iconHash && {ic: l.iconHash, co: l.colorHash})})));
    let mat = null; // [hash, quantité] ; null si Bungie n'a pas donné les monnaies ou les matériaux
    if (r.profileCurrencies?.data && r.profileInventory?.data) {
      const n = {}; for (const i of [...(r.profileCurrencies.data.items || []), ...(r.profileInventory.data.items || [])]) n[i.itemHash] = (n[i.itemHash] || 0) + (i.quantity || 0);
      mat = (o.materiaux || []).map(([h]) => [h, n[h] || 0]);
    }
    return {items, persos, loadouts, mat, coffreLu: !!r.profileInventory?.data, definitions: {}, exo: collection(r, o), occupe: r.profileInventory?.data?.items?.filter(i => i.bucketHash === 138197802).length ?? null};
  }
  /** Exotiques débloqués : [hash du collectible, 1 si le jeu bloque sa récupération]. null si Bungie n'a pas donné les Collections. */
  function collection(r, o) {
    const compte = r.profileCollectibles?.data?.collectibles, persos = r.characterCollectibles?.data;
    if (!compte || !persos || !o.collections) return null;
    const res = [];
    for (const [h, objets] of Object.entries(o.collections)) {
      const cl = o.gear[objets[0]]?.[4], etats = [compte[h], ...Object.entries(persos).filter(([c]) => !(cl < 3) || r.characters.data[c]?.classType === cl).map(([, v]) => v.collectibles?.[h])];
      const eus = etats.filter(e => e && !(e.state & 5)); // 1 = pas encore obtenu, 4 = caché dans le jeu, 64 = récupération désactivée
      if (eus.length) res.push([+h, eus.every(e => e.state & 64) ? 1 : 0]);
    }
    return res;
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
  function exotiques(b, o) {
    if (!b.exo || !o.collections) return null;
    const l = f => [...new Set(b.exo.filter(f).flatMap(([h]) => o.collections[h] || []))], ok = l(x => !x[1]);
    const compte = (hs, tout, ar, pr) => { const v = [...new Map(hs.map(h => [o.collections[h].join(), o.gear[o.collections[h][0]][3]])).values()], n = v.filter(e => ARMES.includes(e)).length; return {[tout]: v.length, [ar]: n, [pr]: v.length - n}; };
    return {exotiques: l(() => true), bloques: l(x => x[1]).filter(h => !ok.includes(h)), ...compte(Object.keys(o.collections).filter(h => b.exo.some(x => x[0] === +h)), 'nombre', 'armes', 'armures'), ...compte(Object.keys(o.collections), 'total', 'totalArmes', 'totalArmures')};
  }
  /** Un seul élément par nom : deux versions d'un même matériau s'additionnent. `max` est la limite donnée par le jeu. */
  function materiaux(b, o) {
    if (!b.mat || !o.materiaux) return null;
    const n = new Map(b.mat), par = new Map();
    for (const [h, nom, ic, max, en] of o.materiaux) {
      const q = n.get(h) || 0, x = par.get(nom);
      if (!x) par.set(nom, {hash: h, name: {fr: nom, en}, icon: ICONES + ic, quantite: q, max}); else { if (q > x.quantite) x.max = max; x.quantite += q; }
    }
    return [...par.values()];
  }
  function habiller(b, o) {
    const nom = d => ({fr: d[0], en: d[1] || d[0]});
    const plug = h => { const d = o.plugs[h]; return d && {hash: h, name: nom(d), icon: d[2] ? ICONES + d[2] : null, kind: d[3], base: d[4] || h}; };
    const plugs = l => (l || []).map(plug).filter(p => p && p.kind !== 'vide');
    const classe = Object.fromEntries(b.persos.map(p => [p.id, p.classType]));
    const items = b.items.map(i => {
      const d = o.gear[i.h] || b.definitions[i.h];
      return {instanceId: i.id, hash: i.h, name: nom(d), icon: d[2] ? ICONES + d[2] : null, watermark: d[8] ? ICONES + d[8] : null, slot: d[3], classType: d[4], exotic: d[5] === 6, tier: d[5],
        type: typeof d[6] === 'number' ? o.types[d[6]] : d[6], element: d[7] || (ARMES.includes(d[3]) ? DEGATS[i.d] || null : null), location: i.l, characterId: i.c || null, power: i.p ?? null, gearTier: i.t || null,
        locked: !!(i.s & 1), masterwork: !!(i.s & 4), crafted: !!(i.s & 8), set: o.sets[i.h] || null, stats: i.v || null, statsBase: i.b || null, ajustements: i.j === 1 ? 'tous' : i.j ? i.j.map(n => o.ajustements[n]).filter(Boolean) : null, artifice: !!i.f, energie: i.e ?? null, plugs: plugs(i.a), options: plugs(i.o)};
    });
    const par = new Map(items.map(i => [i.instanceId, i]));
    const ref = x => x && {hash: x.hash, name: x.name};
    const loadouts = b.loadouts.map(l => {
      const r = {id: `jeu-${l.c}-${l.i}`, source: 'jeu', index: l.i, characterId: l.c, classType: classe[l.c], name: (l.it.length && o.loadoutNames[l.n]) || `Emplacement ${l.i + 1}`, vide: !l.it.length, nameHash: o.loadoutNames[l.n] ? l.n : null, iconHash: o.loadoutIcons[l.ic] ? l.ic : null, colorHash: o.loadoutColors[l.co] ? l.co : null, icon: o.loadoutIcons[l.ic] ? ICONES + o.loadoutIcons[l.ic] : null, color: o.loadoutColors[l.co] ? ICONES + o.loadoutColors[l.co] : null, activity: 'Toutes activités', mode: 'pve', notes: '', manquants: 0,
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
    return {materiaux: materiaux(b, o), pseudo: b.pseudo, majA: b.majA, gardeEnMemoire: b.garde !== false, coffreLu: b.coffreLu, inconnus: b.inconnus || 0, collections: exotiques(b, o), coffre: Number.isInteger(b.occupe) ? {occupe: b.occupe, max: o.coffreMax} : null, armorStats: o.armorStats, loadouts, items,
      characters: b.persos.map(p => ({...p, courrier: Number.isInteger(p.courrier) ? {occupe: p.courrier, max: o.courrierMax} : null, embleme: p.embleme ? BASE + p.embleme : null}))};
  }
  /** Hash à donner à evaluer() de app/rolls/verdict.js : attributs actifs et options, versions améliorées ramenées à la version normale. */
  const attributsPourVerdict = arme => [...new Set([...arme.plugs, ...arme.options].filter(p => p.kind === 'perk').flatMap(p => [p.hash, p.base]))];
  suivre().catch(() => {});
  /** Pour synchro.js : adresse du serveur et clé d'accès au casier du compte, prolongée si besoin. null sans connexion durable. */
  let cleDemandee = false;
  async function accesSynchro() {
    await pret; if (!relais || !prolongeable()) return null;
    const bonne = j => j?.synchro && +j.synchro.split('.')[1] > Date.now() + 30000 ? {adresse: relais.replace(/\/$/, '') + '/synchro', cle: j.synchro, id: j.synchro.split('.')[0]} : null;
    const j = lireLS(K.jeton); if (bonne(j)) return bonne(j);
    if (jeton() && cleDemandee) return null; cleDemandee = true; // connexion d'avant la synchronisation : une seule prolongation anticipée par page
    return bonne(await jetonFrais(j.valeur));
  }
  return {accesSynchro, pret, statut, adresses, config, reglerConfig, connexion, retour, deconnexion, toutEffacer, actualiser, lire, attributsPourVerdict, suivre, peutEcrire, ecriture, deplacer, lirePublic, lireActivites, lireMarchands, identites, chasses, Erreur};
})();
/* Pastille d'état et annonce des nouveaux objets, sur toutes les pages qui chargent ce fichier. */
for (const f of ['suivi.js?v=caf1299d', 'synchro.js?v=8dfb251f']) document.head.append(Object.assign(document.createElement('script'), {src: new URL(f, document.currentScript.src).href}));
