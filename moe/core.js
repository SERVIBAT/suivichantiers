// Maître d'œuvre — SERVIBAT : noyau (données, OneDrive, navigation, écrans communs)
"use strict";
/* ======================================================================= outils */
const $ = s => document.querySelector(s);
const tous = (s, f) => document.querySelectorAll(s).forEach(f);
const lier = (s, f, ev = "onclick") => { const e = typeof s === "string" ? $(s) : s; if (e) e[ev] = f; };
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(16).slice(2) + Date.now().toString(16)).slice(0, 10);
const horodatage = () => new Date().toISOString();
const pad = n => String(n).padStart(2, "0");
const isoJour = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const aujourdhui = () => isoJour(new Date());
const fr = t => { if (!t) return ""; const m = String(t).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(t); };
const nb = (x, d = 0) => { if (x === null || x === undefined || x === "") return d; const v = parseFloat(String(x).replace(/\s/g, "").replace(",", ".")); return isNaN(v) ? d : v; };
const sup = x => Math.ceil(Math.round(+x * 1e6) / 1e6);
const euros = (x, dec = 0) => (+x || 0).toLocaleString("fr-FR", {minimumFractionDigits: dec, maximumFractionDigits: dec}) + " €";
const nbFr = (x, dec = 2) => (+x || 0).toLocaleString("fr-FR", {maximumFractionDigits: dec});
const court = (t, n = 60) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const sansAccent = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const nomDossier = t => String(t || "").replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Sans nom";
function toast(t, ms = 2600) {
  const e = $("#toast"); e.textContent = t; e.style.display = "block";
  clearTimeout(toast._t); toast._t = setTimeout(() => e.style.display = "none", ms);
}
function telecharger(blob, nom) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function choisirFichiers({accept = "", multiple = true} = {}) {
  return new Promise(ok => {
    const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple;
    i.onchange = () => ok([...i.files]); i.click();
  });
}
const enBase64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); });
async function reduireImage(fichier, max = 1800) {
  const img = await createImageBitmap(fichier, {imageOrientation: "from-image"}).catch(() => null);
  if (!img) throw new Error("Image illisible");
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85));
}
// calcul d'une ligne de métré : « Séjour : 2 x 3,50 x 2,50 » → {lib, valeur}
// texte entre guillemets = description, ignorée dans le calcul : 86 "murs" · 3,20 x 2,50 « mur nord »
function separerNote(ligne) {
  const notes = [];
  const texte = String(ligne || "").replace(/"([^"]*)("|$)|“([^”]*)(”|$)|«([^»]*)(»|$)/g, (m, a, _1, b, _2, c) => { notes.push((a ?? b ?? c ?? "").trim()); return " "; });
  return {texte, note: notes.filter(Boolean).join(" ")};
}
function evalMetre(ligne) {
  const sep = separerNote(ligne);
  let t = sep.texte.trim(), lib = "";
  if (!t) return null;
  const m = t.match(/^([^:=]*[A-Za-zÀ-ÿ][^:=]*)[:=](.*)$/);
  if (m) { lib = m[1].trim(); t = m[2].trim(); }
  const expr = t.replace(/(\d),(\d)/g, "$1.$2").replace(/[x×X]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  const note = sep.note;
  if (!expr) return {lib, note, valeur: 0, erreur: false};
  if (!/^[0-9.+\-*/()]+$/.test(expr)) return {lib, note, valeur: 0, erreur: true};
  try { const v = Function(`"use strict";return (${expr})`)(); return {lib, note, valeur: isFinite(v) ? v : 0, erreur: !isFinite(v)}; }
  catch (e) { return {lib, note, valeur: 0, erreur: true}; }
}
// métré complet : une ligne qui commence par un opérateur (x 2,50 · / 2 · + 1,20 · - 0,90 x 2,10)
// reprend le résultat de la ligne du dessus ; la ligne du dessus n'est alors plus comptée dans le total
function evalMetreLignes(texte) {
  const out = [];
  let prec = null;
  for (const ligne of String(texte || "").split("\n")) {
    const r = evalMetre(ligne);
    if (r) {
      const corps = separerNote(ligne).texte.trim().replace(/^([^:=]*[A-Za-zÀ-ÿ][^:=]*)[:=]/, "").trim();
      if (/^[x×X*\/÷+\-]/.test(corps) && prec && !prec.erreur) {
        const expr = corps.replace(/(\d),(\d)/g, "$1.$2").replace(/[x×X]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
        if (/^[0-9.+\-*/()]+$/.test(expr)) {
          try { const v = Function(`"use strict";return ((${prec.valeur})${expr})`)(); r.valeur = isFinite(v) ? v : 0; r.erreur = !isFinite(v); }
          catch (e) { r.valeur = 0; r.erreur = true; }
        } else { r.valeur = 0; r.erreur = true; }
        r.suite = true; prec.compte = false;
        if (!r.lib && prec.lib) r.lib = prec.lib;
      } else if (/^[x×X*\/÷]/.test(corps)) { r.valeur = 0; r.erreur = true; }
      prec = r;
    }
    out.push(r);
  }
  return out;
}
const totalMetre = r => r.reduce((t, x) => t + (x && x.compte !== false ? x.valeur : 0), 0);
// affichage des résultats à droite du métré (ligne reprise par celle du dessous = en gris)
const resultatsMetre = (r, unite) => r.map(x => x ? (x.erreur ? `<div class="err">?</div>` : `<div class="${x.compte === false ? "repris" : ""}" title="${x.compte === false ? "Repris par la ligne du dessous (non compté)" : ""}">${x.suite ? "→ " : ""}${nbFr(x.valeur)}</div>`) : `<div>&nbsp;</div>`).join("") + `<div class="tot">Total : ${nbFr(totalMetre(r))} ${esc(unite)}</div>`;

/* ======================================================================= icônes */
const ICO = {
  accueil: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  affaires: '<path d="M3 7h18v13H3z"/><path d="M8 7V4h8v3"/>',
  avps: '<path d="M4 20V10l8-6 8 6v10"/><path d="M9 20v-5h6v5"/>',
  avp: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 10h7M9 14h7M9 18h4"/>',
  pc: '<path d="M4 4h16v16H4z"/><path d="M8 9l3 3 5-5"/><path d="M8 16h8"/>',
  pro: '<path d="M3 6h7l2 2h9v12H3z"/><path d="M9 14h6"/>',
  act: '<path d="M7 3h10v18H7z"/><path d="M10 8h4M10 12h4M10 16h2"/><path d="M4 7v12"/>',
  det: '<path d="M2 20h20M5 20V9l7-5 7 5v11"/><path d="M10 20v-6h4v6"/>',
  chantier: '<path d="M3 20h18"/><path d="M5 20l4-12h6l4 12"/><path d="M8 13h8M10 8V4h4v4"/>',
  reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  base: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', retour: '<path d="M15 5l-7 7 7 7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', bas: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>',
  excel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 8l6 8M15 8l-6 8"/>', word: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 8l2 8 3-6 3 6 2-8"/>',
  zip: '<path d="M6 3h12v18H6z"/><path d="M12 3v2M12 7v2M12 11v2M11 15h2v3h-2z"/>', ia: '<path d="M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', fichier: '<path d="M6 3h9l4 4v14H6z"/>',
  entreprises: '<path d="M3 21V8l6-4v17M9 21h12V10l-6-3"/><path d="M13 12h4M13 16h4M5 11h2M5 15h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  lien: '<path d="M10 14l4-4M8 12l-2 2a3 3 0 004 4l2-2M16 12l2-2a3 3 0 00-4-4l-2 2"/>', sauve: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'
};
const ico = (n, c = "") => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICO[n] || ""}</svg>`;

/* ======================================================================= missions */
const MISSIONS = [
  ["avps", "AVPS", "Avant-projet sommaire", "DQE neuf ou rénovation"],
  ["avp", "AVP", "Avant-projet", "DQE détaillé, métré, descriptif"],
  ["pc", "PC / DP", "Permis de construire ou déclaration préalable", "PLU, PPRN, dossier, arrêté"],
  ["pro", "PRO-DCE", "Projet et consultation", "DQE, CCTP, DPGF, plans"],
  ["act", "ACT", "Contrats de travaux", "Consultations et contrats"],
  ["det", "DET", "Direction de l'exécution", "Suivi financier et chantier"]];
const STATUTS_M = {"": ["À faire", "p-gris"], cours: ["En cours", "p-bleu"], fait: ["Terminé", "p-vert"]};

/* ======================================================================= données locales + OneDrive */
const COLL = ["affaires", "articles", "surcharges", "entreprises", "pieces", "consultations", "operations", "suivis", "parametres"];
const CLE = {data: "moe_donnees", sale: "moe_a_envoyer", synchro: "moe_derniere_synchro", reglages: "moe_reglages", affaire: "moe_affaire", sc: "sc_reglages"};
let data = vide(), versionLocale = 0;
// après une synchronisation, les données reçues sont recopiées DANS les fiches déjà en mémoire (même objet, même id) :
// les écrans ouverts (métré, rapport photo, saisie en cours…) continuent d'écrire dans les bonnes fiches
const objetSimple = x => x && typeof x === "object" && !Array.isArray(x);
function recopierDans(ancien, neuf) {
  for (const k of Object.keys(ancien)) if (!(k in neuf)) delete ancien[k];
  for (const [k, v] of Object.entries(neuf)) {
    if (objetSimple(v) && objetSimple(ancien[k])) recopierDans(ancien[k], v);
    else if (Array.isArray(v) && Array.isArray(ancien[k]) && v.every(objetSimple) && v.length && v.every(x => "id" in x)) ancien[k] = fusionListe(ancien[k], v);
    else ancien[k] = v;
  }
  return ancien;
}
function fusionListe(ancienne, neuve) {
  const parId = new Map(ancienne.filter(objetSimple).map(x => [x.id, x]));
  return neuve.map(x => parId.has(x.id) ? recopierDans(parId.get(x.id), x) : x);
}
function remplacerData(neuf) {
  if (!objetSimple(data) || !objetSimple(neuf)) { data = neuf; return; }
  recopierDans(data, neuf);
}
function vide() { const d = {version: 1, supprimes: {}}; for (const c of COLL) d[c] = []; return d; }
function completer(d) { d = d || {}; for (const c of COLL) if (!Array.isArray(d[c])) d[c] = []; d.supprimes = d.supprimes || {}; return d; }
function lireLocal() { try { data = completer(JSON.parse(localStorage.getItem(CLE.data))); } catch (e) { data = vide(); } }
function ecrireLocal() { try { localStorage.setItem(CLE.data, JSON.stringify(data)); } catch (e) { toast("Mémoire de l'appareil pleine"); } }
const aEnvoyer = () => localStorage.getItem(CLE.sale) === "1";
function enregistrer(...fiches) {
  const h = horodatage();
  for (const f of fiches) if (f) f.modifie_le = h;
  versionLocale++; ecrireLocal(); localStorage.setItem(CLE.sale, "1"); afficherSynchro(); programmerSynchro(2000);
  if (typeof majAnnuaireSC === "function") majAnnuaireSC(true);
}
function supprimer(coll, id) {
  data[coll] = data[coll].filter(r => r.id !== id); data.supprimes[id] = horodatage();
  versionLocale++; ecrireLocal(); localStorage.setItem(CLE.sale, "1"); programmerSynchro(1500);
}
function fusionner(disque, moi) {
  disque = completer(disque);
  const supp = Object.assign({}, disque.supprimes || {});
  for (const [i, d] of Object.entries(moi.supprimes || {})) if (d > (supp[i] || "")) supp[i] = d;
  for (const cle of COLL) {
    const miens = new Map((moi[cle] || []).map(r => [r.id, r])), out = [], vus = new Set();
    for (const r of disque[cle] || []) {
      vus.add(r.id);
      const m = miens.get(r.id);
      if (m) out.push((r.modifie_le || "") > (m.modifie_le || "") ? r : m);
      else if (!(r.id in supp) || (r.modifie_le || "") > supp[r.id]) out.push(r);
    }
    for (const [i, m] of miens) if (!vus.has(i) && (!(i in supp) || (m.modifie_le || "") > supp[i])) out.push(m);
    moi[cle] = out.filter(r => !(r.id in supp && (r.modifie_le || "") <= supp[r.id]));
  }
  moi.supprimes = supp;
  return moi;
}
// réglages : ceux de SuiviChantiers (même adresse) + ceux du maître d'œuvre
const CFG = window.SC_CONFIG || {};
function reglagesSC() {
  let r = {}; try { r = JSON.parse(localStorage.getItem(CLE.sc)) || {}; } catch (e) {}
  return Object.assign({clientId: CFG.clientId || "", tenant: CFG.tenant || "organizations", dossier: CFG.dossier || "Documents/SuiviChantiers", cleClaude: "", modele: ""}, r);
}
function reglages() {
  let r = {}; try { r = JSON.parse(localStorage.getItem(CLE.reglages)) || {}; } catch (e) {}
  return Object.assign({dossier: "Documents/MaitreOeuvre", dossierDA: "Documents/DossierAdmin", derniere_sauvegarde: ""}, r);
}
const ecrireReglages = r => localStorage.setItem(CLE.reglages, JSON.stringify(r));

/* ---------------- connexion Microsoft (partagée avec SuiviChantiers) */
const PORTEE = ["Files.ReadWrite", "User.Read"];
const racineSC = () => location.origin + location.pathname.replace(/moe\/[^/]*$/, "");
let msalApp = null, compte = null;
async function initMsal() {
  const r = reglagesSC();
  if (!r.clientId || !window.msal) return false;
  msalApp = new msal.PublicClientApplication({
    auth: {clientId: r.clientId, authority: "https://login.microsoftonline.com/" + (r.tenant || "organizations"), redirectUri: racineSC()},
    cache: {cacheLocation: "localStorage"}});
  await msalApp.initialize();
  const rep = await msalApp.handleRedirectPromise().catch(e => { console.error(e); return null; });
  compte = (rep && rep.account) || msalApp.getAllAccounts()[0] || null;
  return true;
}
async function seConnecter() {
  if (!msalApp && !(await initMsal())) return toast("Identifiant d'application absent : ouvrez d'abord SuiviChantiers", 5000);
  await msalApp.loginRedirect({scopes: PORTEE, prompt: "select_account", redirectStartPage: location.href});
}
async function jeton() {
  if (!msalApp || !compte) throw new Error("non connecté");
  try { return (await msalApp.acquireTokenSilent({scopes: PORTEE, account: compte})).accessToken; }
  catch (e) {
    if (window.msal && e instanceof msal.InteractionRequiredAuthError) await msalApp.acquireTokenRedirect({scopes: PORTEE, account: compte, redirectStartPage: location.href});
    throw e;
  }
}
const cheminGraph = p => p.split("/").filter(Boolean).map(encodeURIComponent).join("/");
async function graph(methode, chemin, corps, entetes = {}) {
  const t = await jeton();
  return fetch("https://graph.microsoft.com/v1.0" + chemin, {method: methode, body: corps, headers: Object.assign({Authorization: "Bearer " + t}, entetes)});
}
const fichierBase = () => cheminGraph(reglages().dossier + "/maitre_oeuvre.json");

/* ---------------- synchronisation */
let synchroEnCours = false, minuterie = null, derniereErreur = "";
function programmerSynchro(ms = 1000) { clearTimeout(minuterie); minuterie = setTimeout(synchroniser, ms); }
async function synchroniser(manuel) {
  if (synchroEnCours) return;
  if ($("#feuille").classList.contains("ouverte") && !manuel) { programmerSynchro(5000); return; }
  if (!navigator.onLine) { derniereErreur = "hors ligne"; afficherSynchro(); return; }
  if (!compte) { afficherSynchro(); return; }
  synchroEnCours = true; afficherSynchro();
  try {
    for (let essai = 0; essai < 4; essai++) {
      const meta = await graph("GET", `/me/drive/root:/${fichierBase()}`);
      let distant = vide(), etag = null;
      if (meta.ok) {
        const m = await meta.json(); etag = m.eTag;
        distant = completer(await (await fetch(m["@microsoft.graph.downloadUrl"], {cache: "no-store"})).json());
      } else if (meta.status !== 404) throw new Error("OneDrive : erreur " + meta.status);
      if (etag && !aEnvoyer()) { remplacerData(distant); break; }
      const v0 = versionLocale;
      const fusion = fusionner(distant, JSON.parse(JSON.stringify(data)));
      const rep = await graph("PUT", `/me/drive/root:/${fichierBase()}:/content`, JSON.stringify(fusion),
        Object.assign({"Content-Type": "application/json"}, etag ? {"If-Match": etag} : {}));
      if (rep.status === 412) continue;
      if (!rep.ok) throw new Error("OneDrive : enregistrement refusé (" + rep.status + ")");
      if (versionLocale === v0) { remplacerData(fusion); localStorage.setItem(CLE.sale, "0"); }
      else { remplacerData(fusionner(fusion, data)); programmerSynchro(1500); }
      break;
    }
    ecrireLocal(); localStorage.setItem(CLE.synchro, horodatage()); derniereErreur = "";
    if (manuel) toast("Synchronisé avec OneDrive ✔");
    rafraichir();
    setTimeout(() => repriseAutoDA(), 800);
  } catch (e) {
    console.error(e); derniereErreur = e.message === "non connecté" ? "" : e.message;
    if (manuel && derniereErreur) toast(derniereErreur, 6000);
  } finally { synchroEnCours = false; afficherSynchro(); }
}
function afficherSynchro() {
  const e = $("#synchro"); if (!e) return;
  const d = localStorage.getItem(CLE.synchro);
  let t;
  if (!compte) t = `<span style="color:#f0a35e">○</span> non connecté`;
  else if (synchroEnCours) t = `<span class="attente" style="width:11px;height:11px;border-width:2px"></span> synchronisation…`;
  else if (derniereErreur) t = `<span style="color:#ff8a80">●</span> ${esc(court(derniereErreur, 40))}`;
  else if (aEnvoyer()) t = `<span style="color:#f0a35e">●</span> à envoyer`;
  else t = `<span style="color:#7bd88f">●</span> OneDrive ${d ? new Date(d).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"}) : ""}`;
  e.innerHTML = t; e.onclick = () => compte ? synchroniser(true) : seConnecter();
}

/* ---------------- fichiers dans OneDrive : MaitreOeuvre/<affaire>/<sous-dossier>/<fichier> */
const dossierAffaire = a => reglages().dossier + "/" + nomDossier(a.nom);
async function deposer(chemin, blob, avancement) {
  if (!compte) throw new Error("Connectez-vous à OneDrive pour enregistrer des fichiers");
  if (!navigator.onLine) throw new Error("Pas de réseau : fichier non enregistré");
  const p = cheminGraph(chemin);
  if (blob.size < 3.5e6) {
    const r = await graph("PUT", `/me/drive/root:/${p}:/content`, blob, {"Content-Type": blob.type || "application/octet-stream"});
    if (!r.ok) throw new Error("OneDrive : envoi refusé (" + r.status + ")");
    return r.json();
  }
  const s = await graph("POST", `/me/drive/root:/${p}:/createUploadSession`, JSON.stringify({item: {"@microsoft.graph.conflictBehavior": "replace"}}), {"Content-Type": "application/json"});
  if (!s.ok) throw new Error("OneDrive : envoi refusé (" + s.status + ")");
  const {uploadUrl} = await s.json(), T = 5 * 327680 * 2;
  let fin = null;
  for (let o = 0; o < blob.size; o += T) {
    const morceau = blob.slice(o, o + T);
    const r = await fetch(uploadUrl, {method: "PUT", body: morceau, headers: {"Content-Range": `bytes ${o}-${o + morceau.size - 1}/${blob.size}`}});
    if (!r.ok && r.status !== 202) throw new Error("OneDrive : envoi interrompu (" + r.status + ")");
    if (avancement) avancement(Math.min(1, (o + morceau.size) / blob.size));
    if (r.status === 200 || r.status === 201) fin = await r.json();
  }
  return fin;
}
async function lireFichier(chemin) {
  const r = await graph("GET", `/me/drive/root:/${cheminGraph(chemin)}:/content`);
  if (!r.ok) throw new Error("Fichier introuvable dans OneDrive : " + chemin.split("/").pop());
  return r.blob();
}
async function ouvrirFichier(chemin) {
  try {
    const r = await graph("GET", `/me/drive/root:/${cheminGraph(chemin)}`);
    if (!r.ok) throw new Error();
    const m = await r.json(); window.open(m.webUrl, "_blank");
  } catch (e) { toast("Impossible d'ouvrir le fichier (réseau ou connexion)"); }
}
// ajoute des fichiers à une liste d'une affaire : liste = [{nom, chemin, taille, date}]
async function ajouterFichiers(a, sousDossier, liste, accept = "") {
  const fs = await choisirFichiers({accept});
  if (!fs.length) return false;
  let n = 0;
  for (const f of fs) {
    const chemin = `${dossierAffaire(a)}/${sousDossier}/${f.name}`;
    try {
      toast(`Envoi de ${f.name}…`, 60000);
      await deposer(chemin, f, p => toast(`Envoi de ${f.name} : ${Math.round(p * 100)} %`, 60000));
      const ex = liste.findIndex(x => x.chemin === chemin);
      const fiche = {nom: f.name, chemin, taille: f.size, date: aujourdhui()};
      if (ex >= 0) liste[ex] = fiche; else liste.push(fiche);
      n++;
    } catch (e) { toast(e.message, 6000); break; }
  }
  if (n) { enregistrer(a); toast(`${n} fichier(s) enregistré(s) dans OneDrive`); }
  return n > 0;
}
function listeFichiersHtml(liste, attr) {
  return liste.length ? liste.map((f, i) => `<div class="ligne"><span>${ico("fichier")}</span><div class="corps"><a href="#" data-ouvrir="${esc(f.chemin)}">${esc(f.nom)}</a>
    <div class="sous">${f.taille ? Math.round(f.taille / 1024) + " Ko · " : ""}${fr(f.date)}</div></div><button class="btn sec petit" data-${attr}="${i}" title="Retirer de la liste">${ico("x")}</button></div>`).join("")
    : `<div class="vide">Aucun fichier.</div>`;
}
function brancherFichiers(a, liste, attr, apres) {
  tous("[data-ouvrir]", e => e.onclick = ev => { ev.preventDefault(); ouvrirFichier(e.dataset.ouvrir); });
  tous(`[data-${attr}]`, e => e.onclick = () => {
    if (!confirm("Retirer ce fichier de la liste ? (il reste dans OneDrive)")) return;
    liste.splice(+e.dataset[attr.replace(/-([a-z])/g, (m, c) => c.toUpperCase())], 1); enregistrer(a); apres();
  });
}

/* ======================================================================= affaires */
const affaire = id => data.affaires.find(a => a.id === id);
const affaireCourante = () => affaire(localStorage.getItem(CLE.affaire)) || null;
function choisirAffaire(id) { localStorage.setItem(CLE.affaire, id || ""); }
const estReno = a => a && a.type === "renovation";
const tauxTVA = a => estReno(a) ? 0.021 : 0.085;
function nouvelleAffaire() {
  return {id: nouvelId(), nom: "", type: "neuf", client: {nom: "", adresse: "", cp_ville: "", tel: "", email: ""},
    adresse_projet: "", commune: "", cadastre: "", surface_terrain: "", chantier_id: "", statuts: {}, cree_le: aujourdhui(),
    avps: null, avp: null, pc: null, pro: null, act: null};
}
const statutMission = (a, m) => STATUTS_M[(a.statuts || {})[m] || ""];
// PC ou DP (déclaration préalable)
const LIB_AUTO = {PC: "Permis de construire", DP: "Déclaration préalable"};
const autorisation = a => ((a && a.pc) || {}).autorisation === "DP" ? "DP" : "PC";
// classement : « dossier » tant que l'affaire ne dépasse pas l'AVP, « chantier » dès que la mission PC / DP démarre
const CLASSES_A = {chantier: ["Chantier", "p-vert"], dossier: ["Dossier", "p-bleu"], archive: ["Archivé", "p-gris"]};
function classeAuto(a) {
  const st = a.statuts || {}, pc = a.pc || {}, v = pc.valide || {};
  if (["pc", "pro", "act", "det"].some(m => st[m])) return "chantier";
  if ((pc.plu || []).length || (pc.pprn || []).length || (pc.dossier || []).length || pc.analyse || v.numero || (v.fichiers || []).length) return "chantier";
  if (a.pro && Object.values(a.pro.sel || {}).some(s => s.on)) return "chantier";
  if (a.chantier_id) return "chantier";
  if (typeof consultationsDe === "function" && (consultationsDe(a).length || operationsDe(a).length)) return "chantier";
  return "dossier";
}
const classeAffaire = a => CLASSES_A[a.classement] ? a.classement : classeAuto(a);

/* ======================================================================= interface */
let route = [], edition = false, dernierHash = "";
function allerA(h) { if (location.hash === h) rendre(); else location.hash = h; }
function entete(titre, fil = "", actions = "") {
  $("#titre").textContent = titre; document.title = titre + " · Maître d'œuvre";
  $("#fil").innerHTML = fil; $("#actions").innerHTML = actions;
}
function vue(html) {
  $("#vue").innerHTML = html;
  if (location.hash !== dernierHash) { window.scrollTo(0, 0); dernierHash = location.hash; }
}
function ouvrirFeuille(html, large = false) {
  $("#feuilleContenu").innerHTML = html; $("#feuilleContenu").classList.toggle("large", large); $("#feuille").classList.add("ouverte");
  $("#feuille").onclick = e => { if (e.target.id === "feuille") fermerFeuille(); };
}
function fermerFeuille(sansRendu) { $("#feuille").classList.remove("ouverte"); if (!sansRendu) rendre(); }
function rafraichir() {
  if ($("#feuille").classList.contains("ouverte") || edition) return;
  if (["chantier", "suivi"].includes(route[0])) return;   // suivi de chantier affiché : ne pas le recharger
  const a = document.activeElement;
  if (a && $("#vue").contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  rendre();
}
// sélecteur d'affaire : présent sur toutes les fenêtres
function selecteurAffaire(page) {
  const a = affaireCourante();
  const liste = [...data.affaires].sort((x, y) => (x.nom || "").localeCompare(y.nom || ""));
  const opt = x => `<option value="${x.id}" ${a && a.id === x.id ? "selected" : ""}>${esc(x.nom || "(sans nom)")}${x.commune ? " — " + esc(x.commune) : ""}</option>`;
  const groupe = (k, titre) => { const l = liste.filter(x => classeAffaire(x) === k && (k !== "archive" || (a && a.id === x.id))); return l.length ? `<optgroup label="${titre}">${l.map(opt).join("")}</optgroup>` : ""; };
  return `<div class="filtre-affaire"><label for="selAff">Affaire</label>
    <select id="selAff"><option value="">— choisir une affaire —</option>${groupe("chantier", "Chantiers")}${groupe("dossier", "Dossiers")}${groupe("archive", "Archives")}</select>
    ${a ? `<span class="pastille ${CLASSES_A[classeAffaire(a)][1]}">${CLASSES_A[classeAffaire(a)][0]}</span><span class="pastille ${estReno(a) ? "p-orange" : "p-bleu"}">${estReno(a) ? "Rénovation · TVA 2,10 %" : "Neuf · TVA 8,50 %"}</span>` : ""}</div>`;
}
function brancherSelecteur(page) {
  lier("#selAff", () => { choisirAffaire($("#selAff").value); allerA("#/" + (page || "")); }, "onchange");
}
function rendreMenu() {
  const a = affaireCourante(), [p] = route;
  $("#navGlobale").innerHTML = `<a href="#/" class="${!p ? "actif" : ""}">${ico("accueil")} Accueil</a>
    <a href="#/affaires" class="${p === "affaires" ? "actif" : ""}">${ico("affaires")} Affaires</a>
    <a href="#/suivi" class="${p === "suivi" ? "actif" : ""}">${ico("mail")} Relances et chantiers</a>`;
  $("#navMissions").innerHTML = `<div class="menu-titre">Missions</div>${a ? `<div class="menu-chantier"><b>${esc(a.nom)}</b><span>${estReno(a) ? "Rénovation" : "Neuf"}${a.commune ? " · " + esc(a.commune) : ""}</span></div>` : ""}
    <nav>${MISSIONS.map(([k, t, l]) => `<a href="#/${k}" class="${p === k ? "actif" : ""}">${ico(k)} <span><b>${t}</b> <small>${esc(l)}</small></span></a>`).join("")}
    <a href="#/chantier" class="${p === "chantier" ? "actif" : ""}">${ico("chantier")} <span><b>Chantier</b> <small>Relances, interventions, planning, CR</small></span></a></nav>
    <div class="menu-titre">Outils</div><nav><a href="#/entreprises" class="${p === "entreprises" || p === "entreprise" ? "actif" : ""}">${ico("entreprises")} Entreprises${nbAlertesEnt() ? ` <span class="pastille p-rouge" style="margin-left:auto">${nbAlertesEnt()}</span>` : ""}</a>
    <a href="#/base" class="${p === "base" ? "actif" : ""}">${ico("base")} Base d'articles</a>
</nav>`;
}
function rendre() {
  route = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  document.body.classList.remove("menu-ouvert");
  edition = false;
  rendreMenu();
  const [p, q] = route;
  const vues = {entreprises: vueEntreprises, affaires: vueAffaires, reglages: vueReglages, base: vueBase, avps: vueAVPS, avp: () => vueDQE("avp"), pro: () => vueDQE("pro"), pc: vuePC, act: vueACT, det: vueDET, chantier: vueChantier, suivi: vueSuivi};
  if (p === "affaire") return vueFicheAffaire(q);
  if (p === "entreprise") return vueFicheEntreprise(q);
  (vues[p] || vueAccueil)();
}
// garde commune des fenêtres de mission : affaire choisie obligatoire
function exigerAffaire(page, titre) {
  const a = affaireCourante();
  if (a) return a;
  entete(titre, `<a href="#/">Accueil</a> › ${esc(titre)}`);
  vue(selecteurAffaire(page) + `<div class="carte pad"><div class="vide">Choisissez une affaire ci-dessus, ou <a href="#/affaire/nouvelle">créez une nouvelle affaire</a>.</div></div>`);
  brancherSelecteur(page);
  return null;
}

/* ---------------- accueil */
function resumeMission(a, m) {
  try {
    if (m === "avps" && a.avps) { const r = AVPS.calculer(JSON.parse(JSON.stringify(a.avps)), estReno(a), prixPersoAVPS()); return r.totaux.ht ? `${euros(r.totaux.ht)} HT` : ""; }
    if ((m === "avp" || m === "pro") && a[m]) { const t = totauxDQE(a, m); return t.ht ? `${euros(t.ht)} HT · ${t.nbArticles} articles` : ""; }
    if (m === "pc" && a.pc) return a.pc.valide && a.pc.valide.numero ? `${autorisation(a)} n° ${a.pc.valide.numero}${a.pc.valide.date ? " du " + fr(a.pc.valide.date) : ""}` : (a.pc.analyse ? "Analyse PLU / PPRN faite" : a.pc.autorisation === "DP" ? "Déclaration préalable" : "");
    if (m === "pro" && a.pro && a.pro.export_le) return "DCE exporté le " + fr(a.pro.export_le);
    if (m === "act") { const ms = operationsDe(a).flatMap(o => o.marches), sg = ms.filter(x => x.etat === "signe").length;
      if (ms.length) return `${ms.length} marché${ms.length > 1 ? "s" : ""} · ${sg} signé${sg > 1 ? "s" : ""}${somme(ms.map(x => x.ht)) ? " · " + euros(somme(ms.map(x => x.ht))) + " HT" : ""}`;
      if (consultationsDe(a).length) return "Consultation en cours"; }
    if (m === "det") { const s = suivisDe(a)[0], c = chantiersSC().find(c => c.id === a.chantier_id);
      if (s && s.lignes.length) { const g = totauxSF(s).general; return `Situations ${euros(g.total)} / ${euros(g.marche)} TTC${g.avancement !== null ? " (" + Math.round(g.avancement * 100) + " %)" : ""}`; }
      return c ? "Chantier : " + c.nom : ""; }
  } catch (e) { console.warn(e); }
  return "";
}
function vueAccueil() {
  entete("Accueil", "Maître d'œuvre · SERVIBAT CARAÏBES", `<a class="btn" href="#/affaire/nouvelle">${ico("plus")}<span class="txt-l">Nouvelle affaire</span></a>`);
  const a = affaireCourante();
  let h = selecteurAffaire("");
  if (!data.affaires.length) h += `<div class="carte pad"><div class="vide">Aucune affaire pour l'instant. <a href="#/affaire/nouvelle">Créer la première affaire</a>.</div></div>`;
  if (a) {
    h += `<div class="carte pad fiche-aff"><div><div class="sous">Maître d'ouvrage</div><b>${esc(a.client.nom || "—")}</b><div class="sous">${esc([a.adresse_projet, a.commune].filter(Boolean).join(", "))}</div></div>
      <a class="btn sec petit" href="#/affaire/${a.id}">${ico("edit")} Fiche de l'affaire</a></div>`;
    h += `<div class="missions">${MISSIONS.map(([k, t, l, s]) => { const st = statutMission(a, k), r = resumeMission(a, k);
      return `<a class="mission" href="#/${k}"><div class="m-tete">${ico(k, "g")}<span class="pastille ${st[1]}">${st[0]}</span></div>
        <b>${t}</b><div class="m-lib">${esc(l)}</div><div class="sous">${esc(r || s)}</div></a>`; }).join("")}</div>`;
    const rs = resumeSuivi(a.chantier_id);
    h += `<h2>${ico("chantier")} Chantier</h2><a class="carte pad fiche-aff lien-carte" href="#/chantier">${rs ? `<div><b>${esc(rs.c.nom)}</b><div class="sous">${esc(rs.c.statut || "")}</div></div>
      <div class="m-pastilles"><span class="pastille ${rs.dues ? "p-orange" : "p-gris"}">${rs.dues} à relancer</span><span class="pastille p-bleu">${rs.points} note${rs.points > 1 ? "s" : ""} à faire</span>
      <span class="pastille ${rs.interventions ? "p-vert" : "p-gris"}">${rs.interventions} intervention${rs.interventions > 1 ? "s" : ""} en cours / à venir</span></div>`
      : `<div class="sous">Pas encore de fiche de suivi : relances, interventions, planning et comptes-rendus.</div><span class="btn sec petit">Ouvrir</span>`}</a>`;
  } else if (data.affaires.length) h += `<div class="carte pad"><div class="vide">Choisissez une affaire pour voir ses missions.</div></div>`;
  const r = reglages(), j = r.derniere_sauvegarde ? Math.floor((Date.now() - new Date(r.derniere_sauvegarde)) / 864e5) : null;
  h += `<div class="sous" style="margin-top:18px">${ico("sauve")} Sauvegarde ZIP : ${j === null ? "jamais faite depuis cet appareil" : j === 0 ? "faite aujourd'hui" : "dernière il y a " + j + " jour(s)"} · <a href="#" id="sauveMaint">faire une sauvegarde maintenant</a></div>`;
  vue(h);
  brancherSelecteur("");
  lier("#sauveMaint", ev => { ev.preventDefault(); sauvegardeZip(); });
}

/* ---------------- liste et fiche des affaires */
let ongletAff = "chantier", chercheAff = "";
function classerAffaire(a, k) {
  if (k === "auto") delete a.classement; else a.classement = k;
  enregistrer(a);
  if (k === "archive" && affaireCourante() === a) choisirAffaire("");
}
function supprimerAffaire(a) {
  const nc = consultationsDe(a).length, no = operationsDe(a).length, ns = suivisDe(a).length;
  const lie = nc + no + ns ? `\n\nSes ${[nc ? nc + " consultation(s)" : "", no ? no + " opération(s) de contrats" : "", ns ? ns + " suivi(s) financier(s)" : ""].filter(Boolean).join(", ")} sont conservées.` : "";
  if (!confirm(`Supprimer définitivement l'affaire « ${a.nom} » ?\nLes fichiers restent dans OneDrive.${lie}\n\nPour la garder sans l'avoir sous les yeux, utilisez plutôt « Archiver ».`)) return false;
  const courante = localStorage.getItem(CLE.affaire) === a.id; supprimer("affaires", a.id); if (courante) choisirAffaire("");
  return true;
}
function vueAffaires() {
  entete("Affaires", `<a href="#/">Accueil</a> › Affaires`, `<a class="btn" href="#/affaire/nouvelle">${ico("plus")}<span class="txt-l">Nouvelle affaire</span></a>`);
  const n = k => data.affaires.filter(a => classeAffaire(a) === k).length;
  const q = sansAccent(chercheAff.toLowerCase());
  let liste = data.affaires.filter(a => ongletAff === "toutes" ? classeAffaire(a) !== "archive" : classeAffaire(a) === ongletAff);
  if (q) liste = data.affaires.filter(a => sansAccent([a.nom, a.client.nom, a.commune].join(" ").toLowerCase()).includes(q));
  liste.sort((x, y) => (y.modifie_le || "").localeCompare(x.modifie_le || ""));
  const choixClasse = a => `<select class="mini" data-classe="${a.id}" title="Classer l'affaire" style="width:auto">
    <option value="auto" ${!a.classement ? "selected" : ""}>Auto (${CLASSES_A[classeAuto(a)][0].toLowerCase()})</option>
    ${Object.entries(CLASSES_A).map(([k, [t]]) => `<option value="${k}" ${a.classement === k ? "selected" : ""}>${k === "archive" ? "Archives" : t}</option>`).join("")}</select>`;
  vue(`<div class="info">Une affaire reste un <b>dossier</b> tant qu'elle ne dépasse pas l'AVP ; elle devient un <b>chantier</b> dès que la mission PC / DP démarre. Vous pouvez aussi la classer vous-même, l'archiver ou la supprimer.</div>
    <div class="barre-outils"><div class="seg">${[["chantier", "Chantiers"], ["dossier", "Dossiers"], ["archive", "Archives"], ["toutes", "Toutes"]].map(([k, t]) =>
      `<button data-ongaff="${k}" class="${ongletAff === k && !q ? "on" : ""}">${t}${k !== "toutes" ? ` (${n(k)})` : ""}</button>`).join("")}</div>
      <input id="chAff" placeholder="Rechercher une affaire…" value="${esc(chercheAff)}"></div>
    <div class="carte">${liste.map(a => `<div class="ligne" data-aff="${a.id}"><div class="corps"><div class="titre">${esc(a.nom)}</div>
    <div class="sous">${esc([a.client.nom, a.commune].filter(Boolean).join(" · "))}</div></div>
    <div class="m-pastilles">${MISSIONS.map(([k, t]) => `<span class="pastille ${statutMission(a, k)[1]}" title="${t} : ${statutMission(a, k)[0]}">${k === "pc" ? autorisation(a) : t}</span>`).join("")}</div>
    <span class="pastille ${CLASSES_A[classeAffaire(a)][1]}">${CLASSES_A[classeAffaire(a)][0]}</span>
    <span class="pastille ${estReno(a) ? "p-orange" : "p-bleu"}">${estReno(a) ? "Rénovation" : "Neuf"}</span>
    <span class="actions-aff">${choixClasse(a)}<button class="btn sec petit" data-supaff="${a.id}" title="Supprimer l'affaire">${ico("x")}</button></span></div>`).join("")
      || `<div class="vide">${q ? "Aucune affaire trouvée." : ongletAff === "archive" ? "Aucune affaire archivée." : "Aucune affaire ici."}</div>`}</div>`);
  tous("[data-ongaff]", b => b.onclick = () => { ongletAff = b.dataset.ongaff; chercheAff = ""; vueAffaires(); });
  lier("#chAff", () => { chercheAff = $("#chAff").value; clearTimeout(vueAffaires.t); vueAffaires.t = setTimeout(() => { vueAffaires(); const c = $("#chAff"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 300); }, "oninput");
  tous(".actions-aff", e => e.onclick = ev => ev.stopPropagation());
  tous("[data-classe]", e => e.onchange = () => { const a = affaire(e.dataset.classe); classerAffaire(a, e.value); toast(`« ${a.nom} » : ${e.value === "auto" ? "classement automatique" : e.value === "archive" ? "archivée" : "classée en " + CLASSES_A[e.value][0].toLowerCase()}`); vueAffaires(); });
  tous("[data-supaff]", e => e.onclick = () => { if (supprimerAffaire(affaire(e.dataset.supaff))) vueAffaires(); });
  tous("[data-aff]", e => e.onclick = () => { choisirAffaire(e.dataset.aff); allerA("#/"); });
}
function vueFicheAffaire(id) {
  const nouv = id === "nouvelle", a = nouv ? nouvelleAffaire() : affaire(id);
  if (!a) return allerA("#/affaires");
  entete(nouv ? "Nouvelle affaire" : a.nom, `<a href="#/">Accueil</a> › <a href="#/affaires">Affaires</a> › ${nouv ? "Nouvelle" : esc(a.nom)}`);
  const c = a.client;
  vue(`<div class="carte pad"><div class="grille2"><div><label>Nom de l'affaire</label><input id="fNom" value="${esc(a.nom)}" placeholder="ex. Villa DUPONT - Le Lamentin"></div>
    <div><label>Type de dossier</label><div class="seg large" id="fType"><button data-t="neuf" class="${a.type !== "renovation" ? "on" : ""}">Neuf · TVA 8,50 %</button><button data-t="renovation" class="${a.type === "renovation" ? "on" : ""}">Rénovation · TVA 2,10 %</button></div></div></div>
    <h2>Maître d'ouvrage</h2><div class="grille2"><div><label>Nom / société</label><input id="fCli" value="${esc(c.nom)}"></div><div><label>Téléphone</label><input id="fTel" type="tel" value="${esc(c.tel)}"></div>
    <div><label>Adresse</label><input id="fAdr" value="${esc(c.adresse)}"></div><div><label>Code postal et ville</label><input id="fCp" value="${esc(c.cp_ville)}"></div>
    <div><label>E-mail</label><input id="fMail" type="email" value="${esc(c.email)}"></div></div>
    <h2>Terrain et projet</h2><div class="grille2"><div><label>Adresse du projet</label><input id="fAdrP" value="${esc(a.adresse_projet)}"></div><div><label>Commune</label><input id="fCom" value="${esc(a.commune)}" placeholder="ex. Le Lamentin"></div>
    <div><label>Références cadastrales</label><input id="fCad" value="${esc(a.cadastre)}" placeholder="ex. section AB n° 123"></div><div><label>Surface du terrain (m²)</label><input id="fSurf" inputmode="decimal" value="${esc(a.surface_terrain)}"></div></div>
    ${nouv ? "" : `<h2>Classement</h2><div class="seg large" id="fClasse"><button data-k="auto" class="${!a.classement ? "on" : ""}">Automatique (${CLASSES_A[classeAuto(a)][0].toLowerCase()})</button>${Object.entries(CLASSES_A).map(([k, [t]]) => `<button data-k="${k}" class="${a.classement === k ? "on" : ""}">${k === "archive" ? "Archivée" : t}</button>`).join("")}</div>`}
    <div class="btns"><button class="btn" id="ok">Enregistrer</button>${nouv ? "" : `<button class="btn danger" id="sup">Supprimer l'affaire</button>`}<a class="btn sec" href="#/">Annuler</a></div></div>`);
  tous("#fClasse button", b => b.onclick = () => { classerAffaire(a, b.dataset.k); tous("#fClasse button", x => x.classList.toggle("on", x === b)); toast("Classement enregistré"); });
  let type = a.type;
  tous("#fType button", b => b.onclick = () => { type = b.dataset.t; tous("#fType button", x => x.classList.toggle("on", x === b)); });
  $("#ok").onclick = () => {
    const nom = $("#fNom").value.trim();
    if (!nom) return toast("Indiquez le nom de l'affaire");
    Object.assign(a, {nom, type, adresse_projet: $("#fAdrP").value.trim(), commune: $("#fCom").value.trim(), cadastre: $("#fCad").value.trim(), surface_terrain: $("#fSurf").value.trim()});
    Object.assign(a.client, {nom: $("#fCli").value.trim(), tel: $("#fTel").value.trim(), adresse: $("#fAdr").value.trim(), cp_ville: $("#fCp").value.trim(), email: $("#fMail").value.trim()});
    if (nouv) data.affaires.push(a);
    enregistrer(a); choisirAffaire(a.id); allerA("#/");
  };
  lier("#sup", () => { if (supprimerAffaire(a)) allerA("#/affaires"); });
}
// statut d'une mission (dans l'en-tête de chaque fenêtre)
function boutonStatut(a, m) {
  const s = (a.statuts || {})[m] || "";
  return `<div class="seg" id="segStatut">${Object.entries(STATUTS_M).map(([k, [t]]) => `<button data-s="${k}" class="${s === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
}
function brancherStatut(a, m) {
  tous("#segStatut button", b => b.onclick = () => { a.statuts = a.statuts || {}; a.statuts[m] = b.dataset.s; enregistrer(a); tous("#segStatut button", x => x.classList.toggle("on", x === b)); });
}

/* ---------------- réglages */
function vueReglages() {
  const r = reglages(), s = reglagesSC();
  entete("Réglages", `<a href="#/">Accueil</a> › Réglages`);
  vue(`<div class="carte pad"><h3 style="margin-top:0">OneDrive</h3>
    <div class="info">${compte ? `Connecté : <b>${esc(compte.username)}</b>` : "Non connecté."} La connexion est celle de SuiviChantiers.</div>
    ${compte ? "" : `<button class="btn" id="cnx">Se connecter avec Microsoft</button>`}
    <label>Dossier du maître d'œuvre dans OneDrive</label><input id="rDos" value="${esc(r.dossier)}">
    <div class="sous">Le fichier maitre_oeuvre.json et un dossier par affaire (plans, PLU, DCE…) y sont rangés.</div>
    <label>Dossier des pièces des entreprises, consultations et contrats dans OneDrive</label><input id="rDosDA" value="${esc(r.dossierDA)}">
    <div class="sous">Les fichiers des entreprises, des consultations et des contrats restent rangés comme avant, dans ce dossier.</div>
    <div class="btns"><button class="btn sec" id="repriseDA">Reprendre les données de l'ancien DossierAdmin</button></div>
    <div class="sous">DossierAdmin est archivé : tout se fait maintenant ici. Ce bouton relit une dernière fois son fichier base.json (seulement ce qu'il a changé depuis la dernière reprise).</div>
    <h3>Claude (analyse du PLU, descriptifs)</h3>
    <label>Clé API Claude</label><input id="rCle" type="password" value="${esc(s.cleClaude)}" placeholder="sk-ant-…" autocomplete="off">
    <div class="sous">La même clé que dans SuiviChantiers (Réglages).</div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button></div></div>`);
  lier("#cnx", seConnecter);
  lier("#repriseDA", async () => {
    if (!compte) return toast("Connectez-vous d'abord à OneDrive");
    try {
      toast("Lecture de DossierAdmin…", 30000);
      const b = JSON.parse(await (await lireFichier(dossierDA() + "/base.json")).text());
      const bilan = importerDossierAdmin(b, data, horodatage(), chantiersSC());
      enregistrer();
      toast(`DossierAdmin repris : ${bilan.ajoutes} ajout(s), ${bilan.maj} mise(s) à jour, ${bilan.gardes} fiche(s) modifiée(s) ici conservée(s)`, 7000);
    } catch (e) { toast("Reprise impossible : " + e.message, 7000); }
  });
  $("#ok").onclick = () => {
    const r2 = reglages(); r2.dossier = $("#rDos").value.trim().replace(/^\/+|\/+$/g, "") || "Documents/MaitreOeuvre";
    r2.dossierDA = $("#rDosDA").value.trim().replace(/^\/+|\/+$/g, "") || "Documents/DossierAdmin"; ecrireReglages(r2);
    const s2 = Object.assign(reglagesSC(), {cleClaude: $("#rCle").value.trim()}); localStorage.setItem(CLE.sc, JSON.stringify(s2));
    toast("Réglages enregistrés"); programmerSynchro(200);
  };
}

/* ---------------- Claude */
async function appelClaude(contenu, maxTokens = 8000) {
  const cle = reglagesSC().cleClaude;
  if (!cle) throw new Error("Indiquez la clé API Claude dans les Réglages");
  if (!navigator.onLine) throw new Error("Pas de réseau");
  const rep = await fetch("https://api.anthropic.com/v1/messages", {method: "POST", headers: {"x-api-key": cle, "anthropic-version": "2023-06-01",
    "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true"},
    body: JSON.stringify({model: reglagesSC().modele || "claude-sonnet-5-5", max_tokens: maxTokens, messages: [{role: "user", content: contenu}]})});
  const j = await rep.json().catch(() => ({}));
  if (!rep.ok) {
    const d = (j.error || {}).message || "";
    if (rep.status === 401) throw new Error("Clé API Claude refusée : vérifiez-la dans les Réglages.");
    if (/credit/i.test(d)) throw new Error("Le compte Anthropic n'a plus de crédit.");
    throw new Error("Erreur du service Claude (" + rep.status + ") " + d);
  }
  return (j.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
}
/* ---------------- dictée au micro + reformulation par Claude, sous une zone de texte */
// barre d'outils : à placer au-dessus du textarea ; brancherOutilsTexte(id, apresChangement, consigne) l'active
const outilsTexte = id => `<div class="btns" style="margin:4px 0 6px"><button class="btn sec petit" id="dic_${id}" title="Dicter au micro (le texte s'ajoute à la fin)">🎤 Dicter</button>
  <button class="btn sec petit" id="ref_${id}" title="Claude réécrit le texte dans un style professionnel, sans rien inventer">✨ Reformuler avec Claude</button>
  <button class="btn sec petit" id="ann_${id}" style="display:none">↶ Revenir au texte d'avant</button><span class="sous" id="et_${id}" style="align-self:center"></span></div>`;
let dicteeEnCours = null;
function brancherOutilsTexte(id, apres, consigne) {
  const zone = $("#" + id), bDic = $("#dic_" + id), bRef = $("#ref_" + id), bAnn = $("#ann_" + id), etat = $("#et_" + id);
  if (!zone || !bDic) return;
  let avant = null;
  const changer = v => { zone.value = v; apres(v); };
  // dictée : on allume d'abord le micro (autorisation demandée par le navigateur), puis la reconnaissance vocale
  const ERR_DICTEE = {"not-allowed": "Micro refusé : cliquez sur le cadenas à gauche de l'adresse et autorisez le micro pour ce site.",
    "service-not-allowed": "La dictée est bloquée dans ce navigateur (appli installée). Ouvrez l'appli dans Edge ou Chrome, ou utilisez Windows + H.",
    "audio-capture": "Aucun micro trouvé : branchez ou activez un micro.",
    "network": "Le service de dictée du navigateur ne répond pas. Essayez dans Microsoft Edge, ou utilisez Windows + H (PC) / le micro du clavier (iPhone)."};
  let flux = null;
  const couperMicro = () => { if (flux) { flux.getTracks().forEach(t => t.stop()); flux = null; } };
  bDic.onclick = async () => {
    if (dicteeEnCours) { dicteeEnCours.stop(); return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { etat.textContent = "Dictée non disponible dans ce navigateur : utilisez Edge ou Chrome, ou Windows + H (PC) / le micro du clavier (iPhone)."; return; }
    etat.textContent = "Allumage du micro…";
    try { flux = await navigator.mediaDevices.getUserMedia({audio: true}); }
    catch (e) { etat.textContent = /NotFound/.test(e.name) ? ERR_DICTEE["audio-capture"] : ERR_DICTEE["not-allowed"]; return; }
    const rec = new R(); rec.lang = "fr-FR"; rec.continuous = true; rec.interimResults = true;
    const base = zone.value.replace(/\s+$/, ""); let fini = "", erreur = "";
    rec.onstart = () => { etat.textContent = "🎙 Micro allumé : parlez… (« virgule », « point », « à la ligne »)"; };
    rec.onresult = ev => {
      if (!zone.isConnected) return rec.stop();          // écran changé : on arrête la dictée
      let prov = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) fini += (fini ? " " : "") + t.trim(); else prov += t;
      }
      const ajout = (fini + (prov ? " " + prov : "")).trim();
      changer(base + (base && ajout ? (base.endsWith("\n") ? "" : " ") : "") + ajout);
      zone.scrollTop = zone.scrollHeight;
    };
    rec.onerror = ev => { if (ev.error !== "no-speech" && ev.error !== "aborted") erreur = ERR_DICTEE[ev.error] || "Dictée interrompue (" + ev.error + ")."; };
    rec.onend = () => { dicteeEnCours = null; couperMicro(); bDic.textContent = "🎤 Dicter"; bDic.classList.remove("rouge-fond"); etat.textContent = erreur; };
    try { rec.start(); } catch (e) { couperMicro(); etat.textContent = "Dictée impossible : " + e.message; return; }
    dicteeEnCours = rec; bDic.textContent = "⏹ Arrêter la dictée"; bDic.classList.add("rouge-fond");
  };
  bRef.onclick = async () => {
    const t = zone.value.trim();
    if (!t) return toast("Écrivez ou dictez d'abord le texte");
    if (dicteeEnCours) dicteeEnCours.stop();
    bRef.disabled = true; etat.textContent = "Claude reformule…";
    try {
      const r = await appelClaude([{type: "text", text: `${consigne || "Reformule ce texte de maître d'œuvre dans un style professionnel."}
Règles : français correct et professionnel, phrases claires, paragraphes courts ; garde TOUS les faits, chiffres, noms et constats ; n'invente rien et n'ajoute aucune information ; corrige les fautes et les tournures orales de la dictée (« virgule », « point », « à la ligne » dits à voix haute = ponctuation ou retour à la ligne). Réponds uniquement par le texte reformulé, en texte simple sans markdown, sans titre ni commentaire.

Texte :
${t}`}], 3000);
      if (r) { avant = zone.value; changer(r); bAnn.style.display = ""; toast("Texte reformulé : relisez-le"); }
    } catch (e) { toast(e.message, 6000); }
    bRef.disabled = false; etat.textContent = "";
  };
  bAnn.onclick = () => { if (avant === null) return; changer(avant); avant = null; bAnn.style.display = "none"; };
}
// mise en forme simple d'un texte markdown (titres, listes, gras)
function markdown(t) {
  const lignes = esc(t).split("\n"), out = []; let liste = false;
  for (const l of lignes) {
    const m = l.match(/^(#{1,4})\s+(.*)$/), li = l.match(/^\s*[-*•]\s+(.*)$/);
    if (!li && liste) { out.push("</ul>"); liste = false; }
    if (m) out.push(`<h${Math.min(4, m[1].length + 2)}>${m[2]}</h${Math.min(4, m[1].length + 2)}>`);
    else if (li) { if (!liste) { out.push("<ul>"); liste = true; } out.push(`<li>${li[1]}</li>`); }
    else if (l.trim().startsWith("|")) out.push(`<div class="md-table">${l}</div>`);
    else if (l.trim()) out.push(`<p>${l}</p>`);
  }
  if (liste) out.push("</ul>");
  return out.join("").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

/* ---------------- sauvegarde ZIP (données de l'application + SuiviChantiers) */
async function sauvegardeZip() {
  try {
    const z = new JSZip(), d = new Date(), date = isoJour(d);
    z.file("maitre_oeuvre.json", JSON.stringify(data, null, 1));
    const sc = localStorage.getItem("sc_donnees");
    if (sc) z.file("suivichantiers.json", sc);
    z.file("LISEZ-MOI.txt", `Sauvegarde Maître d'œuvre du ${fr(date)}\r\nmaitre_oeuvre.json : affaires, DQE, métrés, analyses, entreprises, consultations, contrats, suivi financier\r\nsuivichantiers.json : chantiers (copie de l'appareil)\r\nLes fichiers (plans, PLU, DCE) restent dans OneDrive > ${reglages().dossier}.\r\n`);
    const b = await z.generateAsync({type: "blob", compression: "DEFLATE"});
    telecharger(b, `Sauvegarde Maitre oeuvre ${date}.zip`);
    const r = reglages(); r.derniere_sauvegarde = d.toISOString(); ecrireReglages(r);
    toast("Sauvegarde téléchargée dans « Téléchargements »");
    if (route[0] === "" || !route[0]) rendre();
  } catch (e) { toast("Sauvegarde : " + e.message, 6000); }
}
// une fois par semaine, à l'ouverture
function sauvegardeHebdo() {
  const r = reglages();
  if (!data.affaires.length) return;
  if (!r.derniere_sauvegarde || Date.now() - new Date(r.derniere_sauvegarde) > 7 * 864e5) setTimeout(sauvegardeZip, 4000);
}

/* ---------------- SuiviChantiers (même adresse : on lit ses données sur l'appareil) */
function chantiersSC() { try { return (JSON.parse(localStorage.getItem("sc_donnees")) || {}).chantiers || []; } catch (e) { return []; } }
