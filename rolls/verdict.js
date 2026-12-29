// Règles du verdict. Sans interface, pour pouvoir servir aux builds et aux loadouts.
const VERDICT = {garder: 'À garder', correct: 'Correct', demanteler: 'À démanteler'};

/** weapon : entrée de rolls.json. owned : liste des hash d'attributs présents sur l'exemplaire. */
function evaluer(weapon, owned, mode = 'pve') {
  const have = new Set(owned.map(Number));
  const rolls = weapon.rolls.filter(r => r.mode === mode);
  if (!rolls.length) return null;
  const complets = [], partiels = new Set();
  for (const r of rolls) {
    const a = r.t1.filter(h => have.has(h)), b = r.t2.filter(h => have.has(h));
    a.concat(b).forEach(h => partiels.add(h));
    if (a.length && b.length) complets.push({roll: r, a, b});
  }
  const top = complets.filter(c => c.roll.rank === 'god');
  const verdict = top.length ? 'garder' : complets.length || partiels.size ? 'correct' : 'demanteler';
  return {verdict, complets: top.length ? top : complets, partiels: [...partiels], secondChoix: !top.length && complets.length > 0};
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

const cle = s => s.toLowerCase().replace(/\*$/, '').replace(/^enhanced | enhanced$/g, '').replace(/[’]/g, "'").trim();

/** Retrouve l'arme de la liste : par hash, sinon par nom (autre version). */
function chercheur(data) {
  const parHash = new Map(), parNom = new Map(), noms = new Map();
  for (const w of data.weapons) { w.hashes.forEach(h => parHash.set(h, w)); for (const n of [w.name.en, w.name.fr]) if (n) parNom.set(cle(n), w); }
  for (const [h, p] of Object.entries(data.perks)) for (const n of [p.name.en, p.name.fr]) if (n) {
    const k = cle(n); if (!noms.has(k)) noms.set(k, []); noms.get(k).push(+h);
  }
  return {
    attribut: n => noms.get(cle(n)) || [],
    /** null = sans avis : arme inconnue, ou autre version sans aucun attribut de la liste. */
    noter(hash, nom, owned) {
      const exact = parHash.get(hash), w = exact || parNom.get(cle(nom || ''));
      if (!w) return null;
      const res = evaluer(w, owned);
      if (!res || (!exact && w.autresVersions && res.verdict === 'demanteler')) return null;
      return {weapon: w, owned, res, autreVersion: !exact};
    },
  };
}

/** Évalue les armes du compte Bungie. items : c.items de D2Compte.lire(). attributs : D2Compte.attributsPourVerdict. */
function evaluerCompte(items, data, attributs) {
  const c = chercheur(data), armes = items.filter(i => ['kinetic', 'energy', 'power'].includes(i.slot));
  const out = {items: [], absentes: [], exotiques: 0, total: armes.length};
  for (const i of armes) {
    if (i.exotic) { out.exotiques++; continue; }
    const owned = [...new Set([...attributs(i), ...[...i.plugs, ...i.options].flatMap(p => c.attribut(p.name.en))])];
    const n = c.noter(i.hash, i.name.en, owned);
    if (!n) { out.absentes.push(i.name.fr || i.name.en); continue; }
    out.items.push({...n, id: i.instanceId, power: i.power, icon: i.icon, location: i.location, characterId: i.characterId, locked: i.locked});
  }
  return out;
}

/** Évalue l'export « armes » de DIM. */
function evaluerExport(text, data) {
  const rows = lireCsv(text);
  if (!rows.length || !('Hash' in rows[0]) || !('Perks 0' in rows[0])) return {erreur: 'format'};
  const c = chercheur(data);
  const items = [], absentes = []; let exotiques = 0, connus = 0;
  for (const r of rows) {
    if (/^exoti/i.test(r.Rarity)) { exotiques++; continue; }
    const owned = Object.keys(r).filter(k => /^Perks \d+$/.test(k)).flatMap(k => c.attribut(r[k]));
    const n = c.noter(+String(r.Hash).replace(/\D/g, ''), r.Name, owned);
    connus += owned.length;
    if (!n) { absentes.push(r.Name); continue; }
    items.push({...n, id: String(r.Id).replace(/\D/g, ''), power: r.Power});
  }
  if (rows.length > exotiques && !connus) return {erreur: 'langue'};
  return {items, absentes, exotiques, total: rows.length};
}
if (typeof module !== 'undefined') module.exports = {evaluer, evaluerExport, evaluerCompte, lireCsv, VERDICT};
