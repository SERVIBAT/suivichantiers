// Maître d'œuvre — fenêtres « Entreprises » (annuaire, pièces administratives, registre)
"use strict";
// entreprises engagées sur une affaire (marché ou consultation) dont les papiers ne sont pas à jour
function entreprisesEngagees() {
  const ids = new Set();
  for (const o of data.operations || []) for (const m of o.marches || []) ids.add(m.entreprise_id);
  for (const c of data.consultations || []) for (const l of c.lots || []) for (const x of l.entreprises || []) ids.add(x.eid);
  return ids;
}
let _cacheAlertes = {v: -1, n: 0};
function nbAlertesEnt() {
  if (_cacheAlertes.v === versionLocale && _cacheAlertes.d === data) return _cacheAlertes.n;
  let n = 0; for (const id of entreprisesEngagees()) if (ent(id) && !etatPapiers(id).ok) n++;
  _cacheAlertes = {v: versionLocale, d: data, n}; return n;
}
let filtreEnt = {q: "", cat: "", alerte: false};

function vueEntreprises() {
  entete("Entreprises", `<a href="#/">Accueil</a> › Entreprises`, `<a class="btn" href="#/entreprise/nouvelle">${ico("plus")}<span class="txt-l">Nouvelle entreprise</span></a>`);
  const toutes = [...(data.entreprises || [])].sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
  const eng = entreprisesEngagees();
  const aRelancer = toutes.filter(e => (rappelsTous || eng.has(e.id)) && !etatPapiers(e.id).ok);
  let h = "";
  if (!toutes.length) h += `<div class="info">Aucune entreprise : « Nouvelle entreprise », ou « Ranger des documents » pour créer les fiches depuis leurs Kbis.</div>`;
  h += `<div class="carte"><div class="carte-tete"><b style="flex:1">Rappels : pièces expirées ou manquantes</b>
      <div class="seg"><button data-rt="0" class="${rappelsTous ? "" : "on"}">Engagées sur une affaire</button><button data-rt="1" class="${rappelsTous ? "on" : ""}">Toutes</button></div></div>
    ${aRelancer.map(e => { const p = etatPapiers(e.id), r = suiviDemandes(e);
      return `<div class="ligne" data-ent="${e.id}"><div class="corps"><div class="titre">${esc(e.nom)}</div>
      <div class="sous">${esc(piecesADemander(e.id).map(b => courtType(b.type) + " : " + ST_P[b.st][0].toLowerCase()).join(" · "))}</div></div>
      <span class="pastille ${p.classe}">${esc(p.texte)}</span><span class="pastille ${r[1]}">${esc(r[0])}</span>
      ${e.contact_email ? `<button class="btn sec petit" data-mailp="${e.id}">${ico("mail")} Demander</button>` : `<span class="sous">pas d'e-mail</span>`}</div>`; }).join("")
      || `<div class="vide">Aucune pièce expirée ou manquante${rappelsTous ? "" : " pour les entreprises engagées"}.</div>`}
    <div class="ajout"><button class="btn sec petit" id="tousMails" ${aRelancer.some(e => e.contact_email) ? "" : "disabled"}>${ico("mail")} Préparer tous les mails</button>
      <button class="btn sec petit" id="rangerDocs">${ico("ia")} Ranger des documents (lus par Claude)</button>
      <button class="btn sec petit" id="verifReg">Vérifier toutes au registre</button></div></div>`;
  h += `<div class="barre-outils" style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px"><input id="fQ" placeholder="Rechercher (nom, SIREN, contact)" value="${esc(filtreEnt.q)}" style="flex:2;min-width:180px">
    <select id="fCat" style="flex:1;min-width:150px"><option value="">Tous les corps de métier</option>${toutesCategories().map(c => `<option ${filtreEnt.cat === c ? "selected" : ""} value="${esc(c)}">${esc(libLot(c))}</option>`).join("")}</select>
    <label class="case" style="margin:0;border:0;padding:8px 4px"><input type="checkbox" id="fAl" ${filtreEnt.alerte ? "checked" : ""}> Papiers pas à jour</label></div>
    <div class="carte" id="listeEnt"></div>`;
  vue(h);
  const remplir = () => {
    const q = normT(filtreEnt.q);
    const l = toutes.filter(e => (!q || normT([e.nom, e.siren, e.contact_nom, e.contact_email].join(" ")).includes(q))
      && (!filtreEnt.cat || categoriesEnt(e).includes(filtreEnt.cat)) && (!filtreEnt.alerte || !etatPapiers(e.id).ok));
    $("#listeEnt").innerHTML = l.map(e => { const p = etatPapiers(e.id);
      return `<div class="ligne" data-ent="${e.id}"><div class="corps"><div class="titre">${esc(e.nom)} <span style="color:#e0a100;font-size:13px">${etoiles(noteEnt(e))}</span></div>
        <div class="sous">${esc([categoriesEnt(e).map(libLot).join(", "), e.contact_nom, e.contact_email].filter(Boolean).join(" · "))}</div></div>
        <span class="pastille ${p.classe}">${esc(p.texte)}</span></div>`; }).join("") || `<div class="vide">Aucune entreprise.</div>`;
    tous("#listeEnt [data-ent]", e => e.onclick = () => allerA("#/entreprise/" + e.dataset.ent));
  };
  remplir();
  lier("#fQ", () => { filtreEnt.q = $("#fQ").value; remplir(); }, "oninput");
  lier("#fCat", () => { filtreEnt.cat = $("#fCat").value; remplir(); }, "onchange");
  lier("#fAl", () => { filtreEnt.alerte = $("#fAl").checked; remplir(); }, "onchange");
  tous("[data-ent]", e => e.onclick = () => allerA("#/entreprise/" + e.dataset.ent));
  tous("[data-mailp]", b => b.onclick = ev => { ev.stopPropagation(); mailPapiers(b.dataset.mailp); });
  tous("[data-rt]", b => b.onclick = () => { rappelsTous = b.dataset.rt === "1"; vueEntreprises(); });
  lier("#tousMails", () => tousLesMails(aRelancer.filter(e => e.contact_email)));
  lier("#rangerDocs", rangerDocuments);
  lier("#verifReg", () => verifierRegistreTous(true));
}
let rappelsTous = false;
// où en est la demande de pièces d'une entreprise : [texte, couleur]
function suiviDemandes(e) {
  const j = (e.journal_relances || []).filter(r => r.date && joursEntre(r.date, aujourdhui()) <= 90);
  if (!j.length) return ["Pas encore demandé", "p-gris"];
  const der = j.map(r => r.date).sort().pop(), age = joursEntre(der, aujourdhui());
  if (age < 7) return ["Demandé le " + fr(der), "p-bleu"];
  if (j.length >= 3) return [`À appeler (${j.length} demandes)`, "p-rouge"];
  return [`À relancer (demandé le ${fr(der)})`, "p-orange"];
}
// un mail par entreprise, à la suite
function tousLesMails(liste) {
  const faits = new Set();
  const dessiner = () => {
    ouvrirFeuille(`<h3 style="margin-top:0">Demandes de pièces — ${liste.length} entreprise${liste.length > 1 ? "s" : ""}</h3>
      <div class="info">Chaque bouton ouvre le mail prêt dans votre messagerie : relisez, puis Envoyer. Revenez ici pour le suivant.</div>
      <div class="carte">${liste.map(e => `<div class="ligne"><div class="corps"><b>${esc(e.nom)}</b><div class="sous">${esc(e.contact_email)} · ${esc(piecesADemander(e.id).map(b => courtType(b.type)).join(", "))}</div></div>
        ${faits.has(e.id) ? `<span class="pastille p-vert">mail ouvert</span>` : ""}<button class="btn ${faits.has(e.id) ? "sec" : ""} petit" data-m1="${e.id}">${ico("mail")} Écrire</button></div>`).join("")}</div>
      <div class="btns"><button class="btn sec" id="fermer">Fermer</button></div>`, true);
    tous("[data-m1]", b => b.onclick = () => { faits.add(b.dataset.m1); mailPapiers(b.dataset.m1); setTimeout(dessiner, 400); });
    lier("#fermer", () => fermerFeuille());
  };
  dessiner();
}

/* ---------------- fiche d'une entreprise */
/* ---------------- corps de métier : liste de base + ceux ajoutés ici (enregistrés avec les données, sur tous les appareils) */
const estCatPerso = c => ((paramsDA().categories_perso) || []).includes(c);
const caseCategorie = (c, coche) => `<label class="case" style="margin:0;border:0;padding:4px 2px;color:var(--texte)"><input type="checkbox" data-cat="${esc(c)}" ${coche ? "checked" : ""}> ${esc(libLot(c))}${estCatPerso(c) ? ` <a href="#" data-supcat="${esc(c)}" title="Retirer ce corps de métier de la liste" style="color:var(--rouge);text-decoration:none;margin-left:4px">×</a>` : ""}</label>`;
function brancherCategories() {
  tous("[data-supcat]", a => a.onclick = ev => {
    ev.preventDefault(); ev.stopPropagation();
    const c = a.dataset.supcat, n = (data.entreprises || []).filter(x => categoriesEnt(x).includes(c)).length;
    if (n) return alert(`« ${libLot(c)} » est utilisé par ${n} entreprise(s) : décochez-le d'abord chez elles.`);
    if (!confirm(`Retirer « ${libLot(c)} » de la liste des corps de métier ?`)) return;
    modifierParamsDA({categories_perso: (paramsDA().categories_perso || []).filter(x => x !== c)});
    a.closest("label").remove();
  });
  lier("#eAjCat", () => {
    const v = (prompt("Nouveau corps de métier (ex. : Étanchéité, Climatisation, Ferronnerie) :", "") || "").trim();
    if (!v) return;
    const existe = toutesCategories().find(c => normT(c) === normT(v) || normT(libLot(c)) === normT(v));
    if (existe) {
      const cb = document.querySelector(`[data-cat="${CSS.escape(existe)}"]`);
      if (cb) { cb.checked = true; cb.closest("label").scrollIntoView({block: "nearest"}); }
      return toast(`« ${libLot(existe)} » existe déjà : coché`);
    }
    const c = v.toUpperCase();
    modifierParamsDA({categories_perso: [...(paramsDA().categories_perso || []), c]});
    $("#eCats").insertAdjacentHTML("beforeend", caseCategorie(c, true));
    brancherCategories();
    toast(`« ${libLot(c)} » ajouté et coché — pensez à enregistrer l'entreprise`, 4000);
  });
}
function nouvelleEntreprise() { return {id: nouvelId(), nom: "", siren: "", adresse: "", notes: "", contact_nom: "", contact_email: "", telephone: "", categories: [], note: 0, cree_le: aujourdhui()}; }
function vueFicheEntreprise(id) {
  const nouv = id === "nouvelle", e = nouv ? nouvelleEntreprise() : ent(id);
  if (!e) return allerA("#/entreprises");
  entete(nouv ? "Nouvelle entreprise" : e.nom, `<a href="#/">Accueil</a> › <a href="#/entreprises">Entreprises</a> › ${nouv ? "Nouvelle" : esc(e.nom)}`,
    nouv ? "" : `<button class="btn sec" id="mailP">${ico("mail")}<span class="txt-l">Demander les pièces</span></button>`);
  const reg = (e.registre || {}), f = reg.fiche || {}, dec = e.decennale_contrat || {};
  let h = `<div class="grille g2e"><div><h2>Coordonnées</h2><div class="carte pad">
    <div class="grille2"><div><label>Nom</label><input id="eNom" value="${esc(e.nom)}"></div><div><label>SIREN</label><input id="eSiren" inputmode="numeric" value="${esc(e.siren)}"></div></div>
    <label>Adresse</label><input id="eAdr" value="${esc(e.adresse)}">
    <div class="grille2"><div><label>Contact</label><input id="eCont" value="${esc(e.contact_nom)}"></div><div><label>Gérant (pour les contrats)</label><input id="eGer" value="${esc(e.gerant || "")}" placeholder="${esc(((f.dirigeants || [])[0] || "").replace(/\s*\(.*$/, ""))}"></div>
    <div><label>E-mail</label><input id="eMail" type="email" value="${esc(e.contact_email)}"></div><div><label>Téléphone</label><input id="eTel" type="tel" value="${esc(e.telephone || "")}"></div>
    <div><label>SIRET</label><input id="eSiret" value="${esc(e.siret || f.siret || "")}"></div><div><label>Note</label><div class="seg" id="eNote">${[0, 1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${noteEnt(e) === n ? "on" : ""}">${n ? n + "★" : "—"}</button>`).join("")}</div></div></div>
    <label>Corps de métier</label><div class="lots-grille" id="eCats" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 10px">${[...new Set([...toutesCategories(), ...categoriesEnt(e)])].map(c => caseCategorie(c, categoriesEnt(e).includes(c))).join("")}</div>
    <div class="ajout"><button class="btn sec petit" id="eAjCat" type="button">${ico("plus")} Ajouter un corps de métier</button><span class="sous" style="margin-left:8px">× = retirer un corps de métier ajouté (s'il n'est plus utilisé)</span></div>
    <label>Notes</label><textarea id="eNotes" style="min-height:70px">${esc(e.notes || "")}</textarea>
    <div class="btns"><button class="btn" id="eOk">Enregistrer</button>${nouv ? `<a class="btn sec" href="#/entreprises">Annuler</a>` : `<button class="btn danger" id="eSup">Supprimer</button>`}</div></div>`;
  if (!nouv) {
    h += `<h2>Registre des entreprises</h2><div class="carte pad">${f.nom ? `<b>${esc(f.nom_complet || f.nom)}</b> <span class="pastille ${f.etat === "active" ? "p-vert" : "p-rouge"}">${f.etat === "active" ? "Active" : "Fermée"}</span>
      <div class="sous">${esc(f.adresse || "")}</div><div class="sous">${esc((f.dirigeants || []).join(" · "))}</div>
      <div class="sous">Activité ${esc(f.activite || "")} · créée le ${fr(f.date_creation)}${reg.verifie_le ? " · vérifié le " + fr(reg.verifie_le) : ""}</div>
      ${reg.alerte ? `<div class="alerte">${esc(reg.alerte)}</div>` : ""}` : `<div class="sous">Pas encore vérifiée au registre.</div>`}
      <div class="btns"><button class="btn sec petit" id="eReg">Mettre à jour depuis le registre (SIREN)</button>${e.siren ? `<a class="btn sec petit" target="_blank" href="https://annuaire-entreprises.data.gouv.fr/entreprise/${esc(e.siren.replace(/\D/g, ""))}">Voir la fiche</a>` : ""}</div></div>
      <h2>Décennale (pour les contrats)</h2><div class="carte pad"><div class="grille2"><div><label>Assureur</label><input id="dAss" value="${esc(dec.assureur || "")}"></div><div><label>N° de police</label><input id="dPol" value="${esc(dec.police || "")}"></div>
      <div><label>Début</label><input id="dDeb" value="${esc(dec.debut || "")}" placeholder="JJ/MM/AAAA"></div><div><label>Fin</label><input id="dFin" value="${esc(dec.fin || "")}" placeholder="JJ/MM/AAAA"></div></div>
      <div class="sous">Laissé vide : repris de l'attestation décennale rangée ci-contre.</div></div>`;
  }
  h += `</div><div>`;
  if (!nouv) {
    h += `<h2>Pièces administratives</h2><div class="carte"><table class="tableau"><tbody>${bilanEnt(e.id).map(b => `<tr>
      <td><b>${esc(courtType(b.type))}</b><div class="sous">${esc(b.txt)}</div></td>
      <td><span class="pastille ${ST_P[b.st][1]}">${ST_P[b.st][0]}</span></td>
      <td class="sous">${b.doc ? (b.doc.date_doc ? "du " + fr(b.doc.date_doc) : "") + (b.doc.fin_validite ? "<br>fin " + fr(b.doc.fin_validite) : "") : ""}</td>
      <td style="white-space:nowrap">${b.doc ? lienDA(b.doc.fichier, ico("fichier")) : ""}
        <button class="btn sec petit" data-ajp="${esc(b.type)}" title="Ranger un nouveau document">${ico("plus")}</button>
        ${b.doc ? `<button class="btn sec petit" data-dates="${b.doc.id}" title="Dates">${ico("edit")}</button>` : TYPES_P[b.type] ? `<button class="btn sec petit" data-non="${esc(b.type)}" title="Pas nécessaire / nécessaire">${b.st === "non_concerne" ? "Nécessaire" : "Pas néc."}</button>` : ""}</td></tr>`).join("")}</tbody></table>
      <div class="ajout"><button class="btn sec petit" id="ajAutre">${ico("plus")} Autre pièce</button><button class="btn sec petit" id="ajLire">${ico("ia")} Ranger et lire avec Claude</button></div>
      ${piecesDe(e.id, null, true).some(d => !d.actif) ? `<details class="archive"><summary>Anciennes versions (${piecesDe(e.id, null, true).filter(d => !d.actif).length})</summary>
        ${piecesDe(e.id, null, true).filter(d => !d.actif).map(d => `<div class="ligne"><div class="corps">${esc(courtType(d.type))} ${d.date_doc ? "du " + fr(d.date_doc) : ""}<div class="sous">${esc(String(d.fichier).split("\\").pop())}</div></div>${lienDA(d.fichier)}</div>`).join("")}</details>` : ""}</div>`;
    const aff = [];
    for (const o of data.operations || []) for (const m of o.marches || []) if (m.entreprise_id === e.id) aff.push([o.affaire_id, `${libLot(m.lot)} : marché ${etatM(m.etat)[1].toLowerCase()}${m.ttc ? " · " + euros(m.ttc, 2) + " TTC" : ""}`]);
    for (const c of data.consultations || []) for (const l of c.lots || []) for (const x of l.entreprises || []) if (x.eid === e.id) aff.push([c.affaire_id, `${libLot(l.lot)} : consultation, ${(ETATS_C[x.etat] || ["?"])[0].toLowerCase()}`]);
    h += `<h2>Affaires</h2><div class="carte">${aff.map(([id, t]) => { const a = affaire(id); return `<div class="ligne" data-aller="${id}"><div class="corps"><div class="titre">${esc(a ? a.nom : "?")}</div><div class="sous">${esc(t)}</div></div></div>`; }).join("") || `<div class="vide">Aucune affaire.</div>`}</div>`;
    const j = (e.journal_relances || []).slice(-6).reverse();
    if (j.length) h += `<h2>Dernières demandes de pièces</h2><div class="carte">${j.map(r => `<div class="ligne"><div class="corps">${fr(r.date)} — ${esc(r.objet || "")}<div class="sous">${esc((r.types || []).map(courtType).join(", "))}</div></div></div>`).join("")}</div>`;
  }
  h += `</div></div>`;
  vue(h);
  brancherLiensDA();
  brancherCategories();
  let note = noteEnt(e);
  tous("#eNote button", b => b.onclick = () => { note = +b.dataset.n; tous("#eNote button", x => x.classList.toggle("on", x === b)); });
  $("#eOk").onclick = () => {
    const nom = $("#eNom").value.trim(); if (!nom) return toast("Indiquez le nom");
    Object.assign(e, {nom, siren: $("#eSiren").value.replace(/\s/g, ""), adresse: $("#eAdr").value.trim(), contact_nom: $("#eCont").value.trim(), gerant: $("#eGer").value.trim(),
      contact_email: $("#eMail").value.trim(), telephone: $("#eTel").value.trim(), siret: $("#eSiret").value.replace(/\s/g, ""), note,
      categories: [...document.querySelectorAll("[data-cat]")].filter(c => c.checked).map(c => c.dataset.cat), notes: $("#eNotes").value});
    if ($("#dAss")) e.decennale_contrat = {assureur: $("#dAss").value.trim(), police: $("#dPol").value.trim(), debut: $("#dDeb").value.trim(), fin: $("#dFin").value.trim()};
    if (nouv) (data.entreprises = data.entreprises || []).push(e);
    enregistrer(e); toast("Entreprise enregistrée"); allerA("#/entreprise/" + e.id);
  };
  lier("#eSup", () => {
    const n = [...(data.operations || [])].some(o => o.marches.some(m => m.entreprise_id === e.id));
    if (!confirm(`Supprimer « ${e.nom} » ?${n ? "\nAttention : elle a des marchés." : ""}\n(les fichiers restent dans OneDrive)`)) return;
    supprimer("entreprises", e.id); allerA("#/entreprises");
  });
  lier("#mailP", () => mailPapiers(e.id));
  tous("[data-aller]", x => x.onclick = () => { choisirAffaire(x.dataset.aller); allerA("#/act"); });
  lier("#eReg", () => registre(e));
  tous("[data-ajp]", b => b.onclick = () => ajouterPiece(e, b.dataset.ajp));
  lier("#ajAutre", () => { const t = prompt("Nom de la pièce (ex. Qualibat, Attestation RGE)"); if (t && t.trim()) ajouterPiece(e, t.trim()); });
  lier("#ajLire", () => ajouterPiece(e, null, true));
  tous("[data-dates]", b => b.onclick = () => datesPiece((data.pieces || []).find(d => d.id === b.dataset.dates)));
  tous("[data-non]", b => b.onclick = () => { const t = b.dataset.non; e.non_concernes = e.non_concernes || []; const i = e.non_concernes.indexOf(t); if (i >= 0) e.non_concernes.splice(i, 1); else e.non_concernes.push(t); enregistrer(e); rendre(); });
}

// range un document (choisi sur l'appareil) dans le dossier de l'entreprise ; l'ancien passe dans les anciennes versions
async function ajouterPiece(e, type, lire) {
  const [f] = await choisirFichiers({accept: ".pdf,image/*", multiple: false});
  if (!f) return;
  let infos = {}, lu = null;
  if (lire || !type) {
    try { toast("Lecture du document par Claude…", 60000); lu = await lireAvecClaude(f, CONSIGNE_PIECE); toast("Document lu"); }
    catch (err) { toast(err.message, 5000); }
    if (lu && !type) type = TYPES_P[lu.type] ? lu.type : null;
    if (!type) { type = prompt("Type de pièce (kbis, urssaf, fiscale, decennale, rc, rib, ou un autre nom)", "kbis"); if (!type) return; }
    if (lu) { if (lu.assureur) infos.assureur = lu.assureur; if (lu.police) infos.police = lu.police; infos.lu_par = "claude"; }
  }
  const dd = await demanderDates(type, lu ? dateIso(lu.date_doc) : "", lu ? dateIso(lu.fin_validite) : "");
  if (!dd) return;
  try { await rangerPiece(e, f, type, dd, infos); rendre(); } catch (err) { toast(err.message, 6000); }
}
// range le fichier f comme pièce « type » de l'entreprise e ; dd = {date_doc, fin}
async function rangerPiece(e, f, type, dd, infos = {}) {
  {
    const court = courtType(type), date = dd.date_doc || aujourdhui();
    const rel = await deposerDA(f, `${nomFichierDA(e.nom)}/${nomFichierDA(court)}`, `${date} - ${court} - ${e.nom}`);
    for (const a of piecesDe(e.id, type)) { a.actif = false; a.archive_le = aujourdhui(); a.modifie_le = horodatage(); }
    const d = {id: nouvelId(), entreprise_id: e.id, type, fichier: rel, nom_origine: f.name, date_doc: dd.date_doc, fin_validite: dd.fin || finParDefaut(type, dd.date_doc),
      ajoute_le: aujourdhui(), actif: true, infos: Object.assign(infos, dd.fin ? {} : {fin_calculee: true})};
    (data.pieces = data.pieces || []).push(d);
    if (type === "decennale" && (infos.assureur || infos.police)) e.decennale_contrat = Object.assign(e.decennale_contrat || {}, {assureur: infos.assureur || "", police: infos.police || "", debut: fr(dd.date_doc), fin: fr(d.fin_validite)});
    enregistrer(d, e, ...piecesDe(e.id, type, true));
    return d;
  }
}
/* « Ranger des documents » : plusieurs PDF ou photos d'un coup. Claude reconnaît le type de pièce,
   l'entreprise (SIREN ou nom) et les dates ; vous vérifiez puis rangez. */
async function rangerDocuments() {
  const fs = await choisirFichiers({accept: ".pdf,image/*", multiple: true});
  if (!fs.length) return;
  const sirenDe = t => String(t || "").replace(/\D/g, "").slice(0, 9);
  const lignes = [];
  for (const [i, f] of fs.entries()) {
    toast(`Lecture par Claude ${i + 1}/${fs.length} : ${f.name}…`, 120000);
    let lu = {};
    try { lu = await lireAvecClaude(f, CONSIGNE_PIECE) || {}; } catch (err) { lu = {erreur: err.message}; if (/clé API/i.test(err.message)) { toast(err.message, 6000); return; } }
    const sir = sirenDe(lu.siren);
    const e = (data.entreprises || []).find(x => sir.length === 9 && sirenDe(x.siren) === sir)
      || (lu.entreprise && (data.entreprises || []).find(x => normT(x.nom) && (normT(x.nom) === normT(lu.entreprise) || normT(lu.entreprise).includes(normT(x.nom)))));
    lignes.push({f, lu, eid: e ? e.id : (lu.entreprise ? "+" : ""), type: TYPES_P[lu.type] ? lu.type : "", date_doc: dateIso(lu.date_doc), fin: dateIso(lu.fin_validite), ok: true});
  }
  toast(`${fs.length} document(s) lu(s) : vérifiez puis rangez`, 3000);
  const ents = [...(data.entreprises || [])].sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
  ouvrirFeuille(`<h3 style="margin-top:0">Ranger ${lignes.length} document${lignes.length > 1 ? "s" : ""}</h3>
    <div class="info">Vérifiez l'entreprise, le type et les dates de chaque document. Fin vide : calculée (Kbis 3 mois, attestations 6 mois, assurances 1 an). L'ancienne version passe dans les archives de l'entreprise.</div>
    <div class="defile"><table class="tableau"><thead><tr><th></th><th>Document</th><th>Entreprise</th><th>Type</th><th>Date</th><th>Fin</th></tr></thead><tbody>
    ${lignes.map((l, i) => `<tr><td><input type="checkbox" data-rok="${i}" checked style="width:auto"></td>
      <td style="min-width:140px"><b>${esc(court(l.f.name, 40))}</b>${l.lu.erreur ? `<div class="sous" style="color:var(--rouge)">non lu : ${esc(l.lu.erreur)}</div>` : l.lu.entreprise ? `<div class="sous">lu : ${esc(l.lu.entreprise)}${l.lu.siren ? " · " + esc(l.lu.siren) : ""}</div>` : ""}</td>
      <td><select data-rent="${i}" style="min-width:170px"><option value="">— choisir —</option>${l.lu.entreprise ? `<option value="+" ${l.eid === "+" ? "selected" : ""}>+ Créer « ${esc(l.lu.entreprise)} »</option>` : ""}
        ${ents.map(e => `<option value="${e.id}" ${l.eid === e.id ? "selected" : ""}>${esc(e.nom)}</option>`).join("")}</select></td>
      <td><select data-rty="${i}"><option value="">— type —</option>${ORDRE_P.map(t => `<option value="${t}" ${l.type === t ? "selected" : ""}>${esc(courtType(t))}</option>`).join("")}<option value="?">Autre…</option></select></td>
      <td><input type="date" data-rdd="${i}" value="${esc(l.date_doc)}"></td><td><input type="date" data-rfin="${i}" value="${esc(l.fin)}"></td></tr>`).join("")}</tbody></table></div>
    <div class="btns"><button class="btn" id="rOk">Ranger les documents cochés</button><button class="btn sec" id="rAn">Annuler</button></div>`, true);
  lier("#rAn", () => fermerFeuille());
  tous("[data-rty]", sel => sel.onchange = () => { if (sel.value !== "?") return; const t = prompt("Nom de la pièce (ex. Qualibat, Attestation RGE)"); if (t && t.trim()) { const o = document.createElement("option"); o.value = o.textContent = t.trim(); sel.appendChild(o); sel.value = t.trim(); } else sel.value = ""; });
  lier("#rOk", async () => {
    for (const [i, l] of lignes.entries()) {
      l.ok = $(`[data-rok="${i}"]`).checked; l.eid = $(`[data-rent="${i}"]`).value; l.type = $(`[data-rty="${i}"]`).value;
      l.date_doc = $(`[data-rdd="${i}"]`).value; l.fin = $(`[data-rfin="${i}"]`).value;
      if (l.ok && (!l.eid || !l.type || l.type === "?")) return toast(`${l.f.name} : choisissez l'entreprise et le type`, 5000);
    }
    $("#rOk").disabled = true; edition = true;
    let n = 0;
    try {
      for (const l of lignes.filter(x => x.ok)) {
        let e = ent(l.eid);
        if (l.eid === "+") {
          e = (data.entreprises || []).find(x => normT(x.nom) === normT(l.lu.entreprise));
          if (!e) { e = Object.assign(nouvelleEntreprise(), {nom: String(l.lu.entreprise).trim(), siren: sirenDe(l.lu.siren)}); (data.entreprises = data.entreprises || []).push(e); enregistrer(e); }
        }
        const infos = {lu_par: "claude"}; if (l.lu.assureur) infos.assureur = l.lu.assureur; if (l.lu.police) infos.police = l.lu.police;
        if (!l.fin) infos.fin_calculee = true;
        await rangerPiece(e, l.f, l.type, {date_doc: l.date_doc, fin: l.fin}, infos); n++;
      }
      toast(`${n} document(s) rangé(s)`, 4000);
    } catch (err) { toast(err.message, 7000); }
    finally { edition = false; fermerFeuille(); }
  });
}
function demanderDates(type, dateDoc = "", fin = "") {
  return new Promise(ok => {
    ouvrirFeuille(`<h3 style="margin-top:0">${esc(nomType(type))}</h3>${TYPES_P[type] && TYPES_P[type].aide ? `<div class="sous">${esc(TYPES_P[type].aide)}</div>` : ""}
      <div class="grille2"><div><label>Date du document</label><input type="date" id="ddD" value="${esc(dateDoc)}"></div><div><label>Fin de validité</label><input type="date" id="ddF" value="${esc(fin)}"></div></div>
      <div class="sous">Fin vide : calculée (Kbis 3 mois, attestations 6 mois, assurances 1 an).</div>
      <div class="btns"><button class="btn" id="ddOk">Valider</button><button class="btn sec" id="ddAn">Annuler</button></div>`);
    $("#ddOk").onclick = () => { const r = {date_doc: $("#ddD").value, fin: $("#ddF").value}; fermerFeuille(true); ok(r); };
    $("#ddAn").onclick = () => { fermerFeuille(true); ok(null); };
  });
}
async function datesPiece(d) {
  if (!d) return;
  const r = await demanderDates(d.type, dateIso(d.date_doc), dateIso(d.fin_validite));
  if (!r) return;
  d.date_doc = r.date_doc; d.fin_validite = r.fin || finParDefaut(d.type, r.date_doc); enregistrer(d); rendre();
}
// fiche du registre national (API publique recherche-entreprises)
async function registre(e) {
  if (!String(e.siren || "").replace(/\D/g, "") && !e.nom) return toast("Indiquez le SIREN ou le nom");
  try {
    toast("Interrogation du registre…", 20000);
    if (!(await registreMaj(e))) return toast("Introuvable au registre", 4000);
    enregistrer(e); toast("Fiche du registre mise à jour"); rendre();
  } catch (err) { toast("Registre inaccessible : " + err.message, 5000); }
}
// met à jour e.registre depuis l'API publique ; renvoie false si introuvable (lève une erreur si le registre ne répond pas)
async function registreMaj(e) {
  const siren = String(e.siren || "").replace(/\D/g, "");
  const q = siren.length === 9 ? siren : e.nom;
  {
    const r = await fetch("https://recherche-entreprises.api.gouv.fr/search?q=" + encodeURIComponent(q) + "&per_page=5");
    if (!r.ok) throw new Error("registre : erreur " + r.status);
    const j = await r.json(), res = (j.results || []).find(x => !siren || x.siren === siren) || (j.results || [])[0];
    if (!res) return false;
    const s = res.siege || {}, fiche = {nom: res.nom_raison_sociale || res.nom_complet, nom_complet: res.nom_complet, forme: res.nature_juridique, adresse: s.adresse || "",
      etat: res.etat_administratif === "A" ? "active" : "fermee", dirigeants: (res.dirigeants || []).map(d => `${[d.prenoms, d.nom].filter(Boolean).join(" ") || d.denomination || ""} (${d.qualite || ""})`),
      activite: res.activite_principale, siret: s.siret, date_creation: res.date_creation, date_fermeture: res.date_fermeture || null, src: "moe"};
    const ancien = (e.registre || {}).fiche || {}, chg = [];
    // comparaison seulement avec une fiche lue de la même façon (pas avec l'ancien format de DossierAdmin)
    if (ancien.src === "moe" && ancien.adresse && ancien.adresse !== fiche.adresse) chg.push("adresse");
    if (ancien.src === "moe" && JSON.stringify(ancien.dirigeants) !== JSON.stringify(fiche.dirigeants)) chg.push("dirigeants");
    e.registre = Object.assign(e.registre || {}, {fiche, verifie_le: aujourdhui(), lien: "https://annuaire-entreprises.data.gouv.fr/entreprise/" + res.siren,
      alerte: fiche.etat !== "active" ? "Entreprise FERMÉE au registre" : chg.length ? "Changement au registre (" + chg.join(", ") + ") : demander un Kbis récent" : null});
    if (!e.siren) e.siren = res.siren;
    if (!e.adresse) e.adresse = fiche.adresse;
    if (!e.siret) e.siret = fiche.siret || "";
    return true;
  }
}
// vérification au registre de toutes les entreprises (bouton, et automatiquement une fois par mois)
let verifRegEnCours = false;
async function verifierRegistreTous(manuel) {
  if (verifRegEnCours || !navigator.onLine) return;
  const r = reglages();
  if (!manuel && r.registre_le && joursEntre(r.registre_le, aujourdhui()) < 30) return;
  const liste = (data.entreprises || []).filter(e => String(e.siren || "").replace(/\D/g, "").length === 9
    && (manuel || !(e.registre || {}).verifie_le || joursEntre((e.registre || {}).verifie_le, aujourdhui()) >= 28));
  verifRegEnCours = true;
  const alertes = []; let n = 0, err = 0;
  try {
    for (const e of liste) {
      if (manuel) toast(`Registre : ${++n}/${liste.length} — ${e.nom}`, 20000);
      const avant = (e.registre || {}).alerte;
      try { if (await registreMaj(e)) { enregistrer(e); if (e.registre.alerte && e.registre.alerte !== avant) alertes.push(`${e.nom} : ${e.registre.alerte}`); } }
      catch (x) { if (++err >= 3) break; }
      await new Promise(ok => setTimeout(ok, 350));
    }
    if (err < 3) { const r2 = reglages(); r2.registre_le = aujourdhui(); ecrireReglages(r2); }
  } finally { verifRegEnCours = false; }
  if (alertes.length) toast("Registre — " + alertes.join(" · "), 12000);
  else if (manuel) toast(err >= 3 ? "Registre inaccessible pour le moment" : `Registre vérifié : ${liste.length} entreprise(s), aucun changement`, 6000);
  rafraichir();
}
