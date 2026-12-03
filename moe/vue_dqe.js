// Fenêtres AVP et PRO-DCE : DQE détaillé sur la base TOUT TRAVAUX (choix des articles, métré, descriptifs)
"use strict";
const BT = window.BASE_TT;
// lot du DQE SERVIBAT (AVPS) → lot de la base TOUT TRAVAUX
const LOT_AVPS_BASE = {"00": "02", "01": "01", "02": "04", "03": "05", "04": "06", "05": "07", "06": "08", "07": "09", "08": "10", "09": "11", "10": "12", "11": "13", "12": "14", "13": "15", "14": "16", "15": "17", "16": "18", "17": "19", "18": "20", "19": "21", "20": "23"};
const LOT_CLAUSES = "24";
const cmpCode = (x, y) => { const a = x.split("."), b = y.split("."); for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] === undefined) return -1; if (b[i] === undefined) return 1; const na = parseInt(a[i], 10), nb_ = parseInt(b[i], 10); if (!isNaN(na) && !isNaN(nb_) && na !== nb_) return na - nb_; if (isNaN(na) !== isNaN(nb_)) return isNaN(na) ? 1 : -1; if (a[i] !== b[i]) return a[i].localeCompare(b[i]); } return 0; };
function surchBase() { let s = data.surcharges.find(x => x.id === "base"); if (!s) { s = {id: "base", prix: {}, desc: {}}; data.surcharges.push(s); } s.prix = s.prix || {}; s.desc = s.desc || {}; return s; }
// tous les articles disponibles pour une affaire (base + articles ajoutés + articles repris de l'AVPS)
function articles(a, phase) {
  const s = surchBase(), extra = ((a && a[phase]) || {}).extra || [];
  const perso = data.articles.map(x => Object.assign({type: "ligne", perso: true}, x));
  const liste = [...BT.articles.filter(x => x.code.split(".")[0] !== LOT_CLAUSES), ...perso, ...extra.map(x => Object.assign({type: "ligne", extra: true}, x))]
    .map(x => Object.assign({}, x, {lot: x.code.split(".")[0], pu: s.prix[x.code] ?? x.pu, desc: s.desc[x.code] ?? x.desc ?? ""}));
  return liste.sort((x, y) => cmpCode(x.code, y.code));
}
const lotsBase = () => Object.entries(BT.lots).filter(([l]) => l !== LOT_CLAUSES);
function etatDQE(a, phase) {
  a[phase] = a[phase] || {};
  const d = a[phase]; d.sel = d.sel || {}; d.extra = d.extra || [];
  return d;
}
function qteArticle(s) {
  const lignes = String(s.metre || "").split("\n").map(evalMetre).filter(Boolean);
  if (lignes.some(l => l.valeur || l.erreur)) return {q: lignes.reduce((t, l) => t + l.valeur, 0), metre: true, lignes};
  return {q: nb(s.qte), metre: false, lignes: []};
}
// lignes chiffrées d'une phase : [{art, sel, q, pu, montant}]
function lignesDQE(a, phase) {
  const d = etatDQE(a, phase), out = [];
  for (const art of articles(a, phase)) {
    if (art.type !== "ligne") continue;
    const s = d.sel[art.code];
    if (!s || !s.on) continue;
    const {q, metre, lignes} = qteArticle(s), pu = s.pu !== undefined && s.pu !== "" ? nb(s.pu) : nb(art.pu);
    const qr = Math.round(q * 100) / 100;
    out.push({art, sel: s, q: qr, pu, montant: Math.round(qr * pu * 100) / 100, metre, lignes});
  }
  return out;
}
// lots dans l'ordre (les clés "10", "11"… passeraient sinon avant "01")
const entreesLots = tot => Object.entries(tot.lots).sort((x, y) => cmpCode(x[0], y[0]));
function totauxDQE(a, phase) {
  const L = lignesDQE(a, phase), t = tauxTVA(a), lots = {};
  for (const x of L) lots[x.art.lot] = (lots[x.art.lot] || 0) + x.montant;
  const out = {lots: {}, ht: 0, tva: 0, taux_tva: t, nbArticles: L.length};
  for (const [l, ht] of Object.entries(lots).sort((x, y) => cmpCode(x[0], y[0]))) { const ht2 = Math.round(ht * 100) / 100, tv = Math.round(ht2 * t * 100) / 100; out.lots[l] = {ht: ht2, tva: tv, ttc: ht2 + tv}; out.ht += ht2; out.tva += tv; }
  out.ht = Math.round(out.ht * 100) / 100; out.tva = Math.round(out.tva * 100) / 100; out.ttc = out.ht + out.tva;
  return out;
}
// reprise de l'AVPS : mêmes éléments, mêmes quantités et mêmes prix unitaires
function repriseAVPS(a) {
  if (!a.avps) throw new Error("L'AVPS de cette affaire n'est pas encore fait");
  const R = AVPS.calculer(JSON.parse(JSON.stringify(a.avps)), estReno(a), prixPersoAVPS());
  const d = etatDQE(a, "avp"), codesBase = new Set(BT.articles.map(x => x.code));
  let n = 0, ajoutes = 0;
  const vus = {};
  for (const L of AVPS.nonNulles(R.lignes)) {
    if (L.type !== "ligne") continue;
    const taux = AVPS.CODES_TAUX.includes(L.code);
    const qte = taux ? 1 : L.qte, pu = taux ? L.montant : L.pu;
    let code = L.base || (L.code === "20.4" ? "23.6" : "");
    if (vus[code]) code = "";                      // article déjà pris par une autre ligne de l'AVPS : article à part
    if (!code || !codesBase.has(code)) {
      const lot = LOT_AVPS_BASE[L.lot] || "23";
      let ex = d.extra.find(x => x.source === L.code);
      if (!ex) { ex = {code: `${lot}.A${d.extra.filter(x => x.lot === lot).length + 1}`, lot, titre: L.titre, unite: taux ? "ft" : L.unite, pu, desc: "", source: L.code}; d.extra.push(ex); ajoutes++; }
      code = ex.code;
    }
    vus[code] = true;
    d.sel[code] = {on: true, qte: String(qte), metre: (d.sel[code] || {}).metre || "", loc: (d.sel[code] || {}).loc || "", pu, origine: "AVPS"};
    n++;
  }
  d.repris_le = aujourdhui();
  enregistrer(a);
  return {n, ajoutes};
}

/* ---------------- la fenêtre */
const etatVue = {avp: {onglet: "articles", filtre: "tous", cherche: "", ouverts: new Set()}, pro: {onglet: "articles", filtre: "coches", cherche: "", ouverts: new Set()}};
function vueDQE(phase) {
  const T = phase === "avp" ? "AVP — Avant-projet" : "PRO-DCE — Projet et consultation";
  const a = exigerAffaire(phase, T);
  if (!a) return;
  const d = etatDQE(a, phase), V = etatVue[phase], reno = estReno(a), tot = totauxDQE(a, phase);
  const vide = !Object.values(d.sel).some(s => s.on);
  entete(T, `<a href="#/">Accueil</a> › ${esc(a.nom)} › ${phase === "avp" ? "AVP" : "PRO-DCE"}`, phase === "avp"
    ? `<button class="btn sec" id="xDQE">${ico("excel")}<span class="txt-l">DQE Excel</span></button><button class="btn sec" id="xDesc">${ico("word")}<span class="txt-l">Descriptif Word</span></button>`
    : `<button class="btn orange" id="xDCE">${ico("zip")}<span class="txt-l">Créer le dossier DCE</span></button>`);
  const onglets = [["articles", "Articles et métré"], ["recap", "Récapitulatif"]];
  if (phase === "avp" && reno) onglets.push(["diag", "Synthèse · diagnostic · photos"]);
  if (phase === "pro") onglets.push(["plans", "Plans d'exécution"], ["dce", "Dossier DCE"]);
  if (!onglets.some(o => o[0] === V.onglet)) V.onglet = "articles";
  let h = selecteurAffaire(phase) + `<div class="bandeau">${boutonStatut(a, phase)}<div class="kpis-mini"><span>${tot.nbArticles} articles</span><span>Total HT <b>${euros(tot.ht, 2)}</b></span><span>TTC (${nbFr(tot.taux_tva * 100)} %) <b>${euros(tot.ttc, 2)}</b></span></div></div>`;
  if (vide && phase === "avp") h += `<div class="info">Commencez par <b>reprendre l'AVPS</b> (mêmes éléments, mêmes quantités et mêmes prix), puis complétez en cochant d'autres articles. <button class="btn petit" id="reprise">Reprendre l'AVPS</button></div>`;
  if (vide && phase === "pro") h += `<div class="info">Le DQE du PRO part de celui de l'AVP : vous pourrez ensuite finaliser les quantités. <button class="btn petit" id="reprisePro">Reprendre le DQE de l'AVP</button></div>`;
  h += `<div class="onglets-p">${onglets.map(([k, t]) => `<button data-ong="${k}" class="${V.onglet === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
  if (V.onglet === "articles") h += dqeArticles(a, phase, d, V);
  else if (V.onglet === "recap") h += dqeRecap(a, phase, tot);
  else if (V.onglet === "diag") h += vueDiagnostic(a);
  else if (V.onglet === "plans") h += vuePlansPRO(a);
  else if (V.onglet === "dce") h += vueExportDCE(a, tot);
  vue(h);
  brancherSelecteur(phase); brancherStatut(a, phase);
  tous("[data-ong]", b => b.onclick = () => { V.onglet = b.dataset.ong; vueDQE(phase); });
  lier("#reprise", () => { try { const r = repriseAVPS(a); toast(`${r.n} articles repris de l'AVPS${r.ajoutes ? ` (${r.ajoutes} ajoutés à la base de l'affaire)` : ""}`, 4000); vueDQE(phase); } catch (e) { toast(e.message, 5000); } });
  lier("#reprisePro", () => {
    if (!a.avp || !Object.values((a.avp || {}).sel || {}).some(s => s.on)) return toast("Le DQE de l'AVP est vide");
    if (Object.values(d.sel).some(s => s.on) && !confirm("Remplacer le DQE du PRO par celui de l'AVP ?")) return;
    d.sel = JSON.parse(JSON.stringify(a.avp.sel)); d.extra = JSON.parse(JSON.stringify(a.avp.extra || [])); d.repris_le = aujourdhui();
    enregistrer(a); toast("DQE de l'AVP repris"); vueDQE(phase);
  });
  lier("#xDQE", () => exporterAvecAttente(() => exporterDQEExcel(a, phase), "DQE"));
  lier("#xDesc", () => exporterAvecAttente(() => exporterDescriptif(a, phase), "Descriptif"));
  lier("#xDCE", () => { V.onglet = "dce"; vueDQE(phase); });
  if (V.onglet === "articles") brancherArticles(a, phase, d, V);
  if (V.onglet === "recap") { lier("#xDQE2", () => exporterAvecAttente(() => exporterDQEExcel(a, phase), "DQE")); lier("#xPdf2", () => exporterAvecAttente(() => exporterDQEPdf(a, phase), "PDF")); }
  if (V.onglet === "diag") brancherDiagnostic(a);
  if (V.onglet === "plans") brancherPlansPRO(a);
  if (V.onglet === "dce") brancherExportDCE(a);
}
async function exporterAvecAttente(f, nom) {
  try { toast(`Création : ${nom}…`, 60000); await f(); toast(`${nom} prêt`); } catch (e) { console.error(e); toast(nom + " : " + e.message, 7000); }
}
function dqeArticles(a, phase, d, V) {
  const arts = articles(a, phase), q = sansAccent(V.cherche.toLowerCase()), lignes = lignesDQE(a, phase);
  const parCode = Object.fromEntries(lignes.map(x => [x.art.code, x]));
  let h = `<div class="barre-outils"><input id="cherche" placeholder="Rechercher un article…" value="${esc(V.cherche)}">
    <div class="seg"><button data-f="tous" class="${V.filtre === "tous" ? "on" : ""}">Tous</button><button data-f="coches" class="${V.filtre === "coches" ? "on" : ""}">Cochés</button></div>
    <button class="btn sec petit" id="tousOuv">Tout ouvrir</button><button class="btn sec petit" id="nvArt">${ico("plus")} Nouvel article</button></div>`;
  for (const [lot, nom] of lotsBase()) {
    const duLot = arts.filter(x => x.lot === lot);
    const coches = duLot.filter(x => x.type === "ligne" && (d.sel[x.code] || {}).on);
    const montant = coches.reduce((t, x) => t + ((parCode[x.code] || {}).montant || 0), 0);
    let vis = duLot.filter(x => x.type === "ligne" && (V.filtre === "tous" || (d.sel[x.code] || {}).on));
    if (q) vis = vis.filter(x => sansAccent((x.titre + " " + x.code).toLowerCase()).includes(q));
    if (!vis.length && (q || V.filtre === "coches")) continue;
    const ouvert = V.ouverts.has(lot) || !!q;
    h += `<details class="lot-dqe" data-lotd="${lot}" ${ouvert ? "open" : ""}><summary><b>${lot}</b> ${esc(nom)}<span class="a-droite">${coches.length ? `<span class="pastille p-bleu">${coches.length}</span> ${euros(montant, 2)}` : ""}</span></summary>`;
    if (ouvert) {
      // titres intermédiaires affichés au-dessus de leurs articles
      let dernier = "";
      for (const x of vis) {
        const titre = duLot.filter(t => t.type === "titre" && x.code.startsWith(t.code + ".") && t.code !== lot).map(t => t.titre).join(" › ");
        if (titre !== dernier && titre) h += `<div class="art-titre">${esc(titre)}</div>`;
        dernier = titre;
        const s = d.sel[x.code] || {}, l = parCode[x.code], on = !!s.on;
        const qa = qteArticle(s);
        h += `<div class="art ${on ? "on" : ""}"><input type="checkbox" data-on="${x.code}" ${on ? "checked" : ""}>
          <div class="art-c"><div><span class="code">${x.code}</span> ${esc(x.titre)}${x.perso ? ` <span class="pastille p-jaune">ajouté</span>` : ""}${x.extra ? ` <span class="pastille p-orange">AVPS</span>` : ""}${s.origine === "AVPS" ? ` <span class="sous">· repris de l'AVPS</span>` : ""}</div>
          ${on && s.loc ? `<div class="sous">Localisation : ${esc(s.loc)}</div>` : ""}</div>
          <span class="u">${esc(x.unite)}</span>
          ${on ? `<span class="q">${qa.metre ? `<button class="btn sec petit" data-metre="${x.code}" title="Métré">${nbFr(qa.q)}</button>` : `<input class="mini" data-q="${x.code}" value="${esc(s.qte ?? "")}" placeholder="qté">`}</span>
          <input class="mini pu" data-pu="${x.code}" value="${esc(s.pu ?? x.pu)}" title="Prix unitaire HT"><span class="mt">${l ? euros(l.montant, 2) : ""}</span>
          <button class="btn sec petit" data-metre="${x.code}" title="Métré, localisation">${ico("edit")}</button>` : `<span class="q"></span><span class="pu sous">${euros(x.pu, 2)}</span><span class="mt"></span><span></span>`}
          <button class="btn sec petit" data-desc="${x.code}" title="Descriptif">${ico("avp")}${x.desc ? "" : "<i class='point-r'></i>"}</button></div>`;
      }
      if (!vis.length) h += `<div class="vide">Aucun article.</div>`;
    }
    h += `</details>`;
  }
  return h;
}
function brancherArticles(a, phase, d, V) {
  const sauver = () => enregistrer(a);
  const redessiner = () => { const y = scrollY; vueDQE(phase); scrollTo(0, y); };
  lier("#cherche", () => { V.cherche = $("#cherche").value; clearTimeout(V.t); V.t = setTimeout(() => { redessiner(); const c = $("#cherche"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 350); }, "oninput");
  tous("[data-f]", b => b.onclick = () => { V.filtre = b.dataset.f; redessiner(); });
  lier("#tousOuv", () => { const tout = lotsBase().every(([l]) => V.ouverts.has(l)); lotsBase().forEach(([l]) => tout ? V.ouverts.delete(l) : V.ouverts.add(l)); redessiner(); });
  tous("details[data-lotd]", e => e.ontoggle = () => { const l = e.dataset.lotd; if (e.open === V.ouverts.has(l)) return; e.open ? V.ouverts.add(l) : V.ouverts.delete(l); redessiner(); });
  tous("[data-on]", e => e.onchange = () => { const c = e.dataset.on; d.sel[c] = Object.assign(d.sel[c] || {qte: "", metre: "", loc: ""}, {on: e.checked}); sauver(); redessiner(); });
  tous("[data-q]", e => e.onchange = () => { d.sel[e.dataset.q].qte = e.value.trim(); sauver(); redessiner(); });
  tous("[data-pu]", e => e.onchange = () => { const v = e.value.trim(); if (v === "") delete d.sel[e.dataset.pu].pu; else d.sel[e.dataset.pu].pu = nb(v); sauver(); redessiner(); });
  tous("[data-metre]", e => e.onclick = () => feuilleMetre(a, phase, e.dataset.metre));
  tous("[data-desc]", e => e.onclick = () => feuilleDescriptif(a, phase, e.dataset.desc));
  lier("#nvArt", () => feuilleNouvelArticle(a, phase));
}
function feuilleMetre(a, phase, code) {
  const d = etatDQE(a, phase), art = articles(a, phase).find(x => x.code === code), s = d.sel[code];
  ouvrirFeuille(`<h3>${esc(code)} — ${esc(art.titre)}</h3><div class="sous">Unité : ${esc(art.unite)} · ${phase.toUpperCase()}</div>
    <label>Métré — une ligne par calcul, ex. « Séjour : 2 x 3,50 x 2,50 »</label>
    <div class="metre"><textarea id="mT" spellcheck="false" placeholder="Chambre 1 : 3,20 x 3,10&#10;Chambre 2 : 3,00 x 3,40">${esc(s.metre || "")}</textarea><div id="mR" class="metre-r"></div></div>
    <div class="grille2"><div><label>Quantité directe (si pas de métré)</label><input id="mQ" inputmode="decimal" value="${esc(s.qte ?? "")}"></div>
    <div><label>Localisation</label><input id="mL" value="${esc(s.loc || "")}" placeholder="vide = pièces du métré"></div></div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
  const calc = () => {
    const ls = $("#mT").value.split("\n"), r = ls.map(evalMetre);
    const t = r.reduce((x, y) => x + (y ? y.valeur : 0), 0);
    $("#mR").innerHTML = r.map(x => x ? (x.erreur ? `<div class="err">?</div>` : `<div>${nbFr(x.valeur)}</div>`) : `<div>&nbsp;</div>`).join("") + `<div class="tot">Total : ${nbFr(t)} ${esc(art.unite)}</div>`;
  };
  $("#mT").oninput = calc; calc();
  $("#mT").onscroll = () => $("#mR").scrollTop = $("#mT").scrollTop;
  $("#ann").onclick = () => fermerFeuille();
  $("#ok").onclick = () => {
    s.metre = $("#mT").value.replace(/\s+$/, ""); s.qte = $("#mQ").value.trim();
    let loc = $("#mL").value.trim();
    if (!loc) { const libs = [...new Set(s.metre.split("\n").map(evalMetre).filter(x => x && x.lib).map(x => x.lib))]; if (libs.length) loc = libs.join(", "); }
    s.loc = loc; enregistrer(a); fermerFeuille();
  };
  setTimeout(() => $("#mT").focus(), 80);
}
function feuilleDescriptif(a, phase, code) {
  const art = articles(a, phase).find(x => x.code === code), s = surchBase();
  const base = BT.articles.find(x => x.code === code);
  ouvrirFeuille(`<h3>${esc(code)} — ${esc(art.titre)}</h3><div class="sous">Descriptif (sert au descriptif AVP et aux CCTP). Une modification vaut pour toutes les affaires.</div>
    ${base && base.desc_propose ? `<div class="info">Descriptif proposé (absent du Word d'origine) : relisez-le.</div>` : ""}
    <textarea id="dT" style="min-height:260px">${esc(art.desc)}</textarea>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ia">${ico("ia")} Proposer un descriptif (Claude)</button>
    ${code in s.desc ? `<button class="btn sec" id="orig">Revenir au texte d'origine</button>` : ""}<button class="btn sec" id="ann">Fermer</button></div>`, true);
  $("#ann").onclick = () => fermerFeuille();
  $("#ok").onclick = () => { s.desc[code] = $("#dT").value.trim(); enregistrer(s); fermerFeuille(); };
  lier("#orig", () => { delete s.desc[code]; enregistrer(s); fermerFeuille(); });
  $("#ia").onclick = async () => {
    try { $("#ia").disabled = true; $("#ia").innerHTML = `<span class="attente"></span> Rédaction…`; $("#dT").value = await proposerDescriptif(art, a); }
    catch (e) { toast(e.message, 6000); } finally { $("#ia").disabled = false; $("#ia").innerHTML = `${ico("ia")} Proposer un descriptif (Claude)`; }
  };
}
async function proposerDescriptif(art, a) {
  const lot = BT.lots[art.lot] || "";
  const exemples = BT.articles.filter(x => x.lot === art.lot && x.desc && !x.desc_propose && x.type === "ligne").slice(0, 3).map(x => `« ${x.titre} » :\n${x.desc}`).join("\n\n");
  const t = await appelClaude([{type: "text", text: `Tu es économiste de la construction et maître d'œuvre en Martinique (Antilles françaises).
Rédige le descriptif technique (style CCTP) de l'article suivant, pour un ${a && estReno(a) ? "projet de rénovation" : "projet de construction neuve"} de maison individuelle.
Lot : ${art.lot} - ${lot}
Article : ${art.titre}
Unité : ${art.unite}

Tiens compte du contexte de la Martinique : climat tropical humide, milieu marin (fixations inox ou galvanisées), vents cycloniques, zone sismique 5 (Eurocode 8), termites, réglementation RTAA DOM, normes NF et DTU.
Style : phrases courtes et précises, 3 à 8 lignes, ce que comprend le prix (fourniture, pose, sujétions), sans titre, sans prix, sans puce markdown.
Exemples d'articles du même lot :
${exemples || "(aucun)"}

Réponds uniquement avec le texte du descriptif.`}], 1500);
  return t.replace(/^["«\s]+|["»\s]+$/g, "");
}
function feuilleNouvelArticle(a, phase) {
  ouvrirFeuille(`<h3>Nouvel article</h3><div class="sous">Il est ajouté à la base et sera disponible pour toutes les affaires.</div>
    <label>Lot</label><select id="nLot">${lotsBase().map(([l, n]) => `<option value="${l}">${l} · ${esc(n)}</option>`).join("")}</select>
    <label>Désignation</label><input id="nTit">
    <div class="grille2"><div><label>Unité</label><input id="nU" list="unites" placeholder="m², ml, u, ft…"><datalist id="unites">${["m²", "m³", "ml", "u", "ft", "ens", "kg"].map(u => `<option value="${u}">`).join("")}</datalist></div>
    <div><label>Prix unitaire HT</label><input id="nPu" inputmode="decimal"></div></div>
    <label>Descriptif</label><textarea id="nDesc" style="min-height:160px"></textarea>
    <div class="btns"><button class="btn" id="ok">Ajouter et cocher</button><button class="btn sec" id="ia">${ico("ia")} Proposer un descriptif (Claude)</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
  $("#ann").onclick = () => fermerFeuille();
  $("#ia").onclick = async () => {
    const titre = $("#nTit").value.trim(); if (!titre) return toast("Indiquez d'abord la désignation");
    try { $("#ia").disabled = true; $("#ia").innerHTML = `<span class="attente"></span> Rédaction…`; $("#nDesc").value = await proposerDescriptif({lot: $("#nLot").value, titre, unite: $("#nU").value}, a); }
    catch (e) { toast(e.message, 6000); } finally { $("#ia").disabled = false; $("#ia").innerHTML = `${ico("ia")} Proposer un descriptif (Claude)`; }
  };
  $("#ok").onclick = () => {
    const lot = $("#nLot").value, titre = $("#nTit").value.trim();
    if (!titre) return toast("Indiquez la désignation");
    const n = data.articles.filter(x => x.code.split(".")[0] === lot).length + 1;
    const art = {id: nouvelId(), code: `${lot}.P${n}`, titre, unite: $("#nU").value.trim() || "u", pu: nb($("#nPu").value), desc: $("#nDesc").value.trim()};
    data.articles.push(art); enregistrer(art);
    const d = etatDQE(a, phase); d.sel[art.code] = {on: true, qte: "", metre: "", loc: ""}; enregistrer(a);
    etatVue[phase].ouverts.add(lot); fermerFeuille();
    if (!art.desc) toast("Pensez au descriptif : bouton « Proposer un descriptif »", 5000);
  };
}
function dqeRecap(a, phase, tot) {
  return `<div class="btns"><button class="btn sec" id="xDQE2">${ico("excel")} DQE Excel</button><button class="btn sec" id="xPdf2">${ico("fichier")} DQE PDF</button></div>
    <div class="carte"><table class="tableau"><thead><tr><th>Lot</th><th class="num">Montant HT</th><th class="num">TVA ${nbFr(tot.taux_tva * 100)} %</th><th class="num">Montant TTC</th></tr></thead><tbody>
    ${entreesLots(tot).map(([l, v]) => `<tr><td><b>${l}</b> ${esc(BT.lots[l] || "")}</td><td class="num">${euros(v.ht, 2)}</td><td class="num">${euros(v.tva, 2)}</td><td class="num">${euros(v.ttc, 2)}</td></tr>`).join("") || `<tr><td colspan="4" class="vide">Aucun article coché.</td></tr>`}
    </tbody><tfoot><tr><td>Total</td><td class="num">${euros(tot.ht, 2)}</td><td class="num">${euros(tot.tva, 2)}</td><td class="num"><b>${euros(tot.ttc, 2)}</b></td></tr></tfoot></table></div>`;
}

/* ---------------- rénovation : synthèse, diagnostic, rapport photo */
function vueDiagnostic(a) {
  const g = a.avp.diagnostic = a.avp.diagnostic || {synthese: "", diagnostic: "", photos: []};
  return `<div class="grille g2e"><div><h2>Synthèse</h2><div class="carte" style="padding:10px"><textarea id="gS" style="min-height:180px;border:0;outline:0" placeholder="Contexte, demande du maître d'ouvrage, état général du bâtiment, contraintes…">${esc(g.synthese)}</textarea></div>
    <h2>Diagnostic</h2><div class="carte" style="padding:10px"><textarea id="gD" style="min-height:260px;border:0;outline:0" placeholder="Structure, toiture, menuiseries, réseaux, humidité, termites, amiante/plomb…">${esc(g.diagnostic)}</textarea></div></div>
    <div><h2>Rapport photo<span class="a-droite"><button class="btn sec petit" id="ajPh">${ico("camera")} Ajouter des photos</button></span></h2>
    <div class="carte">${g.photos.map((p, i) => `<div class="ligne"><span>${ico("camera")}</span><div class="corps"><a href="#" data-ouvrir="${esc(p.chemin)}">${esc(p.nom)}</a>
      <input data-leg="${i}" value="${esc(p.legende || "")}" placeholder="Légende (pièce, constat…)"></div><button class="btn sec petit" data-supph="${i}">${ico("x")}</button></div>`).join("") || `<div class="vide">Aucune photo.</div>`}</div>
    <div class="btns"><button class="btn" id="xRap">${ico("word")} Rapport Word (synthèse, diagnostic, photos)</button></div></div></div>`;
}
function brancherDiagnostic(a) {
  const g = a.avp.diagnostic; let t = null;
  const plusTard = () => { clearTimeout(t); t = setTimeout(() => enregistrer(a), 600); };
  edition = true;
  $("#gS").oninput = () => { g.synthese = $("#gS").value; plusTard(); };
  $("#gD").oninput = () => { g.diagnostic = $("#gD").value; plusTard(); };
  tous("[data-leg]", e => e.oninput = () => { g.photos[+e.dataset.leg].legende = e.value; plusTard(); });
  tous("[data-ouvrir]", e => e.onclick = ev => { ev.preventDefault(); ouvrirFichier(e.dataset.ouvrir); });
  tous("[data-supph]", e => e.onclick = () => { if (confirm("Retirer cette photo du rapport ?")) { g.photos.splice(+e.dataset.supph, 1); enregistrer(a); vueDQE("avp"); } });
  $("#ajPh").onclick = async () => {
    const fs = await choisirFichiers({accept: "image/*"}); let n = 0;
    for (const f of fs) {
      try {
        toast(`Envoi de ${f.name}…`, 60000);
        const b = await reduireImage(f), nom = f.name.replace(/\.[^.]+$/, "") + ".jpg", chemin = `${dossierAffaire(a)}/AVP/Photos diagnostic/${nom}`;
        await deposer(chemin, b); g.photos.push({nom, chemin, legende: ""}); n++;
      } catch (e) { toast(e.message, 6000); break; }
    }
    if (n) { enregistrer(a); toast(n + " photo(s) ajoutée(s)"); vueDQE("avp"); }
  };
  $("#xRap").onclick = () => exporterAvecAttente(() => exporterRapportDiagnostic(a), "Rapport");
}

/* ---------------- PRO : plans d'exécution par lot */
function vuePlansPRO(a) {
  const pl = a.pro.plans = a.pro.plans || {}, tot = totauxDQE(a, "pro");
  const lots = [...new Set([...Object.keys(tot.lots), ...Object.keys(pl).filter(l => pl[l].length)])].sort(cmpCode);
  return `<div class="info">Classez les plans d'exécution par lot : ils sont rangés dans OneDrive (${esc(dossierAffaire(a))}/PRO-DCE/Plans) et joints au dossier DCE de chaque lot. Les plans « Généraux » vont à toutes les entreprises.</div>
    ${["00", ...lots].map(l => `<div class="carte"><div class="carte-tete"><h3>${l === "00" ? "Plans généraux (tous les lots)" : `${l} · ${esc(BT.lots[l] || "")}`}</h3><button class="btn sec petit" data-ajplan="${l}">${ico("plus")} Plans</button></div>
    ${listeFichiersHtml(pl[l] || [], "supplan-" + l)}</div>`).join("")}`;
}
function brancherPlansPRO(a) {
  const pl = a.pro.plans;
  tous("[data-ajplan]", e => e.onclick = async () => {
    const l = e.dataset.ajplan; pl[l] = pl[l] || [];
    if (await ajouterFichiers(a, `PRO-DCE/Plans/${l === "00" ? "00 - Généraux" : l + " - " + nomDossier(BT.lots[l] || "")}`, pl[l])) vueDQE("pro");
  });
  tous("[data-ouvrir]", e => e.onclick = ev => { ev.preventDefault(); ouvrirFichier(e.dataset.ouvrir); });
  for (const l of Object.keys(pl)) tous(`[data-supplan-${l}]`, e => e.onclick = () => { if (confirm("Retirer ce plan de la liste ? (il reste dans OneDrive)")) { pl[l].splice(+e.getAttribute(`data-supplan-${l}`), 1); enregistrer(a); vueDQE("pro"); } });
}
function vueExportDCE(a, tot) {
  const pl = a.pro.plans || {};
  return `<div class="carte pad"><h3 style="margin-top:0">Dossier de consultation des entreprises</h3>
    <p>Un seul dossier ZIP contenant :</p>
    <ul class="liste-dce"><li><b>DQE</b> complet en Excel (${Object.keys(tot.lots).length} lots, ${euros(tot.ht, 2)} HT)</li>
    <li><b>CCTP</b> en Word : clauses communes + un CCTP par lot (descriptifs des articles retenus)</li>
    <li><b>DPGF</b> en Excel pour chaque lot (quantités, prix à remplir par l'entreprise)</li>
    <li><b>Plans</b> : généraux + plans d'exécution de chaque lot (${Object.values(pl).reduce((n, x) => n + x.length, 0)} fichier(s))</li></ul>
    <label class="case" style="border:0;padding-left:0"><input type="checkbox" id="dOne" checked> Ranger aussi le dossier dans OneDrive (${esc(dossierAffaire(a))}/PRO-DCE)</label>
    <div class="btns"><button class="btn orange" id="goDCE">${ico("zip")} Créer le dossier DCE</button></div>
    ${a.pro.export_le ? `<div class="sous">Dernier dossier créé le ${fr(a.pro.export_le)}.</div>` : ""}<div id="dceEtat" class="sous"></div></div>`;
}
function brancherExportDCE(a) {
  $("#goDCE").onclick = async () => {
    $("#goDCE").disabled = true;
    try { await exporterDCE(a, $("#dOne").checked, t => $("#dceEtat").textContent = t); a.pro.export_le = aujourdhui(); enregistrer(a); toast("Dossier DCE créé"); }
    catch (e) { console.error(e); toast("DCE : " + e.message, 8000); $("#dceEtat").textContent = e.message; }
    finally { $("#goDCE").disabled = false; }
  };
}
