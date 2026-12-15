// Fenêtres AVP et PRO-DCE : DQE détaillé sur la base TOUT TRAVAUX (choix des articles, métré, descriptifs)
"use strict";
const BT = window.BASE_TT;
// lot du DQE SERVIBAT (AVPS) → lot de la base TOUT TRAVAUX
const LOT_AVPS_BASE = {"00": "02", "01": "01", "02": "04", "03": "05", "04": "06", "05": "07", "06": "08", "07": "09", "08": "10", "09": "11", "10": "12", "11": "13", "12": "14", "13": "15", "14": "16", "15": "17", "16": "18", "17": "19", "18": "20", "19": "21", "20": "23"};
const LOT_CLAUSES = "24";
const cmpCode = (x, y) => { const a = x.split("."), b = y.split("."); for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] === undefined) return -1; if (b[i] === undefined) return 1; const na = parseInt(a[i], 10), nb_ = parseInt(b[i], 10); if (!isNaN(na) && !isNaN(nb_) && na !== nb_) return na - nb_; if (isNaN(na) !== isNaN(nb_)) return isNaN(na) ? 1 : -1; if (a[i] !== b[i]) return a[i].localeCompare(b[i]); } return 0; };
function surchBase() { let s = data.surcharges.find(x => x.id === "base"); if (!s) { s = {id: "base", prix: {}, desc: {}}; data.surcharges.push(s); } s.prix = s.prix || {}; s.desc = s.desc || {}; s.titre = s.titre || {}; s.unite = s.unite || {}; s.masques = s.masques || {}; s.lots = s.lots || {}; s.lotsSup = s.lotsSup || {}; s.ordreLots = s.ordreLots || []; return s; }
// ordre des lots : celui choisi dans « Lots » (flèches), sinon par numéro ; un lot absent de la liste va à la fin
function cmpLot(x, y) {
  const o = surchBase().ordreLots, i = o.indexOf(x), j = o.indexOf(y);
  if (i >= 0 && j >= 0) return i - j;
  if (i >= 0 !== j >= 0) return i >= 0 ? -1 : 1;
  return cmpCode(x, y);
}
// lots : ceux de la base TOUT TRAVAUX, renommés ou supprimés, + les lots ajoutés (surcharge "base")
const LOTS_ORIG = Object.assign({}, BT.lots);
function majLots() {
  const s = surchBase(), l = Object.assign({}, LOTS_ORIG, s.lots);
  for (const k of Object.keys(s.lotsSup)) if (k !== LOT_CLAUSES) delete l[k];
  BT.lots = l;
}
// article coché dans au moins une affaire (AVP, PRO-DCE…)
const codeUtilise = code => (data.affaires || []).some(a => Object.values(a).some(v => v && typeof v === "object" && v.sel && v.sel[code] && v.sel[code].on));
const articleMasque = (s, x) => !!s.masques[x.code] || !!s.lotsSup[x.code.split(".")[0]];
// tous les articles disponibles pour une affaire (base + articles ajoutés + articles repris de l'AVPS)
function articles(a, phase, avecSupprimes) {
  majLots();
  const s = surchBase(), extra = ((a && a[phase]) || {}).extra || [], sel = ((a && a[phase]) || {}).sel || {};
  const perso = data.articles.map(x => Object.assign({type: "ligne", perso: true}, x));
  const liste = [...BT.articles.filter(x => x.code.split(".")[0] !== LOT_CLAUSES), ...perso, ...extra.map(x => Object.assign({type: "ligne", extra: true}, x))]
    .map(x => Object.assign({}, x, {lot: x.code.split(".")[0], titre: s.titre[x.code] || x.titre, titre_base: x.titre, unite: s.unite[x.code] || x.unite, pu: s.prix[x.code] ?? x.pu, desc: s.desc[x.code] ?? x.desc ?? "", masque: !x.extra && articleMasque(s, x)}))
    // article supprimé de la base : il disparaît, sauf dans les affaires où il est déjà coché
    .filter(x => !x.masque || avecSupprimes || (sel[x.code] && sel[x.code].on));
  return liste.sort((x, y) => cmpLot(x.lot, y.lot) || cmpCode(x.code, y.code));
}
// les clés "10"…"23" passent sinon avant "01"…"09" (ordre des objets JavaScript) : on trie par numéro
const lotsBase = () => (majLots(), Object.entries(BT.lots)).filter(([l]) => l !== LOT_CLAUSES).sort((x, y) => cmpLot(x[0], y[0]));
function etatDQE(a, phase) {
  a[phase] = a[phase] || {};
  const d = a[phase]; d.sel = d.sel || {}; d.extra = d.extra || [];
  return d;
}
function qteArticle(s) {
  const lignes = evalMetreLignes(s.metre).filter(Boolean);
  if (lignes.some(l => l.valeur || l.erreur)) return {q: totalMetre(lignes), metre: true, lignes};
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
// numéros dans l'ordre : par lot, les articles cochés numérotés 1, 2, 3… (05.1, 05.2…) dans l'ordre de la base
const renumActive = (a, phase) => etatDQE(a, phase).renum !== false;
function numerosDQE(a, phase) {
  const out = {}, n = {};
  for (const x of lignesDQE(a, phase)) { const l = x.art.lot; n[l] = (n[l] || 0) + 1; out[x.art.code] = `${l}.${n[l]}`; }
  return out;
}
const numeroAff = (a, phase, code, nums) => renumActive(a, phase) && nums[code] ? nums[code] : code;
// lots dans l'ordre (les clés "10", "11"… passeraient sinon avant "01")
const entreesLots = tot => Object.entries(tot.lots).sort((x, y) => cmpLot(x[0], y[0]));
function totauxDQE(a, phase) {
  const L = lignesDQE(a, phase), t = tauxTVA(a), lots = {};
  for (const x of L) lots[x.art.lot] = (lots[x.art.lot] || 0) + x.montant;
  const out = {lots: {}, ht: 0, tva: 0, taux_tva: t, nbArticles: L.length};
  for (const [l, ht] of Object.entries(lots).sort((x, y) => cmpLot(x[0], y[0]))) { const ht2 = Math.round(ht * 100) / 100, tv = Math.round(ht2 * t * 100) / 100; out.lots[l] = {ht: ht2, tva: tv, ttc: ht2 + tv}; out.ht += ht2; out.tva += tv; }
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
const etatVue = {avp: {onglet: "articles", filtre: "tous", tri: "num", cherche: "", ouverts: new Set(), filtreM: "tous", chercheM: "", artM: "", recapDetail: true},
  pro: {onglet: "articles", filtre: "coches", tri: "num", cherche: "", ouverts: new Set(), filtreM: "tous", chercheM: "", artM: "", recapDetail: true}};
// 1. Choix des articles : tous ou cochés ; 2. Métré : filtres sur les articles cochés
const FILTRES_DQE = [["tous", "Tous"], ["coches", "Cochés"]];
const FILTRES_METRE = [["tous", "Tous"], ["metre", "Avec métré"], ["sansmetre", "Sans métré"], ["sansqte", "Quantité à saisir"]];
const TRIS_DQE = [["num", "N° (ordre des numéros)"], ["nom", "Désignation (A → Z)"], ["montant", "Montant (le plus cher d'abord)"], ["loc", "Localisation"]];
function vueDQE(phase) {
  const T = phase === "avp" ? "AVP — Avant-projet" : "PRO-DCE — Projet et consultation";
  const a = exigerAffaire(phase, T);
  if (!a) return;
  const d = etatDQE(a, phase), V = etatVue[phase], reno = estReno(a), tot = totauxDQE(a, phase);
  const vide = !Object.values(d.sel).some(s => s.on);
  entete(T, `<a href="#/">Accueil</a> › ${esc(a.nom)} › ${phase === "avp" ? "AVP" : "PRO-DCE"}`, phase === "avp"
    ? `<button class="btn sec" id="xDQE">${ico("excel")}<span class="txt-l">DQE Excel</span></button><button class="btn sec" id="xDesc">${ico("word")}<span class="txt-l">Descriptif Word</span></button>`
    : `<button class="btn orange" id="xDCE">${ico("zip")}<span class="txt-l">Créer le dossier DCE</span></button>`);
  // comme Dossier AAH : 1. choix des articles (et ajout), 2. métré, 3. récapitulatif du DQE détaillé
  const onglets = [["articles", "1. Choix des articles"], ["metre", "2. Métré"], ["recap", "3. Récap DQE détaillé"]];
  if (phase === "avp" && reno) onglets.push(["diag", "Synthèse · diagnostic · photos"]);
  if (phase === "pro") onglets.push(["plans", "Plans d'exécution"], ["dce", "Dossier DCE"]);
  if (!onglets.some(o => o[0] === V.onglet)) V.onglet = "articles";
  let h = selecteurAffaire(phase) + `<div class="bandeau">${boutonStatut(a, phase)}<div class="kpis-mini"><span>${tot.nbArticles} articles</span><span>Total HT <b>${euros(tot.ht, 2)}</b></span><span>TTC (${nbFr(tot.taux_tva * 100)} %) <b>${euros(tot.ttc, 2)}</b></span></div></div>`;
  if (vide && phase === "avp") h += `<div class="info">Commencez par <b>reprendre l'AVPS</b> (mêmes éléments, mêmes quantités et mêmes prix), puis complétez en cochant d'autres articles. <button class="btn petit" id="reprise">Reprendre l'AVPS</button></div>`;
  if (vide && phase === "pro") h += `<div class="info">Le DQE du PRO part de celui de l'AVP : vous pourrez ensuite finaliser les quantités. <button class="btn petit" id="reprisePro">Reprendre le DQE de l'AVP</button></div>`;
  h += `<div class="onglets-p">${onglets.map(([k, t]) => `<button data-ong="${k}" class="${V.onglet === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
  if (V.onglet === "articles") h += dqeArticles(a, phase, d, V);
  else if (V.onglet === "metre") h += dqeMetre(a, phase, d, V, tot);
  else if (V.onglet === "recap") h += dqeRecap(a, phase, tot, V);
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
  if (V.onglet === "metre") brancherMetre(a, phase, d, V);
  if (V.onglet === "recap") {
    lier("#xDQE2", () => exporterAvecAttente(() => exporterDQEExcel(a, phase), "DQE")); lier("#xPdf2", () => exporterAvecAttente(() => exporterDQEPdf(a, phase), "PDF"));
    tous("[data-recd]", b => b.onclick = () => { V.recapDetail = b.dataset.recd === "1"; vueDQE(phase); });
    tous("[data-fr]", b => b.onclick = () => { V.filtreR = b.dataset.fr; vueDQE(phase); });
    tous("[data-versm]", r => r.onclick = () => { V.onglet = "metre"; V.artM = r.dataset.versm; V.filtreM = "tous"; V.chercheM = ""; vueDQE(phase); });
  }
  if (V.onglet === "diag") brancherDiagnostic(a);
  if (V.onglet === "plans") brancherPlansPRO(a);
  if (V.onglet === "dce") brancherExportDCE(a);
}
async function exporterAvecAttente(f, nom) {
  try { toast(`Création : ${nom}…`, 60000); await f(); toast(`${nom} prêt`); } catch (e) { console.error(e); toast(nom + " : " + e.message, 7000); }
}
function dqeArticles(a, phase, d, V) {
  const arts = articles(a, phase), q = sansAccent(V.cherche.toLowerCase()), lignes = lignesDQE(a, phase);
  const parCode = Object.fromEntries(lignes.map(x => [x.art.code, x])), nums = numerosDQE(a, phase), renum = renumActive(a, phase);
  if (!FILTRES_DQE.some(f => f[0] === V.filtre)) V.filtre = "tous";
  const garde = x => { const s = d.sel[x.code] || {}, l = parCode[x.code];
    if (V.filtre === "tous") return true; if (!s.on) return false;
    if (V.filtre === "metre") return !!(l && l.metre);
    if (V.filtre === "sansmetre") return !(l && l.metre);
    if (V.filtre === "sansqte") return !(l && l.q);
    return true; };
  const trier = l => V.tri === "nom" ? [...l].sort((x, y) => x.titre.localeCompare(y.titre, "fr"))
    : V.tri === "montant" ? [...l].sort((x, y) => ((parCode[y.code] || {}).montant || 0) - ((parCode[x.code] || {}).montant || 0) || cmpCode(x.code, y.code))
    : V.tri === "loc" ? [...l].sort((x, y) => ((d.sel[x.code] || {}).loc || "~").localeCompare((d.sel[y.code] || {}).loc || "~", "fr") || cmpCode(x.code, y.code))
    : [...l].sort((x, y) => cmpCode(x.code, y.code));
  let h = `<div class="barre-outils"><input id="cherche" placeholder="Rechercher un article, un numéro…" value="${esc(V.cherche)}">
    <div class="seg">${FILTRES_DQE.map(([k, t]) => `<button data-f="${k}" class="${V.filtre === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <select id="triDQE" title="Ordre des articles dans chaque lot" style="width:auto">${TRIS_DQE.map(([k, t]) => `<option value="${k}" ${V.tri === k ? "selected" : ""}>Trier : ${t}</option>`).join("")}</select>
    <label class="case" style="border:0;padding:0;margin:0;display:inline-flex;gap:6px;align-items:center;width:auto" title="Les articles cochés sont renumérotés 1, 2, 3… dans chaque lot (affichage et exports)"><input type="checkbox" id="renum" style="width:auto" ${renum ? "checked" : ""}> Numéros dans l'ordre</label>
    <button class="btn sec petit" id="tousOuv">Tout ouvrir</button><button class="btn sec petit" id="nvArt">${ico("plus")} Nouvel article</button></div>
    <div class="sous" style="margin:-4px 0 8px">Cochez les articles du DQE (prix modifiable pour cette affaire). Les quantités se saisissent dans l'onglet <b>2. Métré</b>.</div>`;
  if (V.filtre !== "tous") { const nb_ = arts.filter(x => x.type === "ligne" && garde(x)).length; h += `<div class="sous" style="margin:-4px 0 8px">${nb_} article(s) coché(s)</div>`; }
  for (const [lot, nom] of lotsBase()) {
    const duLot = arts.filter(x => x.lot === lot);
    const coches = duLot.filter(x => x.type === "ligne" && (d.sel[x.code] || {}).on);
    const montant = coches.reduce((t, x) => t + ((parCode[x.code] || {}).montant || 0), 0);
    let vis = duLot.filter(x => x.type === "ligne" && garde(x));
    if (q) vis = vis.filter(x => sansAccent((x.titre + " " + x.code + " " + (nums[x.code] || "") + " " + ((d.sel[x.code] || {}).loc || "")).toLowerCase()).includes(q));
    if (!vis.length && (q || V.filtre !== "tous")) continue;
    vis = trier(vis);
    const ouvert = V.ouverts.has(lot) || !!q;
    h += `<details class="lot-dqe" data-lotd="${lot}" ${ouvert ? "open" : ""}><summary><b>${lot}</b> ${esc(nom)}<span class="a-droite">${coches.length ? `<span class="pastille p-bleu">${coches.length}</span> ${euros(montant, 2)}` : ""}</span></summary>`;
    if (ouvert) {
      // titres intermédiaires affichés au-dessus de leurs articles (tri par numéro seulement)
      let dernier = "";
      for (const x of vis) {
        const titre = V.tri !== "num" ? "" : duLot.filter(t => t.type === "titre" && x.code.startsWith(t.code + ".") && t.code !== lot).map(t => t.titre).join(" › ");
        if (titre !== dernier && titre) h += `<div class="art-titre">${esc(titre)}</div>`;
        dernier = titre;
        const s = d.sel[x.code] || {}, l = parCode[x.code], on = !!s.on;
        const qa = qteArticle(s), numero = on && renum && nums[x.code] ? nums[x.code] : "";
        h += `<div class="art ${on ? "on" : ""}"><input type="checkbox" data-on="${x.code}" ${on ? "checked" : ""}>
          <div class="art-c"><div>${numero ? `<span class="code num-dqe" title="N° dans le DQE (base : ${x.code})">${numero}</span> <span class="sous">${x.code}</span>` : `<span class="code">${x.code}</span>`} ${esc(x.titre)}${x.perso ? ` <span class="pastille p-jaune">ajouté</span>` : ""}${x.extra ? (x.source ? ` <span class="pastille p-orange">AVPS</span>` : ` <span class="pastille p-jaune">cette affaire</span>`) : ""}${s.origine === "AVPS" ? ` <span class="sous">· repris de l'AVPS</span>` : ""}${x.perso || x.extra ? ` <a href="#" class="sous" data-modart="${x.code}">modifier</a>` : ""}</div>
          ${on && s.loc ? `<div class="sous">Localisation : ${esc(s.loc)}</div>` : ""}</div>
          <span class="u">${esc(x.unite)}</span>
          ${on ? `<span class="q sous" title="Quantité (onglet 2. Métré)">${qa.q ? nbFr(qa.q) : "—"}</span>
          <input class="mini pu ${s.pu !== undefined && s.pu !== "" ? "modif" : ""}" data-pu="${x.code}" value="${esc(s.pu ?? x.pu)}" title="${s.pu !== undefined && s.pu !== "" ? `Prix de cette affaire (base : ${nbFr(x.pu)} €) — videz la case pour reprendre le prix de la base` : "Prix unitaire HT (prix de la base)"}"><span class="mt">${l ? euros(l.montant, 2) : ""}</span>
          <button class="btn sec petit" data-allerm="${x.code}" title="Métré de cet article">${ico("edit")}</button>` : `<span class="q"></span><span class="pu sous">${euros(x.pu, 2)}</span><span class="mt"></span><span></span>`}
          <button class="btn sec petit" data-desc="${x.code}" title="Descriptif">${ico("avp")}${x.desc ? "" : "<i class='point-r'></i>"}</button></div>`;
      }
      if (!vis.length) h += `<div class="vide">Aucun article.</div>`;
      h += `<div class="pad-s"><button class="btn sec petit" data-nvlot="${lot}">${ico("plus")} Ajouter un article dans ce lot</button></div>`;
    }
    h += `</details>`;
  }
  if (V.filtre !== "tous" && !arts.some(x => x.type === "ligne" && garde(x))) h += `<div class="carte pad"><div class="vide">Aucun article pour ce filtre.</div></div>`;
  return h;
}
function brancherArticles(a, phase, d, V) {
  // fiche actuelle (une synchronisation OneDrive peut l'avoir remplacée depuis l'affichage)
  const aF = () => data.affaires.find(x => x.id === a.id) || a, dF = () => etatDQE(aF(), phase);
  const sauver = () => enregistrer(aF());
  const redessiner = () => { const y = scrollY; vueDQE(phase); scrollTo(0, y); };
  lier("#cherche", () => { V.cherche = $("#cherche").value; clearTimeout(V.t); V.t = setTimeout(() => { redessiner(); const c = $("#cherche"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 350); }, "oninput");
  tous("[data-f]", b => b.onclick = () => { V.filtre = b.dataset.f; redessiner(); });
  lier("#triDQE", () => { V.tri = $("#triDQE").value; redessiner(); }, "onchange");
  lier("#renum", () => { dF().renum = $("#renum").checked; sauver(); toast(d.renum ? "Numéros dans l'ordre (affichage et exports)" : "Numéros de la base conservés"); redessiner(); }, "onchange");
  lier("#tousOuv", () => { const tout = lotsBase().every(([l]) => V.ouverts.has(l)); lotsBase().forEach(([l]) => tout ? V.ouverts.delete(l) : V.ouverts.add(l)); redessiner(); });
  tous("details[data-lotd]", e => e.ontoggle = () => { const l = e.dataset.lotd; if (e.open === V.ouverts.has(l)) return; e.open ? V.ouverts.add(l) : V.ouverts.delete(l); redessiner(); });
  tous("[data-on]", e => e.onchange = () => { const c = e.dataset.on, d = dF(); d.sel[c] = Object.assign(d.sel[c] || {qte: "", metre: "", loc: ""}, {on: e.checked}); sauver(); redessiner(); });
  tous("[data-allerm]", e => e.onclick = () => { V.onglet = "metre"; V.artM = e.dataset.allerm; V.filtreM = "tous"; V.chercheM = ""; vueDQE(phase); scrollTo(0, 0); });
  tous("[data-nvlot]", e => e.onclick = () => feuilleNouvelArticle(a, phase, e.dataset.nvlot));
  tous("[data-modart]", e => e.onclick = ev => { ev.preventDefault(); feuilleModifArticle(a, phase, e.dataset.modart); });
  // prix de l'affaire : pris en compte pendant la frappe ; vide ou égal au prix de la base = prix de la base (suit ses modifications)
  const majPu = e => {
    const c = e.dataset.pu, v = e.value.trim(), d = dF(), base = (articles(aF(), phase, true).find(x => x.code === c) || {}).pu;
    if (!d.sel[c]) return;
    if (v === "" || nb(v) === nb(base)) delete d.sel[c].pu; else d.sel[c].pu = nb(v);
    sauver();
  };
  tous("[data-pu]", e => {
    e.oninput = () => { clearTimeout(V.tpu); V.tpu = setTimeout(() => { majPu(e); const c = e.dataset.pu, pos = e.selectionStart; redessiner(); const n = document.querySelector(`[data-pu="${CSS.escape(c)}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }, 500); };
    e.onchange = () => { clearTimeout(V.tpu); majPu(e); redessiner(); };
  });
  tous("[data-metre]", e => e.onclick = () => feuilleMetre(a, phase, e.dataset.metre));
  tous("[data-desc]", e => e.onclick = () => feuilleDescriptif(a, phase, e.dataset.desc));
  lier("#nvArt", () => feuilleNouvelArticle(a, phase));
}
function feuilleMetre(a, phase, code) {
  const d = etatDQE(a, phase), art = articles(a, phase).find(x => x.code === code), s = d.sel[code];
  ouvrirFeuille(`<h3>${esc(numeroAff(a, phase, code, numerosDQE(a, phase)))} — ${esc(art.titre)}</h3><div class="sous">Unité : ${esc(art.unite)} · ${phase.toUpperCase()}${numeroAff(a, phase, code, numerosDQE(a, phase)) !== code ? " · article " + esc(code) + " de la base" : ""}</div>
    <label>Métré — une ligne par calcul, ex. « Séjour : 2 x 3,50 x 2,50 »</label>
    <div class="metre"><textarea id="mT" spellcheck="false" placeholder="Chambre 1 : 3,20 x 3,10&#10;Chambre 2 : 3,00 x 3,40">${esc(s.metre || "")}</textarea><div id="mR" class="metre-r"></div></div>
    <div class="grille2"><div><label>Quantité directe (si pas de métré)</label><input id="mQ" inputmode="decimal" value="${esc(s.qte ?? "")}"></div>
    <div><label>Localisation</label><input id="mL" value="${esc(s.loc || "")}" placeholder="vide = pièces du métré"></div></div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
  const calc = () => {
    $("#mR").innerHTML = resultatsMetre(evalMetreLignes($("#mT").value), art.unite);
  };
  $("#mT").oninput = calc; calc();
  $("#mT").onscroll = () => $("#mR").scrollTop = $("#mT").scrollTop;
  $("#ann").onclick = () => fermerFeuille();
  $("#ok").onclick = () => {
    s.metre = $("#mT").value.replace(/\s+$/, ""); s.qte = $("#mQ").value.trim();
    let loc = $("#mL").value.trim();
    if (!loc) { const libs = [...new Set(evalMetreLignes(s.metre).filter(x => x && x.lib).map(x => x.lib))]; if (libs.length) loc = libs.join(", "); }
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
function feuilleNouvelArticle(a, phase, lotChoisi) {
  ouvrirFeuille(`<h3>Nouvel article</h3>${a ? `<div class="sous">Il est coché dans le DQE de cette affaire ; ses quantités se saisissent dans l'onglet 2. Métré.</div>
    <label>Ajouter à</label><div class="seg large"><button data-ou="affaire" class="on">Cette affaire seulement</button><button data-ou="base">La base (toutes les affaires)</button></div>` : `<div class="sous">Il est ajouté à la base (toutes les affaires).</div>`}
    <label>Lot</label><select id="nLot">${lotsBase().map(([l, n]) => `<option value="${l}" ${l === lotChoisi ? "selected" : ""}>${l} · ${esc(n)}</option>`).join("")}</select>
    <label>Désignation</label><input id="nTit">
    <div class="grille2"><div><label>Unité</label><input id="nU" list="unites" placeholder="m², ml, u, ft…"><datalist id="unites">${["m²", "m³", "ml", "u", "ft", "ens", "kg"].map(u => `<option value="${u}">`).join("")}</datalist></div>
    <div><label>Prix unitaire HT</label><input id="nPu" inputmode="decimal"></div></div>
    <label>Descriptif</label><textarea id="nDesc" style="min-height:160px"></textarea>
    <div class="btns"><button class="btn" id="ok">${a ? "Ajouter et cocher" : "Ajouter à la base"}</button><button class="btn sec" id="ia">${ico("ia")} Proposer un descriptif (Claude)</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
  let ou = a ? "affaire" : "base";
  tous("[data-ou]", b => b.onclick = () => { ou = b.dataset.ou; tous("[data-ou]", x => x.classList.toggle("on", x === b)); });
  $("#ann").onclick = () => fermerFeuille();
  $("#ia").onclick = async () => {
    const titre = $("#nTit").value.trim(); if (!titre) return toast("Indiquez d'abord la désignation");
    try { $("#ia").disabled = true; $("#ia").innerHTML = `<span class="attente"></span> Rédaction…`; $("#nDesc").value = await proposerDescriptif({lot: $("#nLot").value, titre, unite: $("#nU").value}, a); }
    catch (e) { toast(e.message, 6000); } finally { $("#ia").disabled = false; $("#ia").innerHTML = `${ico("ia")} Proposer un descriptif (Claude)`; }
  };
  $("#ok").onclick = () => {
    const lot = $("#nLot").value, titre = $("#nTit").value.trim();
    if (!titre) return toast("Indiquez la désignation");
    const d = a ? etatDQE(a, phase) : null, unite = $("#nU").value.trim() || "u", pu = nb($("#nPu").value), desc = $("#nDesc").value.trim();
    let art;
    if (ou === "base") {
      let n = data.articles.filter(x => x.code.split(".")[0] === lot).length + 1;
      while (data.articles.some(x => x.code === `${lot}.P${n}`)) n++;
      art = {id: nouvelId(), code: `${lot}.P${n}`, titre, unite, pu, desc};
      data.articles.push(art); enregistrer(art);
    } else {
      // article propre à l'affaire (comme « + Article » dans Dossier AAH)
      let n = d.extra.filter(x => x.lot === lot).length + 1;
      while (d.extra.some(x => x.code === `${lot}.A${n}`)) n++;
      art = {code: `${lot}.A${n}`, lot, titre, unite, pu, desc};
      d.extra.push(art);
    }
    if (!a) { fermerFeuille(); toast("Article ajouté à la base"); return; }
    d.sel[art.code] = {on: true, qte: "", metre: "", loc: ""}; enregistrer(a);
    etatVue[phase].ouverts.add(lot); fermerFeuille();
    if (!art.desc) toast("Pensez au descriptif : bouton « Proposer un descriptif »", 5000);
  };
}
// article ajouté (base ou affaire) : désignation, unité, prix, suppression
function feuilleModifArticle(a, phase, code) {
  const d = etatDQE(a, phase), ex = d.extra.find(x => x.code === code), perso = data.articles.find(x => x.code === code), art = ex || perso;
  if (!art) return;
  ouvrirFeuille(`<h3>Modifier l'article ${esc(code)}</h3><div class="sous">${ex ? "Article de cette affaire" : "Article ajouté à la base (vaut pour toutes les affaires)"}. Le descriptif se modifie avec le bouton Descriptif.</div>
    <label>Désignation</label><input id="mTit" value="${esc(art.titre)}">
    <div class="grille2"><div><label>Unité</label><input id="mU" value="${esc(art.unite || "")}"></div><div><label>Prix unitaire HT</label><input id="mPu" inputmode="decimal" value="${esc(art.pu ?? "")}"></div></div>
    <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="sup">${ico("x")} Supprimer l'article</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
  $("#ann").onclick = () => fermerFeuille();
  $("#ok").onclick = () => {
    const t = $("#mTit").value.trim(); if (!t) return toast("Indiquez la désignation");
    const avant = nb(art.pu);
    art.titre = t; art.unite = $("#mU").value.trim() || "u"; art.pu = nb($("#mPu").value);
    // le nouveau prix s'applique tout de suite : on retire les prix figés (prix repris de l'AVPS ou ancien prix)
    for (const af of ex ? [a] : data.affaires || []) for (const ph of ["avp", "pro"]) {
      const x = ((af[ph] || {}).sel || {})[code];
      if (x && x.pu !== undefined && x.pu !== "" && (x.origine === "AVPS" || nb(x.pu) === avant)) { delete x.pu; if (af !== a) enregistrer(af); }
    }
    enregistrer(ex ? a : perso, a); fermerFeuille();
  };
  $("#sup").onclick = () => {
    if (!confirm(ex ? "Supprimer cet article de l'affaire (avec son métré) ?" : "Supprimer cet article de la base ? (les affaires qui l'utilisent le perdront)")) return;
    if (ex) { d.extra = d.extra.filter(x => x !== ex); delete d.sel[code]; enregistrer(a); } else supprimer("articles", perso.id);
    fermerFeuille();
  };
}

/* ---------------- 2. Métré (comme Dossier AAH : liste des articles cochés à gauche, métré de l'article à droite) */
function dqeMetre(a, phase, d, V, tot) {
  const L = lignesDQE(a, phase), nums = numerosDQE(a, phase), q = sansAccent(V.chercheM.toLowerCase());
  if (!L.length) return `<div class="carte pad"><div class="vide">Aucun article coché : choisissez d'abord les articles dans l'onglet <b>1. Choix des articles</b>.</div></div>`;
  const garde = x => V.filtreM === "metre" ? x.metre : V.filtreM === "sansmetre" ? !x.metre : V.filtreM === "sansqte" ? !x.q : true;
  let vis = L.filter(garde);
  if (q) vis = vis.filter(x => sansAccent((x.art.titre + " " + x.art.code + " " + (nums[x.art.code] || "") + " " + (x.sel.loc || "")).toLowerCase()).includes(q));
  if (!L.some(x => x.art.code === V.artM)) V.artM = (vis[0] || L[0]).art.code;
  const cur = L.find(x => x.art.code === V.artM), s = cur.sel, art = cur.art;
  let liste = "", lot = "";
  for (const x of vis) {
    if (x.art.lot !== lot) { lot = x.art.lot; liste += `<div class="m-lot"><b>${lot}</b> ${esc(BT.lots[lot] || "")}</div>`; }
    liste += `<div class="m-art ${x.art.code === V.artM ? "on" : ""} ${x.q ? "" : "a-saisir"}" data-choixm="${x.art.code}"><span class="code">${esc(numeroAff(a, phase, x.art.code, nums))}</span>
      <span class="m-tit">${esc(x.art.titre)}</span><span class="m-q" data-mq="${x.art.code}">${x.q ? nbFr(x.q) + " " + esc(x.art.unite) : "à saisir"}</span></div>`;
  }
  if (!vis.length) liste = `<div class="vide">Aucun article pour ce filtre.</div>`;
  const i = vis.findIndex(x => x.art.code === V.artM);
  return `<div class="barre-outils"><input id="chercheM" placeholder="Rechercher un article, une pièce…" value="${esc(V.chercheM)}">
    <div class="seg">${FILTRES_METRE.map(([k, t]) => `<button data-fm="${k}" class="${V.filtreM === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <span class="sous" style="margin-left:auto">${L.length} article(s) coché(s) · ${L.filter(x => !x.q).length} à saisir</span></div>
    <div class="metre-grille"><div class="carte m-liste">${liste}</div>
    <div class="carte pad m-saisie">
      <div class="sous">${esc(BT.lots[art.lot] || "")}</div>
      <h3 style="margin:2px 0 4px">${esc(numeroAff(a, phase, art.code, nums))} — ${esc(art.titre)}</h3>
      <div class="sous">Unité : <b>${esc(art.unite)}</b> · PU HT ${euros(cur.pu, 2)}${numeroAff(a, phase, art.code, nums) !== art.code ? ` · article ${esc(art.code)} de la base` : ""}</div>
      <label>Métré — une ligne par calcul, ex. « Séjour : 2 x 3,50 x 2,50 » (libellé avant « : » facultatif) ; une ligne qui commence par x, /, + ou − reprend le résultat de la ligne du dessus (ex. « 3,20 + 4,10 » puis « x 2,50 ») ; texte entre guillemets = description, ex. 86 "murs"</label>
      <div class="metre"><textarea id="mT" spellcheck="false" placeholder="Chambre 1 : 3,20 x 3,10&#10;Chambre 2 : 3,00 x 3,40">${esc(s.metre || "")}</textarea><div id="mR" class="metre-r"></div></div>
      <div class="grille2"><div><label>ou quantité directe (si aucune ligne de métré)</label><input id="mQ" inputmode="decimal" value="${esc(s.qte ?? "")}"></div>
      <div><label>Localisation</label><input id="mL" value="${esc(s.locAuto ? "" : (s.loc || ""))}" placeholder="vide = pièces du métré${s.locAuto && s.loc ? " (" + esc(s.loc) + ")" : ""}"></div></div>
      <div class="m-bilan"><span id="mArt"></span><span id="mDQE"></span></div>
      <div class="btns"><button class="btn sec" id="mPrec" ${i <= 0 ? "disabled" : ""}>◀ Article précédent</button><button class="btn" id="mSuiv" ${i < 0 || i >= vis.length - 1 ? "disabled" : ""}>Article suivant ▶</button>
      <button class="btn sec" data-desc="${art.code}">${ico("avp")} Descriptif</button></div>
      <div class="sous">Enregistrement automatique · Ctrl+Entrée ou Ctrl+↓ = article suivant, Ctrl+↑ = précédent.</div></div></div>`;
}
function brancherMetre(a, phase, d, V) {
  const L = lignesDQE(a, phase); if (!L.length) return;
  const redessiner = () => { const y = scrollY; vueDQE(phase); scrollTo(0, y); };
  lier("#chercheM", () => { V.chercheM = $("#chercheM").value; clearTimeout(V.tm); V.tm = setTimeout(() => { redessiner(); const c = $("#chercheM"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 350); }, "oninput");
  tous("[data-fm]", b => b.onclick = () => { V.filtreM = b.dataset.fm; redessiner(); });
  tous("[data-desc]", e => e.onclick = () => feuilleDescriptif(a, phase, e.dataset.desc));
  const code = V.artM, s = d.sel[code], art = articles(a, phase).find(x => x.code === code);
  if (!s || !art) return;
  const calc = () => {
    $("#mR").innerHTML = resultatsMetre(evalMetreLignes($("#mT").value), art.unite);
  };
  // après une synchronisation OneDrive, les fiches sont remplacées par de nouvelles copies sans redessiner la page
  // (le curseur est dans le métré) : on retrouve toujours la fiche actuelle avant d'enregistrer, sinon la saisie est perdue
  const frais = () => {
    const a2 = data.affaires.find(x => x.id === a.id) || a, d2 = etatDQE(a2, phase);
    if (!d2.sel[code]) d2.sel[code] = Object.assign({}, s);
    return {a2, s2: d2.sel[code]};
  };
  const bilan = () => {
    const {a2} = frais(), x = lignesDQE(a2, phase).find(l => l.art.code === code), tot = totauxDQE(a2, phase);
    $("#mArt").innerHTML = x ? `Article : ${nbFr(x.q)} ${esc(art.unite)} × ${euros(x.pu, 2)} = <b>${euros(x.montant, 2)}</b> HT` : "";
    $("#mDQE").innerHTML = `DQE : <b>${euros(tot.ht, 2)}</b> HT — ${euros(tot.ttc, 2)} TTC`;
    const m = document.querySelector(`[data-mq="${CSS.escape(code)}"]`);
    if (m && x) { m.textContent = x.q ? `${nbFr(x.q)} ${art.unite}` : "à saisir"; m.parentElement.classList.toggle("a-saisir", !x.q); }
  };
  const sauver = () => {
    const {a2, s2} = frais();
    s2.metre = $("#mT").value.replace(/\s+$/, ""); s2.qte = $("#mQ").value.trim();
    const loc = $("#mL").value.trim();
    if (loc) { s2.loc = loc; s2.locAuto = false; }
    else { const libs = [...new Set(evalMetreLignes(s2.metre).filter(x => x && x.lib).map(x => x.lib))]; s2.loc = libs.join(", "); s2.locAuto = true; }
    enregistrer(a2); bilan();
  };
  const plusTard = () => { clearTimeout(V.ts); V.ts = setTimeout(sauver, 400); };
  $("#mT").oninput = () => { calc(); plusTard(); };
  $("#mQ").oninput = plusTard; $("#mL").oninput = plusTard;
  $("#mT").onscroll = () => $("#mR").scrollTop = $("#mT").scrollTop;
  calc(); bilan();
  const aller = sens => {
    clearTimeout(V.ts); sauver();
    const codes = [...document.querySelectorAll("[data-choixm]")].map(e => e.dataset.choixm), k = codes.indexOf(code) + sens;
    if (k < 0 || k >= codes.length) return;
    V.artM = codes[k]; redessiner(); const t = $("#mT"); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    const c = document.querySelector(".m-art.on"); if (c) c.scrollIntoView({block: "nearest"});
  };
  lier("#mPrec", () => aller(-1)); lier("#mSuiv", () => aller(1));
  $("#mT").onkeydown = $("#mQ").onkeydown = $("#mL").onkeydown = e => {
    // Entrée dans la quantité directe ou la localisation = enregistrer et passer à l'article suivant
    if ((e.ctrlKey || e.target.id !== "mT") && (e.key === "Enter" || (e.ctrlKey && e.key === "ArrowDown"))) { e.preventDefault(); aller(1); }
    else if (e.ctrlKey && e.key === "ArrowUp") { e.preventDefault(); aller(-1); }
  };
  tous("[data-choixm]", e => e.onclick = () => { clearTimeout(V.ts); sauver(); V.artM = e.dataset.choixm; redessiner(); const t = $("#mT"); if (t && innerWidth > 900) t.focus(); });
  const c = document.querySelector(".m-art.on"); if (c) c.scrollIntoView({block: "nearest"});
  if (innerWidth > 900) { const t = $("#mT"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}

/* ---------------- 3. Récapitulatif du DQE détaillé */
function dqeRecap(a, phase, tot, V) {
  const L = lignesDQE(a, phase), nums = numerosDQE(a, phase), fr = V.filtreR || "tous", det = V.recapDetail !== false || fr !== "tous";
  // filtre : quantité vide, prix unitaire vide (articles en rouge)
  const garde = x => fr === "sansqte" ? !x.q : fr === "sanspu" ? !x.pu : fr === "manque" ? !x.q || !x.pu : true;
  let corps = "";
  for (const [l, v] of entreesLots(tot)) {
    const vis = L.filter(y => y.art.lot === l && garde(y));
    if (fr !== "tous" && !vis.length) continue;
    corps += `<tr class="lot"><td>${l}</td><td colspan="${det ? 4 : 1}">${esc(BT.lots[l] || "")}</td><td class="num">${euros(v.ht, 2)}</td></tr>`;
    if (!det) continue;
    for (const x of vis)
      corps += `<tr class="clic ${x.q && x.pu ? "" : "a-saisir"}" data-versm="${x.art.code}" title="${x.pu ? "Aller au métré" : "Prix unitaire vide : à saisir dans l'onglet 1. Choix des articles ou la Base d'articles"}"><td>${esc(numeroAff(a, phase, x.art.code, nums))}</td><td>${esc(x.art.titre)}${x.sel.loc ? `<div class="sous">Localisation : ${esc(x.sel.loc)}</div>` : ""}</td>
        <td>${esc(x.art.unite)}</td><td class="num">${x.q ? nbFr(x.q) : "à saisir"}</td><td class="num">${x.pu ? euros(x.pu, 2) : "<b>sans prix</b>"}</td><td class="num">${euros(x.montant, 2)}</td></tr>`;
    if (fr === "tous") corps += `<tr class="st"><td></td><td colspan="4">Sous-total lot ${l}</td><td class="num">${euros(v.ht, 2)}</td></tr>`;
  }
  const aSaisir = L.filter(x => !x.q).length, sansPu = L.filter(x => !x.pu).length;
  const FR = [["tous", "Tous"], ["sansqte", `Quantité vide (${aSaisir})`], ["sanspu", `PU vide (${sansPu})`], ["manque", "Quantité ou PU vide"]];
  return `<div class="btns"><button class="btn sec" id="xDQE2">${ico("excel")} DQE Excel</button><button class="btn sec" id="xPdf2">${ico("fichier")} DQE PDF</button>
    <div class="seg"><span class="sous" style="align-self:center;margin-right:4px">Filtre :</span>${FR.map(([k, t]) => `<button data-fr="${k}" class="${fr === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="seg" style="margin-left:auto"><button data-recd="1" class="${det ? "on" : ""}">Tout déplier</button><button data-recd="0" class="${det ? "" : "on"}" ${fr !== "tous" ? "disabled" : ""}>Lots seulement</button></div></div>
    ${aSaisir || sansPu ? `<div class="alerte">${[aSaisir ? `${aSaisir} article(s) sans quantité` : "", sansPu ? `${sansPu} article(s) sans prix unitaire` : ""].filter(Boolean).join(" · ")} (en rouge) : cliquez dessus pour aller au métré ; le prix se saisit dans l'onglet 1. Choix des articles.</div>` : ""}
    ${fr !== "tous" && !corps ? `<div class="carte pad"><div class="vide">Aucun article pour ce filtre.</div></div>` : ""}
    ${det ? `<div class="sous" style="margin-bottom:6px">Clic sur un article = aller à son métré.</div>` : ""}
    <div class="carte"><div class="defile"><table class="tableau dqe"><thead><tr><th>N°</th><th>${det ? "Désignation" : "Lot"}</th>${det ? `<th>U</th><th class="num">Quantité</th><th class="num">PU HT</th>` : ""}<th class="num">Montant HT</th></tr></thead>
    <tbody>${corps || `<tr><td colspan="6" class="vide">Aucun article coché.</td></tr>`}</tbody>
    <tfoot><tr><td colspan="${det ? 5 : 2}">Total HT</td><td class="num">${euros(tot.ht, 2)}</td></tr><tr><td colspan="${det ? 5 : 2}">TVA ${nbFr(tot.taux_tva * 100)} %</td><td class="num">${euros(tot.tva, 2)}</td></tr>
    <tr><td colspan="${det ? 5 : 2}"><b>Total TTC</b></td><td class="num"><b>${euros(tot.ttc, 2)}</b></td></tr></tfoot></table></div></div>
    <h3 class="h3">Récapitulatif par lot</h3>
    <div class="carte"><table class="tableau"><thead><tr><th>Lot</th><th class="num">Montant HT</th><th class="num">TVA ${nbFr(tot.taux_tva * 100)} %</th><th class="num">Montant TTC</th></tr></thead><tbody>
    ${entreesLots(tot).map(([l, v]) => `<tr><td><b>${l}</b> ${esc(BT.lots[l] || "")}</td><td class="num">${euros(v.ht, 2)}</td><td class="num">${euros(v.tva, 2)}</td><td class="num">${euros(v.ttc, 2)}</td></tr>`).join("") || `<tr><td colspan="4" class="vide">Aucun article coché.</td></tr>`}
    </tbody><tfoot><tr><td>Total</td><td class="num">${euros(tot.ht, 2)}</td><td class="num">${euros(tot.tva, 2)}</td><td class="num"><b>${euros(tot.ttc, 2)}</b></td></tr></tfoot></table></div>`;
}


/* ======================================================================= rénovation : diagnostic et rapport photo (mêmes que Dossier AAH) */
// postes, états et phrases types repris du logiciel Dossier AAH (phrases.json)
const POSTES_DIAG = [["fondations", "GROS ŒUVRE", "Fondations"], ["structure", "GROS ŒUVRE", "Structure"], ["charpente", "GROS ŒUVRE", "Charpente"], ["couverture", "GROS ŒUVRE", "Couverture"], ["etancheite", "ÉTANCHÉITÉ / ISOLATION / VENTILATION", "Étanchéité des murs extérieurs"], ["menuiseries", "ÉTANCHÉITÉ / ISOLATION / VENTILATION", "Menuiseries"], ["ventilation", "ÉTANCHÉITÉ / ISOLATION / VENTILATION", "Ventilation"], ["electricite", "RÉSEAUX", "Installation électrique"], ["gaz", "RÉSEAUX", "Installation de gaz"], ["vmc", "RÉSEAUX", "Conduits VMC ou autres"], ["eau", "RÉSEAUX", "Alimentation d'eau"], ["eaux_usees", "RÉSEAUX", "Évacuation des eaux usées"], ["eau_chaude", "ÉQUIPEMENTS", "Production d'eau chaude"], ["incendie", "ÉQUIPEMENTS", "Installation de sécurité incendie"], ["cuisine", "ÉQUIPEMENTS", "Cuisine et coin cuisine"], ["salle_eau", "ÉQUIPEMENTS", "Salle d'eau"], ["organisation", "ORGANISATION FONCTIONNELLE", "Organisation spatiale et caractéristiques techniques"], ["peintures", "ORGANISATION FONCTIONNELLE", "Peintures intérieures"], ["sols", "ORGANISATION FONCTIONNELLE", "Revêtement de sol"], ["plafonds", "ORGANISATION FONCTIONNELLE", "Plafonds"], ["diagnostics", "AUTRES", "Diagnostics réglementaires"]];
const ETATS_DIAG = ["BON", "MOYEN", "MAUVAIS", "Non visible"];
const COUL_ETAT = {BON: "#c6efce", MOYEN: "#ffeb9c", MAUVAIS: "#ffc7ce", "Non visible": "#d9d9d9"};
const PIECES_DIAG = ["EXTERIEUR", "FACADE", "TERRASSE", "SEJOUR", "CUISINE", "CH1", "CH2", "CH3", "CH4", "SDB 1", "SDB 2", "WC INDEPENDANT", "COULOIR", "BUANDERIE", "GARAGE", "TOITURE", "CHARPENTE", "SOUS SOL", "TABLEAU ELECTRIQUE", "FOSSE SEPTIQUE"];
const PHRASES_AAH = {"fondations": {"BON": ["Les fondations visibles ne présentent pas de désordre apparent.", "Aucun tassement ni fissuration liée aux fondations n'a été constaté."], "MOYEN": ["Des zones présentent des éclats de béton.", "Quelques fissures fines sont visibles en pied de mur, sans tassement apparent.", "Les fondations sont déchaussées localement et nécessitent une reprise."], "MAUVAIS": ["Des zones présentent des éclats de béton.", "La structure ne répond pas aux exigences parasismiques en vigueur dans la région.", "Les semelles sont déchaussées et nécessitent un renforcement (longrines, reprise en sous-œuvre).", "Des tassements différentiels sont visibles (fissures en escalier, ouvertures déformées)."], "Non visible": ["Les fondations ne sont pas visibles et n'ont pas pu être vérifiées.", "La structure ne répond pas aux exigences parasismiques en vigueur dans la région."]}, "structure": {"BON": ["La structure générale est constituée d'éléments en béton.", "Aucune fissuration significative n'est constatée sur les éléments porteurs."], "MOYEN": ["La structure générale est constituée d'éléments en béton.", "Des fissurations ponctuelles sont observées sur les murs porteurs.", "Quelques éclats de béton laissent apparaître des aciers à traiter."], "MAUVAIS": ["La structure générale est constituée d'éléments en béton.", "Des fissurations et des éclats de béton sont observés, témoignant de dégradations localisées du matériau.", "Des aciers apparents et corrodés sont visibles sur poteaux, poutres ou linteaux.", "Absence de chaînages et de raidisseurs conformes aux règles parasismiques."], "Non visible": ["Les éléments de structure sont masqués par les revêtements et n'ont pas pu être vérifiés."]}, "charpente": {"BON": ["La charpente est en bon état apparent.", "Les bois ne présentent pas de trace d'attaque d'insectes ni de pourriture."], "MOYEN": ["Certaines pièces de charpente présentent des traces d'humidité.", "Quelques pannes et chevrons sont à remplacer ponctuellement.", "Un traitement préventif des bois est à prévoir."], "MAUVAIS": ["La charpente ne répond pas aux normes et exigences structurelles actuellement en vigueur.", "Certaines pannes présentent des faiblesses mécaniques susceptibles d'altérer la stabilité de l'ouvrage.", "Les bois sont attaqués par les termites et/ou pourris.", "Les fixations (feuillards, équerres anticycloniques) sont absentes ou corrodées."], "Non visible": ["La charpente n'est pas accessible (faux plafond fermé) et n'a pas pu être vérifiée."]}, "couverture": {"BON": ["La couverture est en bon état et assure son rôle d'étanchéité.", "Les gouttières et descentes sont en place et fonctionnelles."], "MOYEN": ["Quelques tôles présentent des traces de corrosion.", "Des fixations sont à reprendre ponctuellement.", "Les gouttières sont à nettoyer et à reprendre localement."], "MAUVAIS": ["La couverture présente un état général nécessitant une réfection complète afin de rétablir son intégrité fonctionnelle.", "Plusieurs raccords entre tôles présentent des défauts d'alignement ou d'étanchéité.", "Les tôles sont fortement corrodées et percées, des infiltrations sont constatées.", "Absence de gouttières et de descentes d'eaux pluviales."], "Non visible": ["La couverture n'a pas pu être observée (accès impossible)."]}, "etancheite": {"BON": ["Les enduits et peintures de façade sont en bon état.", "Aucune trace d'humidité n'est constatée."], "MOYEN": ["Les peintures de façade sont usées.", "Quelques fissures d'enduit sont à reprendre.", "Des traces d'humidité ponctuelles sont visibles."], "MAUVAIS": ["Les peintures sont très usées et même inexistantes sur certaines façades.", "Traces d'humidité dans la plupart des pièces.", "Les enduits sont fissurés et décollés par endroits.", "Des remontées capillaires sont visibles en pied de mur.", "Il n'ya pas d'enduit sur certaines facades"], "Non visible": ["Les façades n'ont pas pu être observées dans leur totalité."]}, "menuiseries": {"BON": ["Les menuiseries sont en bon état et fonctionnent correctement."], "MOYEN": ["Certaines menuiseries présentent des difficultés de fermeture.", "Les quincailleries sont à reprendre ponctuellement.", "Quelques lames de jalousies sont manquantes ou cassées."], "MAUVAIS": ["Les menuiseries présentent des défauts d'étanchéité compromettant leur performance.", "Des dysfonctionnements de fermeture sont constatés sur plusieurs menuiseries.", "Les menuiseries sont vétustes et corrodées, leur remplacement est nécessaire.", "Les menuiseries n'assurent plus la sécurité anti-effraction du logement."], "Non visible": ["Les menuiseries n'ont pas pu être vérifiées."]}, "ventilation": {"BON": ["La ventilation naturelle des pièces est assurée correctement."], "MOYEN": ["La ventilation des pièces humides est insuffisante.", "Les grilles de ventilation sont obstruées ou partiellement absentes."], "MAUVAIS": ["Les pièces humides ne disposent d'aucune ventilation.", "L'absence de ventilation entraîne de la condensation et des moisissures."], "Non visible": ["Non renseigné dans le dossier source."]}, "electricite": {"BON": ["L'installation électrique est récente et paraît conforme.", "Le tableau électrique est équipé de dispositifs différentiels."], "MOYEN": ["L'installation électrique nécessite une mise en conformité partielle.", "Certains appareillages (prises, interrupteurs) sont à remplacer.", "La mise à la terre est à vérifier.", "Une verification de l'installaiton est necessaire"], "MAUVAIS": ["L'installation électrique n'est pas aux normes.", "Elle présente un risque important.", "Des fils sont apparents et des branchements sont réalisés sans protection.", "Le tableau électrique est vétuste, sans protection différentielle ni mise à la terre."], "Non visible": ["L'installation électrique n'a pas pu être vérifiée."]}, "gaz": {"BON": ["Pas d'installation.", "L'installation gaz (bouteille) est en bon état, flexible en cours de validité."], "MOYEN": ["Le flexible de gaz est à remplacer (date de validité dépassée)."], "MAUVAIS": ["L'installation gaz présente un risque (flexible périmé, bouteille à l'intérieur sans ventilation)."], "Non visible": ["Pas d'installation."]}, "vmc": {"BON": ["Pas de VMC.", "La ventilation est naturelle, sans conduit."], "MOYEN": ["Les conduits existants sont à nettoyer et à reprendre."], "MAUVAIS": ["Pas de VMC.", "Les conduits sont dégradés ou obstrués."], "Non visible": ["Pas de VMC."]}, "eau": {"BON": ["L'alimentation d'eau est raccordée directement dans le compteur existant.", "Le réseau d'alimentation est en bon état."], "MOYEN": ["Des fuites ponctuelles sont constatées sur le réseau.", "Les canalisations sont anciennes et à remplacer partiellement."], "MAUVAIS": ["Le réseau d'alimentation est vétuste et fuyard.", "Les canalisations sont apparentes et non protégées.", "La pression et le débit sont insuffisants."], "Non visible": ["Le réseau d'alimentation est encastré et n'a pas pu être vérifié."]}, "eaux_usees": {"BON": ["Les évacuations sont raccordées au réseau public d'assainissement.", "Les évacuations fonctionnent correctement."], "MOYEN": ["Les évacuations sont raccordées à une fosse septique en béton assurant le traitement individuel des eaux usées.", "Des odeurs et des écoulements lents sont signalés.", "La fosse n'est pas aux normes mais l'espace ne permet pas d'en implanter une"], "MAUVAIS": ["Les évacuations sont raccordées à une fosse septique en béton assurant le traitement individuel des eaux usées.", "Une partie des évacuations est directement reliée au réseau public d'assainissement.", "La fosse septique est vétuste et non conforme.", "Les eaux usées sont rejetées directement dans le milieu naturel."], "Non visible": ["Le système d'assainissement n'a pas pu être localisé."]}, "eau_chaude": {"BON": ["Chauffe-eau solaire.", "Chauffe-eau électrique.", "La production d'eau chaude fonctionne correctement."], "MOYEN": ["Le chauffe-eau est ancien et présente des traces de corrosion."], "MAUVAIS": ["Absence de production d'eau chaude.", "Le chauffe-eau est hors service."], "Non visible": ["La production d'eau chaude n'a pas pu être vérifiée."]}, "incendie": {"BON": ["Le logement est équipé de détecteurs de fumée en état de fonctionnement."], "MOYEN": ["Le détecteur de fumée existant est à remplacer."], "MAUVAIS": ["Il n'y a ni détecteur ni autre équipement lié."], "Non visible": ["Non vérifié."]}, "cuisine": {"BON": ["La cuisine est équipée et en bon état."], "MOYEN": ["Le carrelage du plan de travail ainsi que celui de la crédence présentent des dégradations partielles.", "L'évier et la robinetterie sont à remplacer."], "MAUVAIS": ["Le plan de travail présente plusieurs éclats de béton altérant sa surface et sa durabilité.", "Le carrelage du plan de travail ainsi que celui de la crédence présentent des dégradations partielles susceptibles de compromettre l'hygiène.", "Les équipements sont vétustes et non fonctionnels."], "Non visible": ["La cuisine n'a pas pu être visitée."]}, "salle_eau": {"BON": ["La salle d'eau est en bon état et fonctionnelle."], "MOYEN": ["Les équipements sanitaires sont anciens et à remplacer partiellement.", "Les joints et la faïence sont à reprendre."], "MAUVAIS": ["Les équipements, réseaux d'alimentation et d'évacuation ne sont pas aux normes.", "La salle d'eau n'est pas adaptée à l'occupant (accessibilité PMR à prévoir).", "Des infiltrations sont constatées autour de la douche."], "Non visible": ["La salle d'eau n'a pas pu être visitée."]}, "organisation": {"BON": ["L'organisation des pièces est satisfaisante.", "Les pièces sont bien éclairées naturellement."], "MOYEN": ["Les pièces sont de petites tailles.", "Le séjour est mal éclairé."], "MAUVAIS": ["Les pièces sont de petites tailles, aucune chambre ne dépasse les 9 m².", "Le séjour est mal éclairé.", "Il n'y a pas de protection phonique particulière.", "Certaines pièces sont commandées (passage obligé par une chambre)."], "Non visible": ["Non vérifié."]}, "peintures": {"BON": ["Les peintures intérieures sont en bon état."], "MOYEN": ["Les peintures intérieures sont usées et à reprendre.", "Des traces d'humidité sont visibles."], "MAUVAIS": ["Des traces d'humidité sont visibles.", "Certaines pièces n'ont pas de revêtement.", "Les peintures s'écaillent et des moisissures sont présentes."], "Non visible": ["Non vérifié."]}, "sols": {"BON": ["Les revêtements de sol sont en bon état."], "MOYEN": ["Le carrelage est ancien et présente des carreaux fissurés ou décollés."], "MAUVAIS": ["Le carrelage est très ancien et même inexistant dans une pièce.", "Le sol est en béton brut dans plusieurs pièces.", "Les revêtements sont décollés et présentent un risque de chute."], "Non visible": ["Non vérifié."]}, "plafonds": {"BON": ["Les plafonds sont en bon état."], "MOYEN": ["Les faux plafonds sont en lambris bois PVC.", "Quelques lames de faux plafond sont à remplacer."], "MAUVAIS": ["Les faux plafonds sont en lambris bois PVC.", "Les plafonds sont en béton et présentent des éclats de béton.", "Des traces d'infiltration sont visibles en plafond.", "Absence de faux plafond dans certaines pièces."], "Non visible": ["Non vérifié."]}, "diagnostics": {"BON": ["Les diagnostics réglementaires ont été fournis et ne signalent pas de matériau dangereux."], "MOYEN": ["Le client n'a pas fourni les diagnostics.", "Visuellement, il n'y aurait pas de matériaux susceptibles de contenir de l'amiante."], "MAUVAIS": ["Le client n'a pas fourni les diagnostics.", "Visuellement, il n'y aurait pas de matériaux susceptibles de contenir de l'amiante.", "Indices de termites visibles.", "Des matériaux susceptibles de contenir de l'amiante sont présents (plaques fibrociment)."], "Non visible": ["Le client n'a pas fourni les diagnostics."]}};
// bibliothèque de phrases : celles de Dossier AAH + celles ajoutées ici (valables pour toutes les affaires)
function biblioDiag() {
  let p = data.parametres.find(x => x.id === "phrases_diag");
  if (!p) { p = {id: "phrases_diag", ajouts: {}, retraits: {}}; data.parametres.push(p); }
  p.ajouts = p.ajouts || {}; p.retraits = p.retraits || {}; return p;
}
function phrasesPoste(cle, etat) {
  const b = biblioDiag(), aj = ((b.ajouts[cle] || {})[etat]) || [], re = ((b.retraits[cle] || {})[etat]) || [];
  return [...((PHRASES_AAH[cle] || {})[etat] || []), ...aj].filter((x, i, l) => !re.includes(x) && l.indexOf(x) === i);
}
function etatDiag(a) {
  const g = a.avp.diagnostic = a.avp.diagnostic || {synthese: "", diagnostic: "", photos: []};
  g.postes = g.postes || {};
  for (const [k] of POSTES_DIAG) g.postes[k] = g.postes[k] || {etat: "", texte: "", photo: null};
  if (!g.pieces) g.pieces = (g.photos || []).map(p => ({titre: (p.legende || p.nom.replace(/\.[^.]+$/, "")).toUpperCase(), photo1: {nom: p.nom, chemin: p.chemin}, photo2: null}));
  return g;
}
let posteDiag = "fondations", ongletDiag = "diag", toutesPhrases = false;
async function envoyerPhotoDiag(a, f, prefixe) {
  const b = await reduireImage(f), nom = nomDossier(`${prefixe} ${f.name.replace(/\.[^.]+$/, "")}`).slice(0, 70) + ".jpg";
  const chemin = `${dossierAffaire(a)}/AVP/Photos diagnostic/${nom}`;
  toast(`Envoi de ${f.name}…`, 60000); await deposer(chemin, b); toast("Photo enregistrée");
  return {nom, chemin};
}
function vueDiagnostic(a) {
  const g = etatDiag(a);
  const sousOng = `<div class="seg large" style="margin-bottom:12px">${[["syn", "1. Synthèse"], ["diag", "2. Diagnostic"], ["photos", "3. Rapport photo"]].map(([k, t]) => `<button data-ongd="${k}" class="${ongletDiag === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <button class="btn" id="xRap" style="margin-left:10px">${ico("word")} Rapport Word (synthèse, diagnostic, photos)</button>`;
  if (ongletDiag === "syn") return sousOng + `<div class="carte" style="padding:10px"><label style="margin-top:0">Synthèse : contexte, demande du maître d'ouvrage, état général, contraintes</label>${outilsTexte("gS")}<textarea id="gS" style="min-height:260px">${esc(g.synthese)}</textarea></div>
    ${g.diagnostic ? `<div class="carte" style="padding:10px"><label style="margin-top:0">Remarques générales du diagnostic (ancien texte libre, repris dans le rapport)</label><textarea id="gD" style="min-height:140px">${esc(g.diagnostic)}</textarea></div>` : ""}`;
  if (ongletDiag === "photos") {
    const avec = g.pieces.filter(p => p.photo1 || p.photo2).length;
    return sousOng + `<div class="info">Une ligne par pièce, deux photos chacune (titres modifiables). Seules les pièces ayant au moins une photo vont dans le rapport (3 pièces par page) — comme dans Dossier AAH.</div>
      <div class="carte" style="padding:10px;margin-bottom:10px"><b>Photo de présentation</b> <span class="sous">(page de garde du rapport, en grand sous le nom de l'affaire)</span><div style="margin-top:6px">
        ${g.presentation ? `<span class="ph-diag"><a href="#" data-ouvrir="${esc(g.presentation.chemin)}">${ico("camera")} ${esc(court(g.presentation.nom, 40))}</a></span> <button class="btn sec petit" id="ajPres">Changer</button> <button class="btn sec petit" id="retPres" title="Retirer la photo de présentation">${ico("x")} Retirer</button>`
          : `<button class="btn sec petit" id="ajPres">${ico("camera")} Ajouter la photo de présentation</button>`}</div></div>
      <div class="barre-outils"><input id="nvPiece" list="piecesDiag" placeholder="Pièce (ex. SEJOUR)" style="max-width:240px"><datalist id="piecesDiag">${PIECES_DIAG.map(x => `<option value="${x}">`).join("")}</datalist>
      <button class="btn sec petit" id="ajPiece">${ico("plus")} Ajouter la pièce</button><button class="btn sec petit" id="supVides">Supprimer les pièces sans photo</button>
      <span class="sous" style="margin-left:auto">${g.pieces.length} pièce(s) dont ${avec} avec photo(s) → ${Math.max(1, Math.ceil(avec / 3))} page(s)</span></div>
      <div class="carte">${g.pieces.map((p, i) => `<div class="ligne piece-diag"><input class="titre-piece" data-tpi="${i}" value="${esc(p.titre)}">
        ${[1, 2].map(n => { const ph = p["photo" + n]; return ph ? `<span class="ph-diag"><a href="#" data-ouvrir="${esc(ph.chemin)}">${ico("camera")} ${esc(court(ph.nom, 26))}</a> <button class="btn sec petit" data-retph="${i}|${n}" title="Retirer la photo">${ico("x")}</button></span>`
          : `<button class="btn sec petit" data-ajph="${i}|${n}">${ico("camera")} Photo ${n}</button>`; }).join("")}
        <span style="margin-left:auto;white-space:nowrap"><button class="btn sec petit" data-monp="${i}|-1">▲</button> <button class="btn sec petit" data-monp="${i}|1">▼</button> <button class="btn sec petit" data-suppi="${i}" title="Supprimer la pièce">${ico("x")}</button></span></div>`).join("") || `<div class="vide">Aucune pièce : ajoutez-en (EXTERIEUR, SEJOUR, CUISINE…).</div>`}</div>`;
  }
  // diagnostic par poste
  let rub = "", liste = "";
  for (const [k, r, lib] of POSTES_DIAG) {
    if (r !== rub) { rub = r; liste += `<div class="rub-diag">${esc(r)}</div>`; }
    const d = g.postes[k];
    liste += `<div class="poste-diag ${posteDiag === k ? "on" : ""}" data-poste="${k}"><span>${esc(lib)}${d.photo ? " 📷" : ""}</span>
      <span class="etat-diag" style="background:${COUL_ETAT[d.etat] || "#fff"}">${esc(d.etat || "—")}</span><span class="ok-diag">${d.texte ? "✔" : ""}</span></div>`;
  }
  const [, , lib] = POSTES_DIAG.find(x => x[0] === posteDiag), d = g.postes[posteDiag], lignes = d.texte.split("\n").map(l => l.trim());
  const etats = toutesPhrases ? ETATS_DIAG : d.etat ? [d.etat] : [];
  const phr = etats.map(e => { const l = phrasesPoste(posteDiag, e);
    return `${toutesPhrases || e !== d.etat ? `<div class="etat-titre" style="background:${COUL_ETAT[e]}">${e}</div>` : ""}${l.map((t, i) => `<label class="phrase-diag"><input type="checkbox" data-phr="${e}|${i}" ${lignes.includes(t.trim()) ? "checked" : ""}> <span>${esc(t)}</span>${(((biblioDiag().ajouts[posteDiag] || {})[e]) || []).includes(t) ? ` <span class="pastille p-jaune">ajoutée</span>` : ""}<button class="btn sec petit" data-supphr="${e}|${i}" title="Retirer cette phrase type de la bibliothèque">${ico("x")}</button></label>`).join("")
      || `<div class="sous">(aucune phrase type pour l'état ${e} — ajoutez-en avec « + Nouvelle phrase type »)</div>`}`; }).join("");
  return sousOng + `<div class="diag-grille"><div class="carte liste-postes">${liste}</div>
    <div class="carte pad"><div class="fiche-aff" style="margin-bottom:8px"><h3 style="margin:0">${esc(lib)}</h3>
      <div class="seg">${ETATS_DIAG.map(e => `<button data-etat="${e}" class="${d.etat === e ? "on" : ""}" style="${d.etat === e ? `background:${COUL_ETAT[e]};color:#17283f` : ""}">${e}</button>`).join("")}</div></div>
      <label class="case" style="border:0;padding:0;display:inline-flex;gap:6px;width:auto"><input type="checkbox" id="toutesPh" style="width:auto" ${toutesPhrases ? "checked" : ""}> Voir les phrases de tous les états</label>
      <div class="sous" style="margin:6px 0">Phrases types — cochez pour ajouter au texte, décochez pour retirer :</div>
      <div class="phrases-diag">${d.etat || toutesPhrases ? phr : `<div class="vide">Choisissez d'abord l'état du poste (BON, MOYEN, MAUVAIS, Non visible).</div>`}</div>
      <div class="btns"><button class="btn sec petit" id="nvPhr">${ico("plus")} Nouvelle phrase type</button><button class="btn sec petit" id="selPhr">Enregistrer le texte sélectionné comme phrase type</button></div>
      <label>Observations du poste (texte final, modifiable librement)</label><textarea id="tPoste" style="min-height:150px">${esc(d.texte)}</textarea>
      <div class="btns" style="align-items:center"><span>Photo associée :</span>${d.photo ? `<a href="#" data-ouvrir="${esc(d.photo.chemin)}">${ico("camera")} ${esc(d.photo.nom)}</a><button class="btn sec petit" id="retPhP">${ico("x")} Retirer</button>` : ""}
      <button class="btn sec petit" id="ajPhP">${ico("camera")} ${d.photo ? "Changer" : "Ajouter"} la photo</button><button class="btn sec petit" id="vider" style="margin-left:auto">Vider le texte</button>
      <button class="btn sec petit" id="suivant">Poste suivant ›</button></div></div></div>`;
}
function brancherDiagnostic(a) {
  const g = etatDiag(a); let t = null;
  const plusTard = () => { clearTimeout(t); t = setTimeout(() => enregistrer(a), 600); };
  const redessiner = () => { const y = scrollY; vueDQE("avp"); scrollTo(0, y); };
  tous("[data-ongd]", b => b.onclick = () => { ongletDiag = b.dataset.ongd; redessiner(); });
  lier("#xRap", () => exporterAvecAttente(() => exporterRapportDiagnostic(a), "Rapport"));
  tous("[data-ouvrir]", e => e.onclick = ev => { ev.preventDefault(); ouvrirFichier(e.dataset.ouvrir); });
  if (ongletDiag === "syn") {
    edition = true;
    lier("#gS", () => { g.synthese = $("#gS").value; plusTard(); }, "oninput");
    brancherOutilsTexte("gS", v => { g.synthese = v; plusTard(); }, "Reformule cette synthèse de visite d'un logement à rénover (rapport de maîtrise d'œuvre : contexte, demande du maître d'ouvrage, état général, contraintes) dans un style professionnel.");
    lier("#gD", () => { g.diagnostic = $("#gD").value; plusTard(); }, "oninput");
    return;
  }
  if (ongletDiag === "photos") {
    edition = true;
    const ajouter = () => { const v = $("#nvPiece").value.trim().toUpperCase(); if (!v) return toast("Indiquez la pièce"); g.pieces.push({titre: v, photo1: null, photo2: null}); enregistrer(a); redessiner(); };
    lier("#ajPiece", ajouter); lier("#nvPiece", e => { if (e.key === "Enter") ajouter(); }, "onkeydown");
    lier("#supVides", () => { const n = g.pieces.length; g.pieces = g.pieces.filter(p => p.photo1 || p.photo2); enregistrer(a); toast(`${n - g.pieces.length} pièce(s) sans photo supprimée(s)`); redessiner(); });
    tous("[data-tpi]", e => e.oninput = () => { g.pieces[+e.dataset.tpi].titre = e.value; plusTard(); });
    tous("[data-suppi]", b => b.onclick = () => { const p = g.pieces[+b.dataset.suppi]; if ((p.photo1 || p.photo2) && !confirm(`Supprimer la pièce « ${p.titre} » et ses photos du rapport ? (elles restent dans OneDrive)`)) return; g.pieces.splice(+b.dataset.suppi, 1); enregistrer(a); redessiner(); });
    tous("[data-monp]", b => b.onclick = () => { const [i, s] = b.dataset.monp.split("|").map(Number), k = i + s; if (k < 0 || k >= g.pieces.length) return; [g.pieces[i], g.pieces[k]] = [g.pieces[k], g.pieces[i]]; enregistrer(a); redessiner(); });
    tous("[data-retph]", b => b.onclick = () => { const [i, n] = b.dataset.retph.split("|"); g.pieces[+i]["photo" + n] = null; enregistrer(a); redessiner(); });
    lier("#ajPres", async () => {
      const [f] = await choisirFichiers({accept: "image/*", multiple: false}); if (!f) return;
      try { g.presentation = await envoyerPhotoDiag(a, f, "PRESENTATION"); enregistrer(a); redessiner(); } catch (e) { toast(e.message, 6000); }
    });
    lier("#retPres", () => { g.presentation = null; enregistrer(a); redessiner(); });
    tous("[data-ajph]", b => b.onclick = async () => {
      const [i, n] = b.dataset.ajph.split("|"), [f] = await choisirFichiers({accept: "image/*", multiple: false}); if (!f) return;
      try { g.pieces[+i]["photo" + n] = await envoyerPhotoDiag(a, f, `${g.pieces[+i].titre} ${n}`); enregistrer(a); redessiner(); } catch (e) { toast(e.message, 6000); }
    });
    return;
  }
  const d = g.postes[posteDiag], k = posteDiag;
  tous("[data-poste]", e => e.onclick = () => { posteDiag = e.dataset.poste; redessiner(); });
  tous("[data-etat]", b => b.onclick = () => { d.etat = d.etat === b.dataset.etat ? "" : b.dataset.etat; enregistrer(a); redessiner(); });
  lier("#toutesPh", () => { toutesPhrases = $("#toutesPh").checked; redessiner(); }, "onchange");
  const tp = $("#tPoste");
  tp.oninput = () => { d.texte = tp.value.trim(); plusTard(); edition = true;
    const l = tp.value.split("\n").map(x => x.trim()); tous("[data-phr]", c => { const [e, i] = c.dataset.phr.split("|"); c.checked = l.includes(phrasesPoste(k, e)[+i].trim()); }); };
  tous("[data-phr]", c => c.onchange = () => {
    const [e, i] = c.dataset.phr.split("|"), ph = phrasesPoste(k, e)[+i];
    let l = tp.value.split("\n").filter(x => x.trim());
    if (c.checked) { if (!l.map(x => x.trim()).includes(ph.trim())) l.push(ph); } else l = l.filter(x => x.trim() !== ph.trim());
    tp.value = l.join("\n"); d.texte = tp.value.trim(); enregistrer(a);
  });
  tous(".phrase-diag", e => e.onclick = ev => { if (ev.target.closest("button")) ev.preventDefault(); });
  const ajoutBiblio = (ph, etat) => {
    if (!ETATS_DIAG.includes(etat)) return toast("Choisissez d'abord l'état du poste");
    const b = biblioDiag(); ph = ph.replace(/\s+/g, " ").trim(); if (!ph) return;
    b.ajouts[k] = b.ajouts[k] || {}; b.ajouts[k][etat] = b.ajouts[k][etat] || [];
    if (!phrasesPoste(k, etat).includes(ph)) b.ajouts[k][etat].push(ph);
    if (((b.retraits[k] || {})[etat] || []).includes(ph)) b.retraits[k][etat] = b.retraits[k][etat].filter(x => x !== ph);
    enregistrer(b); toast(`Phrase type ajoutée (${etat}) — valable pour toutes les affaires`);
  };
  lier("#nvPhr", () => { const ph = prompt(`Nouvelle phrase type pour « ${POSTES_DIAG.find(x => x[0] === k)[2]} » (état ${d.etat || "?"}) :`); if (ph) { ajoutBiblio(ph, d.etat); redessiner(); } });
  lier("#selPhr", () => { const v = tp.value.slice(tp.selectionStart, tp.selectionEnd) || tp.value.slice(0, tp.selectionStart).split("\n").pop() + tp.value.slice(tp.selectionStart).split("\n")[0];
    if (!v.trim()) return toast("Sélectionnez (surlignez) une phrase dans le texte du poste"); v.split("\n").forEach(l => l.trim() && ajoutBiblio(l, d.etat)); redessiner(); });
  tous("[data-supphr]", b => b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const [e, i] = b.dataset.supphr.split("|"), ph = phrasesPoste(k, e)[+i];
    if (!confirm(`Retirer cette phrase type de la bibliothèque (toutes les affaires) ?\n\n${ph}`)) return;
    const bb = biblioDiag(); if (((bb.ajouts[k] || {})[e] || []).includes(ph)) bb.ajouts[k][e] = bb.ajouts[k][e].filter(x => x !== ph);
    else { bb.retraits[k] = bb.retraits[k] || {}; (bb.retraits[k][e] = bb.retraits[k][e] || []).push(ph); }
    enregistrer(bb); redessiner(); });
  lier("#vider", () => { tp.value = ""; d.texte = ""; enregistrer(a); redessiner(); });
  lier("#suivant", () => { const i = POSTES_DIAG.findIndex(x => x[0] === k); posteDiag = POSTES_DIAG[(i + 1) % POSTES_DIAG.length][0]; enregistrer(a); redessiner(); });
  lier("#retPhP", () => { d.photo = null; enregistrer(a); redessiner(); });
  lier("#ajPhP", async () => { const [f] = await choisirFichiers({accept: "image/*", multiple: false}); if (!f) return;
    try { d.photo = await envoyerPhotoDiag(a, f, POSTES_DIAG.find(x => x[0] === k)[2]); enregistrer(a); redessiner(); } catch (e) { toast(e.message, 6000); } });
}

/* ---------------- PRO : plans d'exécution par lot */
function vuePlansPRO(a) {
  const pl = a.pro.plans = a.pro.plans || {}, tot = totauxDQE(a, "pro");
  const lots = [...new Set([...Object.keys(tot.lots), ...Object.keys(pl).filter(l => pl[l].length)])].sort(cmpLot);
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
  const pl = a.pro.plans || {}, est = estimationsParLot(a), cs = consultationsDe(a), ch = chantiersSC().find(c => c.id === a.chantier_id);
  const csDA = cs, lotsAtt = csDA.reduce((n, c) => n + c.lots.filter(l => retenuesLot(l).length).length, 0), lotsTot = csDA.reduce((n, c) => n + c.lots.length, 0);
  return `<div class="carte pad"><h3 style="margin-top:0">Dossier de consultation des entreprises</h3>
    <p>Un seul dossier ZIP contenant :</p>
    <ul class="liste-dce"><li><b>DQE</b> complet en Excel (${Object.keys(tot.lots).length} lots, ${euros(tot.ht, 2)} HT)</li>
    <li><b>CCTP</b> en Word : clauses communes + un CCTP par lot (descriptifs des articles retenus)</li>
    <li><b>DPGF</b> en Excel pour chaque lot (quantités, prix à remplir par l'entreprise)</li>
    <li><b>Plans</b> : généraux + plans d'exécution de chaque lot (${Object.values(pl).reduce((n, x) => n + x.length, 0)} fichier(s))</li></ul>
    <label class="case" style="border:0;padding-left:0"><input type="checkbox" id="dOne" checked> Ranger aussi le dossier dans OneDrive (${esc(dossierAffaire(a))}/PRO-DCE)</label>
    <label class="case" style="border:0;padding-left:0"><input type="checkbox" id="dDA" checked> <span><b>Fin du DCE : créer la consultation</b> (onglet ACT) et la fiche de suivi du chantier</span></label>
    <div class="btns"><button class="btn orange" id="goDCE">${ico("zip")} Créer le dossier DCE</button><button class="btn sec" id="goDA">${ico("act")} Créer seulement la consultation</button></div>
    ${a.pro.export_le ? `<div class="sous">Dernier dossier créé le ${fr(a.pro.export_le)}.</div>` : ""}<div id="dceEtat" class="sous"></div></div>
    <div class="carte pad"><h3 style="margin-top:0">Consultation des entreprises</h3>
    <div class="sous">CCTP, DPGF et plans sont rangés dans <b>${esc(dossierDA())}/Consultations/${esc(nomFichierDA(a.nom))}</b> (le DQE chiffré n'est pas envoyé aux entreprises). Les lots arrivent avec leur estimation HT (${Object.keys(est).length} lots, ${euros(somme(Object.values(est)), 2)} HT).
    La consultation se gère ensuite dans ACT : entreprises consultées, envoi du dossier, offres, entreprises retenues, contrats.</div>
    <table class="tableau infos" style="margin-top:10px">
    <tr><td>Consultation créée</td><td>${a.pro.consultation_le ? "le " + fr(a.pro.consultation_le) : "pas encore"}</td></tr>
    <tr><td>Lots attribués</td><td>${csDA.length ? `${lotsAtt}/${lotsTot} lot(s) <a href="#/act">voir dans ACT</a>` : "—"}</td></tr>
    <tr><td>Fiche chantier</td><td>${ch ? `<a href="#/chantier">${esc(ch.nom)}</a>` : a.chantier_id ? "créée (synchronisation en attente)" : "créée à l'envoi"}</td></tr></table>
    </div>`;
}
function brancherExportDCE(a) {
  const etat = t => { const e = $("#dceEtat"); if (e) e.textContent = t; };
  const bouts = on => ["#goDCE", "#goDA"].forEach(k => { const b = $(k); if (b) b.disabled = !on; });
  const versDA = async pieces => {
    const r = await envoyerConsultationDA(a, etat, pieces);
    toast(`Consultation prête dans ACT : ${r.pieces} pièces, ${r.lots} lots${r.chantier ? " · fiche de suivi créée" : ""}`, 7000);
    if (r.avert) toast("Fiche chantier non créée : " + r.avert, 7000);
  };
  $("#goDCE").onclick = async () => {
    bouts(false); edition = true;
    try {
      const pieces = await piecesDCE(a, etat);
      await exporterDCE(a, $("#dOne").checked, etat, pieces); a.pro.export_le = aujourdhui(); enregistrer(a); toast("Dossier DCE créé");
      if ($("#dDA").checked) await versDA(pieces);
      edition = false; vueDQE("pro");
    }
    catch (e) { console.error(e); toast("DCE : " + e.message, 8000); etat(e.message); edition = false; }
    finally { bouts(true); }
  };
  $("#goDA").onclick = async () => {
    if (a.pro.consultation_le && !confirm(`La consultation a déjà été créée le ${fr(a.pro.consultation_le)}.\nMettre à jour ses pièces et ses lots ? (les entreprises consultées et leurs offres ne sont pas touchées)`)) return;
    bouts(false); edition = true;
    try { await versDA(); edition = false; vueDQE("pro"); }
    catch (e) { console.error(e); toast("Envoi : " + e.message, 8000); etat(e.message); edition = false; }
    finally { bouts(true); }
  };
}
