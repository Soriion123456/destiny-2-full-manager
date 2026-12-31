/* Page Inventaire : personnages et coffre côte à côte. Les déplacements sont faits par D2Compte.deplacer, les notes par rolls/fiche-roll.js. */
{
const $ = i => document.getElementById(i), esc = D2.esc, C = window.D2Compte;
const ARMES = [['kinetic', 'Arme cinétique'], ['energy', 'Arme énergétique'], ['power', 'Arme lourde']];
const ARMURE = [['helmet', 'Casque'], ['arms', 'Gantelets'], ['chest', 'Torse'], ['legs', 'Jambes'], ['classItem', 'Objet de classe']];
const SECTIONS = [['armes', 'Armes', ARMES], ['armure', 'Armure', ARMURE]], RANGES = 9;
const estArme = i => ARMES.some(a => a[0] === i.slot), nom = i => i.name.fr || i.name.en;
const fold = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
const COFFRE = '<i class="nv nv-inventaire"></i>', LOCK = '<span class="v"><svg viewBox="0 0 16 16"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7Zm2 0h4V5a2 2 0 0 0-4 0Z"/></svg></span>';
const CLE = 'd2fm.inventaire', garde = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })();
const reglages = {tri: 'note', plies: [], affiche: 'liste', section: 'armes', ...garde}, sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch {} };
let compte = null, R = null, notes = null, empreinte = '', textes = new Map(), vue = 0, choisi = null, tire = null, enCours = new Map(), attente = false, coche = null, lot = null, montres = [];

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
const FILTRES = ['note', 'type', 'element', 'quoi'], val = k => $(k).value;
const total = i => Object.values(i.statsBase || i.stats || {}).reduce((a, b) => a + b, 0), cleNom = i => fold(i.name.en || i.name.fr);
const QUOI = {
  double: i => estArme(i) && doubles().get(cleNom(i)) > 1, exo: i => i.exotic, t5: i => i.gearTier >= 5, craft: i => i.crafted,
  lock: i => i.locked, libre: i => !i.locked, loadout: i => !!loadoutsDe(i).length};
let compteNoms = null, parLoadout = null;
const doubles = () => { if (!compteNoms) { compteNoms = new Map(); for (const i of compte.items) if (estArme(i)) compteNoms.set(cleNom(i), (compteNoms.get(cleNom(i)) || 0) + 1); } return compteNoms; };
/* Loadouts du jeu qui contiennent cet objet précis */
function loadoutsDe(i) {
  if (!parLoadout) { parLoadout = new Map(); for (const l of compte.loadouts || []) if (!l.vide) for (const o of [...Object.values(l.weapons || {}), ...Object.values(l.armor || {})]) if (o?.instanceId) parLoadout.set(o.instanceId, [...(parLoadout.get(o.instanceId) || []), l.name]); }
  return parLoadout.get(i.instanceId) || [];
}
/* « revolver solaire -exotique » : tous les mots, sauf ceux précédés d'un tiret */
const filtre = () => {
  const mots = fold($('q').value).split(/\s+/).filter(m => m && m !== '-'), n = val('note'), t = val('type'), e = val('element'), q = QUOI[val('quoi')];
  return mots.length || n || t || e || q ? i => mots.every(m => m[0] === '-' ? !texte(i).includes(m.slice(1)) : texte(i).includes(m)) && (!n || (estArme(i) && niveau(i) === +n))
    && (!t || (t[0] === 'c' ? !estArme(i) && i.classType === +t[1] : i.type === t.slice(2))) && (!e || (estArme(i) && i.element === e)) && (!q || q(i)) : null; };
const parNom = (a, b) => nom(a).localeCompare(nom(b), 'fr'), force = (a, b) => (b.power || 0) - (a.power || 0) || (b.gearTier || 0) - (a.gearTier || 0);
const TRIS = {
  /* Bungie numérote les objets dans l'ordre où ils sont obtenus */
  recent: (a, b) => { const x = BigInt(a.instanceId), y = BigInt(b.instanceId); return x < y ? 1 : x > y ? -1 : 0; },
  stats: (a, b) => estArme(a) ? TRIS.note(a, b) : total(b) - total(a) || force(a, b),
  note: (a, b) => niveau(b) - niveau(a) || (notes?.par.get(b.instanceId)?.res.score || 0) - (notes?.par.get(a.instanceId)?.res.score || 0) || (estArme(a) ? 0 : (b.gearTier || 0) - (a.gearTier || 0)) || force(a, b) || parNom(a, b),
  power: (a, b) => force(a, b) || parNom(a, b), nom: (a, b) => parNom(a, b) || force(a, b),
  type: (a, b) => (estArme(a) ? String(a.type).localeCompare(String(b.type), 'fr') : a.classType - b.classType) || niveau(b) - niveau(a) || force(a, b)};

/* ---- Dessin ---- */
/* Une case : l'image, l'élément ou la classe dans un coin, puis la puissance sur un aplat à la couleur de la note (classes n1 à n4 de common/base.css) */
function tuile(i, f) {
  const n = niveau(i), st = reglages.tri === 'stats' && !estArme(i), p = st ? total(i) || '' : i.power ?? '', pris = coche?.has(i.instanceId);
  return `<button type="button" class="o case${i.exotic ? ' exo' : ''}${n ? ' n' + n : ''}${f && !f(i) ? ' non' : ''}${enCours.has(i.instanceId) ? ' cours' : ''}${pris ? ' pris' : ''}" data-id="${i.instanceId}" ${coche ? `aria-pressed="${pris}"` : ''} draggable="${peut() && !coche}" title="${esc(nom(i))}${n ? ` : ${D2.NIVEAUX[n]}` : ''}" aria-label="${esc(nom(i))}${n ? `, ${D2.NIVEAUX[n]}` : ''}${p ? `, ${st ? 'total des stats' : 'puissance'} ${p}` : ''}${i.locked ? ', lock' : ''}">${D2.icone(i.hash, 0, src(i))}${i.locked ? LOCK : ''}<span class="e">${estArme(i) ? D2.element(i.element) : i.classType < 3 ? D2.classe(i.classType) : ''}</span><span class="s">${p}</span></button>`;
}
/* Une ligne : l'icône, le nom, ce qu'il faut savoir, puis la note en mot. ou : dit aussi où est l'objet */
const nb = t => `<span class="nb">${t}</span>`, enListe = () => reglages.affiche !== 'grille';
const duo = i => { if (!notes) return ''; const c = notes?.par.get(i.instanceId)?.res.choix || {}; return ['t1', 't2'].map(k => R.data.perks[c[k]?.h]?.name).filter(Boolean).map(n => esc(n.fr || n.en)).join(', '); };
function ligne(i, {ou, court} = {}) {
  const arme = estArme(i), S = i.statsBase || i.stats || {}, pris = coche?.has(i.instanceId), pw = i.power ? nb(`Puissance ${i.power}`) : '';
  const hautes = Object.values(D2.STATS).map(([n, h]) => [n, S[h.slice(1)] ?? 0]).sort((a, b) => b[1] - a[1]).slice(0, 2).filter(x => x[1]);
  const infos = arme ? [court || ou ? '' : nb(esc(i.type)), pw] : [total(i) ? nb(`Total ${total(i)}`) : '', reglages.tri === 'power' || !total(i) ? pw : '', ...hautes.map(([n, v]) => nb(`${n} ${v}`))];
  return D2.ligneObjet({hash: i.hash, src: src(i), nom: nom(i), exo: i.exotic, niveau: arme && notes ? niveau(i) : null,
    sous: (arme ? D2.element(i.element) + ' ' : '') + infos.filter(Boolean).join(' · ') + (arme && duo(i) ? `<br>${duo(i)}` : '') + (ou ? `<br>${maj(lieu(i))}` : ''), coin: i.locked ? `<span title="Lock">${LOCK}</span>` : '',
    classe: 'o' + (enCours.has(i.instanceId) ? ' cours' : '') + (pris ? ' pris' : ''),
    attr: `data-id="${i.instanceId}" draggable="${peut() && !coche}"${coche ? ` aria-pressed="${pris}"` : ''}`});
}
/* Vue en liste : un seul endroit à la fois, les armes ou l'armure */
const ouverts = new Set();
function blocsListe(f) {
  const h = [], p = compte.characters[vue], ici = i => p ? i.characterId === p.id && i.location !== 'postmaster' : i.location === 'vault', bon = i => !f || f(i);
  const tous = compte.items.filter(i => ici(i) && bon(i)), nA = tous.filter(estArme).length, nB = tous.filter(i => ARMURE.some(a => a[0] === i.slot)).length;
  const sec = f && !(reglages.section === 'armure' ? nB : nA) && nA + nB ? (nA ? 'armes' : 'armure') : reglages.section, tri = TRIS[reglages.tri];
  montres = [];
  const poste = p ? compte.items.filter(i => i.location === 'postmaster' && i.characterId === p.id && [...ARMES, ...ARMURE].some(s => s[0] === i.slot) && bon(i)) : [];
  if (poste.length) h.push(`<section class="bloc poste"><div class="haut"><h2>Commis des postes</h2><span>${pluriel(poste.length, 'objet', 'objets')} à récupérer</span>${peut() && !coche ? `<button type="button" class="d-btn" data-poste="${p.id}" ${lot ? 'disabled' : ''}>Tout récupérer</button>` : ''}</div><div class="lignes">${poste.map(i => ligne(i)).join('')}</div></section>`);
  h.push(`<div class="parts" role="group" aria-label="Armes ou armure">${[['armes', 'Armes', nA], ['armure', 'Armure', nB]].map(([k, t, n]) => `<button type="button" data-section="${k}" aria-pressed="${sec === k}">${t} <small>${n}</small></button>`).join('')}</div>`);
  if (!(sec === 'armes' ? nA : nB)) h.push(`<p class="rien">${f ? `Rien ne correspond ${p ? `sur ton ${nomPerso(p)}` : 'au coffre'}. Les nombres en haut disent où chercher.` : 'Rien ici pour l’instant.'}</p>`);
  if (p) for (const [slot, t] of sec === 'armes' ? ARMES : ARMURE) {
    const l = tous.filter(i => i.slot === slot), e = l.find(i => i.location === 'equipped'), res = l.filter(i => i !== e).sort(tri); if (!l.length) continue;
    montres.push(...res.map(i => i.instanceId));
    h.push(`<section class="bloc emp vu" data-vers="${p.id}" data-col="${vue}"><h2>${t}</h2><div class="${e ? 'deux' : ''}">${e ? `<div><h3>Équipé</h3><div class="porte" data-equipe="${p.id}">${ligne(e)}</div></div>` : ''}<div><h3>En réserve <small>${res.length}${f ? '' : ` sur ${RANGES}`}</small></h3><div class="rang lignes">${res.map(i => ligne(i)).join('') || `<p class="rien">${f ? 'Rien d’autre ne correspond.' : 'Rien d’autre à cet emplacement.'}</p>`}</div></div></div></section>`);
  } else {
    const g = new Map(), cle = sec === 'armes' ? i => i.type : i => i.classType + i.slot;
    for (const i of tous) if (estArme(i) === (sec === 'armes') && i.slot !== 'subclass') g.set(cle(i), [...(g.get(cle(i)) || []), i]);
    const rang = i => i.classType * 10 + ARMURE.findIndex(a => a[0] === i.slot), groupes = [...g].sort(([a, x], [b, y]) => sec === 'armes' ? a.localeCompare(b, 'fr') : rang(x[0]) - rang(y[0]));
    const col = Math.max(1, Math.floor(($('grille').clientWidth + 10) / 390)), max = Math.max(3, col * (f ? 4 : 2));
    for (const [k, l] of groupes) {
      l.sort(tri); const ouvert = ouverts.has(k), m = ouvert || l.length <= max + 1 ? l : l.slice(0, max), i = l[0]; montres.push(...m.map(x => x.instanceId));
      const t = sec === 'armes' ? esc(k) : `${i.classType < 3 ? D2.classe(i.classType) : ''}${ARMURE.find(a => a[0] === i.slot)[1]}${i.classType < 3 ? ` de ${D2.CLASSES[i.classType]}`.replace(/ de (?=[AEIOUÉ])/, ' d’') : ''}`;
      h.push(`<section class="bloc"><div class="haut"><h2>${t}</h2><span>${l.length}</span></div><div class="lignes">${m.map(x => ligne(x, {court: true})).join('')}</div>${m.length < l.length || ouvert && l.length > max + 1 ? `<button type="button" class="d-btn voir" data-ouvre="${esc(k)}" aria-expanded="${ouvert}">${ouvert ? 'Réduire' : `Voir les ${l.length}`}</button>` : ''}</section>`);
    }
  }
  return h;
}
/* Ne remplace que les blocs qui changent : avec un coffre plein, tout redessiner se sent sur un téléphone.
   Qui modifie une case à la main appelle salir(), pour que le bloc soit refait au prochain dessin. */
let blocs = [];
const salir = n => { const g = $('grille'); while (n && n.parentNode !== g) n = n.parentNode; if (n) blocs[[...g.children].indexOf(n)] = null; };
function poser(h) {
  const g = $('grille'), l = [...g.children];
  if (l.length !== h.length || blocs.length !== h.length) g.innerHTML = h.join('');
  else h.forEach((t, k) => { if (t !== blocs[k]) l[k].outerHTML = t; });
  blocs = h;
}
/* Vue en grille, façon DIM : tout côte à côte */
function blocsGrille(f, P, dernier, vu, cible) {
  const h = []; // un texte par bloc de la grille
  h.push('<div class="tetes">' + P.map((p, k) => `<div class="nom${p.embleme ? ' em' : ''}" data-perso="${p.id}"${p.embleme ? ` style="background-image:url('${esc(p.embleme)}')"` : ''}>${D2.classe(p.classType)}${esc(D2.CLASSES[p.classType])}${tete(p.id) || `<span class="p">${p.light || ''}</span>`}</div>`).join('')
    + `<div class="nom">${COFFRE}Coffre${tete('coffre') || (compte.coffre?.max ? `<span class="p">${compte.coffre.occupe}<small> / ${compte.coffre.max}</small></span>` : '')}</div></div>`);
  montres = [];
  const poste = compte.items.filter(i => (!f || f(i)) && i.location === 'postmaster' && [...ARMES, ...ARMURE].some(s => s[0] === i.slot));
  if (poste.length) h.push(`<div class="sorte seul${poste.some(i => i.characterId === P[vue]?.id) ? ' vu' : ''}"><h3>Commis des postes : ${poste.length} objet${poste.length > 1 ? 's' : ''}</h3>${peut() && !coche ? `<button type="button" data-poste ${lot ? 'disabled' : ''}>Tout récupérer</button>` : ''}</div>`, ...P.map((p, k) => `<div class="perso${vu(k)}" data-col="${k}"><div class="rang">${poste.filter(i => i.characterId === p.id).map(i => tuile(i, f)).join('')}</div></div>`), `<div class="coffre${vu(dernier)}" data-col="${dernier}"></div>`);
  for (const [cle, titre, slots] of SECTIONS) {
    const plie = reglages.plies.includes(cle), utiles = f ? slots.filter(([s]) => compte.items.some(i => i.slot === s && i.location !== 'postmaster' && f(i))) : slots;
    if (!utiles.length) continue;
    h.push(`<h2 class="titre"><button type="button" data-plie="${cle}" aria-expanded="${!plie}">${titre}</button></h2>`); if (plie) continue;
    for (const [slot, t] of utiles) {
      const tout = compte.items.filter(i => i.slot === slot && i.location === 'vault'), l = (f ? tout.filter(f) : tout).sort(TRIS[reglages.tri]); montres.push(...l.map(i => i.instanceId));
      h.push(`<div class="sorte"><h3>${t}</h3></div>`,
        ...P.map((p, k) => { const e = compte.items.find(i => i.slot === slot && i.characterId === p.id && i.location === 'equipped');
          return `<div class="perso${vu(k)}" ${cible(p.id, k)}><div class="porte" data-equipe="${p.id}">${e ? tuile(e, f) : ''}</div><div class="rang">${ranges(slot, p.id).sort(TRIS[reglages.tri]).map(i => tuile(i, f)).join('')}</div></div>`; }),
        `<div class="coffre${vu(dernier)}" ${cible('coffre', dernier)}>${l.map(i => tuile(i)).join('')}</div>`);
    }
  }
  return h;
}
function dessine() {
  if (!compte) return;
  if (tire) { attente = true; return; } // pas de nouveau dessin pendant un glisser
  const actif = document.activeElement?.dataset?.id, f = filtre(), P = compte.characters, dernier = P.length;
  const vu = k => k === vue ? ' vu' : '', cible = (v, k) => `data-vers="${v}" data-col="${k}"`;
  const h = enListe() ? blocsListe(f) : blocsGrille(f, P, dernier, vu, cible);
  document.body.classList.toggle('liste', enListe()); $('grille').classList.toggle('en-liste', enListe());
  $('grille').style.setProperty('--cols', P.length); poser(h);
  const trouves = f ? compte.items.filter(i => i.slot !== 'subclass' && f(i)).length : 0, actifs = FILTRES.filter(k => k !== 'note' && val(k)).length;
  $('resultats').hidden = !f; $('resultats').innerHTML = f ? `<b>${trouves ? `${trouves} objet${trouves > 1 ? 's' : ''} trouvé${trouves > 1 ? 's' : ''}` : 'Aucun objet trouvé'}</b><button type="button" class="lien" data-efface>Effacer la recherche</button>` : '';
  $('plus-filtres').textContent = actifs ? `Filtres (${actifs})` : 'Filtres'; $('plus-filtres').classList.toggle('actif', !!actifs); barre(); choixNotes();
  $('vues').hidden = false; $('vues').innerHTML = [...P.map(p => [D2.classe(p.classType), nomPerso(p), i => i.characterId === p.id, p.id, p.embleme, p.light || '']), [COFFRE, 'Coffre', i => i.location === 'vault', 'coffre', '', compte.coffre?.max ? `${compte.coffre.occupe}<small> / ${compte.coffre.max}</small>` : '']].map(([ic, t, ici, id, em, info], k) => {
    const n = f ? compte.items.filter(i => ici(i) && i.slot !== 'subclass' && f(i)).length : 0;
    return `<button type="button" data-vue="${k}" data-vers="${id}" data-col="${k}" aria-pressed="${k === vue}"${em ? ` class="em" style="--em:url('${esc(em)}')"` : ''}>${ic}<b>${esc(t)}</b><span class="p">${f ? pluriel(n, 'trouvé', 'trouvés') : info}</span></button>`; }).join('');
  if (actif) document.querySelector(`.o[data-id="${actif}"]`)?.focus({preventScroll: true});
}
/* Les quatre notes : la légende des couleurs, et un filtre d'un clic */
function choixNotes() {
  const c = [0, 0, 0, 0, 0]; for (const i of compte.items) if (estArme(i)) c[niveau(i)]++;
  $('legende').innerHTML = [4, 3, 2, 1].map(n => `<button type="button" class="n${n}" data-note="${n}" aria-pressed="${val('note') === String(n)}">${D2.NIVEAUX[n]}<small>${notes ? c[n] : ''}</small></button>`).join('');
}
function bandeau() {
  const s = C.statut(), z = $('avis');
  if (!compte) { $('outils').hidden = $('legende').hidden = true; $('grille').innerHTML = '';
    z.innerHTML = s.enLigne ? `<div class="avis"><p>Relie ton compte Bungie pour voir tes personnages et ton coffre, et déplacer tes armes d’ici.</p><button type="button" class="d-btn go" data-connexion>Se connecter avec Bungie</button></div><ul class="apercu"><li><b>Tout voir d’un coup</b>Tes personnages et ton coffre côte à côte, avec des filtres.</li><li><b>Déplacer et équiper</b>D’un clic, un objet ou plusieurs à la fois.</li><li><b>Savoir ce que vaut ton roll</b>Une note claire sur chaque arme, d’Excellent à Faible.</li></ul>` : `<div class="avis"><p>Ton inventaire s’affiche sur le site en ligne, avec ton compte Bungie relié.</p><a class="d-btn go" href="https://soriion123456.github.io/destiny-2-full-manager/inventaire/">Ouvrir le site</a></div>`; return; }
  $('outils').hidden = $('legende').hidden = false; $('cocher').hidden = !peut(); types();
  const quand = new Date(compte.majA).toLocaleString('fr-FR', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
  z.innerHTML = !s.connecte ? `<div class="avis att"><p>Ta connexion Bungie a expiré. Tu vois ton inventaire du ${quand}. Reconnecte-toi pour déplacer tes objets.</p><button type="button" class="d-btn go" data-connexion>Se reconnecter</button></div>`
    : !peut() ? `<div class="avis att"><p>Bungie n’autorise pas encore Catalyst à déplacer tes objets. Reconnecte-toi pour donner cette autorisation.</p><button type="button" class="d-btn go" data-connexion>Se reconnecter</button></div>`
    : !compte.coffreLu ? `<div class="avis att"><p>Bungie n’a pas donné le contenu de ton coffre cette fois. Seuls tes personnages sont affichés.</p></div>` : '';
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
  const p = compte.characters.find(p => p.id === i.characterId && p.classType === i.classType) || compte.characters.find(p => p.classType === i.classType), porte = p && compte.items.find(x => x.slot === i.slot && x.characterId === p.id && x.location === 'equipped');
  const autre = porte && porte !== i && porte.statsBase && i.statsBase ? porte : null, S = i.statsBase || i.stats, v = (o, h) => o[h.slice(1)] ?? 0, mods = i.plugs.filter(p => p.kind === 'mod');
  const ecart = d => autre ? `<em class="${d > 0 ? 'plus' : d < 0 ? 'moins' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d ? Math.abs(d) : '='}</em>` : '';
  const l = S ? CLE_STAT.map(([n, h]) => `<li>${D2.icone(h, 26)}<span>${n}</span><i class="jauge"><i style="width:${Math.min(100, v(S, h) / 45 * 100)}%"></i></i><b>${v(S, h)}</b>${ecart(autre ? v(S, h) - v(autre.statsBase, h) : 0)}</li>`).join('') : '';
  return `${i.set ? `<p>Ensemble : ${esc(i.set)}</p>` : ''}${l ? `<h3>Ses stats${i.statsBase ? ', sans les mods' : ''}</h3><ul class="stats${autre ? ' avec' : ''}">${l}<li><span></span><span>Total</span><i></i><b>${total(i)}</b>${ecart(autre ? total(i) - total(autre) : 0)}</li></ul>${autre ? `<p class="info">Écart avec ${esc(nom(autre))}, équipé sur ton ${nomPerso(p)}.</p>` : ''}` : ''}${mods.length ? `<h3>Ses mods</h3><div class="icones">${mods.map(p => D2.slot({hash: p.hash, nom: p.name.fr, en: p.name.en, type: 'Mod d’armure', texte: '', src: src(p)}, 40)).join('')}</div>` : ''}`;
}
/* Les autres exemplaires de la même arme, du meilleur au moins bon */
function copies(i) {
  const l = compte.items.filter(x => x !== i && estArme(x) && cleNom(x) === cleNom(i)).sort(TRIS.note);
  return l.length ? `<h3>${l.length > 1 ? `Tes ${l.length} autres exemplaires` : 'Ton autre exemplaire'}</h3><div class="choix">${l.map(x => ligne(x, {ou: true})).join('')}</div>` : '';
}
function fiche(id) {
  const i = objet(id); if (!i) return; choisi = id;
  const infos = [estArme(i) ? `${D2.element(i.element)} ${esc(i.type)}` : esc(i.type), [i.power ? `Puissance ${i.power}` : '', i.gearTier ? `palier ${i.gearTier}` : '', i.crafted ? 'craftée' : ''].filter(Boolean).join(', ')].filter(Boolean).join('<br>');
  D2.panneau(`<div class="ou"><span class="d-slot ${i.exotic ? 'exo' : i.tier === 5 ? 'leg' : ''}">${D2.icone(i.hash, 64, src(i))}</span><p>${infos}<br>${maj(lieu(i))}</p>${peut() && i.location !== 'postmaster' ? `<button type="button" class="d-btn" data-lock>${i.locked ? 'Unlock' : 'Lock'}</button>` : ''}</div>${estArme(i) ? (notes ? notes.html(i) : '<p>Les notes n’ont pas pu être chargées. Recharge la page pour réessayer.</p>') + perks(i) + copies(i) : armure(i)}${loadoutsDe(i).length ? `<p class="info">Dans ${loadoutsDe(i).length > 1 ? 'tes loadouts' : 'ton loadout'} ${esc(loadoutsDe(i).join(', '))}.</p>` : ''}${actions(i)}`, nom(i));
  const v = document.querySelector('.d-pan .d-vue'), o = document.querySelector('.d-pan .ou'); if (v && o) { o.querySelector('.d-slot')?.remove(); v.after(o); }
}
const panneauOuvert = () => document.querySelector('.d-pan[open]'), fermer = () => { choisi = null; panneauOuvert()?.close(); };

/* ---- Actions ---- */
function dire(t, rate, garde) {
  const n = document.createElement('div'); n.className = rate ? 'rate' : ''; n.innerHTML = `<span>${esc(t)}</span><button type="button" aria-label="Fermer">×</button>`; $('fait').append(n);
  n.querySelector('button').onclick = () => n.remove(); while ($('fait').children.length > 4) ($('fait').querySelector(':scope>div:not(.attend)') || $('fait').firstChild).remove(); if (!rate && !garde) setTimeout(() => n.remove(), 5000); return n;
}
/* En activité, Bungie laisse transférer mais pas équiper. L'objet attend sur le personnage :
   la personne l'équipe dans le jeu, ou la page réessaie toutes les 20 s, 2 heures au plus. */
const enActivite = e => e.code === 'lieu' || /^Va en orbite/.test(e.message || ''), attentes = new Map();
function patiente(id, vers, exo) {
  const i = objet(id), n = nom(i), p = nomPerso(perso(vers)), cle = vers + i.slot;
  attentes.get(cle)?.();
  const z = dire(`${n} est sur ton ${p}. Tu es en activité : tu peux l’équiper dans le menu du jeu.${exo ? ` ${nom(exo)} est encore équipé, et le jeu n’accepte qu’une ${estArme(i) ? 'arme' : 'armure'} exotique à la fois.` : ''}`, false, true);
  const t = z.querySelector('span'), b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = 'Équiper dès l’orbite'; t.after(b); z.classList.add('attend');
  let minuteur = null, actif = false; const limite = Date.now() + 72e5;
  const stop = () => { actif = false; clearTimeout(minuteur); if (attentes.get(cle) === stop) attentes.delete(cle); z.remove(); };
  const fin = (m, rate) => { if (!actif) return; stop(); dire(m, rate, true); };
  const essai = async () => {
    if (!actif) return;
    const o = objet(id);
    if (!o || o.characterId !== vers || o.location === 'postmaster') return fin(`${n} n’est plus sur ton ${p}. J’ai arrêté d’attendre.`);
    if (o.location === 'equipped') return fin(`${n} est équipé sur ton ${p}.`);
    if (Date.now() > limite) return fin(`${n} n’est pas équipé. J’ai arrêté d’essayer après 2 heures.`, true);
    if (!lot && !enCours.size) try { await C.deplacer(id, vers, {equiper: true}); await relire(); dessine(); return fin(`${n} est équipé sur ton ${p}.${exo && objet(exo.instanceId)?.location !== 'equipped' ? ` ${nom(exo)} n’est plus équipé.` : ''}`); }
      catch (e) { if (!enActivite(e) && !['reseau', 'attente', 'maintenance'].includes(e.code)) { await relire(); dessine(); return fin(`${n} n’est pas équipé. ${e.message || 'Bungie a refusé.'}`, true); } }
    if (actif) minuteur = setTimeout(essai, 20000);
  };
  attentes.set(cle, stop); z.querySelector('button:last-child').onclick = stop;
  b.onclick = () => { actif = true; b.remove(); t.textContent = `${n} sera équipé sur ton ${p} dès que tu seras en orbite ou à la Tour. Garde cette page ouverte.`; essai(); };
}
/* Personnage plein : c'est la personne qui choisit ce qui part au coffre */
function libere(i, vers, equiper) {
  const p = perso(vers); choisi = null;
  const garde = x => x.locked || loadoutsDe(x).length, l = ranges(i.slot, vers).sort((a, b) => TRIS.note(b, a)), groupe = (t, g) => g.length ? `<h3>${t}</h3><div class="choix">${g.map(x => ligne(x)).join('')}</div>` : '';
  D2.panneau(`<p>Ton ${nomPerso(p)} porte déjà 10 objets à cet emplacement, le maximum du jeu. Choisis celui qui part au coffre pour laisser la place à <b>${esc(nom(i))}</b>.</p><div id="choix">${groupe('Libres', l.filter(x => !garde(x)))}${groupe('Lock ou dans un loadout', l.filter(garde))}</div>`, 'Faire de la place');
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
  /* Le jeu n'accepte qu'une arme et une armure exotiques : l'autre est retirée toute seule */
  const exo = equiper && i.exotic ? compte.items.find(x => x !== i && x.exotic && x.slot !== i.slot && estArme(x) === estArme(i) && x.characterId === vers && x.location === 'equipped' && x.slot !== 'subclass') : null;
  if (p) attentes.get(vers + i.slot)?.(); // un nouvel envoi remplace l'attente en cours
  enCours.set(id, vers); dessine();
  try {
    await C.deplacer(id, vers, {equiper: !!equiper});
    enCours.delete(id); await relire();
    const autre = avant.porte && avant.porte !== vers ? compte.items.find(x => x.slot === i.slot && x.characterId === avant.porte && x.location === 'equipped') : null;
    const retire = !!exo && objet(exo.instanceId)?.location !== 'equipped', relais = retire && compte.items.find(x => x.slot === exo.slot && x.characterId === vers && x.location === 'equipped');
    dire(`${n} est ${lieu(objet(id) || i)}.${autre ? ` Ton ${nomPerso(perso(avant.porte))} porte ${nom(autre)} à la place.` : ''}${retire ? ` ${nom(exo)} n’est plus équipé, car le jeu n’accepte qu’une ${estArme(i) ? 'arme' : 'armure'} exotique à la fois.${relais ? ` ${nom(relais)} prend sa place.` : ''}` : ''}`, false, retire); return true;
  } catch (e) {
    console.warn(e); enCours.delete(id); await relire();
    const o = objet(id), bouge = o && (o.location !== avant.lieu || o.characterId !== avant.qui);
    if (equiper && enActivite(e) && o?.characterId === vers && o.location === 'inventory') { patiente(id, vers, exo && objet(exo.instanceId)?.location === 'equipped' ? exo : null); return false; }
    dire(`${n} n’est pas ${vers === 'coffre' ? 'parti au coffre' : equiper ? `équipé sur ton ${nomPerso(p)}` : `arrivé sur ton ${nomPerso(p)}`}. ${e.message || 'Bungie a refusé.'}${bouge ? ` L’objet est ${lieu(o)} pour l’instant.` : ''}`, true);
    if (e.code === 'expire' || e.code === 'droits') bandeau(); return false;
  } finally { enCours.delete(id); dessine(); }
}
/* ---- Plusieurs objets à la fois ---- */
const tete = v => !coche ? '' : `<button type="button" class="tout" data-coche="${v}">Tout cocher</button>`;
const pluriel = (n, un, des) => n > 1 ? `${n} ${des}` : `${n} ${un}`;
function selection(oui) { coche = oui ? new Set() : null; document.body.classList.toggle('coche', !!coche); $('cocher').setAttribute('aria-pressed', !!coche); dessine(); }
function basculer(id) { if (!coche.delete(id)) coche.add(id); document.querySelectorAll(`.grille .o[data-id="${id}"]`).forEach(n => { n.classList.toggle('pris', coche.has(id)); n.setAttribute('aria-pressed', coche.has(id)); salir(n); }); barre(); }
/* « Tout cocher » ne prend que ce qui est affiché, jamais un objet équipé */
function cocherTout(v) {
  const f = filtre(), l = v === 'coffre' || enListe() ? montres : compte.items.filter(i => i.characterId === v && i.location === 'inventory' && i.slot !== 'subclass' && !reglages.plies.includes(estArme(i) ? 'armes' : 'armure') && (!f || f(i))).map(i => i.instanceId);
  const tous = l.length && l.every(id => coche.has(id)); l.forEach(id => tous ? coche.delete(id) : coche.add(id)); dessine();
}
function barre() {
  const z = $('barre'); z.hidden = !coche; if (!coche) return;
  for (const id of coche) if (!objet(id)) coche.delete(id);
  const n = coche.size, non = !n || lot || !peut() ? 'disabled' : '', ici = vue === compte.characters.length ? 'coffre' : compte.characters[vue].id;
  z.innerHTML = `<div class="compte"><b>${n ? pluriel(n, 'objet coché', 'objets cochés') : 'Coche des objets'}</b><button type="button" class="lien ici" data-coche="${ici}">Tout cocher</button><button type="button" class="lien" data-fini>Terminer</button></div><div class="ou-aller">${compte.characters.map(p => `<button type="button" data-lot="${p.id}" ${non}>${D2.classe(p.classType)}${esc(nomPerso(p))}</button>`).join('')}<button type="button" data-lot="coffre" ${non}>${COFFRE}Coffre</button><button type="button" data-lot="lock" ${non}>${LOCK}Lock</button></div>`;
}
const STOP = ['droits', 'expire', 'attente', 'maintenance', 'cle', 'origine', 'reseau', 'config'];
/* taches : [[id, vers]]. Un objet refusé reste où il est, et la raison est dite à la fin */
async function envoyerLot(taches, bilan, retour) {
  if (lot) return; if (!peut()) return dire('Reconnecte ton compte Bungie pour déplacer tes objets.', true);
  lot = {stop: false}; const faits = [], restes = new Map(), reste = (i, r) => restes.set(r, [...(restes.get(r) || []), nom(i)]); let arret = '';
  const t = dire('Préparation…', true, 1); t.className = ''; const b = t.querySelector('button'); b.textContent = 'Arrêter'; b.className = 'lien'; b.onclick = () => { lot.stop = true; b.disabled = true; };
  dessine();
  for (const [k, [id, vers]] of taches.entries()) {
    if (lot.stop) { arret = 'Arrêté à ta demande.'; break; }
    const i = objet(id); if (!i) continue; t.firstChild.textContent = `${k + 1} sur ${taches.length} : ${nom(i)}`;
    const de = i.location === 'vault' ? 'coffre' : i.location === 'inventory' ? i.characterId : null;
    if (vers === 'lock' ? i.locked : vers === de) continue;
    if (vers !== 'lock') {
      if (i.location === 'equipped') { reste(i, 'équipé sur un personnage'); continue; }
      if (vers !== 'coffre' && ranges(i.slot, vers).length >= RANGES) { reste(i, `plus de place sur ton ${nomPerso(perso(vers))}`); continue; }
      if (i.characterId && i.characterId !== vers && coffrePlein()) { reste(i, 'ton coffre est plein'); continue; }
    }
    enCours.set(id, vers);
    try { vers === 'lock' ? await C.ecriture.verrouiller({instanceId: id, characterId: i.characterId, etat: true}) : await C.deplacer(id, vers); await relire(); faits.push([id, de]); }
    catch (e) { console.warn(e); await relire(); reste(i, e.message || 'refusé par Bungie'); if (STOP.includes(e.code)) { arret = 'Arrêté : ' + (e.message || 'Bungie ne répond plus.'); restes.clear(); break; } }
    finally { enCours.delete(id); }
  }
  lot = null; t.remove(); const liste = l => l.slice(0, 3).join(', ') + (l.length > 3 ? ` et ${l.length - 3} de plus` : '');
  const m = dire([faits.length ? bilan(faits.length) : 'Rien n’a changé.', arret, ...[...restes].map(([r, l]) => `Pas bougé, ${r.replace(/\.$/, '')} : ${liste(l)}.`)].filter(Boolean).join(' '), !!(restes.size || arret), 1);
  const arriere = faits.filter(([, de]) => de); if (retour && arriere.length) { const a = document.createElement('button'); a.type = 'button'; a.className = 'lien'; a.textContent = 'Annuler'; a.onclick = () => { m.remove(); envoyerLot(arriere.reverse(), n => pluriel(n, 'objet remis à sa place.', 'objets remis à leur place.')); }; m.insertBefore(a, m.lastChild); setTimeout(() => m.remove(), 20000); } else if (!m.className) setTimeout(() => m.remove(), 6000);
  if (coche) faits.forEach(([id]) => coche.delete(id)); if (arret) bandeau(); dessine();
}
const lancerLot = v => envoyerLot([...coche].map(id => [id, v]), n => v === 'lock' ? `${pluriel(n, 'objet est', 'objets sont')} maintenant lock.` : `${pluriel(n, 'objet est', 'objets sont')} ${v === 'coffre' ? 'au coffre' : `sur ton ${nomPerso(perso(v))}`}.`, v !== 'lock');
const recupererTout = id => { const f = filtre(); envoyerLot(compte.items.filter(i => i.location === 'postmaster' && i.slot !== 'subclass' && (!id || i.characterId === id) && (!f || f(i))).map(i => [i.instanceId, i.characterId]), n => `${pluriel(n, 'objet récupéré', 'objets récupérés')} au Commis des postes.`); };
const coffrePlein = () => !!compte.coffre?.max && compte.coffre.occupe >= compte.coffre.max;
async function lock(b) {
  const i = objet(choisi); if (!i) return; const etat = !i.locked; b.disabled = true;
  try { await C.ecriture.verrouiller({instanceId: i.instanceId, characterId: i.characterId, etat}); await relire(); if (choisi) fiche(choisi); }
  catch (e) { b.disabled = false; dire(`${nom(i)} n’a pas changé. ${e.message || 'Bungie a refusé.'}`, true); fermer(); }
}

/* Seulement les types d'armes que la personne possède */
function types() {
  const l = [...new Set(compte.items.filter(estArme).map(i => i.type))].sort((a, b) => a.localeCompare(b, 'fr')), v = val('type'), h = `<option value="">Type : tous</option><optgroup label="Armes">${l.map(t => `<option value="a:${esc(t)}">${esc(t)}</option>`).join('')}</optgroup><optgroup label="Armures">${D2.CLASSES.map((c, k) => `<option value="c${k}">Armures de ${c}</option>`).join('')}</optgroup>`;
  if ($('type').dataset.l !== l.join()) { $('type').innerHTML = h; $('type').value = v; $('type').dataset.l = l.join(); }
}

/* ---- Compte ---- */
function recevoir(c) {
  compte = c; textes.clear(); compteNoms = parLoadout = null; vue = Math.min(vue, c.characters.length);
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
  if (d.id && !b.closest('#choix')) { if (b.closest('.grille') && peut() && (coche || e.shiftKey || e.ctrlKey || e.metaKey)) { if (!coche) selection(true); if (!lot) basculer(d.id); } else fiche(d.id); }
  else if (b.id === 'cocher') selection(!coche);
  else if (d.note) { $('note').value = val('note') === d.note ? '' : d.note; dessine(); document.querySelector(`[data-note="${d.note}"]`)?.focus(); }
  else if ('fini' in d) selection(false);
  else if (d.coche) cocherTout(d.coche);
  else if (d.lot) lancerLot(d.lot);
  else if ('poste' in d) recupererTout(d.poste);
  else if (d.section) { reglages.section = d.section; sauver(); dessine(); }
  else if (d.ouvre) { ouverts.has(d.ouvre) ? ouverts.delete(d.ouvre) : ouverts.add(d.ouvre); dessine(); if (!ouverts.has(d.ouvre)) document.querySelector(`[data-ouvre="${CSS.escape(d.ouvre)}"]`)?.scrollIntoView({block: 'center'}); }
  else if ('efface' in d) { $('q').value = ''; FILTRES.forEach(k => $(k).value = ''); dessine(); }
  else if (d.envoi && choisi) { const id = choisi; fermer(); envoyer(id, d.envoi, 'porter' in d); }
  else if ('lock' in d) lock(b);
  else if (d.plie) { const p = reglages.plies; reglages.plies = p.includes(d.plie) ? p.filter(x => x !== d.plie) : [...p, d.plie]; sauver(); dessine(); }
  else if (d.vue) { vue = +d.vue; dessine(); const y = $('grille').getBoundingClientRect().top + scrollY - $('vues').offsetHeight - 60; if (scrollY > y) scrollTo(0, Math.max(0, y)); }
  else if ('connexion' in d) { try { C.connexion(); } catch { location.href = '../compte/index.html'; } }
});
let frappe; $('q').addEventListener('input', () => { clearTimeout(frappe); frappe = setTimeout(dessine, 120); });
FILTRES.forEach(k => $(k).addEventListener('change', dessine));
$('plus-filtres').addEventListener('click', e => e.currentTarget.setAttribute('aria-expanded', document.body.classList.toggle('filtres'))); $('tri').value = reglages.tri in TRIS ? reglages.tri : (reglages.tri = 'note');
$('affiche').value = reglages.affiche; $('affiche').addEventListener('change', e => { reglages.affiche = e.target.value; sauver(); dessine(); });
$('tri').addEventListener('change', e => { reglages.tri = e.target.value; sauver(); dessine(); });
let taille, largeur = innerWidth; addEventListener('resize', () => { if (innerWidth === largeur) return; largeur = innerWidth; clearTimeout(taille); taille = setTimeout(dessine, 150); });
/* Glisser : sur la colonne pour envoyer, sur l'objet équipé pour équiper */
const zone = e => { const p = e.target.closest?.('.porte'), c = e.target.closest?.('[data-vers]'); if (!tire || !c) return null; const i = objet(tire), eq = p && i && portable(i, perso(p.dataset.equipe)) && c.querySelector('.o')?.closest('.porte') && objet(c.querySelector('.porte .o').dataset.id)?.slot === i.slot; return {vers: c.dataset.vers, equiper: !!eq, noeud: eq ? p : null, col: c.dataset.col}; };
let allume = '';
/* La marque ne change que si la cible change : le navigateur répète dragover sans arrêt */
function marque(z) { const k = z ? z.col + (z.noeud ? ' ' + [...document.querySelectorAll('.porte')].indexOf(z.noeud) : '') : ''; if (k === allume) return; allume = k;
  document.querySelectorAll('.sur').forEach(n => n.classList.remove('sur')); if (z) (z.noeud ? [z.noeud] : document.querySelectorAll(`[data-vers][data-col="${z.col}"]`)).forEach(n => n.classList.add('sur')); }
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && coche && !lot && !panneauOuvert()) selection(false);
});
document.addEventListener('dragstart', e => { const o = e.target.closest?.('.grille .o'); if (!o || !peut()) return; tire = o.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', nom(objet(tire))); const im = o.querySelector('d-ico'); e.dataTransfer.setDragImage(im, 30, 30); o.classList.add('part'); salir(o); D2.ferme(); });
/* dragenter aussi : lâcher juste en entrant sur une case, sans dragover entre les deux, était refusé */
const survol = e => { const z = zone(e); marque(z); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
document.addEventListener('dragenter', survol); document.addEventListener('dragover', survol);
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
