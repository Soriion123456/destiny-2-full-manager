/* Relais de connexion Bungie pour Catalyst (Cloudflare Workers).
   1. Connexion : il ajoute le code secret aux demandes, et n'en garde rien. La connexion reste dans le navigateur de la personne.
   2. Synchronisation (/synchro) : si la personne l'active, il garde ses loadouts et sa liste « À chercher », rangés par compte Bungie.
      La clé d'accès est signée avec le code secret, et donnée seulement après une connexion acceptée par Bungie. */
import {DurableObject} from 'cloudflare:workers';
const BUNGIE = 'https://www.bungie.net/Platform/App/OAuth/Token/';

const MAX = 1500000, enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cleHmac = env => crypto.subtle.importKey('raw', enc.encode('synchro:' + env.CLIENT_SECRET.trim()), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
async function donnerCle(env, id, duree) {
  const corps = `${id}.${Date.now() + duree}`;
  return `${corps}.${b64(await crypto.subtle.sign('HMAC', await cleHmac(env), enc.encode(corps)))}`;
}
/** Numéro de compte Bungie si la clé est bonne, sinon null. */
async function lireCle(env, cle) {
  const m = /^(\d{1,20})\.(\d{13})\.([\w-]{43})$/.exec(cle || ''); if (!m || +m[2] < Date.now()) return null;
  const sig = Uint8Array.from(atob(m[3].replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0));
  return await crypto.subtle.verify('HMAC', await cleHmac(env), sig, enc.encode(`${m[1]}.${m[2]}`)) ? m[1] : null;
}

/** Un casier par compte Bungie. `v` augmente à chaque écriture : une écriture faite sur une ancienne version est refusée. */
export class Casier extends DurableObject {
  async lire() { return await this.ctx.storage.get('d') || {v: 0, donnees: null}; }
  async ecrire(v, donnees) {
    const a = await this.lire(); if (a.v !== v) return {ok: false, ...a};
    await this.ctx.storage.put('d', {v: v + 1, donnees}); return {ok: true, v: v + 1};
  }
  async effacer() { await this.ctx.storage.deleteAll(); }
}

async function synchro(req, env, rendre) {
  const id = await lireCle(env, (req.headers.get('Authorization') || '').replace(/^Bearer /, ''));
  if (!id) return rendre({error: 'cle_synchro'}, 401);
  const casier = env.CASIERS.get(env.CASIERS.idFromName(id));
  if (req.method === 'GET') return rendre(await casier.lire());
  if (req.method === 'DELETE') { await casier.effacer(); return rendre({ok: true}); }
  if (req.method !== 'PUT') return rendre({error: 'methode'}, 405);
  const t = await req.text(); if (enc.encode(t).length > MAX) return rendre({error: 'trop_gros'}, 413);
  let d; try { d = JSON.parse(t); } catch {}
  if (!Number.isInteger(d?.v) || typeof d.donnees !== 'object' || !d.donnees) return rendre({error: 'demande'}, 400);
  const r = await casier.ecrire(d.v, d.donnees); return rendre(r, r.ok ? 200 : 409);
}

export default {
  async fetch(req, env) {
    const regle = env.CLIENT_ID && env.CLIENT_SECRET && !env.CLIENT_SECRET.startsWith('colle_ici');
    const permis = req.headers.get('Origin') === env.ORIGINE;
    const rendre = (corps, status = 200) => new Response(corps === null ? null : JSON.stringify(corps), {status, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin',
      ...(permis && {'Access-Control-Allow-Origin': env.ORIGINE, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '7200'})}});
    if (req.method === 'OPTIONS') return rendre(null, 204);
    if (new URL(req.url).pathname === '/synchro') {
      if (!permis) return rendre({error: 'origine'}, 403);
      if (!regle) return rendre({error: 'relais_non_regle'}, 500);
      try { return await synchro(req, env, rendre); } catch { return rendre({error: 'synchro_indisponible'}, 503); }
    }
    if (req.method === 'GET') { // état du serveur ; ?verif demande à Bungie si le code secret est bon, avec un faux code de connexion
      if (!regle || !new URL(req.url).searchParams.has('verif')) return rendre({relais: 'catalyst', pret: !!regle, synchro: !!env.CASIERS});
      try {
        const r = await fetch(BUNGIE, {method: 'POST', body: new URLSearchParams({grant_type: 'authorization_code', code: 'verif', client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET.trim()}), headers: {Origin: env.ORIGINE}});
        const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
        return rendre({relais: 'catalyst', pret: true, statut: r.status, reponse: j ? {error: j.error, error_description: j.error_description} : 'illisible', type: r.headers.get('content-type')});
      } catch (e) { return rendre({relais: 'catalyst', pret: true, panne: String(e)}); }
    }
    if (req.method !== 'POST') return rendre({error: 'methode'}, 405);
    if (!permis) return rendre({error: 'origine'}, 403);
    if (!regle) return rendre({error: 'relais_non_regle'}, 500);

    let d; try { d = await req.json(); } catch {}
    const texte = v => typeof v === 'string' && v.length > 0 && v.length < 5000;
    const corps = new URLSearchParams({client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET.trim()});
    if (texte(d?.code)) { corps.set('grant_type', 'authorization_code'); corps.set('code', d.code); }
    else if (texte(d?.refresh_token)) { corps.set('grant_type', 'refresh_token'); corps.set('refresh_token', d.refresh_token); }
    else return rendre({error: 'demande'}, 400);

    let r, j;
    try { r = await fetch(BUNGIE, {method: 'POST', body: corps, headers: {Origin: env.ORIGINE}}); j = await r.json(); }
    catch { return rendre({error: 'bungie_injoignable'}, 502); }
    if (!r.ok || !j.access_token) return rendre({error: String(j.error || 'refus'), error_description: String(j.error_description || '')}, r.ok ? 502 : r.status);
    const cleSynchro = /^\d{1,20}$/.test(String(j.membership_id || '')) && env.CASIERS ? await donnerCle(env, String(j.membership_id), (Number(j.expires_in) || 3600) * 1000 + 600000).catch(() => undefined) : undefined;
    return rendre({synchro: cleSynchro, access_token: j.access_token, expires_in: j.expires_in, refresh_token: j.refresh_token, refresh_expires_in: j.refresh_expires_in});
  },
};
