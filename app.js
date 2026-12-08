/* SuiviChantiers — version mobile (application web installable).
 *
 * Travaille sur le même fichier que le logiciel du PC : chantiers.json, dans le OneDrive
 * de l'utilisateur (connexion Microsoft). Les saisies sont gardées sur le téléphone et
 * envoyées dès qu'il y a du réseau ; les deux versions sont fusionnées fiche par fiche
 * (la plus récente gagne), exactement comme le fait le logiciel du PC.
 */
"use strict";

/* ======================================================================= utilitaires */
const $ = s => document.querySelector(s);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(16).slice(2) + Date.now().toString(16)).slice(0, 10);
const horodatage = () => new Date().toISOString();
const pad = n => String(n).padStart(2, "0");
const isoJour = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const aujourdhui = () => isoJour(new Date());
const plusJours = (iso, n) => { const d = dateDe(iso) || new Date(); d.setDate(d.getDate() + n); return isoJour(d); };
function dateDe(t) {
  if (!t) return null;
  t = String(t).trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?$/);
  if (!m) return null;
  let a = m[3] ? +m[3] : new Date().getFullYear();
  if (a < 100) a += 2000;
  const d = new Date(a, +m[2] - 1, +m[1]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}
const iso = t => { const d = dateDe(t); return d ? isoJour(d) : null; };
const fr = t => { const d = dateDe(t); return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : ""; };
const court = (t, n = 90) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
function toast(t, ms = 2600) {
  const e = $("#toast"); e.textContent = t; e.style.display = "block";
  clearTimeout(toast._t); toast._t = setTimeout(() => e.style.display = "none", ms);
}
const sansAccent = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ======================================================================= lots */
const LOTS_BASE = ["TERRASSEMENT", "TRAITEMENT DE SOL", "GROS OEUVRE", "CHARPENTE COUVERTURE", "PLOMBERIE",
  "ELECTRICITE", "PLAFOND ET CLOISONS", "CARRELAGE", "MENUISERIES", "PEINTURE", "GOUTTIERE",
  "VRD", "ASSAINISSEMENT", "PISCINE", "DECORATION"];
const GENERAL = "GÉNÉRAL";
const LIB_BASE = {"ELECTRICITE": "Électricité", "GROS OEUVRE": "Gros œuvre", "DECORATION": "Décoration",
  "GOUTTIERE": "Gouttière", "VRD": "VRD", [GENERAL]: "Général"};
const STATUTS = ["En préparation", "En cours", "En pause", "Réception / levée de réserves", "Terminé"];
const FREQ = 7;

const codeLot = t => sansAccent(String(t || "").toUpperCase()).replace(/Œ/g, "OE").replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const lotsPerso = () => (data.reglages.lots_perso || []);
function tousLots() {
  const l = [...LOTS_BASE];
  for (const x of lotsPerso()) { const c = x.code || codeLot(x.libelle); if (c && !l.includes(c)) l.push(c); }
  return l;
}
function libLot(c) {
  if (LIB_BASE[c]) return LIB_BASE[c];
  const p = lotsPerso().find(x => x.code === c);
  if (p && p.libelle) return p.libelle;
  return c ? c.charAt(0) + c.slice(1).toLowerCase() : "";
}
const ordreLot = l => { const t = [...tousLots(), GENERAL]; const i = t.indexOf(l); return i < 0 ? 99 : i; };
function lotDepuisTexte(t) {
  const u = codeLot(t);
  if (!u || ["GENERAL", "DIVERS", "AUTRE"].includes(u)) return GENERAL;
  const lots = tousLots();
  if (lots.includes(u)) return u;
  const l = lots.find(l => l.includes(u) || u.includes(l));
  if (l) return l;
  const mots = {ELEC: "ELECTRICITE", PLOMB: "PLOMBERIE", CHARP: "CHARPENTE COUVERTURE", COUV: "CHARPENTE COUVERTURE",
    TOIT: "CHARPENTE COUVERTURE", MENUIS: "MENUISERIES", FENETRE: "MENUISERIES", PORTE: "MENUISERIES",
    PLACO: "PLAFOND ET CLOISONS", CLOISON: "PLAFOND ET CLOISONS", PLAFOND: "PLAFOND ET CLOISONS",
    CARREL: "CARRELAGE", PEINT: "PEINTURE", GOUTT: "GOUTTIERE", TERRASS: "TERRASSEMENT", MACON: "GROS OEUVRE",
    BETON: "GROS OEUVRE", ASSAIN: "ASSAINISSEMENT", FOSSE: "ASSAINISSEMENT", PISCIN: "PISCINE", DECO: "DECORATION",
    TERMIT: "TRAITEMENT DE SOL", SOL: "TRAITEMENT DE SOL", VOIRIE: "VRD", RESEAU: "VRD"};
  for (const [m, l] of Object.entries(mots)) if (u.includes(m)) return l;
  return GENERAL;
}
function ajouterLotPerso(libelle) {
  libelle = String(libelle || "").replace(/\s+/g, " ").trim();
  const code = codeLot(libelle);
  if (!code || code === codeLot(GENERAL)) throw new Error("Nom de lot vide ou réservé.");
  if (tousLots().includes(code)) return code;
  (data.reglages.lots_perso = data.reglages.lots_perso || []).push({code, libelle});
  enregistrer();
  return code;
}

/* ======================================================================= données locales */
// affiché à l'intérieur de Maître d'œuvre (sans le menu de SuiviChantiers)
const INTEGRE = window.top !== window || new URLSearchParams(location.search).has("integre");
if (INTEGRE) document.body.classList.add("integre");
const COLL = ["chantiers", "notes", "photos", "points", "contacts", "documents", "validations", "comptes_rendus", "parametres"];
const CLE = {data: "sc_donnees", sale: "sc_a_envoyer", etag: "sc_etag", synchro: "sc_derniere_synchro", reglages: "sc_reglages"};
let data = vide();
let versionLocale = 0;
function vide() { const d = {version: 2, reglages: {}, supprimes: {}}; for (const c of COLL) d[c] = []; return d; }
function completer(d) {
  for (const c of COLL) d[c] = d[c] || [];
  d.reglages = d.reglages || {}; d.supprimes = d.supprimes || {};
  return d;
}
function lireLocal() {
  try { data = completer(JSON.parse(localStorage.getItem(CLE.data)) || vide()); } catch (e) { data = vide(); }
}
function ecrireLocal() { try { localStorage.setItem(CLE.data, JSON.stringify(data)); } catch (e) { toast("Mémoire du téléphone pleine"); } }
const aEnvoyer = () => localStorage.getItem(CLE.sale) === "1";
/** À appeler après toute modification : horodate les fiches touchées, garde, et envoie. */
function enregistrer(...fiches) {
  const h = horodatage();
  for (const f of fiches) if (f) f.modifie_le = h;
  versionLocale++;
  ecrireLocal();
  localStorage.setItem(CLE.sale, "1");
  afficherSynchro();
  programmerSynchro(1500);
}
function supprimer(coll, id) {
  data[coll] = data[coll].filter(x => x.id !== id);
  data.supprimes[id] = horodatage();
  enregistrer();
}

/* Même règle de fusion que le logiciel du PC (chantiers.py > fusionner). */
function fusionner(disque, moi) {
  const supp = Object.assign({}, disque.supprimes || {});
  for (const [i, d] of Object.entries(moi.supprimes || {})) if (d > (supp[i] || "")) supp[i] = d;
  for (const cle of COLL) {
    const miens = new Map((moi[cle] || []).filter(r => r.id).map(r => [r.id, r]));
    const out = [], vus = new Set();
    for (const r of disque[cle] || []) {
      if (!r.id) continue;
      vus.add(r.id);
      const m = miens.get(r.id);
      if (m) out.push((r.modifie_le || "") > (m.modifie_le || "") ? r : m);
      else if (!(r.id in supp) || (r.modifie_le || "") > supp[r.id]) out.push(r);
    }
    for (const [i, m] of miens) if (!vus.has(i) && (!(i in supp) || (m.modifie_le || "") > supp[i])) out.push(m);
    moi[cle] = out.filter(r => !(r.id in supp && (r.modifie_le || "") <= supp[r.id]));
  }
  moi.supprimes = supp;
  const rd = disque.reglages || {}, rm = moi.reglages = moi.reglages || {};
  // les réglages viennent du PC, sauf les lots ajoutés ici
  const persoMoi = rm.lots_perso || [];
  Object.assign(rm, rd);
  const codes = new Set((rm.lots_perso || []).map(x => x.code));
  for (const x of persoMoi) if (!codes.has(x.code)) (rm.lots_perso = rm.lots_perso || []).push(x);
  // annuaire des entreprises : le plus récent (écrit par Maître d'œuvre, ou autrefois par DossierAdmin)
  if ((moi.annuaire_da_le || "") > (disque.annuaire_da_le || "")) { /* le mien est plus récent : on le garde */ }
  else { moi.annuaire_da = disque.annuaire_da || moi.annuaire_da || []; moi.signature_da = disque.signature_da ?? moi.signature_da ?? ""; moi.annuaire_da_le = disque.annuaire_da_le || moi.annuaire_da_le || ""; }
  for (const k of Object.keys(disque)) if (!(k in moi)) moi[k] = disque[k];
  return moi;
}

/* ======================================================================= réglages du téléphone */
const CFG = window.SC_CONFIG || {};
function reglagesTel() {
  let r = {};
  try { r = JSON.parse(localStorage.getItem(CLE.reglages)) || {}; } catch (e) {}
  return Object.assign({clientId: CFG.clientId || "", tenant: CFG.tenant || "organizations",
    dossier: CFG.dossier || "Documents/SuiviChantiers", cleClaude: "", modele: ""}, r);
}
function ecrireReglagesTel(r) { localStorage.setItem(CLE.reglages, JSON.stringify(r)); }

/* ======================================================================= connexion Microsoft / OneDrive */
const PORTEE = ["Files.ReadWrite", "User.Read"];
let msalApp = null, compte = null;
async function initMsal() {
  const r = reglagesTel();
  if (!r.clientId || !window.msal) return false;
  msalApp = new msal.PublicClientApplication({
    auth: {clientId: r.clientId, authority: "https://login.microsoftonline.com/" + (r.tenant || "organizations"),
      redirectUri: location.origin + location.pathname},
    cache: {cacheLocation: "localStorage"}
  });
  await msalApp.initialize();
  const rep = await msalApp.handleRedirectPromise().catch(e => { console.error(e); toast("Connexion : " + e.message, 6000); return null; });
  compte = (rep && rep.account) || msalApp.getAllAccounts()[0] || null;
  return true;
}
async function seConnecter() {
  if (INTEGRE) { toast("Connectez-vous depuis Maître d'œuvre (Réglages)", 5000); return; }
  if (!msalApp && !(await initMsal())) { allerA("#/reglages"); return; }
  await msalApp.loginRedirect({scopes: PORTEE, prompt: "select_account"});
}
async function jeton() {
  if (!msalApp || !compte) throw new Error("non connecté");
  try {
    return (await msalApp.acquireTokenSilent({scopes: PORTEE, account: compte})).accessToken;
  } catch (e) {
    if (e instanceof msal.InteractionRequiredAuthError) { await msalApp.acquireTokenRedirect({scopes: PORTEE, account: compte}); }
    throw e;
  }
}
const cheminGraph = p => p.split("/").filter(Boolean).map(encodeURIComponent).join("/");
async function graph(methode, chemin, corps, entetes = {}) {
  const t = await jeton();
  return fetch("https://graph.microsoft.com/v1.0" + chemin, {method: methode, body: corps,
    headers: Object.assign({Authorization: "Bearer " + t}, entetes)});
}
const fichierBase = () => cheminGraph(reglagesTel().dossier + "/chantiers.json");

/* ======================================================================= synchronisation */
let synchroEnCours = false, minuterie = null, derniereErreur = "";
function programmerSynchro(ms = 1000) { clearTimeout(minuterie); minuterie = setTimeout(synchroniser, ms); }
async function synchroniser(manuel) {
  if (synchroEnCours) return;
  if ($("#feuille").classList.contains("ouverte")) { programmerSynchro(5000); return; }  // formulaire ouvert : plus tard
  if (!navigator.onLine) { derniereErreur = "hors ligne"; afficherSynchro(); return; }
  if (!compte) { afficherSynchro(); return; }
  synchroEnCours = true; afficherSynchro();
  try {
    await envoyerPhotosEnAttente();
    for (let essai = 0; essai < 4; essai++) {
      const meta = await graph("GET", `/me/drive/root:/${fichierBase()}`);
      if (meta.status === 404) throw new Error(`chantiers.json introuvable dans OneDrive/${reglagesTel().dossier} (vérifiez le dossier dans les réglages)`);
      if (!meta.ok) throw new Error("OneDrive : erreur " + meta.status);
      const m = await meta.json();
      const distant = completer(await (await fetch(m["@microsoft.graph.downloadUrl"], {cache: "no-store"})).json());
      if (!aEnvoyer()) {
        data = distant;                    // rien à envoyer : on prend la version du OneDrive
        localStorage.setItem(CLE.etag, m.eTag);
        break;
      }
      const v0 = versionLocale;
      const fusion = fusionner(distant, JSON.parse(JSON.stringify(data)));
      const rep = await graph("PUT", `/me/drive/root:/${fichierBase()}:/content`, JSON.stringify(fusion, null, 1),
        {"Content-Type": "application/json", "If-Match": m.eTag});
      if (rep.status === 412) continue;          // le PC vient d'écrire : on recommence la fusion
      if (!rep.ok) throw new Error("OneDrive : enregistrement refusé (" + rep.status + ")");
      localStorage.setItem(CLE.etag, (await rep.json()).eTag || "");
      if (versionLocale === v0) { data = fusion; localStorage.setItem(CLE.sale, "0"); }
      else { data = fusionner(fusion, data); programmerSynchro(1500); }   // saisie pendant l'envoi
      break;
    }
    ecrireLocal();
    localStorage.setItem(CLE.synchro, new Date().toISOString());
    derniereErreur = "";
    if (manuel) toast("Synchronisé avec OneDrive ✔");
    rafraichir();
  } catch (e) {
    console.error(e);
    derniereErreur = e.message === "non connecté" ? "" : e.message;
    if (manuel && derniereErreur) toast(derniereErreur, 6000);
  } finally {
    synchroEnCours = false; afficherSynchro();
  }
}
function afficherSynchro() {
  const e = $("#synchro"), m = $("#synchroMobile");
  if (!e) return;
  let t;
  if (synchroEnCours) t = '<span class="attente"></span> synchronisation…';
  else if (!compte) t = "○ non connecté";
  else if (!navigator.onLine) t = aEnvoyer() ? "⏸ hors ligne · à envoyer" : "⏸ hors ligne";
  else if (derniereErreur) t = "⚠ synchro : " + esc(court(derniereErreur, 40));
  else t = aEnvoyer() ? "↑ envoi…" : "✔ OneDrive à jour";
  e.innerHTML = t;
  if (m) m.innerHTML = synchroEnCours ? '<span class="attente"></span>' : !compte ? "○" : !navigator.onLine ? "⏸" : derniereErreur ? "⚠" : aEnvoyer() ? "↑" : "✔";
}
window.addEventListener("online", () => programmerSynchro(500));
// Maître d'œuvre (autre fenêtre ou fenêtre parente) a modifié les données de cet appareil : on les fusionne
window.addEventListener("storage", e => {
  if (e.key !== CLE.data || !e.newValue) return;
  try { data = completer(fusionner(completer(JSON.parse(e.newValue)), JSON.parse(JSON.stringify(data)))); rafraichir(); } catch (err) { console.warn(err); }
});
window.addEventListener("offline", afficherSynchro);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") programmerSynchro(300); });
setInterval(() => { if (document.visibilityState === "visible") synchroniser(); }, 60000);

/* ======================================================================= photos en attente (IndexedDB) */
function idb() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open("suivichantiers", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos", {keyPath: "chemin"});
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
}
async function idbFaire(mode, f) {
  const db = await idb();
  return new Promise((ok, ko) => {
    const tx = db.transaction("photos", mode), st = tx.objectStore("photos");
    const r = f(st); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => ko(tx.error);
  });
}
async function envoyerPhotosEnAttente() {
  const liste = await idbFaire("readonly", st => st.getAll());
  for (const p of liste || []) {
    const rep = await graph("PUT", `/me/drive/root:/${cheminGraph(reglagesTel().dossier + "/" + p.chemin)}:/content`, p.blob,
      {"Content-Type": p.blob.type || "application/octet-stream"});
    if (!rep.ok) throw new Error("Envoi de la photo impossible (" + rep.status + ")");
    await idbFaire("readwrite", st => st.delete(p.chemin));
  }
}
function nomDossier(t) {
  t = String(t || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").trim().replace(/\.+$/, "");
  return t.replace(/\s+/g, " ") || "Sans nom";
}
async function reduire(fichier, max = 2000) {
  const img = await createImageBitmap(fichier, {imageOrientation: "from-image"}).catch(() => null);
  if (!img) throw new Error("Image illisible");
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85));
}

/* ======================================================================= annuaire */
function contact(ref) {
  if (!ref) return null;
  const [src, i] = [ref.slice(0, ref.indexOf(":")), ref.slice(ref.indexOf(":") + 1)];
  if (src === "da") {
    const e = (data.annuaire_da || []).find(x => x.id === i);
    return e ? {ref, source: "DossierAdmin", societe: e.societe || "", nom: e.nom || "", email: e.email || "",
      telephone: e.telephone || "", categories: e.categories || [], note: e.note || 0} : null;
  }
  if (src === "loc") {
    const c = data.contacts.find(x => x.id === i);
    return c ? Object.assign({}, c, {ref, source: "SuiviChantiers", note: 0, categories: c.lots || []}) : null;
  }
  return null;
}
const tousContacts = () => [...(data.annuaire_da || []).map(e => contact("da:" + e.id)), ...data.contacts.map(c => contact("loc:" + c.id))].filter(Boolean);
function libelle(c) {
  if (!c) return "";
  const s = c.societe || "", n = c.nom || "";
  return s && n ? `${s} (${n})` : (s || n);
}
const etoiles = n => n ? "★".repeat(n) : "";

/* ======================================================================= règles métier (comme sur le PC) */
const chantier = id => data.chantiers.find(c => c.id === id);
const affectation = (cid, lot) => ((chantier(cid) || {}).affectations || {})[lot] || {};
function destinataire(p) {
  let ref = p.ref || "", email = (p.email || "").trim();
  const aff = affectation(p.chantier_id, p.lot);
  if (!ref) { ref = aff.ref || ""; email = email || aff.email || ""; }
  const fiche = contact(ref);
  if (!email && fiche) email = (fiche.email || "").trim();
  return {ref, email, fiche};
}
function etatPoint(p) {
  const j = aujourdhui();
  if (p.etat !== "ouvert") return ["fait", p.fait_le ? "Fait le " + fr(p.fait_le) : "Fait"];
  const r = iso(p.relance_le), e = iso(p.echeance);
  if (e && e < j) return ["en_retard", "Échéance dépassée (" + fr(e) + ")"];
  if (r && r <= j) return ["a_relancer", "À relancer"];
  return ["en_attente", r ? "Relance le " + fr(r) : "En attente"];
}
const PASTILLE = {fait: "p-gris", en_retard: "p-rouge", a_relancer: "p-orange", en_attente: "p-bleu"};
const cleDest = (ref, email) => ref || (email || "").trim().toLowerCase();
function relancesDues() {
  const j = aujourdhui(), g = new Map();
  for (const p of data.points) {
    if (p.etat !== "ouvert") continue;
    const r = iso(p.relance_le);
    if (!r || r > j) continue;
    const c = chantier(p.chantier_id);
    if (!c) continue;
    const d = destinataire(p);
    const cle = c.id + "|" + (cleDest(d.ref, d.email) || "?" + p.lot);
    if (!g.has(cle)) g.set(cle, {chantier: c, ref: d.ref, email: d.email, fiche: d.fiche, points: []});
    const x = g.get(cle); x.points.push(p);
    if (d.email && !x.email) x.email = d.email;
  }
  return [...g.values()].sort((a, b) => a.chantier.nom.localeCompare(b.chantier.nom));
}
// relances du jour regroupées par entreprise (une même entreprise sur plusieurs chantiers ou plusieurs lots)
function relancesParEntreprise(dues) {
  const emailVersRef = new Map();
  for (const g of dues) if (g.ref && g.email) emailVersRef.set(g.email.trim().toLowerCase(), g.ref);
  const m = new Map();
  for (const g of dues) {
    const mail = (g.email || "").trim().toLowerCase();
    const nom = libelle(g.fiche) || (g.fiche && g.fiche.societe) || "";
    const cle = g.ref || emailVersRef.get(mail) || mail || (nom ? "n:" + sansAccent(nom).toLowerCase() : "lot:" + g.chantier.id + g.points[0].lot);
    if (!m.has(cle)) m.set(cle, {nom: "", email: "", groupes: []});
    const e = m.get(cle);
    e.groupes.push(g);
    if (!e.nom) e.nom = nom || g.email || "Lot " + libLot(g.points[0].lot) + " (pas d'entreprise)";
    if (!e.email && g.email) e.email = g.email;
  }
  for (const e of m.values()) e.groupes.sort((a, b) => a.chantier.nom.localeCompare(b.chantier.nom));
  return [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom));
}
function entreprisesDuChantier(cid) {
  const c = chantier(cid) || {}, g = new Map();
  for (const lot of c.lots || []) {
    const aff = (c.affectations || {})[lot] || {};
    const ref = aff.ref || "", fiche = contact(ref);
    let email = (aff.email || "").trim() || (fiche ? (fiche.email || "").trim() : "");
    const cle = cleDest(ref, email);
    if (!cle) continue;
    if (!g.has(cle)) g.set(cle, {ref, email, fiche, lots: []});
    const x = g.get(cle); x.lots.push(lot);
    if (email && !x.email) x.email = email;
  }
  return [...g.values()];
}
function groupeDe(cid, ref, email, lot) {
  if (lot && !ref && !email) { const a = affectation(cid, lot); ref = a.ref || ""; email = a.email || ""; }
  const cle = cleDest(ref, email);
  return entreprisesDuChantier(cid).find(g => (ref && g.ref === ref) || (cle && cleDest(g.ref, g.email) === cle))
    || {ref, email, fiche: contact(ref), lots: lot ? [lot] : []};
}
const notesDe = (cid, lot) => data.notes.filter(n => n.chantier_id === cid && (lot == null || n.lot === lot))
  .sort((a, b) => ((b.date || "") + (b.cree_le || "")).localeCompare((a.date || "") + (a.cree_le || "")));
const pointsDe = (cid, lot, ouverts) => data.points.filter(p => p.chantier_id === cid && (lot == null || p.lot === lot) && (!ouverts || p.etat === "ouvert"))
  .sort((a, b) => (a.etat !== "ouvert") - (b.etat !== "ouvert") || (a.relance_le || "9999").localeCompare(b.relance_le || "9999"));
const notesAEnvoyer = (cid, lots) => data.notes.filter(n => n.chantier_id === cid && lots.includes(n.lot) && !n.envoye_le)
  .sort((a, b) => ((a.date || "") + (a.cree_le || "")).localeCompare((b.date || "") + (b.cree_le || "")));

const OBJET_DEFAUT = "Chantier {chantier} – points à traiter ({lots})";
const CORPS_DEFAUT = "Bonjour{contact},\n\nSur le chantier {chantier}{adresse}, les points suivants concernant {societe} restent à traiter :\n\n{liste}\n\nMerci de nous confirmer leur prise en compte et la date d'intervention prévue.\n\nCordialement,\n{signature}";
const OBJET_NOTES_DEFAUT = "Chantier {chantier} – notes de visite ({lots})";
const CORPS_NOTES_DEFAUT = "Bonjour{contact},\n\nSuite à notre passage sur le chantier {chantier}{adresse}, voici les notes concernant {societe} :\n\n{notes}\n\nMerci d'en prendre connaissance et de revenir vers nous si besoin.\n\nCordialement,\n{signature}";
function lignePoint(p) {
  const m = [];
  if (p.echeance) m.push("pour le " + fr(p.echeance));
  const n = (p.relances || []).length;
  if (n) m.push(`${n + 1}e relance, demandé le ${fr(p.cree_le)}`);
  return `- [${libLot(p.lot)}] ${p.texte}${m.length ? " (" + m.join(", ") + ")" : ""}`;
}
function blocNotes(notes) {
  const l = []; let prec = null;
  for (const n of [...notes].sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot) || (a.date || "").localeCompare(b.date || ""))) {
    if (n.lot !== prec) { if (l.length) l.push(""); l.push("■ " + libLot(n.lot).toUpperCase()); prec = n.lot; }
    l.push(`${fr(n.date)} : ${n.texte.trim().replace(/\n/g, "\n   ")}`);
  }
  return l.join("\n");
}
function composer(ch, points, ref, email, notes, lots) {
  const r = data.reglages, fiche = contact(ref);
  const nomContact = ((fiche || {}).nom || "").trim();
  const societe = ((fiche || {}).societe || nomContact || "votre entreprise").trim();
  let codes = [];
  for (const l of [...(lots || []), ...points.map(p => p.lot), ...notes.map(n => n.lot)]) if (!codes.includes(l) && l !== GENERAL) codes.push(l);
  if (!codes.length && (points.length || notes.length)) codes = [GENERAL];
  codes.sort((a, b) => ordreLot(a) - ordreLot(b));
  const v = {chantier: ch.nom, adresse: ch.adresse ? ` (${ch.adresse})` : "", societe, contact: nomContact ? " " + nomContact : "",
    lots: codes.map(libLot).join(", "), liste: [...points].sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot)).map(lignePoint).join("\n"),
    signature: (r.mail_signature || data.signature_da || "").trim()};
  let objet, corps;
  if (points.length) {
    objet = r.mail_objet || OBJET_DEFAUT; corps = r.mail_corps || CORPS_DEFAUT;
    v.notes = notes.length ? "\n\nNotes de visite :\n\n" + blocNotes(notes) : "";
    if (!corps.includes("{notes}")) corps = corps.replace("{liste}", "{liste}{notes}");
  } else {
    objet = r.mail_objet_notes || OBJET_NOTES_DEFAUT; corps = r.mail_corps_notes || CORPS_NOTES_DEFAUT;
    v.notes = blocNotes(notes);
  }
  const remplir = m => Object.entries(v).reduce((t, [k, x]) => t.split("{" + k + "}").join(x), m);
  return {a: (email || (fiche || {}).email || "").trim(), objet: remplir(objet), corps: remplir(corps).trim() + "\n"};
}

/* ======================================================================= icônes */
const ICO = {
  accueil: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  synthese: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  entreprises: '<path d="M3 21V8l6-4v17"/><path d="M9 21V10h12v11"/><path d="M13 14h4M13 17h4M2 21h20"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 19h4"/>',
  moa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  planning: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M7 13h6M10 17h7"/>',
  documents: '<path d="M3 6h7l2 2h9v12H3z"/>',
  photos: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 8"/>',
  cr: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  retour: '<path d="M15 5l-7 7 7 7"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 14h6M12 11v6"/>',
  chantiers: '<path d="M2 20h20M5 20V9l7-5 7 5v11"/><path d="M10 20v-6h4v6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  envoi: '<path d="M4 12l16-8-6 16-3-7z"/>',
  bas: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>'
};
const ico = (n, c = "") => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICO[n] || ""}</svg>`;

/* ======================================================================= données ajoutées */
const parametre = id => data.parametres.find(p => p.id === id);
const infosSociete = () => parametre("entete") || {};
const docsDe = (cid, lot) => data.documents.filter(d => d.chantier_id === cid && (lot == null || d.lot === lot));
const docsAJour = (cid, lot) => docsDe(cid, lot).filter(d => !d.remplace_par)
  .sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot) || (a.titre || "").localeCompare(b.titre || ""));
const photosDe = (cid, lot) => data.photos.filter(p => p.chantier_id === cid && (lot == null || p.lot === lot))
  .sort((a, b) => (b.ajoute_le || "").localeCompare(a.ajoute_le || ""));
const cheminPhoto = p => ((p && p.fichiers) || [])[0] ? p.fichiers[0].replace(/\\/g, "/") : "";
const photo = id => data.photos.find(p => p.id === id);
const validationsDe = (cid, lot) => data.validations.filter(v => v.chantier_id === cid && (lot == null || v.lot === lot))
  .sort((a, b) => (a.cree_le || "").localeCompare(b.cree_le || ""));
const crsDe = cid => data.comptes_rendus.filter(r => r.chantier_id === cid).sort((a, b) => (b.numero || 0) - (a.numero || 0));
const STATUT_V = {valide: ["Validé", "p-vert"], refuse: ["Non validé", "p-rouge"], attente: ["En attente", "p-jaune"]};
const PRESENCE = {present: "Présent", absent: "Absent", excuse: "Excusé", "": "—"};
const semaines = (d, f) => { const a = dateDe(d), b = dateDe(f); if (!a || !b) return ""; const j = Math.round((b - a) / 864e5) + 1; return j >= 7 ? Math.round(j / 7 * 10) / 10 + " sem." : j + " j"; };
const joursEntre = (a, b) => Math.round((dateDe(b) - dateDe(a)) / 864e5);
const extension = n => (String(n || "").match(/\.([a-z0-9]{1,5})$/i) || [, "?"])[1].toLowerCase();

function etatDelai(aff) {
  const j = aujourdhui(), d = iso(aff.debut), f = iso(aff.fin), av = +aff.avancement || 0;
  if (!d || !f) return ["", "Délai non défini", "p-gris"];
  if (av >= 100) return ["fini", "Terminé", "p-vert"];
  if (f < j) return ["retard", "En retard", "p-rouge"];
  if (d <= j) return ["cours", "En cours", "p-bleu"];
  return ["avenir", "Démarre le " + fr(d), "p-gris"];
}
/* délai d'un lot pour le planning : nombre + unité (jours ou semaines), la fin en découle */
const UNITE_DELAI = {j: ["jour", "jours"], sem: ["semaine", "semaines"]};
const joursDelai = (n, u) => Math.max(1, Math.round(+n * (u === "sem" ? 7 : 1)));
function delaiDe(aff) {
  if (+aff.delai > 0) return {n: +aff.delai, u: aff.delai_unite === "j" ? "j" : "sem"};
  if (iso(aff.debut) && iso(aff.fin)) {
    const j = joursEntre(aff.debut, aff.fin) + 1;
    return j % 7 === 0 ? {n: j / 7, u: "sem"} : {n: j, u: "j"};
  }
  return {n: "", u: "sem"};
}
const texteDelai = aff => { const d = delaiDe(aff); return d.n ? `${d.n} ${UNITE_DELAI[d.u][d.n > 1 ? 1 : 0]}` : ""; };
// recalcule le délai depuis les dates (après un glisser sur le planning ou une fin saisie)
function delaiDepuisDates(a) {
  if (!iso(a.debut) || !iso(a.fin)) { a.delai = null; return; }
  const j = joursEntre(a.debut, a.fin) + 1;
  if ((a.delai_unite || "sem") === "sem" && j % 7 === 0) { a.delai = j / 7; a.delai_unite = "sem"; }
  else { a.delai = j; a.delai_unite = "j"; }
}
// change le début et/ou le délai d'un lot ; la fin est recalculée
function changerDelai(cid, lot, {debut, n, u}) {
  const c = chantier(cid);
  c.affectations = c.affectations || {};
  const a = c.affectations[lot] = c.affectations[lot] || {};
  const act = delaiDe(a);
  if (!(+a.delai > 0) && act.n) { a.delai = act.n; a.delai_unite = act.u; }
  if (debut !== undefined) a.debut = debut || null;
  if (n !== undefined) a.delai = +n > 0 ? +n : null;
  if (u) a.delai_unite = u;
  if (!a.delai_unite) a.delai_unite = "sem";
  if (a.delai && !iso(a.debut) && debut === undefined) a.debut = iso(c.debut) && iso(c.debut) > aujourdhui() ? iso(c.debut) : aujourdhui();
  if (!iso(a.debut)) a.fin = null;
  else if (a.delai) a.fin = plusJours(a.debut, joursDelai(a.delai, a.delai_unite) - 1);
  else if (!iso(a.fin) || a.fin < a.debut) a.fin = plusJours(a.debut, 13);
  enregistrer(c);
  return a;
}
// petits champs « début + délai » réutilisés sur la fiche du lot et sur le planning
function champsDelai(lot, aff, compact = false) {
  const d = delaiDe(aff), k = esc(lot);
  return `<div class="delai-champs${compact ? " compact" : ""}" data-delai="${k}">
    ${compact ? "" : `<div><label>Début</label>`}<input type="date" data-dd="debut" value="${iso(aff.debut) || ""}" title="Début">${compact ? "" : `</div>`}
    ${compact ? "" : `<div><label>Délai</label>`}<div class="delai-n"><input type="number" min="0" step="${d.u === "sem" ? 0.5 : 1}" data-dd="n" value="${d.n}" placeholder="délai" title="Délai">
      <select data-dd="u" title="Unité">${Object.entries(UNITE_DELAI).map(([v, l]) => `<option value="${v}" ${v === d.u ? "selected" : ""}>${compact ? (v === "sem" ? "sem." : "j") : l[1]}</option>`).join("")}</select></div>${compact ? "" : `</div>`}
    ${compact ? "" : `<div><label>Fin</label><input type="date" data-dd="fin" value="${iso(aff.fin) || ""}" title="Fin"></div>`}</div>`;
}
function brancherDelais(cid, apres) {
  tous("[data-delai]", boite => {
    const lot = boite.dataset.delai, v = s => boite.querySelector(`[data-dd="${s}"]`);
    boite.onclick = ev => ev.stopPropagation();
    const fait = a => { toast(a.debut && a.fin ? `${libLot(lot)} : ${fr(a.debut)} → ${fr(a.fin)}` : `${libLot(lot)} : délai retiré`, 1800); apres(); };
    v("debut").onchange = () => fait(changerDelai(cid, lot, {debut: v("debut").value || null}));
    v("n").onchange = () => fait(changerDelai(cid, lot, {n: v("n").value}));
    v("u").onchange = () => fait(changerDelai(cid, lot, {u: v("u").value}));
    if (v("fin")) v("fin").onchange = () => {
      const c = chantier(cid), a = (c.affectations = c.affectations || {})[lot] = c.affectations[lot] || {};
      const f = v("fin").value || null;
      if (f && iso(a.debut) && f < iso(a.debut)) { toast("La fin est avant le début"); return apres(); }
      a.fin = f; if (f && !iso(a.debut)) a.debut = f;
      delaiDepuisDates(a); enregistrer(c); fait(a);
    };
  });
}
function contactsLot(cid, lot) {
  const aff = affectation(cid, lot), f = contact(aff.ref) || {};
  return {societe: f.societe || f.nom || "", nom: aff.contact || (f.societe ? f.nom : "") || "", tel: aff.telephone || f.telephone || "",
    email: (aff.email || f.email || "").trim(), fiche: contact(aff.ref)};
}
function intervenantsDe(cid) {
  const c = chantier(cid), out = [];
  const cl = contact(c.client_ref) || {};
  out.push({cle: "moa", role: "Maître d'ouvrage", societe: c.client || cl.societe || cl.nom || "", nom: c.client_contact || "",
    tel: c.client_tel || cl.telephone || "", email: (c.client_email || cl.email || "").trim()});
  for (const g of entreprisesDuChantier(cid)) {
    const k = g.lots.map(l => contactsLot(cid, l));
    const pris = champ => (k.find(x => x[champ]) || {})[champ] || "";
    out.push({cle: cleDest(g.ref, g.email), role: g.lots.map(libLot).join(", "), lots: g.lots,
      societe: pris("societe") || g.email, nom: pris("nom"), tel: pris("tel"), email: g.email || pris("email")});
  }
  for (const i of c.intervenants || []) out.push({cle: "i:" + i.id, id: i.id, role: i.role || "Intervenant", societe: i.societe || "", nom: i.nom || "", tel: i.tel || "", email: (i.email || "").trim(), libre: true});
  return out;
}
function planningLignes(cid) {
  const c = chantier(cid);
  return (c.lots || []).map(lot => {
    const aff = affectation(cid, lot), k = contactsLot(cid, lot);
    return {lot, lib: libLot(lot), ent: k.societe || k.email || "", debut: iso(aff.debut), fin: iso(aff.fin), av: +aff.avancement || 0, etat: etatDelai(aff)[0]};
  });
}
function avancementChantier(cid) {
  const l = planningLignes(cid).filter(x => x.debut && x.fin);
  if (!l.length) return null;
  let t = 0, s = 0;
  for (const x of l) { const d = Math.max(1, joursEntre(x.debut, x.fin) + 1); t += d; s += d * Math.min(100, x.av); }
  return Math.round(s / t);
}

/* ======================================================================= fichiers : images, envois */
const cacheImg = new Map();
async function urlImage(chemin, taille = "medium") {
  if (!chemin) return "";
  chemin = chemin.replace(/\\/g, "/");
  const k = taille + "|" + chemin;
  if (!cacheImg.has(k)) cacheImg.set(k, (async () => {
    const local = await idbFaire("readonly", st => st.get(chemin)).catch(() => null);
    if (local) return URL.createObjectURL(local.blob);
    if (!compte || !navigator.onLine) return "";
    const r = await graph("GET", `/me/drive/root:/${cheminGraph(reglagesTel().dossier + "/" + chemin)}:/thumbnails/0/${taille}`);
    if (!r.ok) return "";
    return (await r.json()).url || "";
  })().catch(() => ""));
  const u = await cacheImg.get(k);
  if (!u) cacheImg.delete(k);
  return u;
}
function hydrater(racine = document) {
  racine.querySelectorAll("img[data-chemin]:not([data-ok])").forEach(async im => {
    im.dataset.ok = "1";
    const u = await urlImage(im.dataset.chemin, im.dataset.taille || "medium");
    if (u) im.src = u; else im.classList.add("sans");
  });
}
async function blobFichier(chemin) {
  chemin = chemin.replace(/\\/g, "/");
  const local = await idbFaire("readonly", st => st.get(chemin)).catch(() => null);
  if (local) return local.blob;
  if (!compte) throw new Error("Connectez-vous à OneDrive pour ouvrir ce fichier");
  const r = await graph("GET", `/me/drive/root:/${cheminGraph(reglagesTel().dossier + "/" + chemin)}:/content`);
  if (!r.ok) throw new Error("Fichier introuvable dans OneDrive (" + r.status + ")");
  return r.blob();
}
async function deposer(chemin, blob) {      // gardé sur l'appareil puis envoyé dans OneDrive à la prochaine synchro
  await idbFaire("readwrite", st => st.put({chemin, blob}));
  programmerSynchro(800);
}
function choisirFichiers({accept = "", multiple = true, capture = false} = {}) {
  return new Promise(ok => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = multiple; if (capture) i.capture = "environment";
    i.style.display = "none"; document.body.appendChild(i);
    i.onchange = () => { ok([...i.files]); i.remove(); };
    i.click();
  });
}
const heureCode = () => new Date().toTimeString().slice(0, 8).replace(/:/g, "");
async function ajouterPhotos(cid, lot, fichiers, extra = {}) {
  const ch = chantier(cid), out = [];
  if (!fichiers.length) return out;
  toast(`Préparation de ${fichiers.length} photo(s)…`, 8000);
  for (let i = 0; i < fichiers.length; i++) {
    const blob = await reduire(fichiers[i]);
    const jour = aujourdhui();
    const chemin = `${nomDossier(ch.nom)}/Photos/${nomDossier(libLot(lot || GENERAL))}/${jour} ${heureCode()}-${i + 1}.jpg`;
    await deposer(chemin, blob);
    const p = Object.assign({id: nouvelId(), chantier_id: cid, type: "chantier", lot: lot || GENERAL, fichiers: [chemin],
      noms_origine: [fichiers[i].name], date: jour, legende: "", transcription: "", ajoute_le: new Date().toISOString().slice(0, 19)}, extra);
    data.photos.push(p); p.modifie_le = horodatage(); out.push(p);
  }
  enregistrer();
  toast(`${out.length} photo(s) ajoutée(s)`);
  return out;
}
async function ouvrirFichier(chemin, nom) {
  toast("Ouverture…", 8000);
  try {
    const b = await blobFichier(chemin);
    const u = URL.createObjectURL(b);
    const w = window.open(u, "_blank");
    if (!w) { const a = document.createElement("a"); a.href = u; a.download = nom || chemin.split("/").pop(); a.click(); }
    toast("Ouvert", 1200);
  } catch (e) { toast(e.message, 5000); }
}
function telecharger(blob, nom) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

/* ======================================================================= structure de l'écran */
let route = [], edition = false, dernierHash = "";
function allerA(h) { if (location.hash === h) rendre(); else location.hash = h; }
window.addEventListener("hashchange", rendre);
$("#retour").innerHTML = ico("retour", "g");
$("#btnMenu").innerHTML = ico("menu", "g");
$("#retour").onclick = () => history.length > 1 ? history.back() : allerA("#/");
$("#btnMenu").onclick = () => document.body.classList.toggle("menu-ouvert");
$("#voile").onclick = () => document.body.classList.remove("menu-ouvert");
$("#lienReglages").innerHTML = ico("reglages") + " Réglages";
$("#synchro").onclick = () => synchroniser(true);

const PAGES = [["", "Synthèse", "synthese"], ["entreprises", "Entreprises", "entreprises"], ["general", "Note générale", "note"],
  ["moa", "Maître d'ouvrage", "moa"], ["planning", "Planning", "planning"], ["documents", "Documents", "documents"],
  ["photos", "Photos", "photos"], ["cr", "Comptes-rendus", "cr"]];

function rendreMenu() {
  const [a, b, c] = route;
  const dus = relancesDues().reduce((n, g) => n + g.points.length, 0);
  $("#navGlobale").innerHTML = `<a href="#/" class="${!a ? "actif" : ""}">${ico("accueil")} Tableau de bord${dus ? `<span class="compte">${dus}</span>` : ""}</a>
    <a href="./moe/">${ico("cr")} Maître d'œuvre</a>`;
  const ch = a === "c" ? chantier(b) : null;
  let h = "";
  if (ch) {
    const page = c === "lot" ? "entreprises" : (c || "");
    h += `<div class="menu-titre">Chantier</div><div class="menu-chantier"><b>${esc(ch.nom)}</b><span>${esc(ch.statut || "")}</span></div><nav>`;
    for (const [k, t, i] of PAGES) {
      let n = "";
      if (k === "entreprises") { const x = pointsDe(ch.id, null, true).filter(p => p.lot !== GENERAL).length; if (x) n = `<span class="compte">${x}</span>`; }
      h += `<a href="#/c/${ch.id}/${k}" class="${page === k ? "actif" : ""}">${ico(i)} ${t}${n}</a>`;
    }
    h += `</nav>`;
  }
  const actifs = data.chantiers.filter(x => x.statut !== "Terminé").sort((x, y) => x.nom.localeCompare(y.nom));
  if (actifs.length) h += `<div class="menu-titre">Chantiers en cours</div><nav>${actifs.map(x =>
    `<a href="#/c/${x.id}/" class="${ch && ch.id === x.id ? "" : ""}">${ico("chantiers")} ${esc(court(x.nom, 26))}</a>`).join("")}</nav>`;
  $("#navChantier").innerHTML = h;
}
function entete(titreTxt, fil = "", actions = "", retour = false) {
  $("#titre").textContent = titreTxt; document.title = titreTxt + " · SuiviChantiers";
  $("#fil").innerHTML = fil; $("#actions").innerHTML = actions; $("#retour").hidden = !retour;
}
function filChantier(c, page) { return `<a href="#/">Chantiers</a> › <a href="#/c/${c.id}/">${esc(c.nom)}</a>${page ? " › " + page : ""}`; }
function ongletsMobiles(cid, actif) {
  return `<nav class="onglets">${PAGES.map(([k, t]) => `<a href="#/c/${cid}/${k}" class="${k === actif ? "actif" : ""}">${t}</a>`).join("")}</nav>`;
}
function vue(html) {
  $("#vue").innerHTML = html;
  if (location.hash !== dernierHash) { window.scrollTo(0, 0); dernierHash = location.hash; }
  hydrater($("#vue"));
}
const lier = (s, f, ev = "onclick") => { const e = typeof s === "string" ? $(s) : s; if (e) e[ev] = f; };
const tous = (s, f) => document.querySelectorAll(s).forEach(f);
function rafraichir() {
  if ($("#feuille").classList.contains("ouverte") || edition) return;
  const a = document.activeElement;
  if (a && $("#vue").contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  rendre();
}

function rendre() {
  route = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  document.body.classList.remove("menu-ouvert");
  edition = false;
  const [a, b, c, d] = route;
  rendreMenu();
  if (a === "reglages") return vueReglages();
  if (!compte && !(data.chantiers || []).length) return vueConnexion();
  if (a === "c" && chantier(b)) {
    if (c === "lot") return d === GENERAL ? allerA(`#/c/${b}/general`) : vueLot(b, d);
    if (c === "entreprises") return vueEntreprises(b);
    if (c === "general") return vueGeneral(b);
    if (c === "moa") return vueMOA(b);
    if (c === "planning") return vuePlanning(b);
    if (c === "documents") return vueDocuments(b);
    if (c === "photos") return vuePhotos(b);
    if (c === "cr") return d && data.comptes_rendus.some(r => r.id === d) ? vueCR(b, d) : vueListeCR(b);
    return vueSynthese(b);
  }
  return vueAccueil();
}

/* ======================================================================= vues : accueil */
function vueConnexion() {
  entete("Bienvenue");
  const r = reglagesTel();
  vue(`<div class="carte pad" style="max-width:560px">
    <h3 style="margin-top:0">SuiviChantiers</h3>
    <p>Connectez-vous avec votre compte Microsoft (celui de votre OneDrive) : l'application retrouve vos chantiers, sur le PC comme sur le téléphone.</p>
    ${r.clientId ? "" : `<div class="alerte">L'identifiant d'application (client ID) n'est pas encore renseigné : voir « INSTALLER LA VERSION MOBILE.txt », ou Réglages.</div>`}
    <button class="btn plein" id="connexion">Se connecter avec Microsoft</button>
    <p class="sous">Pour l'installer comme une application : PC → Edge ou Chrome, icône « Installer » dans la barre d'adresse. iPhone → Safari, Partager, « Sur l'écran d'accueil ». Android → Chrome, menu ⋮, « Installer l'application ».</p></div>`);
  $("#connexion").onclick = seConnecter;
}

function vueAccueil() {
  entete("Tableau de bord", new Date().toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long", year: "numeric"}),
    `<button class="btn" id="nouveauCh">${ico("plus")}<span class="txt-l">Nouveau chantier</span></button>`);
  const dues = relancesDues();
  const actifs = data.chantiers.filter(c => c.statut !== "Terminé").sort((a, b) => a.nom.localeCompare(b.nom));
  const ouverts = data.points.filter(p => p.etat === "ouvert" && chantier(p.chantier_id));
  const retards = ouverts.filter(p => etatPoint(p)[0] === "en_retard").length;
  const valAtt = data.validations.filter(v => v.statut === "attente" && chantier(v.chantier_id)).length;
  let h = "";
  if (!compte) h += `<div class="info">Non connecté à OneDrive : vos saisies restent sur cet appareil. <a href="#" id="cx">Se connecter</a></div>`;
  h += `<div class="grille g4">
    <div class="kpi"><div class="l">Chantiers en cours</div><div class="v">${actifs.length}</div></div>
    <div class="kpi ${dues.length ? "orange" : ""}"><div class="l">Relances du jour</div><div class="v">${dues.length}</div><div class="s">mail${dues.length > 1 ? "s" : ""} à préparer · ${relancesParEntreprise(dues).length} entreprise${relancesParEntreprise(dues).length > 1 ? "s" : ""}</div></div>
    <div class="kpi ${retards ? "rouge" : ""}"><div class="l">Notes à faire</div><div class="v">${ouverts.length}</div><div class="s">${retards} en retard</div></div>
    <div class="kpi"><div class="l">Validations MOA en attente</div><div class="v">${valAtt}</div></div></div>`;
  const ents = relancesParEntreprise(dues);
  if (dues.length) {
    h += `<h2>${ico("mail")} Relances du jour<span class="a-droite sous">${ents.length} entreprise${ents.length > 1 ? "s" : ""}</span></h2><div class="carte">`;
    for (const e of ents) {
      const n = e.groupes.reduce((t, g) => t + g.points.length, 0);
      h += `<div class="rel-ent"><div class="rel-tete"><b>${esc(e.nom)}</b><span class="sous">${n} note${n > 1 ? "s" : ""} · ${e.groupes.length} chantier${e.groupes.length > 1 ? "s" : ""}${e.email ? " · " + esc(e.email) : ""}</span></div>`;
      for (const g of e.groupes) {
        const retard = g.points.some(p => etatPoint(p)[0] === "en_retard");
        h += `<a class="ligne" href="#" data-rel="${dues.indexOf(g)}"><div class="corps"><div class="titre">${esc(g.chantier.nom)}</div>
          <div class="sous">${g.points.length} note${g.points.length > 1 ? "s" : ""} (${esc([...new Set(g.points.map(p => libLot(p.lot)))].join(", "))}) : ${esc(court(g.points.map(p => p.texte).join(" · "), 90))}</div></div>
          <span class="pastille ${retard ? "p-rouge" : "p-orange"}">Relancer</span></a>`;
      }
      h += `</div>`;
    }
    h += `</div>`;
  }
  h += `<h2>${ico("chantiers")} Chantiers en cours</h2>`;
  h += actifs.length ? `<div class="cartes-ch">${actifs.map(carteChantier).join("")}</div>` : `<div class="carte"><div class="vide">Aucun chantier. Créez-en un avec « Nouveau chantier ».</div></div>`;
  const finis = data.chantiers.filter(c => c.statut === "Terminé");
  if (finis.length) h += `<h2>Terminés</h2><div class="carte">${finis.map(c => `<a class="ligne" href="#/c/${c.id}/"><div class="corps">${esc(c.nom)}<div class="sous">${esc(c.adresse || "")}</div></div><span class="fl">›</span></a>`).join("")}</div>`;
  vue(h);
  tous("[data-rel]", e => e.onclick = ev => { ev.preventDefault(); const g = dues[+e.dataset.rel]; mailGroupe(g.chantier.id, g.ref, g.email, g.points); });
  lier("#nouveauCh", () => feuilleChantier(null));
  lier("#cx", ev => { ev.preventDefault(); seConnecter(); });
}
function carteChantier(c) {
  const cv = photo(c.photo_couverture), ouv = pointsDe(c.id, null, true), ret = ouv.filter(p => etatPoint(p)[0] === "en_retard").length;
  const ent = (c.lots || []).filter(l => affectation(c.id, l).ref || affectation(c.id, l).email).length;
  const av = avancementChantier(c.id);
  return `<a class="carte-ch" href="#/c/${c.id}/"><div class="im">${cv ? `<img data-chemin="${esc(cheminPhoto(cv))}" alt="">` : ""}
    <span class="pastille ${c.statut === "En cours" ? "p-bleu" : "p-gris"}">${esc(c.statut || "")}</span></div>
    <div class="bas"><div class="nom">${esc(c.nom)}</div><div class="sous">${esc([c.client, c.adresse].filter(Boolean).join(" · ")) || "&nbsp;"}</div>
    <div class="stats"><span><b>${ent}</b>/${(c.lots || []).length} entreprises</span><span><b>${ouv.length}</b> à faire${ret ? ` <b style="color:var(--rouge)">(${ret} retard)</b>` : ""}</span></div>
    ${av != null ? `<div class="barre-av" title="Avancement ${av} %"><i style="width:${av}%"></i></div>` : ""}</div></a>`;
}

/* ======================================================================= vues : synthèse du chantier */
function vueSynthese(cid) {
  const c = chantier(cid);
  entete(c.nom, filChantier(c), `<button class="btn sec" id="modifCh">${ico("edit")}<span class="txt-l">Modifier</span></button>
    <button class="btn sec" id="photoCh">${ico("camera")}<span class="txt-l">Photo de notes</span></button>
    <button class="btn" id="nvCR">${ico("cr")}<span class="txt-l">Compte-rendu</span></button>`, true);
  const cv = photo(c.photo_couverture), ouv = pointsDe(cid, null, true);
  const ret = ouv.filter(p => etatPoint(p)[0] === "en_retard"), dus = ouv.filter(p => ["a_relancer", "en_retard"].includes(etatPoint(p)[0]));
  const ent = (c.lots || []).filter(l => affectation(cid, l).ref || affectation(cid, l).email).length;
  const vals = validationsDe(cid), vOk = vals.filter(v => v.statut === "valide").length;
  const av = avancementChantier(cid);
  const cl = contact(c.client_ref) || {};
  let h = ongletsMobiles(cid, "");
  h += `<div class="grille g2"><div class="couverture">${cv ? `<img data-chemin="${esc(cheminPhoto(cv))}" data-taille="large" alt="">` : `<div class="vide-c">Pas de photo de présentation</div>`}
      <button class="btn sec petit" id="chCouv">${ico("camera")} Photo de présentation</button></div>
    <div class="carte pad" style="margin:0"><div class="sous">Maître d'ouvrage</div><div style="font-weight:600;font-size:16px">${esc(c.client || cl.societe || cl.nom || "—")}</div>
      <div class="coord">${c.client_contact ? `<span>${esc(c.client_contact)}</span>` : ""}${c.client_tel ? `<a href="tel:${esc(c.client_tel)}">${esc(c.client_tel)}</a>` : ""}${c.client_email ? `<a href="mailto:${esc(c.client_email)}">${esc(c.client_email)}</a>` : ""}</div>
      <div class="grille2" style="margin-top:12px"><div><div class="sous">Adresse</div><div>${esc(c.adresse || "—")}</div></div>
      <div><div class="sous">Statut</div><div>${esc(c.statut || "")}</div></div>
      <div style="margin-top:10px"><div class="sous">Début</div><div>${fr(c.debut) || "—"}</div></div>
      <div style="margin-top:10px"><div class="sous">Fin prévue</div><div>${fr(c.fin_prevue) || "—"}</div></div></div>
      ${c.infos ? `<div class="sous" style="margin-top:12px">Informations</div><div style="white-space:pre-wrap;font-size:14px">${esc(c.infos)}</div>` : ""}
      ${av != null ? `<div class="sous" style="margin-top:12px">Avancement (planning) : <b style="color:var(--texte)">${av} %</b></div><div class="barre-av"><i style="width:${av}%"></i></div>` : ""}</div></div>`;
  h += `<div class="grille g4" style="margin-top:16px">
    <a class="kpi" href="#/c/${cid}/entreprises" style="text-decoration:none;color:inherit"><div class="l">Entreprises retenues</div><div class="v">${ent}<span class="sous"> / ${(c.lots || []).length} lots</span></div></a>
    <div class="kpi ${ret.length ? "rouge" : ""}"><div class="l">Notes à faire</div><div class="v">${ouv.length}</div><div class="s">${ret.length} en retard · ${dus.length} à relancer</div></div>
    <a class="kpi" href="#/c/${cid}/moa" style="text-decoration:none;color:inherit"><div class="l">Validations du MOA</div><div class="v">${vOk}<span class="sous"> / ${vals.length}</span></div></a>
    <a class="kpi" href="#/c/${cid}/documents" style="text-decoration:none;color:inherit"><div class="l">Documents à jour</div><div class="v">${docsAJour(cid).length}</div></a></div>`;
  const pl = planningLignes(cid).filter(x => x.debut && x.fin && x.av < 100 && joursEntre(aujourdhui(), x.debut) <= 21)
    .sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 8);
  const der = crsDe(cid)[0];
  h += `<div class="grille g2e"><div><h2>${ico("mail")} À relancer / en retard</h2><div class="carte">${dus.slice(0, 10).map(lignePointHtml).join("") || `<div class="vide">Rien à relancer.</div>`}</div></div>
    <div><h2>${ico("planning")} Interventions en cours et à venir</h2><div class="carte">${pl.map(x => { const e = etatDelai(affectation(cid, x.lot));
      return `<a class="ligne" href="#/c/${cid}/lot/${encodeURIComponent(x.lot)}"><div class="corps"><div class="titre">${esc(x.lib)}</div><div class="sous">${esc(x.ent || "—")} · ${fr(x.debut)} → ${fr(x.fin)}</div></div><span class="pastille ${e[2]}">${esc(e[1])}</span></a>`; }).join("")
      || `<div class="vide">Aucune intervention dans les 3 semaines. <a href="#/c/${cid}/planning">Planning</a></div>`}</div>
    <h2>${ico("cr")} Dernier compte-rendu</h2><div class="carte">${der ? `<a class="ligne" href="#/c/${cid}/cr/${der.id}"><div class="corps"><div class="titre">Compte-rendu n°${der.numero}</div><div class="sous">Réunion du ${fr(der.date)}${der.envoye_le ? " · envoyé le " + fr(der.envoye_le) : " · non envoyé"}</div></div><span class="fl">›</span></a>` : `<div class="vide">Aucun compte-rendu.</div>`}</div></div></div>`;
  vue(h);
  lier("#modifCh", () => feuilleChantier(c));
  lier("#photoCh", () => prendrePhoto(cid));
  lier("#nvCR", () => nouveauCR(cid));
  lier("#chCouv", () => choisirCouverture(cid, id => { c.photo_couverture = id; enregistrer(c); rendre(); }));
  brancherPoints(cid);
}
function choisirCouverture(cid, fait) {
  const ps = photosDe(cid).filter(p => cheminPhoto(p));
  ouvrirFeuille(`<h3>Photo de présentation</h3><div class="btns"><button class="btn" id="cvNouv">${ico("camera")} Prendre / importer une photo</button></div>
    ${ps.length ? `<div class="sous">Ou choisissez une photo du chantier :</div><div class="galerie petite">${ps.map(p => `<div class="ph" data-cv="${p.id}"><img data-chemin="${esc(cheminPhoto(p))}" data-taille="small" alt=""></div>`).join("")}</div>` : ""}
    <div class="btns"><button class="btn sec" id="ann">Annuler</button></div>`);
  hydrater($("#feuilleContenu"));
  $("#ann").onclick = fermerFeuille;
  tous("[data-cv]", e => e.onclick = () => { $("#feuille").classList.remove("ouverte"); fait(e.dataset.cv); });
  $("#cvNouv").onclick = async () => {
    const f = await choisirFichiers({accept: "image/*", multiple: false});
    const p = await ajouterPhotos(cid, GENERAL, f);
    if (p[0]) { $("#feuille").classList.remove("ouverte"); fait(p[0].id); }
  };
}

/* ======================================================================= vues : entreprises */
function vueEntreprises(cid) {
  const c = chantier(cid);
  entete("Entreprises", filChantier(c, "Entreprises"), `<button class="btn sec" id="ajLot">${ico("plus")}<span class="txt-l">Ajouter un lot</span></button>
    <button class="btn orange" id="envNotes">${ico("mail")}<span class="txt-l">Envoyer les notes</span></button>`, true);
  let h = ongletsMobiles(cid, "entreprises") + `<div class="carte"><div class="defile"><table class="tableau empile"><thead><tr><th>Lot</th><th>Entreprise retenue</th><th>Contact</th><th>Délai d'intervention</th><th>À faire</th><th>État</th></tr></thead><tbody>`;
  for (const lot of c.lots || []) {
    const aff = affectation(cid, lot), k = contactsLot(cid, lot), e = etatDelai(aff);
    const pts = pointsDe(cid, lot, true), ret = pts.filter(p => etatPoint(p)[0] === "en_retard").length;
    const dus = pts.filter(p => ["a_relancer", "en_retard"].includes(etatPoint(p)[0])).length;
    h += `<tr class="clic" data-lot="${esc(lot)}"><td><b>${esc(libLot(lot))}</b></td>
      <td data-l="Entreprise">${k.societe || k.email ? esc(k.societe || k.email) : `<span class="sous">— à choisir</span>`}</td>
      <td data-l="Contact" class="sous">${esc([k.nom, k.tel].filter(Boolean).join(" · "))}</td>
      <td data-l="Délai">${aff.debut && aff.fin ? `${fr(aff.debut)} → ${fr(aff.fin)} <span class="sous">(${semaines(aff.debut, aff.fin)})</span>` : `<span class="sous">—</span>`}</td>
      <td data-l="À faire">${pts.length ? `<b>${pts.length}</b>${ret ? ` <span class="pastille p-rouge">${ret} retard</span>` : dus ? ` <span class="pastille p-orange">${dus} à relancer</span>` : ""}` : `<span class="sous">0</span>`}</td>
      <td><span class="pastille ${e[2]}">${esc(e[1])}</span></td></tr>`;
  }
  h += `</tbody></table></div>${(c.lots || []).length ? "" : `<div class="vide">Aucun lot.</div>`}</div>`;
  vue(h);
  tous("tr[data-lot]", e => e.onclick = () => allerA(`#/c/${cid}/lot/${encodeURIComponent(e.dataset.lot)}`));
  lier("#ajLot", () => feuilleAjouterLot(cid));
  lier("#envNotes", () => envoyerNotes(cid));
}

/* ---------------------------------------------------------------- notes à faire (points) */
function lignePointHtml(p, avecLot = true) {
  const [code, txt] = etatPoint(p), fait = p.etat !== "ouvert";
  const ph = (p.photos || []).map(photo).filter(Boolean);
  const n = (p.relances || []).length;
  const meta = [avecLot ? libLot(p.lot) : "", p.echeance ? "pour le " + fr(p.echeance) : "",
    fait ? "fait le " + fr(p.fait_le) : (n ? `${n} relance${n > 1 ? "s" : ""}` : ""), fait ? "" : (code === "en_attente" && p.relance_le ? "relance le " + fr(p.relance_le) : "")].filter(Boolean).join(" · ");
  return `<div class="pt ${fait ? "fait" : ""}"><button class="coche ${fait ? "ok" : ""}" data-fait="${p.id}" title="${fait ? "Rouvrir" : "Marquer comme fait"}">${fait ? ico("check") : ""}</button>
    <div class="corps" data-point="${p.id}"><div class="txt">${esc(p.texte)}</div><div class="meta">${esc(meta)}</div>
    ${ph.length ? `<div class="vignettes">${ph.map(x => `<img data-chemin="${esc(cheminPhoto(x))}" data-taille="small" data-voir="${x.id}" alt="">`).join("")}</div>` : ""}</div>
    ${fait ? "" : `<span class="pastille ${PASTILLE[code]}">${esc(code === "en_attente" ? "En attente" : txt.replace(/ \(.*\)/, ""))}</span>`}</div>`;
}
function blocPoints(cid, lot) {
  const pts = pointsDe(cid, lot), ouv = pts.filter(p => p.etat === "ouvert"), faits = pts.filter(p => p.etat !== "ouvert")
    .sort((a, b) => (b.fait_le || "").localeCompare(a.fait_le || ""));
  return `<div class="carte"><div class="carte-tete"><h3>${ico("check")} Notes à faire</h3><span class="sous">${ouv.length} en cours</span></div>
    ${ouv.map(p => lignePointHtml(p, false)).join("") || `<div class="vide">Aucune note à faire.</div>`}
    <form class="ajout" data-ajout="${esc(lot)}"><input type="text" placeholder="Nouvelle note à faire…" required><input type="date" title="À faire pour le"><button class="btn">${ico("plus")}</button></form>
    ${faits.length ? `<details class="archive"><summary>Archive : ${faits.length} note${faits.length > 1 ? "s" : ""} réalisée${faits.length > 1 ? "s" : ""}</summary>${faits.map(p => lignePointHtml(p, false)).join("")}</details>` : ""}</div>`;
}
function brancherPoints(cid) {
  tous("[data-fait]", e => e.onclick = () => {
    const p = data.points.find(x => x.id === e.dataset.fait);
    if (p.etat === "ouvert") { Object.assign(p, {etat: "fait", fait_le: aujourdhui()}); toast("Fait ✓ — rangée dans l'archive"); }
    else { Object.assign(p, {etat: "ouvert", fait_le: null}); if (!p.relance_le || iso(p.relance_le) < aujourdhui()) p.relance_le = aujourdhui(); toast("Note rouverte"); }
    enregistrer(p); rendre();
  });
  tous("[data-point]", e => e.onclick = ev => { if (ev.target.dataset.voir) return; feuillePoint(cid, null, data.points.find(p => p.id === e.dataset.point)); });
  tous("[data-voir]", e => e.onclick = ev => { ev.stopPropagation(); voirPhoto(e.dataset.voir); });
  tous("form[data-ajout]", f => f.onsubmit = ev => {
    ev.preventDefault();
    const t = f.querySelector("input[type=text]").value.trim(), ech = f.querySelector("input[type=date]").value || null;
    if (!t) return;
    const freq = +data.reglages.frequence || FREQ;
    const p = {id: nouvelId(), chantier_id: cid, lot: f.dataset.ajout, texte: t, ref: "", email: "", echeance: ech,
      relance_le: ech && ech < plusJours(aujourdhui(), freq) ? ech : plusJours(aujourdhui(), freq), frequence: freq, relances: [],
      etat: "ouvert", fait_le: null, note_id: null, photos: [], cree_le: aujourdhui()};
    data.points.push(p); enregistrer(p); rendre();
    setTimeout(() => { const i = document.querySelector(`form[data-ajout="${CSS.escape(f.dataset.ajout)}"] input[type=text]`); if (i) i.focus(); }, 50);
  });
  tous("[data-note]", e => e.onclick = () => feuilleNote(cid, null, data.notes.find(n => n.id === e.dataset.note)));
}
function noteHtml(n, avecLot) {
  return `<div class="ligne" data-note="${n.id}" style="align-items:flex-start"><div class="corps"><div class="sous">${fr(n.date)}${avecLot ? " · <b>" + esc(libLot(n.lot)) + "</b>" : ""}${n.photo_id ? " · photo de notes" : ""}${n.envoye_le ? " · envoyée le " + fr(n.envoye_le) : ""}</div><div style="white-space:pre-wrap">${esc(n.texte)}</div></div></div>`;
}
function blocPhotos(cid, lot, titre = "Photos") {
  const ps = photosDe(cid, lot).filter(cheminPhoto);
  return `<div class="carte"><div class="carte-tete"><h3>${ico("photos")} ${titre}</h3><button class="btn sec petit" data-ajphotos="${esc(lot)}">${ico("camera")} Ajouter</button></div>
    ${ps.length ? `<div class="galerie petite">${ps.slice(0, 24).map(p => `<div class="ph" data-voir="${p.id}"><img data-chemin="${esc(cheminPhoto(p))}" data-taille="small" alt=""></div>`).join("")}</div>` : `<div class="vide">Aucune photo.</div>`}</div>`;
}
function blocDocuments(cid, lot) {
  const ds = docsAJour(cid, lot);
  return `<div class="carte"><div class="carte-tete"><h3>${ico("documents")} Documents à jour</h3><button class="btn sec petit" data-ajdoc="${esc(lot)}">${ico("plus")} Ajouter</button></div>
    ${ds.map(docHtml).join("") || `<div class="vide">Aucun document.</div>`}</div>`;
}
function docHtml(d) {
  const anciens = data.documents.filter(x => x.titre === d.titre && x.chantier_id === d.chantier_id && x.lot === d.lot && x.remplace_par).length;
  const e = extension(d.nom || d.fichier);
  return `<div class="ligne" data-doc="${d.id}"><div class="ext ${e}">${esc(e)}</div><div class="corps"><div class="titre">${esc(d.titre)}${d.indice ? ` <span class="pastille p-bleu">ind. ${esc(d.indice)}</span>` : ""}</div>
    <div class="sous">${fr(d.date) || ""}${anciens ? ` · ${anciens} version${anciens > 1 ? "s" : ""} précédente${anciens > 1 ? "s" : ""}` : ""}</div></div><span class="fl">›</span></div>`;
}
function brancherBlocs(cid) {
  tous("[data-ajphotos]", e => e.onclick = async () => { const f = await choisirFichiers({accept: "image/*"}); await ajouterPhotos(cid, e.dataset.ajphotos, f); rendre(); });
  tous("[data-voir]", e => e.onclick = ev => { ev.stopPropagation(); voirPhoto(e.dataset.voir); });
  tous("[data-ajdoc]", e => e.onclick = () => feuilleDocument(cid, e.dataset.ajdoc, null));
  tous("[data-doc]", e => e.onclick = () => feuilleDocument(cid, null, data.documents.find(d => d.id === e.dataset.doc)));
}

/* ---------------------------------------------------------------- fiche entreprise / lot */
function vueLot(cid, lot) {
  const c = chantier(cid), aff = affectation(cid, lot), k = contactsLot(cid, lot), e = etatDelai(aff);
  entete(libLot(lot), filChantier(c, `<a href="#/c/${cid}/entreprises">Entreprises</a> › ${esc(libLot(lot))}`),
    `<button class="btn sec" id="modAff">${ico("edit")}<span class="txt-l">Entreprise & délai</span></button>
     ${k.societe || k.email ? `<button class="btn orange" id="relancer">${ico("mail")}<span class="txt-l">Relancer par mail</span></button>` : ""}`, true);
  const pts = pointsDe(cid, lot, true), ret = pts.filter(p => etatPoint(p)[0] === "en_retard").length;
  const prochaine = pts.map(p => iso(p.relance_le)).filter(Boolean).sort()[0];
  const g = groupeDe(cid, "", "", lot), autres = g.lots.filter(l => l !== lot);
  let h = ongletsMobiles(cid, "entreprises");
  h += `<div class="carte pad"><div class="fiche-tete"><div style="flex:1;min-width:220px"><div class="lot">${esc(libLot(lot))}</div>
      <div class="soc">${esc(k.societe || k.email || "Aucune entreprise retenue")}</div>
      <div class="coord">${k.nom ? `<span>${esc(k.nom)}</span>` : ""}${k.tel ? `<a href="tel:${esc(k.tel)}">${esc(k.tel)}</a>` : ""}${k.email ? `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>` : ""}
      ${k.fiche && k.fiche.note ? `<span>${etoiles(k.fiche.note)}</span>` : ""}</div></div>
      ${k.societe || k.email ? `<span class="pastille p-vert">Entreprise retenue</span>` : `<button class="btn" id="choisirEnt">Choisir l'entreprise</button>`}</div>
      ${autres.length ? `<div class="info" style="margin-bottom:0">Cette entreprise a aussi : <b>${autres.map(libLot).map(esc).join(", ")}</b>. Le mail de relance regroupe tous ses lots.</div>` : ""}</div>`;
  h += `<div class="grille g3 g-lotkpi" style="margin-bottom:16px">
    <div class="kpi kpi-delai"><div class="l">Délai pour le planning <a href="#/c/${cid}/planning" class="sous" style="float:right">voir le planning</a></div>
      ${champsDelai(lot, aff)}
      <div class="s"><span class="pastille ${e[2]}">${esc(e[1])}</span>${+aff.avancement ? ` · ${+aff.avancement} %` : ""}</div></div>
    <div class="kpi ${ret ? "rouge" : ""}"><div class="l">Notes à faire</div><div class="v">${pts.length}</div><div class="s">${ret ? ret + " en retard" : "aucune en retard"}</div></div>
    <div class="kpi"><div class="l">Prochaine relance</div><div class="v" style="font-size:16px">${prochaine ? (prochaine <= aujourdhui() ? "Aujourd'hui" : fr(prochaine)) : "—"}</div></div></div>`;
  const ns = notesDe(cid, lot);
  h += `<div class="grille g2"><div>${blocPoints(cid, lot)}
    <div class="carte"><div class="carte-tete"><h3>${ico("note")} Observations</h3><button class="btn sec petit" id="nvNote">${ico("plus")} Observation</button></div>
    ${ns.map(n => noteHtml(n, false)).join("") || `<div class="vide">Aucune observation.</div>`}</div></div>
    <div>${blocDocuments(cid, lot)}${blocPhotos(cid, lot)}</div></div>`;
  vue(h);
  lier("#modAff", () => feuilleAffectation(cid, lot));
  lier("#choisirEnt", () => feuilleAffectation(cid, lot));
  brancherDelais(cid, () => vueLot(cid, lot));
  lier("#relancer", () => relancerEntreprise(cid, lot));
  lier("#nvNote", () => feuilleNote(cid, lot, null));
  brancherPoints(cid); brancherBlocs(cid);
}
function relancerEntreprise(cid, lot) {
  const g = groupeDe(cid, "", "", lot);
  const ouverts = pointsDe(cid, null, true).filter(p => g.lots.includes(p.lot) && ["", g.ref].includes(destinataire(p).ref));
  const notes = notesAEnvoyer(cid, g.lots);
  if (!ouverts.length && !notes.length) return toast("Aucune note à faire ni observation nouvelle pour cette entreprise");
  feuilleMail(cid, g.ref, g.email, ouverts, [], notes, g.lots);
}

/* ======================================================================= vues : note générale */
function vueGeneral(cid) {
  const c = chantier(cid);
  entete("Note générale", filChantier(c, "Note générale"), `<button class="btn sec" id="nvNote">${ico("plus")}<span class="txt-l">Observation datée</span></button>`, true);
  const ns = notesDe(cid, GENERAL);
  let h = ongletsMobiles(cid, "general");
  h += `<div class="grille g2"><div><div class="carte"><div class="carte-tete"><h3>${ico("note")} Note générale du chantier</h3><span class="sous" id="ngEtat">${c.note_generale_le ? "modifiée le " + new Date(c.note_generale_le).toLocaleString("fr-FR", {dateStyle: "short", timeStyle: "short"}) : ""}</span></div>
    <div style="padding:12px"><textarea id="ng" style="min-height:320px;border:0;outline:0;padding:4px" placeholder="Toutes vos observations sur le chantier : accès, sécurité, aléas, décisions, points de vigilance…">${esc(c.note_generale || "")}</textarea></div></div>
    <h2>Observations datées</h2><div class="carte">${ns.map(n => noteHtml(n, false)).join("") || `<div class="vide">Aucune observation datée.</div>`}</div></div>
    <div>${blocPoints(cid, GENERAL)}${blocPhotos(cid, GENERAL, "Photos générales")}</div></div>`;
  vue(h);
  let t = null;
  $("#ng").oninput = () => {
    $("#ngEtat").textContent = "…"; clearTimeout(t);
    t = setTimeout(() => { c.note_generale = $("#ng").value; c.note_generale_le = horodatage(); enregistrer(c); $("#ngEtat").textContent = "enregistrée ✓"; }, 700);
  };
  lier("#nvNote", () => feuilleNote(cid, GENERAL, null));
  brancherPoints(cid); brancherBlocs(cid);
}

/* ======================================================================= vues : maître d'ouvrage */
function vueMOA(cid) {
  const c = chantier(cid), cl = contact(c.client_ref) || {};
  entete("Maître d'ouvrage", filChantier(c, "Maître d'ouvrage"), `<button class="btn" id="nvVal">${ico("plus")}<span class="txt-l">Nouvelle validation</span></button>`, true);
  const vals = validationsDe(cid);
  const n = s => vals.filter(v => v.statut === s).length;
  let h = ongletsMobiles(cid, "moa");
  h += `<div class="carte pad"><div class="fiche-tete"><div style="flex:1"><div class="lot">Maître d'ouvrage</div><div class="soc">${esc(c.client || cl.societe || cl.nom || "—")}</div>
    <div class="coord">${c.client_contact ? `<span>${esc(c.client_contact)}</span>` : ""}${c.client_tel ? `<a href="tel:${esc(c.client_tel)}">${esc(c.client_tel)}</a>` : ""}${c.client_email ? `<a href="mailto:${esc(c.client_email)}">${esc(c.client_email)}</a>` : ""}</div></div>
    <button class="btn sec petit" id="modCl">${ico("edit")} Coordonnées</button></div></div>
    <div class="grille g3" style="margin-bottom:6px"><div class="kpi vert"><div class="l">Validé</div><div class="v">${n("valide")}</div></div>
    <div class="kpi rouge"><div class="l">Non validé</div><div class="v">${n("refuse")}</div></div><div class="kpi"><div class="l">En attente</div><div class="v" style="color:var(--jaune)">${n("attente")}</div></div></div>`;
  const lots = [GENERAL, ...(c.lots || [])];
  for (const lot of lots) {
    const vs = validationsDe(cid, lot);
    if (!vs.length) continue;
    h += `<h2>${esc(libLot(lot))}<span class="a-droite"><button class="btn sec petit" data-nvval="${esc(lot)}">${ico("plus")} Ajouter</button></span></h2><div class="carte">${vs.map(validationHtml).join("")}</div>`;
  }
  if (!vals.length) h += `<div class="carte"><div class="vide">Aucune validation enregistrée.<br>Exemples : choix du carrelage, teinte de peinture (référence), type de menuiseries, implantation, plan de charpente…</div></div>`;
  vue(h);
  lier("#nvVal", () => feuilleValidation(cid, null, null));
  lier("#modCl", () => feuilleChantier(c));
  tous("[data-nvval]", e => e.onclick = () => feuilleValidation(cid, e.dataset.nvval, null));
  tous("[data-val]", e => e.onclick = ev => { if (ev.target.closest(".statut3") || ev.target.dataset.voir) return; feuilleValidation(cid, null, data.validations.find(v => v.id === e.dataset.val)); });
  tous(".statut3 button", b => b.onclick = () => {
    const v = data.validations.find(x => x.id === b.closest(".statut3").dataset.id);
    v.statut = b.dataset.s; v.date = aujourdhui(); enregistrer(v); rendre();
  });
  tous("[data-voir]", e => e.onclick = ev => { ev.stopPropagation(); voirPhoto(e.dataset.voir); });
}
function validationHtml(v) {
  const ph = (v.photos || []).map(photo).filter(Boolean);
  return `<div class="ligne" data-val="${v.id}" style="align-items:flex-start"><div class="corps"><div class="titre">${esc(v.objet)}</div>
    ${v.reference ? `<div>Réf. : <b>${esc(v.reference)}</b></div>` : ""}${v.note ? `<div class="sous" style="white-space:pre-wrap">${esc(v.note)}</div>` : ""}
    <div class="sous">${v.statut !== "attente" && v.date ? STATUT_V[v.statut][0] + " le " + fr(v.date) : "En attente de décision"}</div>
    ${ph.length ? `<div class="vignettes">${ph.map(x => `<img data-chemin="${esc(cheminPhoto(x))}" data-taille="small" data-voir="${x.id}" alt="">`).join("")}</div>` : ""}</div>
    <div class="statut3" data-id="${v.id}">${["valide", "refuse", "attente"].map(s => `<button data-s="${s}" class="sv-${s} ${v.statut === s ? "on" : ""}">${s === "valide" ? "Validé" : s === "refuse" ? "Non validé" : "Attente"}</button>`).join("")}</div></div>`;
}
function feuilleValidation(cid, lot, v) {
  const c = chantier(cid);
  const x = v || {lot: lot || GENERAL, statut: "attente", photos: []};
  ouvrirFeuille(`<h3>${v ? "Validation du maître d'ouvrage" : "Nouvelle validation"}</h3><div class="sous">${esc(c.nom)}</div>
    <div class="grille2"><div><label>Lot</label><select id="vLot">${optionsLots(c, x.lot)}</select></div>
    <div><label>Statut</label><select id="vStatut">${Object.entries(STATUT_V).map(([k, [t]]) => `<option value="${k}" ${x.statut === k ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
    <label>Objet</label><input id="vObjet" value="${esc(x.objet || "")}" placeholder="ex. Peinture façade, carrelage salle de bain, menuiseries…">
    <label>Référence / choix</label><input id="vRef" value="${esc(x.reference || "")}" placeholder="ex. RAL 9010, Tollens Mat Velouté, Grès 60×60 Gris anthracite…">
    <div class="grille2"><div><label>Date de la décision</label><input id="vDate" type="date" value="${iso(x.date) || aujourdhui()}"></div><div></div></div>
    <label>Note</label><textarea id="vNote" style="min-height:80px">${esc(x.note || "")}</textarea>
    ${v ? `<div class="vignettes">${(v.photos || []).map(photo).filter(Boolean).map(p => `<img data-chemin="${esc(cheminPhoto(p))}" data-taille="small" alt="">`).join("")}</div>` : ""}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="vPhoto">${ico("camera")} Photo</button>${v ? `<button class="btn danger" id="sup">Supprimer</button>` : ""}<button class="btn sec" id="ann">Annuler</button></div>`);
  hydrater($("#feuilleContenu"));
  let fichiers = [];
  $("#ann").onclick = fermerFeuille;
  $("#vPhoto").onclick = async () => { fichiers = fichiers.concat(await choisirFichiers({accept: "image/*"})); toast(`${fichiers.length} photo(s) à ajouter`); };
  $("#ok").onclick = async () => {
    const objet = $("#vObjet").value.trim();
    if (!objet) return toast("Indiquez l'objet de la validation");
    let y = v;
    const champs = {lot: $("#vLot").value, objet, reference: $("#vRef").value.trim(), statut: $("#vStatut").value, date: $("#vDate").value || aujourdhui(), note: $("#vNote").value.trim()};
    if (y) Object.assign(y, champs); else { y = Object.assign({id: nouvelId(), chantier_id: cid, photos: [], cree_le: horodatage()}, champs); data.validations.push(y); }
    if (fichiers.length) { const ps = await ajouterPhotos(cid, y.lot, fichiers, {validation_id: y.id}); y.photos = (y.photos || []).concat(ps.map(p => p.id)); }
    enregistrer(y); fermerFeuille();
  };
  lier("#sup", () => { if (confirm("Supprimer cette validation ?")) { supprimer("validations", v.id); fermerFeuille(); } });
}

/* ======================================================================= vues : planning de Gantt */
function vuePlanning(cid) {
  const c = chantier(cid);
  entete("Planning", filChantier(c, "Planning"), `<button class="btn sec" id="modDates">${ico("edit")}<span class="txt-l">Dates du chantier</span></button>`, true);
  const toutes = planningLignes(cid), lignes = toutes.filter(l => l.debut && l.fin), sans = toutes.filter(l => !(l.debut && l.fin));
  let h = ongletsMobiles(cid, "planning");
  h += `<div class="carte"><div class="carte-tete"><h3>${ico("planning")} Planning des interventions</h3>
    <span class="sous aide">Modifiez le début ou le délai à gauche, ou glissez une barre (bords = changer le délai) · cliquez sur un lot pour l'entreprise et l'avancement</span></div>
    ${lignes.length ? `<div class="gantt" id="gantt"></div>` : `<div class="vide">Aucun lot n'a encore de délai. Indiquez un délai ci-dessous ou dans la fiche du lot.</div>`}</div>`;
  if (lignes.length) h += `<div class="sous" style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:16px"><span><span class="pastille p-bleu">■</span> prévu / en cours</span><span><span class="pastille p-rouge">■</span> en retard</span><span><span class="pastille p-vert">■</span> terminé</span><span style="color:#e5484d">│ aujourd'hui</span></div>`;
  if (sans.length) h += `<div class="carte"><div class="carte-tete"><h3>Lots sans délai</h3><span class="sous">indiquez un délai pour les faire apparaître sur le planning</span></div>
    ${sans.map(l => `<div class="ligne sans-delai"><div class="corps"><b>${esc(l.lib)}</b><div class="sous">${esc(l.ent || "—")}</div></div>${champsDelai(l.lot, affectation(cid, l.lot), true)}</div>`).join("")}</div>`;
  vue(h);
  if (lignes.length) dessinerGantt(cid, lignes);
  brancherDelais(cid, () => vuePlanning(cid));
  lier("#modDates", () => feuilleChantier(c));
}
// le planning ne couvre que la période des barres (semaines entières), pas tout le chantier
function bornesPlanning(cid, lignes) {
  const ds = lignes.filter(l => l.debut && l.fin).flatMap(l => [l.debut, l.fin]).sort();
  let d0 = dateDe(ds[0] || aujourdhui()), d1 = dateDe(ds[ds.length - 1] || plusJours(aujourdhui(), 27));
  d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));           // lundi de la première semaine
  d1.setDate(d1.getDate() + (7 - d1.getDay()) % 7);             // dimanche de la dernière semaine
  return [d0, Math.round((d1 - d0) / 864e5) + 1];
}
function numSemaine(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7);
}
function dessinerGantt(cid, lignes) {
  const boite = $("#gantt");
  const [d0, nj] = bornesPlanning(cid, lignes);
  const LIB = innerWidth <= 900 ? 170 : 310;
  const larg = boite.clientWidth - LIB - 2;
  const px = Math.max(4, Math.min(40, larg / nj));
  const W = Math.round(px * nj);
  const xDe = i => Math.round(joursEntre(isoJour(d0), i) * px);
  const fond = `background-image:repeating-linear-gradient(to right,transparent 0,transparent ${px * 7 - 1}px,#eef1f5 ${px * 7 - 1}px,#eef1f5 ${px * 7}px)`;
  let mois = "", sem = "";
  for (let i = 0; i < nj; i++) {
    const d = new Date(d0); d.setDate(d.getDate() + i);
    if (d.getDate() === 1 || (i === 0 && d.getDate() < 25)) mois += `<div class="g-mois" style="left:${i * px}px;width:${Math.min(nj - i, Math.round((new Date(d.getFullYear(), d.getMonth() + 1, 1) - d) / 864e5)) * px}px">${d.toLocaleDateString("fr-FR", px * 20 >= 110 ? {month: "long", year: "numeric"} : {month: "short", year: "2-digit"})}</div>`;
    if (d.getDay() === 1) sem += `<div class="g-sem" style="left:${i * px}px;width:${px * 7}px">${px * 7 >= 34 ? "S" + numSemaine(d) + (px * 7 >= 60 ? " · " + d.getDate() : "") : ""}</div>`;
  }
  let h = `<div class="g-l g-tete"><div class="g-lib"><b>Lot</b><span>Début · délai</span></div><div class="g-piste" style="width:${W}px;height:44px">${mois}${sem}</div></div>`;
  for (const l of lignes) {
    h += `<div class="g-l"><div class="g-lib" data-glib="${esc(l.lot)}"><b>${esc(l.lib)}</b><span>${esc(l.ent || "—")}</span>${champsDelai(l.lot, affectation(cid, l.lot), true)}</div><div class="g-piste" style="width:${W}px;${fond}" data-piste="${esc(l.lot)}">`;
    h += `<div class="g-barre ${l.etat === "retard" ? "retard" : l.etat === "fini" ? "fini" : ""}" data-barre="${esc(l.lot)}" style="left:${xDe(l.debut)}px;width:${Math.max(px, (joursEntre(l.debut, l.fin) + 1) * px)}px" title="${esc(l.lib)} : ${fr(l.debut)} → ${fr(l.fin)} (${esc(texteDelai(affectation(cid, l.lot)))})"><i style="width:${Math.min(100, l.av)}%"></i><span>${esc(l.ent || l.lib)}${l.av ? " · " + l.av + " %" : ""}</span></div>`;
    h += `</div></div>`;
  }
  const xa = xDe(aujourdhui());
  boite.innerHTML = h + (xa >= 0 && xa <= W ? `<div class="g-auj" style="left:${LIB + xa + px / 2}px"></div>` : "");
  tous("[data-glib]", e => e.onclick = () => feuilleAffectation(cid, e.dataset.glib));
  tous("[data-barre]", b => {
    b.onpointerdown = ev => {
      ev.preventDefault();
      const lot = b.dataset.barre, r = b.getBoundingClientRect();
      const mode = ev.clientX - r.left < 8 ? "debut" : r.right - ev.clientX < 8 ? "fin" : "tout";
      const x0 = ev.clientX, g0 = b.offsetLeft, w0 = b.offsetWidth;
      let dj = 0;
      b.setPointerCapture(ev.pointerId); b.style.cursor = "grabbing";
      b.onpointermove = e2 => {
        dj = Math.round((e2.clientX - x0) / px);
        if (mode === "tout") b.style.left = g0 + dj * px + "px";
        else if (mode === "debut") { const w = w0 - dj * px; if (w >= px) { b.style.left = g0 + dj * px + "px"; b.style.width = w + "px"; } }
        else { const w = w0 + dj * px; if (w >= px) b.style.width = w + "px"; }
        b.title = dj ? (dj > 0 ? "+" : "") + dj + " j" : "";
      };
      b.onpointerup = () => {
        b.onpointermove = b.onpointerup = null;
        if (!dj) return feuilleAffectation(cid, lot);
        const c2 = chantier(cid), a = c2.affectations[lot];
        if (mode !== "fin") a.debut = plusJours(a.debut, dj);
        if (mode !== "debut") a.fin = plusJours(a.fin, dj);
        if (a.fin < a.debut) a.fin = a.debut;
        if (mode !== "tout") delaiDepuisDates(a);
        enregistrer(c2); toast(`${libLot(lot)} : ${fr(a.debut)} → ${fr(a.fin)} · ${texteDelai(a)}`); vuePlanning(cid);
      };
    };
  });
}

/* ======================================================================= vues : documents */
function vueDocuments(cid) {
  const c = chantier(cid);
  entete("Documents", filChantier(c, "Documents"), `<button class="btn" id="ajDoc">${ico("plus")}<span class="txt-l">Ajouter un document</span></button>`, true);
  let h = ongletsMobiles(cid, "documents");
  const tousD = docsAJour(cid);
  for (const lot of [GENERAL, ...(c.lots || [])]) {
    const ds = tousD.filter(d => d.lot === lot);
    if (!ds.length) continue;
    h += `<h2>${esc(lot === GENERAL ? "Général (plans, permis, pièces du marché…)" : libLot(lot))}</h2><div class="carte">${ds.map(docHtml).join("")}</div>`;
  }
  if (!tousD.length) h += `<div class="carte"><div class="vide">Aucun document. Ajoutez vos plans, CCTP, permis, notices…<br>Quand un plan change d'indice, ouvrez-le et choisissez « Nouvelle version » : l'ancien est rangé dans l'historique.</div></div>`;
  vue(h);
  lier("#ajDoc", () => feuilleDocument(cid, GENERAL, null));
  brancherBlocs(cid);
}
function feuilleDocument(cid, lot, d, versionDe = null) {
  const c = chantier(cid);
  if (d && !versionDe) {           // fiche d'un document existant
    const hist = data.documents.filter(x => x.chantier_id === cid && x.titre === d.titre && x.lot === d.lot && x.id !== d.id)
      .sort((a, b) => (b.ajoute_le || "").localeCompare(a.ajoute_le || ""));
    ouvrirFeuille(`<h3>${esc(d.titre)}${d.indice ? " — indice " + esc(d.indice) : ""}</h3><div class="sous">${esc(libLot(d.lot))} · ${esc(d.nom || "")} · ${fr(d.date)}${d.remplace_par ? " · <b>version remplacée</b>" : ""}</div>
      ${d.note ? `<p style="white-space:pre-wrap">${esc(d.note)}</p>` : ""}
      <div class="btns"><button class="btn" id="ouv">${ico("documents")} Ouvrir</button>${d.remplace_par ? "" : `<button class="btn sec" id="nvVer">${ico("plus")} Nouvelle version</button>`}
      <button class="btn danger" id="sup">Supprimer</button><button class="btn sec" id="ann">Fermer</button></div>
      ${hist.length ? `<h2>Historique</h2><div class="carte">${hist.map(x => `<div class="ligne" data-hist="${x.id}"><div class="corps"><div>${x.indice ? "Indice " + esc(x.indice) : esc(x.nom || "")}</div><div class="sous">${fr(x.date)}${x.remplace_par ? " · remplacé" : " · à jour"}</div></div><span class="fl">›</span></div>`).join("")}</div>` : ""}`);
    $("#ann").onclick = fermerFeuille;
    $("#ouv").onclick = () => ouvrirFichier(d.fichier, d.nom);
    lier("#nvVer", () => feuilleDocument(cid, d.lot, null, d));
    $("#sup").onclick = () => {
      if (!confirm("Retirer ce document de la liste ? (le fichier reste dans OneDrive)")) return;
      const ancien = data.documents.find(x => x.remplace_par === d.id);
      if (ancien) { ancien.remplace_par = null; ancien.modifie_le = horodatage(); }
      supprimer("documents", d.id); fermerFeuille();
    };
    tous("[data-hist]", e => e.onclick = () => { const x = data.documents.find(y => y.id === e.dataset.hist); ouvrirFichier(x.fichier, x.nom); });
    return;
  }
  const base = versionDe || {lot: lot || GENERAL};
  const indSuiv = i => !i ? "" : /^[A-Y]$/i.test(i) ? String.fromCharCode(i.charCodeAt(0) + 1) : /^\d+$/.test(i) ? String(+i + 1) : "";
  ouvrirFeuille(`<h3>${versionDe ? "Nouvelle version de « " + esc(versionDe.titre) + " »" : "Ajouter un document"}</h3><div class="sous">${esc(c.nom)}</div>
    <label>Fichier</label><button class="btn sec plein" id="dFich">${ico("documents")} Choisir le fichier…</button><div class="sous" id="dNom" style="margin-top:4px"></div>
    <label>Titre</label><input id="dTitre" value="${esc(base.titre || "")}" ${versionDe ? "disabled" : ""} placeholder="ex. Plan RDC, Plan de façades, CCTP Plomberie…">
    <div class="grille3"><div><label>Lot</label><select id="dLot" ${versionDe ? "disabled" : ""}>${optionsLots(c, base.lot)}</select></div>
    <div><label>Indice</label><input id="dInd" value="${esc(versionDe ? indSuiv(versionDe.indice) : "")}" placeholder="A, B, C…"></div>
    <div><label>Date</label><input id="dDate" type="date" value="${aujourdhui()}"></div></div>
    <label>Note</label><input id="dNote" placeholder="ex. modification des réservations cuisine">
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`);
  let fichier = null;
  $("#ann").onclick = fermerFeuille;
  $("#dFich").onclick = async () => {
    const f = (await choisirFichiers({multiple: false}))[0];
    if (!f) return;
    fichier = f; $("#dNom").textContent = f.name + " · " + Math.round(f.size / 1024) + " Ko";
    if (!$("#dTitre").value) $("#dTitre").value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  };
  $("#ok").onclick = async () => {
    if (!fichier) return toast("Choisissez le fichier");
    const titre = $("#dTitre").value.trim();
    if (!titre) return toast("Indiquez un titre");
    const lotD = $("#dLot").value, ind = $("#dInd").value.trim();
    const nom = nomDossier(fichier.name.replace(/(\.[^.]+)$/, (ind ? " ind " + ind : "") + " " + heureCode() + "$1"));
    const chemin = `${nomDossier(c.nom)}/Documents/${nomDossier(libLot(lotD))}/${nom}`;
    await deposer(chemin, fichier);
    const n = {id: nouvelId(), chantier_id: cid, lot: lotD, titre, indice: ind, date: $("#dDate").value || aujourdhui(), note: $("#dNote").value.trim(),
      fichier: chemin, nom: fichier.name, taille: fichier.size, type: fichier.type, remplace_par: null, ajoute_le: horodatage()};
    data.documents.push(n);
    if (versionDe) { versionDe.remplace_par = n.id; versionDe.modifie_le = horodatage(); }
    enregistrer(n); fermerFeuille(); toast("Document ajouté — envoi dans OneDrive");
  };
}

/* ======================================================================= vues : photos */
let filtrePhotos = "";
function vuePhotos(cid) {
  const c = chantier(cid);
  entete("Photos", filChantier(c, "Photos"), `<button class="btn sec" id="phNotes">${ico("note")}<span class="txt-l">Photo de notes</span></button>
    <button class="btn" id="ajPh">${ico("camera")}<span class="txt-l">Ajouter des photos</span></button>`, true);
  const ps = photosDe(cid).filter(cheminPhoto);
  const lots = [...new Set(ps.map(p => p.lot || "__notes"))];
  const vis = ps.filter(p => !filtrePhotos || (p.lot || "__notes") === filtrePhotos);
  let h = ongletsMobiles(cid, "photos");
  h += `<div class="btns" style="margin-top:0"><div class="seg" id="filtre"><button data-f="" class="${!filtrePhotos ? "on" : ""}">Toutes (${ps.length})</button>${lots.map(l =>
    `<button data-f="${esc(l)}" class="${filtrePhotos === l ? "on" : ""}">${esc(l === "__notes" ? "Notes manuscrites" : libLot(l))}</button>`).join("")}</div></div>`;
  const parJour = new Map();
  for (const p of vis) { const j = p.date || (p.ajoute_le || "").slice(0, 10); if (!parJour.has(j)) parJour.set(j, []); parJour.get(j).push(p); }
  for (const [j, l] of parJour) h += `<h2>${fr(j) || "Sans date"}</h2><div class="carte"><div class="galerie">${l.map(p =>
    `<div class="ph" data-voir="${p.id}"><img data-chemin="${esc(cheminPhoto(p))}" data-taille="medium" alt=""><span>${esc(p.lot ? libLot(p.lot) : "Notes manuscrites")}${p.legende ? " · " + esc(p.legende) : ""}</span></div>`).join("")}</div></div>`;
  if (!vis.length) h += `<div class="carte"><div class="vide">Aucune photo.</div></div>`;
  vue(h);
  tous("#filtre button", b => b.onclick = () => { filtrePhotos = b.dataset.f; rendre(); });
  lier("#phNotes", () => prendrePhoto(cid));
  lier("#ajPh", () => {
    ouvrirFeuille(`<h3>Ajouter des photos</h3><label>Lot concerné</label><select id="phLot">${optionsLots(c, filtrePhotos && filtrePhotos !== "__notes" ? filtrePhotos : GENERAL)}</select>
      <div class="btns"><button class="btn" id="ok">${ico("camera")} Choisir les photos</button><button class="btn sec" id="ann">Annuler</button></div>`);
    $("#ann").onclick = fermerFeuille;
    $("#ok").onclick = async () => { const l = $("#phLot").value; const f = await choisirFichiers({accept: "image/*"}); $("#feuille").classList.remove("ouverte"); await ajouterPhotos(cid, l, f); rendre(); };
  });
  brancherBlocs(cid);
}
function voirPhoto(id) {
  const p = photo(id);
  if (!p) return;
  const c = chantier(p.chantier_id), fichiers = p.fichiers || [];
  let i = 0;
  const v = $("#visionneuse");
  const dessiner = async () => {
    v.innerHTML = `<div class="haut"><div><b>${esc(p.lot ? libLot(p.lot) : "Notes manuscrites")}</b> · ${fr(p.date)}${fichiers.length > 1 ? ` · page ${i + 1}/${fichiers.length}` : ""}${p.legende ? "<br>" + esc(p.legende) : ""}</div>
      ${fichiers.length > 1 ? `<button class="btn sec petit" id="vSuiv">Page suivante</button>` : ""}
      <button class="btn sec petit" id="vLeg">${ico("edit")} Légende</button><button class="btn sec petit" id="vCouv">Photo de présentation</button>
      <button class="btn danger petit" id="vSup">Supprimer</button><button class="btn petit" id="vFerm">${ico("x")}</button></div>
      <div class="img"><span class="attente"></span></div>`;
    $("#vFerm").onclick = () => { v.classList.remove("ouverte"); v.innerHTML = ""; };
    lier("#vSuiv", () => { i = (i + 1) % fichiers.length; dessiner(); });
    $("#vLeg").onclick = () => { const t = prompt("Légende de la photo :", p.legende || ""); if (t != null) { p.legende = t.trim(); enregistrer(p); dessiner(); } };
    $("#vCouv").onclick = () => { c.photo_couverture = p.id; enregistrer(c); toast("Photo de présentation du chantier"); };
    $("#vSup").onclick = () => {
      if (!confirm("Retirer cette photo du chantier ? (le fichier reste dans OneDrive)")) return;
      for (const x of data.points) if ((x.photos || []).includes(p.id)) { x.photos = x.photos.filter(y => y !== p.id); x.modifie_le = horodatage(); }
      supprimer("photos", p.id); v.classList.remove("ouverte"); rendre();
    };
    const u = await urlImage(fichiers[i], "large");
    const boite = v.querySelector(".img");
    if (!u) boite.innerHTML = `<div style="color:#fff">Photo indisponible (hors ligne ?)</div>`;
    else boite.innerHTML = `<img src="${u}" alt="">`;
  };
  v.classList.add("ouverte"); dessiner();
}

/* ======================================================================= feuilles (formulaires) */
function ouvrirFeuille(html) {
  $("#feuilleContenu").innerHTML = html; $("#feuille").classList.add("ouverte");
  $("#feuille").onclick = e => { if (e.target.id === "feuille") fermerFeuille(); };
}
function fermerFeuille() { $("#feuille").classList.remove("ouverte"); rendre(); }
const optionsLots = (c, choisi) => [GENERAL, ...(c.lots || [])].map(l => `<option value="${esc(l)}" ${l === choisi ? "selected" : ""}>${esc(libLot(l))}</option>`).join("");

function feuilleNote(cid, lot, note) {
  const c = chantier(cid);
  ouvrirFeuille(`<h3>${note ? "Modifier la note" : "Nouvelle note"}</h3><div class="sous" style="color:var(--gris)">${esc(c.nom)}</div>
    <div class="grille2"><div><label>Lot</label><select id="nLot">${optionsLots(c, note ? note.lot : (lot || GENERAL))}</select></div>
    <div><label>Date</label><input id="nDate" type="date" value="${note ? iso(note.date) : aujourdhui()}"></div></div>
    <label>Texte</label><textarea id="nTexte" placeholder="Ce que vous avez constaté…">${esc(note ? note.texte : "")}</textarea>
    ${note ? "" : `<label class="case" style="padding:10px 2px;color:var(--texte)"><input type="checkbox" id="nPoint"> Créer aussi un point à relancer</label>`}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>${note ? `<button class="btn sec" id="enPoint">→ Point</button><button class="btn danger" id="sup">Supprimer</button>` : ""}<button class="btn sec" id="ann">Annuler</button></div>`);
  if (!note) setTimeout(() => $("#nTexte").focus(), 100);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const t = $("#nTexte").value.trim();
    if (!t) return toast("La note est vide");
    const l = $("#nLot").value, d = $("#nDate").value || aujourdhui();
    let n = note;
    if (n) Object.assign(n, {texte: t, lot: l, date: d});
    else { n = {id: nouvelId(), chantier_id: cid, lot: l, texte: t, date: d, photo_id: null, cree_le: new Date().toISOString().slice(0, 19)}; data.notes.push(n); }
    enregistrer(n);
    if (!note && $("#nPoint").checked) return feuillePoint(cid, l, null, t, n.id);
    fermerFeuille();
  };
  if (note) {
    $("#sup").onclick = () => { if (confirm("Supprimer cette note ?")) { supprimer("notes", note.id); fermerFeuille(); } };
    $("#enPoint").onclick = () => feuillePoint(cid, note.lot, null, note.texte, note.id);
  }
}


function feuilleAjouterLot(cid) {
  const c = chantier(cid), dispo = tousLots().filter(l => !(c.lots || []).includes(l));
  ouvrirFeuille(`<h3>Ajouter un lot</h3>
    ${dispo.length ? `<label>Lot existant</label><select id="lExist"><option value="">—</option>${dispo.map(l => `<option value="${esc(l)}">${esc(libLot(l))}</option>`).join("")}</select>` : ""}
    <label>Ou un nouveau lot</label><input id="lNouveau" placeholder="ex. Climatisation, Serrurerie…">
    <p style="font-size:13px;color:var(--gris)">Un nouveau lot devient disponible pour tous les chantiers (et sur le PC).</p>
    <div class="btns"><button class="btn" id="ok">Ajouter</button><button class="btn sec" id="ann">Annuler</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    let code = ($("#lExist") || {}).value || "";
    try { if ($("#lNouveau").value.trim()) code = ajouterLotPerso($("#lNouveau").value); } catch (e) { return toast(e.message); }
    if (!code) return toast("Choisissez ou tapez un lot");
    c.lots = c.lots || [];
    if (!c.lots.includes(code)) c.lots.push(code);
    enregistrer(c); fermerFeuille(); toast("Lot « " + libLot(code) + " » ajouté");
  };
}

/* ======================================================================= comptes-rendus */
function vueListeCR(cid) {
  const c = chantier(cid);
  entete("Comptes-rendus", filChantier(c, "Comptes-rendus"), `<button class="btn" id="nvCR">${ico("plus")}<span class="txt-l">Nouveau compte-rendu</span></button>`, true);
  const crs = crsDe(cid);
  let h = ongletsMobiles(cid, "cr");
  h += `<div class="carte">${crs.map(r => {
    const pres = Object.values(r.presences || {}).filter(x => x === "present").length;
    return `<a class="ligne" href="#/c/${cid}/cr/${r.id}"><div class="ext pdf">CR</div><div class="corps"><div class="titre">Compte-rendu n°${r.numero} — réunion du ${fr(r.date)}</div>
      <div class="sous">${pres} présent${pres > 1 ? "s" : ""}${r.envoye_le ? ` · envoyé le ${fr(r.envoye_le)} à ${(r.envoye_a || []).length} destinataire(s)` : ""}</div></div>
      <span class="pastille ${r.envoye_le ? "p-vert" : "p-jaune"}">${r.envoye_le ? "Envoyé" : "Brouillon"}</span></a>`;
  }).join("") || `<div class="vide">Aucun compte-rendu. Le compte-rendu reprend la photo de présentation, les intervenants et leur présence, les notes non faites avec photos, le planning et les documents à jour.</div>`}</div>`;
  vue(h);
  lier("#nvCR", () => nouveauCR(cid));
}
function nouveauCR(cid) {
  const c = chantier(cid), prec = crsDe(cid)[0];
  const cr = {id: nouvelId(), chantier_id: cid, numero: ((prec || {}).numero || 0) + 1, date: aujourdhui(), prochaine: plusJours(aujourdhui(), 7),
    couverture: c.photo_couverture || null, presences: {}, dest: {}, observations: "",
    options: {obs: true, obs_nouvelles: false, points: true, photos: true, leves: true, planning: true, moa: false},
    documents: docsAJour(cid).map(d => d.id), cree_le: horodatage()};
  data.comptes_rendus.push(cr); enregistrer(cr);
  allerA(`#/c/${cid}/cr/${cr.id}`);
}
function crPrecedent(cr) {
  return crsDe(cr.chantier_id).filter(r => r.numero < cr.numero).sort((a, b) => b.numero - a.numero)[0] || null;
}
function contenuCR(cr) {
  const cid = cr.chantier_id, c = chantier(cid), prec = crPrecedent(cr);
  const ouverts = pointsDe(cid, null, true);
  const leves = data.points.filter(p => p.chantier_id === cid && p.etat !== "ouvert" && (!prec || (iso(p.fait_le) || "") >= iso(prec.date)) && (iso(p.fait_le) || "") <= iso(cr.date));
  // observations de chaque lot (toutes, ou seulement celles depuis le compte-rendu précédent)
  const o = cr.options || {}, jCR = iso(cr.date) || aujourdhui();
  const obs = data.notes.filter(n => n.chantier_id === cid && (n.texte || "").trim() && (iso(n.date) || "") <= jCR
      && (!o.obs_nouvelles || !prec || (iso(n.date) || "") > iso(prec.date)))
    .sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot) || ((a.date || "") + (a.cree_le || "")).localeCompare((b.date || "") + (b.cree_le || "")));
  return {c, prec, ouverts, leves, obs, vals: validationsDe(cid), docs: (cr.documents || []).map(i => data.documents.find(d => d.id === i)).filter(Boolean),
    inter: intervenantsDe(cid)};
}
// regroupe les observations par lot, dans l'ordre des lots
function lotsObs(notes) {
  const m = new Map();
  for (const n of notes) { if (!m.has(n.lot)) m.set(n.lot, []); m.get(n.lot).push(n); }
  return [...m.entries()].sort((a, b) => ordreLot(a[0]) - ordreLot(b[0]));
}
function vueCR(cid, crid) {
  const cr = data.comptes_rendus.find(r => r.id === crid), K = contenuCR(cr), c = K.c;
  entete(`Compte-rendu n°${cr.numero}`, filChantier(c, `<a href="#/c/${cid}/cr">Comptes-rendus</a> › n°${cr.numero}`),
    `<button class="btn sec" id="apercu">${ico("pdf")}<span class="txt-l">Aperçu PDF</span></button>
     <button class="btn orange" id="envoyer">${ico("envoi")}<span class="txt-l">Envoyer aux intervenants</span></button>`, true);
  cr.options = cr.options || {}; if (cr.options.obs === undefined) cr.options.obs = true;
  cr.presences = cr.presences || {}; cr.dest = cr.dest || {};
  const cv = photo(cr.couverture);
  const nbPh = K.ouverts.reduce((n, p) => n + (p.photos || []).length, 0);
  let h = ongletsMobiles(cid, "cr");
  if (cr.envoye_le) h += `<div class="info">Envoyé le ${fr(cr.envoye_le)} à : ${esc((cr.envoye_a || []).join(", "))}. Vous pouvez le modifier et le renvoyer.</div>`;
  h += `<div class="grille g2"><div class="carte pad" style="margin:0"><div class="grille3">
      <div><label>N°</label><input id="crNum" type="number" min="1" value="${cr.numero}"></div>
      <div><label>Date de la réunion</label><input id="crDate" type="date" value="${iso(cr.date) || ""}"></div>
      <div><label>Prochaine réunion</label><input id="crProch" type="date" value="${iso(cr.prochaine) || ""}"></div></div>
      <label>Heure / lieu de la prochaine réunion</label><input id="crLieu" value="${esc(cr.lieu || "")}" placeholder="ex. 9h00 sur le chantier"></div>
    <div class="couverture">${cv ? `<img data-chemin="${esc(cheminPhoto(cv))}" data-taille="large" alt="">` : `<div class="vide-c">Photo de présentation</div>`}
      <button class="btn sec petit" id="crCouv">${ico("camera")} Choisir</button></div></div>`;
  h += `<h2>${ico("entreprises")} Intervenants et présence<span class="a-droite"><button class="btn sec petit" id="ajInt">${ico("plus")} Intervenant</button></span></h2>
    <div class="carte"><div class="defile"><table class="tableau empile"><thead><tr><th title="Destinataire du mail">Mail</th><th>Lot / rôle</th><th>Société</th><th>Contact</th><th>Téléphone</th><th>E-mail</th><th>Présence</th></tr></thead><tbody>
    ${K.inter.map(i => {
      const dest = cr.dest[i.cle] ?? !!i.email, pr = cr.presences[i.cle] || "";
      return `<tr><td><input type="checkbox" data-dest="${esc(i.cle)}" ${dest ? "checked" : ""} ${i.email ? "" : "disabled"} style="width:18px;height:18px"></td>
        <td><b>${esc(i.role)}</b></td><td data-l="Société">${esc(i.societe)}${i.libre ? ` <a href="#" data-modint="${i.id}" class="sous">modifier</a>` : ""}</td><td data-l="Contact">${esc(i.nom)}</td>
        <td data-l="Tél.">${esc(i.tel)}</td><td data-l="E-mail" class="sous">${esc(i.email) || "<i>pas d'e-mail</i>"}</td>
        <td><div class="seg" data-pres="${esc(i.cle)}">${["present", "absent", "excuse"].map(s => `<button data-s="${s}" class="${pr === s ? "on" : ""}">${PRESENCE[s]}</button>`).join("")}</div></td></tr>`;
    }).join("")}</tbody></table></div></div>`;
  h += `<div class="grille g2"><div><h2>${ico("note")} Observations générales<span class="a-droite"><button class="btn sec petit" id="repNG">Reprendre la note générale</button></span></h2>
      <div class="carte" style="padding:10px"><textarea id="crObs" style="min-height:190px;border:0;outline:0" placeholder="Avancement général, décisions prises, sécurité, propreté…">${esc(cr.observations || "")}</textarea></div></div>
    <div><h2>${ico("cr")} Contenu du compte-rendu</h2><div class="carte">
      ${[["obs", "Observations de chaque lot", `${K.obs.length} observation(s)`],
         ["obs_nouvelles", "… seulement celles depuis le compte-rendu précédent", K.prec ? `après le n°${K.prec.numero} du ${fr(K.prec.date)}` : "pas de compte-rendu précédent : toutes"],
         ["points", "Notes non faites, par entreprise", `${K.ouverts.length} note(s)`], ["photos", "Avec les photos des notes", `${nbPh} photo(s)`],
         ["leves", "Notes réalisées depuis le dernier compte-rendu", `${K.leves.length} note(s)`], ["planning", "Planning de Gantt", ""],
         ["moa", "Validations du maître d'ouvrage", `${K.vals.length} validation(s)`]].map(([k, t, s]) =>
        `<label class="interrupteur" style="margin:0"><input type="checkbox" data-opt="${k}" ${cr.options[k] ? "checked" : ""}><div><b style="color:var(--texte)">${t}</b><span class="sous">${s}</span></div></label>`).join("")}</div>
    <h2>${ico("documents")} Documents joints au mail</h2><div class="carte">${docsAJour(cid).map(d =>
      `<label class="interrupteur" style="margin:0"><input type="checkbox" data-jdoc="${d.id}" ${(cr.documents || []).includes(d.id) ? "checked" : ""}><div><b style="color:var(--texte)">${esc(d.titre)}${d.indice ? " — ind. " + esc(d.indice) : ""}</b><span class="sous">${esc(libLot(d.lot))} · ${esc(d.nom || "")}</span></div></label>`).join("")
      || `<div class="vide">Aucun document à jour. <a href="#/c/${cid}/documents">Ajouter</a></div>`}</div></div></div>
    <h2>${ico("note")} Observations de chaque lot<span class="a-droite sous">${cr.options.obs ? "dans le compte-rendu" : "non incluses"}</span></h2>
    <div class="carte">${lotsObs(K.obs).map(([lot, ns]) => `<div class="obs-lot"><div class="obs-tete"><b>${esc(libLot(lot))}</b>${lot !== GENERAL && contactsLot(cid, lot).societe ? `<span class="sous"> — ${esc(contactsLot(cid, lot).societe)}</span>` : ""}
        <a class="sous a-droite" href="#/c/${cid}/${lot === GENERAL ? "general" : "lot/" + encodeURIComponent(lot)}">ouvrir</a></div>
        ${ns.map(n => `<div class="ligne" data-note="${n.id}" style="align-items:flex-start;cursor:pointer"><div class="corps"><div class="sous">${fr(n.date)}</div><div style="white-space:pre-wrap">${esc(n.texte)}</div></div></div>`).join("")}</div>`).join("")
      || `<div class="vide">Aucune observation sur les lots${cr.options.obs_nouvelles && K.prec ? " depuis le compte-rendu précédent" : ""}. Ajoutez-les dans la fiche de chaque lot (Entreprises › lot › Observation).</div>`}</div>
    <div class="btns"><button class="btn danger" id="supCR">Supprimer ce compte-rendu</button></div>`;
  vue(h);
  edition = true;
  const sauver = () => enregistrer(cr);
  let t = null;
  const plusTard = () => { clearTimeout(t); t = setTimeout(sauver, 600); };
  $("#crNum").onchange = () => { cr.numero = Math.max(1, +$("#crNum").value || 1); sauver(); };
  $("#crDate").onchange = () => { cr.date = $("#crDate").value || aujourdhui(); sauver(); };
  $("#crProch").onchange = () => { cr.prochaine = $("#crProch").value || null; sauver(); };
  $("#crLieu").oninput = () => { cr.lieu = $("#crLieu").value; plusTard(); };
  $("#crObs").oninput = () => { cr.observations = $("#crObs").value; plusTard(); };
  $("#repNG").onclick = () => {
    const t2 = (c.note_generale || "").trim();
    if (!t2) return toast("La note générale est vide");
    $("#crObs").value = ($("#crObs").value.trim() ? $("#crObs").value.trim() + "\n\n" : "") + t2;
    cr.observations = $("#crObs").value; sauver();
  };
  $("#crCouv").onclick = () => choisirCouverture(cid, id => { cr.couverture = id; sauver(); vueCR(cid, crid); });
  tous("[data-dest]", e => e.onchange = () => { cr.dest[e.dataset.dest] = e.checked; sauver(); });
  tous("[data-pres] button", b => b.onclick = () => {
    const k = b.parentNode.dataset.pres, s = cr.presences[k] === b.dataset.s ? "" : b.dataset.s;
    cr.presences[k] = s; b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.s === s)); sauver();
  });
  tous("[data-opt]", e => e.onchange = () => { cr.options[e.dataset.opt] = e.checked; sauver(); if (e.dataset.opt.startsWith("obs")) vueCR(cid, crid); });
  tous("[data-note]", e => e.onclick = () => feuilleNote(cid, null, data.notes.find(n => n.id === e.dataset.note)));
  tous("[data-jdoc]", e => e.onchange = () => { cr.documents = [...document.querySelectorAll("[data-jdoc]:checked")].map(x => x.dataset.jdoc); sauver(); });
  $("#ajInt").onclick = () => feuilleIntervenant(cid, null, () => vueCR(cid, crid));
  tous("[data-modint]", e => e.onclick = ev => { ev.preventDefault(); feuilleIntervenant(cid, (c.intervenants || []).find(i => i.id === e.dataset.modint), () => vueCR(cid, crid)); });
  $("#apercu").onclick = async () => {
    try { toast("Création du PDF…", 20000); const b = await genererPDF(cr); toast("PDF prêt", 1500); const u = URL.createObjectURL(b); if (!window.open(u, "_blank")) telecharger(b, nomPdfCR(cr)); }
    catch (e) { console.error(e); toast("PDF : " + e.message, 6000); }
  };
  $("#envoyer").onclick = () => feuilleEnvoiCR(cr);
  $("#supCR").onclick = () => { if (confirm("Supprimer le compte-rendu n°" + cr.numero + " ?")) { supprimer("comptes_rendus", cr.id); allerA(`#/c/${cid}/cr`); } };
}
function feuilleIntervenant(cid, i, apres) {
  const c = chantier(cid), x = i || {};
  const ROLES = ["Maître d'œuvre / architecte", "Bureau d'études", "Bureau de contrôle", "Coordonnateur SPS", "Assistant maître d'ouvrage", "Concessionnaire", "Autre"];
  ouvrirFeuille(`<h3>${i ? "Modifier l'intervenant" : "Ajouter un intervenant"}</h3><div class="sous">${esc(c.nom)} — architecte, BET, contrôleur, SPS…</div>
    ${i ? "" : `<label>Depuis l'annuaire (facultatif)</label><select id="iAnn"><option value="">—</option>${tousContacts().sort((a, b) => libelle(a).localeCompare(libelle(b))).map(k => `<option value="${esc(k.ref)}">${esc(libelle(k))}</option>`).join("")}</select>`}
    <label>Rôle</label><input id="iRole" list="iRoles" value="${esc(x.role || "")}"><datalist id="iRoles">${ROLES.map(r => `<option value="${esc(r)}">`).join("")}</datalist>
    <div class="grille2"><div><label>Société</label><input id="iSoc" value="${esc(x.societe || "")}"></div><div><label>Contact</label><input id="iNom" value="${esc(x.nom || "")}"></div>
    <div><label>Téléphone</label><input id="iTel" type="tel" value="${esc(x.tel || "")}"></div><div><label>E-mail</label><input id="iMail" type="email" value="${esc(x.email || "")}" autocapitalize="off"></div></div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>${i ? `<button class="btn danger" id="sup">Retirer</button>` : ""}<button class="btn sec" id="ann">Annuler</button></div>`);
  lier("#iAnn", () => { const k = contact($("#iAnn").value); if (!k) return; $("#iSoc").value = k.societe || ""; $("#iNom").value = k.nom || ""; $("#iTel").value = k.telephone || ""; $("#iMail").value = k.email || ""; if (k.role && !$("#iRole").value) $("#iRole").value = k.role; }, "onchange");
  const fin = () => { $("#feuille").classList.remove("ouverte"); apres ? apres() : rendre(); };
  $("#ann").onclick = fin;
  $("#ok").onclick = () => {
    const v = {role: $("#iRole").value.trim() || "Intervenant", societe: $("#iSoc").value.trim(), nom: $("#iNom").value.trim(), tel: $("#iTel").value.trim(), email: $("#iMail").value.trim()};
    if (!v.societe && !v.nom) return toast("Indiquez la société ou le contact");
    c.intervenants = c.intervenants || [];
    if (i) Object.assign(i, v); else c.intervenants.push(Object.assign({id: nouvelId()}, v));
    enregistrer(c); fin();
  };
  lier("#sup", () => { c.intervenants = c.intervenants.filter(y => y.id !== i.id); enregistrer(c); fin(); });
}
const nomPdfCR = cr => nomDossier(`CR n°${cr.numero} - ${chantier(cr.chantier_id).nom} - ${iso(cr.date)}`) + ".pdf";

/* ---------------------------------------------------------------- PDF du compte-rendu */
async function imagePdf(chemin, max = 1400) {
  try {
    const b = await blobFichier(chemin);
    const bmp = await createImageBitmap(b, {imageOrientation: "from-image"});
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    return {data: cv.toDataURL("image/jpeg", 0.8), w: cv.width, h: cv.height};
  } catch (e) { console.warn("image", chemin, e); return null; }
}
async function genererPDF(cr) {
  if (!window.jspdf) throw new Error("module PDF absent (jspdf.umd.min.js)");
  const doc = new window.jspdf.jsPDF({unit: "mm", format: "a4"});
  const K = contenuCR(cr), c = K.c, E = infosSociete(), o = cr.options || {};
  const M = 15, L = 180, H = 297, BAS = H - 16;
  const NAVY = [23, 40, 63], BLEU = [31, 78, 140], GRIS = [100, 113, 132], TXT = [27, 36, 51], ORANGE = [217, 101, 11], ROUGE = [179, 38, 30], VERT = [27, 127, 59];
  const T = t => String(t ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/→/g, "->").replace(/ | /g, " ")
    .replace(/[^\x00-\xFFŒœ€–—…]/g, "");
  let y = 24;
  const police = (taille, style = "normal", coul = TXT) => { doc.setFont("helvetica", style); doc.setFontSize(taille); doc.setTextColor(...coul); };
  const place = h => { if (y + h > BAS) { doc.addPage(); y = 22; return true; } return false; };
  const section = t => {
    place(22); y += 5;
    doc.setFillColor(...ORANGE); doc.rect(M, y, 2.2, 7, "F");
    police(12.5, "bold", NAVY); doc.text(T(t).toUpperCase(), M + 5, y + 5.4); y += 11;
  };
  const para = (t, taille = 10, style = "normal", coul = TXT, retrait = 0, larg = L) => {
    police(taille, style, coul);
    const lh = taille * 0.43;
    for (const bloc of T(t).split("\n")) {
      const ls = bloc.trim() ? doc.splitTextToSize(bloc, larg - retrait) : [""];
      for (const l of ls) { place(lh); doc.text(l, M + retrait, y + lh * 0.78); y += lh; }
    }
  };
  const tableau = (cols, lignes, styles = {}) => {
    const lh = 3.7, pad = 1.6;
    const tete = () => {
      doc.setFillColor(232, 239, 249); doc.rect(M, y, L, 7, "F");
      police(8, "bold", NAVY); let x = M;
      for (const col of cols) { doc.text(T(col.t).toUpperCase(), x + pad, y + 4.7); x += col.w; }
      y += 7;
    };
    tete();
    lignes.forEach((ligne, n) => {
      police(8.5);
      const cell = ligne.map((v, i) => doc.splitTextToSize(T(v), cols[i].w - 2 * pad));
      const h = Math.max(...cell.map(x => x.length)) * lh + 2 * pad;
      if (place(h)) tete();
      if (n % 2) { doc.setFillColor(248, 250, 252); doc.rect(M, y, L, h, "F"); }
      let x = M;
      cell.forEach((ls, i) => {
        const st = (styles[i] && styles[i](ligne[i])) || {};
        police(8.5, st.gras || i === 0 ? "bold" : "normal", st.coul || TXT);
        ls.forEach((l, j) => doc.text(l, x + pad, y + pad + lh * (j + 0.78)));
        x += cols[i].w;
      });
      y += h;
      doc.setDrawColor(227, 232, 239); doc.setLineWidth(0.2); doc.line(M, y, M + L, y);
    });
    y += 2;
  };

  /* --- page de garde */
  if (E.logo) { try { const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = E.logo; });
    const h = 16, w = Math.min(50, h * im.width / im.height); doc.addImage(E.logo, E.logo.includes("image/png") ? "PNG" : "JPEG", M + L - w, y - 2, w, h); } catch (e) {} }
  police(9, "bold", ORANGE); doc.text("COMPTE-RENDU DE CHANTIER", M, y + 2);
  police(22, "bold", NAVY); doc.text(T("Réunion n°" + cr.numero), M, y + 11);
  y += 18;
  police(15, "bold", TXT); doc.text(doc.splitTextToSize(T(c.nom), L - 55)[0], M, y); y += 6;
  const cl = contact(c.client_ref) || {};
  const lignesInfo = [["Adresse", c.adresse], ["Maître d'ouvrage", c.client || cl.societe || cl.nom],
    ["Réunion du", new Date(dateDe(cr.date)).toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long", year: "numeric"})],
    ["Prochaine réunion", cr.prochaine ? new Date(dateDe(cr.prochaine)).toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long", year: "numeric"}) + (cr.lieu ? " — " + cr.lieu : "") : ""],
    ["Rédigé par", [E.societe, E.redacteur].filter(Boolean).join(" — ")]].filter(x => x[1]);
  for (const [k, v] of lignesInfo) { police(9.5, "normal", GRIS); doc.text(T(k), M, y + 4); police(10, "bold", TXT); doc.text(doc.splitTextToSize(T(v), L - 38)[0], M + 38, y + 4); y += 5.6; }
  y += 3;
  const cv = photo(cr.couverture);
  if (cv) {
    const im = await imagePdf(cheminPhoto(cv), 1800);
    if (im) { let w = L, h = w * im.h / im.w; if (h > 105) { h = 105; w = h * im.w / im.h; } doc.addImage(im.data, "JPEG", M + (L - w) / 2, y, w, h); y += h + 4; }
  }
  const av = avancementChantier(c.id);
  if (av != null) {
    police(9.5, "normal", GRIS); doc.text(T("Avancement global (planning)"), M, y + 4);
    doc.setFillColor(231, 235, 240); doc.rect(M + 52, y + 1.3, 100, 3.6, "F"); doc.setFillColor(...BLEU); doc.rect(M + 52, y + 1.3, av, 3.6, "F");
    police(10, "bold", TXT); doc.text(av + " %", M + 156, y + 4.4); y += 9;
  }

  /* --- intervenants */
  section("Intervenants et présence");
  tableau([{t: "Lot / rôle", w: 33}, {t: "Société", w: 37}, {t: "Contact", w: 27}, {t: "Téléphone", w: 24}, {t: "E-mail", w: 43}, {t: "Présence", w: 16}],
    K.inter.map(i => [i.role, i.societe, i.nom, i.tel, i.email, PRESENCE[(cr.presences || {})[i.cle] || ""]]),
    {5: v => ({gras: true, coul: v === "Présent" ? VERT : v === "Absent" ? ROUGE : v === "Excusé" ? ORANGE : GRIS})});

  /* --- observations */
  if ((cr.observations || "").trim()) { section("Observations générales"); para(cr.observations, 10); }

  /* --- observations de chaque lot */
  if (o.obs !== false && K.obs.length) {
    section(o.obs_nouvelles && K.prec ? `Observations par lot depuis le compte-rendu n°${K.prec.numero}` : "Observations par lot");
    for (const [lot, ns] of lotsObs(K.obs)) {
      const k = contactsLot(c.id, lot);
      place(18);
      doc.setFillColor(232, 239, 249); doc.rect(M, y, L, 7.5, "F");
      police(10, "bold", NAVY); doc.text(T(libLot(lot).toUpperCase() + (lot !== GENERAL && (k.societe || k.email) ? "  —  " + (k.societe || k.email) : "")), M + 2.5, y + 5.1);
      y += 10;
      for (const n of ns) {
        police(9.8); const ls = T(n.texte).trim().split("\n").flatMap(b => b.trim() ? doc.splitTextToSize(b, L - 30) : [""]);
        place(Math.min(ls.length, 4) * 4.3 + 2);
        police(8.5, "bold", GRIS); doc.text(fr(n.date), M + 1, y + 3.5);
        police(9.8, "normal", TXT);
        ls.forEach(l => { if (place(4.3)) {} doc.text(l, M + 24, y + 3.5); y += 4.3; });
        y += 1.5;
        doc.setDrawColor(235, 239, 244); doc.setLineWidth(0.2); doc.line(M + 24, y, M + L, y); y += 2;
      }
      y += 2;
    }
  }

  /* --- notes non faites */
  if (o.points) {
    section("Notes à traiter par entreprise");
    if (!K.ouverts.length) para("Aucune note en attente.", 10, "italic", GRIS);
    for (const lot of [GENERAL, ...(c.lots || [])]) {
      const pts = K.ouverts.filter(p => p.lot === lot);
      if (!pts.length) continue;
      const k = contactsLot(c.id, lot);
      place(18);
      doc.setFillColor(232, 239, 249); doc.rect(M, y, L, 7.5, "F");
      police(10, "bold", NAVY); doc.text(T(libLot(lot).toUpperCase() + (lot !== GENERAL && (k.societe || k.email) ? "  —  " + (k.societe || k.email) : "")), M + 2.5, y + 5.1);
      y += 10;
      let num = 0;
      for (const p of pts) {
        num++;
        police(9.8); const ls = doc.splitTextToSize(T(p.texte), L - 48);
        place(ls.length * 4.3 + 2);
        police(9.8, "bold", BLEU); doc.text(num + ".", M + 1, y + 3.5);
        police(9.8, "normal", TXT); ls.forEach((l, j) => doc.text(l, M + 7, y + 3.5 + j * 4.3));
        const e = etatPoint(p)[0], n = (p.relances || []).length;
        police(8.5, "bold", e === "en_retard" ? ROUGE : GRIS);
        doc.text(T(p.echeance ? "Pour le " + fr(p.echeance) : "Sans délai"), M + L, y + 3.5, {align: "right"});
        if (n) { police(8, "normal", GRIS); doc.text(T(`Relancé ${n} fois`), M + L, y + 7.6, {align: "right"}); }
        y += Math.max(ls.length * 4.3, n ? 8.5 : 0) + 1.5;
        if (o.photos) {
          const phs = (p.photos || []).map(photo).filter(Boolean);
          for (let i = 0; i < phs.length; i += 3) {
            const ims = (await Promise.all(phs.slice(i, i + 3).map(x => imagePdf(cheminPhoto(x), 900)))).filter(Boolean);
            if (!ims.length) continue;
            const w = 54, hs = ims.map(im => Math.min(42, w * im.h / im.w)), h = Math.max(...hs);
            place(h + 3);
            ims.forEach((im, j) => { const ww = Math.min(w, hs[j] * im.w / im.h); doc.addImage(im.data, "JPEG", M + 7 + j * (w + 3), y, ww, hs[j]); });
            y += h + 3;
          }
        }
        doc.setDrawColor(235, 239, 244); doc.setLineWidth(0.2); doc.line(M + 7, y, M + L, y); y += 2;
      }
      y += 2;
    }
  }

  /* --- notes levées */
  if (o.leves && K.leves.length) {
    section(K.prec ? `Notes réalisées depuis le compte-rendu n°${K.prec.numero}` : "Notes réalisées");
    tableau([{t: "Lot", w: 36}, {t: "Note", w: 120}, {t: "Fait le", w: 24}],
      K.leves.sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot)).map(p => [libLot(p.lot), p.texte, fr(p.fait_le)]), {2: () => ({coul: VERT, gras: true})});
  }

  /* --- validations MOA */
  if (o.moa && K.vals.length) {
    section("Validations du maître d'ouvrage");
    tableau([{t: "Lot", w: 32}, {t: "Objet", w: 48}, {t: "Référence / choix", w: 54}, {t: "Statut", w: 24}, {t: "Date", w: 22}],
      K.vals.sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot)).map(v => [libLot(v.lot), v.objet + (v.note ? "\n" + v.note : ""), v.reference || "", STATUT_V[v.statut][0], v.statut === "attente" ? "" : fr(v.date)]),
      {3: v => ({gras: true, coul: v === "Validé" ? VERT : v === "Non validé" ? ROUGE : ORANGE})});
  }

  /* --- planning */
  if (o.planning) {
    const lignes = planningLignes(c.id).filter(l => l.debut && l.fin);
    if (lignes.length) {
      const rh = 6.4, hT = 12 + lignes.length * rh;
      if (y + hT + 22 > BAS) { doc.addPage(); y = 22; }
      section("Planning des interventions");
      const [d0, nj] = bornesPlanning(c.id, lignes);
      const X0 = M + 46, LW = L - 46, k = LW / nj, xDe = i => X0 + joursEntre(isoJour(d0), i) * k;
      doc.setFillColor(248, 250, 252); doc.rect(M, y, L, 8, "F");
      for (let i = 0; i < nj; i++) {
        const d = new Date(d0); d.setDate(d.getDate() + i);
        if (d.getDate() === 1 || i === 0) {
          doc.setDrawColor(205, 213, 223); doc.setLineWidth(0.25); doc.line(X0 + i * k, y, X0 + i * k, y + 8 + lignes.length * rh);
          const lib = T(d.toLocaleDateString("fr-FR", {month: "short", year: "2-digit"})); police(7.5, "bold", NAVY);
          const xl = X0 + i * k + 1, fin = new Date(d.getFullYear(), d.getMonth() + 1, 1), xFin = Math.min(nj, i + Math.round((fin - d) / 864e5)) * k + X0;
          if (xFin - xl > doc.getTextWidth(lib) + 1) doc.text(lib, xl, y + 5.2);
        }
      }
      y += 8;
      lignes.forEach((l, n) => {
        if (n % 2) { doc.setFillColor(250, 251, 253); doc.rect(M, y, L, rh, "F"); }
        police(7.8, "bold", TXT); doc.text(doc.splitTextToSize(T(l.lib), 44)[0], M + 1, y + 2.8);
        police(6.8, "normal", GRIS); doc.text(doc.splitTextToSize(T(l.ent || ""), 44)[0], M + 1, y + 5.5);
        const x1 = xDe(l.debut), x2 = xDe(l.fin) + k;
        const col = l.etat === "retard" ? ROUGE : l.etat === "fini" ? VERT : BLEU;
        doc.setFillColor(...col); doc.roundedRect(x1, y + 1.3, Math.max(0.8, x2 - x1), rh - 2.6, 0.8, 0.8, "F");
        if (l.av > 0 && l.av < 100) { doc.setFillColor(255, 255, 255); doc.setGState && doc.setGState(new doc.GState({opacity: 0.3})); doc.rect(x1, y + 1.3, (x2 - x1) * l.av / 100, rh - 2.6, "F"); doc.setGState && doc.setGState(new doc.GState({opacity: 1})); }
        const lib = `${fr(l.debut).slice(0, 5)} - ${fr(l.fin).slice(0, 5)}`;
        police(6.5, "bold", [255, 255, 255]);
        if (x2 - x1 > doc.getTextWidth(lib) + 2) doc.text(lib, x1 + 1, y + 4.2);
        else { police(6.5, "normal", GRIS); doc.text(lib, Math.min(x2 + 1, M + L - doc.getTextWidth(lib)), y + 4.2); }
        y += rh;
      });
      const xa = xDe(aujourdhui()) + k / 2;
      if (xa > X0 && xa < M + L) { doc.setDrawColor(229, 72, 77); doc.setLineWidth(0.5); doc.line(xa, y - lignes.length * rh - 8, xa, y); }
      y += 3; police(7.5, "normal", GRIS); doc.text(T("Rouge : en retard · Vert : terminé · Trait rouge : date du jour (" + fr(aujourdhui()) + ")"), M, y + 2); y += 5;
    }
  }

  /* --- documents */
  if (K.docs.length) {
    section("Documents à jour joints");
    tableau([{t: "Document", w: 80}, {t: "Lot", w: 40}, {t: "Indice", w: 22}, {t: "Date", w: 38}],
      K.docs.map(d => [d.titre, libLot(d.lot), d.indice || "", fr(d.date)]));
  }
  if (E.signature || E.redacteur) { place(20); y += 6; para(E.signature || E.redacteur, 10, "normal", TXT); }

  /* --- en-têtes et pieds de page */
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFillColor(...NAVY); doc.rect(0, 0, 210, 11, "F");
    doc.setFillColor(...ORANGE); doc.rect(0, 11, 210, 0.8, "F");
    police(8.5, "bold", [255, 255, 255]); doc.text(T(E.societe || "Suivi de chantier"), M, 7.2);
    police(8.5, "normal", [205, 216, 230]); doc.text(T(`${c.nom}  ·  CR n°${cr.numero} du ${fr(cr.date)}`), M + L, 7.2, {align: "right"});
    doc.setDrawColor(220, 226, 234); doc.setLineWidth(0.2); doc.line(M, H - 12, M + L, H - 12);
    police(7.5, "normal", GRIS);
    doc.text(doc.splitTextToSize(T([E.societe, E.adresse, E.tel, E.email].filter(Boolean).join("  ·  ")), L - 25)[0] || "", M, H - 7.5);
    doc.text(`Page ${i} / ${n}`, M + L, H - 7.5, {align: "right"});
  }
  return doc.output("blob");
}

/* ---------------------------------------------------------------- envoi groupé (Outlook) */
const b64utf8 = s => btoa(unescape(encodeURIComponent(s)));
const enteteMot = s => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64utf8(s)}?=`;
async function blobB64(b) {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s).replace(/.{76}/g, "$&\r\n");
}
async function construireEml({a, objet, corps, pieces}) {
  const B = "----=_SuiviChantiers_" + nouvelId();
  const parts = [`To: ${a.join(", ")}\r\nSubject: ${enteteMot(objet)}\r\nX-Unsent: 1\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="${B}"\r\n\r\n`,
    `--${B}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64utf8(corps.replace(/\r?\n/g, "\r\n")).replace(/.{76}/g, "$&\r\n")}\r\n`];
  for (const p of pieces) parts.push(`--${B}\r\nContent-Type: ${p.type || "application/octet-stream"}; name="${enteteMot(p.nom)}"\r\nContent-Disposition: attachment; filename="${enteteMot(p.nom)}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${await blobB64(p.blob)}\r\n`);
  parts.push(`--${B}--\r\n`);
  return new Blob(parts, {type: "message/rfc822"});
}
function feuilleEnvoiCR(cr) {
  const K = contenuCR(cr), c = K.c, E = infosSociete();
  const dests = K.inter.filter(i => i.email && ((cr.dest || {})[i.cle] ?? true));
  const docs = K.docs;
  const sig = (E.signature || data.reglages.mail_signature || data.signature_da || "").trim();
  const objet = `${c.nom} – Compte-rendu de chantier n°${cr.numero} du ${fr(cr.date)}`;
  const corps = `Bonjour,\n\nVeuillez trouver ci-joint le compte-rendu n°${cr.numero} de la réunion de chantier du ${fr(cr.date)} (${c.nom}${c.adresse ? ", " + c.adresse : ""})` +
    `${docs.length ? `, ainsi que les documents à jour :\n${docs.map(d => "- " + d.titre + (d.indice ? " (indice " + d.indice + ")" : "")).join("\n")}` : "."}\n\n` +
    `Merci à chaque entreprise de prendre connaissance des notes qui la concernent.` +
    `${cr.prochaine ? `\n\nProchaine réunion : ${new Date(dateDe(cr.prochaine)).toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"})}${cr.lieu ? ", " + cr.lieu : ""}.` : ""}\n\nCordialement,\n${sig}`;
  const partage = !!(navigator.canShare && navigator.canShare({files: [new File([""], "a.pdf", {type: "application/pdf"})]}));
  const tel = matchMedia("(max-width: 900px)").matches;
  ouvrirFeuille(`<h3>Envoyer le compte-rendu n°${cr.numero}</h3><div class="sous">${esc(c.nom)} · mail groupé préparé dans Outlook</div>
    <label>Destinataires (${dests.length})</label><div class="carte" style="padding:8px 12px;font-size:14px">${dests.map(d => `<div><b>${esc(d.societe || d.nom)}</b> <span class="sous">${esc(d.email)}</span></div>`).join("") || `<div class="alerte">Aucun destinataire coché.</div>`}</div>
    <label>Objet</label><input id="eObjet" value="${esc(objet)}">
    <label>Message</label><textarea id="eCorps" style="min-height:200px">${esc(corps)}</textarea>
    <div class="sous">Pièces jointes : le compte-rendu en PDF${docs.length ? ` + ${docs.length} document(s) (${esc(docs.map(d => d.nom || d.titre).join(", "))})` : ""}.</div>
    <div class="btns">${!tel || !partage ? `<button class="btn orange" id="eOutlook">${ico("mail")} Ouvrir dans Outlook</button>` : ""}
      ${partage ? `<button class="btn ${tel ? "orange" : "sec"}" id="ePartage">${ico("envoi")} Partager (Outlook…)</button>` : ""}
      <button class="btn sec" id="eCopier">Copier les adresses</button><button class="btn sec" id="ePdf">${ico("bas")} PDF seul</button><button class="btn sec" id="ann">Annuler</button></div>
    <p class="sous" id="eAide">${!tel || !partage ? "« Ouvrir dans Outlook » télécharge un message (.eml) avec le PDF et les documents joints : ouvrez-le (barre des téléchargements) et Outlook l'affiche prêt à envoyer." : "Sur le téléphone : « Partager » ouvre Outlook avec le PDF et les documents ; collez les adresses copiées dans « À »."}</p>`);
  $("#ann").onclick = () => { $("#feuille").classList.remove("ouverte"); };
  const pieces = async () => {
    const pdf = await genererPDF(cr), nom = nomPdfCR(cr);
    const chemin = `${nomDossier(c.nom)}/Comptes-rendus/${nom}`;
    await deposer(chemin, pdf); cr.pdf = chemin;
    const out = [{nom, type: "application/pdf", blob: pdf}];
    for (const d of docs) {
      try { out.push({nom: d.nom || (d.titre + "." + extension(d.fichier)), type: d.type || "application/octet-stream", blob: await blobFichier(d.fichier)}); }
      catch (e) { toast(`« ${d.titre} » indisponible : ${e.message}`, 5000); }
    }
    return out;
  };
  const noter = () => { cr.envoye_le = aujourdhui(); cr.envoye_a = dests.map(d => d.email); enregistrer(cr); };
  const occupe = t => { $("#eAide").innerHTML = `<span class="attente"></span> ${esc(t)}`; };
  lier("#eOutlook", async () => {
    if (!dests.length) return toast("Cochez au moins un destinataire dans le tableau des intervenants");
    try {
      occupe("Préparation du PDF et des pièces jointes…");
      const eml = await construireEml({a: dests.map(d => d.email), objet: $("#eObjet").value, corps: $("#eCorps").value, pieces: await pieces()});
      telecharger(eml, nomDossier(`CR n°${cr.numero} - ${c.nom}`) + ".eml");
      noter();
      $("#eAide").innerHTML = "✓ Message téléchargé : ouvrez-le, Outlook l'affiche prêt à envoyer (vérifiez puis cliquez « Envoyer »). Le PDF est aussi rangé dans OneDrive › Comptes-rendus.";
    } catch (e) { console.error(e); $("#eAide").textContent = "Erreur : " + e.message; }
  });
  lier("#ePartage", async () => {
    try {
      occupe("Préparation…");
      const fs = (await pieces()).map(p => new File([p.blob], p.nom, {type: p.type}));
      try { await navigator.clipboard.writeText(dests.map(d => d.email).join("; ")); } catch (e) {}
      await navigator.share({files: fs, title: $("#eObjet").value, text: $("#eCorps").value});
      noter(); $("#eAide").textContent = "✓ Partagé. Les adresses étaient copiées : collez-les dans « À ».";
    } catch (e) { if (e.name !== "AbortError") $("#eAide").textContent = "Erreur : " + e.message; else $("#eAide").textContent = ""; }
  });
  $("#eCopier").onclick = async () => { try { await navigator.clipboard.writeText(dests.map(d => d.email).join("; ")); toast("Adresses copiées"); } catch (e) { prompt("Adresses :", dests.map(d => d.email).join("; ")); } };
  $("#ePdf").onclick = async () => { occupe("Création du PDF…"); try { const b = await genererPDF(cr); telecharger(b, nomPdfCR(cr)); $("#eAide").textContent = "PDF téléchargé."; } catch (e) { $("#eAide").textContent = e.message; } };
}

/* ======================================================================= feuilles (formulaires) */
function feuillePoint(cid, lot, p, texte = "", noteId = null) {
  const c = chantier(cid), freq = +(p && p.frequence) || +data.reglages.frequence || FREQ;
  const phs = p ? (p.photos || []).map(photo).filter(Boolean) : [];
  ouvrirFeuille(`<h3>${p ? "Note à faire" : "Nouvelle note à faire"}</h3><div class="sous">${esc(c.nom)}${p && p.etat !== "ouvert" ? " · <b>réalisée le " + fr(p.fait_le) + " (archive)</b>" : ""}</div>
    <label>Lot</label><select id="pLot">${optionsLots(c, p ? p.lot : (lot || GENERAL))}</select>
    <label>Ce qui doit être fait</label><textarea id="pTexte" style="min-height:80px">${esc(p ? p.texte : texte)}</textarea>
    <label>Destinataire des relances</label><select id="pDest"></select>
    <div class="grille3"><div><label>À faire pour le</label><input id="pEch" type="date" value="${p ? iso(p.echeance) || "" : ""}"></div>
    <div><label>Prochaine relance</label><input id="pRel" type="date" value="${p ? iso(p.relance_le) || aujourdhui() : plusJours(aujourdhui(), freq)}"></div>
    <div><label>Puis tous les (jours)</label><input id="pFreq" type="number" min="1" max="60" value="${freq}"></div></div>
    ${p && (p.relances || []).length ? `<p class="sous">Déjà relancé : ${p.relances.map(fr).join(", ")}</p>` : ""}
    <label>Photos</label><div class="vignettes" id="pPhotos">${phs.map(x => `<img data-chemin="${esc(cheminPhoto(x))}" data-taille="small" alt="">`).join("")}</div>
    <div class="btns" style="margin-top:6px"><button class="btn sec petit" id="pAjPh">${ico("camera")} Ajouter des photos</button><span class="sous" id="pNbPh"></span></div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>
    ${p ? `<button class="btn ${p.etat === "ouvert" ? "vert" : "sec"}" id="fait">${p.etat === "ouvert" ? ico("check") + " Fait → archive" : "Rouvrir"}</button>
      ${p.etat === "ouvert" ? `<button class="btn orange" id="rel">${ico("mail")} Relancer</button>` : ""}<button class="btn danger" id="sup">Supprimer</button>` : ""}
    <button class="btn sec" id="ann">Annuler</button></div>`);
  hydrater($("#feuilleContenu"));
  let nouvelles = [];
  const majDest = () => {
    const l = $("#pLot").value, k = contactsLot(cid, l);
    const opts = [`<option value="">Entreprise du lot : ${esc(k.societe || k.email || "aucune choisie")}</option>`];
    for (const x of tousContacts().sort((u, v) => libelle(u).localeCompare(libelle(v)))) opts.push(`<option value="${esc(x.ref)}" ${p && p.ref === x.ref ? "selected" : ""}>${esc(libelle(x))}</option>`);
    $("#pDest").innerHTML = opts.join("");
  };
  majDest(); $("#pLot").onchange = majDest;
  $("#ann").onclick = fermerFeuille;
  $("#pAjPh").onclick = async () => { nouvelles = nouvelles.concat(await choisirFichiers({accept: "image/*"})); $("#pNbPh").textContent = nouvelles.length + " photo(s) à ajouter"; };
  $("#ok").onclick = async () => {
    const t = $("#pTexte").value.trim();
    if (!t) return toast("Décrivez ce qui doit être fait");
    const champs = {lot: $("#pLot").value, texte: t, ref: $("#pDest").value, echeance: $("#pEch").value || null,
      relance_le: $("#pRel").value || aujourdhui(), frequence: Math.max(1, +$("#pFreq").value || FREQ)};
    let x = p;
    if (x) Object.assign(x, champs);
    else { x = Object.assign({id: nouvelId(), chantier_id: cid, email: "", relances: [], etat: "ouvert", fait_le: null, note_id: noteId, photos: [], cree_le: aujourdhui()}, champs); data.points.push(x); }
    if (nouvelles.length) { const ps = await ajouterPhotos(cid, x.lot, nouvelles, {point_id: x.id}); x.photos = (x.photos || []).concat(ps.map(y => y.id)); }
    enregistrer(x); fermerFeuille();
  };
  if (p) {
    $("#fait").onclick = () => {
      if (p.etat === "ouvert") Object.assign(p, {etat: "fait", fait_le: aujourdhui()});
      else { Object.assign(p, {etat: "ouvert", fait_le: null}); if (!p.relance_le || iso(p.relance_le) < aujourdhui()) p.relance_le = aujourdhui(); }
      enregistrer(p); fermerFeuille();
    };
    lier("#rel", () => { const d = destinataire(p); mailGroupe(cid, d.ref, d.email, [p]); });
    $("#sup").onclick = () => { if (confirm("Supprimer cette note ? (pour une note réalisée, préférez « Fait » : elle va dans l'archive)")) { supprimer("points", p.id); fermerFeuille(); } };
  }
}

function feuilleAffectation(cid, lot) {
  const c = chantier(cid), aff = affectation(cid, lot);
  const tousC = tousContacts();
  const aLeLot = x => (x.categories || []).some(k => k === lot || codeLot(k) === lot);
  const bons = tousC.filter(aLeLot).sort((a, b) => b.note - a.note || libelle(a).localeCompare(libelle(b)));
  const autres = tousC.filter(x => !aLeLot(x)).sort((a, b) => libelle(a).localeCompare(libelle(b)));
  const opt = x => `<option value="${esc(x.ref)}" ${x.ref === aff.ref ? "selected" : ""}>${esc((x.note ? etoiles(x.note) + " " : "") + libelle(x))}</option>`;
  ouvrirFeuille(`<h3>${esc(libLot(lot))} — entreprise et délai</h3><div class="sous">${esc(c.nom)}</div>
    <label>Entreprise retenue</label><select id="aRef"><option value="">(aucune entreprise)</option>
    ${bons.length ? `<optgroup label="Catégorie « ${esc(libLot(lot))} »">${bons.map(opt).join("")}</optgroup>` : ""}
    <optgroup label="Autres contacts">${autres.map(opt).join("")}</optgroup></select>
    <div class="grille3"><div><label>Contact sur ce chantier</label><input id="aCont" value="${esc(aff.contact || "")}" placeholder="nom"></div>
    <div><label>Téléphone</label><input id="aTel" type="tel" value="${esc(aff.telephone || "")}"></div>
    <div><label>E-mail (si différent)</label><input id="aMail" type="email" value="${esc(aff.email || "")}" autocapitalize="off"></div></div>
    <h2>Délai d'intervention</h2>
    <div class="grille3"><div><label>Début</label><input id="aDeb" type="date" value="${iso(aff.debut) || ""}"></div>
    <div><label>Délai</label><div class="delai-n"><input id="aDur" type="number" min="0" step="0.5" value="${delaiDe(aff).n}"><select id="aUnit">${Object.entries(UNITE_DELAI).map(([v, l]) => `<option value="${v}" ${v === delaiDe(aff).u ? "selected" : ""}>${l[1]}</option>`).join("")}</select></div></div>
    <div><label>Fin</label><input id="aFin" type="date" value="${iso(aff.fin) || ""}"></div></div>
    <label>Avancement : <b id="aAvT">${+aff.avancement || 0} %</b></label><input id="aAv" type="range" min="0" max="100" step="5" value="${+aff.avancement || 0}" style="padding:0">
    ${tousC.length ? "" : `<div class="info">Les entreprises de DossierAdmin apparaissent après une synchronisation avec le logiciel du PC.</div>`}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#aAv").oninput = () => $("#aAvT").textContent = $("#aAv").value + " %";
  const finDepuisDelai = () => { const s = +$("#aDur").value; if (s > 0) { const d = $("#aDeb").value || aujourdhui(); $("#aDeb").value = d; $("#aFin").value = plusJours(d, joursDelai(s, $("#aUnit").value) - 1); } };
  $("#aDur").oninput = finDepuisDelai; $("#aDeb").onchange = finDepuisDelai;
  $("#aUnit").onchange = () => { $("#aDur").step = $("#aUnit").value === "sem" ? 0.5 : 1; finDepuisDelai(); };
  $("#aFin").onchange = () => { const t = {debut: $("#aDeb").value, fin: $("#aFin").value, delai_unite: $("#aUnit").value}; delaiDepuisDates(t); if (t.delai) { $("#aDur").value = t.delai; $("#aUnit").value = t.delai_unite; } };
  $("#ok").onclick = () => {
    const ref = $("#aRef").value, email = $("#aMail").value.trim();
    let deb = $("#aDeb").value || null, fin = $("#aFin").value || null;
    if (deb && fin && fin < deb) return toast("La fin est avant le début");
    if (deb && !fin) fin = plusJours(deb, 13);
    c.affectations = c.affectations || {};
    const a = Object.assign({}, c.affectations[lot] || {}, {ref, email, contact: $("#aCont").value.trim(), telephone: $("#aTel").value.trim(),
      debut: deb, fin, avancement: +$("#aAv").value || 0, delai_unite: $("#aUnit").value});
    delaiDepuisDates(a);
    const saisi = +$("#aDur").value;
    if (saisi > 0 && deb && fin === plusJours(deb, joursDelai(saisi, a.delai_unite) - 1)) a.delai = saisi;
    if (Object.entries(a).some(([k, v]) => v && k !== "delai_unite")) c.affectations[lot] = a; else delete c.affectations[lot];
    enregistrer(c); fermerFeuille();
  };
}

function feuilleChantier(c) {
  const x = c || {lots: [...LOTS_BASE], statut: STATUTS[1]};
  const lots = [...new Set([...tousLots(), ...(x.lots || [])])];
  ouvrirFeuille(`<h3>${c ? "Modifier le chantier" : "Nouveau chantier"}</h3>
    <label>Nom du chantier</label><input id="cNom" value="${esc(x.nom || "")}">
    <label>Adresse</label><input id="cAdr" value="${esc(x.adresse || "")}">
    <div class="grille3"><div><label>Statut</label><select id="cStatut">${STATUTS.map(s => `<option ${s === x.statut ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div>
    <div><label>Début</label><input id="cDebut" type="date" value="${iso(x.debut) || ""}"></div>
    <div><label>Fin prévue</label><input id="cFin" type="date" value="${iso(x.fin_prevue) || ""}"></div></div>
    <h2>Maître d'ouvrage</h2>
    <div class="grille2"><div><label>Nom / société</label><input id="cClient" value="${esc(x.client || (x.client_ref ? libelle(contact(x.client_ref)) : ""))}" ${x.client_ref ? "disabled" : ""}></div>
    <div><label>Interlocuteur</label><input id="cClCont" value="${esc(x.client_contact || "")}"></div>
    <div><label>Téléphone</label><input id="cClTel" type="tel" value="${esc(x.client_tel || "")}"></div>
    <div><label>E-mail</label><input id="cClMail" type="email" value="${esc(x.client_email || "")}" autocapitalize="off"></div></div>
    <label>Informations (accès, code portail…)</label><textarea id="cInfos" style="min-height:70px">${esc(x.infos || "")}</textarea>
    <label>Lots du chantier</label><div class="carte" id="cLots" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">${lots.map(l => `<label class="case" style="margin:0;color:var(--texte);border:0"><input type="checkbox" value="${esc(l)}" ${(x.lots || []).includes(l) ? "checked" : ""}> ${esc(libLot(l))}</label>`).join("")}</div>
    <input id="cAutre" placeholder="+ Autre lot (tapez son nom)">
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>${c ? `<button class="btn danger" id="sup">Supprimer le chantier</button>` : ""}<button class="btn sec" id="ann">Annuler</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const nom = $("#cNom").value.trim();
    if (!nom) return toast("Indiquez le nom du chantier");
    const choisis = [...document.querySelectorAll("#cLots input:checked")].map(e => e.value);
    if ($("#cAutre").value.trim()) { try { const k = ajouterLotPerso($("#cAutre").value); if (!choisis.includes(k)) choisis.push(k); } catch (e) { return toast(e.message); } }
    const champs = {nom, adresse: $("#cAdr").value.trim(), statut: $("#cStatut").value, debut: $("#cDebut").value || null,
      fin_prevue: $("#cFin").value || null, infos: $("#cInfos").value.trim(), lots: choisis.sort((a, b) => ordreLot(a) - ordreLot(b)),
      client_contact: $("#cClCont").value.trim(), client_tel: $("#cClTel").value.trim(), client_email: $("#cClMail").value.trim()};
    if (!x.client_ref) champs.client = $("#cClient").value.trim();
    let ch = c;
    if (ch) Object.assign(ch, champs);
    else { ch = Object.assign({id: nouvelId(), client_ref: "", affectations: {}, cree_le: aujourdhui()}, champs); data.chantiers.push(ch); }
    enregistrer(ch); $("#feuille").classList.remove("ouverte"); allerA("#/c/" + ch.id + "/");
  };
  lier("#sup", () => {
    if (!confirm(`Supprimer le chantier « ${c.nom} » et toutes ses notes ? (les fichiers restent dans OneDrive)`)) return;
    for (const k of ["notes", "photos", "points", "documents", "validations", "comptes_rendus"]) for (const r of data[k].filter(r => r.chantier_id === c.id)) data.supprimes[r.id] = horodatage();
    for (const k of ["notes", "photos", "points", "documents", "validations", "comptes_rendus"]) data[k] = data[k].filter(r => r.chantier_id !== c.id);
    supprimer("chantiers", c.id); $("#feuille").classList.remove("ouverte"); allerA("#/");
  });
}

/* ======================================================================= réglages */
function vueReglages() {
  entete("Réglages", `<a href="#/">Tableau de bord</a> › Réglages`, "", true);
  const r = reglagesTel(), sy = localStorage.getItem(CLE.synchro), E = infosSociete();
  vue(`<div class="grille g2e"><div><h2>OneDrive</h2><div class="carte pad">
    <p style="margin-top:0">${compte ? `Connecté : <b>${esc(compte.username)}</b>` : "Non connecté."}<br>
    <span class="sous">Dernière synchronisation : ${sy ? new Date(sy).toLocaleString("fr-FR") : "jamais"}${derniereErreur ? "<br>⚠ " + esc(derniereErreur) : ""}</span></p>
    <div class="btns">${compte ? `<button class="btn" id="sync">Synchroniser maintenant</button><button class="btn danger" id="deco">Se déconnecter</button>` : `<button class="btn" id="cx">Se connecter avec Microsoft</button>`}</div>
    <label>Dossier des chantiers dans OneDrive</label><input id="dossier" value="${esc(r.dossier)}">
    <div class="grille2"><div><label>ID d'application (client ID)</label><input id="clientId" value="${esc(r.clientId)}" autocapitalize="off"></div>
    <div><label>Annuaire (tenant)</label><input id="tenant" value="${esc(r.tenant)}" autocapitalize="off"></div></div></div>
    <h2>Lecture des photos de notes (facultatif)</h2><div class="carte pad">
    <p class="sous" style="margin-top:0">Avec une clé API Claude, la photo de notes manuscrites est lue directement ici. Sans clé, elle part dans OneDrive et se lit sur le PC.</p>
    <label>Clé API Claude (reste sur cet appareil)</label><input id="cle" type="password" value="${esc(r.cleClaude)}" autocapitalize="off">
    <label>Modèle</label><input id="modele" value="${esc(r.modele || data.reglages.modele || "claude-sonnet-5-5")}" autocapitalize="off"></div>
    <button class="btn plein" id="ok">Enregistrer</button></div>
    <div><h2>En-tête des comptes-rendus</h2><div class="carte pad">
    <div style="display:flex;gap:14px;align-items:center"><div style="width:120px;height:60px;border:1px dashed #cfd6df;border-radius:8px;display:grid;place-items:center;overflow:hidden;background:#fff">${E.logo ? `<img src="${E.logo}" style="max-width:100%;max-height:100%">` : `<span class="sous">Logo</span>`}</div>
    <div class="btns"><button class="btn sec petit" id="eLogo">Choisir le logo</button>${E.logo ? `<button class="btn sec petit" id="eSansLogo">Retirer</button>` : ""}</div></div>
    <label>Entreprise</label><input id="eSoc" value="${esc(E.societe || "")}" placeholder="ex. SERVIBAT">
    <label>Adresse</label><input id="eAdr" value="${esc(E.adresse || "")}">
    <div class="grille2"><div><label>Téléphone</label><input id="eTel" value="${esc(E.tel || "")}"></div><div><label>E-mail</label><input id="eMail" value="${esc(E.email || "")}"></div></div>
    <label>Rédacteur (conducteur de travaux)</label><input id="eRed" value="${esc(E.redacteur || "")}" placeholder="ex. Julien Laborde, conducteur de travaux">
    <label>Signature des mails de compte-rendu</label><textarea id="eSig" style="min-height:90px">${esc(E.signature || "")}</textarea>
    <button class="btn plein" id="eOk" style="margin-top:12px">Enregistrer l'en-tête</button></div></div></div>
    <p class="sous" style="text-align:center">SuiviChantiers · ${data.chantiers.length} chantier(s) sur cet appareil</p>`);
  $("#ok").onclick = async () => {
    const n = Object.assign(r, {dossier: $("#dossier").value.trim().replace(/^\/+|\/+$/g, ""), clientId: $("#clientId").value.trim(),
      tenant: $("#tenant").value.trim() || "organizations", cleClaude: $("#cle").value.trim(), modele: $("#modele").value.trim()});
    ecrireReglagesTel(n); toast("Réglages enregistrés");
    if (!msalApp && n.clientId) await initMsal();
    synchroniser(true);
  };
  const sauverEntete = champs => {
    let p = parametre("entete");
    if (!p) { p = {id: "entete"}; data.parametres.push(p); }
    Object.assign(p, champs); enregistrer(p);
  };
  $("#eOk").onclick = () => { sauverEntete({societe: $("#eSoc").value.trim(), adresse: $("#eAdr").value.trim(), tel: $("#eTel").value.trim(),
    email: $("#eMail").value.trim(), redacteur: $("#eRed").value.trim(), signature: $("#eSig").value.trim()}); toast("En-tête enregistré"); };
  $("#eLogo").onclick = async () => {
    const f = (await choisirFichiers({accept: "image/*", multiple: false}))[0];
    if (!f) return;
    const bmp = await createImageBitmap(f), k = Math.min(1, 500 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    sauverEntete({logo: cv.toDataURL("image/png")}); vueReglages();
  };
  lier("#eSansLogo", () => { sauverEntete({logo: ""}); vueReglages(); });
  lier("#sync", () => synchroniser(true));
  lier("#cx", seConnecter);
  lier("#deco", async () => {
    if (aEnvoyer() && !confirm("Des saisies n'ont pas encore été envoyées. Se déconnecter quand même ?")) return;
    localStorage.removeItem(CLE.data); localStorage.setItem(CLE.sale, "0");
    await msalApp.logoutRedirect({account: compte});
  });
}

/* ======================================================================= mails (un par entreprise) */
function mailGroupe(cid, ref, email, points) {
  const lots = new Set(points.map(p => p.lot));
  const g = groupeDe(cid, ref, email, points[0].lot);
  const lotsEnt = g.lots.length ? [...g.lots] : [...lots];
  for (const l of lots) if (!lotsEnt.includes(l) && l !== GENERAL) lotsEnt.push(l);
  feuilleMail(cid, ref, email, points, [], notesAEnvoyer(cid, lotsEnt), lotsEnt);
}
function mailEntreprise(cid, g, suite) {
  const ouverts = pointsDe(cid, null, true).filter(p => g.lots.includes(p.lot) && ["", g.ref].includes(destinataire(p).ref));
  const dus = ouverts.filter(p => ["a_relancer", "en_retard"].includes(etatPoint(p)[0]));
  const notes = notesAEnvoyer(cid, g.lots);
  if (!notes.length && !ouverts.length) { if (suite) return suite(); return toast("Rien de nouveau à envoyer à cette entreprise"); }
  feuilleMail(cid, g.ref, g.email, dus, ouverts.filter(p => !dus.includes(p)), notes, g.lots, suite);
}
function envoyerNotes(cid) {
  const gs = entreprisesDuChantier(cid).filter(g => notesAEnvoyer(cid, g.lots).length);
  if (!gs.length) return toast("Aucune note nouvelle à envoyer (notes « Général » et lots sans entreprise exclus)", 4000);
  const file = [...gs];
  const suivant = () => { if (file.length) mailEntreprise(cid, file.shift(), suivant); else fermerFeuille(); };
  toast(`${gs.length} mail${gs.length > 1 ? "s" : ""} à préparer (un par entreprise)`);
  suivant();
}
function feuilleMail(cid, ref, email, points, pointsEnPlus, notes, lots, suite) {
  const ch = chantier(cid), fiche = contact(ref);
  const cases = [...points.map(p => [p, true, "p"]), ...pointsEnPlus.map(p => [p, false, "p"]), ...notes.map(n => [n, true, "n"])];
  ouvrirFeuille(`<h3>✉ ${esc(libelle(fiche) || email || "Mail")}</h3>
    <div class="sous" style="color:var(--gris)">${esc(ch.nom)} · lots : ${esc(lots.map(libLot).join(", "))}</div>
    ${points.length + pointsEnPlus.length ? `<h2>Points à relancer</h2>` : ""}<div class="carte">${cases.filter(c => c[2] === "p").map(([p, ok], i) =>
      `<label class="case"><input type="checkbox" data-i="${i}" ${ok ? "checked" : ""}><span>[${esc(libLot(p.lot))}] ${esc(p.texte)}</span></label>`).join("")}</div>
    ${notes.length ? `<h2>Notes pas encore envoyées</h2>` : ""}<div class="carte">${cases.filter(c => c[2] === "n").map(([n, ok], j) =>
      `<label class="case"><input type="checkbox" data-i="${points.length + pointsEnPlus.length + j}" checked><span>[${esc(libLot(n.lot))}] ${fr(n.date)} : ${esc(court(n.texte, 140))}</span></label>`).join("")}</div>
    <label>À</label><input id="mA" type="email" value="${esc(email || (fiche || {}).email || "")}" autocapitalize="off">
    <label>Objet</label><input id="mObjet">
    <label>Texte</label><textarea id="mCorps" style="min-height:220px"></textarea>
    <div class="btns"><button class="btn orange" id="ouvrir">Ouvrir dans ma messagerie</button><button class="btn sec" id="copier">Copier</button><button class="btn sec" id="passer">${suite ? "Passer" : "Annuler"}</button></div>`);
  const choisis = () => cases.filter((c, i) => document.querySelector(`[data-i="${i}"]`).checked);
  const regen = () => {
    const ch2 = choisis();
    const m = composer(ch, ch2.filter(c => c[2] === "p").map(c => c[0]), ref, $("#mA").value, ch2.filter(c => c[2] === "n").map(c => c[0]), lots);
    $("#mObjet").value = m.objet; $("#mCorps").value = m.corps;
  };
  regen();
  document.querySelectorAll("#feuilleContenu [data-i]").forEach(e => e.onchange = regen);
  const noter = () => {
    const ch2 = choisis(), j = aujourdhui();
    for (const [p] of ch2.filter(c => c[2] === "p")) {
      (p.relances = p.relances || []).push(j);
      p.relance_le = plusJours(j, +p.frequence || FREQ);
      p.modifie_le = horodatage();
    }
    for (const [n] of ch2.filter(c => c[2] === "n")) { n.envoye_le = j; n.modifie_le = horodatage(); }
    const a = $("#mA").value.trim();
    if (a && !email && !(fiche || {}).email) for (const l of lots) {        // retenir l'adresse tapée
      const aff = (ch.affectations || {})[l];
      if (aff && !aff.email && (!ref || aff.ref === ref)) { aff.email = a; ch.modifie_le = horodatage(); }
    }
    enregistrer();
  };
  const fin = () => { if (suite) suite(); else fermerFeuille(); };
  $("#passer").onclick = fin;
  $("#copier").onclick = async () => {
    if (!choisis().length) return toast("Cochez au moins un point ou une note");
    try { await navigator.clipboard.writeText("Objet : " + $("#mObjet").value + "\n\n" + $("#mCorps").value); toast("Texte copié"); } catch (e) { toast("Copie impossible"); return; }
    noter(); fin();
  };
  $("#ouvrir").onclick = () => {
    if (!choisis().length) return toast("Cochez au moins un point ou une note");
    const a = $("#mA").value.trim();
    location.href = "mailto:" + encodeURIComponent(a).replace(/%40/g, "@") + "?subject=" + encodeURIComponent($("#mObjet").value) + "&body=" + encodeURIComponent($("#mCorps").value.replace(/\n/g, "\r\n"));
    setTimeout(() => {
      if (confirm("Le mail est prêt dans votre messagerie.\nMarquer les points comme relancés et les notes comme envoyées ?")) noter();
      fin();
    }, 800);
  };
}

/* ======================================================================= photo de notes */
let photoCid = null;
function prendrePhoto(cid) { photoCid = cid; const f = $("#fichierPhoto"); f.value = ""; f.click(); }
$("#fichierPhoto").onchange = async e => {
  const fichiers = [...e.target.files];
  if (!fichiers.length || !photoCid) return;
  const ch = chantier(photoCid);
  ouvrirFeuille(`<h3>📷 Photo de notes</h3><p><span class="attente"></span> Préparation de ${fichiers.length} page(s)…</p>`);
  try {
    const blobs = [];
    for (const f of fichiers) blobs.push(await reduire(f));
    const jour = aujourdhui(), chemins = [];
    for (let i = 0; i < blobs.length; i++) {
      const chemin = `${nomDossier(ch.nom)}/Photos/${jour} - Notes mobile ${new Date().toTimeString().slice(0, 8).replace(/:/g, "")}${blobs.length > 1 ? " p" + (i + 1) : ""}.jpg`;
      await idbFaire("readwrite", st => st.put({chemin, blob: blobs[i]}));
      chemins.push(chemin);
    }
    const ph = {id: nouvelId(), chantier_id: photoCid, fichiers: chemins, noms_origine: fichiers.map(f => f.name), date: jour,
      transcription: "", a_lire: true, ajoute_le: new Date().toISOString().slice(0, 19)};
    data.photos.push(ph);
    enregistrer(ph);
    const cle = reglagesTel().cleClaude;
    if (!cle) { fermerFeuille(); toast("Photo gardée : elle part dans OneDrive, à lire sur le PC", 4000); return; }
    $("#feuilleContenu").innerHTML = `<h3>📷 Photo de notes</h3><p><span class="attente"></span> Claude lit vos notes… (20 à 60 s)</p>`;
    const res = await lireAvecClaude(blobs, ch, cle);
    feuilleLecture(photoCid, ph, res);
  } catch (err) {
    console.error(err);
    $("#feuilleContenu").innerHTML = `<h3>📷 Photo de notes</h3><div class="alerte">${esc(err.message)}</div>
      <p>La photo est gardée : vous pourrez la lire sur le PC (« Relire et ajouter des notes »).</p><button class="btn plein" id="ferm">OK</button>`;
    $("#ferm").onclick = fermerFeuille;
  }
};
const enBase64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); });
async function lireAvecClaude(blobs, ch, cle) {
  const lots = [...(ch.lots || [])];
  const lignes = lots.map(l => { const f = contact(affectation(ch.id, l).ref); return `- ${l}${f ? " (entreprise : " + libelle(f) + ")" : ""}`; });
  const consigne = `Tu lis des notes manuscrites de chantier (bâtiment, Antilles françaises), photographiées par le conducteur de travaux.
Chantier : ${ch.nom}
Date du jour : ${fr(aujourdhui())}
Lots du chantier :
${lignes.join("\n")}
- ${GENERAL} (pour ce qui ne concerne aucun lot précis : planning, client, sécurité, réunion…)

Travail demandé :
1. Transcris fidèlement TOUT le texte, dans l'ordre, en corrigeant seulement l'orthographe évidente. Garde les abréviations courantes du bâtiment (PV, OS, CR, DOE, ml, m², etc.). Si un mot est illisible, écris [illisible].
2. Classe le contenu par lot : une note par lot concerné (regroupe les lignes d'un même lot). Utilise exactement un des noms de lot ci-dessus. Reconnais un lot par son nom, par le nom de l'entreprise, ou par le sujet (ex. « placo » → PLAFOND ET CLOISONS, « fosse » → ASSAINISSEMENT, « tableau élec » → ELECTRICITE).
3. Repère les points à relancer : actions qu'une entreprise ou une personne doit faire, éléments manquants, réserves, documents ou devis attendus, dates promises. Formule chaque point en une phrase courte et claire. Si une date limite est écrite (même « vendredi », « fin du mois »), convertis-la en jj/mm/aaaa par rapport à la date du jour ; sinon laisse vide.

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, au format :
{"transcription": "texte complet", "notes": [{"lot": "NOM DU LOT", "texte": "..."}], "points": [{"lot": "NOM DU LOT", "texte": "...", "echeance": "jj/mm/aaaa ou vide"}]}`;
  const contenu = [];
  for (let i = 0; i < blobs.length; i++) {
    if (blobs.length > 1) contenu.push({type: "text", text: `Page ${i + 1} :`});
    contenu.push({type: "image", source: {type: "base64", media_type: "image/jpeg", data: await enBase64(blobs[i])}});
  }
  contenu.push({type: "text", text: consigne});
  const rep = await fetch("https://api.anthropic.com/v1/messages", {method: "POST", headers: {
    "x-api-key": cle, "anthropic-version": "2023-06-01", "content-type": "application/json",
    "anthropic-dangerous-direct-browser-access": "true"},
    body: JSON.stringify({model: reglagesTel().modele || data.reglages.modele || "claude-sonnet-5-5", max_tokens: 8000, messages: [{role: "user", content: contenu}]})});
  const j = await rep.json().catch(() => ({}));
  if (!rep.ok) {
    const d = (j.error || {}).message || "";
    if (rep.status === 401) throw new Error("Clé API Claude refusée : vérifiez-la dans les réglages.");
    if (/credit/i.test(d)) throw new Error("Le compte Anthropic n'a plus de crédit (console.anthropic.com > Billing).");
    throw new Error("Erreur du service Claude (" + rep.status + ") " + d);
  }
  let t = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  let d;
  try { d = JSON.parse(t.slice(a, b + 1)); } catch (e) { throw new Error("Réponse de Claude illisible."); }
  const out = {transcription: String(d.transcription || "").trim(), notes: [], points: []};
  for (const n of d.notes || []) if (String(n.texte || "").trim()) out.notes.push({lot: lotDepuisTexte(n.lot), texte: String(n.texte).trim()});
  for (const p of d.points || []) if (String(p.texte || "").trim()) out.points.push({lot: lotDepuisTexte(p.lot), texte: String(p.texte).trim(), echeance: iso(p.echeance) || ""});
  if (!out.notes.length && out.transcription) out.notes.push({lot: GENERAL, texte: out.transcription});
  return out;
}
function feuilleLecture(cid, ph, res) {
  const c = chantier(cid);
  ouvrirFeuille(`<h3>📷 Notes lues — vérifiez</h3><div class="sous" style="color:var(--gris)">Décochez ou corrigez avant d'enregistrer.</div>
    <h2>Notes par lot</h2><div class="carte">${res.notes.map((n, i) => `<div class="case" style="flex-direction:column;align-items:stretch">
      <div style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-n="${i}" checked><select data-nl="${i}">${optionsLots(c, n.lot)}</select></div>
      <textarea data-nt="${i}" style="min-height:70px">${esc(n.texte)}</textarea></div>`).join("") || `<div class="vide">—</div>`}</div>
    <h2>Points à relancer</h2><div class="carte">${res.points.map((p, i) => `<div class="case" style="flex-direction:column;align-items:stretch">
      <div style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-p="${i}" checked><select data-pl="${i}">${optionsLots(c, p.lot)}</select></div>
      <input data-pt="${i}" value="${esc(p.texte)}"><input type="date" data-pe="${i}" value="${p.echeance}" style="margin-top:6px"></div>`).join("") || `<div class="vide">Aucun point repéré.</div>`}</div>
    <label class="case" style="padding:10px 2px;color:var(--texte)"><input type="checkbox" id="tout" checked> Premier mail des points : aujourd'hui (sinon à l'échéance)</label>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Plus tard (lire sur le PC)</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const v = s => document.querySelector(s);
    const freq = +data.reglages.frequence || FREQ, auj = $("#tout").checked, jour = aujourdhui();
    let nn = 0, np = 0;
    res.notes.forEach((n, i) => {
      if (!v(`[data-n="${i}"]`).checked || !v(`[data-nt="${i}"]`).value.trim()) return;
      data.notes.push({id: nouvelId(), chantier_id: cid, lot: v(`[data-nl="${i}"]`).value, texte: v(`[data-nt="${i}"]`).value.trim(),
        date: jour, photo_id: ph.id, cree_le: new Date().toISOString().slice(0, 19), modifie_le: horodatage()}); nn++;
    });
    res.points.forEach((p, i) => {
      if (!v(`[data-p="${i}"]`).checked || !v(`[data-pt="${i}"]`).value.trim()) return;
      const ech = v(`[data-pe="${i}"]`).value || null;
      data.points.push({id: nouvelId(), chantier_id: cid, lot: v(`[data-pl="${i}"]`).value, texte: v(`[data-pt="${i}"]`).value.trim(),
        ref: "", email: "", echeance: ech, relance_le: auj ? jour : (ech || plusJours(jour, freq)), frequence: freq, relances: [],
        etat: "ouvert", fait_le: null, note_id: null, cree_le: jour, modifie_le: horodatage()}); np++;
    });
    ph.transcription = res.transcription; ph.a_lire = false;
    enregistrer(ph); fermerFeuille(); toast(`${nn} note(s) et ${np} point(s) ajoutés`);
  };
}

/* ======================================================================= démarrage */
(async function demarrer() {
  lireLocal();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  try { await initMsal(); } catch (e) { console.error(e); }
  rendre(); afficherSynchro();
  if (compte) synchroniser();
})();
