/* Page Activités. Données : data/activites.json (outils/generer.py) et data/tutos.json (outils/tutos.py). Adresse : #HASH de l'activité */
(async()=>{
const $=i=>document.getElementById(i),esc=D2.esc,CL=['Titan','Chasseur','Arcaniste'],CLE='d2fm.classe';
let D,T;try{[D,T]=await Promise.all([fetch('data/activites.json?v=0f5fc928').then(r=>r.json()),fetch('data/tutos.json?v=b98160d3').then(r=>r.json())]);await D2.pret}catch{$('vue').innerHTML='<p class="err">Les données ne se chargent pas. Vérifie ta connexion, puis recharge la page.</p>';return}
let cl=1,dif='normal',mode='tuto';try{if(localStorage.getItem('d2fm.act.mode')==='builds')mode='builds';const v=localStorage.getItem(CLE);if(v==='0'||v==='1'||v==='2')cl=+v;if(localStorage.getItem('d2fm.act.dif')==='maitre')dif='maitre'}catch{}
const garde=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},PAR=new Map(D.activites.map(a=>[String(a.hash),a]));
const ob=h=>({hash:h,...D.objets[h]}),slot=h=>D2.slot(ob(h)),nom=h=>esc(D.objets[h].nom),objet=(h,s)=>D2.objet(ob(h),s);
const date=d=>new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}),yt=(v,t)=>`https://www.youtube.com/watch?v=${v}${t?'&t='+t+'s':''}`;
const ext=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`,trouve=()=>PAR.get(decodeURIComponent(location.hash.slice(1)));
const TITRES={helmet:'Casque',arms:'Gantelets',chest:'Torse',legs:'Jambes',classItem:'Objet de classe'},exotique=l=>Object.values(l.armor).find(x=>D.objets[x.hash]?.rare==='exo');

function fiche(x,opt={}){
 const l=x.l,s=l.subclass,e=exotique(l),pk=l.artifact?.perks||[];
 const mods=Object.entries(TITRES).filter(([k])=>l.mods[k]?.length).map(([k,t])=>{const n=new Map();for(const m of l.mods[k])n.set(m.hash,(n.get(m.hash)||0)+1);return `<div><h4>${t}</h4>${[...n].map(([h,c])=>objet(h,c>1?'× '+c:'')).join('')}</div>`}).join('');
 return `<article class="fiche"><div class="res">${x.resultat?`<b>${esc(x.resultat)}</b>`:''}${x.conseil?`<p>${esc(x.conseil)}</p>`:''}<span class="act">${x.vid?`<a class="pt" href="${yt(x.vid)}" target="_blank" rel="noopener">Voir la vidéo</a>`:''}<a class="pt" href="${esc(D2Partage.lien(l))}">Ouvrir dans Loadouts</a></span></div>
<div class="trio"><div><h3>Armes</h3>${['kinetic','energy','power'].map(k=>l.weapons[k]?.hash).filter(Boolean).map(h=>`<div class="arme">${objet(h)}${D.objets[h].roll&&D.objets[h].rare!=='exo'?`<a href="../rolls/#w=${h}">Rolls</a>`:''}</div>`).join('')}</div>
<div><h3>Armure</h3>${e?objet(e.hash):''}${(x.sets||[]).map(t=>`<p class="set"><b>${t.n} pièces ${esc(t.nom)}</b>${t.bonus.map(b=>`<small>${esc(b[1])} : ${esc(b[2])}</small>`).join('')}</p>`).join('')}</div>
<div><h3>Doctrine</h3>${s.super?objet(s.super.hash,s.nom):''}<div class="ico">${['melee','grenade','classAbility','jump'].map(k=>s[k]?.hash).filter(Boolean).map(slot).join('')}</div><h3>Aspects et fragments</h3><div class="ico">${[...s.aspects,...s.fragments].map(o=>slot(o.hash)).join('')}</div>${l.artifact?.item?`<h3>Artéfact</h3><div class="ico">${slot(l.artifact.item.hash)}${pk.map(o=>slot(o.hash)).join('')}</div>`:''}</div></div>
${mods||x.general?`<details${opt.ouvert?' open':''}><summary>Mods d'armure</summary><div class="mods">${mods}${x.general?`<div><h4>Mods de stats</h4>${x.general.map(([h,n])=>objet(h,n>1?'× '+n:'')).join('')}</div>`:''}</div></details>`:''}</article>`}

const visibles=l=>{const m=l.filter(o=>o.c==null||o.c===cl);return m.length?m:l};
function options(l){return `<ul class="opts">${visibles(l).map(o=>`<li><span class="ico">${o.a.map(slot).join('')}</span><span class="noms">${o.a.map(h=>`<span class="${D.objets[h].rare}">${nom(h)}</span>`).join(' <i>et</i> ')}</span>${o.l&&cl===1?`<button type="button" class="pt" data-lo="${o.l}" data-ar="${o.a.find(h=>D.objets[h].rare==='exo')||''}">Loadout</button>`:''}</li>`).join('')}</ul>`}
function carte(b,a){const v=D.videos[a.type],m=dif==='maitre'&&b.maitre,s=b.super?.[cl]?.filter(Boolean);
 return `<li data-nom="${esc(b.nom)}"><h3>${esc(b.nom)}${b.duree?`<small title="Durée de la phase de dégâts">${b.duree} s de dégâts</small>`:''}</h3>${options(m||b.normal)}<p>${esc(b.texte)}</p>${b.eviter?`<p class="ev"><b>À éviter :</b> ${esc(b.eviter)}</p>`:''}${b.superTexte?.[cl]?`<p>${esc(b.superTexte[cl])}</p>`:''}
<div class="bas">${b.debuff.length?`<div><span>Affaiblir</span>${b.debuff.map(d=>d.o?slot(d.o):`<span>${esc(b.debuff.length>1?d.t:d.t.replace(/^ou t/,"T"))}</span>`).join('')}</div>`:''}${s?`<div><span>Super</span>${s.map(slot).join('')}</div>`:''}${ext(yt(v.id,b.t),'Vidéo')}</div></li>`}

function superBloc(){return `<section class="bloc"><h2 class="d-bar">Super conseillé<small>sauf indication du boss</small></h2><div class="duo">${D.defaut[cl].map(([h,s,t])=>`<div>${objet(h)}${objet(s)}${t?`<p>${esc(t[0].toUpperCase()+t.slice(1))}</p>`:''}</div>`).join('')}</div></section>`}
function buildsBloc(){return `<section class="bloc"><h2 class="d-bar">Builds de boss pour ${CL[cl]}<small>complets, tirés d'un guide ou d'une vidéo</small></h2><div class="liens">${D.builds[cl].map(b=>`<a href="../builds/#build=${esc(b.id)}">${b.o.slice(0,2).map(h=>D2.icone(h,40)).join('')}<span><b>${esc(b.titre)}${b.style&&!b.o.some(h=>D.objets[h].nom===b.style)?` · ${esc(b.style)}`:''}</b><small>${b.o.map(nom).join(', ')}</small></span></a>`).join('')}</div></section>`}

function tutoBloc(a){const t=T[a.hash];
 if(!t){const L=[['Prêtre de guerre',1374392663],['Esprit consacré',1042180643],['Morgeth',2122313384]];
  return `<section class="bloc"><h2 class="d-bar">Tuto</h2><p>Le Panthéon enchaîne des boss de raid. Trois ont leur tuto dans leur raid d'origine : ${L.map(([n,h])=>`<a href="#${h}">${n}</a>`).join(', ')}. Pour les autres (Argos, Gahlran, Calus, Premier Insurrectionnel), je n'ai pas encore de tuto vérifié.</p><p><button type="button" class="pt" data-m="builds">Voir les armes par boss</button></p></section>`}
 const E=t.etapes;
 return `<nav class="somm" aria-label="Étapes">${E.map((e,i)=>`<button type="button" data-e="${i}"><i>${i+1}</i>${esc(e.nom)}</button>`).join('')}</nav><ol class="tuto">${E.map((e,i)=>`<li id="etape-${i}"><h3><i>${i+1}</i>${esc(e.nom)}${e.boss?'<small>Boss</small>':''}</h3><p class="but">${esc(e.but)}</p>${e.roles?`<p class="rol"><b>Rôles</b> ${esc(e.roles)}</p>`:''}<ol>${e.pas.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>${e.mort?`<p class="mort"><b>Ce qui vous tue</b> ${esc(e.mort)}</p>`:''}${e.astuce?`<p class="ast"><b>Astuce</b> ${esc(e.astuce)}</p>`:''}${e.boss?`<button type="button" class="pt" data-b="${esc(e.boss)}">Armes conseillées</button>`:''}</li>`).join('')}</ol>
<p class="info src">Résumé de deux guides : ${t.sources.map(([n,u])=>ext(u,esc(n))).join(' et ')}. Tuto non testé en jeu : si une étape ne colle pas, dis-le.</p>`}
function vue(){
 const a=trouve()||D.activites[0],t=a.type;document.title=a.nom+(mode==='tuto'?' : tuto':' : builds conseillés');document.body.dataset.mode=mode;
 $('mode').innerHTML=[['tuto','Tuto'],['builds','Builds']].map(([k,n])=>`<button type="button" data-m="${k}" aria-pressed="${mode===k}">${n}</button>`).join('');
 $('genre').innerHTML=[['raid','Raids'],['donjon','Donjons']].map(([k,n])=>`<button type="button" data-g="${k}" aria-pressed="${t===k}">${n}</button>`).join('');
 $('dif').innerHTML=[['normal','Normal'],['maitre','Maître']].map(([k,n])=>`<button type="button" data-d="${k}" aria-pressed="${dif===k}">${n}</button>`).join('');
 $('liste').innerHTML=D.activites.filter(x=>x.type===t).map(x=>`<li><a class="vue" href="#${x.hash}"${x===a?' aria-current="true"':''}><img src="../rotations/img/${x.img}.webp" alt="">${esc(x.nom)}</a></li>`).join('');
 const boss=`<section class="bloc"><h2 class="d-bar">Boss par boss<small>${t==='raid'?'à 6':'à 3'}, ${dif==='maitre'?'en maître':'en normal'}</small></h2>${dif==='maitre'&&a.boss.some(b=>!b.maitre&&!b.pareil)?'<p class="info">Pour un boss sans conseil propre au mode maître, ce sont les armes du mode normal.</p>':''}<ul class="boss">${a.boss.map(b=>carte(b,a)).join('')}</ul></section>`;
 const f=a.filmes?.[cl];
 $('vue').innerHTML=`<header class="vue tete"><img src="../rotations/img/${a.img}.webp" alt=""><div><h2>${esc(a.nom)}</h2><p>${t==='raid'?'Raid':'Donjon'}${a.ext?` · <span class="ext">${esc(a.ext.join(' ou '))}</span>`:''}</p></div></header>`+(mode==='tuto'?tutoBloc(a):'')+
 (mode==='tuto'?'':f?`<section class="bloc"><h2 class="d-bar">Loadout ${CL[cl]}<small>donjon fini seul et sans mourir par Esoterickk, ${date(f[0].date)}</small></h2>${f.map(x=>fiche(x)).join('')}</section>${boss}`
   :`${boss}<div class="deux">${superBloc()}${buildsBloc()}</div>`);
 const li=$('liste'),c=li.querySelector('[aria-current]')?.parentNode;if(c&&li.scrollWidth>li.clientWidth)li.scrollLeft=c.offsetLeft-li.offsetLeft-li.clientWidth/2+c.offsetWidth/2;
}
const v=D.videos;
$('savoir').innerHTML=`<p><b>Tutos :</b> chaque tuto est résumé de deux guides écrits, cités sous les étapes. Quand ils se contredisent, le détail est retiré ou signalé. Rien n'a été testé en jeu par nous. Les mots du jeu dont je n'ai pas trouvé le nom français restent en anglais ou sont expliqués avec des mots simples.</p><p><b>Armes par boss :</b> elles viennent des deux guides d'Aegis, ${ext(yt(v.raid.id),'raids')} (${date(v.raid.date)}) et ${ext(yt(v.donjon.id),'donjons')} (${date(v.donjon.date)}). Aegis les a testées en escouade, sur chaque boss.</p>
<p><b>Loadouts de donjon :</b> ce sont les loadouts exacts partagés par Esoterickk sous ses vidéos de donjons finis seul et sans mourir.</p><p><b>Ce qui manque :</b></p><ul>
<li>Seuls les boss avec une phase de dégâts ont un conseil. Pour les autres étapes, je n'ai pas trouvé de source fiable.</li>
<li>En raid, Aegis ne partage que des loadouts Chasseur. Pour Titan et Arcaniste, tu as les armes, le super et des builds de boss complets, mais pas un loadout filmé dans ce raid.</li>
<li>Les armes qui comptent sur Carquois de Moebius ne s'affichent que pour le Chasseur.</li>
<li>Les loadouts partagés donnent les mods, pas les totaux de stats.</li>
<li>Crypt Security, Explicator, Herald of Finality et quelques boss de donjon gardent leur nom anglais : je n'ai pas trouvé leur nom français dans les données du jeu.</li></ul>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-g],[data-d],[data-lo],[data-m],[data-e],[data-b]');if(!b)return;const d=b.dataset;
 if(d.g){location.hash=D.activites.find(a=>a.type===d.g).hash}
 else if(d.m||d.b){mode=d.m||'builds';garde('d2fm.act.mode',mode);vue();if(d.b)document.querySelector(`.boss>li[data-nom="${CSS.escape(d.b)}"]`)?.scrollIntoView({block:'center'});else if(scrollY>200)scrollTo(0,0)}
 else if(d.e)$('etape-'+d.e).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 else if(d.d){dif=d.d;garde('d2fm.act.dif',dif);vue()}
 else{const x=D.aegis[d.lo],W=Object.values(x.l.weapons).map(o=>o.hash),ex=W.find(h=>D.objets[h].rare==='exo'),ar=+d.ar;
  D2.panneau(`<p>Loadout de boss partagé par Aegis pour le Chasseur.${ar&&ex&&!W.includes(ar)?` Ici, prends <b>${nom(ar)}</b> à la place de ${nom(ex)}.`:''}</p>${fiche(x,{ouvert:true})}`,x.l.name)}});
D2.classes($('classes'),cl,c=>{cl=c;garde(CLE,c);vue()});
addEventListener('hashchange',()=>{vue();if(scrollY>200)scrollTo(0,0)});vue();
})();
