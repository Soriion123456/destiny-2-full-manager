/* Liste « À chercher » : armes et rolls que le joueur veut. Sans interface. Rangée dans le navigateur, clé d2fm.cherche.
   Entrée : {h: hash de l'arme, r: [perk 1, perk 2] ou null (n'importe quel bon roll), d: date}. */
const D2Cherche = (() => {
  const CLE = 'd2fm.cherche', meme = (a, b) => a.h === b.h && String(a.r || '') === String(b.r || '');
  const lire = () => { try { const l = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(l) ? l.filter(e => e && e.h) : []; } catch { return []; } };
  const ecrire = l => { try { localStorage.setItem(CLE, JSON.stringify(l)); return true; } catch { return false; } };
  const a = e => lire().some(x => meme(x, e));
  /** Ajoute, ou retire si l'entrée y est déjà. Rend true si elle y est après. */
  function basculer(e) { const l = lire(), y = l.some(x => meme(x, e)); ecrire(y ? l.filter(x => !meme(x, e)) : [{h: e.h, r: e.r || null, d: Date.now()}, ...l]); return !y; }
  /** x : exemplaire noté (evaluerCompte). Est-ce ce que l'entrée demande ? */
  const trouve = (e, x) => x.weapon.hashes.includes(e.h) && (e.r ? e.r.every(h => x.owned.includes(h)) : (x.res.brut || x.res.niveau) >= 4);
  /** Fichier de liste de souhaits pour DIM. arme(h) rend l'arme de rolls.json ou null */
  function pourDim(l, arme) {
    return ['title:Catalyst', 'description:Rolls à chercher, choisis dans Catalyst', ...l.flatMap(e => { const w = arme(e.h); return w ? ['', '// ' + w.name.en, ...w.hashes.flatMap(h => (e.r ? [e.r] : [...(w.combos || []).filter(c => c.top || c.n).map(c => [c.a, c.b]), ...(w.cites || []).map(c => c.slice(0, 2))]).map(r => `dimwishlist:item=${h}&perks=${r.join(',')}`))] : []; })].join('\n') + '\n';
  }
  return {CLE, lire, a, basculer, trouve, pourDim};
})();
if (typeof module !== 'undefined') module.exports = D2Cherche;
