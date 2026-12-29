/* Page Inventaire : personnages et coffre côte à côte. Les déplacements sont faits par D2Compte.deplacer, les notes par rolls/fiche-roll.js. */
{
const $ = i => document.getElementById(i), esc = D2.esc, C = window.D2Compte;
const ARMES = [['kinetic', 'Arme cinétique'], ['energy', 'Arme énergétique'], ['power', 'Arme lourde']];
const ARMURE = [['helmet', 'Casque'], ['arms', 'Gantelets'], ['chest', 'Torse'], ['legs', 'Jambes'], ['classItem', 'Objet de classe']];
const SECTIONS = [['armes', 'Armes', ARMES], ['armure', 'Armure', ARMURE]], RANGES = 9, RANGEES = 3;
const estArme = i => ARMES.some(a => a[0] === i.slot), nom = i => i.name.fr || i.name.en;
const fold = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
const COFFRE = '<i class="nv nv-inventaire"></i>', LOCK = '<span class="v"><svg viewBox="0 0 16 16"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7Zm2 0h4V5a2 2 0 0 0-4 0Z"/></svg></span>';
const CLE = 'd2fm.inventaire', garde = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })();
const reglages = {tri: 'note', plies: [], ...garde}, sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch {} };
let compte = null, R = null, notes = null, empreinte = '', textes = new Map(), ouverts = new Set(), vue = 0, choisi = null, tire = null, enCours = new Map(), attente = false;

const perso = id => compte.characters.find(p => p.id === id);
/* Deux personnages de la même classe : on ajoute la puissance pour les distinguer */
const nomPerso = p => D2.CLASSES[p.classType] + (compte.characters.filter(x => x.classType === p.classType).length > 1 ? ' ' + p.light : '');
const lieu = i => i.location === 'vault' ? 'au coffre' : i.location === 'postmaster' ? `au Commis des postes de ton ${nomPerso(perso(i.characterId))}` : i.location === 'equipped' ? `équipé sur ton ${nomPerso(perso(i.characterId))}` : `sur ton ${nomPerso(perso(i.characterId))}`;
const maj = s => s[0].toUpperCase() + s.slice(1), objet = id => compte?.items.find(i => i.instanceId === id);
const niveau = i => estArme(i) && notes ? notes.niveau(i) : 0;
const peut = () => C.peutEcrire();
const portable = (i, p) => estArme(i) || i.classType === 3 || i.classType === p.classType;
const src = i => i.icon?.replace('https://www.bungie.net', '');
const ranges = (slot, id) => compte.items.filter(i => i.slot === slot && i.characterId === id && i.location === 'inventory');

/* ---- Recherche et tri ---- */
function texte(i) {
  if (!textes.has(i.instanceId)) textes.set(i.instanceId, fold([i.name.fr, i.name.en, i.type, estArme(i) ? D2.ELEMENTS[i.element] : D2.CLASSES[i.classType], i.set, i.exotic ? 'exotique' : '', i.locked ? 'lock' : '', ...[...i.plugs, ...i.options].filter(p => p.kind === 'perk').flatMap(p => [p.name.fr, p.name.en])].join(' | ')));
  return textes.get(i.instanceId);
}
const filtre = () => { const mots = fold($('q').value).split(/\s+/).filter(Boolean), n = $('note').value;
  return mots.length || n !== '' ? i => mots.every(m => texte(i).includes(m)) && (n === '' || (estArme(i) && niveau(i) === +n)) : null; };
const parNom = (a, b) => nom(a).localeCompare(nom(b), 'fr'), force = (a, b) => (b.power || 0) - (a.power || 0) || (b.gearTier || 0) - (a.gearTier || 0);
const TRIS = {
  note: (a, b) => niveau(b) - niveau(a) || (notes?.par.get(b.instanceId)?.res.score || 0) - (notes?.par.get(a.instanceId)?.res.score || 0) || (estArme(a) ? 0 : (b.gearTier || 0) - (a.gearTier || 0)) || force(a, b) || parNom(a, b),
  power: (a, b) => force(a, b) || parNom(a, b), nom: (a, b) => parNom(a, b) || force(a, b),
  type: (a, b) => (estArme(a) ? String(a.type).localeCompare(String(b.type), 'fr') : a.classType - b.classType) || niveau(b) - niveau(a) || force(a, b)};

/* ---- Dessin ---- */
const barres = n => `<span class="n n${n}">${[1, 2, 3, 4].map(k => `<i${k <= n ? ' class="on"' : ''}></i>`).join('')}</span>`;
function tuile(i, f) {
  const n = niveau(i), p = i.power ?? '';
  return `<button type="button" class="o ${i.exotic ? 'exo' : i.tier === 5 ? 'leg' : ''}${f && !f(i) ? ' non' : ''}${enCours.has(i.instanceId) ? ' cours' : ''}" data-id="${i.instanceId}" draggable="${peut()}" title="${esc(nom(i))}${n ? ` : ${D2.NIVEAUX[n]}` : ''}" aria-label="${esc(nom(i))}${n ? `, ${D2.NIVEAUX[n]}` : ''}${p ? `, puissance ${p}` : ''}${i.locked ? ', lock' : ''}">${D2.icone(i.hash, 0, src(i))}${i.locked ? LOCK : ''}<span class="s">${estArme(i) ? D2.element(i.element) : i.classType < 3 ? D2.classe(i.classType) : ''}${p}</span>${n ? barres(n) : ''}</button>`;
}
/* Nombre de cases sur trois rangées du coffre, la hauteur d'un personnage plein */
function parRangees() {
  const s = getComputedStyle(document.body), c = parseFloat(s.getPropertyValue('--case')), e = parseFloat(s.getPropertyValue('--pas')), g = $('grille'), n = compte.characters.length;
  const large = g.clientWidth - (matchMedia('(max-width:1180px)').matches ? 0 : n * (4 * c + 2 * e + 24 + 28));
  return Math.max(3, Math.floor((large + e) / (c + e))) * RANGEES;
}
function dessine() {
  if (!compte) return;
  if (tire) { attente = true; return; } // pas de nouveau dessin pendant un glisser
  const actif = document.activeElement?.dataset?.id, f = filtre(), P = compte.characters, max = parRangees(), dernier = P.length;
  const vu = k => k === vue ? ' vu' : '', cible = (v, k) => `data-vers="${v}" data-col="${k}"`;
  let h = '<div class="tetes">' + P.map((p, k) => `<div class="nom"${p.embleme ? ` style="background-image:linear-gradient(90deg,#0008,#0003),url('${esc(p.embleme)}')"` : ''}>${D2.classe(p.classType)}${esc(D2.CLASSES[p.classType])}<span class="p">${p.light || ''}</span></div>`).join('')
    + `<div class="nom">${COFFRE}Coffre${compte.coffre?.max ? `<span class="p">${compte.coffre.occupe}<small> / ${compte.coffre.max}</small></span>` : ''}</div></div>`;
  $('grille').classList.toggle('surcoffre', vue === dernier);
  const poste = compte.items.filter(i => i.location === 'postmaster' && [...ARMES, ...ARMURE].some(s => s[0] === i.slot));
  if (poste.length) h += `<div class="sorte seul${poste.some(i => i.characterId === P[vue]?.id) ? ' vu' : ''}"><h3>Commis des postes : ${poste.length} objet${poste.length > 1 ? 's' : ''} à récupérer</h3></div>` + P.map((p, k) => `<div class="perso${vu(k)}" data-col="${k}"><div class="rang">${poste.filter(i => i.characterId === p.id).map(i => tuile(i, f)).join('')}</div></div>`).join('') + `<div class="coffre${vu(dernier)}" data-col="${dernier}"></div>`;
  for (const [cle, titre, slots] of SECTIONS) {
    const plie = reglages.plies.includes(cle);
    h += `<h2 class="titre"><button type="button" data-plie="${cle}" aria-expanded="${!plie}">${titre}</button></h2>`; if (plie) continue;
    for (const [slot, t] of slots) {
      const tout = compte.items.filter(i => i.slot === slot && i.location === 'vault'), l = (f ? tout.filter(f) : tout).sort(TRIS[reglages.tri]), ouvert = ouverts.has(slot), montre = ouvert ? l : l.slice(0, max);
      h += `<div class="sorte"><h3>${t}</h3>${l.length > max ? `<button type="button" data-tout="${slot}">${ouvert ? 'Réduire le coffre' : `Voir les ${l.length} du coffre`}</button>` : ''}</div>`
        + P.map((p, k) => { const e = compte.items.find(i => i.slot === slot && i.characterId === p.id && i.location === 'equipped');
          return `<div class="perso${vu(k)}" ${cible(p.id, k)}><div class="porte" data-equipe="${p.id}">${e ? tuile(e, f) : ''}</div><div class="rang">${ranges(slot, p.id).sort(TRIS[reglages.tri]).map(i => tuile(i, f)).join('')}</div></div>`; }).join('')
        + `<div class="coffre${vu(dernier)}" ${cible('coffre', dernier)}>${montre.map(i => tuile(i)).join('')}</div>`;
    }
  }
  $('grille').style.setProperty('--n', P.length); $('grille').innerHTML = h;
  $('vues').hidden = false; $('vues').innerHTML = [...P.map(p => [D2.classe(p.classType), nomPerso(p), i => i.characterId === p.id]), [COFFRE, 'Coffre', i => i.location === 'vault']].map(([ic, t, ici], k) => `<button type="button" data-vue="${k}" aria-pressed="${k === vue}">${f ? `<span>${ic}${compte.items.filter(i => ici(i) && i.slot !== 'subclass' && f(i)).length}</span>` : ic}${esc(t)}</button>`).join('');
  if (actif) document.querySelector(`.o[data-id="${actif}"]`)?.focus({preventScroll: true});
}
function bandeau() {
  const s = C.statut(), z = $('avis');
  if (!compte) { $('outils').hidden = $('legende').hidden = true; $('grille').innerHTML = '';
    z.innerHTML = s.enLigne ? `<div class="avis"><p>Relie ton compte Bungie pour voir tes personnages et ton coffre, et déplacer tes armes d’ici.</p><button type="button" class="d-btn go" data-connexion>Se connecter avec Bungie</button></div>` : `<div class="avis"><p>Ton inventaire s’affiche sur le site en ligne, avec ton compte Bungie relié.</p><a class="d-btn go" href="https://soriion123456.github.io/destiny-2-full-manager/inventaire/">Ouvrir le site</a></div>`; return; }
  $('outils').hidden = $('legende').hidden = false;
  const quand = new Date(compte.majA).toLocaleString('fr-FR', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
  z.innerHTML = !s.connecte ? `<div class="avis att"><p>Ta connexion Bungie a expiré. Tu vois ton inventaire du ${quand}. Reconnecte-toi pour déplacer tes objets.</p><button type="button" class="d-btn go" data-connexion>Se reconnecter</button></div>`
    : !peut() ? `<div class="avis att"><p>Bungie n’autorise pas encore Catalyst à déplacer tes objets. Reconnecte-toi pour donner cette autorisation.</p><button type="button" class="d-btn go" data-connexion>Se reconnecter</button></div>`
    : !compte.coffreLu ? `<div class="avis att"><p>Bungie n’a pas donné le contenu de ton coffre cette fois. Seuls tes personnages sont affichés.</p></div>` : '';
  $('legende').innerHTML = '<span>Note du roll en PvE :</span>' + [4, 3, 2, 1].map(n => `<span>${barres(n)}${D2.NIVEAUX[n]}</span>`).join('') + `<a href="${esc(D2.lien('rolls') || '../rolls/index.html')}#tri">Faire le tri</a>`;
}

/* ---- Panneau d'un objet ---- */
const bouton = (i, v, ic, t, equiper) => { const p = v !== 'coffre' && perso(v), ici = v === 'coffre' ? i.location === 'vault' : i.characterId === v && (equiper ? i.location === 'equipped' : i.location === 'equipped' || i.location === 'inventory');
  return `<button type="button" data-envoi="${v}"${equiper ? ' data-porter' : ''} ${ici || !peut() || enCours.has(i.instanceId) || (equiper && !portable(i, p)) ? 'disabled' : ''}>${ic}${esc(t)}</button>`; };
const actions = i => { const b = eq => compte.characters.map(p => bouton(i, p.id, D2.classe(p.classType), nomPerso(p), eq)).join('');
  return `<div class="vers">${peut() ? '' : '<p>Reconnecte-toi pour déplacer cet objet.</p>'}<h3>Envoyer vers</h3><div>${b()}${bouton(i, 'coffre', COFFRE, 'Coffre')}</div><h3>Équiper sur</h3><div>${b(true)}</div></div>`; };
/* Tous les perks de l'exemplaire, canon et chargeur compris */
function perks(i) {
  const l = [...i.plugs, ...i.options].filter(p => p.kind === 'perk'), vus = new Set(), P = R?.data.perks || {};
  const u = l.filter(p => !vus.has(p.name.fr) && vus.add(p.name.fr)); if (!u.length) return '';
  return `<h3>Tout son roll</h3><div class="icones">${u.map(p => { const d = P[p.base] || P[p.hash]; return D2.slot({hash: p.hash, nom: p.name.fr, en: p.name.en, type: 'Perk', texte: d?.effet || d?.officiel || '', forme: 'nu', src: src(p)}, 40); }).join('')}</div>`;
}
const CLE_STAT = Object.values(D2.STATS);
function armure(i) {
  const s = i.stats ? CLE_STAT.map(([n, h]) => [n, h, i.stats[h.slice(1)] ?? 0]) : [], mods = i.plugs.filter(p => p.kind === 'mod');
  return `${i.set ? `<p>Ensemble : ${esc(i.set)}</p>` : ''}${s.length ? `<h3>Ses stats</h3><ul class="stats">${s.map(([n, h, v]) => `<li>${D2.icone(h, 26)}${n}<b>${v}</b></li>`).join('')}<li>Total<b>${s.reduce((t, x) => t + x[2], 0)}</b></li></ul>` : ''}${mods.length ? `<h3>Ses mods</h3><div class="icones">${mods.map(p => D2.slot({hash: p.hash, nom: p.name.fr, en: p.name.en, type: 'Mod d’armure', texte: '', src: src(p)}, 40)).join('')}</div>` : ''}`;
}
function fiche(id) {
  const i = objet(id); if (!i) return; choisi = id;
  const infos = [estArme(i) ? `${D2.element(i.element)} ${esc(i.type)}` : esc(i.type), [i.power ? `Puissance ${i.power}` : '', i.gearTier ? `palier ${i.gearTier}` : '', i.crafted ? 'craftée' : ''].filter(Boolean).join(', ')].filter(Boolean).join('<br>');
  D2.panneau(`<div class="ou"><span class="d-slot ${i.exotic ? 'exo' : i.tier === 5 ? 'leg' : ''}">${D2.icone(i.hash, 64, src(i))}</span><p>${infos}<br>${maj(lieu(i))}</p>${peut() && i.location !== 'postmaster' ? `<button type="button" class="d-btn" data-lock>${i.locked ? 'Unlock' : 'Lock'}</button>` : ''}</div>${estArme(i) ? (notes ? notes.html(i) : '<p>Les notes n’ont pas pu être chargées. Recharge la page pour réessayer.</p>') + perks(i) : armure(i)}${actions(i)}`, nom(i));
}
const panneauOuvert = () => document.querySelector('.d-pan[open]'), fermer = () => { choisi = null; panneauOuvert()?.close(); };

/* ---- Actions ---- */
function dire(t, rate) {
  const n = document.createElement('div'); n.className = rate ? 'rate' : ''; n.innerHTML = `<span>${esc(t)}</span><button type="button" aria-label="Fermer">×</button>`; $('fait').append(n);
  n.querySelector('button').onclick = () => n.remove(); while ($('fait').children.length > 4) $('fait').firstChild.remove(); if (!rate) setTimeout(() => n.remove(), 5000); return n;
}
/* Personnage plein : c'est la personne qui choisit ce qui part au coffre */
function libere(i, vers, equiper) {
  const p = perso(vers); choisi = null;
  D2.panneau(`<p>Ton ${nomPerso(p)} porte déjà 10 objets à cet emplacement, le maximum du jeu. Choisis celui qui part au coffre pour laisser la place à <b>${esc(nom(i))}</b>.</p><div class="choix" id="choix">${ranges(i.slot, vers).sort((a, b) => TRIS.note(b, a)).map(x => tuile(x)).join('')}</div>`, 'Faire de la place');
  $('choix').onclick = async e => { const b = e.target.closest('.o'); if (!b) return; e.stopPropagation(); fermer(); if (await envoyer(b.dataset.id, 'coffre')) envoyer(i.instanceId, vers, equiper); };
}
async function envoyer(id, vers, equiper) {
  const i = objet(id); if (!i || enCours.has(id)) return false;
  const ici = vers === 'coffre' ? i.location === 'vault' : i.characterId === vers && (i.location === 'equipped' || (i.location === 'inventory' && !equiper));
  if (ici) return true;
  if (!peut()) { dire('Reconnecte ton compte Bungie pour déplacer tes objets.', true); return false; }
  const p = vers !== 'coffre' && perso(vers), n = nom(i);
  if (equiper && !portable(i, p)) { dire(`${n} est réservé au ${D2.CLASSES[i.classType]}.`, true); return false; }
  if (p && (i.characterId !== vers || i.location === 'postmaster') && ranges(i.slot, vers).length >= RANGES) { if (i.characterId === vers || !coffrePlein()) { libere(i, vers, equiper); return false; } }
  if (i.characterId && i.characterId !== vers && coffrePlein()) { dire(`Ton coffre est plein (${compte.coffre.occupe} sur ${compte.coffre.max}), et tout déplacement passe par lui. Libère une place, puis réessaie.`, true); return false; }
  const avant = {porte: i.location === 'equipped' && i.characterId, lieu: i.location, qui: i.characterId};
  enCours.set(id, vers); dessine();
  try {
    await C.deplacer(id, vers, {equiper: !!equiper});
    enCours.delete(id); await relire();
    const autre = avant.porte && avant.porte !== vers ? compte.items.find(x => x.slot === i.slot && x.characterId === avant.porte && x.location === 'equipped') : null;
    dire(`${n} est ${lieu(objet(id) || i)}.${autre ? ` Ton ${nomPerso(perso(avant.porte))} porte ${nom(autre)} à la place.` : ''}`); return true;
  } catch (e) {
    console.warn(e); enCours.delete(id); await relire();
    const o = objet(id), bouge = o && (o.location !== avant.lieu || o.characterId !== avant.qui);
    dire(`${n} n’est pas ${vers === 'coffre' ? 'parti au coffre' : equiper ? `équipé sur ton ${nomPerso(p)}` : `arrivé sur ton ${nomPerso(p)}`}. ${e.message || 'Bungie a refusé.'}${bouge ? ` L’objet est ${lieu(o)} pour l’instant.` : ''}`, true);
    if (e.code === 'expire' || e.code === 'droits') bandeau(); return false;
  } finally { enCours.delete(id); dessine(); }
}
const coffrePlein = () => !!compte.coffre?.max && compte.coffre.occupe >= compte.coffre.max;
async function lock(b) {
  const i = objet(choisi); if (!i) return; const etat = !i.locked; b.disabled = true;
  try { await C.ecriture.verrouiller({instanceId: i.instanceId, characterId: i.characterId, etat}); await relire(); if (choisi) fiche(choisi); }
  catch (e) { b.disabled = false; dire(`${nom(i)} n’a pas changé. ${e.message || 'Bungie a refusé.'}`, true); fermer(); }
}

/* ---- Compte ---- */
function recevoir(c) {
  compte = c; textes.clear(); vue = Math.min(vue, c.characters.length);
  /* La note ne dépend que des perks : inutile de la recalculer quand un objet change seulement de place */
  const s = c.items.filter(estArme).map(i => i.instanceId + ':' + i.plugs.length + ':' + i.options.length).sort().join();
  if (R && s !== empreinte) { notes = R.noter(c); empreinte = s; }
}
const relire = async () => { const c = await C.lire(); if (c) recevoir(c); };
addEventListener('d2compte:maj', e => { recevoir(e.detail.compte); bandeau(); dessine(); if (choisi && panneauOuvert() && !document.querySelector('#d-bulle:not([hidden])')) { const h = panneauOuvert().scrollTop; objet(choisi) ? fiche(choisi) : fermer(); if (panneauOuvert()) panneauOuvert().scrollTop = h; } });
addEventListener('d2compte:etat', () => bandeau());

/* ---- Évènements ---- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.id && !b.closest('#choix')) fiche(d.id);
  else if (d.envoi && choisi) { const id = choisi; fermer(); envoyer(id, d.envoi, 'porter' in d); }
  else if ('lock' in d) lock(b);
  else if (d.tout) { ouverts.has(d.tout) ? ouverts.delete(d.tout) : ouverts.add(d.tout); dessine(); }
  else if (d.plie) { const p = reglages.plies; reglages.plies = p.includes(d.plie) ? p.filter(x => x !== d.plie) : [...p, d.plie]; sauver(); dessine(); }
  else if (d.vue) { vue = +d.vue; dessine(); }
  else if ('connexion' in d) { try { C.connexion(); } catch { location.href = '../compte/index.html'; } }
});
let frappe; $('q').addEventListener('input', () => { clearTimeout(frappe); frappe = setTimeout(dessine, 120); });
$('note').addEventListener('change', () => { $('plus-filtres').classList.toggle('actif', $('note').value !== ''); dessine(); });
$('plus-filtres').addEventListener('click', e => e.currentTarget.setAttribute('aria-expanded', document.body.classList.toggle('filtres'))); $('tri').value = reglages.tri in TRIS ? reglages.tri : (reglages.tri = 'note');
$('tri').addEventListener('change', e => { reglages.tri = e.target.value; sauver(); dessine(); });
let taille, largeur = innerWidth; addEventListener('resize', () => { if (innerWidth === largeur) return; largeur = innerWidth; clearTimeout(taille); taille = setTimeout(dessine, 150); });
/* Glisser : sur la colonne pour envoyer, sur l'objet équipé pour équiper */
const zone = e => { const p = e.target.closest?.('.porte'), c = e.target.closest?.('[data-vers]'); if (!tire || !c) return null; const i = objet(tire), eq = p && i && portable(i, perso(p.dataset.equipe)) && c.querySelector('.o')?.closest('.porte') && objet(c.querySelector('.porte .o').dataset.id)?.slot === i.slot; return {vers: c.dataset.vers, equiper: !!eq, noeud: eq ? p : null, col: c.dataset.col}; };
let allume = '';
/* La marque ne change que si la cible change : le navigateur répète dragover sans arrêt */
function marque(z) { const k = z ? z.col + (z.noeud ? ' ' + [...document.querySelectorAll('.porte')].indexOf(z.noeud) : '') : ''; if (k === allume) return; allume = k;
  document.querySelectorAll('.sur').forEach(n => n.classList.remove('sur')); if (z) (z.noeud ? [z.noeud] : document.querySelectorAll(`[data-vers][data-col="${z.col}"]`)).forEach(n => n.classList.add('sur')); }
document.addEventListener('dragstart', e => { const o = e.target.closest?.('.grille .o'); if (!o || !peut()) return; tire = o.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', nom(objet(tire))); const im = o.querySelector('d-ico'); e.dataTransfer.setDragImage(im, 30, 30); o.classList.add('part'); D2.ferme(); });
document.addEventListener('dragover', e => { const z = zone(e); marque(z); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
const finGlisser = () => { tire = null; marque(null); if (attente) attente = false; dessine(); };
document.addEventListener('drop', e => { const z = zone(e), id = tire; if (!z) return; e.preventDefault(); finGlisser(); envoyer(id, z.vers, z.equiper); });
document.addEventListener('dragend', () => { if (tire) finGlisser(); });

/* ---- Départ ---- */
(async () => {
  await C.pret; bandeau0(); await D2.pret;
  const c = await C.lire().catch(() => null);
  if (c) { recevoir(c); bandeau(); dessine(); } else bandeau();
  if (!c && C.statut().connecte) { $('avis').innerHTML = '<p>Lecture de ton compte…</p>'; C.actualiser().catch(e => { $('avis').innerHTML = `<div class="avis att"><p>${esc(e.message)}</p></div>`; }); }
  try { R = await D2Roll.charger(); if (compte) { recevoir(compte); dessine(); if (choisi) fiche(choisi); } } catch (e) { console.error(e); if (compte) dire('Les notes n’ont pas pu être chargées. Recharge la page pour réessayer.', true); }
})();
function bandeau0() { if (!C.statut().enLigne) bandeau(); }
}
