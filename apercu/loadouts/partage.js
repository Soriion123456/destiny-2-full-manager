/* Loadouts dans un lien : #p=CODE. Sert à partager, à passer d'un appareil à l'autre et aux autres pages (optimiseur d'armures).
   D2Partage.lien(loadout ou liste, {garde, equiper}) -> adresse complète. garde : garde les exemplaires précis (instanceId).
   Un loadout est au format commun (classType, name, subclass, weapons, armor, mods, stats, artifact) ; toute partie peut manquer. */
window.D2Partage = (() => {
  const ARMES = ['kinetic', 'energy', 'power'], ARMURE = ['helmet', 'arms', 'chest', 'legs', 'classItem'], STATS = ['weapons', 'health', 'class', 'grenade', 'super', 'melee'], CAP = ['super', 'classAbility', 'jump', 'melee', 'grenade'];
  const h = o => +o?.hash || 0, hs = a => (a || []).map(h).filter(Boolean), bout = a => { a = [...a]; while (a.length && !a[a.length - 1]) a.pop(); return a; };
  const objet = (x, i, noms) => x ? {hash: x, name: {fr: noms?.[x] || null, en: null}, ...(i ? {instanceId: String(i)} : {})} : null;
  function reduire(l, garde) {
    const s = l.subclass || {}, noms = {}, tout = [...ARMES.map(k => l.weapons?.[k]), ...ARMURE.map(k => l.armor?.[k])];
    for (const o of tout) if (h(o) && o.name?.fr) noms[h(o)] = o.name.fr;
    const r = {n: String(l.name || '').slice(0, 60), c: l.classType, e: s.element, d: bout(CAP.map(k => h(s[k]))), a: hs(s.aspects), f: hs(s.fragments), o: bout(tout.map(h)), m: ARMURE.map(k => hs(l.mods?.[k])), s: bout(STATS.map(k => l.stats?.[k] ?? 0)), t: bout([h(l.artifact?.item), ...(l.artifact?.perks || []).map(h)]), x: noms};
    if (l.activity && l.activity !== 'Toutes activités') r.v = l.activity;
    if (garde) { r.i = bout(tout.map(o => o?.instanceId || 0)); if (l.notes) r.z = l.notes; }
    for (const k in r) if (Array.isArray(r[k]) && !r[k].flat().length) delete r[k];
    return r;
  }
  function etendre(r) {
    const o = (r.o || []).map((x, i) => objet(x, r.i?.[i], r.x)), nu = x => objet(x, 0, r.x);
    return {name: String(r.n || 'Loadout partagé').slice(0, 60), classType: r.c, activity: r.v, notes: r.z,
      subclass: {element: r.e, aspects: (r.a || []).map(nu), fragments: (r.f || []).map(nu), ...Object.fromEntries(CAP.map((k, i) => [k, nu(r.d?.[i])]))},
      weapons: Object.fromEntries(ARMES.map((k, i) => [k, o[i] || null])), armor: Object.fromEntries(ARMURE.map((k, i) => [k, o[i + 3] || null])),
      mods: Object.fromEntries(ARMURE.map((k, i) => [k, (r.m?.[i] || []).map(nu)])), stats: Object.fromEntries(STATS.map((k, i) => [k, r.s?.[i] || null])), artifact: {item: nu(r.t?.[0]), perks: Array.from({length: 7}, (_, i) => nu(r.t?.[i + 1]))}};
  }
  function coder(l, {garde = false} = {}) {
    const t = new TextEncoder().encode(JSON.stringify([1, ...(Array.isArray(l) ? l : [l]).map(x => reduire(x, garde))])); let b = ''; for (const c of t) b += String.fromCharCode(c);
    return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /** Liste de loadouts, ou null si le texte n'est pas lisible */
  function decoder(code) {
    try {
      const b = atob(String(code).replace(/-/g, '+').replace(/_/g, '/')), [v, ...l] = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
      return v === 1 && l.length && l.length <= 200 && l.every(x => x && typeof x === 'object') ? l.map(etendre) : null;
    } catch { return null; }
  }
  const ICI = document.currentScript.src, SITE = 'https://soriion123456.github.io/destiny-2-full-manager/loadouts/';
  const base = () => /^https?:/.test(ICI) && !/claude/.test(location.hostname) ? new URL('.', ICI).href : SITE;
  const lien = (l, {garde = false, equiper = false} = {}) => base() + '#p=' + coder(l, {garde}) + (equiper ? '&equiper' : '');
  return {coder, decoder, lien};
})();
