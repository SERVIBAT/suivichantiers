// Fenêtres ACT (contrats de travaux) et DET (direction de l'exécution des travaux)
"use strict";
// lots de la base TOUT TRAVAUX → lots de SuiviChantiers
const LOT_SC = {"01": "TERRASSEMENT", "04": "TRAITEMENT DE SOL", "03": "GROS OEUVRE", "05": "GROS OEUVRE", "07": "CHARPENTE COUVERTURE", "08": "CHARPENTE COUVERTURE",
  "06": "PLAFOND ET CLOISONS", "09": "PLAFOND ET CLOISONS", "10": "MENUISERIES", "11": "MENUISERIES", "12": "ELECTRICITE", "13": "PLOMBERIE", "14": "CARRELAGE",
  "15": "PEINTURE", "16": "GOUTTIERE", "18": "VRD", "19": "PISCINE", "20": "ASSAINISSEMENT"};
const phaseFinale = a => Object.values(((a.pro || {}).sel) || {}).some(s => s.on) ? "pro" : Object.values(((a.avp || {}).sel) || {}).some(s => s.on) ? "avp" : null;

function vueACT() {
  const a = exigerAffaire("act", "ACT — Contrats de travaux");
  if (!a) return;
  const ph = phaseFinale(a), tot = ph ? totauxDQE(a, ph) : null, pc = etatPC(a);
  entete("ACT — Assistance aux contrats de travaux", `<a href="#/">Accueil</a> › ${esc(a.nom)} › ACT`,
    tot ? `<button class="btn sec" id="xEst">${ico("excel")}<span class="txt-l">Estimatif par lot</span></button>` : "");
  a.act = a.act || {lots: {}};
  let h = selecteurAffaire("act") + `<div class="bandeau">${boutonStatut(a, "act")}<div class="kpis-mini">${tot ? `<span>Estimation ${ph.toUpperCase()} <b>${euros(tot.ht, 2)} HT</b></span>` : ""}</div></div>`;
  h += `<div class="info">Les consultations, les offres et les contrats se font dans <b>DossierAdmin</b> (logiciel du PC, sans le 4. Suivi financier). Prochaine étape : les intégrer ici. En attendant, cette fenêtre réunit tout ce qu'il faut pour les contrats de cette affaire.</div>`;
  h += `<div class="grille g2e"><div><h2>Informations pour les contrats</h2><div class="carte pad"><table class="tableau infos">
    <tr><td>Maître d'ouvrage</td><td><b>${esc(a.client.nom || "—")}</b><div class="sous">${esc([a.client.adresse, a.client.cp_ville].filter(Boolean).join(", "))}</div><div class="sous">${esc([a.client.tel, a.client.email].filter(Boolean).join(" · "))}</div></td></tr>
    <tr><td>Adresse des travaux</td><td>${esc([a.adresse_projet, a.commune].filter(Boolean).join(", ") || "—")}</td></tr>
    <tr><td>Cadastre</td><td>${esc(a.cadastre || "—")}</td></tr>
    <tr><td>Permis de construire</td><td>${pc.valide.numero ? `<b>${esc(pc.valide.numero)}</b>${pc.valide.date ? " du " + fr(pc.valide.date) : ""}` : `<span class="pastille p-jaune">à renseigner dans PC</span>`}</td></tr>
    <tr><td>TVA</td><td>${estReno(a) ? "2,10 % (rénovation)" : "8,50 % (neuf)"}</td></tr>
    <tr><td>Dossier DCE</td><td>${a.pro && a.pro.export_le ? "créé le " + fr(a.pro.export_le) : "pas encore créé (PRO-DCE)"}</td></tr></table>
    <div class="btns"><button class="btn sec petit" id="copier">Copier ces informations</button></div></div></div>
    <div><h2>Lots à consulter</h2><div class="carte">${tot ? `<table class="tableau"><thead><tr><th>Lot</th><th class="num">Estimation HT</th><th>Entreprise retenue</th><th class="num">Marché HT</th></tr></thead><tbody>
    ${entreesLots(tot).map(([l, v]) => { const x = a.act.lots[l] || {};
      return `<tr><td><b>${l}</b> ${esc(BT.lots[l] || "")}</td><td class="num">${euros(v.ht, 2)}</td><td><input class="mini large" data-ent="${l}" value="${esc(x.entreprise || "")}" placeholder="entreprise"></td>
      <td class="num"><input class="mini" data-mar="${l}" value="${esc(x.montant ?? "")}" placeholder="montant"></td></tr>`; }).join("")}</tbody>
    <tfoot><tr><td>Total</td><td class="num">${euros(tot.ht, 2)}</td><td></td><td class="num">${euros(Object.values(a.act.lots).reduce((t, x) => t + nb(x.montant), 0), 2)}</td></tr></tfoot></table>`
    : `<div class="vide">Faites d'abord le DQE de l'AVP ou du PRO.</div>`}</div></div></div>`;
  vue(h);
  brancherSelecteur("act"); brancherStatut(a, "act");
  let t = null; const plusTard = () => { clearTimeout(t); t = setTimeout(() => enregistrer(a), 600); };
  tous("[data-ent]", e => e.oninput = () => { (a.act.lots[e.dataset.ent] = a.act.lots[e.dataset.ent] || {}).entreprise = e.value; plusTard(); });
  tous("[data-mar]", e => e.onchange = () => { (a.act.lots[e.dataset.mar] = a.act.lots[e.dataset.mar] || {}).montant = e.value.trim() === "" ? "" : nb(e.value); enregistrer(a); vueACT(); });
  lier("#copier", async () => {
    const txt = `Maître d'ouvrage : ${a.client.nom}\n${[a.client.adresse, a.client.cp_ville].filter(Boolean).join(", ")}\nAdresse des travaux : ${[a.adresse_projet, a.commune].filter(Boolean).join(", ")}\nCadastre : ${a.cadastre}\nPermis de construire : ${pc.valide.numero}${pc.valide.date ? " du " + fr(pc.valide.date) : ""}`;
    try { await navigator.clipboard.writeText(txt); toast("Informations copiées"); } catch (e) { toast("Copie impossible"); }
  });
  lier("#xEst", () => exporterAvecAttente(() => exporterEstimatifLots(a, ph), "Estimatif"));
}

function vueDET() {
  const a = exigerAffaire("det", "DET — Direction de l'exécution");
  if (!a) return;
  const chs = chantiersSC(), ch = chs.find(c => c.id === a.chantier_id);
  entete("DET — Direction de l'exécution des travaux", `<a href="#/">Accueil</a> › ${esc(a.nom)} › DET`,
    ch ? `<a class="btn" href="${racineSC()}#/c/${ch.id}/">${ico("det")}<span class="txt-l">Ouvrir le chantier</span></a>` : "");
  let h = selecteurAffaire("det") + `<div class="bandeau">${boutonStatut(a, "det")}</div>`;
  h += `<div class="grille g2e"><div><h2>Suivi de chantier</h2><div class="carte pad">`;
  if (ch) {
    const aff = ch.affectations || {}, lots = ch.lots || [];
    const avec = lots.filter(l => (aff[l] || {}).ref || (aff[l] || {}).email).length;
    h += `<div class="fiche-aff"><div><b>${esc(ch.nom)}</b><div class="sous">${esc(ch.statut || "")} · ${lots.length} lots · ${avec} entreprise(s) retenue(s)</div></div>
      <a class="btn" href="${racineSC()}#/c/${ch.id}/">${ico("det")} Ouvrir dans SuiviChantiers</a></div>
      <div class="btns"><a class="btn sec petit" href="${racineSC()}#/c/${ch.id}/entreprises">Entreprises</a><a class="btn sec petit" href="${racineSC()}#/c/${ch.id}/planning">Planning</a>
      <a class="btn sec petit" href="${racineSC()}#/c/${ch.id}/cr">Comptes-rendus</a><button class="btn sec petit" id="delier">Changer de chantier</button></div>`;
  } else {
    h += `<p>Reliez cette affaire à son chantier dans SuiviChantiers (notes, relances, planning, comptes-rendus).</p>
      <label>Chantier existant</label><select id="selCh"><option value="">—</option>${chs.map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join("")}</select>
      <div class="btns"><button class="btn sec" id="lier">Relier</button><button class="btn" id="creerCh">${ico("plus")} Créer le chantier « ${esc(a.nom)} »</button></div>
      ${chs.length ? "" : `<div class="sous">La liste vient de SuiviChantiers sur cet appareil : ouvrez-le une fois pour qu'il se synchronise.</div>`}`;
  }
  h += `</div></div><div><h2>Suivi financier</h2><div class="carte pad"><p>Situations de travaux, retenues et paiements : <b>DossierAdmin › 4. Suivi financier</b> (logiciel du PC).</p>
    <div class="sous">Prochaine étape : l'intégrer dans cette fenêtre, à partir des marchés saisis dans ACT.</div>
    ${a.act && Object.keys(a.act.lots || {}).length ? `<table class="tableau" style="margin-top:10px"><thead><tr><th>Lot</th><th>Entreprise</th><th class="num">Marché HT</th></tr></thead><tbody>${Object.entries(a.act.lots).map(([l, x]) => `<tr><td>${l} ${esc(BT.lots[l] || "")}</td><td>${esc(x.entreprise || "")}</td><td class="num">${x.montant !== "" && x.montant !== undefined ? euros(x.montant, 2) : ""}</td></tr>`).join("")}</tbody></table>` : ""}</div></div></div>`;
  vue(h);
  brancherSelecteur("det"); brancherStatut(a, "det");
  lier("#lier", () => { const v = $("#selCh").value; if (!v) return toast("Choisissez un chantier"); a.chantier_id = v; enregistrer(a); vueDET(); });
  lier("#delier", () => { a.chantier_id = ""; enregistrer(a); vueDET(); });
  lier("#creerCh", () => {
    let d; try { d = JSON.parse(localStorage.getItem("sc_donnees")); } catch (e) {}
    if (!d || !Array.isArray(d.chantiers)) return toast("Ouvrez d'abord SuiviChantiers une fois sur cet appareil", 5000);
    const ph = phaseFinale(a), lots = ph ? [...new Set(Object.keys(totauxDQE(a, ph).lots).map(l => LOT_SC[l]).filter(Boolean))] : ["GROS OEUVRE"];
    const h2 = horodatage();
    const c = {id: nouvelId(), nom: a.nom, adresse: [a.adresse_projet, a.commune].filter(Boolean).join(", "), statut: "En préparation", debut: null, fin_prevue: null,
      infos: "", lots, client: a.client.nom, client_ref: "", client_contact: "", client_tel: a.client.tel || "", client_email: a.client.email || "",
      affectations: {}, cree_le: aujourdhui(), modifie_le: h2};
    d.chantiers.push(c); localStorage.setItem("sc_donnees", JSON.stringify(d)); localStorage.setItem("sc_a_envoyer", "1");
    a.chantier_id = c.id; enregistrer(a);
    toast("Chantier créé : il part dans OneDrive à l'ouverture de SuiviChantiers", 5000); vueDET();
  });
}
