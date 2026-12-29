/* Synchronisation entre appareils : loadouts de la page Loadouts et liste « À chercher ». Chargé par bungie.js. Mode d'emploi : README.md.
   Une copie vit sur le serveur, rangée par compte Bungie. Chaque appareil fusionne élément par élément : le plus récent gagne, une suppression ne compte que si elle est vraie. */
window.D2Synchro = (() => {
  const C = window.D2Compte, L = 'd2fm.loadouts', R = 'd2fm.cherche', E = 'd2fm.synchro', VIEUX = 200 * 86400000;
  const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const brut = () => (localStorage.getItem(L) || '') + '\n' + (localStorage.getItem(R) || '');
  const etat = () => lire(E) || {}, noter = x => { const e = {...etat(), ...x}; try { localStorage.setItem(E, JSON.stringify(e)); } catch {} window.dispatchEvent(new CustomEvent('d2synchro:etat', {detail: e})); };
  const cleR = e => e.h + '|' + (e.r || []).join(',');
  /** Copie de ce navigateur, sous la forme {loadouts: {id: [date, loadout ou null]}, cherche: {clé: [date, entrée ou null]}} ; null = supprimé. `base` = clés présentes à la dernière synchronisation. */
  function local(base) {
    const l = lire(L) || {}, r = lire(R), t = Date.now(), d = {loadouts: {}, cherche: {}}, items = l.items || {};
    for (const [id, x] of Object.entries(items)) if (x) d.loadouts[id] = [base.finL?.includes(id) ? t : +x.updatedAt || 1, x]; // supprimé puis remis : compte comme nouveau
    for (const id of l.gone || []) if (!items[id] && base.loadouts?.includes(id)) d.loadouts[id] = [t, null]; // supprimé ici, sur demande
    for (const e of Array.isArray(r) ? r : []) if (e?.h) { const k = cleR(e); d.cherche[k] = [+e.d || 1, e]; }
    for (const k of base.cherche || []) if (!d.cherche[k]) d.cherche[k] = [t, null];
    return d;
  }
  function fusion(a, b) {
    const m = {};
    for (const c of ['loadouts', 'cherche']) {
      m[c] = {...a?.[c]};
      for (const [k, x] of Object.entries(b?.[c] || {})) { const y = m[c][k]; if (!y || x[0] > y[0] || (x[0] === y[0] && x[1] && !y[1])) m[c][k] = x; }
      for (const [k, x] of Object.entries(m[c])) if (!x[1] && x[0] < Date.now() - VIEUX) delete m[c][k];
    }
    return m;
  }
  const vivants = o => Object.keys(o).filter(k => o[k][1]).sort(), stable = o => JSON.stringify(['loadouts', 'cherche'].map(c => Object.keys(o?.[c] || {}).sort().map(k => [k, o[c][k][0], !!o[c][k][1]])));
  /** Écrit le résultat ici si quelque chose a changé, et prévient la page. */
  function appliquer(m) {
    const l = lire(L) || {}, items = {}, cles = [];
    for (const [k, x] of Object.entries(m.loadouts)) if (x[1]) items[k] = x[1].updatedAt === x[0] ? x[1] : {...x[1], updatedAt: x[0]};
    const morts = Object.keys(m.loadouts).filter(k => !m.loadouts[k][1]), trie = o => JSON.stringify(Object.keys(o || {}).sort().map(k => [k, o[k]]));
    const ecrire = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); cles.push(k); };
    if (trie(items) !== trie(l.items)) ecrire(L, {...l, items, dirty: (l.dirty || []).filter(k => items[k]), gone: [...new Set([...(l.gone || []), ...morts])].filter(k => !items[k])});
    const r = Object.values(m.cherche).filter(x => x[1]).map(x => x[1]).sort((a, b) => (b.d || 0) - (a.d || 0)), ici = lire(R) || [];
    if (JSON.stringify(r.map(cleR).sort()) !== JSON.stringify(ici.map(cleR).sort())) ecrire(R, r);
    if (!cles.length) return;
    window.dispatchEvent(new CustomEvent('d2synchro:maj', {detail: {cles}}));
    for (const key of cles) window.dispatchEvent(new StorageEvent('storage', {key, newValue: localStorage.getItem(key)}));
  }
  const demande = async (a, methode, corps) => {
    const r = await fetch(a.adresse, {method: methode, cache: 'no-store', headers: {Authorization: 'Bearer ' + a.cle, ...(corps && {'Content-Type': 'application/json'})}, body: corps && JSON.stringify(corps)});
    let d = null; try { d = await r.json(); } catch {}
    if (r.status === 413) throw Object.assign(Error('Tes loadouts prennent trop de place pour la synchronisation. Supprimes-en quelques-uns.'), {code: 'gros'});
    if (!d || (!r.ok && r.status !== 409)) throw Object.assign(Error('La synchronisation ne répond pas. Tes loadouts restent sur cet appareil.'), {code: 'serveur'});
    return d;
  };
  let dernier = null, faitA = 0, pause = 0, cours = null;
  async function tour(force) {
    const e = etat(); if (e.actif === false && !force) return;
    const a = await C.accesSynchro(); if (!a) return;
    if (e.id && e.id !== a.id && e.actif && !force) return noter({autre: true});
    const base = e.id === a.id ? e.base || {} : {};
    let s = await demande(a, 'GET');
    if (!e.actif && !force) { if (!s.donnees) { faitA = Date.now(); dernier = brut(); return; } } // jamais activée sur ce compte : rien n'est envoyé
    if (e.actif && !force && !s.donnees && base.loadouts) { noter({actif: false, base: {}, faitA: 0}); return; } // effacée depuis un autre appareil : on s'arrête, tout reste ici
    for (let n = 0; n < 4; n++) {
      if (etat().actif === false && !force) return; // arrêtée pendant la lecture
      const m = fusion(s.donnees, local(base));
      if (!s.donnees || stable(m) !== stable(s.donnees)) { const r = await demande(a, 'PUT', {v: s.v, donnees: m}); if (!r.ok) { s = r; continue; } }
      const apres = fusion(m, local(base)); // ce qui a bougé pendant l'envoi reste, et partira au tour suivant
      appliquer(apres); const b = {loadouts: vivants(apres.loadouts), cherche: vivants(apres.cherche), finL: Object.keys(apres.loadouts).filter(k => !apres.loadouts[k][1])};
      dernier = stable(apres) === stable(m) ? brut() : null; faitA = Date.now(); pause = 0;
      return noter({actif: true, id: a.id, base: b, faitA, erreur: '', autre: false});
    }
    throw Object.assign(Error('Un autre appareil enregistre en même temps. Nouvel essai dans un instant.'), {code: 'occupe'});
  }
  /** Un tour à la fois, tous onglets confondus. */
  function lancer(force) {
    if (cours) return force ? cours.then(() => lancer(force)) : cours;
    const f = () => tour(force);
    cours = (navigator.locks ? navigator.locks.request('d2fm.synchro', f) : f()).catch(x => { pause = Date.now() + (x.code === 'occupe' ? 5000 : 60000); if (etat().actif) noter({erreur: x.code ? x.message : 'La synchronisation ne répond pas. Tes loadouts restent sur cet appareil.'}); if (force) throw x; }).finally(() => { cours = null; });
    return cours;
  }
  const verifier = () => {
    if (document.hidden || cours || Date.now() < pause) return; const e = etat();
    if (e.actif && !e.autre ? brut() !== dernier || Date.now() - faitA > 60000 : e.actif !== false && Date.now() - faitA > 600000) lancer();
  };
  const activer = async () => { await lancer(true); };
  const arreter = () => noter({actif: false, erreur: ''});
  /** Efface la copie du serveur. Les loadouts restent sur les appareils. */
  async function effacer() {
    noter({actif: false}); if (cours) await cours.catch(() => {});
    const a = await C.accesSynchro(); if (!a) throw Error('Reconnecte-toi à Bungie pour effacer ta copie.');
    await demande(a, 'DELETE'); noter({actif: false, base: {}, faitA: 0, erreur: ''});
  }
  if (C.statut().enLigne) {
    C.pret.then(verifier); setInterval(verifier, 3000);
    window.addEventListener('focus', () => { if (Date.now() - faitA > 5000) { faitA = 0; verifier(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (etat().actif && !etat().autre && brut() !== dernier) lancer(); } else if (Date.now() - faitA > 5000) { faitA = 0; verifier(); } });
  }
  return {etat, activer, arreter, effacer, lancer, _: {local, fusion, stable}};
})();
