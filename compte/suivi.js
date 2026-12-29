/* Pastille d'état de l'actualisation automatique, chargée par bungie.js. */
(() => {
  const C = window.D2Compte, esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const st = document.createElement('style');
  st.textContent = `#d2-suivi{position:fixed;left:16px;bottom:16px;z-index:40;display:grid;gap:8px;max-width:min(340px,calc(100vw - 32px));font-size:15px}
#d2-suivi>*{background:var(--panel,#17222a);border:1px solid var(--line,#ffffff2e);border-left:3px solid var(--act,#7fe0d2);color:var(--ink,#f3f6f7);padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px #0008}
#d2-suivi .expire{border-left-color:var(--exo,#e9c845)}#d2-suivi b{display:block}#d2-suivi small{display:block;color:var(--mut,#b4c0c6);font-size:14px}
#d2-suivi button,#d2-suivi a{flex:none;min-height:44px;padding:6px 12px;border:1px solid var(--line,#ffffff2e);background:#ffffff14;color:inherit;cursor:pointer;font:inherit;font-weight:600;text-decoration:none;display:inline-flex;align-items:center}`;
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
    if (n.length) annonce(n.length === 1 ? (armes.length ? 'Nouvelle arme' : 'Nouvelle armure') : n.length + ' nouveaux objets', n.slice(0, 3).map(i => i.name.fr).join(', ') + (n.length > 3 ? '…' : ''), armes.length && !location.pathname.includes('/rolls/') ? ['Voir', racine + 'rolls/index.html' + (armes.length === 1 ? '#arme=' + armes[0].instanceId : '')] : null);
    if (c.loadouts) annonce('Loadouts du jeu mis à jour');
    else if (c.doctrine) annonce('Doctrine mise à jour');
  });
  function expire(oui) {
    z.querySelector('.expire')?.remove(); if (!oui || surCompte()) return;
    const n = document.createElement('div'); n.className = 'expire'; n.innerHTML = '<span><b>Actualisation en pause</b><small>La connexion Bungie dure une heure.</small></span><button type="button">Reprendre</button>';
    n.querySelector('button').onclick = () => { try { C.connexion(); } catch { location.href = racine + 'compte/index.html'; } };
    z.prepend(n);
  }
  addEventListener('d2compte:etat', e => { if (e.detail.etat !== 'erreur') expire(e.detail.etat === 'expire'); });
  C.pret.then(() => { const s = C.statut(); if (s.enLigne && s.configure && s.majA && !s.connecte) expire(true); });
})();
