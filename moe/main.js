// Démarrage de l'application Maître d'œuvre
"use strict";
$("#btnMenu").innerHTML = ico("menu", "g");
$("#btnMenu").onclick = () => document.body.classList.toggle("menu-ouvert");
$("#voile").onclick = () => document.body.classList.remove("menu-ouvert");
$("#lienReglages").innerHTML = ico("reglages") + " Réglages";
window.addEventListener("hashchange", () => { $("#feuille").classList.remove("ouverte"); rendre(); });
window.addEventListener("online", () => programmerSynchro(500));
document.addEventListener("visibilitychange", () => { if (!document.hidden) programmerSynchro(300); });
(async function demarrer() {
  lireLocal();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  try { await initMsal(); } catch (e) { console.error(e); }
  rendre(); afficherSynchro();
  if (compte) await synchroniser();
  sauvegardeHebdo();
  majAnnuaireSC();
  // dernière reprise de l'ancien DossierAdmin (une seule fois, voir admin.js)
  setTimeout(() => repriseAutoDA(), 4000);
  // vérification des entreprises au registre : une fois par mois, en arrière-plan
  setTimeout(() => verifierRegistreTous(false), 30000);
})();
