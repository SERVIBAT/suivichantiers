// Fenêtres ACT (consultations et contrats de travaux) et DET (suivi de chantier et suivi financier)
"use strict";
// lots de la base TOUT TRAVAUX → lots de SuiviChantiers / DossierAdmin
const LOT_SC = {"01": "TERRASSEMENT", "04": "TRAITEMENT DE SOL", "03": "GROS OEUVRE", "05": "GROS OEUVRE", "07": "CHARPENTE COUVERTURE", "08": "CHARPENTE COUVERTURE",
  "06": "PLAFOND ET CLOISONS", "09": "PLAFOND ET CLOISONS", "10": "MENUISERIES", "11": "MENUISERIES", "12": "ELECTRICITE", "13": "PLOMBERIE", "14": "CARRELAGE",
  "15": "PEINTURE", "16": "GOUTTIERE", "18": "VRD", "19": "PISCINE", "20": "ASSAINISSEMENT"};
const phaseFinale = a => Object.values(((a.pro || {}).sel) || {}).some(s => s.on) ? "pro" : Object.values(((a.avp || {}).sel) || {}).some(s => s.on) ? "avp" : null;
// estimation HT par lot « SuiviChantiers » à partir du DQE (AVP ou PRO)
function estimationsParLot(a) {
  const ph = phaseFinale(a); if (!ph) return {};
  const out = {}; for (const [l, v] of Object.entries(totauxDQE(a, ph).lots)) { const k = LOT_SC[l] || (BT.lots[l] || l).toUpperCase(); out[k] = (out[k] || 0) + v.ht; }
  return out;
}
const nbOuVide = v => v === null || v === undefined || v === "" ? "" : String(v).replace(".", ",");
const lireNb = v => { v = String(v ?? "").trim(); return v === "" ? null : nb(v); };
let ongletACT = "";

/* ======================================================================= ACT */
function vueACT() {
  const a = exigerAffaire("act", "ACT — Contrats de travaux");
  if (!a) return;
  if (!["infos", "consultation", "contrats"].includes(ongletACT)) ongletACT = operationsDe(a).length ? "contrats" : consultationsDe(a).length ? "consultation" : "infos";
  // onglet Contrats : un seul tableau par affaire + les entreprises retenues y arrivent automatiquement
  if (ongletACT === "contrats") { const n = synchroMarchesACT(a); if (n) toast(`${n} contrat(s) ajouté(s) depuis les entreprises retenues`, 4000); }
  const cs = consultationsDe(a), os = operationsDe(a), pc = etatPC(a);
  const totM = somme(os.flatMap(o => (o.marches || []).map(m => m.ht))), est = somme(Object.values(estimationsParLot(a)));
  entete("ACT — Assistance aux contrats de travaux", `<a href="#/">Accueil</a> › ${esc(a.nom)} › ACT`);
  let h = selecteurAffaire("act") + `<div class="bandeau">${boutonStatut(a, "act")}<div class="kpis-mini">${est ? `<span>Estimation <b>${euros(est)} HT</b></span>` : ""}${totM ? `<span>Marchés <b>${euros(totM)} HT</b></span>` : ""}</div></div>`;
  h += `<div class="onglets-p">${[["infos", "Informations"], ["consultation", `Consultation${cs.length ? "" : " (à créer)"}`], ["contrats", `Contrats${os.length ? " (" + os.reduce((t, o) => t + (o.marches || []).length, 0) + ")" : ""}`]]
    .map(([k, t]) => `<button data-ong="${k}" class="${ongletACT === k ? "on" : ""}">${t}</button>`).join("")}</div><div id="ongACT"></div>`;
  vue(h);
  brancherSelecteur("act"); brancherStatut(a, "act");
  tous("[data-ong]", b => b.onclick = () => { ongletACT = b.dataset.ong; vueACT(); });
  ({infos: actInfos, consultation: actConsultation, contrats: actContrats})[ongletACT](a, pc);
  brancherLiensDA();
}

function actInfos(a, pc) {
  const ph = phaseFinale(a), est = estimationsParLot(a);
  $("#ongACT").innerHTML = `<div class="grille g2e"><div><h2>Informations pour les contrats</h2><div class="carte pad"><table class="tableau infos">
    <tr><td>Maître d'ouvrage</td><td><b>${esc(a.client.nom || "—")}</b><div class="sous">${esc([a.client.adresse, a.client.cp_ville].filter(Boolean).join(", "))}</div><div class="sous">${esc([a.client.tel, a.client.email].filter(Boolean).join(" · "))}</div></td></tr>
    <tr><td>Adresse des travaux</td><td>${esc([a.adresse_projet, a.commune].filter(Boolean).join(", ") || "—")}</td></tr>
    <tr><td>Cadastre</td><td>${esc(a.cadastre || "—")}</td></tr>
    <tr><td>${LIB_AUTO[autorisation(a)]}</td><td>${pc.valide.numero ? `<b>${esc(pc.valide.numero)}</b>${pc.valide.date ? " du " + fr(pc.valide.date) : ""}` : `<span class="pastille p-jaune">à renseigner dans PC / DP</span>`}</td></tr>
    <tr><td>TVA</td><td>${estReno(a) ? "2,10 % (rénovation · contrat ECM)" : "8,50 % (neuf · contrat CMI)"}</td></tr>
    <tr><td>Dossier DCE</td><td>${a.pro && a.pro.export_le ? "créé le " + fr(a.pro.export_le) : "pas encore créé (PRO-DCE)"}</td></tr></table>
    <div class="btns"><button class="btn sec petit" id="copier">Copier ces informations</button><a class="btn sec petit" href="#/affaire/${a.id}">${ico("edit")} Fiche de l'affaire</a></div></div></div>
    <div><h2>Estimation par lot (${ph ? ph.toUpperCase() : "pas de DQE"})</h2><div class="carte">${Object.keys(est).length ? `<table class="tableau"><tbody>${Object.entries(est).sort((x, y) => ordreLot(x[0]) - ordreLot(y[0])).map(([l, v]) => `<tr><td>${esc(libLot(l))}</td><td class="num">${euros(v, 2)} HT</td></tr>`).join("")}</tbody>
    <tfoot><tr><td><b>Total</b></td><td class="num"><b>${euros(somme(Object.values(est)), 2)} HT</b></td></tr></tfoot></table>${ph ? `<div class="btns" style="padding:0 12px"><button class="btn sec petit" id="xEst">${ico("excel")} Estimatif par lot (Excel)</button></div>` : ""}`
    : `<div class="vide">Faites d'abord le DQE de l'AVP ou du PRO.</div>`}</div></div></div>`;
  lier("#copier", async () => {
    const txt = `Maître d'ouvrage : ${a.client.nom}\n${[a.client.adresse, a.client.cp_ville].filter(Boolean).join(", ")}\nAdresse des travaux : ${[a.adresse_projet, a.commune].filter(Boolean).join(", ")}\nCadastre : ${a.cadastre}\n${LIB_AUTO[autorisation(a)]} : ${pc.valide.numero}${pc.valide.date ? " du " + fr(pc.valide.date) : ""}`;
    try { await navigator.clipboard.writeText(txt); toast("Informations copiées"); } catch (e) { toast("Copie impossible"); }
  });
  lier("#xEst", () => exporterAvecAttente(() => exporterEstimatifLots(a, ph), "Estimatif"));
}

/* ---------------- consultation des entreprises */
function nouvelleConsultation(a) {
  const est = estimationsParLot(a), ch = chantiersSC().find(c => c.id === a.chantier_id);
  const lots = Object.keys(est).length ? Object.keys(est) : ch ? ch.lots || [] : [];
  const c = {id: nouvelId(), affaire_id: a.id, nom: a.nom, adresse: [a.adresse_projet, a.commune].filter(Boolean).join(" - "), client: a.client.nom || "",
    type_contrat: estReno(a) ? "ECM" : "CMI", date_limite: "", suivi_id: a.chantier_id || "", pieces: [], operation_id: "", cree_le: aujourdhui(),
    lots: [...new Set(lots)].sort((x, y) => ordreLot(x) - ordreLot(y)).map(l => ({lot: l, entreprises: [], retenue: "", retenues: [], estimation_ht: est[l] ? Math.round(est[l] * 100) / 100 : null}))};
  (data.consultations = data.consultations || []).push(c); enregistrer(c); return c;
}
function actConsultation(a) {
  const cs = consultationsDe(a);
  if (!cs.length) {
    $("#ongACT").innerHTML = `<div class="carte pad"><p>Aucune consultation pour cette affaire.</p><div class="sous">Les lots et leurs estimations sont repris du DQE (ou des lots du chantier).</div>
      <div class="btns"><button class="btn" id="nvC">${ico("plus")} Créer la consultation</button></div></div>`;
    lier("#nvC", () => { nouvelleConsultation(a); vueACT(); });
    return;
  }
  let h = "";
  for (const c of cs) {
    const {lignes, t} = recapConsultation(c), taux = tauxC(c), ecart = t.n_estim ? t.estim_ht - t.prov_ht : null;
    h += `<div class="carte pad"><div class="fiche-aff"><div><b>Consultation ${esc(c.nom)}</b><div class="sous">${esc(c.adresse || "")}${c.date_limite ? " · remise des offres le " + esc(fr(dateIso(c.date_limite)) || c.date_limite) : ""}</div></div>
      <div class="seg" data-tc="${c.id}">${["CMI", "ECM"].map(k => `<button data-v="${k}" class="${(c.type_contrat || "CMI") === k ? "on" : ""}">${k} · ${String(TVA_C[k]).replace(".", ",")} %</button>`).join("")}</div></div>
      <div class="grille2"><div><label>Date limite de remise des offres</label><input type="date" data-dl="${c.id}" value="${esc(dateIso(c.date_limite))}"></div><div></div></div>
      <div class="btns"><button class="btn sec petit" data-envoi="${c.id}">${ico("mail")} Envoyer le dossier aux entreprises</button><button class="btn sec petit" data-plot="${c.id}">${ico("plus")} Lot</button>
      <button class="btn sec petit" data-xrec="${c.id}">${ico("excel")} Tableau récapitulatif</button><button class="btn" data-mar="${c.id}">Créer les marchés (contrats)</button></div>
      ${(c.pieces || []).length ? `<details class="archive"><summary>Dossier de consultation (${c.pieces.length} pièce${c.pieces.length > 1 ? "s" : ""})</summary>${c.pieces.map(p => `<div class="ligne"><div class="corps">${esc(p.nom)}<div class="sous">${esc(p.categorie || "")}${p.lot ? " · " + esc(libLot(p.lot)) : " · tous les lots"}</div></div>${lienDA(p.fichier)}</div>`).join("")}</details>` : ""}</div>`;
    h += `<div class="carte"><table class="tableau"><thead><tr><th>Lot</th><th>Entreprise retenue</th><th class="num">Proposition HT</th><th class="num">TTC</th><th class="num">Estimation HT</th></tr></thead><tbody>
      ${lignes.map(li => `<tr><td>${li.estim_ht !== null || !li.eid || true ? esc(libLot(li.lot)) : ""}</td><td>${esc(li.entreprise || "—")}${li.base ? ` <span class="pastille ${li.base === "devis" ? "p-vert" : "p-jaune"}">${li.base === "devis" ? "devis définitif" : "offre"}</span>` : ""}</td>
        <td class="num">${li.prov_ht !== null ? euros(li.prov_ht, 2) : ""}</td><td class="num">${li.prov_ttc !== null ? euros(li.prov_ttc, 2) : ""}</td><td class="num">${li.estim_ht ? euros(li.estim_ht, 2) : ""}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="2"><b>Total provisoire</b> <span class="sous">(devis définitif, sinon offre retenue · TVA ${String(taux).replace(".", ",")} %)</span></td><td class="num"><b>${euros(t.prov_ht, 2)}</b></td><td class="num"><b>${euros(t.prov_ttc, 2)}</b></td>
        <td class="num">${t.n_estim ? `${euros(t.estim_ht, 2)}<div class="sous" style="color:${ecart >= 0 ? "var(--vert)" : "var(--rouge)"}">${ecart >= 0 ? "+" : ""}${euros(ecart, 2)}</div>` : ""}</td></tr></tfoot></table></div>`;
    for (const l of [...c.lots].sort((x, y) => ordreLot(x.lot) - ordreLot(y.lot))) {
      const ret = retenuesLot(l), est = +l.estimation_ht || 0;
      h += `<div class="carte"><div class="carte-tete"><b style="flex:1">${esc(libLot(l.lot))}</b><span class="sous">Estimation HT</span><input class="mini" style="width:120px" data-est="${c.id}|${esc(l.lot)}" value="${esc(nbOuVide(l.estimation_ht))}">
        <button class="btn sec petit" data-suplot="${c.id}|${esc(l.lot)}" title="Retirer le lot">${ico("x")}</button></div><div class="defile"><table class="tableau"><tbody>
        ${l.entreprises.map(x => { const e = ent(x.eid) || {nom: "?"}, p = etatPapiers(x.eid), ofs = offresDe(x), of = offreChoisie(x), dv = x.devis || {};
          const ht = dv.ht ?? (of ? of.total_ht : null), ec = est && ht ? (ht - est) / est * 100 : null, k = `${c.id}|${esc(l.lot)}|${x.eid}`;
          return `<tr><td style="min-width:170px"><a href="#/entreprise/${x.eid}"><b>${esc(e.nom)}</b></a><div><span class="pastille ${p.classe}" style="font-size:11px">${esc(p.texte)}</span></div></td>
            <td><select data-etat="${k}" style="min-width:150px">${Object.entries(ETATS_C).map(([v, [lib]]) => `<option value="${v}" ${x.etat === v ? "selected" : ""}>${lib}</option>`).join("")}</select>${x.envoye_le ? `<div class="sous">envoyé le ${fr(x.envoye_le)}</div>` : ""}</td>
            <td style="min-width:150px">${ofs.map(o => `<div>${lienDA(o.fichier)} ${o.libelle ? esc(o.libelle) + " : " : ""}<b>${o.total_ht ? euros(o.total_ht, 2) : "—"}</b> ${ofs.length > 1 ? `<input type="radio" name="or${k}" data-ofr="${k}|${o.id}" ${of && of.id === o.id ? "checked" : ""} title="Offre retenue">` : ""}</div>`).join("") || `<span class="sous">pas d'offre</span>`}
              ${ec !== null ? `<div class="sous" style="color:${ec <= 0 ? "var(--vert)" : "var(--rouge)"}">${ec > 0 ? "+" : ""}${ec.toFixed(1).replace(".", ",")} % / estim.</div>` : ""}</td>
            <td style="min-width:150px">${dv.ht !== undefined && dv.ht !== null ? `${lienDA(dv.fichier)} Devis ${esc(dv.numero || "")}<div><b>${euros(dv.ht, 2)} HT</b> · ${euros(dv.ttc, 2)} TTC</div>` : `<span class="sous">pas de devis définitif</span>`}</td>
            <td style="white-space:nowrap"><button class="btn sec petit" data-aoffre="${k}" title="Ajouter une offre">+ Offre</button> <button class="btn sec petit" data-adevis="${k}" title="Devis définitif">+ Devis</button>
              <label style="display:inline-flex;gap:4px;align-items:center;margin:0 0 0 6px;color:var(--texte)"><input type="checkbox" style="width:auto" data-ret="${k}" ${ret.includes(x.eid) ? "checked" : ""}> Retenue</label>
              <button class="btn sec petit" data-supx="${k}" title="Retirer">${ico("x")}</button></td></tr>`; }).join("") || `<tr><td class="vide">Aucune entreprise consultée.</td></tr>`}</tbody></table></div>
        <div class="ajout"><select data-ajent="${c.id}|${esc(l.lot)}"><option value="">+ Consulter une entreprise…</option>${optionsEntreprises(l.lot, l.entreprises.map(x => x.eid))}</select></div></div>`;
    }
  }
  $("#ongACT").innerHTML = h;
  const trouve = k => { const [cid, lot, eid] = k.split("|"); const c = (data.consultations || []).find(x => x.id === cid), l = c && c.lots.find(x => x.lot === lot); return {c, l, x: l && eid ? l.entreprises.find(y => y.eid === eid) : null}; };
  tous("[data-tc] button", b => b.onclick = () => { const c = (data.consultations || []).find(x => x.id === b.parentNode.dataset.tc); c.type_contrat = b.dataset.v; enregistrer(c); vueACT(); });
  tous("[data-dl]", i => i.onchange = () => { const c = (data.consultations || []).find(x => x.id === i.dataset.dl); c.date_limite = fr(i.value); enregistrer(c); });
  tous("[data-est]", i => i.onchange = () => { const {c, l} = trouve(i.dataset.est); l.estimation_ht = lireNb(i.value); enregistrer(c); vueACT(); });
  tous("[data-suplot]", b => b.onclick = () => { const {c, l} = trouve(b.dataset.suplot); if (l.entreprises.length && !confirm("Retirer ce lot et ses entreprises consultées ?")) return; c.lots.splice(c.lots.indexOf(l), 1); enregistrer(c); vueACT(); });
  tous("[data-plot]", b => b.onclick = () => {
    const c = (data.consultations || []).find(x => x.id === b.dataset.plot), dispo = toutesCategories().filter(k => !c.lots.some(l => l.lot === k));
    const v = prompt("Lot à ajouter :\n" + dispo.map(libLot).join(", "), ""); if (!v) return;
    const k = dispo.find(x => normT(x) === normT(v) || normT(libLot(x)) === normT(v)) || v.trim().toUpperCase();
    c.lots.push({lot: k, entreprises: [], retenue: "", retenues: [], estimation_ht: estimationsParLot(a)[k] || null}); enregistrer(c); vueACT();
  });
  tous("[data-ajent]", s => s.onchange = () => { if (!s.value) return; const {c, l} = trouve(s.dataset.ajent); l.entreprises.push({eid: s.value, etat: "a_envoyer", envoye_le: "", offres: [], devis: null}); enregistrer(c); vueACT(); });
  tous("[data-etat]", s => s.onchange = () => { const {c, l, x} = trouve(s.dataset.etat); x.etat = s.value; if (s.value === "envoye" && !x.envoye_le) x.envoye_le = aujourdhui();
    if (s.value === "retenue" && !retenuesLot(l).includes(x.eid)) ecrireRetenues(l, [...retenuesLot(l), x.eid]); enregistrer(c); vueACT(); });
  tous("[data-ret]", i => i.onchange = () => { const {c, l, x} = trouve(i.dataset.ret); const r = retenuesLot(l).filter(e => e !== x.eid);
    if (i.checked) { r.push(x.eid); x.etat = "retenue"; } else if (x.etat === "retenue") x.etat = offresDe(x).length ? "offre" : "envoye";
    ecrireRetenues(l, r); enregistrer(c); vueACT(); });
  tous("[data-ofr]", i => i.onchange = () => { const p = i.dataset.ofr.split("|"); const {c, x} = trouve(p.slice(0, 3).join("|")); x.offre_retenue = p[3]; enregistrer(c); vueACT(); });
  tous("[data-supx]", b => b.onclick = () => { const {c, l, x} = trouve(b.dataset.supx); if (!confirm(`Retirer ${nomEnt(x.eid)} de ce lot ? (ses fichiers restent dans OneDrive)`)) return;
    l.entreprises.splice(l.entreprises.indexOf(x), 1); ecrireRetenues(l, retenuesLot(l).filter(e => e !== x.eid)); enregistrer(c); vueACT(); });
  tous("[data-aoffre]", b => b.onclick = () => { const r = trouve(b.dataset.aoffre); ajouterOffre(r.c, r.l, r.x); });
  tous("[data-adevis]", b => b.onclick = () => { const r = trouve(b.dataset.adevis); ajouterDevisDefinitif(r.c, r.l, r.x); });
  tous("[data-envoi]", b => b.onclick = () => envoiConsultation((data.consultations || []).find(x => x.id === b.dataset.envoi)));
  tous("[data-xrec]", b => b.onclick = () => exporterAvecAttente(() => exporterRecapConsultation((data.consultations || []).find(x => x.id === b.dataset.xrec)), "Tableau récapitulatif"));
  tous("[data-mar]", b => b.onclick = () => {
    try {
      const c = (data.consultations || []).find(x => x.id === b.dataset.mar);
      if (!c) return alert("Consultation introuvable.");
      const nr = (c.lots || []).reduce((t, l) => t + retenuesLot(l).length, 0);
      if (!nr) return alert("Aucune entreprise n'est cochée « Retenue » dans cette consultation.\nCochez la case « Retenue » en face de l'entreprise choisie pour chaque lot, puis recommencez.");
      const o = operationCible(a, c);
      const n = marchesDepuisConsultation(c, o); enregistrer(c, o);
      toast(`${nr} entreprise(s) retenue(s) → ${n} contrat(s) créé(s)${n < nr ? `, ${nr - n} déjà présent(s) (montants mis à jour)` : ""}`, 5000);
      ongletACT = "contrats"; vueACT();
    } catch (e) { console.error(e); alert("Création des marchés impossible : " + e.message); }
  });
}
function optionsEntreprises(lot, deja = []) {
  const l = (data.entreprises || []).filter(e => !deja.includes(e.id)).sort((x, y) => (categoriesEnt(y).includes(lot) - categoriesEnt(x).includes(lot)) || noteEnt(y) - noteEnt(x) || x.nom.localeCompare(y.nom));
  const du = l.filter(e => categoriesEnt(e).includes(lot)), autres = l.filter(e => !categoriesEnt(e).includes(lot));
  const opt = e => { const p = etatPapiers(e.id); return `<option value="${e.id}">${esc(e.nom)}${noteEnt(e) ? " " + "★".repeat(noteEnt(e)) : ""}${p.ok ? "" : " — papiers pas à jour"}</option>`; };
  return (du.length ? `<optgroup label="${esc(libLot(lot))}">${du.map(opt).join("")}</optgroup>` : "") + `<optgroup label="Autres entreprises">${autres.map(opt).join("")}</optgroup>`;
}
async function ajouterOffre(c, l, x) {
  const [f] = await choisirFichiers({accept: ".pdf,.xlsx,.xls,image/*", multiple: false});
  if (!f) return;
  const e = ent(x.eid) || {nom: "Entreprise"};
  let ht = null;
  if (/pdf|image/i.test(f.type) && reglagesSC().cleClaude) { try { toast("Lecture de l'offre par Claude…", 60000); const r = await lireAvecClaude(f, CONSIGNE_DEVIS); ht = r.ht; } catch (err) { toast(err.message, 4000); } }
  const v = prompt(`Total HT de l'offre de ${e.nom} (${libLot(l.lot)})`, nbOuVide(ht));
  if (v === null) return;
  const lib = offresDe(x).length ? (prompt("Nom de la variante (ex. menuiseries gris anthracite), vide sinon", "") || "") : "";
  try {
    const rel = await deposerDA(f, `Consultations/${nomFichierDA(c.nom)}/Offres/${libLot(l.lot)}/${e.nom}`, `Offre - ${libLot(l.lot)} - ${e.nom}${lib ? " - " + lib : ""}`);
    const ofs = offresDe(x), id = String(Math.max(0, ...ofs.map(o => +o.id || 0)) + 1);
    ofs.push({id, libelle: lib, fichier: rel, recu_le: aujourdhui(), total_ht: lireNb(v), avertissements: [], excel: /xls/i.test(f.name)});
    if (["a_envoyer", "envoye"].includes(x.etat)) x.etat = "offre";
    enregistrer(c); vueACT();
  } catch (err) { toast(err.message, 6000); }
}
async function ajouterDevisDefinitif(c, l, x) {
  const [f] = await choisirFichiers({accept: ".pdf,image/*", multiple: false});
  if (!f) return;
  const e = ent(x.eid) || {nom: "Entreprise"};
  let lu = {};
  if (reglagesSC().cleClaude) { try { toast("Lecture du devis par Claude…", 60000); lu = await lireAvecClaude(f, CONSIGNE_DEVIS); toast("Devis lu : vérifiez"); } catch (err) { toast(err.message, 4000); } }
  const dv = await feuilleDevis(Object.assign({taux_tva: tauxC(c)}, x.devis || {}, Object.fromEntries(Object.entries(lu).filter(([, v]) => v !== null))), `Devis définitif — ${e.nom} · ${libLot(l.lot)}`);
  if (!dv) return;
  try {
    dv.fichier = await deposerDA(f, `Consultations/${nomFichierDA(c.nom)}/Devis définitifs/${libLot(l.lot)} - ${e.nom}`, `Devis définitif - ${libLot(l.lot)} - ${e.nom}`);
    x.devis = dv; enregistrer(c); vueACT();
  } catch (err) { toast(err.message, 6000); }
}
// feuille de saisie / vérification des montants d'un devis
function feuilleDevis(d, titre) {
  return new Promise(ok => {
    ouvrirFeuille(`<h3 style="margin-top:0">${esc(titre)}</h3><div class="grille2">
      <div><label>N° du devis</label><input id="fdN" value="${esc(d.numero || "")}"></div><div><label>Date</label><input id="fdD" value="${esc(d.date || "")}" placeholder="JJ/MM/AAAA"></div>
      <div><label>Montant HT</label><input id="fdH" inputmode="decimal" value="${esc(nbOuVide(d.ht))}"></div><div><label>Taux de TVA (%)</label><input id="fdT" inputmode="decimal" value="${esc(nbOuVide(d.taux_tva))}"></div>
      <div><label>TVA</label><input id="fdV" inputmode="decimal" value="${esc(nbOuVide(d.tva))}"></div><div><label>Montant TTC</label><input id="fdC" inputmode="decimal" value="${esc(nbOuVide(d.ttc))}"></div>
      <div><label>Délai d'exécution</label><input id="fdL" value="${esc(d.delai || "")}"></div></div>
      <label>Objet (travaux)</label><input id="fdO" value="${esc(d.objet || "")}">
      <div class="btns"><button class="btn" id="fdOk">Valider</button><button class="btn sec" id="fdAn">Annuler</button></div>`);
    const calc = () => { const h = lireNb($("#fdH").value), t = lireNb($("#fdT").value); if (h !== null && t !== null) { $("#fdV").value = nbOuVide(Math.round(h * t) / 100); $("#fdC").value = nbOuVide(Math.round(h * (100 + t)) / 100); } };
    $("#fdH").oninput = calc; $("#fdT").oninput = calc;
    $("#fdOk").onclick = () => { const r = {numero: $("#fdN").value.trim(), date: $("#fdD").value.trim(), ht: lireNb($("#fdH").value), taux_tva: lireNb($("#fdT").value), tva: lireNb($("#fdV").value),
      ttc: lireNb($("#fdC").value), delai: $("#fdL").value.trim(), objet: $("#fdO").value.trim(), fichier: d.fichier || ""}; fermerFeuille(true); ok(r); };
    $("#fdAn").onclick = () => { fermerFeuille(true); ok(null); };
  });
}
// envoi du dossier : un mail par entreprise (messagerie de l'appareil), pièces à joindre depuis OneDrive
function envoiConsultation(c) {
  const ids = [...new Set(c.lots.flatMap(l => l.entreprises.map(x => x.eid)))];
  if (!ids.length) return toast("Ajoutez d'abord des entreprises aux lots");
  const lotsDe = eid => c.lots.filter(l => l.entreprises.some(x => x.eid === eid));
  ouvrirFeuille(`<h3 style="margin-top:0">Envoyer le dossier — ${esc(c.nom)}</h3>
    <div class="info">Chaque bouton ouvre un mail prêt dans votre messagerie. Joignez les pièces du dossier (CCTP, DPGF, plans) depuis OneDrive avant d'envoyer.</div>
    ${(c.pieces || []).length ? `<div class="sous" style="margin-bottom:6px">Pièces : ${c.pieces.map(p => lienDA(p.fichier, esc(p.nom))).join(" · ")}</div>` : ""}
    <div class="carte">${ids.map(eid => { const e = ent(eid) || {}, ls = lotsDe(eid), env = ls.every(l => (l.entreprises.find(x => x.eid === eid) || {}).envoye_le);
      return `<div class="ligne"><div class="corps"><b>${esc(e.nom || "?")}</b><div class="sous">${esc(ls.map(l => libLot(l.lot)).join(", "))} · ${esc(e.contact_email || "pas d'e-mail")}</div></div>
      ${env ? `<span class="pastille p-vert">envoyé</span>` : ""}<button class="btn sec petit" data-mailc="${eid}" ${e.contact_email ? "" : "disabled"}>${ico("mail")} Écrire</button></div>`; }).join("")}</div>
    <div class="btns"><button class="btn sec" id="fermer">Fermer</button></div>`, true);
  brancherLiensDA();
  lier("#fermer", () => fermerFeuille());
  tous("[data-mailc]", b => b.onclick = () => {
    const eid = b.dataset.mailc, e = ent(eid), ls = lotsDe(eid), p = piecesADemander(eid);
    const objet = `Consultation ${c.nom} – ${ls.map(l => libLot(l.lot)).join(", ")}`;
    const corps = `Bonjour${e.contact_nom ? " " + e.contact_nom : ""},\n\nNous vous consultons pour le projet ${c.nom}${c.adresse ? " (" + c.adresse + ")" : ""}, lot${ls.length > 1 ? "s" : ""} : ${ls.map(l => libLot(l.lot)).join(", ")}.\n\n`
      + `Vous trouverez ci-joint le dossier de consultation. Merci de vérifier les quantités et de compléter directement le DPGF.\n`
      + (c.date_limite ? `Date limite de remise des offres : ${c.date_limite}.\n` : "")
      + `\nVos papiers administratifs doivent être à jour${p.length ? ". Pièces à nous transmettre :\n" + p.map(lignePiece).join("\n") : " (c'est le cas, merci)."}\n`
      + `\nSi votre offre est retenue, nous vous demanderons votre devis définitif pour établir le contrat.\n\nCordialement,\n${signature()}`;
    for (const l of ls) { const x = l.entreprises.find(y => y.eid === eid); if (x) { if (!x.envoye_le) x.envoye_le = aujourdhui(); if (x.etat === "a_envoyer") x.etat = "envoye"; } }
    enregistrer(c); b.insertAdjacentHTML("beforebegin", `<span class="pastille p-vert">envoyé</span>`);
    ouvrirMail(e.contact_email, objet, corps);
  });
}
async function exporterRecapConsultation(c) {
  const {lignes, t} = recapConsultation(c), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Récapitulatif");
  ws.columns = [{width: 26}, {width: 34}, {width: 16}, {width: 16}, {width: 16}, {width: 16}, {width: 18}];
  ws.addRow([`Consultation ${c.nom}`]).font = {bold: true, size: 14};
  ws.addRow([c.adresse || "", "", "", "", "", "", fr(aujourdhui())]); ws.addRow([]);
  const ent0 = ws.addRow(["Lot", "Entreprise", "Proposition HT", "TTC", "Base", "Estimation HT", "Écart / estim."]);
  ent0.font = {bold: true, color: {argb: "FFFFFFFF"}}; ent0.eachCell(x => x.fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FF1F4E8C"}});
  for (const li of lignes) ws.addRow([libLot(li.lot), li.entreprise || "—", li.prov_ht, li.prov_ttc, li.base === "devis" ? "Devis définitif" : li.base === "offre" ? "Offre" : "Non retenu", li.estim_ht,
    li.estim_ht && li.prov_ht !== null ? (li.prov_ht - li.estim_ht) / li.estim_ht : null]);
  const tot = ws.addRow(["TOTAL", "", t.prov_ht, t.prov_ttc, "", t.n_estim ? t.estim_ht : null, t.n_estim && t.estim_ht ? (t.prov_ht - t.estim_ht) / t.estim_ht : null]); tot.font = {bold: true};
  ws.eachRow((r, i) => { if (i > 4) { [3, 4, 6].forEach(k => r.getCell(k).numFmt = '#,##0.00 "€"'); r.getCell(7).numFmt = "0.0%"; } });
  // une feuille par lot : toutes les offres
  for (const l of c.lots) {
    const w = wb.addWorksheet(libLot(l.lot).slice(0, 28).replace(/[\\/?*[\]:]/g, " ")); w.columns = [{width: 34}, {width: 18}, {width: 18}, {width: 18}, {width: 20}];
    w.addRow([libLot(l.lot), "", "Estimation HT", +l.estimation_ht || null]).font = {bold: true};
    const t2 = w.addRow(["Entreprise", "Offre HT", "Devis définitif HT", "Devis TTC", "État"]); t2.font = {bold: true};
    const vals = l.entreprises.map(x => (offreChoisie(x) || {}).total_ht).filter(v => v > 0), mini = Math.min(...vals), maxi = Math.max(...vals);
    for (const x of l.entreprises) for (const o of (offresDe(x).length ? offresDe(x) : [{}])) {
      const r = w.addRow([nomEnt(x.eid) + (o.libelle ? " – " + o.libelle : ""), o.total_ht || null, (x.devis || {}).ht ?? null, (x.devis || {}).ttc ?? null, (ETATS_C[x.etat] || [""])[0]]);
      [2, 3, 4].forEach(k => r.getCell(k).numFmt = '#,##0.00 "€"');
      if (vals.length > 1 && o.total_ht === mini) r.getCell(2).fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FFD9F2DF"}};
      if (vals.length > 1 && o.total_ht === maxi) r.getCell(2).fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FFFBE1DF"}};
    }
  }
  telecharger(new Blob([await wb.xlsx.writeBuffer()]), `Récapitulatif - ${nomDossier(c.nom)}.xlsx`);
}

/* ---------------- contrats de travaux (marchés) */
function actContrats(a) {
  const os = operationsDe(a);
  if (!os.length) {
    const c = consultationsDe(a).find(x => x.lots.some(l => retenuesLot(l).length));
    $("#ongACT").innerHTML = `<div class="carte pad"><p>Aucun contrat pour cette affaire.</p><div class="btns">${c ? `<button class="btn" id="depC">Créer les marchés depuis la consultation</button>` : ""}
      <button class="btn ${c ? "sec" : ""}" id="nvO">${ico("plus")} Créer les contrats de cette affaire</button></div></div>`;
    lier("#nvO", () => { const o = nouvelleOperation(a); enregistrer(o); vueACT(); });
    lier("#depC", () => { const o = operationCible(a, c); marchesDepuisConsultation(c, o); enregistrer(c, o); vueACT(); });
    return;
  }
  let h = "";
  for (const o of os) {
    const cl = o.client || {}, chn = o.chantier || {}, pm = o.permis || {};
    const tHT = somme(o.marches.map(m => m.ht)), tTTC = somme(o.marches.map(m => m.ttc));
    h += `<div class="carte pad"><div class="fiche-aff"><div><b>Contrats — ${esc(o.nom)}</b> <span class="pastille p-bleu">${o.type === "ECM" ? "ECM · TVA 2,1 %" : "CMI · TVA 8,5 %"}</span>
      <div class="sous">${esc(cl.nom || "client ?")} · ${esc([chn.adresse, chn.commune].filter(Boolean).join(", ") || "adresse du chantier ?")}${chn.cadastre ? " · cadastre " + esc(chn.cadastre) : ""}</div>
      <div class="sous">${pm.numero ? "Permis " + esc(pm.numero) + (pm.date ? " du " + esc(pm.date) : "") : "Permis non renseigné"}${pm.fichier ? " " + lienDA(pm.fichier) : ""}</div></div>
      <button class="btn sec petit" data-mod-op="${o.id}">${ico("edit")} Modifier</button></div>
      <div class="btns">${consultationsDe(a).some(c => c.lots.some(l => retenuesLot(l).length)) ? `<button class="btn sec petit" data-majc="${o.id}" title="Reprend les devis et montants des entreprises retenues dans la consultation">Mettre à jour depuis la consultation</button>` : ""}<button class="btn sec petit" data-nvm="${o.id}">${ico("plus")} Marché</button><button class="btn sec petit" data-mailcl="${o.id}">${ico("mail")} Mail au client</button>
      <button class="btn sec petit" data-xop="${o.id}">${ico("excel")} Tableau des marchés</button>${o.marches.length ? `<button class="btn petit" data-ctous="${o.id}">Fabriquer les contrats Word</button>` : ""}<button class="btn sec petit" data-cmod="${o.id}">${ico("edit")} Modèle de contrat ${o.type === "ECM" ? "ECM" : "CMI"}</button>${os.length > 1 ? `<button class="btn danger petit" data-supop="${o.id}">Supprimer ce groupe de contrats</button>` : ""}</div>
      <div class="sous">Bouton « Word » sur chaque ligne : voir, retoucher et fabriquer le contrat. Le modèle (texte des articles) se modifie avec « Modèle de contrat ».</div></div>
      <div class="carte defile"><table class="tableau"><thead><tr><th>Lot</th><th>Entreprise</th><th>Devis</th><th class="num">HT</th><th class="num">TTC</th><th>Délai</th><th>État</th><th>Fichiers</th></tr></thead><tbody>
      ${o.marches.map(m => { const e = ent(m.entreprise_id) || {nom: "?"}, p = etatPapiers(m.entreprise_id), f = m.fichiers || {}, k = `${o.id}|${m.id}`;
        return `<tr><td><b>${esc(libLot(m.lot))}</b>${m.objet ? `<div class="sous">${esc(court(m.objet, 60))}</div>` : ""}</td>
          <td><a href="#/entreprise/${m.entreprise_id}">${esc(e.nom)}</a><div><span class="pastille ${p.classe}" style="font-size:11px">${esc(p.texte)}</span></div></td>
          <td>${lienDA((m.devis || {}).fichier)} ${esc((m.devis || {}).numero || "")}<div class="sous">${esc((m.devis || {}).date || "")}</div></td>
          <td class="num">${m.ht !== null && m.ht !== undefined ? euros(m.ht, 2) : "—"}</td><td class="num">${m.ttc !== null && m.ttc !== undefined ? euros(m.ttc, 2) : "—"}<div class="sous">${m.taux_tva !== null && m.taux_tva !== undefined ? String(m.taux_tva).replace(".", ",") + " %" : ""}</div></td>
          <td>${esc(m.delai || "")}</td>
          <td><select data-etm="${k}" style="min-width:160px">${ETATS_M.map(([v, lib]) => `<option value="${v}" ${m.etat === v ? "selected" : ""}>${lib}</option>`).join("")}</select>${m.dates && m.dates[m.etat] ? `<div class="sous">le ${fr(m.dates[m.etat])}</div>` : ""}</td>
          <td style="white-space:nowrap">${f.pdf ? lienDA(f.pdf, "Contrat") + " " : f.docx ? lienDA(f.docx, "Contrat") + " " : ""}${f.signe_client ? lienDA(f.signe_client, "Signé client") + " " : ""}${f.signe ? lienDA(f.signe, "Signé") + " " : ""}
            <button class="btn sec petit" data-cword="${k}" title="Voir, modifier et fabriquer le contrat Word">${ico("fichier")} Word</button> <button class="btn sec petit" data-scan="${k}" title="Ranger un scan signé">+ Scan</button> <button class="btn sec petit" data-edm="${k}" title="Modifier">${ico("edit")}</button></td></tr>`; }).join("") || `<tr><td colspan="8" class="vide">Aucun marché.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="3"><b>Total</b></td><td class="num"><b>${euros(tHT, 2)}</b></td><td class="num"><b>${euros(tTTC, 2)}</b></td><td colspan="3"></td></tr></tfoot></table></div>`;
  }
  $("#ongACT").innerHTML = h;
  const trouve = k => { const [oid, mid] = k.split("|"); const o = (data.operations || []).find(x => x.id === oid); return {o, m: o && mid ? o.marches.find(x => x.id === mid) : null}; };
  tous("[data-etm]", s => s.onchange = () => { const {o, m} = trouve(s.dataset.etm); m.etat = s.value; (m.dates = m.dates || {})[s.value] = aujourdhui(); enregistrer(o); vueACT(); });
  tous("[data-edm]", b => b.onclick = () => { const {o, m} = trouve(b.dataset.edm); feuilleMarche(a, o, m); });
  tous("[data-majc]", b => b.onclick = () => { const {o} = trouve(b.dataset.majc); let n = 0;
    for (const c of consultationsDe(a).filter(c => c.lots.some(l => retenuesLot(l).length))) { n += marchesDepuisConsultation(c, o); enregistrer(c); }
    enregistrer(o); toast(n ? `${n} contrat(s) ajouté(s), montants mis à jour` : "Montants mis à jour depuis la consultation"); vueACT(); });
  tous("[data-cword]", b => b.onclick = () => { const {o, m} = trouve(b.dataset.cword); feuilleContrat(a, o, m); });
  tous("[data-cmod]", b => b.onclick = () => feuilleModeleContrat(trouve(b.dataset.cmod).o));
  tous("[data-ctous]", b => b.onclick = () => fabriquerTousContrats(a, trouve(b.dataset.ctous).o));
  tous("[data-nvm]", b => b.onclick = () => { const {o} = trouve(b.dataset.nvm); feuilleMarche(a, o, null); });
  tous("[data-mod-op]", b => b.onclick = () => { const {o} = trouve(b.dataset.modOp); feuilleOperation(a, o); });
  tous("[data-supop]", b => b.onclick = () => { const {o} = trouve(b.dataset.supop); if (confirm(`Supprimer « ${o.nom} » et ses ${o.marches.length} marché(s) ? (les fichiers restent dans OneDrive)`)) { supprimer("operations", o.id); vueACT(); } });
  tous("[data-scan]", b => b.onclick = () => rangerScan(trouve(b.dataset.scan)));
  tous("[data-mailcl]", b => b.onclick = () => {
    const {o} = trouve(b.dataset.mailcl), cl = o.client || {};
    const corps = `Bonjour,\n\nVous trouverez ci-joint les contrats de travaux pour votre projet ${o.nom} :\n\n${o.marches.map(m => `- ${libLot(m.lot)} : ${nomEnt(m.entreprise_id)}${m.ttc ? " – " + euros(m.ttc, 2) + " TTC" : ""}`).join("\n")}\n\nTotal : ${euros(somme(o.marches.map(m => m.ttc)), 2)} TTC\n\nMerci de les signer et de nous les retourner.\n\nCordialement,\n${signature()}`;
    ouvrirMail(cl.email, `Contrats de travaux – ${o.nom}`, corps);
  });
  tous("[data-xop]", b => b.onclick = () => exporterAvecAttente(() => exporterMarches(trouve(b.dataset.xop).o), "Tableau des marchés"));
}
function feuilleOperation(a, o) {
  const cl = o.client = o.client || {}, ch = o.chantier = o.chantier || {}, pm = o.permis = o.permis || {};
  ouvrirFeuille(`<h3 style="margin-top:0">Contrats — ${esc(o.nom)}</h3><div class="grille2">
    <div><label>Nom de l'opération</label><input id="oNom" value="${esc(o.nom)}"></div><div><label>Type de contrat</label><select id="oType"><option value="CMI" ${o.type !== "ECM" ? "selected" : ""}>CMI (maison individuelle · 8,5 %)</option><option value="ECM" ${o.type === "ECM" ? "selected" : ""}>ECM (rénovation · 2,1 %)</option></select></div>
    <div><label>Date des contrats</label><input type="date" id="oDate" value="${esc(dateIso(o.date_contrat))}"></div><div></div></div>
    <h3>Client</h3><div class="grille2"><div><label>Nom</label><input id="cNom" value="${esc(cl.nom || "")}"></div><div><label>Adresse</label><input id="cAdr" value="${esc(cl.adresse || "")}"></div>
    <div><label>Téléphone</label><input id="cTel" value="${esc(cl.telephone || "")}"></div><div><label>E-mail</label><input id="cMail" value="${esc(cl.email || "")}"></div></div>
    <h3>Chantier</h3><div class="grille2"><div><label>Adresse</label><input id="hAdr" value="${esc(ch.adresse || "")}"></div><div><label>Commune</label><input id="hCom" value="${esc(ch.commune || "")}"></div>
    <div><label>Cadastre</label><input id="hCad" value="${esc(ch.cadastre || "")}"></div></div>
    <h3>Permis de construire</h3><div class="grille2"><div><label>Numéro</label><input id="pNum" value="${esc(pm.numero || "")}"></div><div><label>Date</label><input id="pDate" value="${esc(pm.date || "")}" placeholder="JJ/MM/AAAA"></div>
    <div><label>Commune</label><input id="pCom" value="${esc(pm.commune || "")}"></div></div>
    <div class="btns"><button class="btn" id="oOk">Enregistrer</button><button class="btn sec" id="oAff">Reprendre la fiche de l'affaire</button><button class="btn sec" id="oAn">Annuler</button></div>`, true);
  lier("#oAn", () => fermerFeuille());
  lier("#oAff", () => { const pc = etatPC(a);
    $("#cNom").value = a.client.nom || ""; $("#cAdr").value = [a.client.adresse, a.client.cp_ville].filter(Boolean).join(" "); $("#cTel").value = a.client.tel || ""; $("#cMail").value = a.client.email || "";
    $("#hAdr").value = a.adresse_projet || ""; $("#hCom").value = a.commune || ""; $("#hCad").value = a.cadastre || ""; if (pc.valide.numero) { $("#pNum").value = pc.valide.numero; $("#pDate").value = fr(pc.valide.date); } });
  lier("#oOk", () => {
    Object.assign(o, {nom: $("#oNom").value.trim() || o.nom, type: $("#oType").value, date_contrat: $("#oDate").value});
    Object.assign(cl, {nom: $("#cNom").value.trim(), adresse: $("#cAdr").value.trim(), telephone: $("#cTel").value.trim(), email: $("#cMail").value.trim()});
    Object.assign(ch, {adresse: $("#hAdr").value.trim(), commune: $("#hCom").value.trim(), cadastre: $("#hCad").value.trim()});
    Object.assign(pm, {numero: $("#pNum").value.trim(), date: $("#pDate").value.trim(), commune: $("#pCom").value.trim()});
    enregistrer(o); fermerFeuille();
  });
}
function feuilleMarche(a, o, m) {
  const nouv = !m; m = m || {id: nouvelId(), entreprise_id: "", lot: "", objet: "", devis: {fichier: "", numero: "", date: ""}, ht: null, taux_tva: TVA_C[o.type] || 8.5, tva: null, ttc: null, delai: "", etat: "a_preparer", dates: {}, fichiers: {}};
  const lots = [...new Set([...toutesCategories(), m.lot].filter(Boolean))];
  ouvrirFeuille(`<h3 style="margin-top:0">${nouv ? "Nouveau marché" : "Marché " + esc(libLot(m.lot)) + " — " + esc(nomEnt(m.entreprise_id))}</h3><div class="grille2">
    <div><label>Lot</label><select id="mLot">${lots.map(l => `<option value="${esc(l)}" ${m.lot === l ? "selected" : ""}>${esc(libLot(l))}</option>`).join("")}</select></div>
    <div><label>Entreprise</label><select id="mEnt"><option value="">—</option>${[...(data.entreprises || [])].sort((x, y) => x.nom.localeCompare(y.nom)).map(e => `<option value="${e.id}" ${m.entreprise_id === e.id ? "selected" : ""}>${esc(e.nom)}</option>`).join("")}</select></div>
    <div><label>N° du devis</label><input id="mNum" value="${esc((m.devis || {}).numero || "")}"></div><div><label>Date du devis</label><input id="mDd" value="${esc((m.devis || {}).date || "")}" placeholder="JJ/MM/AAAA"></div>
    <div><label>Montant HT</label><input id="mHt" inputmode="decimal" value="${esc(nbOuVide(m.ht))}"></div><div><label>Taux de TVA (%)</label><input id="mTx" inputmode="decimal" value="${esc(nbOuVide(m.taux_tva))}"></div>
    <div><label>TVA</label><input id="mTva" inputmode="decimal" value="${esc(nbOuVide(m.tva))}"></div><div><label>Montant TTC</label><input id="mTtc" inputmode="decimal" value="${esc(nbOuVide(m.ttc))}"></div>
    <div><label>Délai d'exécution</label><input id="mDel" value="${esc(m.delai || "")}"></div><div></div></div>
    <label>Objet (travaux)</label><input id="mObj" value="${esc(m.objet || "")}">
    <div class="btns"><button class="btn sec petit" id="mDev">${ico("ia")} ${(m.devis || {}).fichier ? "Remplacer le devis (PDF)" : "Ranger le devis (PDF)"} et le lire</button>${(m.devis || {}).fichier ? lienDA(m.devis.fichier, "voir le devis actuel") : ""}</div>
    <div class="btns"><button class="btn" id="mOk">Enregistrer</button>${nouv ? "" : `<button class="btn danger" id="mSup">Supprimer le marché</button>`}<button class="btn sec" id="mAn">Annuler</button></div>`, true);
  brancherLiensDA();
  const calc = () => { const h = lireNb($("#mHt").value), t = lireNb($("#mTx").value); if (h !== null && t !== null) { $("#mTva").value = nbOuVide(Math.round(h * t) / 100); $("#mTtc").value = nbOuVide(Math.round(h * (100 + t)) / 100); } };
  $("#mHt").oninput = calc; $("#mTx").oninput = calc;
  let fichierDevis = null;
  lier("#mDev", async () => {
    const [f] = await choisirFichiers({accept: ".pdf,image/*", multiple: false}); if (!f) return;
    fichierDevis = f;
    if (reglagesSC().cleClaude) try {
      toast("Lecture du devis par Claude…", 60000); const r = await lireAvecClaude(f, CONSIGNE_DEVIS); toast("Devis lu : vérifiez les montants", 4000);
      const met = (id, v) => { if (v !== null && v !== undefined && v !== "") $(id).value = typeof v === "number" ? nbOuVide(v) : v; };
      met("#mNum", r.numero); met("#mDd", r.date); met("#mHt", r.ht); met("#mTx", r.taux_tva); met("#mTva", r.tva); met("#mTtc", r.ttc); met("#mDel", r.delai); met("#mObj", r.objet);
      if (!$("#mEnt").value && (r.siren || r.entreprise)) { const e = (data.entreprises || []).find(x => (r.siren && String(x.siren).replace(/\D/g, "") === String(r.siren).replace(/\D/g, "")) || normT(x.nom) === normT(r.entreprise)); if (e) $("#mEnt").value = e.id; }
    } catch (err) { toast(err.message, 4000); }
    else toast("Devis choisi : il sera rangé à l'enregistrement");
  });
  lier("#mAn", () => fermerFeuille());
  lier("#mSup", () => { if (!confirm("Supprimer ce marché ?")) return; o.marches.splice(o.marches.indexOf(m), 1); enregistrer(o); fermerFeuille(); });
  lier("#mOk", async () => {
    if (!$("#mEnt").value) return toast("Choisissez l'entreprise");
    Object.assign(m, {lot: $("#mLot").value, entreprise_id: $("#mEnt").value, ht: lireNb($("#mHt").value), taux_tva: lireNb($("#mTx").value), tva: lireNb($("#mTva").value), ttc: lireNb($("#mTtc").value),
      delai: $("#mDel").value.trim(), objet: $("#mObj").value.trim()});
    m.devis = Object.assign(m.devis || {}, {numero: $("#mNum").value.trim(), date: $("#mDd").value.trim()});
    if (fichierDevis) {
      try { const e = ent(m.entreprise_id); m.devis.fichier = await deposerDA(fichierDevis, `Contrats/${nomFichierDA(o.nom)}/${libLot(m.lot)} - ${e.nom}`, `Devis - ${libLot(m.lot)} - ${e.nom}`); }
      catch (err) { return toast(err.message, 6000); }
    }
    if (nouv) o.marches.push(m);
    enregistrer(o); fermerFeuille();
  });
}
async function rangerScan({o, m}) {
  const choix = prompt("Quel scan ?\n1 = contrat signé par le client\n2 = contrat signé par les deux parties", m.fichiers && m.fichiers.signe_client ? "2" : "1");
  if (!choix || !/^[12]$/.test(choix.trim())) return;
  const [f] = await choisirFichiers({accept: ".pdf,image/*", multiple: false}); if (!f) return;
  const e = ent(m.entreprise_id) || {nom: "Entreprise"}, deux = choix.trim() === "2";
  try {
    const rel = await deposerDA(f, `Contrats/${nomFichierDA(o.nom)}/${libLot(m.lot)} - ${e.nom}`, `${deux ? "Contrat signé" : "Contrat signé client"} - ${libLot(m.lot)} - ${e.nom}`);
    m.fichiers = m.fichiers || {}; m.fichiers[deux ? "signe" : "signe_client"] = rel;
    m.etat = deux ? "signe" : "signe_client"; (m.dates = m.dates || {})[m.etat] = aujourdhui();
    enregistrer(o); vueACT();
  } catch (err) { toast(err.message, 6000); }
}
async function exporterMarches(o) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Marchés");
  ws.columns = [{width: 24}, {width: 30}, {width: 16}, {width: 15}, {width: 9}, {width: 15}, {width: 15}, {width: 16}, {width: 22}];
  ws.addRow([`Contrats de travaux — ${o.nom}`]).font = {bold: true, size: 14};
  ws.addRow([(o.client || {}).nom || "", [(o.chantier || {}).adresse, (o.chantier || {}).commune].filter(Boolean).join(", "), "", "", "", "", "", "", fr(aujourdhui())]); ws.addRow([]);
  const t = ws.addRow(["Lot", "Entreprise", "Devis n°", "HT", "TVA %", "TVA", "TTC", "Délai", "État"]);
  t.font = {bold: true, color: {argb: "FFFFFFFF"}}; t.eachCell(x => x.fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FF1F4E8C"}});
  for (const m of o.marches) { const r = ws.addRow([libLot(m.lot), nomEnt(m.entreprise_id), (m.devis || {}).numero || "", m.ht, m.taux_tva, m.tva, m.ttc, m.delai || "", etatM(m.etat)[1]]); [4, 6, 7].forEach(k => r.getCell(k).numFmt = '#,##0.00 "€"'); }
  const n = ws.rowCount, tot = ws.addRow(["TOTAL", "", "", {formula: `SUM(D5:D${n})`}, "", {formula: `SUM(F5:F${n})`}, {formula: `SUM(G5:G${n})`}]);
  tot.font = {bold: true}; [4, 6, 7].forEach(k => tot.getCell(k).numFmt = '#,##0.00 "€"');
  telecharger(new Blob([await wb.xlsx.writeBuffer()]), `Marchés - ${nomDossier(o.nom)}.xlsx`);
}

/* ======================================================================= DET */
function vueDET() {
  const a = exigerAffaire("det", "DET — Direction de l'exécution");
  if (!a) return;
  const chs = chantiersSC(), ch = chs.find(c => c.id === a.chantier_id), ss = suivisDe(a);
  entete("DET — Direction de l'exécution des travaux", `<a href="#/">Accueil</a> › ${esc(a.nom)} › DET`,
    ch ? `<a class="btn" href="#/chantier">${ico("chantier")}<span class="txt-l">Ouvrir le chantier</span></a>` : "");
  let h = selecteurAffaire("det") + `<div class="bandeau">${boutonStatut(a, "det")}</div><h2>Suivi de chantier</h2><div class="carte pad">`;
  if (ch) {
    const aff = ch.affectations || {}, lots = ch.lots || [];
    const avec = lots.filter(l => (aff[l] || {}).ref || (aff[l] || {}).email).length;
    h += `<div class="fiche-aff"><div><b>${esc(ch.nom)}</b><div class="sous">${esc(ch.statut || "")} · ${lots.length} lots · ${avec} entreprise(s) affectée(s)</div></div>
      <div class="btns" style="margin:0"><a class="btn sec petit" href="#/chantier/entreprises">Entreprises</a><a class="btn sec petit" href="#/chantier/planning">Planning</a>
      <a class="btn sec petit" href="#/chantier/cr">Comptes-rendus</a><button class="btn sec petit" id="delier">Changer de chantier</button></div></div>`;
  } else {
    h += `<p>Reliez cette affaire à son chantier dans SuiviChantiers (notes, relances, planning, comptes-rendus).</p>
      <div class="grille2"><div><label>Chantier existant</label><select id="selCh"><option value="">—</option>${chs.map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join("")}</select></div><div></div></div>
      <div class="btns"><button class="btn sec" id="lier">Relier</button><button class="btn" id="creerCh">${ico("plus")} Créer le chantier « ${esc(a.nom)} »</button></div>
      ${chs.length ? "" : `<div class="sous">La liste vient de SuiviChantiers sur cet appareil : ouvrez-le une fois pour qu'il se synchronise.</div>`}`;
  }
  h += `</div><h2>Suivi financier (situations des entreprises, montants TTC)</h2>`;
  if (!ss.length) h += `<div class="carte pad"><p>Pas encore de suivi financier pour cette affaire.</p><div class="sous">Il reprend les marchés de l'onglet Contrats (ACT).</div>
    <div class="btns"><button class="btn" id="nvS">${ico("plus")} Créer le suivi financier</button></div></div>`;
  for (const s of ss) h += tableauSuivi(s);
  vue(h);
  brancherSelecteur("det"); brancherStatut(a, "det");
  lier("#lier", () => { const v = $("#selCh").value; if (!v) return toast("Choisissez un chantier"); a.chantier_id = v; enregistrer(a); vueDET(); });
  lier("#delier", () => { a.chantier_id = ""; enregistrer(a); vueDET(); });
  lier("#creerCh", () => {
    try { creerChantierSC(a); toast("Chantier créé : il part dans OneDrive à l'ouverture de SuiviChantiers", 5000); vueDET(); }
    catch (e) { toast(e.message, 5000); }
  });
  lier("#nvS", () => { const s = nouveauSuivi(a); const n = reprendreMarches(s, a); enregistrer(s); toast(n ? `${n} marché(s) repris` : "Suivi créé : ajoutez les lignes"); vueDET(); });
  const sf = id => (data.suivis || []).find(x => x.id === id);
  tous("[data-lsf]", r => r.onclick = () => { const [sid, lid] = r.dataset.lsf.split("|"); const s = sf(sid); feuilleLigneSF(s, s.lignes.find(l => l.id === lid)); });
  tous("[data-nvl]", b => b.onclick = () => feuilleLigneSF(sf(b.dataset.nvl), null));
  tous("[data-rep]", b => b.onclick = () => { const s = sf(b.dataset.rep), n = reprendreMarches(s, a); enregistrer(s); toast(n ? `${n} marché(s) repris` : "Rien de nouveau dans les contrats"); vueDET(); });
  tous("[data-xsf]", b => b.onclick = () => exporterAvecAttente(() => exporterSuivi(sf(b.dataset.xsf)), "Suivi financier"));
  tous("[data-monte]", b => b.onclick = ev => { ev.stopPropagation(); const [sid, lid, dir] = b.dataset.monte.split("|"), s = sf(sid), i = s.lignes.findIndex(l => l.id === lid), j = i + +dir;
    if (j < 0 || j >= s.lignes.length) return; [s.lignes[i], s.lignes[j]] = [s.lignes[j], s.lignes[i]]; enregistrer(s); vueDET(); });
}
// crée la fiche chantier dans SuiviChantiers (même appareil) et la relie à l'affaire ; renvoie le chantier (existant ou créé)
function creerChantierSC(a) {
  let d; try { d = JSON.parse(localStorage.getItem("sc_donnees")); } catch (e) {}
  if (!d || !Array.isArray(d.chantiers)) throw new Error("Ouvrez d'abord SuiviChantiers une fois sur cet appareil");
  const ex = d.chantiers.find(c => c.id === a.chantier_id);
  if (ex) return ex;
  const ph = phaseFinale(a), lots = ph ? [...new Set(Object.keys(totauxDQE(a, ph).lots).map(l => LOT_SC[l]).filter(Boolean))] : ["GROS OEUVRE"];
  const c = {id: nouvelId(), nom: a.nom, adresse: [a.adresse_projet, a.commune].filter(Boolean).join(", "), statut: "En préparation", debut: null, fin_prevue: null,
    infos: "", lots, client: a.client.nom, client_ref: "", client_contact: "", client_tel: a.client.tel || "", client_email: a.client.email || "",
    affectations: {}, cree_le: aujourdhui(), modifie_le: horodatage()};
  d.chantiers.push(c); localStorage.setItem("sc_donnees", JSON.stringify(d)); localStorage.setItem("sc_a_envoyer", "1");
  a.chantier_id = c.id; enregistrer(a);
  return c;
}
const pct = v => v === null || v === undefined ? "" : (v * 100).toFixed(0) + " %";
function tableauSuivi(s) {
  const T = totauxSF(s);
  let h = `<div class="carte"><div class="carte-tete"><b style="flex:1">${esc(s.nom)}</b><span class="sous">${esc(s.client || "")}</span>
    <button class="btn sec petit" data-nvl="${s.id}">${ico("plus")} Ligne</button><button class="btn sec petit" data-rep="${s.id}">Reprendre les marchés</button><button class="btn sec petit" data-xsf="${s.id}">${ico("excel")} Excel</button></div>
    <div class="defile"><table class="tableau sf"><thead><tr><th>Lot</th><th>Entreprise</th><th class="num">Devis initial</th><th class="num">Avenants</th><th class="num">Nouveau marché</th><th class="num">Situations</th><th class="num">dont payé</th><th class="num">Avanc.</th><th class="num">Reste à régler</th><th></th></tr></thead><tbody>`;
  for (const ty of Object.keys(TYPES_L)) {
    const ls = s.lignes.filter(l => l.type === ty); if (!ls.length) continue;
    for (const l of ls) {
      const m = montantsSF(s, l), p = l.paiements || [];
      const couleurs = p.map(x => `<i title="${esc(libPaiement(l, x))} · ${euros(x.montant, 2)} · ${ETATS_PAY[x.etat] ? ETATS_PAY[x.etat][0] : ""}" class="pastille ${(ETATS_PAY[x.etat] || ["", "p-gris"])[1]}" style="padding:0 5px;font-style:normal">${x.genre === "acompte" ? "A" : p.filter(y => y.genre !== "acompte").indexOf(x) + 1}</i>`).join(" ");
      h += `<tr class="clic" data-lsf="${s.id}|${l.id}"><td><b>${esc(l.lot || l.designation)}</b>${l.obs ? `<div class="sous">${esc(court(l.obs, 40))}</div>` : ""}</td><td>${esc(l.entreprise || "—")}${l.type === "moe" && l.taux ? ` <span class="sous">(${String(l.taux).replace(".", ",")} %)</span>` : ""}</td>
        <td class="num">${m.initial !== null && m.initial !== undefined ? euros(m.initial, 2) : "—"}</td><td class="num">${m.nb_avenants ? euros(m.avenants, 2) : ""}</td><td class="num"><b>${euros(m.marche, 2)}</b></td>
        <td class="num">${p.length ? euros(m.total, 2) + `<div>${couleurs}</div>` : ""}</td><td class="num">${m.paye ? euros(m.paye, 2) : ""}</td>
        <td class="num">${pct(m.avancement)}${m.avancement !== null ? `<div class="barre-av" style="margin-top:4px"><i style="width:${Math.min(100, m.avancement * 100)}%"></i></div>` : ""}</td>
        <td class="num" style="${m.reste < -0.005 ? "color:var(--rouge)" : ""}">${euros(m.reste, 2)}</td>
        <td style="white-space:nowrap"><button class="btn sec petit" data-monte="${s.id}|${l.id}|-1" title="Monter">▲</button><button class="btn sec petit" data-monte="${s.id}|${l.id}|1" title="Descendre">▼</button></td></tr>`;
    }
    const t = T[ty];
    if (Object.values(T).filter(Boolean).length > 2) h += `<tr style="background:#f8fafc"><td colspan="2"><b>${TITRES_G[ty]}</b></td><td class="num">${euros(t.initial, 2)}</td><td class="num">${euros(t.avenants, 2)}</td><td class="num"><b>${euros(t.marche, 2)}</b></td><td class="num">${euros(t.total, 2)}</td><td class="num">${euros(t.paye, 2)}</td><td class="num">${pct(t.avancement)}</td><td class="num">${euros(t.reste, 2)}</td><td></td></tr>`;
  }
  const g = T.general;
  h += `</tbody><tfoot><tr><td colspan="2"><b>TOTAL GÉNÉRAL</b></td><td class="num"><b>${euros(g.initial, 2)}</b></td><td class="num"><b>${euros(g.avenants, 2)}</b></td><td class="num"><b>${euros(g.marche, 2)}</b></td><td class="num"><b>${euros(g.total, 2)}</b></td>
    <td class="num"><b>${euros(g.paye, 2)}</b></td><td class="num"><b>${pct(g.avancement)}</b></td><td class="num"><b>${euros(g.reste, 2)}</b></td><td></td></tr></tfoot></table></div>
    ${s.lignes.length ? `<div class="ajout sous">Cliquez une ligne pour ses avenants et ses paiements. <span class="pastille p-vert">validé payé</span> <span class="pastille p-jaune">validé non payé</span> <span class="pastille p-orange">en attente</span></div>` : `<div class="vide">Aucune ligne : « Reprendre les marchés » ou « + Ligne ».</div>`}</div>`;
  return h;
}
function feuilleLigneSF(s, l) {
  const nouv = !l; l = l ? JSON.parse(JSON.stringify(l)) : {id: nouvelId(), type: "entreprise", lot: "", designation: "", entreprise: "", eid: "", obs: "", dqe: null, devis_ttc: null, taux: null, avenants: [], paiements: []};
  const dessiner = () => {
    const m = montantsSF(Object.assign({}, s, {lignes: s.lignes.map(x => x.id === l.id ? l : x).concat(nouv ? [l] : [])}), l);
    ouvrirFeuille(`<h3 style="margin-top:0">${nouv ? "Nouvelle ligne" : esc(l.lot || l.designation)} — ${esc(s.nom)}</h3>
      <div class="grille2"><div><label>Type</label><select id="lTy">${Object.entries(TYPES_L).map(([k, t]) => `<option value="${k}" ${l.type === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div><label>Lot / désignation</label><input id="lLot" value="${esc(l.lot)}" list="lotsDL"><datalist id="lotsDL">${toutesCategories().map(c => `<option value="${esc(libLot(c))}">`).join("")}</datalist></div>
      <div><label>Entreprise / intervenant</label><input id="lEnt" value="${esc(l.entreprise)}" list="entsDL"><datalist id="entsDL">${(data.entreprises || []).map(e => `<option value="${esc(e.nom)}">`).join("")}</datalist></div>
      <div>${l.type === "moe" ? `<label>Taux de maîtrise d'œuvre (%)</label><input id="lTx" inputmode="decimal" value="${esc(nbOuVide(l.taux))}">` : `<label>Devis initial TTC</label><input id="lDev" inputmode="decimal" value="${esc(nbOuVide(l.devis_ttc))}">`}</div></div>
      <label>Observation</label><input id="lObs" value="${esc(l.obs || "")}">
      <div class="kpis-mini" style="margin:12px 0"><span>Nouveau marché <b>${euros(m.marche, 2)}</b></span><span>Situations <b>${euros(m.total, 2)}</b></span><span>Payé <b>${euros(m.paye, 2)}</b></span><span>Reste <b>${euros(m.reste, 2)}</b></span></div>
      <h3>Avenants</h3><div class="carte">${avenantsAff(s, l).map((av, i) => `<div class="ligne"><div class="corps">${esc(av.libelle || "Avenant " + (i + 1))}</div><b>${euros(av.montant, 2)}</b>${av.auto ? `<span class="sous">auto</span>` : `<button class="btn sec petit" data-supav="${i}">${ico("x")}</button>`}</div>`).join("") || `<div class="vide">Aucun avenant.</div>`}
        <div class="ajout"><input id="avLib" placeholder="Libellé (ex. Avenant 1 : plus-value carrelage)"><input id="avMt" inputmode="decimal" placeholder="Montant TTC (− pour moins-value)" style="max-width:180px"><button class="btn sec petit" id="avAj">Ajouter</button></div></div>
      <h3>Paiements</h3><div class="carte">${(l.paiements || []).map((p, i) => `<div class="ligne"><div class="corps"><input data-plib="${i}" value="${esc(p.libelle || "")}" placeholder="${esc(libPaiement(l, p))}" style="max-width:220px"></div>
          <input type="date" data-pdat="${i}" value="${esc(dateIso(p.date))}" style="max-width:150px"><input data-pmt="${i}" inputmode="decimal" value="${esc(nbOuVide(p.montant))}" style="max-width:120px;text-align:right">
          <button class="pastille ${(ETATS_PAY[p.etat] || ["", "p-gris"])[1]}" style="border:0;cursor:pointer" data-pet="${i}" title="Changer l'état">${(ETATS_PAY[p.etat] || ["?"])[0]}</button><button class="btn sec petit" data-psup="${i}">${ico("x")}</button></div>`).join("") || `<div class="vide">Aucun paiement.</div>`}
        <div class="ajout"><button class="btn sec petit" id="pSit">+ Situation</button><button class="btn sec petit" id="pAc">+ Acompte</button><button class="btn sec petit" id="pSol">Solder (reste à régler)</button></div></div>
      <div class="btns"><button class="btn" id="lOk">Enregistrer</button>${nouv ? "" : `<button class="btn danger" id="lSup">Supprimer la ligne</button>`}<button class="btn sec" id="lAn">Annuler</button></div>`, true);
    const lire = () => {
      l.type = $("#lTy").value; l.lot = $("#lLot").value.trim(); l.designation = l.lot; l.entreprise = $("#lEnt").value.trim(); l.obs = $("#lObs").value.trim();
      const e = (data.entreprises || []).find(x => normT(x.nom) === normT(l.entreprise)); l.eid = e ? e.id : "";
      if ($("#lTx")) l.taux = lireNb($("#lTx").value); if ($("#lDev")) l.devis_ttc = lireNb($("#lDev").value);
      tous("[data-plib]", i => l.paiements[+i.dataset.plib].libelle = i.value.trim());
      tous("[data-pdat]", i => l.paiements[+i.dataset.pdat].date = i.value);
      tous("[data-pmt]", i => l.paiements[+i.dataset.pmt].montant = lireNb(i.value));
    };
    $("#lTy").onchange = () => { lire(); dessiner(); };
    lier("#avAj", () => { lire(); const v = lireNb($("#avMt").value); if (v === null) return toast("Indiquez le montant"); l.avenants.push({id: nouvelId(), libelle: $("#avLib").value.trim() || "Avenant " + (l.avenants.length + 1), montant: v}); dessiner(); });
    tous("[data-supav]", b => b.onclick = () => { lire(); l.avenants.splice(+b.dataset.supav, 1); dessiner(); });
    const ajP = genre => { lire(); l.paiements.push({id: nouvelId(), genre, montant: null, etat: "attente", date: aujourdhui(), libelle: "", note: ""}); dessiner(); };
    lier("#pSit", () => ajP("situation")); lier("#pAc", () => ajP("acompte"));
    lier("#pSol", () => { lire(); const r = montantsSF(s, l).reste; if (r <= 0.005) return toast("Rien à régler"); l.paiements.push({id: nouvelId(), genre: "situation", montant: Math.round(r * 100) / 100, etat: "attente", date: aujourdhui(), libelle: "Solde", note: ""}); dessiner(); });
    tous("[data-pet]", b => b.onclick = () => { lire(); const p = l.paiements[+b.dataset.pet], o = ["attente", "valide", "paye"]; p.etat = o[(o.indexOf(p.etat) + 1) % 3]; dessiner(); });
    tous("[data-psup]", b => b.onclick = () => { lire(); if (confirm("Supprimer ce paiement ?")) { l.paiements.splice(+b.dataset.psup, 1); dessiner(); } });
    lier("#lAn", () => fermerFeuille());
    lier("#lSup", () => { if (!confirm("Supprimer cette ligne et ses paiements ?")) return; s.lignes = s.lignes.filter(x => x.id !== l.id); enregistrer(s); fermerFeuille(); });
    lier("#lOk", () => { lire(); if (!l.lot && !l.entreprise) return toast("Indiquez le lot ou l'entreprise");
      const i = s.lignes.findIndex(x => x.id === l.id); if (i >= 0) s.lignes[i] = l; else s.lignes.push(l); enregistrer(s); fermerFeuille(); });
  };
  dessiner();
}
async function exporterSuivi(s) {
  const T = totauxSF(s), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Suivi financier", {pageSetup: {orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0}});
  ws.columns = [{width: 26}, {width: 28}, {width: 15}, {width: 14}, {width: 15}, {width: 15}, {width: 15}, {width: 15}, {width: 10}, {width: 15}, {width: 30}];
  ws.addRow(["RÉCAPITULATIF SITUATIONS ENTREPRISES"]).font = {bold: true, size: 14};
  ws.addRow([s.nom, s.client || "", "", "", "", "", "", "", "", fr(aujourdhui())]).font = {bold: true}; ws.addRow([]);
  const t = ws.addRow(["Lot", "Entreprise", "Devis initial TTC", "Avenants", "Nouveau marché", "Situations", "dont payé", "dont validé non payé", "Avanc.", "Reste à régler", "Détail des paiements"]);
  t.font = {bold: true, color: {argb: "FFFFFFFF"}}; t.alignment = {wrapText: true, vertical: "middle"}; t.eachCell(x => x.fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FF1F4E8C"}});
  const mon = r => { [3, 4, 5, 6, 7, 8, 10].forEach(k => r.getCell(k).numFmt = '#,##0.00 "€"'); r.getCell(9).numFmt = "0%"; };
  for (const ty of Object.keys(TYPES_L)) {
    const ls = s.lignes.filter(l => l.type === ty); if (!ls.length) continue;
    for (const l of ls) {
      const m = montantsSF(s, l);
      const r = ws.addRow([l.lot || l.designation, l.entreprise, m.initial, m.avenants || null, m.marche, m.total || null, m.paye || null, m.valide || null, m.avancement, m.reste,
        (l.paiements || []).map(p => `${libPaiement(l, p)} : ${euros(p.montant, 2)} (${(ETATS_PAY[p.etat] || [""])[0].toLowerCase()})`).join(" ; ")]);
      mon(r); r.getCell(11).alignment = {wrapText: true};
      const pire = (l.paiements || []).some(p => p.etat === "attente") ? "FFFFE2C2" : (l.paiements || []).some(p => p.etat === "valide") ? "FFFFF2CC" : (l.paiements || []).length ? "FFD9F2DF" : null;
      if (pire) r.getCell(6).fill = {type: "pattern", pattern: "solid", fgColor: {argb: pire}};
    }
    const g = T[ty], r = ws.addRow([TITRES_G[ty].toUpperCase(), "", g.initial, g.avenants, g.marche, g.total, g.paye, g.valide, g.avancement, g.reste]);
    mon(r); r.font = {bold: true}; r.eachCell(x => x.fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FFEDF0F4"}});
  }
  const g = T.general, r = ws.addRow(["TOTAL GÉNÉRAL", "", g.initial, g.avenants, g.marche, g.total, g.paye, g.valide, g.avancement, g.reste]);
  mon(r); r.font = {bold: true, size: 12};
  telecharger(new Blob([await wb.xlsx.writeBuffer()]), `Suivi financier - ${nomDossier(s.nom)}.xlsx`);
}
