/* Quelle rotation est active à un instant donné. Sans interface. `data` = data/rotations.json, `t` = millisecondes.
   Tout change à 17:00 UTC, été comme hiver : le mardi pour la semaine, chaque jour pour les secteurs oubliés. */
const D2Rotations = (() => {
  const H = 3600000, J = 24 * H, S = 7 * J, mod = (a, n) => ((a % n) + n) % n;
  const rang = (t, debut, pas) => Math.floor((t - Date.parse(debut)) / pas), prend = (l, i) => l[mod(i, l.length)];
  /** Semaine numéro s (0 = celle du 9 juin 2026) */
  function semaine(data, s) {
    const debut = Date.parse(data.semaine0) + s * S;
    return {s, debut, fin: debut + S, raids: [prend(data.raids, s), prend(data.raids, s + 4)], donjons: [prend(data.donjons, s), prend(data.donjons, s + 4)],
      alerte: prend(data.alertes, s), reprise: prend(data.reprises, s + 1), rappel: prend(data.rappels, s)};
  }
  const numero = (data, t) => rang(t, data.semaine0, S);
  function jour(data, t) {
    const d = rang(t, data.jour0, J), debut = Date.parse(data.jour0) + d * J;
    return {debut, fin: debut + J, secteurs: data.secteurs.map(x => ({dest: x.dest, ...prend(x.liste, d)}))};
  }
  /** Distorsion en cours, puis les `n` suivantes */
  function heures(data, t, n = 6) {
    const h = rang(t, data.heure0, H), debut = Date.parse(data.heure0);
    return Array.from({length: n + 1}, (_, i) => ({debut: debut + (h + i) * H, fin: debut + (h + i + 1) * H, ...prend(data.distorsions, h + i)}));
  }
  /** Xûr : du vendredi au mardi, 17:00 UTC */
  function xur(data, t) {
    const {debut, fin} = semaine(data, numero(data, t)), arrivee = debut + 3 * J;
    return {la: t >= arrivee, arrivee, depart: fin};
  }
  /** Compare avec Bungie. Le jeu marque les deux raids à la une par le « Défi de Raid de la semaine ».
      Rend {raids} lus en direct, et accord = l'ordre calculé tombe-t-il juste ? null si Bungie ne répond pas clairement. */
  function verifier(data, sem, milestones) {
    const raids = data.raids.filter(r => milestones?.[r.milestone]?.activities?.some(a => a.challengeObjectiveHashes?.length));
    if (raids.length !== 2) return null;
    const fin = Date.parse(milestones[raids[0].milestone].endDate) || null;
    return {raids, fin, accord: raids.every(r => sem.raids.includes(r))};
  }
  return {semaine, numero, jour, heures, xur, verifier, H, J, S};
})();
if (typeof module !== 'undefined') module.exports = D2Rotations;
