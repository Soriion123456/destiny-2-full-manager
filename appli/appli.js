/* Appli installable (Android et PC) : bouton « Installer », nouvelle version, service worker. Chargé par common/d2.js, seulement sur le site. Mode d'emploi : README.md */
(() => {
  const racine = new URL('..', document.currentScript.src).href, NOM = D2.NOM, ua = navigator.userAgent;
  const installee = ['standalone', 'window-controls-overlay', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode:${m})`).matches) || navigator.standalone === true;
  const st = document.createElement('style');
  st.textContent = `[data-installer]:empty{display:none}
.inst{display:flex;flex-wrap:wrap;gap:20px 28px;align-items:center;background:var(--panel);padding:30px 32px}.inst img{width:76px;height:76px;flex:none;border-radius:18px}.inst>div{flex:1 1 320px}.inst p{margin:8px 0 0;color:var(--mut);max-width:56ch}
.inst-qr{display:block;width:190px;height:190px;margin:16px 0;background:#fff}.d-pan .inst-pas{margin:12px 0 0;padding-left:22px;display:grid;gap:8px}.d-pan .inst-t{margin:26px 0 8px}.d-pan .inst-t:first-of-type{margin-top:0}
#neuve{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:42;display:flex;align-items:center;gap:14px;width:max-content;max-width:calc(100vw - 24px);padding:10px 10px 10px 18px;background:#17222a;border:1px solid var(--line);border-left:4px solid var(--act);box-shadow:0 6px 24px #0008;font-size:16px;line-height:1.35}#neuve .d-btn{min-height:44px;padding:8px 16px}
@media(max-width:680px){.inst{padding:24px 20px}.inst .d-btn{width:100%}}
@media(display-mode:standalone) and (max-width:680px){#neuve{margin-bottom:62px}}`;
  document.head.append(st);

  /* Service worker : écran « hors ligne » et pages toujours à jour. Guillemets doubles exprès : son adresse ne doit pas recevoir de numéro de version */
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register(racine + "sw.js", {scope: racine, updateViaCache: 'none'}).catch(e => console.warn('Service worker :', e));

  /* ---- Installer ---- */
  let invite = null;
  const android = /Android/.test(ua), iphone = /iPhone|iPad/.test(ua), telephone = android || iphone;
  const PAS = {
    android: /SamsungBrowser|Firefox|OPR\/|EdgA/.test(ua) ? ['Ouvre ce site dans Chrome.', 'Touche « Installer l’appli » au même endroit.'] : ['Ouvre le menu ⋮ de Chrome, en haut à droite.', 'Touche « Installer et créer un raccourci » (ou « Ajouter à l’écran d’accueil » sur un Chrome plus ancien).', 'Touche « Installer ».'],
    iphone: ['Ouvre ce site dans Safari.', 'Touche le bouton Partager, puis « Sur l’écran d’accueil ».'],
    edge: ['Ouvre le menu ··· d’Edge, en haut à droite.', 'Choisis « Autres outils », puis « Applications ».', 'Choisis « Installer ce site en tant qu’application ».'],
    chrome: ['Ouvre le menu ⋮ de Chrome, en haut à droite.', 'Choisis « Caster, enregistrer et partager ».', 'Choisis « Installer la page en tant qu’appli ».'],
    autre: ['Ouvre ce site dans Chrome ou Edge : ton navigateur actuel ne sait pas installer l’appli.', 'Reviens sur cette page et clique sur « Installer l’appli ».']};
  const pas = l => `<ol class="inst-pas">${l.map(x => `<li>${D2.esc(x)}</li>`).join('')}</ol>`;
  const surPC = () => invite ? '<button type="button" class="d-btn go" data-inviter>Installer sur ce PC</button>' : pas(/Edg\//.test(ua) ? PAS.edge : /Chrome\//.test(ua) && !/OPR\//.test(ua) ? PAS.chrome : PAS.autre);
  function aide() {
    D2.panneau(telephone ? `<p>Ton navigateur n’a pas ouvert l’installation tout seul. Voici comment faire :</p>${pas(iphone ? PAS.iphone : PAS.android)}`
      : `<h3 class="inst-t">Sur ce PC</h3>${surPC()}<h3 class="inst-t">Sur ton téléphone Android</h3><p>Scanne ce code avec l’appareil photo, ouvre le site dans Chrome, puis touche « Installer l’appli ».</p><img class="inst-qr" src="${racine}appli/icones/qr.svg" alt="Code QR vers l’adresse du site" width="190" height="190">`, 'Installer ' + NOM);
  }
  async function inviter() {
    const i = invite; if (!i) return aide(); invite = null;
    i.prompt(); const {outcome} = await i.userChoice; if (outcome === 'accepted') { document.querySelector('.d-pan[open]')?.close(); }
  }
  const place = document.querySelector('[data-installer]') || null;
  function montrer() {
    const p = place || document.querySelector('[data-installer]'); if (!p || installee) return;
    p.innerHTML = `<section class="d-section inst"><img src="${racine}appli/icones/icone-192.png" alt="" width="76" height="76"><div><h2>${D2.esc(NOM)} en appli</h2><p>${telephone ? 'Une icône sur ton téléphone et tout l’écran pour toi.' : 'Une icône et une fenêtre à part, sur ton PC et ton téléphone.'} Les mises à jour arrivent toutes seules.</p></div><button type="button" class="d-btn" data-installe>Installer l’appli</button></section>`;
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; });
  addEventListener('appinstalled', () => { invite = null; document.querySelector('.d-pan[open]')?.close(); const p = document.querySelector('[data-installer] .inst p'); if (p) { p.textContent = 'C’est installé. Cherche l’icône ' + NOM + ' avec tes autres applis.'; document.querySelector('[data-installe]')?.remove(); } });
  document.addEventListener('click', e => { if (e.target.closest('[data-inviter]')) inviter(); else if (e.target.closest('[data-installe]')) telephone ? inviter() : aide(); });
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', montrer) : montrer();

  /* ---- Nouvelle version : l'appli installée peut rester ouverte des jours ---- */
  if (installee) {
    const lue = Date.parse(document.lastModified), PAUSE = 6e5; let dernier = Date.now(), refusee = 0;
    const verifier = async () => {
      if (document.hidden || Date.now() - dernier < PAUSE) return; dernier = Date.now();
      try {
        const r = await fetch(location.pathname, {method: 'HEAD', cache: 'no-store'}), m = Date.parse(r.headers.get('last-modified'));
        if (!r.ok || !(m > lue + 1000) || m === refusee || document.getElementById('neuve')) return;
        const n = document.createElement('div'); n.id = 'neuve'; n.setAttribute('role', 'status');
        n.innerHTML = '<span>Nouvelle version disponible</span><button type="button" class="d-btn go">Recharger</button><button type="button" class="d-btn" aria-label="Plus tard">×</button>';
        const [oui, non] = n.querySelectorAll('button'); oui.onclick = () => location.reload(); non.onclick = () => { refusee = m; n.remove(); };
        document.body.append(n);
      } catch {}
    };
    document.addEventListener('visibilitychange', verifier); addEventListener('focus', verifier); setInterval(verifier, PAUSE);
  }
})();
