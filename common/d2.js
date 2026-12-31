/* Outils communs de l'app Destiny 2 : icônes du jeu, navigation, infobulles, composants. Mode d'emploi : STYLE.md */
const D2=(()=>{
 const base=new URL('.',document.currentScript.src).href;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const CLASSES=['Titan','Chasseur','Arcaniste'];
 const ELEMENTS={solar:'Solaire',arc:'Cryo-électrique',void:'Abyssal',stasis:'Stase',strand:'Filobscur',prismatic:'Prismatique',kinetic:'Cinétique'};
 const STATS={weapons:['Armes','s2996146975'],health:['Santé','s392767087'],class:['Classe','s1943323491'],grenade:['Grenade','s1735777505'],super:['Super','s144602215'],melee:['Mêlée','s4244567218']};
 /* Emblème officiel de chaque doctrine, par classe */
 const DOCTRINES={arc:[2932390016,2328211300,3168997075],solar:[2550323932,2240888816,3941205951],void:[2842471112,2453351420,2849050827],stasis:[613647804,873720784,3291545503],strand:[242419885,3785442599,4204413574],prismatic:[1616346845,4282591831,3893112950]};
 /* Nom de travail de l'app : à changer ici seulement */
 const NOM='Catalyst';
 const TRACE='<path fill="#f3f6f7" fill-rule="evenodd" d="M14.6 2.4 2.4 14.6 5.2 17.4 16 6.6 20.4 11 23.2 8.2 17.4 2.4Q16 1 14.6 2.4ZM17.4 29.6 29.6 17.4 26.8 14.6 16 25.4 11.6 21 8.8 23.8 14.6 29.6Q16 31 17.4 29.6Z"/><path class="coeur" fill="#7fe0d2" d="M16 9.5Q16.9 15.1 22.5 16 16.9 16.9 16 22.5 15.1 16.9 9.5 16 15.1 15.1 16 9.5Z"/>';
 const logo=`<svg viewBox="0 0 32 32" aria-hidden="true">${TRACE}</svg>`;
 /* Page pas encore en ligne : visible en local et sur elle-même seulement. La retirer de cette liste le jour de la mise en ligne */
 const BIENTOT=[];
 const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
 const PAGES=[
  ['inventaire','Inventaire','../inventaire/index.html',null],
  ['rolls','Armes','../rolls/index.html','https://claude.ai/artifact/RoVDjsLQXPgRcBSg9zWGsx'],
  ['builds','Builds','../builds/index.html','https://claude.ai/artifact/Jxd1TVjtvdsNVTWu1ZEUgo'],
  ['activites','Activités','../activites/index.html',null],
  ['loadouts','Loadouts','../loadouts/index.html','https://claude.ai/artifact/6VEkgAABDmXX7XqWz6beUX'],
  ['armures','Armures','../armures/index.html',null],
  ['rotations','Rotations','../rotations/index.html',null],
  ['compte','Compte','../compte/index.html',null]];
 const SOUS_PLUS=['activites','armures','rotations','compte'];/* rangés derrière « Plus » sur téléphone */
 const ACCUEIL=['accueil','Accueil','../index.html','https://claude.ai/artifact/SbCMfXs3e1Eg5jT9wdiY6a'];
 const lien=id=>{const p=[ACCUEIL,...PAGES].find(p=>p[0]===id);return!p||(BIENTOT.includes(id)&&!local)?null:surClaude?p[3]:new URL(p[2],base).href};
 const surClaude=!!window.claude||/claudeusercontent\.com$|(^|\.)claude\.ai$/.test(location.hostname);

 /* Icônes : planches locales, position trouvée par le hash Bungie */
 let table=null;
 const pret=fetch(base+'icones/index.json?v=ee362bb9').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(j=>{
  const t=new Map();for(const n in j.index){const [c,r]=j.planches[n];for(const x of j.index[n].split(' ')){const [h,i]=x.split(':');t.set(h,[n,i%c/(c-1)*100,r>1?Math.floor(i/c)/(r-1)*100:0,c,r])}}table=t}).catch(()=>{table=new Map()});
 class Ico extends HTMLElement{
  static observedAttributes=['h'];
  connectedCallback(){if(!this.hasAttribute('role'))this.setAttribute('aria-hidden','true');this.dessine()}
  attributeChangedCallback(){if(this.isConnected)this.dessine()}
  dessine(){if(!table){pret.then(()=>this.dessine());return}
   const p=table.get(this.getAttribute('h')),s=this.style,u=this.getAttribute('src');
   if(p){s.backgroundImage=`url("${base}icones/${p[0]}.webp")`;s.backgroundPosition=p[1]+'% '+p[2]+'%';s.backgroundSize=p[3]*100+'% '+p[4]*100+'%';this.setAttribute('vu','')}
   else if(u&&!surClaude&&/^\/(common|img)\//.test(u)){s.backgroundImage=`url("https://www.bungie.net${encodeURI(u)}")`;s.backgroundPosition='0 0';s.backgroundSize='100% 100%';this.setAttribute('vu','')}
   else{s.backgroundImage='';this.removeAttribute('vu')}}
 }
 customElements.define('d-ico',Ico);
 const icone=(hash,taille,src)=>`<d-ico h="${esc(hash)}"${src?` src="${esc(src)}"`:''}${taille?` style="--t:${+taille}px"`:''}></d-ico>`;
 const element=e=>`<i class="el ${e in ELEMENTS?e:'kinetic'}" role="img" aria-label="${ELEMENTS[e]||ELEMENTS.kinetic}"></i>`;
 const classe=c=>`<i class="cl cl${+c}" role="img" aria-label="${CLASSES[c]||''}"></i>`;
 const doctrine=(e,c,taille)=>icone(DOCTRINES[e]?.[c]??'',taille);

 /* Objet : {hash, nom, en, type, texte, rare:'exo'|'leg', src}. Survol, clic ou clavier ouvre l'infobulle */
 const donnees=o=>`data-bulle data-nom="${esc(o.nom)}" data-type="${esc(o.type)}" data-texte="${esc(o.texte)}" data-en="${esc(o.en&&o.en!==o.nom?o.en:'')}" data-rare="${esc(o.rare)}"`;
 const slot=(o,taille)=>o?`<button type="button" class="d-slot ${esc(o.rare)} ${esc(o.forme)}" ${donnees(o)} aria-label="${esc(o.nom)}"${taille?` style="--t:${+taille}px"`:''}>${icone(o.hash,0,o.src)}</button>`:`<span class="d-slot vide"${taille?` style="--t:${+taille}px"`:''}></span>`;
 const objet=(o,sous)=>`<button type="button" class="d-objet ${esc(o.rare)}" ${donnees(o)}><span class="d-slot ${esc(o.rare)} ${esc(o.forme)}">${icone(o.hash,0,o.src)}</span><span><b>${esc(o.nom)}</b><small>${esc(sous??o.type)}</small></span></button>`;
 /* Note d'une arme ou d'un exotique (S A B C D E F), et note d'un roll sur 100 */
 const note=(l,titre)=>{const n=String(l||'').toUpperCase(),ok='SABCDEF'.includes(n)&&n.length===1;return `<b class="d-nt${ok?' nt-'+n.toLowerCase():''}" role="img" aria-label="${esc((titre?titre+' : ':'')+(ok?n:'pas de note'))}">${ok?n:'?'}</b>`};
 const verdict=n=>n>=75?['haut','À garder']:n>=40?['milieu','Correct']:['bas','À démanteler'];
 const score=n=>`<span class="d-score ${verdict(n)[0]}"><b>${Math.round(n)}</b><small>/100</small></span>`;
 /* Notation unique : 5 niveaux en mots (5 Excellent, 4 Bon, 3 Correct, 2 Situationnel, 1 Nul), pour armes, exotiques, builds et rolls. Jamais sur un perk */
 const NIVEAUX=['','Nul','Situationnel','Correct','Bon','Excellent'],DE_LETTRE={S:5,A:4,B:3,C:2,D:1,E:1,F:1},DE_LETTRE_EXO={S:5,A:4,B:3,C:3,D:2,E:2,F:1};
 const rangNiveau=(x,exo)=>typeof x==='number'?(x>=1&&x<=5?Math.round(x):0):(exo?DE_LETTRE_EXO:DE_LETTRE)[x]||0;
 const niveau=(x,{petit,sous,exo}={})=>{const n=rangNiveau(x,exo);return `<span class="d-niv n${n}${petit?' petit':''}"><b>${NIVEAUX[n]||'Pas de note'}</b>${n?`<span class="b" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i${i<=n?' class="on"':''}></i>`).join('')}</span>`:''}${sous?`<small>${esc(sous)}</small>`:''}</span>`};
 /* Style Arsenal. Images officielles des armes et des armures exotiques : vignette 640 x 360 dans common/armes/, grande image 1920 x 1080 chez Bungie */
 const AUTRE={"89693562":"435216110","1872906663":"3146657388","3318545829":"1242785638","1288422452":"4118334987","2023002233":"3984776322","1018012078":"216983039","444627789":"3907337522","2659286158":"2819552809","3618823368":"1763361847","2770035786":"1419158093","1323862250":"2801311442","74733286":"2875763009","690412397":"3421075982","981450701":"2029899814","4176551594":"337893613","593808239":"3661051060","649691506":"3615748501","135971347":"3556730800","2462965802":"3146657389"};
 const vignette=h=>`${base}armes/${encodeURIComponent(h)}.webp`,grande=h=>`https://www.bungie.net/common/destiny2_content/screenshots/${encodeURIComponent(AUTRE[h]||h)}.jpg`;
 const verdictN=(x,l1='',l2='',exo)=>{const n=rangNiveau(x,exo);return `<div class="d-verdict n${n}"><b>${NIVEAUX[n]||'Pas de note'}</b>${l1||l2?`<span>${[l1,l2].filter(Boolean).map(esc).join('<br>')}</span>`:''}</div>`};
 /* Perks en couleur. l : [{hash, nom, en, texte, sous, ok, mot}], ok : 3 meilleur choix, 2 conseillé, 1 correct, 0 pas conseillé, null sans avis */
 const roll=(l,o={})=>`<div class="d-roll${o.liste?' liste':''}">${l.map(p=>`<button type="button" class="o${p.ok??'x'}" ${donnees({type:'Perk',...p})}>${icone(p.hash,0,p.src)}<span class="no"><b>${esc(p.nom)}</b><small>${esc(p.sous)}</small></span>${p.detail?`<span class="de">${esc(p.detail)}</span>`:''}${p.mot?`<em>${esc(p.mot)}</em>`:''}</button>`).join('')}</div>`;
 /* Carte d'une arme : {hash, nom, sous (HTML), niveau, coin, perks:[{h, n, ok}], info (HTML), attr, href, exo, tag} */
 const carteArme=c=>{const n=rangNiveau(c.niveau),t=c.href?'a':'button';return `<${t} ${c.href?`href="${esc(c.href)}"`:'type="button"'} class="d-arme n${n}${c.exo?' exo':''}" ${c.attr||''}><img src="${esc(vignette(c.hash))}" alt="" loading="lazy" onerror="this.remove()"><span class="tag">${esc(c.tag||NIVEAUX[n]||'Pas de note')}</span>${c.coin?`<span class="coin">${c.coin}</span>`:''}<span class="z"><span class="tt">${icone(c.hash,0,c.src)}<span><b class="t">${esc(c.nom)}</b>${c.sous?`<small>${c.sous}</small>`:''}</span></span>${c.perks?.length?`<span class="pp" lang="fr">${c.perks.map(p=>`<span class="o${p.ok??'x'}">${icone(p.h)}<span>${esc(p.n)}</span></span>`).join('')}</span>`:''}${c.info?`<small class="in">${c.info}</small>`:''}</span></${t}>`};
 /* Adresse de la page d'un objet : D2.versObjet(hash, 'arme' ou 'armure'). Une armure légendaire n'a pas de page : null.
    D2.lienObjet(html, hash, genre, {classe, titre}) entoure un nom ou une icône d'un lien vers cette page ; sans page, le html seul */
 const versObjet=(h,genre='arme')=>{const p=h&&lien(genre==='armure'?'builds':'rolls');return p?p+(genre==='armure'?'#exo=':'#w=')+encodeURIComponent(h):null};
 const lienObjet=(html,h,genre,{classe='',titre=''}={})=>{const u=versObjet(h,genre);return u?`<a class="d-vers ${esc(classe)}" href="${esc(u)}"${titre?` title="${esc(titre)}"`:''}>${html}</a>`:html};
 /* Un objet sur une ligne : icône du jeu, nom, note en mot. {hash, src, nom, sous (HTML), niveau, exo, bleu, tag, coin (HTML), attr, href, classe} ; niveau null : pas d'étiquette */
 const ligneObjet=c=>{const n=c.niveau==null?null:rangNiveau(c.niveau),t=c.href?'a':'button';return `<${t} ${c.href?`href="${esc(c.href)}"`:'type="button"'} class="d-lig${n==null?'':' n'+n}${c.exo?' exo':''}${c.classe?' '+c.classe:''}" ${c.attr||''}>${icone(c.hash,0,c.src)}<span class="z"><b>${esc(c.nom)}</b>${c.sous?`<small>${c.sous}</small>`:''}</span>${c.coin?`<span class="coin">${c.coin}</span>`:''}${n==null&&!c.tag?'':`<span class="tag">${esc(c.tag||NIVEAUX[n]||'Pas de note')}</span>`}</${t}>`};
 /* Panneau de détail : D2.panneau(html, titre) rend le <dialog> ; Échap, le fond ou le bouton le ferment */
 let pan;
 function panneau(html,titre=''){if(!pan){pan=document.createElement('dialog');pan.className='d-pan';document.body.append(pan);pan.addEventListener('click',e=>{if(e.target===pan&&e.detail||e.target.closest('[data-ferme]'))pan.close()});pan.addEventListener('close',()=>ferme())}
  pan.className='d-pan';pan.setAttribute('aria-label',titre);pan.innerHTML=`<header><h2>${esc(titre)}</h2><button type="button" class="d-btn" data-ferme>Fermer</button></header>${html}`;if(!pan.open)pan.showModal();pan.scrollTop=0;return pan}
 /* Mots expliqués au survol ou au toucher : D2.mot('perk','perks') ; D2.mots(texte) souligne les mots connus d'un texte */
 let lexique={},formes=new Map(),motif=null;
 const mot=(cle,affiche)=>`<span class="d-mot" role="button" tabindex="0" data-bulle data-mot="${esc(cle)}">${esc(affiche??cle)}</span>`;
 const mots=(texte,dejaVus=new Set())=>motif?String(texte??'').split(motif).map((x,i)=>{if(i%2===0)return esc(x);const c=formes.get(x.toLowerCase());if(!c||dejaVus.has(c))return esc(x);dejaVus.add(c);return mot(c,x)}).join(''):esc(texte);
 const pretMots=fetch(base+'mots.json?v=9f246219').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(j=>{lexique=j;
  for(const c in j)for(const f of j[c].formes)formes.set(f.toLowerCase(),c);
  const l=[...formes.keys()].sort((a,b)=>b.length-a.length).map(f=>f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));motif=new RegExp(`(?<![\\p{L}\\d])(${l.join('|')})(?![\\p{L}\\d])`,'giu')}).catch(()=>{});
 const stats=l=>`<ul class="d-stats">${l.map(s=>{const [n,h]=STATS[s.stat]||[s.stat,''],v=s.valeur;return `<li>${icone(h)}<span>${esc(n)}</span>${v==null?'<span></span><span></span>':`<span class="barre-stat"><i style="width:${Math.max(0,Math.min(100,v/2))}%"></i></span><span class="n">${+v}</span>`}${s.texte?`<small>${esc(s.texte)}</small>`:''}</li>`}).join('')}</ul>`;

 /* Choix de classe : D2.classes(noeud, classe ou null, rappel, {tous:true}) */
 function classes(n,actif,rappel,opt={}){
  const l=[...(opt.tous?[['','Toutes']]:[]),...CLASSES.map((c,i)=>[i,c])];n.classList.add('d-classes');n.setAttribute('role','group');n.setAttribute('aria-label','Classe');
  n.innerHTML=l.map(([i,c])=>`<button type="button" class="${i===''?'':'cl-b cl'+i}" data-classe="${i}" aria-pressed="${String(actif??'')===String(i)}">${i===''?'':`<i class="cl cl${i}"></i>`}${c}</button>`).join('');
  n.onclick=e=>{const b=e.target.closest('button');if(!b)return;for(const x of n.children)x.setAttribute('aria-pressed',x===b);rappel(b.dataset.classe===''?null:+b.dataset.classe)}}

 /* Infobulle unique pour toute la page */
 let bulle,source,fixe=false;
 function ferme(){if(source){source.removeAttribute('aria-expanded');source.removeAttribute('aria-describedby')}source=null;fixe=false;if(bulle)bulle.hidden=true}
 function ouvre(n){if(source===n)return;ferme();let d=n.dataset;if(d.mot!==undefined){const m=lexique[d.mot];if(!m)return;d={nom:d.mot[0].toUpperCase()+d.mot.slice(1),type:m.type,texte:m.texte+(m.officiel?`\n\nDans le jeu : ${m.officiel}`:''),en:m.en||''}}
  if(!bulle){bulle=document.createElement('div');bulle.id='d-bulle';bulle.setAttribute('role','tooltip');document.body.append(bulle)}
  bulle.className='d-bulle '+(d.rare||'');bulle.innerHTML=`<header><b>${esc(d.nom)}</b>${d.type?`<span>${esc(d.type)}</span>`:''}</header>${d.texte?`<p>${esc(d.texte)}</p>`:''}${d.en?`<div class="en"${d.texte?'':' style="padding-top:12px"'}>En anglais : <span lang="en">${esc(d.en)}</span></div>`:''}`;
  const hote=n.closest('dialog[open]')||document.body;if(bulle.parentNode!==hote)hote.append(bulle);
  bulle.hidden=false;source=n;n.setAttribute('aria-expanded','true');n.setAttribute('aria-describedby','d-bulle');
  const r=(n.querySelector('.d-slot')||n).getBoundingClientRect(),w=bulle.offsetWidth,h=bulle.offsetHeight,W=document.documentElement.clientWidth,H=innerHeight;
  let x=r.right+12,y=r.top;if(n.dataset.mot!==undefined){x=Math.max(12,Math.min(W-w-12,r.left));y=r.bottom+10;if(y+h>H-12)y=r.top-h-10}else if(x+w>W-12){x=r.left-w-12;if(x<12){x=Math.max(12,Math.min(W-w-12,r.left));y=r.bottom+10;if(y+h>H-12)y=r.top-h-10}}
  bulle.style.left=x+'px';bulle.style.top=Math.max(12,Math.min(H-h-12,y))+'px'}
 const cible=e=>e.target.closest?.('[data-bulle]');
 document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||fixe)return;const n=cible(e);if(n)ouvre(n);else if(source&&!e.target.closest?.('#d-bulle'))ferme()});
 document.addEventListener('click',e=>{const n=cible(e);if(n){if(source===n&&fixe)ferme();else{ouvre(n);fixe=true}}else if(!e.target.closest?.('#d-bulle'))ferme()});
 document.addEventListener('focusin',e=>{const n=cible(e);if(n&&n.matches(':focus-visible'))ouvre(n);else if(source&&!fixe)ferme()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&source){ferme();e.preventDefault()}});
 addEventListener('scroll',e=>{if(source&&e.target!==bulle)ferme()},{passive:true,capture:true});

 /* Recherche de tout le site : armes, exotiques, builds et mots du jeu. Liste faite par common/outils/recherche.py, lue à la première ouverture */
 const plat=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
 const RECENTS='d2fm.recherche',GENRES={a:'rolls',x:'rolls',r:'builds',b:'builds',d:'activites'};let liste=null;
 const cle=r=>r[0]+(r[6]||r[1]);
 const recents=()=>{try{return JSON.parse(localStorage.getItem(RECENTS))||[]}catch{return[]}};
 const lienDe=r=>lien(GENRES[r[0]])+(r[0]==='b'?'#build='+encodeURIComponent(r[6]):r[0]==='r'||r[0]==='d'?'#'+encodeURIComponent(r[6]):'#w='+r[1]);
 const resultat=r=>`<li><a class="${r[0]==='x'||r[0]==='r'?'exo':''}" data-ferme data-cle="${esc(cle(r))}" href="${esc(lienDe(r))}">${r[0]==='d'?'<i class="nv nv-activites"></i>':icone(r[1],48)}<span><b>${esc(r[2])}</b><small>${r[0]==='d'?'':r[0]==='b'?'Build ':typeof r[7]==='number'?classe(r[7])+' ':element(r[7])+' '}${esc(r[4])}</small></span>${r[5]?niveau(r[5],{petit:true}):''}</a></li>`;
 function trouve(q){const m=plat(q).split(' ').filter(Boolean);if(!m.length)return[];const e=m.join(' '),l=[];
  for(const r of liste){const t=r.t??=[plat(r[2]),plat(r[3]),' '+plat([r[0]==='b'?'build':'',r[2],r[3],r[4],ELEMENTS[r[7]]].join(' '))];if(!m.every(x=>t[2].includes(' '+x)))continue;
   const p=t[0]===e||t[1]===e?0:t[0].startsWith(e)||t[1].startsWith(e)?1:m.every(x=>(' '+t[0]+' '+t[1]).includes(' '+x))?2:3;l.push([p*10+(r[0]==='b'?5:0)-(r[5]||0),r])}
  return l.sort((a,b)=>a[0]-b[0]||a[1][2].localeCompare(b[1][2],'fr')).map(x=>x[1])}
 function cherche(q=''){const d=panneau(`<input class="d-champ" type="search" enterkeyhint="go" autocomplete="off" spellcheck="false" placeholder="Arme, exotique, build ou mot du jeu" aria-label="Rechercher" value="${esc(q)}"><div aria-live="polite"></div>`,'Rechercher');d.classList.add('cherche');
  const c=d.querySelector('input'),z=c.nextElementSibling;let max=20;
  const dessine=()=>{const q=c.value.trim();if(!liste){z.innerHTML='<p class="vide">Chargement…</p>';return}
   if(!plat(q)){const v=recents(),l=v.map(k=>liste.find(r=>cle(r)===k)).filter(Boolean);z.innerHTML=l.length?`<h3>Vus récemment</h3><ul>${l.map(resultat).join('')}</ul>`:'<p class="vide">Le nom français ou anglais marche. Tu peux aussi écrire un type, un élément ou une classe : « revolver solaire », « build chasseur abyssal ».</p>';return}
   const p=plat(q),l=trouve(q),dit=p.length>2?[...formes].filter(([f])=>plat(f).startsWith(p)).map(x=>x[1]):[],def=[...new Set(dit)].slice(0,1).map(k=>`<div class="def"><b>${esc(k[0].toUpperCase()+k.slice(1))}</b><p>${esc(lexique[k].texte)}</p></div>`).join('');
   z.innerHTML=def+(l.length?`<ul>${l.slice(0,max).map(resultat).join('')}</ul>${l.length>max?`<button type="button" class="d-btn" data-suite>Voir la suite (${l.length-max})</button>`:''}`:def?'':'<p class="vide">Rien trouvé. Essaie avec moins de lettres, ou le nom anglais.</p>')};
  c.oninput=()=>{max=20;dessine();d.scrollTop=0};
  z.onclick=e=>{if(e.target.closest('[data-suite]')){max+=40;dessine();return}const a=e.target.closest('a[data-cle]');if(a)try{localStorage.setItem(RECENTS,JSON.stringify([a.dataset.cle,...recents().filter(k=>k!==a.dataset.cle)].slice(0,6)))}catch{}};
  c.parentNode.onkeydown=e=>{const l=[c,...z.querySelectorAll('a')],i=l.indexOf(document.activeElement);if(e.key==='Enter'&&i===0&&l[1]){e.preventDefault();l[1].click()}const p={ArrowDown:1,ArrowUp:-1}[e.key];if(p&&i>=0){e.preventDefault();l[Math.max(0,Math.min(l.length-1,i+p))].focus()}};
  dessine();c.focus();c.setSelectionRange(q.length,q.length);
  if(!liste)fetch(base+'recherche.json?v=5d1c20d2',{cache:'no-cache'}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{liste=j;dessine()}).catch(()=>{z.innerHTML='<p class="vide">La recherche n’a pas pu se charger. Vérifie ta connexion, puis rouvre-la.</p>'})}
 const peutChercher=!surClaude;
 if(peutChercher)document.addEventListener('keydown',e=>{if(e.isComposing||document.querySelector('dialog[open]'))return;const t=e.target,saisie=t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);if(e.key==='/'&&!saisie&&!e.ctrlKey&&!e.metaKey&&!e.altKey||e.key?.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)){e.preventDefault();cherche()}});

 /* Navigation : <nav class="d-nav" data-page="builds"></nav> placé avant ce script. Téléphone : Accueil, quatre pages, puis « Plus » */
 function nav(n=document.querySelector('.d-nav')){if(!n)return;n.setAttribute('aria-label','Parties de l’app');
  const page=n.dataset.page,ici=PAGES.find(p=>p[0]===page),acc=lien('accueil');
  const onglet=([id,t],c='')=>{const u=lien(id);return u||id===page?`<li class="${c}"><a href="${esc(id===page?'#':u)}"${id===page?' aria-current="page"':''}><i class="nv nv-${id}"></i>${t}</a></li>`:''};
  const suite=PAGES.filter(p=>SOUS_PLUS.includes(p[0])).map(p=>onglet(p,'d-nav-suite')).join('');
  n.innerHTML=`<div class="d-nav-in"><a class="d-logo" href="${esc(page==='accueil'?'#':acc||lien('builds'))}">${logo}${NOM}</a><ul>${acc?onglet(ACCUEIL,'d-nav-tel'):''}${PAGES.map(p=>onglet(p,p[0]==='compte'?'d-nav-suite d-nav-cpt':SOUS_PLUS.includes(p[0])?'d-nav-suite':'')).join('')}${suite?`<li class="d-nav-tel"><button type="button" data-plus aria-haspopup="dialog"${SOUS_PLUS.includes(page)?' class="ici"':''}><i class="nv nv-plus"></i>Plus</button></li>`:''}</ul>${peutChercher?'<button type="button" class="d-loupe" data-cherche aria-label="Rechercher" title="Rechercher ( / )"><i class="nv nv-loupe"></i><span>Arme, exotique, build…</span><kbd>/</kbd></button>':''}${lien('compte')?`<a class="d-moi" href="${esc(page==='compte'?'#':lien('compte'))}"${page==='compte'?' aria-current="page"':''} aria-label="Mon compte" title="Mon compte"><i class="nv nv-compte"></i></a>`:''}</div>`;
  if(ici&&!document.title.includes(NOM))document.title=`${ici[1]}, ${NOM}`;
  if(!document.querySelector('link[rel~=icon]')){const l=document.createElement('link');l.rel='icon';l.href='data:image/svg+xml,'+encodeURIComponent(logo.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('>','><rect width="32" height="32" fill="#0d151b"/>'));document.head.append(l)}
  n.onclick=e=>{if(e.target.closest('[data-cherche]'))return cherche();if(e.target.closest('[data-plus]'))return panneau(`<ul class="d-suite">${peutChercher?'<li><button type="button" data-cherche><i class="nv nv-loupe"></i>Rechercher</button></li>':''}${suite.replace(/<a /g,'<a data-ferme ')}</ul>`,'Plus').querySelector('[data-cherche]')?.addEventListener('click',()=>cherche());const a=e.target.closest('[aria-current],[href="#"]');if(a){e.preventDefault();scrollTo({top:0})}}}
 nav();
 /* Mention légale, la même partout : <p data-credits></p> dans le pied de page */
 const credits=()=>{for(const n of document.querySelectorAll('[data-credits]'))n.innerHTML='Projet de fan, sans lien avec Bungie. Destiny 2, ses images et ses icônes&nbsp;: © Bungie. Symboles&nbsp;: justrealmilk/destiny-icons (CC0).'};
 document.readyState==='loading'?document.addEventListener('DOMContentLoaded',credits):credits();
 /* Appli installable (dossier appli/) : seulement sur le site */
 if(!surClaude&&location.protocol.startsWith('http')){const t=(n,a)=>document.head.append(Object.assign(document.createElement(n),a));
  t('link',{rel:'manifest',href:base+'../manifest.webmanifest'});t('link',{rel:'apple-touch-icon',href:base+'../appli/icones/icone-180.png'});t('meta',{name:'theme-color',content:'#0b1217'});t('script',{src:base+'../appli/appli.js?v=9f812d49'})}
 return{NOM,logo,cherche:peutChercher?cherche:null,lien,esc,icone,element,classe,doctrine,slot,objet,stats,classes,nav,ferme,pret:Promise.all([pret,pretMots]),note,score,verdict,niveau,rangNiveau,NIVEAUX,vignette,grande,verdictN,roll,carteArme,ligneObjet,versObjet,lienObjet,panneau,mot,mots,CLASSES,ELEMENTS,STATS,connait:h=>!!table?.has(String(h))};
})();
