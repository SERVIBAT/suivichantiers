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
  const aRelancer = toutes.filter(e => eng.has(e.id) && !etatPapiers(e.id).ok);
  let h = "";
  if (!toutes.length) h += `<div class="info">Aucune entreprise. Les entreprises de DossierAdmin se reprennent dans <a href="#/reglages">Réglages › Reprendre les données de DossierAdmin</a>.</div>`;
  if (aRelancer.length) h += `<div class="carte"><div class="carte-tete"><b>Papiers à demander</b><span class="sous">entreprises engagées sur une affaire</span></div>
    ${aRelancer.map(e => { const p = etatPapiers(e.id); return `<div class="ligne" data-ent="${e.id}"><div class="corps"><div class="titre">${esc(e.nom)}</div>
      <div class="sous">${esc(piecesADemander(e.id).map(b => courtType(b.type) + " : " + ST_P[b.st][0].toLowerCase()).join(" · "))}</div></div>
      <span class="pastille ${p.classe}">${esc(p.texte)}</span>${e.contact_email ? `<button class="btn sec petit" data-mailp="${e.id}">${ico("mail")} Demander</button>` : ""}</div>`; }).join("")}</div>`;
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
}

/* ---------------- fiche d'une entreprise */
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
    <label>Corps de métier</label><div class="lots-grille" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 10px">${toutesCategories().map(c => `<label class="case" style="margin:0;border:0;padding:4px 2px;color:var(--texte)"><input type="checkbox" data-cat="${esc(c)}" ${categoriesEnt(e).includes(c) ? "checked" : ""}> ${esc(libLot(c))}</label>`).join("")}</div>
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
  try {
    const court = courtType(type), date = dd.date_doc || aujourdhui();
    const rel = await deposerDA(f, `${nomFichierDA(e.nom)}/${nomFichierDA(court)}`, `${date} - ${court} - ${e.nom}`);
    for (const a of piecesDe(e.id, type)) { a.actif = false; a.archive_le = aujourdhui(); a.modifie_le = horodatage(); }
    const d = {id: nouvelId(), entreprise_id: e.id, type, fichier: rel, nom_origine: f.name, date_doc: dd.date_doc, fin_validite: dd.fin || finParDefaut(type, dd.date_doc),
      ajoute_le: aujourdhui(), actif: true, infos: Object.assign(infos, dd.fin ? {} : {fin_calculee: true})};
    (data.pieces = data.pieces || []).push(d);
    if (type === "decennale" && (infos.assureur || infos.police)) e.decennale_contrat = Object.assign(e.decennale_contrat || {}, {assureur: infos.assureur || "", police: infos.police || "", debut: fr(dd.date_doc), fin: fr(d.fin_validite)});
    enregistrer(d, e, ...piecesDe(e.id, type, true)); rendre();
  } catch (err) { toast(err.message, 6000); }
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
  const siren = String(e.siren || "").replace(/\D/g, "");
  const q = siren.length === 9 ? siren : e.nom;
  if (!q) return toast("Indiquez le SIREN ou le nom");
  try {
    toast("Interrogation du registre…", 20000);
    const r = await fetch("https://recherche-entreprises.api.gouv.fr/search?q=" + encodeURIComponent(q) + "&per_page=5");
    const j = await r.json(), res = (j.results || []).find(x => !siren || x.siren === siren) || (j.results || [])[0];
    if (!res) return toast("Introuvable au registre", 4000);
    const s = res.siege || {}, fiche = {nom: res.nom_raison_sociale || res.nom_complet, nom_complet: res.nom_complet, forme: res.nature_juridique, adresse: s.adresse || "",
      etat: res.etat_administratif === "A" ? "active" : "fermee", dirigeants: (res.dirigeants || []).map(d => `${[d.prenoms, d.nom].filter(Boolean).join(" ") || d.denomination || ""} (${d.qualite || ""})`),
      activite: res.activite_principale, siret: s.siret, date_creation: res.date_creation, date_fermeture: res.date_fermeture || null};
    const ancien = (e.registre || {}).fiche || {}, chg = [];
    if (ancien.nom && ancien.adresse && ancien.adresse !== fiche.adresse) chg.push("adresse");
    if (ancien.nom && JSON.stringify(ancien.dirigeants) !== JSON.stringify(fiche.dirigeants)) chg.push("dirigeants");
    e.registre = Object.assign(e.registre || {}, {fiche, verifie_le: aujourdhui(), lien: "https://annuaire-entreprises.data.gouv.fr/entreprise/" + res.siren,
      alerte: fiche.etat !== "active" ? "Entreprise FERMÉE au registre" : chg.length ? "Changement au registre (" + chg.join(", ") + ") : demander un Kbis récent" : null});
    if (!e.siren) e.siren = res.siren;
    if (!e.adresse) e.adresse = fiche.adresse;
    if (!e.siret) e.siret = fiche.siret || "";
    enregistrer(e); toast("Fiche du registre mise à jour"); rendre();
  } catch (err) { toast("Registre inaccessible : " + err.message, 5000); }
}
