/* Relais de connexion Bungie pour Catalyst (Cloudflare Workers).
   Il ajoute le code secret aux demandes de connexion, et ne garde rien : la connexion reste dans le navigateur de la personne. */
const BUNGIE = 'https://www.bungie.net/Platform/App/OAuth/Token/';

export default {
  async fetch(req, env) {
    const regle = env.CLIENT_ID && env.CLIENT_SECRET && !env.CLIENT_SECRET.startsWith('colle_ici');
    const permis = req.headers.get('Origin') === env.ORIGINE;
    const rendre = (corps, status = 200) => new Response(corps === null ? null : JSON.stringify(corps), {status, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin',
      ...(permis && {'Access-Control-Allow-Origin': env.ORIGINE, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type'})}});
    if (req.method === 'OPTIONS') return rendre(null, 204);
    if (req.method === 'GET') { // état du serveur ; ?verif demande à Bungie si le code secret est bon, avec un faux code de connexion
      if (!regle || !new URL(req.url).searchParams.has('verif')) return rendre({relais: 'catalyst', pret: !!regle});
      try {
        const r = await fetch(BUNGIE, {method: 'POST', body: new URLSearchParams({grant_type: 'authorization_code', code: 'verif', client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET.trim()}), headers: {Origin: env.ORIGINE}});
        const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
        return rendre({relais: 'catalyst', pret: true, statut: r.status, reponse: j ? {error: j.error, error_description: j.error_description} : 'illisible', type: r.headers.get('content-type'), longueur: env.CLIENT_SECRET.trim().length});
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
    return rendre({access_token: j.access_token, expires_in: j.expires_in, refresh_token: j.refresh_token, refresh_expires_in: j.refresh_expires_in});
  },
};
