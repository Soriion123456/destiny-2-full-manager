/* Page Activités. Données : data/activites.json (outils/generer.py) et data/tutos.json (outils/tutos.py). Adresse : #HASH de l'activité */
(async()=>{
const $=i=>document.getElementById(i),esc=D2.esc,CL=['Titan','Chasseur','Arcaniste'],CLE='d2fm.classe';
let D,T,X;try{[D,T,X]=await Promise.all([fetch('data/activites.json?v=f63da47b').then(r=>r.json()),fetch('data/tutos.json?v=4cb6081e').then(r=>r.json()),fetch('data/schemas.json?v=b94ea452').then(r=>r.json())]);await D2.pret}catch{$('vue').innerHTML='<p class="err">Les données ne se chargent pas. Vérifie ta connexion, puis recharge la page.</p>';return}
let cl=1,dif='normal',mode='tuto';try{if(localStorage.getItem('d2fm.act.mode')==='builds')mode='builds';const v=localStorage.getItem(CLE);if(v==='0'||v==='1'||v==='2')cl=+v;if(localStorage.getItem('d2fm.act.dif')==='maitre')dif='maitre'}catch{}
document.body.insertAdjacentHTML('beforeend',X.ic);
const garde=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},PAR=new Map(D.activites.map(a=>[String(a.hash),a]));
const ob=h=>({hash:h,...D.objets[h]}),nom=h=>esc(D.objets[h].nom);
/* Une arme ou une armure exotique ouvre sa page (`page` vient de outils/liens.py) ; le reste garde sa bulle */
const page=h=>{const p=D.objets[h].page;return p?D2.versObjet(...p):null},ouvre=(html,h)=>{const u=page(h);return u?html.replace('<button type="button"',`<a href="${esc(u)}"`).replace('data-bulle ','').replace(/<\/button>$/,'</a>'):html};
const slot=h=>ouvre(D2.slot(ob(h)),h),objet=(h,s)=>ouvre(D2.objet(ob(h),s),h);
const date=d=>new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}),yt=(v,t)=>`https://www.youtube.com/watch?v=${v}${t?'&t='+t+'s':''}`;
const ext=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`,trouve=()=>PAR.get(decodeURIComponent(location.hash.slice(1)));
const TITRES={helmet:'Casque',arms:'Gantelets',chest:'Torse',legs:'Jambes',classItem:'Objet de classe'},exotique=l=>Object.values(l.armor).find(x=>D.objets[x.hash]?.rare==='exo');

function fiche(x,opt={}){
 const l=x.l,s=l.subclass,e=exotique(l),pk=l.artifact?.perks||[];
 const mods=Object.entries(TITRES).filter(([k])=>l.mods[k]?.length).map(([k,t])=>{const n=new Map();for(const m of l.mods[k])n.set(m.hash,(n.get(m.hash)||0)+1);return `<div><h4>${t}</h4>${[...n].map(([h,c])=>objet(h,c>1?'× '+c:'')).join('')}</div>`}).join('');
 return `<article class="fiche"><div class="res">${x.resultat?`<b>${esc(x.resultat)}</b>`:''}${x.conseil?`<p>${esc(x.conseil)}</p>`:''}<span class="act">${x.vid?`<a class="pt" href="${yt(x.vid)}" target="_blank" rel="noopener">Voir la vidéo</a>`:''}<a class="pt" href="${esc(D2Partage.lien(l))}">Ouvrir dans Loadouts</a></span></div>
<div class="trio"><div><h3>Armes</h3>${['kinetic','energy','power'].map(k=>l.weapons[k]?.hash).filter(Boolean).map(h=>`<div class="arme">${objet(h)}</div>`).join('')}</div>
<div><h3>Armure</h3>${e?objet(e.hash):''}${(x.sets||[]).map(t=>`<p class="set"><b>${t.n} pièces ${esc(t.nom)}</b>${t.bonus.map(b=>`<small>${esc(b[1])} : ${esc(b[2])}</small>`).join('')}</p>`).join('')}</div>
<div><h3>Doctrine</h3>${s.super?objet(s.super.hash,s.nom):''}<div class="ico">${['melee','grenade','classAbility','jump'].map(k=>s[k]?.hash).filter(Boolean).map(slot).join('')}</div><h3>Aspects et fragments</h3><div class="ico">${[...s.aspects,...s.fragments].map(o=>slot(o.hash)).join('')}</div>${l.artifact?.item?`<h3>Artéfact</h3><div class="ico">${slot(l.artifact.item.hash)}${pk.map(o=>slot(o.hash)).join('')}</div>`:''}</div></div>
${mods||x.general?`<details${opt.ouvert?' open':''}><summary>Mods d'armure</summary><div class="mods">${mods}${x.general?`<div><h4>Mods de stats</h4>${x.general.map(([h,n])=>objet(h,n>1?'× '+n:'')).join('')}</div>`:''}</div></details>`:''}</article>`}

const visibles=l=>{const m=l.filter(o=>o.c==null||o.c===cl);return m.length?m:l};
/* Vignette d'une version jumelle quand la nôtre n'en a pas */
const JUM={3615748501:649691506,3661051060:593808239};
const arme=(h,tag)=>{const o=D.objets[h],k=D2.carteArme({hash:h,nom:o.nom,sous:esc(o.type),tag,exo:o.rare==='exo',...(page(h)?{href:page(h)}:{})});return JUM[h]?k.replace(`armes/${h}.webp`,`armes/${JUM[h]}.webp`):k};
function options(l){return `<ul class="d-armes choix">${visibles(l).map((o,i,L)=>`<li class="${o.a.length>1?'combo':''}">${o.a.map((h,j)=>arme(h,j?'Avec':L.length>1?'Choix '+(i+1):'Conseillé')).join('')}${o.l&&cl===1?`<button type="button" class="pt" data-lo="${o.l}" data-ar="${o.a.find(h=>D.objets[h].rare==='exo')||''}">Voir le loadout</button>`:''}</li>`).join('')}</ul>`}
function carte(b,a){const v=D.videos[a.type],m=dif==='maitre'&&b.maitre,s=b.super?.[cl]?.filter(Boolean),e=T[a.hash]?.etapes.findIndex(x=>x.boss===b.nom)??-1;
 return `<article class="boss" data-nom="${esc(b.nom)}"><h2>${esc(b.nom)}${b.duree?`<small title="Durée de la phase de dégâts">${b.duree} s de dégâts</small>`:''}</h2><p class="but">${esc(b.texte)}</p>${options(m||b.normal)}${b.eviter?`<p class="mort"><b>À éviter</b> ${esc(b.eviter)}</p>`:''}${b.superTexte?.[cl]?`<p>${esc(b.superTexte[cl])}</p>`:''}
<div class="bas">${s?`<div><h3>Super</h3><span class="ico">${s.map(slot).join('')}</span></div>`:''}${b.debuff.length?`<div><h3>Affaiblir le boss</h3><span class="ico">${b.debuff.map(d=>d.o?slot(d.o):`<span>${esc(b.debuff.length>1?d.t:d.t.replace(/^ou t/,"T"))}</span>`).join('')}</span></div>`:''}<span class="act">${e>=0?`<button type="button" class="pt" data-e="${e}" data-m="tuto">Voir le tuto</button>`:''}<a class="pt" href="${yt(v.id,b.t)}" target="_blank" rel="noopener">Vidéo d'Aegis</a></span></div></article>`}

function superBloc(){return `<section class="bloc"><h2 class="d-bar">Super conseillé<small>sauf indication du boss</small></h2><div class="duo">${D.defaut[cl].map(([h,s,t])=>`<div>${objet(h)}${objet(s)}${t?`<p>${esc(t[0].toUpperCase()+t.slice(1))}</p>`:''}</div>`).join('')}</div></section>`}
function buildsBloc(){return `<section class="bloc"><h2 class="d-bar">Builds de boss pour ${CL[cl]}<small>complets, tirés d'un guide ou d'une vidéo</small></h2><div class="liens">${D.builds[cl].map(b=>`<a href="../builds/#build=${esc(b.id)}">${b.o.slice(0,2).map(h=>D2.icone(h,40)).join('')}<span><b>${esc(b.titre)}${b.style&&!b.o.some(h=>D.objets[h].nom===b.style)?` · ${esc(b.style)}`:''}</b><small>${b.o.filter(h=>D.objets[h].nom!==b.titre).map(nom).join(', ')}</small></span></a>`).join('')}</div></section>`}

function tutoBloc(a){const t=T[a.hash];
 if(!t){const L=[['Prêtre de guerre',1374392663],['Esprit consacré',1042180643],['Morgeth',2122313384]];
  return `<section class="bloc"><h2 class="d-bar">Tuto</h2><p>Le Panthéon enchaîne des boss de raid. Trois ont leur tuto dans leur raid d'origine : ${L.map(([n,h])=>`<a href="#${h}">${n}</a>`).join(', ')}. Pour les autres (Argos, Gahlran, Calus, Premier Insurrectionnel), je n'ai pas encore de tuto vérifié.</p><p><button type="button" class="pt" data-m="builds">Voir les armes par boss</button></p></section>`}
 const E=t.etapes,e=E[et],n=E.length,x=X.t[a.hash][et];const esc=v=>D2.esc(v).replace(/ ([:?!»])/g,'\u00a0$1').replace(/« /g,'«\u00a0').replace(/(\d) (s|min|%)(?![\wÀ-ÿ])/g,'$1\u00a0$2');
 return `<div class="zone">${rail(E,'Étapes')}<div><article class="etape"><p class="num">Étape ${et+1} sur ${n}${e.boss?' <span>Boss</span>':''}</p><h2>${esc(e.nom)}</h2><p class="but">${esc(e.but)}</p>${e.roles?`<p class="rol"><b>Rôles</b> ${esc(e.roles)}</p>`:''}<div class="corps"><div class="schemas">${x.s.map(([t,g,l])=>`<figure><h3>${esc(t)}</h3>${g}${l?`<figcaption>${esc(l)}</figcaption>`:''}</figure>`).join('')}</div><div><ol class="pas">${e.pas.map((p,i)=>`<li><i aria-hidden="true">${i+1}</i><span>${esc(p)}</span></li>`).join('')}</ol>${e.mort?`<p class="mort"><b>Ce qui vous tue</b> ${esc(e.mort)}</p>`:''}${e.astuce?`<p class="ast"><b>Astuce</b> ${esc(e.astuce)}</p>`:''}${lexique(x.m,esc)}</div></div>${x.g?`<section class="signes"><h3>${x.g.length>1?'Où sont les signes':esc(x.g[0][0])}</h3><div${x.g.length>1?' class="gr"':''}>${x.g.map(([t,l])=>`<div>${x.g.length>1?`<h4>${esc(t)}</h4>`:''}<ul${l.length<6?' class="peu"':''}>${l.map(([k,n,en,d,p])=>`<li title="${esc(d)}"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(d)}"><use href="#s-${k}"/></svg><b>${esc(n)}</b><small lang="en">${esc(en)}</small>${p?`<em>${esc(p)}</em>`:''}</li>`).join('')}</ul></div>`).join('')}</div><p class="info">Sous le nom français, le mot anglais que disent beaucoup de joueurs. Signes redessinés par nous, en plus simple que dans le jeu.</p></section>`:''}
<div class="suite">${et?`<button type="button" class="pt" data-e="${et-1}">Précédente</button>`:''}${e.boss?`<button type="button" class="pt" data-b="${esc(e.boss)}">Armes conseillées</button>`:''}${et<n-1?`<button type="button" class="pt go" data-e="${et+1}">Suivante : ${esc(E[et+1].nom)}</button>`:''}</div></article>
<p class="info src">Résumé de ${t.sources.length>2?'trois':'deux'} guides : ${t.sources.map(([n,u])=>ext(u,esc(n))).join(' et ')}. Schémas dessinés par nous, pas à l'échelle. Images des ennemis © Bungie. Tuto non testé en jeu : si une étape ne colle pas, dis-le.</p></div></div>`}
/* Ennemis de l'étape (images officielles de Bungie, icône dessous si l'image manque), puis les autres mots */
const lexique=(m,esc)=>{const bl=(t,l,c)=>l.length?`<section class="lex ${c}"><h3>${t}</h3><dl>${l.map(([w,k,d,i])=>`<div>${i?'<span class="ph">':''}<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-${k}" width="48" height="48" stroke="#fff" stroke-width="3"/></svg>${i?`<img src="${esc(i)}" alt="" loading="lazy" onerror="this.remove()"></span>`:''}<dt>${esc(w)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section>`:'';return bl('Les ennemis',m.filter(x=>x[3]),'enn')+bl("C'est quoi ?",m.filter(x=>!x[3]),'')};
const rail=(l,t)=>`<nav class="rail" aria-label="${t}">${l.map((e,i)=>`<button type="button" data-e="${i}"${i===et?' aria-current="step"':''}><i>${i+1}</i><span>${esc(e.nom)}</span></button>`).join('')}</nav>`;
/* Grande image officielle (fiche de fin d'activité chez Bungie), notre image dessous si elle manque */
const fond=a=>{const n=a.img,l=new URL(`../rotations/img/${n}.webp`,location.href);return (a.hash==='pantheon'?'':`url('https://www.bungie.net/img/destiny_content/pgcr/${/^(europa|30th)/.test(n)?n:n.replace(/-/g,'_')}.jpg'),`)+`url('${l}')`};
let et=0,vu;
function vue(){
 const a=trouve()||D.activites[0],t=a.type;if(vu!==a){vu=a;et=0}
 document.title=a.nom+(mode==='tuto'?' : tuto':' : builds conseillés');document.body.dataset.mode=mode;
 const bt=(k,n,at,ok)=>`<button type="button" data-${at}="${k}" aria-pressed="${ok}">${n}</button>`;
 $('mode').innerHTML=bt('tuto','Tuto','m',mode==='tuto')+bt('builds','Builds','m',mode==='builds');
 $('dif').innerHTML=bt('normal','Normal','d',dif==='normal')+bt('maitre','Maître','d',dif==='maitre');
 $('heros').style.setProperty('--g',fond(a));
 $('heros').innerHTML=`<div class="large"><div class="d-onglets" role="group" aria-label="Type d'activité">${bt('raid','Raids','g',t==='raid')}${bt('donjon','Donjons','g',t==='donjon')}</div><p class="ty">${t==='raid'?'Raid':'Donjon'}${a.ext?`<span class="ext">${esc(a.ext.join(' ou '))}</span>`:''}</p><h1>${esc(a.nom)}</h1><ul class="liste pied" id="liste">${D.activites.filter(x=>x.type===t).map(x=>`<li><a href="#${x.hash}"${x===a?' aria-current="true"':''}><img src="../rotations/img/${x.img}.webp" alt=""><span>${esc(x.nom)}</span></a></li>`).join('')}</ul></div>`;
 if(mode==='tuto')$('vue').innerHTML=tutoBloc(a);
 else{et=Math.min(et,a.boss.length-1);const b=a.boss[et],f=a.filmes?.[cl];
  $('vue').innerHTML=`<div class="zone">${rail(a.boss,'Boss')}<div>${carte(b,a)}<p class="info src">Armes pour une escouade ${t==='raid'?'de 6':'de 3'}, ${dif==='maitre'?'en maître':'en normal'}.${dif==='maitre'&&!b.maitre&&!b.pareil?" Pas de conseil propre au mode maître pour ce boss : ce sont les armes du mode normal.":''}</p></div></div>`+
  (f?`<section class="bloc"><h2 class="d-bar">Loadout ${CL[cl]}<small>donjon fini seul et sans mourir par Esoterickk, ${date(f[0].date)}</small></h2>${f.map(x=>fiche(x)).join('')}</section>`:`<div class="deux">${superBloc()}${buildsBloc()}</div>`)}
 for(const li of document.querySelectorAll('.liste,.rail')){const c=li.querySelector('[aria-current]');if(c&&li.scrollWidth>li.clientWidth)li.scrollLeft+=c.getBoundingClientRect().left-li.getBoundingClientRect().left-(li.clientWidth-c.offsetWidth)/2}
}
/* Après un changement d'étape, remonter au titre si on l'a dépassé */
const haut=()=>{const y=$('vue').getBoundingClientRect().top-70;if(y<0)scrollBy(0,y)};
const v=D.videos;
$('savoir').innerHTML=`<p><b>Tutos :</b> chaque tuto est résumé de deux guides écrits, cités sous les étapes. Quand ils se contredisent, le détail est retiré ou signalé. Rien n'a été testé en jeu par nous. Les schémas sont dessinés par nous : ils montrent le principe, pas la vraie forme des salles. Les mots du jeu dont je n'ai pas trouvé le nom français restent en anglais ou sont expliqués avec des mots simples.</p><p><b>Armes par boss :</b> elles viennent des deux guides d'Aegis, ${ext(yt(v.raid.id),'raids')} (${date(v.raid.date)}) et ${ext(yt(v.donjon.id),'donjons')} (${date(v.donjon.date)}). Aegis les a testées en escouade, sur chaque boss.</p>
<p><b>Loadouts de donjon :</b> ce sont les loadouts exacts partagés par Esoterickk sous ses vidéos de donjons finis seul et sans mourir.</p><p><b>Ce qui manque :</b></p><ul>
<li>Seuls les boss avec une phase de dégâts ont un conseil. Pour les autres étapes, je n'ai pas trouvé de source fiable.</li>
<li>En raid, Aegis ne partage que des loadouts Chasseur. Pour Titan et Arcaniste, tu as les armes, le super et des builds de boss complets, mais pas un loadout filmé dans ce raid.</li>
<li>Les armes qui comptent sur Carquois de Moebius ne s'affichent que pour le Chasseur.</li>
<li>Les loadouts partagés donnent les mods, pas les totaux de stats.</li>
<li>Crypt Security, Explicator, Herald of Finality et quelques boss de donjon gardent leur nom anglais : je n'ai pas trouvé leur nom français dans les données du jeu.</li></ul>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-g],[data-d],[data-lo],[data-m],[data-e],[data-b]');if(!b)return;const d=b.dataset;
 if(d.g){location.hash=D.activites.find(a=>a.type===d.g).hash}
 else if(d.m||d.b||d.e){const a=trouve()||D.activites[0];
  if(d.b){mode='builds';et=a.boss.findIndex(x=>x.nom===d.b)}
  else if(d.m){const L=T[a.hash]?.etapes,x=mode==='tuto'?a.boss.findIndex(y=>y.nom===L?.[et]?.boss):L?L.findIndex(y=>y.boss===a.boss[et].nom):0;if(d.m!==mode)et=Math.max(0,x);mode=d.m}
  else et=+d.e;
  garde('d2fm.act.mode',mode);vue();haut();if(d.e)document.querySelector('.rail [aria-current]')?.focus({preventScroll:true})}
 else if(d.d){dif=d.d;garde('d2fm.act.dif',dif);vue()}
 else{const x=D.aegis[d.lo],W=Object.values(x.l.weapons).map(o=>o.hash),ex=W.find(h=>D.objets[h].rare==='exo'),ar=+d.ar;
  D2.panneau(`<p>Loadout de boss partagé par Aegis pour le Chasseur.${ar&&ex&&!W.includes(ar)?` Ici, prends <b>${nom(ar)}</b> à la place de ${nom(ex)}.`:''}</p>${fiche(x,{ouvert:true})}`,x.l.name)}});
D2.classes($('classes'),cl,c=>{cl=c;garde(CLE,c);vue()});
addEventListener('hashchange',()=>{vue();scrollTo(0,0)});vue();
})();
