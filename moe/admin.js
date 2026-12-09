// Maître d'œuvre — partie « DossierAdmin » : entreprises, pièces administratives, consultations, contrats, suivi financier
"use strict";
/* ======================================================================= pièces administratives */
const TYPES_P = {
  kbis: {nom: "Extrait Kbis", court: "Kbis", validite_mois: 3, rafraichir: 30, lien: "https://www.monidenum.fr/", aide: "Gratuit pour le dirigeant sur MonIdenum (ou 3,20 € sur infogreffe.fr)."},
  urssaf: {nom: "Attestation de vigilance URSSAF (sociale)", court: "Attestation sociale", validite_mois: 6, lien: "https://www.urssaf.fr/", aide: "Espace en ligne URSSAF (ou CGSS / MSA) > Attestations > Attestation de vigilance."},
  fiscale: {nom: "Attestation de régularité fiscale", court: "Attestation fiscale", validite_mois: 6, lien: "https://www.impots.gouv.fr/accueil", aide: "Espace professionnel impots.gouv.fr > Attestations."},
  decennale: {nom: "Assurance décennale", court: "Décennale", validite_mois: 12, aide: "Attestation à demander à l'assureur (en général chaque début d'année)."},
  rc: {nom: "Assurance responsabilité civile (RC Pro)", court: "RC Pro", validite_mois: 12, aide: "Attestation à demander à l'assureur."},
  rib: {nom: "RIB", court: "RIB", validite_mois: null, aide: "Depuis l'espace en ligne de la banque."}};
const ORDRE_P = ["kbis", "urssaf", "fiscale", "decennale", "rc", "rib"];
const ST_P = {valide: ["Valide", "p-vert", 0], a_rafraichir: ["À rafraîchir", "p-jaune", 1], sans_date: ["Date à vérifier", "p-jaune", 1],
  expire_bientot: ["Expire bientôt", "p-orange", 2], expire: ["Expiré", "p-rouge", 3], manquant: ["Manquant", "p-rouge", 3], non_concerne: ["Pas nécessaire", "p-gris", 0]};
const CATEGORIES_E = ["PLOMBERIE", "ELECTRICITE", "GROS OEUVRE", "VRD", "TERRASSEMENT", "CARRELAGE", "PEINTURE", "PISCINE", "PLAFOND ET CLOISONS",
  "CHARPENTE COUVERTURE", "TRAITEMENT DE SOL", "DECORATION", "MENUISERIES", "ASSAINISSEMENT", "GOUTTIERE"];
const LIB_LOT = {ELECTRICITE: "Électricité", "GROS OEUVRE": "Gros œuvre", DECORATION: "Décoration", GOUTTIERE: "Gouttière", VRD: "VRD"};
const libLot = l => LIB_LOT[l] || (l && l === l.toUpperCase() ? l.charAt(0) + l.slice(1).toLowerCase() : l || "");
const normT = t => sansAccent(t).toUpperCase().replace(/[^A-Z0-9]/g, "");
const dateIso = t => { // « 15/01/2026 » ou « 2026-01-15 » → « 2026-01-15 »
  if (!t) return ""; t = String(t).trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/); if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return "";
};
const joursEntre = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5);
function ajouterMois(iso, n) { const d = new Date(iso + "T12:00"); const j = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() < j) d.setDate(0); d.setDate(d.getDate() - 1); return isoJour(d); }
const finParDefaut = (type, dateDoc) => dateDoc && TYPES_P[type] && TYPES_P[type].validite_mois ? ajouterMois(dateDoc, TYPES_P[type].validite_mois) : "";

const ent = id => (data.entreprises || []).find(e => e.id === id);
const nomEnt = id => (ent(id) || {}).nom || "";
const piecesDe = (eid, type, toutes) => (data.pieces || []).filter(d => d.entreprise_id === eid && (!type || d.type === type) && (toutes || d.actif))
  .sort((a, b) => ((b.date_doc || "") + (b.ajoute_le || "")).localeCompare((a.date_doc || "") + (a.ajoute_le || "")));
const pieceActuelle = (eid, type) => piecesDe(eid, type)[0] || null;
const autresTypes = eid => [...new Set((data.pieces || []).filter(d => d.entreprise_id === eid && d.actif && !TYPES_P[d.type]).map(d => d.type))].sort();
function statutPiece(d, type, jour = aujourdhui()) {
  if (!d) return ["manquant", "Aucun document"];
  const t = TYPES_P[type || d.type] || {}, fin = dateIso(d.fin_validite), dd = dateIso(d.date_doc);
  if (fin) {
    const reste = joursEntre(jour, fin);
    if (reste < 0) return ["expire", "Expiré depuis le " + fr(fin)];
    if (reste <= 30) return ["expire_bientot", `Expire dans ${reste} jour${reste > 1 ? "s" : ""}`];
  } else if (t.validite_mois) return ["sans_date", "Date de fin inconnue : vérifiez le document"];
  if (t.rafraichir && dd && joursEntre(dd, jour) > t.rafraichir) return ["a_rafraichir", "Daté de plus d'un mois : à redemander"];
  if (t.rafraichir && !dd) return ["sans_date", "Date du document inconnue"];
  return ["valide", fin ? "Valable jusqu'au " + fr(fin) : "Sans date d'expiration"];
}
function bilanEnt(eid) {
  const e = ent(eid) || {}, non = e.non_concernes || [];
  return [...ORDRE_P, ...autresTypes(eid)].map(t => {
    const d = pieceActuelle(eid, t);
    if (non.includes(t) && !d) return {type: t, doc: null, st: "non_concerne", txt: "Pas nécessaire pour cette entreprise"};
    const [st, txt] = statutPiece(d, t); return {type: t, doc: d, st, txt};
  });
}
const A_DEMANDER = ["expire", "manquant", "expire_bientot", "a_rafraichir", "sans_date"];
function piecesADemander(eid) {
  const o = {expire: 0, manquant: 1, expire_bientot: 2, a_rafraichir: 3, sans_date: 4};
  return bilanEnt(eid).filter(b => A_DEMANDER.includes(b.st)).sort((a, b) => o[a.st] - o[b.st]);
}
// {ok, texte, classe} : état des papiers d'une entreprise
function etatPapiers(eid) {
  const p = piecesADemander(eid), graves = p.filter(x => x.st === "expire" || x.st === "manquant");
  const reg = ((ent(eid) || {}).registre || {});
  if (reg.alerte && /FERM/i.test(reg.alerte)) return {ok: false, texte: "Entreprise fermée au registre", classe: "p-rouge"};
  if (!p.length) return {ok: true, texte: "Papiers à jour", classe: "p-vert"};
  if (graves.length) return {ok: false, texte: `${graves.length} pièce${graves.length > 1 ? "s" : ""} manquante${graves.length > 1 ? "s" : ""}/expirée${graves.length > 1 ? "s" : ""}`, classe: "p-rouge"};
  return {ok: true, texte: `${p.length} pièce${p.length > 1 ? "s" : ""} à renouveler`, classe: "p-orange"};
}
const nomType = t => TYPES_P[t] ? TYPES_P[t].nom : t;
const courtType = t => TYPES_P[t] ? TYPES_P[t].court : t;
function lignePiece(b) {
  const fin = b.doc && dateIso(b.doc.fin_validite);
  const etat = {manquant: "document manquant", expire: "expiré depuis le " + fr(fin), expire_bientot: "expire le " + fr(fin),
    a_rafraichir: "version de moins de 3 mois souhaitée", sans_date: "date à vérifier"}[b.st] || "";
  return `- ${nomType(b.type)} : ${etat}`;
}
const categoriesEnt = e => e.categories || [];
const toutesCategories = () => [...CATEGORIES_E, ...((paramsDA().categories_perso) || [])];
const noteEnt = e => +e.note || 0;
const etoiles = n => "★".repeat(n) + `<span style="color:#cfd6df">${"★".repeat(Math.max(0, 5 - n))}</span>`;

/* ---------------- paramètres repris de DossierAdmin (modèles de mails, catégories ajoutées) */
const paramsDA = () => (data.parametres || []).find(p => p.id === "da") || {};
function modifierParamsDA(champs) {
  data.parametres = data.parametres || [];
  let p = data.parametres.find(x => x.id === "da");
  if (!p) { p = {id: "da"}; data.parametres.push(p); }
  Object.assign(p, champs); enregistrer(p); return p;
}
const signature = () => paramsDA().mail_signature || "SERVIBAT CARAIBES";

/* ---------------- fichiers rangés dans le dossier DossierAdmin de OneDrive */
const dossierDA = () => reglages().dossierDA || "Documents/DossierAdmin";
const cheminDA = rel => rel ? dossierDA() + "/" + String(rel).replace(/\\/g, "/") : "";
const relDA = chemin => chemin.slice(dossierDA().length + 1).replace(/\//g, "\\");
const nomFichierDA = t => String(t || "").replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Sans nom";
// dépose un fichier choisi dans <DossierAdmin>/<sous-dossier>/<nom + extension> ; renvoie le chemin relatif (style DossierAdmin)
async function deposerDA(f, sousDossier, nom) {
  const ext = (f.name.match(/\.[^.]+$/) || [".pdf"])[0].toLowerCase();
  const chemin = `${dossierDA()}/${sousDossier.split("/").map(nomFichierDA).join("/")}/${nomFichierDA(nom)}${ext}`;
  toast(`Envoi de ${f.name}…`, 60000);
  await deposer(chemin, f, p => toast(`Envoi de ${f.name} : ${Math.round(p * 100)} %`, 60000));
  toast("Fichier enregistré dans OneDrive");
  return relDA(chemin);
}
const lienDA = (rel, txt) => rel ? `<a href="#" data-ouvrir-da="${esc(rel)}" title="${esc(String(rel).split("\\").pop())}">${txt || ico("fichier")}</a>` : "";
function brancherLiensDA() { tous("[data-ouvrir-da]", e => e.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); ouvrirFichier(cheminDA(e.dataset.ouvrirDa)); }); }

/* ---------------- lecture d'un PDF par Claude → objet JSON */
async function lireAvecClaude(fichier, consigne) {
  const b64 = await enBase64(fichier);
  const doc = /pdf/i.test(fichier.type) || /\.pdf$/i.test(fichier.name) ? {type: "document", source: {type: "base64", media_type: "application/pdf", data: b64}}
    : {type: "image", source: {type: "base64", media_type: fichier.type || "image/jpeg", data: b64}};
  const t = await appelClaude([doc, {type: "text", text: consigne + "\nRéponds uniquement par un objet JSON valide, sans texte autour. Dates au format JJ/MM/AAAA. Montants en nombres (point décimal). Champ inconnu : null."}], 1500);
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Lecture impossible");
  return JSON.parse(m[0]);
}
const CONSIGNE_DEVIS = "Ce document est un devis ou une offre d'entreprise du bâtiment. Donne : entreprise (nom), siren (9 chiffres si visible), numero (n° du devis), date, ht (total HT), taux_tva (en %), tva (montant), ttc (total TTC), delai (délai d'exécution, texte), objet (résumé des travaux en une phrase).";
const CONSIGNE_PIECE = "Ce document est une pièce administrative d'entreprise (Kbis, attestation URSSAF, attestation fiscale, attestation d'assurance décennale ou RC, RIB). Donne : type (un de kbis, urssaf, fiscale, decennale, rc, rib), entreprise, siren, date_doc (date du document ou d'effet), fin_validite (date de fin de validité si indiquée), assureur, police (n° de contrat).";

/* ---------------- mails (messagerie de l'appareil) */
function ouvrirMail(a, objet, corps) {
  location.href = `mailto:${encodeURIComponent(a || "")}?subject=${encodeURIComponent(objet || "")}&body=${encodeURIComponent(corps || "")}`;
}
function remplirModele(t, v) { return String(t || "").replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m); }
function mailPapiers(eid) {
  const e = ent(eid), p = piecesADemander(eid), r = paramsDA();
  if (!e.contact_email) return toast("Indiquez l'e-mail de l'entreprise dans sa fiche", 4000);
  if (!p.length) return toast("Toutes les pièces sont à jour");
  const v = {entreprise: e.nom, contact: e.contact_nom ? " " + e.contact_nom : "", siren: e.siren ? ` (SIREN ${e.siren})` : "", liste: p.map(lignePiece).join("\n"), signature: signature()};
  const objet = remplirModele(r.mail_objet || "{entreprise} – documents administratifs à mettre à jour", v);
  const corps = remplirModele(r.mail_corps || "Bonjour{contact},\n\nLes documents suivants de {entreprise}{siren} ne sont plus à jour :\n\n{liste}\n\nPourriez-vous nous transmettre les versions à jour par retour de mail ?\n\nCordialement,\n{signature}", v);
  const auj = aujourdhui(); e.relances = e.relances || {};
  for (const b of p) e.relances[b.type] = auj;
  (e.journal_relances = e.journal_relances || []).push({date: auj, a: e.contact_email, objet, types: p.map(b => b.type), depuis: "Maître d'œuvre"});
  enregistrer(e); ouvrirMail(e.contact_email, objet, corps);
}

/* ======================================================================= consultations */
const ETATS_C = {a_envoyer: ["Dossier à envoyer", "p-gris"], envoye: ["Dossier envoyé", "p-bleu"], offre: ["Offre reçue", "p-jaune"], retenue: ["Retenue ✔", "p-vert"], non_retenue: ["Non retenue", "p-gris"]};
const TVA_C = {CMI: 8.5, ECM: 2.1};
const consultationsDe = a => (data.consultations || []).filter(c => c.affaire_id === a.id);
const operationsDe = a => (data.operations || []).filter(o => o.affaire_id === a.id);
const suivisDe = a => (data.suivis || []).filter(s => s.affaire_id === a.id);
const ordreLot = l => { const i = CATEGORIES_E.indexOf(l); return i < 0 ? 99 : i; };
const offresDe = x => { if (!x) return []; if (!Array.isArray(x.offres)) x.offres = x.offre ? [x.offre] : []; x.offres.forEach((o, i) => { o.id = o.id || String(i + 1); o.libelle = o.libelle || ""; }); return x.offres; };
const offreChoisie = x => { const o = offresDe(x); return o.find(f => f.id === String(x.offre_retenue)) || o[0] || null; };
const retenuesLot = l => { const r = (l.retenues || []).filter(Boolean); if (r.length) return r; if (l.retenue) return [l.retenue];
  // consultations reprises de DossierAdmin : l'entreprise peut être marquée « retenue » seulement par son état
  return (l.entreprises || []).filter(x => x && x.etat === "retenue" && x.eid).map(x => x.eid); };
function ecrireRetenues(l, eids) { eids = eids.filter((e, i) => e && eids.indexOf(e) === i); l.retenues = eids; l.retenue = eids[0] || ""; }
const tauxC = c => TVA_C[(c || {}).type_contrat] || 8.5;
function montantProv(x, taux) {
  const dv = (x || {}).devis || {}, of = offreChoisie(x) || {};
  if (dv.ht !== null && dv.ht !== undefined && dv.ht !== "") { const t = dv.taux_tva ?? taux; return [+dv.ht, dv.ttc ?? Math.round(dv.ht * (1 + t / 100) * 100) / 100, "devis"]; }
  if (x && of.total_ht) return [+of.total_ht, Math.round(of.total_ht * (1 + taux / 100) * 100) / 100, "offre"];
  return [null, null, ""];
}
function recapConsultation(c) {
  const taux = tauxC(c), lignes = [];
  for (const l of [...c.lots].sort((a, b) => ordreLot(a.lot) - ordreLot(b.lot))) {
    const xs = retenuesLot(l).map(e => l.entreprises.find(x => x.eid === e)).filter(Boolean);
    const est = +l.estimation_ht > 0 ? +l.estimation_ht : null;
    (xs.length ? xs : [null]).forEach((x, i) => {
      const [ph, pt, base] = montantProv(x, taux), dv = (x || {}).devis || {};
      lignes.push({lot: l.lot, eid: x ? x.eid : "", entreprise: x ? nomEnt(x.eid) : "", ht: dv.ht ?? null, ttc: dv.ttc ?? null, numero: dv.numero || "",
        prov_ht: ph, prov_ttc: pt, base, estim_ht: i ? null : est});
    });
  }
  const t = {ht: 0, ttc: 0, prov_ht: 0, prov_ttc: 0, estim_ht: 0, n_estim: 0};
  for (const li of lignes) { t.ht += li.ht || 0; t.ttc += li.ttc || 0; t.prov_ht += li.prov_ht || 0; t.prov_ttc += li.prov_ttc || 0; if (li.estim_ht) { t.estim_ht += li.estim_ht; t.n_estim++; } }
  return {lignes, t};
}

/* ======================================================================= contrats (marchés) */
const ETATS_M = [["a_verifier", "À vérifier", "p-jaune"], ["a_preparer", "Contrat à préparer", "p-gris"], ["pret", "Contrat prêt", "p-bleu"], ["envoye_client", "Envoyé au client", "p-bleu"],
  ["signe_client", "Signé par le client", "p-orange"], ["envoye_entreprise", "Envoyé à l'entreprise", "p-orange"], ["signe", "Signé par les deux ✔", "p-vert"]];
const etatM = k => ETATS_M.find(e => e[0] === k) || ETATS_M[1];
function nouvelleOperation(a, champs = {}) {
  const o = Object.assign({id: nouvelId(), affaire_id: a.id, nom: a.nom, type: estReno(a) ? "ECM" : "CMI", date_contrat: aujourdhui(),
    client: {nom: (a.client || {}).nom || "", adresse: [(a.client || {}).adresse, (a.client || {}).cp_ville].filter(Boolean).join(" "), telephone: (a.client || {}).tel || "", email: (a.client || {}).email || ""},
    chantier: {adresse: a.adresse_projet || "", commune: a.commune || "", cadastre: a.cadastre || ""}, permis: {numero: "", date: "", commune: "", fichier: ""},
    suivi_id: a.chantier_id || "", marches: [], cree_le: aujourdhui()}, champs);
  (data.operations = data.operations || []).push(o); return o;
}
function nouveauMarche(o, eid, lot) {
  const m = {id: nouvelId(), entreprise_id: eid, lot, objet: "", devis: {fichier: "", numero: "", date: ""}, ht: null, taux_tva: TVA_C[o.type] || 8.5, tva: null, ttc: null,
    delai: "", etat: "a_preparer", dates: {}, fichiers: {}};
  o.marches.push(m); return m;
}
// marchés créés à partir des entreprises retenues d'une consultation
// nouveauxSeulement : ne crée que les marchés manquants, sans toucher aux montants déjà saisis
function marchesDepuisConsultation(c, o, nouveauxSeulement = false) {
  let n = 0; o.marches = o.marches || [];
  for (const l of c.lots || []) for (const eid of retenuesLot(l)) {
    const x = (l.entreprises || []).find(y => y.eid === eid) || {eid};
    let m = o.marches.find(y => normT(y.lot) === normT(l.lot) && y.entreprise_id === eid);
    if (m && nouveauxSeulement) continue;
    if (!m) { m = nouveauMarche(o, eid, l.lot); n++; }
    const dv = x.devis || {}, [ph, pt] = montantProv(x, tauxC(c));
    m.devis = {fichier: dv.fichier || (offreChoisie(x) || {}).fichier || (m.devis || {}).fichier || "", numero: dv.numero || "", date: dv.date || ""};
    if (ph !== null) { m.ht = ph; m.ttc = pt; m.taux_tva = dv.taux_tva ?? tauxC(c); m.tva = dv.tva ?? Math.round((pt - ph) * 100) / 100; }
    for (const k of ["delai", "objet"]) if (dv[k]) m[k] = dv[k];
  }
  c.operation_id = o.id; return n;
}
/* Un seul tableau de contrats par affaire. Des doublons pouvaient venir de la reprise de DossierAdmin
   (son opération) ajoutée à celle créée ici : on les regroupe dans un seul groupe, sans perdre de marché. */
function regrouperOperations(a) {
  const os = operationsDe(a); for (const o of os) o.marches = o.marches || [];
  if (os.length < 2) return os[0] || null;
  const cs = consultationsDe(a);
  const garde = os.find(o => o.marches.length && cs.some(c => c.operation_id === o.id)) || [...os].sort((x, y) => y.marches.length - x.marches.length)[0];
  const vide = v => v === null || v === undefined || v === "";
  for (const o of os) {
    if (o === garde) continue;
    for (const m of o.marches) {
      const d = garde.marches.find(y => y.entreprise_id === m.entreprise_id && normT(y.lot) === normT(m.lot));
      if (!d) { garde.marches.push(m); continue; }
      // même lot + même entreprise : on complète ce qui manque, on garde l'état le plus avancé
      for (const k of ["objet", "ht", "taux_tva", "tva", "ttc", "delai"]) if (vide(d[k]) && !vide(m[k])) d[k] = m[k];
      d.devis = d.devis || {}; for (const [k, v] of Object.entries(m.devis || {})) if (vide(d.devis[k]) && !vide(v)) d.devis[k] = v;
      d.fichiers = Object.assign({}, m.fichiers || {}, d.fichiers || {}); d.dates = Object.assign({}, m.dates || {}, d.dates || {});
      const rang = e => ETATS_M.findIndex(x => x[0] === e); if (rang(m.etat) > rang(d.etat)) d.etat = m.etat;
    }
    const pm = o.permis || {}; garde.permis = garde.permis || {};
    for (const k of ["numero", "date", "commune", "fichier"]) if (vide(garde.permis[k]) && !vide(pm[k])) garde.permis[k] = pm[k];
    for (const c of cs) if (c.operation_id === o.id) { c.operation_id = garde.id; enregistrer(c); }
    supprimer("operations", o.id);
  }
  enregistrer(garde);
  return garde;
}
// groupe de contrats où ranger les marchés d'une consultation : toujours celui de l'affaire
function operationCible(a, c) {
  const o = regrouperOperations(a);
  if (o) return o;
  return nouvelleOperation(a, {type: (c && c.type_contrat) || (estReno(a) ? "ECM" : "CMI")});
}
// marchés des entreprises retenues pas encore présents dans les contrats (créés automatiquement)
function synchroMarchesACT(a) {
  const cs = consultationsDe(a).filter(c => (c.lots || []).some(l => retenuesLot(l).length));
  if (!cs.length && operationsDe(a).length < 2) { regrouperOperations(a); return 0; }
  const o = operationCible(a, cs[0]);
  let n = 0;
  for (const c of cs) { const k = marchesDepuisConsultation(c, o, true); if (k || c.operation_id !== o.id) { c.operation_id = o.id; enregistrer(c); } n += k; }
  if (n) enregistrer(o);
  return n;
}

/* ======================================================================= suivi financier */
const TYPES_L = {entreprise: "Travaux (entreprise)", autre: "Autre (BET, architecte, achat client…)", moe: "Maîtrise d'œuvre"};
const TITRES_G = {entreprise: "Sous-total travaux", autre: "Sous-total autres", moe: "Sous-total maîtrise d'œuvre"};
const ETATS_PAY = {paye: ["Validé payé", "p-vert"], valide: ["Validé non payé", "p-jaune"], attente: ["Non validé, en attente", "p-orange"]};
const somme = l => l.reduce((t, x) => t + (+x || 0), 0);
function nouveauSuivi(a) {
  const s = {id: nouvelId(), affaire_id: a.id, nom: a.nom, client: a.client.nom || "", adresse: [a.adresse_projet, a.commune].filter(Boolean).join(", "), notes: "", lignes: [], cree_le: aujourdhui()};
  (data.suivis = data.suivis || []).push(s); return s;
}
const nouvelleLigneSF = (s, champs) => { const l = Object.assign({id: nouvelId(), type: "entreprise", lot: "", designation: "", entreprise: "", eid: "", obs: "", dqe: null, devis_ttc: null, taux: null, avenants: [], paiements: []}, champs); s.lignes.push(l); return l; };
function baseMoe(s) {
  const tr = s.lignes.filter(l => l.type === "entreprise");
  return [somme(tr.map(l => l.devis_ttc)), somme(tr.map(l => montantsSF(s, l).marche))];
}
function avenantsAff(s, l) {
  const av = [...(l.avenants || [])];
  if (l.type === "moe" && l.taux) {
    const [ini, nm] = baseMoe(s), eq = Math.round((nm * l.taux / 100 - ini * l.taux / 100) * 100) / 100;
    if (Math.abs(eq) >= 0.005) av.push({id: "_eq", libelle: `Équilibrage marché final (${String(l.taux).replace(".", ",")} %)`, montant: eq, auto: true});
  }
  return av;
}
function montantsSF(s, l) {
  const moe = l.type === "moe" && l.taux;
  const ini = moe ? Math.round(baseMoe(s)[0] * l.taux / 100 * 100) / 100 : l.devis_ttc;
  const av = moe ? avenantsAff(s, l) : (l.avenants || []);
  const totAv = somme(av.map(a => a.montant)), marche = (+ini || 0) + totAv, p = l.paiements || [];
  const total = somme(p.map(x => x.montant));
  return {initial: ini, avenants: totAv, nb_avenants: av.length, marche, total, paye: somme(p.filter(x => x.etat === "paye").map(x => x.montant)),
    valide: somme(p.filter(x => x.etat === "valide").map(x => x.montant)), attente: somme(p.filter(x => x.etat === "attente").map(x => x.montant)),
    avancement: marche ? total / marche : null, reste: marche - total};
}
function totauxSF(s) {
  const add = ms => { const t = {initial: 0, avenants: 0, marche: 0, total: 0, paye: 0, valide: 0, attente: 0, reste: 0}; for (const m of ms) for (const k in t) t[k] += +m[k] || 0; t.avancement = t.marche ? t.total / t.marche : null; return t; };
  const out = {}, tousM = [];
  for (const ty of Object.keys(TYPES_L)) { const ms = s.lignes.filter(l => l.type === ty).map(l => montantsSF(s, l)); tousM.push(...ms); out[ty] = ms.length ? add(ms) : null; }
  out.general = add(tousM); return out;
}
const libPaiement = (l, p) => p.libelle || (p.genre === "acompte" ? "Acompte" : "Situation " + (l.paiements.filter(x => x.genre !== "acompte").indexOf(p) + 1));
// reprend dans le suivi les marchés (contrats) de l'affaire, sans doublon lot + entreprise
function reprendreMarches(s, a) {
  let n = 0;
  for (const o of operationsDe(a)) for (const m of o.marches) {
    const nom = nomEnt(m.entreprise_id);
    if (s.lignes.some(l => normT(l.lot) === normT(libLot(m.lot)) && (normT(l.entreprise) === normT(nom) || !l.entreprise))) {
      const l = s.lignes.find(l => normT(l.lot) === normT(libLot(m.lot)) && !l.entreprise);
      if (l && nom) { l.entreprise = nom; l.eid = m.entreprise_id; if (l.devis_ttc === null && m.ttc !== null) l.devis_ttc = m.ttc; n++; }
      continue;
    }
    nouvelleLigneSF(s, {lot: libLot(m.lot), designation: libLot(m.lot), entreprise: nom, eid: m.entreprise_id, devis_ttc: m.ttc ?? null,
      obs: (m.devis || {}).numero ? "Devis n° " + m.devis.numero : ""});
    n++;
  }
  return n;
}

/* ======================================================================= reprise des données de DossierAdmin */
// base = contenu de base.json de DossierAdmin ; d = données de l'application (modifiées sur place)
function importerDossierAdmin(base, d, h = horodatage(), chantiers = []) {
  for (const c of ["entreprises", "pieces", "consultations", "operations", "suivis", "parametres"]) if (!Array.isArray(d[c])) d[c] = [];
  d.supprimes = d.supprimes || {};
  const bilan = {ajoutes: 0, maj: 0, gardes: 0, affaires: 0, consultations: []};
  // empreinte de la fiche telle que DossierAdmin l'a écrite (sans les champs ajoutés ici)
  const empreinte = rec => { const y = Object.assign({}, rec); delete y.affaire_id; delete y.import_le; delete y.import_sig; delete y.modifie_le;
    const t = JSON.stringify(y); let h1 = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h1 ^= t.charCodeAt(i); h1 = Math.imul(h1, 16777619) >>> 0; } return t.length + "-" + h1.toString(36); };
  /* Règle : si DossierAdmin a changé la fiche depuis la dernière reprise, c'est DossierAdmin qui l'emporte
     (entreprises retenues, offres, devis, contrats…), même si elle a été touchée ici entre-temps.
     Si DossierAdmin ne l'a pas changée, ce qui a été modifié ici est conservé. */
  const pose = (coll, rec) => {
    if (rec.id in d.supprimes) return;
    const i = d[coll].findIndex(x => x.id === rec.id), ex = i >= 0 ? d[coll][i] : null, sig = empreinte(rec);
    if (ex && ex.import_le && ex.import_sig === sig) {
      if ((ex.modifie_le || "") > ex.import_le) bilan.gardes++; else bilan.identiques = (bilan.identiques || 0) + 1;
      return;
    }
    const n = Object.assign({}, rec, {import_le: h, import_sig: sig, modifie_le: h});
    if (ex) { if (ex.affaire_id && !n.affaire_id) n.affaire_id = ex.affaire_id; d[coll][i] = n; bilan.maj++; } else { d[coll].push(n); bilan.ajoutes++; }
    if (coll === "consultations") bilan.consultations.push(n);
  };
  const sNom = x => normT(x);
  const parChantier = id => id && d.affaires.find(a => a.chantier_id === id);
  const parNom = nom => { const n = sNom(nom); if (!n) return null; return d.affaires.find(a => sNom(a.nom) === n) || d.affaires.find(a => { const m = sNom(a.nom); return m && (m.startsWith(n) || n.startsWith(m)); }); };
  const affairePour = (nom, suiviId) => {
    let a = parChantier(suiviId) || parNom(nom);
    if (!a && nom) {
      const ch = chantiers.find(c => c.id === suiviId);
      a = {id: nouvelId(), nom, type: "neuf", client: {nom: "", adresse: "", cp_ville: "", tel: "", email: ""}, adresse_projet: ch ? ch.adresse || "" : "", commune: "", cadastre: "",
        surface_terrain: "", chantier_id: suiviId || "", statuts: {}, cree_le: h.slice(0, 10), avps: null, avp: null, pc: null, pro: null, act: null, modifie_le: h};
      d.affaires.push(a); bilan.affaires++;
    }
    return a;
  };
  for (const e of base.entreprises || []) pose("entreprises", e);
  for (const p of base.documents || []) pose("pieces", p);
  const parMoe = id => id && d.affaires.find(a => a.id === id);
  for (const c of base.consultations || []) {
    const a = parMoe(c.moe_affaire_id) || affairePour(c.nom, c.suivi_id);
    pose("consultations", Object.assign({}, c, {affaire_id: a ? a.id : ""}));
    // une consultation créée ici pour la même affaire, sans entreprise consultée, fait doublon : on la retire
    if (a) for (const x of d.consultations.filter(x => x.affaire_id === a.id && !x.import_le && x.id !== c.id && !(x.lots || []).some(l => (l.entreprises || []).length))) {
      d.consultations = d.consultations.filter(y => y !== x); d.supprimes[x.id] = h;
    }
  }
  for (const o of base.operations || []) {
    const cs = (base.consultations || []).find(c => c.operation_id === o.id);
    const a = (cs && parMoe(cs.moe_affaire_id)) || parChantier(o.suivi_id) || (cs && (parChantier(cs.suivi_id) || parNom(cs.nom))) || affairePour(o.nom, o.suivi_id);
    pose("operations", Object.assign({}, o, {affaire_id: a ? a.id : ""}));
    // l'affaire reçoit ce qui lui manque (commune, cadastre, permis, type de TVA)
    if (a) {
      const ch = o.chantier || {}, cl = o.client || {};
      let mod = false;
      const si = (k, v) => { if (v && !a[k]) { a[k] = v; mod = true; } };
      si("commune", ch.commune); si("cadastre", ch.cadastre);
      if (cl.adresse && !a.client.adresse) { a.client.adresse = cl.adresse; mod = true; }
      if (cl.telephone && cl.telephone !== "0" && !a.client.tel) { a.client.tel = cl.telephone; mod = true; }
      if (cl.email && !a.client.email) { a.client.email = cl.email; mod = true; }
      if (o.type === "ECM" && a.type !== "renovation" && !a.avps && !a.avp) { a.type = "renovation"; mod = true; }
      if (o.permis && o.permis.numero) {
        a.pc = a.pc || {}; a.pc.valide = a.pc.valide || {};
        if (!a.pc.valide.numero) { a.pc.valide.numero = o.permis.numero; a.pc.valide.date = dateIso(o.permis.date) || o.permis.date; mod = true; }
      }
      if (mod) a.modifie_le = h;
    }
  }
  for (const s of base.suivis_financiers || []) { const a = parChantier(s.suivi_id) || parNom(s.nom) || affairePour(s.nom, ""); pose("suivis", Object.assign({}, s, {affaire_id: a ? a.id : ""})); }
  const r = base.reglages || {}, p = {id: "da"};
  for (const k of Object.keys(r)) if (/^(mail_|relance_|consultation_|categories_perso)/.test(k) && k !== "relance_derniere_execution") p[k] = r[k];
  pose("parametres", p);
  return bilan;
}
/* DossierAdmin est archivé : tout se fait dans Maître d'œuvre. Son base.json est relu UNE dernière fois
   automatiquement (ce qui y a été saisi avant l'archivage), puis plus jamais sauf avec le bouton des Réglages. */
let repriseDAen = false, repriseDAder = 0;
async function repriseAutoDA(manuel) {
  if (!manuel && reglages().da_archive) return null;
  if (repriseDAen || !compte || !navigator.onLine) { if (manuel && !compte) toast("Connectez-vous d'abord à OneDrive"); return null; }
  if (!manuel && Date.now() - repriseDAder < 90e3) return null;
  repriseDAen = true; repriseDAder = Date.now();
  try {
    const m = await graph("GET", `/me/drive/root:/${cheminGraph(dossierDA() + "/base.json")}`);
    if (!m.ok) { if (manuel) toast("base.json de DossierAdmin introuvable dans OneDrive (" + dossierDA() + ")", 6000); return null; }
    const meta = await m.json(), r = reglages();
    if (!manuel && r.da_vu2 === meta.lastModifiedDateTime) { r.da_archive = horodatage(); ecrireReglages(r); return 0; }
    const b = await (await fetch(meta["@microsoft.graph.downloadUrl"], {cache: "no-store"})).json();
    const avant = new Map((data.consultations || []).map(c => [c.id, JSON.stringify((c.lots || []).map(l => retenuesLot(l)))]));
    const bilan = importerDossierAdmin(b, data, horodatage(), chantiersSC());
    const r2 = reglages(); r2.da_vu2 = meta.lastModifiedDateTime; if (!manuel) r2.da_archive = horodatage(); ecrireReglages(r2);
    const n = bilan.ajoutes + bilan.maj + bilan.affaires;
    if (n) {
      // consultations nouvelles ou dont les entreprises retenues ont changé : l'affaire passe en ACT
      const msgs = [];
      for (const c of bilan.consultations) {
        const a = affaire(c.affaire_id); if (!a) continue;
        a.statuts = a.statuts || {}; if (!a.statuts.act) { a.statuts.act = "cours"; a.modifie_le = horodatage(); }
        const ret = (c.lots || []).filter(l => retenuesLot(l).length).length;
        if (!avant.has(c.id)) msgs.push(`nouvelle consultation « ${c.nom} »`);
        else if (avant.get(c.id) !== JSON.stringify((c.lots || []).map(l => retenuesLot(l)))) msgs.push(`« ${c.nom} » : ${ret}/${c.lots.length} lot(s) attribué(s)`);
      }
      enregistrer();
      toast(msgs.length ? "DossierAdmin : " + msgs.join(" · ") : `DossierAdmin : ${n} mise(s) à jour reprise(s)`, 6000);
      rafraichir();
    } else if (manuel) toast("DossierAdmin : rien de nouveau");
    return n;
  } catch (e) { console.warn(e); if (manuel) toast("Lecture de DossierAdmin impossible : " + e.message, 6000); return null; }
  finally { repriseDAen = false; }
}
// marchés « à vérifier » créés depuis les entreprises de SuiviChantiers (anciennes affectations reprises dans ACT)
function marchesDepuisActLots(d, h = horodatage()) {
  let n = 0;
  const parNom = nom => d.entreprises.find(e => normT(e.nom) === normT(nom));
  const LOTS = {"01": "TERRASSEMENT", "04": "TRAITEMENT DE SOL", "03": "GROS OEUVRE", "07": "CHARPENTE COUVERTURE", "06": "PLAFOND ET CLOISONS", "10": "MENUISERIES",
    "12": "ELECTRICITE", "13": "PLOMBERIE", "14": "CARRELAGE", "15": "PEINTURE", "16": "GOUTTIERE", "18": "VRD", "19": "PISCINE", "20": "ASSAINISSEMENT"};
  for (const a of d.affaires) {
    const lots = Object.entries(((a.act || {}).lots) || {}).filter(([, x]) => x.entreprise);
    if (!lots.length) continue;
    let o = d.operations.find(x => x.affaire_id === a.id);
    if (!o) {
      o = {id: nouvelId(), affaire_id: a.id, nom: a.nom, type: a.type === "renovation" ? "ECM" : "CMI", date_contrat: "", client: {nom: a.client.nom || "", adresse: a.client.adresse || "", telephone: a.client.tel || "", email: a.client.email || ""},
        chantier: {adresse: a.adresse_projet || "", commune: a.commune || "", cadastre: a.cadastre || ""}, permis: {numero: "", date: "", commune: "", fichier: ""}, suivi_id: a.chantier_id || "", marches: [], cree_le: h.slice(0, 10), modifie_le: h};
      d.operations.push(o);
    }
    let mod = false;
    for (const [code, x] of lots) {
      const e = parNom(x.entreprise), lot = LOTS[code] || code;
      if (!e || o.marches.some(m => m.entreprise_id === e.id && normT(m.lot) === normT(lot))) continue;
      o.marches.push({id: nouvelId(), entreprise_id: e.id, lot, objet: "", devis: {fichier: "", numero: "", date: ""}, ht: x.montant !== "" && x.montant !== undefined ? +x.montant : null,
        taux_tva: o.type === "ECM" ? 2.1 : 8.5, tva: null, ttc: null, delai: "", etat: "a_verifier", dates: {}, fichiers: {}});
      n++; mod = true;
    }
    if (mod) o.modifie_le = h;
  }
  return n;
}
if (typeof module !== "undefined") module.exports = {importerDossierAdmin, marchesDepuisActLots};
