// Démarrage de l'application Maître d'œuvre
"use strict";
$("#btnMenu").innerHTML = ico("menu", "g");
$("#btnMenu").onclick = () => document.body.classList.toggle("menu-ouvert");
$("#voile").onclick = () => document.body.classList.remove("menu-ouvert");
$("#lienReglages").innerHTML = ico("reglages") + " Réglages";
window.addEventListener("hashchange", rendre);
window.addEventListener("online", () => programmerSynchro(500));
document.addEventListener("visibilitychange", () => { if (!document.hidden) programmerSynchro(300); });
(async function demarrer() {
  lireLocal();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  try { await initMsal(); } catch (e) { console.error(e); }
  rendre(); afficherSynchro();
  if (compte) await synchroniser();
  sauvegardeHebdo();
  // entreprises retenues dans DossierAdmin : relecture régulière tant que l'application est ouverte
  setInterval(() => { if (!document.hidden) repriseAutoDA(); }, 120e3);
})();
