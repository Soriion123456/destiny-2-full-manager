/* Page Armures : choix à gauche, résultat à droite. Le calcul est dans calcul.js, lancé dans un worker. */
{
const $ = i => document.getElementById(i), esc = D2.esc, C = window.D2Compte, K = Calcul.CLES;
const HASH = [2996146975, 392767087, 1943323491, 1735777505, 144602215, 4244567218];
const SLOTS = ['helmet', 'arms', 'chest', 'legs', 'classItem'], NOMS = {helmet: 'Casque', arms: 'Gantelets', chest: 'Torse', legs: 'Jambes', classItem: 'Objet de classe'};
/* Maximums en PvE : shatteredvault.com (10/07/2026) et lightbearersaga.com (21/10/2026), d'accord entre eux */
const EFFETS = {
  weapons: ['Rechargement et maniement plus rapides, jusqu’à 15 % de dégâts en plus sur les ennemis normaux et majeurs (10 % avec une arme lourde).', 'Le même bonus s’applique aux boss, et les briques de munitions peuvent en contenir plus.'],
  health: ['Un orbe de puissance rend jusqu’à 70 points de vie. Tu trembles moins quand on te tire dessus.', 'Le bouclier revient jusqu’à 25 % plus vite, et gagne jusqu’à 20 points contre les ennemis du jeu.'],
  class: ['Ta compétence de classe revient plus vite.', 'L’utiliser donne un surbouclier, jusqu’à 40 points.'],
  grenade: ['Ta grenade revient plus vite.', 'Jusqu’à 65 % de dégâts de grenade en plus.'],
  super: ['Tes dégâts et tes bonus chargent plus vite ton Super.', 'Jusqu’à 45 % de dégâts de Super en plus.'],
  melee: ['Ta mêlée revient plus vite.', 'Jusqu’à 30 % de dégâts de mêlée en plus.']};
const ARTIFICE = [2322202118, 199176566, 539459624, 617569843, 3160845295, 2507624050];
const nomSt = i => D2.STATS[K[i]][0], icoSt = (i, t) => D2.icone(D2.STATS[K[i]][1], t), pl = (n, s) => n > 1 ? s + 's' : s;
const CLE = 'd2fm.armures', lireLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const memo = lireLS(CLE) || {};
let compte = null, J = null, B = null, classe = 0, E = null, R = null, ouvert = null, maxima = [], worker = null, tour = 0, empreinte = '', minut = 0, plusDe = 6, PIECES = null, AJ = null, GEN = null, ARCH = [];
const neuf = () => ({exo: null, copie: null, cibles: [0, 0, 0, 0, 0, 0], sets: [], build: null, taille: 10, maitre: true, frag: true});
const etat = c => { const x = {...neuf(), ...(memo[c] || {})}; if (!Array.isArray(x.cibles) || x.cibles.length !== 6) x.cibles = neuf().cibles; x.sets = Array.isArray(x.sets) ? x.sets : []; return x; };
const garder = () => { memo[classe] = E; ecrire(CLE, memo); ecrire('d2fm.classe', classe); };

/* ---- Données ---- */
const obj = h => J.objets[h], perso = () => compte.characters.find(p => p.classType === classe);
function preparer() {
  const st = {Weapons: 0, Health: 1, Class: 2, Grenade: 3, Super: 4, Melee: 5};
  AJ = new Map(); for (const h of J.ajustements) { const m = obj(h).en.match(/^\+(\w+) \/ -(\w+)$/); if (m) AJ.set(h, [st[m[1]], st[m[2]]]); }
  GEN = {10: [], 5: []}; for (const h of J.mods.general) { const s = Object.entries(obj(h).s || {}); if (s.length === 1 && GEN[s[0][1]]) GEN[s[0][1]][K.indexOf(s[0][0])] = h; }
  /* « Statistique principale : Super … secondaire : mêlée » : texte officiel de chaque archétype */
  const parNom = Object.fromEntries(J.stats.map(s => [s.name.toLowerCase(), K.indexOf(s.key)]));
  ARCH = J.archetypes.map(a => ({...a, st: [...a.d.matchAll(/Statistique (?:principale|secondaire)\s*:\s*([^\n]+)/g)].map(m => parNom[m[1].trim().toLowerCase()])})).filter(a => a.st.length === 2 && a.st.every(x => x >= 0));
}
const equilibre = () => J.ajustements.find(h => !AJ.has(h));
/* Armures que ce personnage peut porter tout de suite */
const prenables = () => { const p = perso(); return compte.items.filter(i => SLOTS.includes(i.slot) && (i.classType === classe || i.classType === 3) && !(i.characterId && i.characterId !== p.id && ['equipped', 'postmaster'].includes(i.location))); };
const build = () => E.build && B?.builds.find(b => b.id === E.build && b.classType === classe) || null;
/* Énergie prise par les mods de pièce du build, hors mod de stat */
const energieBuild = (b, s) => (b?.loadout.mods[s] || []).filter(o => !J.mods.general.includes(o.hash) && !J.ajustements.includes(o.hash)).reduce((n, o) => n + (obj(o.hash)?.cost || 0), 0);
function piece(i) {
  if (!i.statsBase) return null;
  const base = HASH.map(h => i.statsBase[h] || 0), zeros = base.filter(x => !x).length, arch = i.plugs.find(p => p.kind === 'archetype'), v3 = !!arch || zeros === 3;
  let ajout = 0;
  if (v3) { ajout = i.masterwork || E.maitre ? 5 : i.stats ? Math.max(0, Math.min(5, ...HASH.filter((h, k) => !base[k]).map(h => i.stats[h] || 0))) : 0; }
  else ajout = i.masterwork || E.maitre ? 2 : 0;
  const b = base.map(x => v3 ? x || ajout : x + ajout), a = i.ajustements;
  const t = !a ? null : a === 'tous' ? [0, 1, 2, 3, 4, 5] : [...new Set(a.map(h => AJ.get(h)?.[0]).filter(x => x !== undefined))];
  const cap = i.energie || (i.gearTier >= 5 ? 11 : 10), libre = cap - energieBuild(build(), i.slot), g = Math.min(E.taille, libre >= 3 ? 10 : libre >= 1 ? 5 : 0);
  return {id: i.instanceId, b, z: v3 ? base.reduce((n, x, k) => x ? n : n | 1 << k, 0) : 0, t: a?.length ? t : null, art: !!i.artifice, g, ex: i.exotic, set: i.set || null, v3, arch: arch?.name.fr, archHash: arch?.hash, fini: i.masterwork};
}
/* Bonus des fragments : ceux du build, sinon ceux portés. Deux fragments changent de stat selon la classe (règle de DIM) */
function fragments() {
  const b = build(), sc = compte.items.find(i => i.slot === 'subclass' && i.location === 'equipped' && i.characterId === perso().id);
  const l = b ? b.loadout.subclass.fragments : (sc?.plugs || []).filter(p => p.kind === 'fragment'), r = [0, 0, 0, 0, 0, 0], noms = [];
  for (const f of l) { const s = obj(f.hash)?.s; if (!s) continue; noms.push(obj(f.hash).fr); const cles = Object.keys(s); if (cles.length >= 3) r[[1, 0, 2][classe]] += s.class; else for (const k of cles) r[K.indexOf(k)] += s[k]; }
  return {r, noms, b};
}

/* ---- Calcul ---- */
function lancer(vite) { clearTimeout(minut); garder(); minut = setTimeout(calculer, vite ? 0 : 180); }
function calculer() {
  const n = ++tour; worker?.terminate(); worker = null; maxima = []; if (ouvert >= 0) ouvert = null; plusDe = 6;
  if (!E.cibles.some(x => x)) { R = null; dessineRes(); dessineMax(); return; }
  if (E.exo > 0 && !prenables().some(memeExo)) { E.exo = E.copie = null; garder(); dessineChoix(); } // exotique démantelé ou parti ailleurs
  if (E.copie && !prenables().some(i => i.instanceId === E.copie)) E.copie = null;
  PIECES = new Map(); let sans = 0; const objets = prenables(), l = SLOTS.map(() => []), exo = E.exo > 0 ? compte.items.find(i => memeExo(i)) : null;
  for (const i of objets) {
    const s = SLOTS.indexOf(i.slot);
    if (i.exotic ? E.exo === 0 || (E.exo > 0 && (!memeExo(i) || (E.copie && i.instanceId !== E.copie))) : exo && i.slot === exo.slot) continue;
    const p = piece(i); if (!p) { sans++; continue; } PIECES.set(p.id, {i, p}); l[s].push(p);
  }
  const f = E.frag ? fragments() : {r: [0, 0, 0, 0, 0, 0], noms: []};
  document.body.classList.add('calcul');
  worker = new Worker('calcul.js?v=ba4b594f');
  worker.onerror = () => { if (n === tour) { R = {erreur: true}; document.body.classList.remove('calcul'); dessineRes(); } };
  worker.onmessage = ({data: d}) => {
    if (d.n !== tour) return;
    if (d.type === 'avance') { const b = $('prog'); if (b) b.style.width = d.x * 100 + '%'; }
    if (d.type === 'resultats') { R = {...d, frag: f, sans, vides: SLOTS.filter((s, k) => !l[k].length)}; R.resultats.forEach(varier); document.body.classList.remove('calcul'); dessineRes(); dessineMax(); }
    if (d.type === 'maximum') { maxima[d.i] = d; dessineMax(); }
    if (d.type === 'fini') { worker?.terminate(); worker = null; }
  };
  worker.postMessage({n, emplacements: l, options: {cibles: E.cibles, bonus: f.r, sets: E.sets, garder: 30}, archetypes: ARCH.map(a => a.st)});
}
/* Des pièces aux stats identiques sont interchangeables : on garde celles qui donnent le plus de bonus de set, puis les pièces maîtresses et celles déjà portées */
function varier(r) {
  const note = p => { const i = PIECES.get(p.id).i; return (p.fini ? 4 : 0) + (i.location === 'equipped' ? 2 : 0) + (i.locked ? 1 : 0); };
  const choix = r.pieces.map(p => { const par = new Map(); for (const x of [...(p.memes || [p])].sort((a, b) => note(b) - note(a))) if (!par.has(x.set)) par.set(x.set, x); return [...par.values()].slice(0, 4); });
  let best = null; const c = [];
  const aller = n => {
    if (n === 5) { const q = {}; for (const p of c) if (p.set) q[p.set] = (q[p.set] || 0) + 1; if (E.sets.some(x => (q[x.set] || 0) < x.n)) return; const v = Object.values(q).reduce((a, k) => a + (k >= 4 ? 200 : k >= 2 ? 100 : 0), 0) + c.reduce((a, p) => a + note(p), 0); if (!best || v > best.v) best = {v, c: c.slice()}; return; }
    for (const p of choix[n]) { c[n] = p; aller(n + 1); }
  };
  aller(0); if (best) r.pieces = best.c;
}
const memeExo = i => i.exotic && (i.hash === E.exo || (obj(E.exo) && i.name.en === obj(E.exo).en && i.classType === classe));

/* ---- Dessin : choix ---- */
const src = i => i.icon?.replace('https://www.bungie.net', '');
function lieu(i) { const p = compte.characters.find(x => x.id === i.characterId), c = p && D2.CLASSES[p.classType]; return i.location === 'vault' ? 'Au coffre' : i.location === 'equipped' ? 'Équipé' : i.location === 'postmaster' ? 'Au Commis des postes' : p?.id === perso()?.id ? 'Sur toi' : `Sur ton ${c}`; }
const esprits = i => i.plugs.filter(p => /^Spirit of /.test(p.name.en)).map(p => p.name.fr);
/* Vignette d'un exotique : le même objet peut avoir plusieurs hash, l'image est rangée sous celui de builds.json */
let IMG = null;
const hashSite = h => { if (!IMG && B) IMG = new Map(Object.values(B.objets).filter(o => o?.name).map(o => [o.name.en, o.hash])); return IMG?.get(obj(h)?.en) || h; };
const vignette = h => D2.vignette(hashSite(h));
/* Lien vers la fiche d'une armure exotique, sur la page Builds. Une armure légendaire n'a pas de fiche */
const versExo = (html, h, classe) => D2.lienObjet(html, hashSite(h), 'armure', {classe, titre: 'Ouvrir la fiche de cet exotique'});
const image = h => `<img src="${esc(vignette(h))}" alt="" loading="lazy" onerror="this.remove()">`;
function exoHtml() {
  if (!E.exo) return `<i class="cl cl${classe}"></i><span class="z"><small>Exotique</small><b>${E.exo === 0 ? 'Sans exotique' : 'Peu importe'}</b>${E.exo === 0 ? '' : '<small>Catalyst choisit parmi les tiens</small>'}</span>`;
  const o = obj(E.exo), i = E.copie && compte.items.find(x => x.instanceId === E.copie), e = i ? esprits(i) : [];
  return image(E.exo) + versExo(`${D2.icone(E.exo, 64, i ? src(i) : undefined)}<span><small>${e.length ? esc(e.join(' et ')) : NOMS[o?.slot] || 'Exotique'}</small><b class="exo">${esc(o?.fr || compte.items.find(x => x.hash === E.exo)?.name.fr)}</b></span>`, E.exo, 'z ic');
}
function dessineChoix() {
  const b = build(), nb = buildsDe().length;
  $('corps').innerHTML = `<div class="deux"><div class="choix"><div id="classes"></div>
<div class="exo-b${E.exo ? ' im' : ''}">${exoHtml()}<button type="button" id="b-exo" aria-label="Changer d’exotique">Changer</button></div>
<section class="bloc"><h2 class="d-bar">Stats à atteindre${E.cibles.some(x => x) ? '<button type="button" class="lien gris" id="b-zero">Effacer</button>' : ''}</h2>${K.map((k, i) => `<div class="st">${icoSt(i, 28)}<span class="d-mot" role="button" tabindex="0" data-bulle data-nom="${nomSt(i)}" data-type="Stat d’armure" data-texte="${esc(`De 1 à 100 : ${EFFETS[k][0]}\n\nDe 101 à 200 : ${EFFETS[k][1]}`)}">${nomSt(i)}</span><input type="range" min="0" max="200" step="5" value="${E.cibles[i]}" data-st="${i}" aria-label="Objectif de ${nomSt(i)}"><button type="button" class="max" data-max="${i}"></button><output></output></div>`).join('')}
<p class="info" id="aide-max" hidden>En orange : le maximum si tu gardes tes autres objectifs.</p>
${b ? `<p class="info">${E.manqueExo ? `<span class="alerte">Ce build demande ${versExo(esc(obj(armureDe(b)?.hash)?.fr), armureDe(b)?.hash, 'exo')}, que tu n’as pas sur ce personnage ni au coffre.</span> ` : ''}Ordre du build « ${esc(b.titre)} ». Les nombres sont un point de départ de Catalyst.</p>` : ''}
${nb || b ? `<div class="pied">${nb ? `<button type="button" class="lien" id="b-build">${b ? 'Changer de build' : `Partir d’un build (${nb})`}</button>` : ''}${b ? '<button type="button" class="lien gris" id="b-sans">Ne plus le suivre</button>' : ''}</div>` : ''}</section>
<section class="bloc"><button type="button" class="gros" id="b-set"><span>${E.sets.length ? E.sets.map(s => `<b>${esc(s.set)}</b><small>${s.n} pièces</small>`).join('') : '<b>Set d’armure</b><small>Peu importe</small>'}</span><em>Changer</em></button></section>
<details class="d-plus reg" id="reg"${memo.reg ? ' open' : ''}><summary>Réglages</summary><div><h3>Mods de stat</h3><div class="d-onglets" id="taille">${[[10, '+10'], [5, '+5'], [0, 'Aucun']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${E.taille === v}">${t}</button>`).join('')}</div><p class="info">+10 coûte 3 d’énergie, +5 en coûte 1.${b ? ' L’énergie des mods du build est mise de côté.' : ''}</p>
<label class="case"><input type="checkbox" id="maitre"${E.maitre ? ' checked' : ''}><span>Compter mes pièces en masterwork<small>+5 dans les trois stats de base vides</small></span></label>
<label class="case"><input type="checkbox" id="frag"${E.frag ? ' checked' : ''}><span>Compter les fragments<small>${b ? 'Ceux du build' : 'Ceux que tu portes'}</small></span></label></div></details>
</div><div id="res" aria-live="polite"></div></div>`;
  classes(); dessineMax();
}
function dessineMax() {
  /* Objectifs trop hauts : le maximum d'une stat n'a de sens qu'en gardant les autres, on le dit sous les curseurs */
  const juste = !R?.resultats?.[0] || !Calcul.manque(R.resultats[0].s, E.cibles); let alerte = false;
  for (const n of document.querySelectorAll('.st')) {
    const r = n.querySelector('input'), i = +r.dataset.st, v = E.cibles[i], m = maxima[i], o = n.querySelector('output'), x = n.querySelector('.max'), vu = m?.max != null && (juste || m.tient), court = vu && !juste;
    r.value = v; r.style.setProperty('--v', v / 2 + '%'); r.style.setProperty('--m', (vu ? m.max : 200) / 2 + '%'); r.setAttribute('aria-valuetext', v ? String(v) : 'pas d’objectif'); o.textContent = v; o.className = v ? '' : 'non';
    x.textContent = vu ? `max ${m.max}` : ''; x.className = 'max' + (court ? ' court' : ''); x.title = 'Le plus haut possible en gardant tes autres objectifs. Clique pour le viser.'; if (court) alerte = true;
  }
  if ($('aide-max')) $('aide-max').hidden = !alerte;
}

/* ---- Dessin : résultat ---- */
const modNom = h => esc(obj(h)?.fr || '');
function modsHtml(m) {
  const l = [];
  if (m.gen) l.push([GEN[m.gen[0]][m.gen[1]], `${nomSt(m.gen[1])} +${m.gen[0]}`]);
  if (m.aj === 'eq') l.push([equilibre(), 'Ajustement équilibré']); else if (m.aj) { const h = [...AJ].find(([, a]) => a[0] === m.aj[0] && a[1] === m.aj[1])?.[0]; l.push([h, `Ajustement : ${nomSt(m.aj[0])} +5, ${nomSt(m.aj[1])} -5`]); }
  if (m.art !== null) l.push([ARTIFICE[m.art], `Artifice : ${nomSt(m.art)} +3`]);
  return l.map(([h, t]) => `<span>${D2.icone(h, 32)}${esc(t)}</span>`).join('');
}
const setsDe = r => { const q = {}; for (const p of r.pieces) if (p.set) q[p.set] = (q[p.set] || 0) + 1; return Object.entries(q).filter(([, n]) => n >= 2).flatMap(([s, n]) => { const e = J.ensembles.find(x => x.name === s); return (e?.perks || []).filter(p => p.n <= n).map(p => ({s, ...p})); }); };
const borneSt = x => Math.max(0, Math.min(200, x)), somme = l => l.reduce((a, b) => a + b, 0);
/* Les six stats en grand. cible = objectifs (bleu : tenu, orange : raté), act = stats portées pour l'écart */
const statsHtml = (st, cible, act) => `<div class="six">${K.map((k, i) => {
  const c = cible?.[i] || 0, d = act ? st[i] - act[i] : null;
  return `<div class="${c ? st[i] < c ? 'bas' : 'vise' : ''}"><small>${icoSt(i, 22)}${nomSt(i)}</small><p><b>${st[i]}</b>${d === null ? '' : `<em class="${d > 0 ? 'plus' : d < 0 ? 'moins' : ''}">${d > 0 ? '+' + d : d || '='}</em>`}</p><i class="bar" style="--v:${st[i] / 2}%">${c ? `<u style="left:${c / 2}%"></u>` : ''}</i></div>`; }).join('')}</div>`;
/* Un bloc : cinq pièces, total, boutons, six stats. n = -1 pour l'armure portée */
function ligne(n, items, st, act, detail) {
  const ouv = ouvert === n, porte = n < 0, x = items.find(i => i?.exotic), im = x && (n < 1 || E.exo === null);
  const tete = x => `${im ? D2.icone(x.hash, 60, src(x)) : ''}<span><small>${porte ? 'Équipé' : n ? `Choix ${n + 1}` : 'Meilleur choix'}</small><b class="${x ? 'exo' : ''}">${x ? esc(x.name.fr) : 'Sans exotique'}</b></span>`;
  return `<li class="lg${porte ? ' porte' : ''}${im ? ' im' : ''}">${im ? image(x.hash) : ''}<div class="hd">${x ? versExo(tete(x), x.hash, 'no' + (im ? ' ic' : '')) : `<span class="no">${tete()}</span>`}<span class="pi">${items.map(i => i ? `<span class="${i.exotic ? 'x' : ''}" title="${esc(i.name.fr)}">${i.exotic ? versExo(D2.icone(i.hash, 56, src(i)), i.hash) : D2.icone(i.hash, 56, src(i))}</span>` : '<span class="rien"></span>').join('')}</span><span class="tot"><small>Total</small><b>${somme(st)}</b></span><span class="ag">${porte ? '' : `<button type="button" class="d-btn${n ? '' : ' go'}" data-eq="${n}">Équiper</button>`}<button type="button" class="d-btn" data-voir="${n}" aria-expanded="${ouv}">${ouv ? 'Fermer' : porte ? 'Voir les pièces' : 'Pièces et mods'}</button></span></div>${statsHtml(st, porte ? null : E.cibles, act)}${ouv ? `<div class="dt">${detail()}</div>` : ''}</li>`;
}
const pieceHtml = (i, sous, mods) => { const f = x => i.exotic ? versExo(x, i.hash) : x; return `<li><span class="d-slot ${i.exotic ? 'exo' : ''}">${f(D2.icone(i.hash, 56, src(i)))}</span><span><b class="${i.exotic ? 'exo' : ''}">${f(esc(i.name.fr))}</b><small>${sous}</small></span><span class="mods">${mods}</span></li>`; };
const setsHtml = sets => sets.length ? `<ul class="sets">${sets.map(s => `<li><b>${esc(s.name)}</b> <small>${esc(s.s)}, ${s.n} pièces. ${esc(s.d)}</small></li>`).join('')}</ul>` : '';
const infos = (i, arch, vieux) => [i.gearTier ? 'T' + i.gearTier : '', arch || (vieux ? 'Ancienne armure' : ''), i.location === 'equipped' ? 'Équipé' : lieu(i)].filter(Boolean).map(esc).join(' · ');
const portees = () => { const p = perso(); return SLOTS.map(s => compte.items.find(i => i.slot === s && i.location === 'equipped' && i.characterId === p.id)); };
const statsPortees = () => { const a = perso().stats || {}; return HASH.every(h => a[h] != null) ? HASH.map(h => a[h]) : null; };
function lignePortee() {
  const l = portees(), st = statsPortees(); if (!st || !l.some(Boolean)) return '';
  return ligne(-1, l, st, null, () => `<ul class="pcs">${l.filter(Boolean).map(i => pieceHtml(i, infos(i, i.plugs.find(p => p.kind === 'archetype')?.name.fr), i.plugs.filter(p => p.kind === 'mod').map(p => `<span>${D2.icone(p.hash, 24, p.icon?.replace('https://www.bungie.net', ''))}${esc(p.name.fr)}</span>`).join(''))).join('')}</ul>${setsHtml(setsDe({pieces: l.filter(i => i && !i.exotic)}))}`);
}
function detailRes(r) {
  const monter = r.pieces.filter(p => !p.fini && E.maitre).length, art = r.mods.some(x => x.art !== null);
  return `<ul class="pcs">${r.pieces.map((p, n) => { const i = PIECES.get(p.id).i; return pieceHtml(i, infos(i, p.arch, !p.v3) + (!p.fini && E.maitre ? '<br><span class="alerte">À monter en masterwork</span>' : ''), modsHtml(r.mods[n])); }).join('')}</ul>${setsHtml(setsDe(r))}
<div class="pose"><button type="button" class="d-btn" data-lo="${ouvert}">Garder dans mes loadouts</button><p class="info">${build() ? 'La doctrine, les armes et les autres mods viennent du build.' : 'Ta doctrine, tes armes et tes autres mods ne changent pas.'}${monter ? ` Les stats comptent ${monter} ${pl(monter, 'pièce')} pas encore en masterwork.` : ''}${art ? ' Le mod d’artifice se pose en jeu.' : ''}</p></div>`;
}
function dessineRes() { dessineRes_(); rappel(); }
function dessineRes_() {
  const z = $('res'); if (!z) return;
  const cadre = (tete, corps) => `<div class="barre-c"><i id="prog"></i></div>${tete}${corps}`, table = l => l ? `<ul class="table">${l}</ul>` : '', porte = () => { const x = lignePortee(); return x && `<h2 class="d-bar">Ce que tu portes</h2>${table(x)}`; }, verdict = (n, mot, l1, l2) => `<div class="d-verdict n${n}"><b>${mot}</b><span>${l1}${l2 ? `<br>${l2}` : ''}</span></div>`;
  if (!E.cibles.some(x => x)) {
    const l = buildsDe().slice(0, 12);
    z.innerHTML = cadre(porte(), `<p class="debut">Monte un curseur${l.length ? ', ou pars d’un build' : ''} : les meilleures combinaisons de tes armures apparaissent ici.</p>${l.length ? `<h2 class="d-bar">Partir d’un build${buildsDe().length > 12 ? '<button type="button" class="lien" id="b-build2">Tous les builds</button>' : ''}</h2><ul class="d-armes">${l.map(boutonBuild).join('')}</ul>` : ''}`);
    return;
  }
  if (R?.erreur) { z.innerHTML = cadre('<h2 class="d-bar">Le calcul n’a pas démarré</h2>', '<p>Recharge la page. Si ça continue, essaie avec un autre navigateur.</p>'); return; }
  if (!R) { z.innerHTML = cadre('<h2 class="d-bar">Calcul en cours…</h2>', porte()); return; }
  const tete = R.resultats[0];
  if (!tete) { z.innerHTML = cadre('<h2 class="d-bar">Aucune combinaison possible</h2>', `<p class="debut">${R.vides.length ? `Tu n’as aucune pièce utilisable pour : ${esc(R.vides.map(s => NOMS[s].toLowerCase()).join(', '))}.` : E.sets.length ? 'Pas assez de pièces de ce set avec cet exotique. Choisis un autre set, ou « Peu importe ».' : 'Change d’exotique pour essayer.'}</p>` + porte()); return; }
  const compte_ = `${R.possibles.toLocaleString('fr-FR')} ${pl(R.possibles, 'combinaison')} ${pl(R.possibles, 'possible')}`, m = Calcul.manque(tete.s, E.cibles), act = statsPortees(), rates = K.map((k, i) => [i, E.cibles[i] - tete.s[i]]).filter(([, d]) => d > 0), F = R.farmer, fa = F && ARCH[F.archetype];
  z.innerHTML = cadre(m ? verdict(2, 'Presque', `Il manque ${rates.map(([i, d]) => `${d} en ${nomSt(i)}`).join(', ')}`, compte_) : verdict(5, 'Objectifs atteints', compte_),
    table(R.resultats.slice(0, plusDe).map((r, n) => ligne(n, r.pieces.map(p => PIECES.get(p.id).i), r.s.map(borneSt), act, () => detailRes(r))).join('')) + (R.resultats.length > plusDe ? '<p class="plus-c"><button type="button" class="d-btn" id="b-plus">Voir plus de combinaisons</button></p>' : '')
    + porte()
    + (F ? `<h2 class="d-bar">La pièce à farmer</h2><div class="ferme">${D2.icone(fa.hash, 72)}<div><h3>${NOMS[SLOTS[F.n]]} T5, ${esc(fa.name)}</h3><p>Archétype ${nomSt(fa.st[0])} et ${nomSt(fa.st[1])}, avec ${nomSt(F.troisieme)} en troisième stat${tete.pieces[F.n].set && E.sets.some(s => s.set === tete.pieces[F.n].set) ? `, du set ${esc(tete.pieces[F.n].set)}` : ''}.</p><p class="info">${F.manque ? `Il ne manquerait plus que ${F.manque} ${pl(F.manque, 'point')}, au lieu de ${m}.` : 'Tous tes objectifs seraient atteints.'} Le mod de Spectre « Armurier ${esc(fa.name.toLowerCase())} » donne environ une chance sur deux d’avoir cet archétype.</p></div></div>` : '')
    + `<details class="d-plus" id="savoir"><summary>En savoir plus</summary><div><p>Catalyst compare toutes les combinaisons de tes armures, avec un seul exotique, un mod de stat par pièce et les mods d’ajustement des pièces T5. Quand tout ne rentre pas, la stat avec le plus gros objectif passe d’abord. Les points en trop vont d’abord dans les stats que tu as choisies. Sous chaque stat : l’écart avec ce que tu portes.</p><p>${R.frag.noms.length ? `Fragments comptés : ${esc(R.frag.noms.join(', '))}.` : 'Aucun fragment compté ne change tes stats.'} Les bonus temporaires, comme ceux d’un exotique ou d’un set, ne sont pas ajoutés aux stats.</p>${R.sans ? `<p>${R.sans} ${pl(R.sans, 'pièce')} sans stats lisibles chez Bungie : pas ${R.sans > 1 ? 'comptées' : 'comptée'}.</p>` : ''}<p>L’idée de farm ne compte pas le mod d’ajustement de la pièce, tiré au sort.</p><p>Règles vérifiées le 29 décembre 2026 : données officielles de Bungie et code de Destiny Item Manager. Effets des stats : shatteredvault.com et lightbearersaga.com.</p></div></details>`);
}

/* ---- Panneaux ---- */
function choixExo() {
  const l = prenables().filter(i => i.exotic), par = new Map();
  for (const i of l) { const k = i.slot === 'classItem' ? i.instanceId : i.name.en; if (!par.has(k)) par.set(k, i); }
  const t = [...par.values()].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.name.fr.localeCompare(b.name.fr, 'fr'));
  const p = D2.panneau(`<div class="d-onglets"><button type="button" data-exo="" aria-pressed="${E.exo === null}">Peu importe</button><button type="button" data-exo="0" aria-pressed="${E.exo === 0}">Sans exotique</button></div><p><input type="search" class="d-champ" id="q-exo" placeholder="Chercher un exotique" aria-label="Chercher un exotique"></p>${SLOTS.map(s => { const x = t.filter(i => i.slot === s); return x.length ? `<section><h3 style="margin:22px 0 10px">${NOMS[s]}</h3><div class="expl">${x.map(i => { const h = J.exotiques.find(h => obj(h).en === i.name.en && obj(h).cls === classe) || i.hash, e = s === 'classItem' ? esprits(i) : []; return `<button type="button" data-exo="${h}" ${s === 'classItem' ? `data-copie="${i.instanceId}"` : ''} data-q="${esc(cle([i.name.fr, i.name.en, ...e].join(' ')))}" aria-pressed="${E.exo === h && (!E.copie || E.copie === i.instanceId)}">${image(h)}<span class="ic">${D2.icone(i.hash, 48, src(i))}<span>${esc(e.length ? e.map(x => x.replace(/^(Esprit|Âme) (de la |de l['’]|du |des |de |d['’])/i, '')).join(' + ') : i.name.fr)}</span></span></button>`; }).join('')}</div></section>` : ''; }).join('')}${t.length ? '' : '<p>Aucun exotique de cette classe sur ton compte.</p>'}`, 'Exotique');
  p.querySelector('#q-exo').oninput = e => { const q = cle(e.target.value); for (const b of p.querySelectorAll('[data-q]')) b.hidden = !b.dataset.q.includes(q); for (const s of p.querySelectorAll('section')) s.hidden = !s.querySelector('[data-q]:not([hidden])'); };
  p.onclick = e => { const b = e.target.closest('[data-exo]'); if (!b) return; E.manqueExo = false; E.exo = b.dataset.exo === '' ? null : +b.dataset.exo; E.copie = b.dataset.copie || null; if (build() && !buildsDe().some(x => x.id === E.build)) E.build = null; p.close(); dessineChoix(); dessineRes(); lancer(true); };
}
const cle = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
function choixSet() {
  const n = new Map(); for (const i of prenables()) if (i.set && !i.exotic) { if (!n.has(i.set)) n.set(i.set, new Set()); n.get(i.set).add(i.slot); }
  const exo = E.exo > 0 ? obj(E.exo)?.slot : null, l = [...n].map(([s, k]) => [s, [...k].filter(x => x !== exo).length]).filter(([, k]) => k >= 2).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  const html = () => `<p>Jusqu’à 4 pièces imposées : un set de 4, ou deux sets de 2.</p><button type="button" class="d-btn" data-rien>Peu importe</button>${l.map(([s, k]) => { const e = J.ensembles.find(x => x.name === s), c = E.sets.find(x => x.set === s)?.n; return `<div class="li-set"><b>${esc(s)}</b> <small style="display:inline">${k} emplacements sur 5</small>${(e?.perks || []).map(p => `<small><b>${p.n} pièces, ${esc(p.name)}.</b> ${esc(p.d)}</small>`).join('')}<div class="d-onglets">${[2, 4].filter(x => x <= k && (!e || e.perks.some(p => p.n === x))).map(x => `<button type="button" data-set="${esc(s)}" data-n="${x}" aria-pressed="${c === x}">${x} pièces</button>`).join('')}</div></div>`; }).join('')}${l.length ? '' : '<p>Tu n’as pas encore deux pièces d’un même set pour cette classe.</p>'}`;
  const p = D2.panneau(html(), 'Set d’armure');
  p.onclick = e => {
    if (e.target.closest('[data-rien]')) { E.sets = []; p.close(); }
    else { const b = e.target.closest('[data-set]'); if (!b) return; const s = b.dataset.set, n = +b.dataset.n, a = E.sets.find(x => x.set === s);
      if (a?.n === n) E.sets = E.sets.filter(x => x !== a); else { E.sets = E.sets.filter(x => x.set !== s); while (E.sets.reduce((t, x) => t + x.n, 0) + n > 4) E.sets.shift(); E.sets.push({set: s, n}); }
      const y = p.scrollTop; for (const x of p.querySelectorAll('[data-set]')) x.setAttribute('aria-pressed', E.sets.some(q => q.set === x.dataset.set && q.n === +x.dataset.n)); p.scrollTop = y; }
    dessineChoix(); dessineRes(); lancer(true);
  };
}
/* Builds de l'exotique choisi, sinon tous ceux de la classe */
const armureDe = b => SLOTS.map(s => b.loadout.armor[s]).find(o => o && obj(o.hash)?.exo);
const buildsDe = () => (B?.builds || []).filter(b => b.classType === classe && b.stats.length && (!(E.exo > 0) || armureDe(b)?.hash === E.exo || obj(armureDe(b)?.hash)?.en === obj(E.exo)?.en));
/* Note du build = note de son exotique, comme sur la page Builds */
const boutonBuild = b => {
  const o = B.objets[b.principal], x = B.exotiques.find(e => e.id === b.principal), n = x?.niveau || D2.rangNiveau(x?.meta, true);
  return `<li>${D2.carteArme({exo: 1, hash: o.hash, nom: b.titre, niveau: n, sous: `${D2.element(b.element, 18)} ${esc(o.name.fr)}`, info: esc(b.stats.slice(0, 3).map(([k]) => D2.STATS[k][0]).join(', puis ')), attr: `data-b="${esc(b.id)}"`})}</li>`;
};
function choixBuild() {
  const l = buildsDe(), p = D2.panneau(`<ul class="d-armes">${l.map(boutonBuild).join('')}</ul>`, 'Partir d’un build');
  p.onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; suivreBuild(l.find(x => x.id === b.dataset.b)); p.close(); dessineChoix(); dessineRes(); lancer(true); };
}
/* L'ordre des stats vient du build. Les nombres sont un point de départ : 200 si le texte du build le dit, sinon 150, 100 et 50 */
function suivreBuild(b) {
  classe = b.classType; E = etat(classe); const a = armureDe(b), ai = a && prenables().some(i => i.exotic && i.name.en === obj(a.hash).en);
  E.build = b.id; E.cibles = [0, 0, 0, 0, 0, 0]; b.stats.slice(0, 3).forEach(([k, t], n) => { E.cibles[K.indexOf(k)] = n === 0 && /\b200\b/.test(t) ? 200 : [150, 100, 50][n]; });
  if (a) { E.exo = J.exotiques.find(h => obj(h).en === obj(a.hash).en && obj(h).cls === classe) || a.hash; E.copie = null; E.manqueExo = !ai; if (!ai) E.exo = null; } else E.exo = null;
  /* Le set du build seulement si les pièces sont là */
  const n = new Map(); for (const i of prenables()) if (i.set && !i.exotic && i.slot !== obj(E.exo)?.slot) { if (!n.has(i.set)) n.set(i.set, new Set()); n.get(i.set).add(i.slot); }
  E.sets = []; for (const s of b.set) if ((n.get(s.name.fr)?.size || 0) >= s.pieces && E.sets.reduce((t, x) => t + x.n, 0) + s.pieces <= 4) E.sets.push({set: s.name.fr, n: s.pieces});
}

/* ---- Envoi vers Loadouts ---- */
function envoyer(n, equiper) {
  const r = R.resultats[n], ref = h => ({hash: h, name: {fr: obj(h).fr, en: obj(h).en}}), b = build(), armor = {}, mods = {};
  r.pieces.forEach((p, n) => {
    const i = PIECES.get(p.id).i, m = r.mods[n], s = SLOTS[n]; armor[s] = {hash: i.hash, name: i.name, instanceId: i.instanceId}; mods[s] = [];
    if (m.gen) mods[s].push(ref(GEN[m.gen[0]][m.gen[1]])); const h = m.aj === 'eq' ? equilibre() : m.aj && [...AJ].find(([, a]) => a[0] === m.aj[0] && a[1] === m.aj[1])?.[0]; if (h) mods[s].push(ref(h));
  });
  const ex = r.pieces.map(p => PIECES.get(p.id).i).find(i => i.exotic), but = K.map((k, i) => [E.cibles[i], nomSt(i)]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]).join(' et ');
  const ok = ecrire('d2fm.armures.envoi', {name: b ? b.titre : [ex?.name.fr, but].filter(Boolean).join(', ').slice(0, 60), classType: classe, armor, mods, stats: Object.fromEntries(K.map((k, i) => [k, E.cibles[i]])), ...(b && {buildId: b.id}), ...(equiper && {equiper: true})});
  if (ok) location.href = new URL('../loadouts/index.html#armures', location.href).href; else D2.panneau('<p>Ce navigateur bloque l’enregistrement. Quitte la navigation privée, puis réessaie.</p>', 'Envoi impossible');
}

/* ---- Actions ---- */
$('corps').addEventListener('input', e => { const r = e.target.closest('[data-st]'); if (!r) return; E.cibles[+r.dataset.st] = +r.value; dessineMax(); if (!R) dessineRes(); lancer(); });
$('corps').addEventListener('change', e => { if (e.target.id === 'maitre' || e.target.id === 'frag') { E[e.target.id] = e.target.checked; lancer(true); } });
$('corps').addEventListener('toggle', e => { if (e.target.id === 'reg') { memo.reg = e.target.open; garder(); } }, true);
$('corps').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.max) { const m = maxima[+b.dataset.max]; if (m?.max != null) { E.cibles[+b.dataset.max] = Math.floor(m.max / 5) * 5; dessineMax(); lancer(true); } }
  else if (b.dataset.voir) { const n = +b.dataset.voir; ouvert = ouvert === n ? null : n; dessineRes(); document.querySelector(`[data-voir="${n}"]`)?.focus({preventScroll: true}); }
  else if (b.dataset.eq) envoyer(+b.dataset.eq, true);
  else if (b.dataset.lo) envoyer(+b.dataset.lo, false);
  else if (b.dataset.b) { suivreBuild(buildsDe().find(x => x.id === b.dataset.b)); dessineChoix(); dessineRes(); lancer(true); }
  else if (b.closest('#taille')) { E.taille = +b.dataset.v; for (const x of $('taille').children) x.setAttribute('aria-pressed', x === b); lancer(true); }
  else ({'b-exo': choixExo, 'b-set': choixSet, 'b-build': choixBuild, 'b-build2': choixBuild, 'b-plus': () => { plusDe += 12; dessineRes(); },
    'b-sans': () => { E.build = null; dessineChoix(); dessineRes(); lancer(true); }, 'b-zero': () => { E.cibles = [0, 0, 0, 0, 0, 0]; E.build = null; R = null; dessineChoix(); dessineRes(); lancer(true); }})[b.id]?.();
});

/* Téléphone : le résultat est sous les réglages, une barre le rappelle et y mène */
function rappel() {
  const n = $('rappel'), z = $('res'), r = R?.resultats?.[0]; n.hidden = !r || !z || !matchMedia('(max-width:1000px)').matches || z.getBoundingClientRect().top < innerHeight - 90; if (n.hidden) return;
  const m = Calcul.manque(r.s, E.cibles); n.className = m ? 'pas' : 'ok'; n.innerHTML = `<b>${m ? `Il manque ${m} ${pl(m, 'point')}` : 'Objectifs atteints'}</b><span>Voir les pièces</span>`;
}
$('rappel').onclick = () => $('res').scrollIntoView({block: 'start', behavior: 'smooth'});
addEventListener('scroll', rappel, {passive: true}); addEventListener('resize', rappel);
const avisImg = () => { const e = J.exotiques.find(h => obj(h).cls === classe && obj(h).slot === 'helmet'); return e ? image(e) : ''; };
function page() {
  if (!compte || !perso()) {
    $('corps').innerHTML = `<div id="classes" class="seul"></div><div class="avis">${avisImg()}<h2>${compte ? `Tu n’as pas de ${D2.CLASSES[classe]}` : 'Relie ton compte Bungie'}</h2><p>${compte ? 'Choisis une autre classe.' : 'L’optimiseur part de tes vraies armures, avec leurs stats exactes.'}</p>${compte ? '' : `<a class="d-btn go" href="${esc(D2.lien('compte') || '#')}">Relier mon compte</a>`}</div>${compte ? '' : '<ol class="etapes"><li><b>1. Choisis ton exotique</b><p>Ou pars d’un build, qui règle tout pour toi.</p></li><li><b>2. Monte les stats que tu veux</b><p>Le maximum possible avec tes pièces s’affiche.</p></li><li><b>3. Équipe</b><p>Catalyst trouve les cinq pièces et leurs mods.</p></li></ol>'}`; classes(); return;
  }
  dessineChoix(); dessineRes(); lancer(true);
}
const signe = c => JSON.stringify(c.items.filter(i => SLOTS.includes(i.slot) || (i.slot === 'subclass' && i.location === 'equipped')).map(i => [i.instanceId, i.location, i.characterId, i.masterwork, i.slot === 'subclass' ? i.plugs.map(p => p.hash) : 0]));
function lierAncre() { const m = location.hash.match(/^#build=(.+)$/); if (!m || !compte) return false; let id; try { id = decodeURIComponent(m[1]); } catch { return false; } const b = B?.builds.find(x => x.id === id); history.replaceState(null, '', location.pathname); if (!b || !compte.characters.some(p => p.classType === b.classType)) return false; suivreBuild(b); return true; }
function classes() { if ($('classes')) D2.classes($('classes'), classe, c => { classe = c; E = etat(c); R = null; page(); }); }
(async () => {
  const json = u => fetch(u, {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null);
  const [j, c] = await Promise.all([json('../loadouts/data/jeu.json?v=59fbccb0'), C.lire().catch(() => null), D2.pret]); J = j; compte = c;
  if (!J) { $('corps').innerHTML = '<div class="avis"><h2>Les données du jeu n’ont pas pu être chargées</h2><p>Recharge la page dans un instant.</p></div>'; return; }
  preparer(); const m = lireLS('d2fm.classe'); classe = [0, 1, 2].includes(m) ? m : compte?.characters[0]?.classType ?? 0; E = etat(classe); empreinte = compte ? signe(compte) : '';
  const veut = /^#build=/.test(location.hash); if (!veut) page();
  B = await json('../builds/builds.json?v=6e5db016'); if (veut) { lierAncre(); classes(); page(); } else if (compte && perso()) { const o = document.activeElement?.dataset?.st; dessineChoix(); dessineRes(); if (o) document.querySelector(`[data-st="${o}"]`)?.focus(); if (E.build) lancer(true); }
  addEventListener('hashchange', () => { if (lierAncre()) page() });
  addEventListener('d2compte:maj', e => { const s = signe(e.detail.compte), avant = compte; compte = e.detail.compte; if (s === empreinte) return; empreinte = s; if (!avant || !perso()) page(); else lancer(true); });
})();
}
