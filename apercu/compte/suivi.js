/* Pastille d'état de l'actualisation automatique, chargée par bungie.js. */
(() => {
  const C = window.D2Compte, esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const st = document.createElement('style');
  st.textContent = `#d2-suivi{position:fixed;left:16px;bottom:16px;z-index:40;display:grid;gap:8px;max-width:min(340px,calc(100vw - 32px));font-size:15px}
#d2-suivi>*{background:#17222a;border:1px solid var(--line,#ffffff2e);border-left:3px solid var(--act,#7fe0d2);color:var(--ink,#f3f6f7);padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px #0008}
#d2-suivi .expire{border-left-color:var(--exo,#e9c845)}#d2-suivi b{display:block}#d2-suivi small{display:block;color:var(--mut,#b4c0c6);font-size:14px}
#d2-suivi button,#d2-suivi a{flex:none;min-height:44px;padding:6px 12px;border:1px solid var(--line,#ffffff2e);background:#ffffff14;color:inherit;cursor:pointer;font:inherit;font-weight:600;text-decoration:none;display:inline-flex;align-items:center}
#d2-suivi .fermer{border:0;background:none;padding:6px 8px;margin:0 -8px 0 -8px;font-size:20px}
@media(max-width:700px){#d2-suivi{left:8px;right:8px;bottom:auto;top:8px;max-width:none}}`;
  const z = document.createElement('div'); z.id = 'd2-suivi'; z.setAttribute('role', 'status');
  document.head.append(st); const poser = () => document.body.append(z); document.body ? poser() : addEventListener('DOMContentLoaded', poser);
  const racine = new URL('..', document.currentScript.src).href, surCompte = () => location.pathname.includes('/compte/');
  const EQ = ['kinetic', 'energy', 'power', 'helmet', 'arms', 'chest', 'legs', 'classItem'];
  function annonce(titre, detail, lien) {
    const n = document.createElement('div'); n.innerHTML = `<span><b>${esc(titre)}</b>${detail ? `<small>${esc(detail)}</small>` : ''}</span>${lien ? `<a href="${esc(lien[1])}">${esc(lien[0])}</a>` : ''}`;
    z.append(n); while (z.querySelectorAll(':scope>:not(.expire)').length > 3) z.querySelector(':scope>:not(.expire)').remove();
    setTimeout(() => n.remove(), 12000);
  }
  addEventListener('d2compte:maj', e => {
    const c = e.detail.changements; if (!c) return;
    const n = c.nouveaux.filter(i => EQ.includes(i.slot)), armes = n.filter(i => EQ.indexOf(i.slot) < 3);
    if (n.length) annonce(n.length === 1 ? (armes.length ? 'Nouvelle arme' : 'Nouvelle armure') : n.length + ' nouveaux drops', n.slice(0, 3).map(i => i.name.fr).join(', ') + (n.length > 3 ? '…' : ''), armes.length && !location.pathname.includes('/rolls/') ? [armes.length === 1 ? 'Voir le roll' : 'Voir mes armes', racine + 'rolls/index.html' + (armes.length === 1 ? '#arme=' + armes[0].instanceId : '')] : !armes.length && !location.pathname.includes('/loadouts/') ? ['Comparer à mes loadouts', racine + 'loadouts/index.html'] : null);
    if (c.loadouts) annonce('Loadouts du jeu mis à jour');
    else if (c.doctrine) annonce('Doctrine mise à jour');
  });
  const vue = () => { try { return !!sessionStorage.getItem('d2fm.compte.pauseVue'); } catch { return false; } };
  function expire(oui) {
    z.querySelector('.expire:not(.panne)')?.remove(); if (!oui) { try { sessionStorage.removeItem('d2fm.compte.pauseVue'); } catch {} return; }
    if (surCompte() || /\/(loadouts|inventaire)\//.test(location.pathname) || vue()) return; // ces pages ont leur propre bouton « Se reconnecter »
    const n = document.createElement('div'); n.className = 'expire'; n.innerHTML = '<span><b>Actualisation en pause</b><small>Reconnecte-toi à Bungie pour continuer.</small></span><button type="button" class="reprendre">Reprendre</button><button type="button" class="fermer" aria-label="Fermer">×</button>';
    n.querySelector('.fermer').onclick = () => { try { sessionStorage.setItem('d2fm.compte.pauseVue', '1'); } catch {} n.remove(); };
    n.querySelector('.reprendre').onclick = () => { try { C.connexion(); } catch { location.href = racine + 'compte/index.html'; } };
    z.prepend(n);
  }
  /* Bungie en panne ou en maintenance : une seule pastille, retirée dès que la lecture remarche */
  let rates = 0;
  addEventListener('d2compte:etat', e => {
    const x = e.detail; let n = z.querySelector('.panne'); if (x.etat !== 'erreur') { rates = 0; n?.remove(); return; }
    if (surCompte() || n || (++rates < 2 && x.code !== 'maintenance')) return;
    const quand = C.statut().majA, h = quand && new Date(quand).toLocaleString('fr-FR', {weekday: 'long', hour: '2-digit', minute: '2-digit'});
    n = document.createElement('div'); n.className = 'panne expire'; n.innerHTML = `<span><b>${x.code === 'maintenance' ? 'Bungie est en maintenance' : 'Bungie ne répond pas'}</b><small>${h ? `Tes infos datent de ${esc(h)}. ` : ''}Le site réessaie tout seul.</small></span><button type="button" class="fermer" aria-label="Fermer">×</button>`;
    n.querySelector('.fermer').onclick = () => { n.hidden = true; n.style.display = 'none'; }; z.prepend(n);
  });
  addEventListener('d2compte:etat', e => { if (e.detail.etat !== 'erreur') expire(e.detail.etat === 'expire'); });
  C.pret.then(() => { const s = C.statut(); if (s.enLigne && s.configure && s.majA && !s.connecte) expire(true); });
})();
