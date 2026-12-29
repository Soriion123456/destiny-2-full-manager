// Règles des notes et du verdict. Sans interface, pour pouvoir servir aux builds et aux loadouts.
const VERDICT = {garder: 'À garder', correct: 'Correct', demanteler: 'À démanteler'};
const POINTS = {S: 5, A: 4, B: 3, C: 2, D: 1, F: 0}, LETTRES = 'FDCBAS';

/** Note d'un perk sur une arme précise. col : 't1' ou 't2'. h : clé de data.perks. */
function noterAttribut(w, col, h, perks) {
  const i = w.reco[col].indexOf(h);
  if (i === 0) return {note: 'S', raison: 'premier choix'};
  if (i > 0) return {note: 'A', raison: 'conseillé'};
  const r = w.rolls.filter(r => r[col].includes(h));
  if (r.some(r => r.rank === 'god')) return w.reco[col].length ? {note: 'B', raison: 'bon dans certains combos'} : {note: 'A', raison: 'conseillé'};
  if ((w.combos || []).some(c => c.vid && c[col === 't1' ? 'a' : 'b'] === h)) return {note: 'B', raison: 'bon dans certains combos'};
  if (r.length) return {note: 'C', raison: 'second choix'};
  // pas conseillé sur cette arme : sa valeur générale, plafonnée à C
  const t = perks[h]?.tier;
  return {note: {S: 'C', A: 'C', B: 'C', C: 'D', F: 'F'}[t] || 'D', raison: 'pas conseillé ici'};
}

/** Note sur 100 d'un exemplaire. L'avis fixe la tranche (75 à 100, 40 à 74, 0 à 39). Dans la tranche : les deux perks comptent pour 60 %, la force de l'arme pour 25 %, canon et chargeur pour 15 %. */
function sur100(w, p, verdict, owned) {
  const force = (POINTS[w.notes.meta] ?? POINTS[w.notes.categorie] ?? 2) / 5;
  const connus = ['b', 'm'].filter(k => w.reco[k].length && w.pool[k].some(h => owned.includes(h)));
  const petits = connus.length ? connus.filter(k => w.reco[k].some(h => owned.includes(h))).length / connus.length : null;
  const perks = verdict === 'garder' ? p - 4 : verdict === 'correct' ? Math.min(1, (p - 2) / 2) : p / 2;
  // canon et chargeur inconnus : on ne les compte pas
  const x = petits === null ? (.6 * perks + .25 * force) / .85 : .6 * perks + .25 * force + .15 * petits;
  const [bas, haut] = {garder: [75, 100], correct: [40, 74], demanteler: [0, 39]}[verdict];
  return Math.round(bas + (haut - bas) * Math.max(0, Math.min(1, x)));
}

/** weapon : entrée de rolls.json. owned : hash des perks présents. perks : data.perks. Renvoie null si aucun perk n'est reconnu. */
function evaluer(w, owned, perks) {
  const have = [...new Set(owned)].filter(h => perks[h] && 'effet' in perks[h] && perks[h].effet !== null);
  const orig = new Set(w.pool.o), cols = {t1: [], t2: []}, reste = [];
  for (const h of have) {
    if (orig.has(h)) continue;
    const a = w.pool.t1.includes(h), b = w.pool.t2.includes(h);
    if (a) cols.t1.push(h);
    if (b) cols.t2.push(h);
    if (!a && !b && perks[h].tier) reste.push(h); // autre version de l'arme
  }
  for (const h of reste) (cols.t1.length ? cols.t2.length ? null : cols.t2 : cols.t1)?.push(h);
  if (!cols.t1.length && !cols.t2.length) return null;
  const choix = {};
  for (const k of ['t1', 't2']) choix[k] = cols[k].map(h => ({h, ...noterAttribut(w, k, h, perks)})).sort((a, b) => POINTS[b.note] - POINTS[a.note])[0] || null;
  const combos = w.rolls.map(r => ({roll: r, a: r.t1.filter(h => cols.t1.includes(h)), b: r.t2.filter(h => cols.t2.includes(h))})).filter(c => c.a.length && c.b.length);
  const combo = combos.find(c => c.roll.rank === 'god') || combos[0] || null;
  // combo complet présent sur l'exemplaire, avec son explication ; ceux cités en vidéo comptent comme recommandés
  const l = (w.combos || []).filter(c => cols.t1.includes(c.a) && cols.t2.includes(c.b)), fiche = l.find(c => c.top) || l.find(c => c.vid) || l[0] || null;
  const complet = !!(choix.t1 && choix.t2);
  let p = ((choix.t1 ? POINTS[choix.t1.note] : 0) + (choix.t2 ? POINTS[choix.t2.note] : 0)) / 2;
  if (combo?.roll.rank === 'god' || l.some(c => c.vid)) p = Math.max(p, 4);
  // roll conseillé par d'autres sources récentes : au moins Bon, Excellent si deux sources ou plus. Ancien god roll : jamais à démanteler
  const dans = c => cols.t1.includes(c[0]) && cols.t2.includes(c[1]), cite = (w.cites || []).find(dans), ancien = p < 2 && (w.anciens || []).some(dans);
  if (cite) p = Math.max(p, cite[2].length > 1 ? 4.5 : 4);
  if (ancien && !cite) p = 2;
  const note = p >= 4.5 ? 'S' : LETTRES[Math.floor(p)];
  const cat = w.notes.categorie, faible = cat === 'D' || cat === 'F';
  let verdict = 'SA'.includes(note) ? 'garder' : 'BC'.includes(note) ? 'correct' : 'demanteler';
  if (verdict === 'garder' && faible) verdict = 'correct';
  /* Niveau affiché, de 4 (Excellent) à 1 (Faible). Il juge le roll seul : la force de l'arme a sa propre note */
  const niveau = p >= 4.5 || l.some(c => c.n) ? 4 : p >= 4 ? 3 : p >= 2 ? 2 : 1;
  return {niveau, verdict, note, points: p, score: sur100(w, p, verdict, owned), choix, combo, usages: [...new Set(combos.map(c => c.roll.use))], faible, complet, fiche, cite: cite || null, ancien: ancien && !cite};
}

/** Lecture d'un CSV (guillemets, virgules et retours à la ligne compris). */
function lireCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  const head = rows.shift() || [];
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}

const cle = s => s.toLowerCase().replace(/\*$/, '').replace(/^enhanced | enhanced$/g, '').replace(/ \((adept|harrowed|timelost|expert|tourmenté|temps perdu)\)$/, '').replace(/[’]/g, "'").trim();

/** Retrouve l'arme de la liste : par hash, sinon par nom (autre version). */
function chercheur(data) {
  const parHash = new Map(), parNom = new Map(), noms = new Map(), alias = new Map();
  for (const w of data.weapons) { w.hashes.forEach(h => parHash.set(h, w)); for (const n of [w.name.en, w.name.fr]) if (n && !parNom.has(cle(n))) parNom.set(cle(n), w); }
  for (const [h, p] of Object.entries(data.perks)) {
    p.hashes.forEach(x => alias.set(x, +h));
    for (const n of [p.name.en, p.name.fr]) { const k = cle(n); if (!noms.has(k)) noms.set(k, []); noms.get(k).push(+h); }
  }
  return {
    arme: h => parHash.get(+h) || null,
    attribut: n => noms.get(cle(n)) || [],
    canon: h => alias.get(+h),
    classee: (h, nom) => parHash.has(+h) || parNom.has(cle(nom || '')),
    noter(hash, nom, owned) {
      const exact = parHash.get(hash), w = exact || parNom.get(cle(nom || '')); if (!w) return null;
      const o = [...new Set(owned.map(h => alias.get(+h) ?? +h))], res = evaluer(w, o, data.perks);
      return res && {weapon: w, owned: o, res, autreVersion: !exact};
    },
  };
}

/** Parmi plusieurs exemplaires de la même arme, marque le meilleur. */
function classer(items) {
  const g = new Map();
  for (const x of items) { const k = x.weapon.hashes[0]; if (!g.has(k)) g.set(k, []); g.get(k).push(x); }
  for (const l of g.values()) { const m = Math.max(...l.map(x => x.res.score)); for (const x of l) { x.exemplaires = l.length; x.meilleur = l.length > 1 && x.res.score === m; } }
  return items;
}

/** Évalue les armes du compte Bungie. items : c.items de D2Compte.lire(). attributs : D2Compte.attributsPourVerdict. */
function evaluerCompte(items, data, attributs) {
  const c = chercheur(data), armes = items.filter(i => ['kinetic', 'energy', 'power'].includes(i.slot));
  const out = {items: [], absentes: [], sansAvis: [], exotiques: 0, total: armes.length};
  for (const i of armes) {
    if (i.exotic) { out.exotiques++; continue; }
    const owned = [...attributs(i), ...[...i.plugs, ...i.options].flatMap(p => c.attribut(p.name.en))].filter(Boolean);
    const n = c.noter(i.hash, i.name.en, owned);
    if (!n) { out.absentes.push(i.name.fr || i.name.en); out.sansAvis.push({hash: i.hash, nom: i.name.fr || i.name.en, classee: c.classee(i.hash, i.name.en), location: i.location, characterId: i.characterId}); continue; }
    out.items.push({...n, id: i.instanceId, power: i.power, location: i.location, characterId: i.characterId, locked: i.locked});
  }
  classer(out.items); return out;
}

/** Évalue l'export « armes » de DIM. */
function evaluerExport(text, data) {
  const rows = lireCsv(text);
  if (!rows.length || !('Hash' in rows[0]) || !('Perks 0' in rows[0])) return {erreur: 'format'};
  const c = chercheur(data);
  const items = [], absentes = [], sansAvis = []; let exotiques = 0, connus = 0;
  for (const r of rows) {
    if (/^exoti/i.test(r.Rarity)) { exotiques++; continue; }
    const owned = Object.keys(r).filter(k => /^Perks \d+$/.test(k)).flatMap(k => c.attribut(r[k]));
    const hash = +String(r.Hash).replace(/\D/g, ''), n = c.noter(hash, r.Name, owned);
    connus += owned.length;
    if (!n) { absentes.push(r.Name); sansAvis.push({hash, nom: r.Name, classee: c.classee(hash, r.Name)}); continue; }
    items.push({...n, id: String(r.Id).replace(/\D/g, ''), power: r.Power});
  }
  if (rows.length > exotiques && !connus) return {erreur: 'langue'};
  return {items: classer(items), absentes, sansAvis, exotiques, total: rows.length};
}
if (typeof module !== 'undefined') module.exports = {evaluer, sur100, noterAttribut, evaluerExport, evaluerCompte, chercheur, lireCsv, VERDICT};
