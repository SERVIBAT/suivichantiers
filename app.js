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
const COLL = ["chantiers", "notes", "photos", "points", "contacts"];
const CLE = {data: "sc_donnees", sale: "sc_a_envoyer", etag: "sc_etag", synchro: "sc_derniere_synchro", reglages: "sc_reglages"};
let data = vide();
let versionLocale = 0;
function vide() { return {version: 2, chantiers: [], notes: [], photos: [], points: [], contacts: [], reglages: {}, supprimes: {}}; }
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
  moi.annuaire_da = disque.annuaire_da || moi.annuaire_da || [];
  moi.signature_da = disque.signature_da ?? moi.signature_da ?? "";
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
    if (!$("#feuille").classList.contains("ouverte")) rendre();
  } catch (e) {
    console.error(e);
    derniereErreur = e.message === "non connecté" ? "" : e.message;
    if (manuel && derniereErreur) toast(derniereErreur, 6000);
  } finally {
    synchroEnCours = false; afficherSynchro();
  }
}
function afficherSynchro() {
  const e = $("#synchro");
  if (!e) return;
  if (synchroEnCours) { e.innerHTML = '<span class="attente"></span>'; return; }
  if (!compte) { e.textContent = "non connecté"; return; }
  if (!navigator.onLine) { e.textContent = aEnvoyer() ? "⏸ hors ligne · à envoyer" : "⏸ hors ligne"; return; }
  if (derniereErreur) { e.textContent = "⚠ synchro"; return; }
  e.textContent = aEnvoyer() ? "↑ envoi…" : "✔ à jour";
}
window.addEventListener("online", () => programmerSynchro(500));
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
      {"Content-Type": "image/jpeg"});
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
      telephone: "", categories: e.categories || [], note: e.note || 0} : null;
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

/* ======================================================================= navigation */
let route = [];
function allerA(h) { if (location.hash === h) rendre(); else location.hash = h; }
window.addEventListener("hashchange", rendre);
$("#retour").onclick = () => history.length > 1 ? history.back() : allerA("#/");
$("#btnReglages").onclick = () => allerA("#/reglages");
function titre(t, retour) { $("#titre").textContent = t; $("#retour").hidden = !retour; document.title = t; }
function vue(html) { $("#vue").innerHTML = html; window.scrollTo(0, 0); }

function rendre() {
  route = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const [a, b, c, d] = route;
  if (a === "reglages") return vueReglages();
  if (!compte && !(data.chantiers || []).length) return vueConnexion();
  if (a === "c" && chantier(b)) {
    if (c === "lot") return vueLot(b, d);
    return vueChantier(b, c || "lots");
  }
  return vueAccueil();
}

/* ======================================================================= vues */
function vueConnexion() {
  titre("SuiviChantiers");
  const r = reglagesTel();
  vue(`<div class="carte" style="padding:18px">
    <h3 style="margin-top:0">Bienvenue 👷</h3>
    <p>Connectez-vous avec votre compte Microsoft (celui de votre OneDrive) : l'application retrouve les chantiers du logiciel du PC.</p>
    ${r.clientId ? "" : `<div class="alerte">L'identifiant d'application (client ID) n'est pas encore renseigné : voir « INSTALLER LA VERSION MOBILE.txt », ou ⚙ Réglages.</div>`}
    <button class="btn plein" id="connexion">Se connecter avec Microsoft</button>
    <p style="font-size:13px;color:var(--gris)">Pour l'installer comme une application : iPhone → Safari, bouton Partager, « Sur l'écran d'accueil ». Android → Chrome, menu ⋮, « Installer l'application ».</p></div>`);
  $("#connexion").onclick = seConnecter;
}

function vueAccueil() {
  titre("Chantiers");
  const dues = relancesDues();
  const actifs = data.chantiers.filter(c => c.statut !== "Terminé").sort((a, b) => a.nom.localeCompare(b.nom));
  const nb = {};
  for (const g of dues) nb[g.chantier.id] = (nb[g.chantier.id] || 0) + g.points.length;
  let h = "";
  if (!compte) h += `<div class="info">Non connecté à OneDrive : vos saisies restent sur le téléphone. <a href="#" id="cx">Se connecter</a></div>`;
  if (dues.length) {
    h += `<h2>Relances du jour · ${dues.length} mail${dues.length > 1 ? "s" : ""}</h2><div class="carte">`;
    dues.forEach((g, i) => {
      const retard = g.points.some(p => etatPoint(p)[0] === "en_retard");
      h += `<a class="ligne" href="#" data-rel="${i}"><div class="corps"><div class="titre">${esc(libelle(g.fiche) || g.email || "Lot " + libLot(g.points[0].lot))}</div>
        <div class="sous">${esc(g.chantier.nom)} · ${g.points.length} point${g.points.length > 1 ? "s" : ""} : ${esc(court(g.points.map(p => p.texte).join(" · "), 70))}</div></div>
        <span class="pastille ${retard ? "p-rouge" : "p-orange"}">✉</span></a>`;
    });
    h += `</div>`;
  } else h += `<div class="info">✔ Aucune relance à faire aujourd'hui.</div>`;
  h += `<h2>Chantiers en cours (${actifs.length})</h2><div class="carte">`;
  h += actifs.map(c => `<a class="ligne" href="#/c/${c.id}"><div class="corps"><div class="titre">${esc(c.nom)}</div>
     <div class="sous">${esc(c.statut)}${c.adresse ? " · " + esc(c.adresse) : ""}</div></div>
     ${nb[c.id] ? `<span class="pastille p-orange">${nb[c.id]} à relancer</span>` : ""}<span class="fl">›</span></a>`).join("")
     || `<div class="vide">Aucun chantier. Créez-en un avec le bouton ci-dessous.</div>`;
  h += `</div>`;
  const finis = data.chantiers.filter(c => c.statut === "Terminé");
  if (finis.length) h += `<h2>Terminés</h2><div class="carte">${finis.map(c => `<a class="ligne" href="#/c/${c.id}"><div class="corps">${esc(c.nom)}</div><span class="fl">›</span></a>`).join("")}</div>`;
  h += `<button class="btn fab" id="nouveauCh">+ Chantier</button>`;
  vue(h);
  document.querySelectorAll("[data-rel]").forEach(e => e.onclick = ev => {
    ev.preventDefault(); const g = dues[+e.dataset.rel];
    mailGroupe(g.chantier.id, g.ref, g.email, g.points);
  });
  $("#nouveauCh").onclick = () => feuilleChantier(null);
  const cx = $("#cx"); if (cx) cx.onclick = ev => { ev.preventDefault(); seConnecter(); };
}

function vueChantier(cid, onglet) {
  const c = chantier(cid);
  titre(c.nom, true);
  const nOuv = pointsDe(cid, null, true).length, nNotes = notesDe(cid).length;
  let h = `<div class="carte" style="padding:12px 14px"><div class="sous" style="color:var(--gris);font-size:14px">
    <b style="color:var(--texte)">${esc(c.statut)}</b>${c.adresse ? " · " + esc(c.adresse) : ""}${c.debut || c.fin_prevue ? ` · du ${fr(c.debut) || "?"} au ${fr(c.fin_prevue) || "?"}` : ""}</div>
    ${c.infos ? `<div style="font-size:14px;margin-top:6px;white-space:pre-wrap">${esc(c.infos)}</div>` : ""}
    <div class="btns" style="margin-bottom:0"><button class="btn sec" id="modifCh">Modifier</button><button class="btn sec" id="photoCh">📷 Photo de notes</button></div></div>
    <nav class="onglets">${[["lots", "Lots"], ["points", `Points (${nOuv})`], ["notes", `Notes (${nNotes})`], ["photos", "Photos"]]
      .map(([k, t]) => `<a href="#/c/${cid}/${k}" class="${k === onglet ? "actif" : ""}">${t}</a>`).join("")}</nav>`;
  if (onglet === "lots") {
    h += `<div class="carte">`;
    for (const lot of [GENERAL, ...(c.lots || [])]) {
      const aff = affectation(cid, lot), fiche = contact(aff.ref);
      const ent = lot === GENERAL ? "client, planning, réunions…" : (fiche ? libelle(fiche) : (aff.email || "— aucune entreprise"));
      const pts = pointsDe(cid, lot, true), dus = pts.filter(p => ["a_relancer", "en_retard"].includes(etatPoint(p)[0]));
      const nn = notesDe(cid, lot).length;
      h += `<a class="ligne" href="#/c/${cid}/lot/${encodeURIComponent(lot)}"><div class="corps"><div class="titre">${esc(libLot(lot))}</div>
        <div class="sous">${esc(ent)}${nn ? ` · ${nn} note${nn > 1 ? "s" : ""}` : ""}</div></div>
        ${dus.length ? `<span class="pastille p-orange">${dus.length} à relancer</span>` : pts.length ? `<span class="pastille p-bleu">${pts.length}</span>` : ""}<span class="fl">›</span></a>`;
    }
    h += `</div><div class="btns"><button class="btn sec" id="ajLot">+ Ajouter un lot</button><button class="btn" id="envNotes">✉ Envoyer les notes</button></div>`;
  } else if (onglet === "points") {
    const pts = pointsDe(cid);
    h += `<div class="carte">${pts.map(lignePointHtml).join("") || `<div class="vide">Aucun point à relancer.</div>`}</div>
      <button class="btn fab" id="nvPoint">+ Point</button>`;
  } else if (onglet === "notes") {
    const ns = notesDe(cid);
    h += `<div class="btns"><button class="btn" id="envNotes">✉ Envoyer les notes aux entreprises</button></div>
      <div class="carte">${ns.map(n => noteHtml(n, true)).join("") || `<div class="vide">Aucune note.</div>`}</div>
      <button class="btn fab" id="nvNote">+ Note</button>`;
  } else if (onglet === "photos") {
    const ps = data.photos.filter(p => p.chantier_id === cid).sort((a, b) => (b.ajoute_le || "").localeCompare(a.ajoute_le || ""));
    h += `<div class="carte">${ps.map(p => `<div class="ligne" data-photo="${p.id}"><img class="photo-mini" alt="">
      <div class="corps"><div class="titre">${fr(p.date)} · ${(p.fichiers || []).length} page(s)</div>
      <div class="sous">${p.a_lire ? "📱 à lire sur le PC (ou ici avec une clé Claude)" : esc(court(p.transcription, 80))}</div></div></div>`).join("")
      || `<div class="vide">Aucune photo de notes.</div>`}</div>`;
  }
  vue(h);
  $("#modifCh").onclick = () => feuilleChantier(c);
  $("#photoCh").onclick = () => prendrePhoto(cid);
  const lier = (s, f) => { const e = $(s); if (e) e.onclick = f; };
  lier("#ajLot", () => feuilleAjouterLot(cid));
  lier("#envNotes", () => envoyerNotes(cid));
  lier("#nvPoint", () => feuillePoint(cid, null, null));
  lier("#nvNote", () => feuilleNote(cid, null, null));
  brancherListes(cid);
  if (onglet === "photos") chargerMiniatures();
}

function lignePointHtml(p) {
  const [code, txt] = etatPoint(p), d = destinataire(p);
  return `<a class="ligne" href="#" data-point="${p.id}"><div class="corps"><div class="titre" style="font-weight:500${p.etat !== "ouvert" ? ";text-decoration:line-through;color:var(--gris)" : ""}">${esc(p.texte)}</div>
    <div class="sous">${esc(libLot(p.lot))} · ${esc(libelle(d.fiche) || d.email || "⚠ pas de destinataire")}${p.echeance ? " · pour le " + fr(p.echeance) : ""}</div></div>
    <span class="pastille ${PASTILLE[code]}">${esc(code === "fait" ? "Fait" : code === "en_attente" ? fr(p.relance_le) : txt)}</span></a>`;
}
function noteHtml(n, avecLot) {
  return `<div class="note" data-note="${n.id}"><div class="meta">${fr(n.date)}${avecLot ? " · <b>" + esc(libLot(n.lot)) + "</b>" : ""}${n.photo_id ? " · 📷" : ""}${n.envoye_le ? " · ✉ envoyée le " + fr(n.envoye_le) : ""}</div>${esc(n.texte)}</div>`;
}
function brancherListes(cid) {
  document.querySelectorAll("[data-point]").forEach(e => e.onclick = ev => { ev.preventDefault(); feuillePoint(cid, null, data.points.find(p => p.id === e.dataset.point)); });
  document.querySelectorAll("[data-note]").forEach(e => e.onclick = () => feuilleNote(cid, null, data.notes.find(n => n.id === e.dataset.note)));
}

function vueLot(cid, lot) {
  const c = chantier(cid);
  titre(libLot(lot) + " · " + c.nom, true);
  const aff = affectation(cid, lot), fiche = contact(aff.ref);
  const g = lot === GENERAL ? null : groupeDe(cid, "", "", lot);
  const autres = g ? g.lots.filter(l => l !== lot) : [];
  let h = "";
  if (lot !== GENERAL) {
    h += `<div class="carte"><a class="ligne" href="#" id="choixEnt"><div class="corps"><div class="sous">Entreprise</div>
      <div class="titre">${esc(fiche ? libelle(fiche) + " " + etoiles(fiche.note) : (aff.email || "Choisir l'entreprise…"))}</div>
      <div class="sous">${esc(aff.email || (fiche || {}).email || "pas d'e-mail")}</div></div><span class="fl">›</span></a></div>`;
    if (autres.length) h += `<div class="info">Cette entreprise a aussi : <b>${autres.map(libLot).map(esc).join(", ")}</b>. Le mail regroupe les notes et points de tous ses lots.</div>`;
  }
  h += `<div class="btns"><button class="btn" id="nvNote">+ Note</button><button class="btn sec" id="nvPoint">+ Point</button></div>`;
  if (lot !== GENERAL && (aff.ref || aff.email)) h += `<button class="btn orange plein" id="mailEnt">✉ Mail à l'entreprise (tous ses lots)</button>`;
  const pts = pointsDe(cid, lot);
  h += `<h2>Points à relancer</h2><div class="carte">${pts.map(lignePointHtml).join("") || `<div class="vide">Aucun point.</div>`}</div>`;
  const ns = notesDe(cid, lot);
  h += `<h2>Notes (${ns.length})</h2><div class="carte">${ns.map(n => noteHtml(n, false)).join("") || `<div class="vide">Aucune note.</div>`}</div>`;
  vue(h);
  const ce = $("#choixEnt"); if (ce) ce.onclick = ev => { ev.preventDefault(); feuilleAffectation(cid, lot); };
  $("#nvNote").onclick = () => feuilleNote(cid, lot, null);
  $("#nvPoint").onclick = () => feuillePoint(cid, lot, null);
  const me = $("#mailEnt"); if (me) me.onclick = () => mailEntreprise(cid, groupeDe(cid, "", "", lot));
  brancherListes(cid);
}

function vueReglages() {
  titre("Réglages", true);
  const r = reglagesTel(), sy = localStorage.getItem(CLE.synchro);
  vue(`<h2>OneDrive</h2><div class="carte" style="padding:4px 14px 14px">
    <p>${compte ? `Connecté : <b>${esc(compte.username)}</b>` : "Non connecté."}<br>
    <span style="font-size:13px;color:var(--gris)">Dernière synchronisation : ${sy ? new Date(sy).toLocaleString("fr-FR") : "jamais"}${derniereErreur ? "<br>⚠ " + esc(derniereErreur) : ""}</span></p>
    <div class="btns">${compte ? `<button class="btn" id="sync">Synchroniser maintenant</button><button class="btn danger" id="deco">Se déconnecter</button>` : `<button class="btn" id="cx">Se connecter avec Microsoft</button>`}</div>
    <label>Dossier des chantiers dans OneDrive</label><input id="dossier" value="${esc(r.dossier)}">
    <label>ID d'application (client ID)</label><input id="clientId" value="${esc(r.clientId)}" autocapitalize="off">
    <label>Annuaire (tenant)</label><input id="tenant" value="${esc(r.tenant)}" autocapitalize="off"></div>
    <h2>Lecture des photos de notes (facultatif)</h2><div class="carte" style="padding:4px 14px 14px">
    <p style="font-size:14px;color:var(--gris)">Avec une clé API Claude, la photo est lue directement sur le téléphone. Sans clé, elle est envoyée dans OneDrive et vous la lisez sur le PC.</p>
    <label>Clé API Claude (reste sur ce téléphone)</label><input id="cle" type="password" value="${esc(r.cleClaude)}" autocapitalize="off">
    <label>Modèle</label><input id="modele" value="${esc(r.modele || data.reglages.modele || "claude-sonnet-5-5")}" autocapitalize="off"></div>
    <button class="btn plein" id="ok">Enregistrer</button>
    <p style="font-size:12px;color:var(--gris);text-align:center">SuiviChantiers mobile · ${data.chantiers.length} chantier(s) sur ce téléphone</p>`);
  $("#ok").onclick = async () => {
    const n = Object.assign(r, {dossier: $("#dossier").value.trim().replace(/^\/+|\/+$/g, ""), clientId: $("#clientId").value.trim(),
      tenant: $("#tenant").value.trim() || "organizations", cleClaude: $("#cle").value.trim(), modele: $("#modele").value.trim()});
    ecrireReglagesTel(n); toast("Réglages enregistrés");
    if (!msalApp && n.clientId) await initMsal();
    synchroniser(true); allerA("#/");
  };
  const l = (s, f) => { const e = $(s); if (e) e.onclick = f; };
  l("#sync", () => synchroniser(true));
  l("#cx", seConnecter);
  l("#deco", async () => {
    if (aEnvoyer() && !confirm("Des saisies n'ont pas encore été envoyées. Se déconnecter quand même ?")) return;
    localStorage.removeItem(CLE.data); localStorage.setItem(CLE.sale, "0");
    await msalApp.logoutRedirect({account: compte});
  });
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

function feuillePoint(cid, lot, p, texte = "", noteId = null) {
  const c = chantier(cid), freq = +(p && p.frequence) || +data.reglages.frequence || FREQ;
  ouvrirFeuille(`<h3>${p ? "Point à relancer" : "Nouveau point à relancer"}</h3><div class="sous" style="color:var(--gris)">${esc(c.nom)}</div>
    <label>Lot</label><select id="pLot">${optionsLots(c, p ? p.lot : (lot || GENERAL))}</select>
    <label>Point à faire</label><textarea id="pTexte" style="min-height:80px">${esc(p ? p.texte : texte)}</textarea>
    <label>Destinataire</label><select id="pDest"></select>
    <div class="grille2"><div><label>À faire pour le</label><input id="pEch" type="date" value="${p ? iso(p.echeance) || "" : ""}"></div>
    <div><label>Prochain mail le</label><input id="pRel" type="date" value="${p ? iso(p.relance_le) || aujourdhui() : aujourdhui()}"></div></div>
    <label>Puis relancer tous les (jours)</label><input id="pFreq" type="number" min="1" max="60" value="${freq}">
    ${p && (p.relances || []).length ? `<p style="font-size:13px;color:var(--gris)">Déjà relancé : ${p.relances.map(fr).join(", ")}</p>` : ""}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>
    ${p ? `<button class="btn ${p.etat === "ouvert" ? "" : "sec"}" id="fait" style="${p.etat === "ouvert" ? "background:var(--vert)" : ""}">${p.etat === "ouvert" ? "Fait ✔" : "Rouvrir"}</button>
      ${p.etat === "ouvert" ? `<button class="btn orange" id="rel">✉ Relancer</button>` : ""}<button class="btn danger" id="sup">Supprimer</button>` : ""}
    <button class="btn sec" id="ann">Annuler</button></div>`);
  const majDest = () => {
    const l = $("#pLot").value, a = affectation(cid, l);
    const opts = [`<option value="">Entreprise du lot : ${esc(libelle(contact(a.ref)) || a.email || "aucune choisie")}</option>`];
    for (const x of tousContacts().sort((u, v) => libelle(u).localeCompare(libelle(v)))) opts.push(`<option value="${esc(x.ref)}" ${p && p.ref === x.ref ? "selected" : ""}>${esc(libelle(x))}</option>`);
    $("#pDest").innerHTML = opts.join("");
  };
  majDest(); $("#pLot").onchange = majDest;
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const t = $("#pTexte").value.trim();
    if (!t) return toast("Décrivez le point à faire");
    const champs = {lot: $("#pLot").value, texte: t, ref: $("#pDest").value, echeance: $("#pEch").value || null,
      relance_le: $("#pRel").value || aujourdhui(), frequence: Math.max(1, +$("#pFreq").value || FREQ)};
    let x = p;
    if (x) Object.assign(x, champs);
    else { x = Object.assign({id: nouvelId(), chantier_id: cid, email: "", relances: [], etat: "ouvert", fait_le: null, note_id: noteId, cree_le: aujourdhui()}, champs); data.points.push(x); }
    enregistrer(x); fermerFeuille();
  };
  if (p) {
    $("#fait").onclick = () => {
      if (p.etat === "ouvert") Object.assign(p, {etat: "fait", fait_le: aujourdhui()});
      else { Object.assign(p, {etat: "ouvert", fait_le: null}); if (!p.relance_le || iso(p.relance_le) < aujourdhui()) p.relance_le = aujourdhui(); }
      enregistrer(p); fermerFeuille();
    };
    const r = $("#rel"); if (r) r.onclick = () => { const d = destinataire(p); mailGroupe(cid, d.ref, d.email, [p]); };
    $("#sup").onclick = () => { if (confirm("Supprimer ce point ? (pour un point réglé, préférez « Fait »)")) { supprimer("points", p.id); fermerFeuille(); } };
  }
}

function feuilleAffectation(cid, lot) {
  const aff = affectation(cid, lot);
  const tous = tousContacts();
  const aLeLot = x => (x.categories || []).some(k => k === lot || codeLot(k) === lot);
  const bons = tous.filter(aLeLot).sort((a, b) => b.note - a.note || libelle(a).localeCompare(libelle(b)));
  const autres = tous.filter(x => !aLeLot(x)).sort((a, b) => libelle(a).localeCompare(libelle(b)));
  const opt = x => `<option value="${esc(x.ref)}" ${x.ref === aff.ref ? "selected" : ""}>${esc((x.note ? etoiles(x.note) + " " : "") + libelle(x))}</option>`;
  ouvrirFeuille(`<h3>Entreprise du lot ${esc(libLot(lot))}</h3>
    <label>Entreprise</label><select id="aRef"><option value="">(aucune entreprise)</option>
    ${bons.length ? `<optgroup label="Catégorie « ${esc(libLot(lot))} »">${bons.map(opt).join("")}</optgroup>` : ""}
    <optgroup label="Autres contacts">${autres.map(opt).join("")}</optgroup></select>
    <label>E-mail pour ce chantier (si différent)</label><input id="aMail" type="email" value="${esc(aff.email || "")}" autocapitalize="off">
    ${tous.length ? "" : `<div class="info">Les entreprises de DossierAdmin apparaîtront après la première synchronisation avec le PC (le logiciel doit être ouvert une fois).</div>`}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const c = chantier(cid), ref = $("#aRef").value, email = $("#aMail").value.trim();
    c.affectations = c.affectations || {};
    if (ref || email) c.affectations[lot] = {ref, email}; else delete c.affectations[lot];
    enregistrer(c); fermerFeuille();
  };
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

function feuilleChantier(c) {
  const x = c || {lots: [...LOTS_BASE], statut: STATUTS[1]};
  const lots = [...new Set([...tousLots(), ...(x.lots || [])])];
  ouvrirFeuille(`<h3>${c ? "Modifier le chantier" : "Nouveau chantier"}</h3>
    <label>Nom du chantier</label><input id="cNom" value="${esc(x.nom || "")}">
    <label>Client</label><input id="cClient" value="${esc(x.client || (x.client_ref ? libelle(contact(x.client_ref)) : ""))}" ${x.client_ref ? "disabled" : ""}>
    <label>Adresse</label><input id="cAdr" value="${esc(x.adresse || "")}">
    <label>Statut</label><select id="cStatut">${STATUTS.map(s => `<option ${s === x.statut ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
    <div class="grille2"><div><label>Début</label><input id="cDebut" type="date" value="${iso(x.debut) || ""}"></div>
    <div><label>Fin prévue</label><input id="cFin" type="date" value="${iso(x.fin_prevue) || ""}"></div></div>
    <label>Informations (accès, code portail…)</label><textarea id="cInfos" style="min-height:70px">${esc(x.infos || "")}</textarea>
    <label>Lots du chantier</label><div class="carte" id="cLots">${lots.map(l => `<label class="case" style="margin:0;color:var(--texte)"><input type="checkbox" value="${esc(l)}" ${(x.lots || []).includes(l) ? "checked" : ""}> ${esc(libLot(l))}</label>`).join("")}</div>
    <input id="cAutre" placeholder="+ Autre lot (tapez son nom)">
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`);
  $("#ann").onclick = fermerFeuille;
  $("#ok").onclick = () => {
    const nom = $("#cNom").value.trim();
    if (!nom) return toast("Indiquez le nom du chantier");
    const choisis = [...document.querySelectorAll("#cLots input:checked")].map(e => e.value);
    if ($("#cAutre").value.trim()) { try { const k = ajouterLotPerso($("#cAutre").value); if (!choisis.includes(k)) choisis.push(k); } catch (e) { return toast(e.message); } }
    const champs = {nom, adresse: $("#cAdr").value.trim(), statut: $("#cStatut").value, debut: $("#cDebut").value || null,
      fin_prevue: $("#cFin").value || null, infos: $("#cInfos").value.trim(), lots: choisis.sort((a, b) => ordreLot(a) - ordreLot(b))};
    if (!x.client_ref) champs.client = $("#cClient").value.trim();
    let ch = c;
    if (ch) Object.assign(ch, champs);
    else { ch = Object.assign({id: nouvelId(), client_ref: "", affectations: {}, cree_le: aujourdhui()}, champs); data.chantiers.push(ch); }
    enregistrer(ch); $("#feuille").classList.remove("ouverte"); allerA("#/c/" + ch.id);
  };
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
async function chargerMiniatures() {
  for (const e of document.querySelectorAll("[data-photo]")) {
    const p = data.photos.find(x => x.id === e.dataset.photo), f = (p.fichiers || [])[0];
    if (!f) continue;
    const chemin = f.replace(/\\/g, "/");
    e.onclick = async () => {
      try {
        const local = await idbFaire("readonly", st => st.get(chemin));
        const blob = local ? local.blob : await (await graph("GET", `/me/drive/root:/${cheminGraph(reglagesTel().dossier + "/" + chemin)}:/content`)).blob();
        window.open(URL.createObjectURL(blob), "_blank");
      } catch (err) { toast("Photo indisponible hors ligne"); }
    };
    try {
      const local = await idbFaire("readonly", st => st.get(chemin));
      if (local) { e.querySelector("img").src = URL.createObjectURL(local.blob); continue; }
      if (!compte || !navigator.onLine) continue;
      const r = await graph("GET", `/me/drive/root:/${cheminGraph(reglagesTel().dossier + "/" + chemin)}:/thumbnails/0/small`);
      if (r.ok) { const t = await r.json(); if (t.url) e.querySelector("img").src = t.url; }
    } catch (err) { /* sans miniature */ }
  }
}

/* ======================================================================= démarrage */
(async function demarrer() {
  lireLocal();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  try { await initMsal(); } catch (e) { console.error(e); }
  rendre(); afficherSynchro();
  if (compte) synchroniser();
})();
