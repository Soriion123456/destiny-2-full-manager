/* Choix conseillés pour une case d'un loadout, sans interface. Tout vient des builds de joueurs de app/builds/builds.json :
   on compte dans combien de builds proches un choix revient. Aucune note, aucun avis de l'appli.
   Ce que l'appli a complété elle-même dans un build (texte `suppose`) n'est jamais compté. */
window.D2Conseiller = (() => {
  const ARMES = ['kinetic', 'energy', 'power'], CAP = ['melee', 'grenade', 'classAbility', 'jump'];
  const LOADOUT = /^Doctrine, [^:]*mods[^:]* : c'est (le loadout partagé par le créateur|ce que le créateur (écrit|explique)|la fiche du créateur)/;
  const nom = o => o?.name?.fr || '', net = t => String(t || '').replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'");
  const memo = new WeakMap();
  /* Ce qu'un build ne permet pas d'affirmer : des cases entières, et des objets nommés. Dans le doute, on écarte */
  function reserves(b) {
    if (memo.has(b)) return memo.get(b);
    const T = net((b.suppose || []).join(' ')), partage = LOADOUT.test(T), cases = new Set();
    const reste = T.split(/(?<=\.)\s+/).filter(p => !LOADOUT.test(p) && !(/^(La vidéo|L'auteur) donne /.test(p) && !/mon choix/.test(p))).join(' ');
    const si = (re, ...k) => { if (re.test(reste)) k.forEach(x => cases.add(x)); };
    si(/artéfact[^.]*(de moi|mon choix|choisi|libres)|(de moi|mon choix|choisi)[^.]*artéfact|perks de/i, 'artifact'); si(/plastron|résistances? .*au choix/i, 'mods.chest');
    if (!partage) {
      si(/\bsuper\b/i, 'super'); si(/compétences|Le reste est mon choix/i, 'super', ...CAP); si(/mêlée/i, 'melee'); si(/grenade/i, 'grenade'); si(/barricade|faille|esquive/i, 'classAbility');
      si(/aspects/i, 'aspects'); si(/fragments/i, 'fragments'); si(/\barmes?\b|Le reste est mon choix/i, 'weapons');
      si(/\bmods?\b|torse|\bbras\b|jambes|résistance|siphon|absolution|Le reste est mon choix/i, 'mods'); si(/aspect Empreinte/i, 'aspects');
      if (!T) cases.add('jump');
    }
    const r = {cases, reste}; memo.set(b, r); return r;
  }
  /** Ce qu'un build met dans la case `p` et que sa source affirme : liste d'objets, ou null si la case n'est pas sûre */
  function contenu(l, p, jeu) {
    const [a, k] = p.split('.'), {cases, reste} = reserves(l.build), s = l.subclass; let v;
    if (cases.has(a === 'art' ? 'artifact' : a) || cases.has(`${a}.${k}`)) return null;
    if (a === 'super' || CAP.includes(a)) v = [s[a]];
    else if (a === 'aspects' || a === 'fragments') v = s[a];
    else if (a === 'weapons') v = [l.dorigine?.weapons?.[k] || l.weapons[k]];
    else if (a === 'armor') v = [l.dorigine?.armor?.[k] || l.armor[k]];
    else if (a === 'mods') v = (l.mods[k] || []).filter(o => jeu.mods[k].includes(String(o.hash)) || jeu.mods[k].includes(+o.hash)); // les mods de stats sont remplis par l'appli
    else if (a === 'artifact') v = [l.artifact?.item];
    else if (a === 'art') v = l.artifact?.perks || [];
    v = (v || []).filter(o => o && !(nom(o) && reste.includes(net(nom(o)))));
    /* Case d'arme ou d'armure laissée libre par le joueur : le build compte dans le total */
    return v.length || a === 'weapons' || a === 'armor' ? v : null;
  }
  const a = (l, h) => [...Object.values(l.weapons), ...Object.values(l.armor)].some(o => o?.hash === h);
  /** ctx = {builds, jeu, exo(o), nom(hash), classe, element, sets(l, slot)}. Rend [{nom, hash, n, sur, avec, sources}], le plus fréquent d'abord. */
  function pour(l, p, ctx) {
    const [g, k] = p.split('.'), meme = ctx.builds.filter(b => b.classType === l.classType && b.id !== l.id), el = meme.filter(b => b.subclass.element === l.subclass.element);
    const doctrine = !['weapons', 'armor', 'mods'].includes(g), lire = b => g === 'set' ? ctx.sets(b, k) : contenu(b, p, ctx.jeu);
    const groupes = [], avec = (o, f, min, part, poids) => { const x = f.map(b => [b, lire(b)]).filter(q => q[1]); if (x.length) groupes.push({o, x, min, part, poids}); };
    const exos = [...Object.entries(l.armor), ...Object.entries(l.weapons)].filter(([s, o]) => ctx.exo(o) && !(s === k && (g === 'armor' || g === 'weapons'))).map(([, o]) => o);
    for (const o of exos) { let f = el.filter(b => a(b, o.hash)); if (!f.length && !doctrine) f = meme.filter(b => a(b, o.hash)); avec(`avec ${ctx.nom(o)}`, f, 1, 0, ARMES.some(s => l.weapons[s] === o) ? 4 : 6); }
    const i = g === 'aspects' ? +k : -1, asp = l.subclass.aspects.filter((o, n) => o && n !== i);
    if (asp.length) avec(`avec ${asp.map(ctx.nom).join(' et ')}`, el.filter(b => asp.every(o => b.subclass.aspects.some(q => q.hash === o.hash))), 2, doctrine || g === 'mods' ? .3 : .15, 3);
    avec(`en ${ctx.classe} ${ctx.element}`, el, 3, doctrine || g === 'mods' ? .25 : .15, 2);
    const par = new Map();
    for (const q of groupes) for (const [b, v] of q.x) for (const [cle, o] of new Map(v.map(o => [net(nom(o)) || o.hash, o]))) {
      const e = par.get(cle) || par.set(cle, {nom: nom(o), hash: o.hash, n: new Map()}).get(cle); (e.n.get(q) || e.n.set(q, []).get(q)).push(b);
    }
    const fort = groupes.find(q => q.poids === 6 && q.x.length >= 3), out = [];
    for (const e of par.values()) {
      const ok = groupes.filter(q => { const n = e.n.get(q)?.length || 0; return n >= q.min && n / q.x.length >= q.part; });
      if (!ok.length || (fort && !e.n.get(fort))) continue; // les builds de ton exotique ne le prennent jamais : on ne le conseille pas
      const part = q => (e.n.get(q)?.length || 0) / (q.x.length + 1), dit = ok.find(q => part(q) >= .3) || ok.reduce((x, y) => part(y) > part(x) ? y : x);
      out.push({nom: e.nom, hash: e.hash, n: e.n.get(dit).length, sur: dit.x.length, avec: dit.o, sources: [...new Set(e.n.get(dit).map(b => (b.build.sources?.[0]?.nom || '').replace(/^Vidéo de /, '').split(',')[0]).filter(Boolean))], points: groupes.reduce((n, q) => n + q.poids * part(q), 0)});
    }
    return out.sort((x, y) => y.points - x.points || y.n - x.n || x.nom.localeCompare(y.nom, 'fr'));
  }
  const phrase = r => (r.sur === 1 ? `Dans le seul build ${r.avec}` : r.n === r.sur ? `Dans les ${r.n} builds ${r.avec}` : `${r.n} build${r.n > 1 ? 's' : ''} sur ${r.sur} ${r.avec}`) + (r.sources.length ? ` · ${r.sources.slice(0, 2).join(', ')}${r.sources.length > 2 ? '…' : ''}` : '');
  return {pour, phrase, contenu, reserves};
})();
