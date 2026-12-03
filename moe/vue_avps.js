// Fenêtre AVPS : DQE neuf (8,50 %) ou rénovation (2,10 % + lot démolition), règles du DQE SERVIBAT
"use strict";
const prixPersoAVPS = () => { const s = data.surcharges.find(x => x.id === "avps_prix"); return (s && s.prix) || {}; };
let ongletAVPS = "programme";
function vueAVPS() {
  const a = exigerAffaire("avps", "AVPS");
  if (!a) return;
  if (!a.avps) { a.avps = AVPS.projetVide(); if (estReno(a)) a.avps.lots_actifs = [...a.avps.lots_actifs]; }
  const p = AVPS.completer(a.avps), reno = estReno(a);
  let R;
  try { R = AVPS.calculer(JSON.parse(JSON.stringify(p)), reno, prixPersoAVPS()); } catch (e) { R = {lignes: [], totaux: {ht: 0, ttc: 0, tva: 0, lots: {}}, infos: {}, erreur: e.message}; }
  entete("AVPS — Avant-projet sommaire", `<a href="#/">Accueil</a> › ${esc(a.nom)} › AVPS`,
    `<button class="btn sec" id="xlsAVPS">${ico("excel")}<span class="txt-l">Excel</span></button><button class="btn sec" id="pdfAVPS">${ico("fichier")}<span class="txt-l">PDF</span></button>`);
  let h = selecteurAffaire("avps") + `<div class="bandeau">${boutonStatut(a, "avps")}
    <div class="kpis-mini"><span>Total HT <b>${euros(R.totaux.ht)}</b></span><span>TTC (${reno ? "2,10" : "8,50"} %) <b>${euros(R.totaux.ttc)}</b></span>${R.totaux.ht_m2 ? `<span><b>${euros(R.totaux.ht_m2)}</b> HT/m²</span>` : ""}</div></div>`;
  if (reno) h += `<div class="info">Dossier de <b>rénovation</b> : TVA à 2,10 % et lot <b>Démolition</b> ajouté (calculé selon les lots cochés).</div>`;
  h += `<div class="onglets-p">${[["programme", "1. Programme et métré"], ["options", "2. Options et lots"], ["dqe", "3. DQE"]].map(([k, t]) => `<button data-ong="${k}" class="${ongletAVPS === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
  if (R.erreur) h += `<div class="alerte">${esc(R.erreur)}</div>`;
  if (ongletAVPS === "programme") h += avpsProgramme(p, R);
  else if (ongletAVPS === "options") h += avpsOptions(p, reno);
  else h += avpsDQE(p, R);
  vue(h);
  brancherSelecteur("avps"); brancherStatut(a, "avps");
  tous("[data-ong]", b => b.onclick = () => { ongletAVPS = b.dataset.ong; vueAVPS(); });
  // champs simples : data-ch="section.cle" (nombre) / data-chk / data-sel
  const poser = (chemin, v) => { const [s, k] = chemin.split("."); p[s][k] = v; };
  const maj = () => { a.avps = p; enregistrer(a); clearTimeout(maj.t); maj.t = setTimeout(() => { const y = scrollY, f = document.activeElement && document.activeElement.id; vueAVPS(); scrollTo(0, y); if (f && $("#" + f)) $("#" + f).focus(); }, 700); };
  tous("[data-ch]", e => e.oninput = () => { poser(e.dataset.ch, e.type === "text" ? e.value : nb(e.value)); maj(); });
  tous("[data-chk]", e => e.onchange = () => { poser(e.dataset.chk, e.checked); maj(); });
  tous("[data-sel]", e => e.onchange = () => { poser(e.dataset.sel, e.value); maj(); });
  tous("[data-meth]", b => b.onclick = () => { p.methode = b.dataset.meth; maj(); vueAVPS(); });
  tous("[data-piece]", e => e.oninput = () => { const [k, c] = e.dataset.piece.split("."); p.rapide.pieces[k] = p.rapide.pieces[k] || {}; p.rapide.pieces[k][c] = e.value === "" && c === "n" && k === "sdb" ? "auto" : nb(e.value); maj(); });
  tous("[data-lot]", e => e.onchange = () => { const s = new Set(p.lots_actifs); e.checked ? s.add(e.dataset.lot) : s.delete(e.dataset.lot); p.lots_actifs = Object.keys(AVPS.LOTS).filter(l => s.has(l)); maj(); });
  // listes : SDB et menuiseries
  lier("#ajSdb", () => { p.donnees.sdb.push({longueur: 2.5, largeur: 2, etage: false}); maj(); vueAVPS(); });
  lier("#ajMen", () => { p.donnees.menuiseries.push({type: "fenetre", largeur: 1.2, hauteur: 1.2, nombre: 1}); maj(); vueAVPS(); });
  tous("[data-sdb]", e => e[e.type === "checkbox" ? "onchange" : "oninput"] = () => { const [i, c] = e.dataset.sdb.split("."); p.donnees.sdb[i][c] = e.type === "checkbox" ? e.checked : nb(e.value); maj(); });
  tous("[data-supsdb]", e => e.onclick = () => { p.donnees.sdb.splice(+e.dataset.supsdb, 1); maj(); vueAVPS(); });
  tous("[data-men]", e => e[e.tagName === "SELECT" ? "onchange" : "oninput"] = () => { const [i, c] = e.dataset.men.split("."); p.donnees.menuiseries[i][c] = c === "type" ? e.value : nb(e.value); maj(); });
  tous("[data-supmen]", e => e.onclick = () => { p.donnees.menuiseries.splice(+e.dataset.supmen, 1); maj(); vueAVPS(); });
  // DQE : modification des quantités et des prix
  tous("[data-mq]", e => e.onchange = () => { const v = e.value.trim(); if (v === "") delete p.surcharges.qte[e.dataset.mq]; else p.surcharges.qte[e.dataset.mq] = nb(v); a.avps = p; enregistrer(a); vueAVPS(); });
  tous("[data-mp]", e => e.onchange = () => { const v = e.value.trim(); if (v === "") delete p.surcharges.pu[e.dataset.mp]; else p.surcharges.pu[e.dataset.mp] = nb(v); a.avps = p; enregistrer(a); vueAVPS(); });
  lier("#raz", () => { if (confirm("Revenir aux quantités et prix calculés pour toutes les lignes ?")) { p.surcharges = {qte: {}, pu: {}}; a.avps = p; enregistrer(a); vueAVPS(); } });
  lier("#xlsAVPS", async () => { try { toast("Création de l'Excel…", 20000); await exporterDQEExcel(a, "avps", R); toast("Excel prêt"); } catch (e) { console.error(e); toast(e.message, 6000); } });
  lier("#pdfAVPS", async () => { try { toast("Création du PDF…", 20000); await exporterDQEPdf(a, "avps", R); toast("PDF prêt"); } catch (e) { console.error(e); toast(e.message, 6000); } });
  lier("#versAVP", () => allerA("#/avp"));
}
const champ = (lib, chemin, v, aide = "", type = "number") => `<div><label>${lib}</label><input ${type === "number" ? 'inputmode="decimal"' : ""} data-ch="${chemin}" value="${esc(v ?? "")}">${aide ? `<div class="sous">${aide}</div>` : ""}</div>`;
function avpsProgramme(p, R) {
  const d = p.donnees;
  let h = `<div class="seg large" style="margin:4px 0 14px"><button data-meth="rapide" class="${p.methode === "rapide" ? "on" : ""}">Méthode rapide (pièces)</button><button data-meth="precise" class="${p.methode !== "rapide" ? "on" : ""}">Méthode précise (métré des plans)</button></div>`;
  if (p.methode === "rapide") {
    const P = AVPS.programme(p.rapide);
    h += `<div class="grille g2"><div class="carte"><div class="carte-tete"><h3>Pièces</h3><span class="sous">nombre et surface (m²)</span></div>
      <table class="tableau"><thead><tr><th>Pièce</th><th class="num">Nombre</th><th class="num">Surface m²</th></tr></thead><tbody>
      ${AVPS.PIECES.map(([k, lib, sDef]) => { const s = (p.rapide.pieces || {})[k] || {};
        return `<tr><td>${lib}</td><td class="num"><input class="mini" inputmode="numeric" data-piece="${k}.n" value="${s.n === "auto" || (k === "sdb" && !("n" in s)) ? "" : (s.n ?? P[k].n)}" placeholder="${k === "sdb" ? "auto " + P.sdb.n : ""}"></td>
        <td class="num"><input class="mini" inputmode="decimal" data-piece="${k}.s" value="${s.s ?? ""}" placeholder="${k === "terrasse" ? "20 %" : sDef}"></td></tr>`; }).join("")}</tbody></table>
      <div class="pad-s">${champ("Surface brute imposée (maison + terrasse, m²)", "rapide.surface_brute", p.rapide.surface_brute || "", "vide = somme des pièces")}</div></div>
      <div class="carte"><div class="carte-tete"><h3>Plan type proposé</h3></div><div class="pad-s">${planSVG(R.infos.plan)}
      <div class="sous">Maison ${nbFr((R.infos.plan || {}).S || 0, 1)} m² + terrasse ${nbFr((R.infos.plan || {}).Sterr || 0, 1)} m² · surface de référence ${nbFr(R.infos.sref || 0, 1)} m²</div></div></div></div>`;
    return h;
  }
  h += `<div class="grille g2e"><div class="carte pad"><h3 class="h3">Général</h3><div class="grille2">
    ${champ("Nombre de niveaux", "donnees.nb_niveaux", d.nb_niveaux)}${champ("Surface RDC (emprise, m²)", "donnees.surface_rdc", d.surface_rdc)}
    ${champ("Surface des étages (m²)", "donnees.surface_etages", d.surface_etages, "0 = auto")}${champ("Périmètre RDC (ml)", "donnees.perimetre_rdc", d.perimetre_rdc)}
    ${champ("Longueur maison (ml)", "donnees.longueur_maison", d.longueur_maison)}${champ("Largeur maison (ml)", "donnees.largeur_maison", d.largeur_maison)}
    ${champ("Linéaire murs ext. (ml)", "donnees.lineaire_murs_ext", d.lineaire_murs_ext, "tous niveaux, 0 = périmètre × niveaux")}${champ("Hauteur des murs (m)", "donnees.hauteur_murs", d.hauteur_murs)}
    ${champ("Angles de murs ext.", "donnees.nb_angles_murs", d.nb_angles_murs)}${champ("Surface terrasses (m²)", "donnees.surface_terrasse", d.surface_terrasse)}
    ${champ("Garde-corps étage (ml)", "donnees.lineaire_garde_corps", d.lineaire_garde_corps)}${champ("Nombre de logements", "donnees.nb_logements", d.nb_logements)}
    ${champ("Surface carrelée (m²)", "donnees.surface_carrelage", d.surface_carrelage, "0 = auto")}${champ("Surface plafonds (m²)", "donnees.surface_plafond", d.surface_plafond, "0 = auto")}</div>
    <h3 class="h3">Pièces</h3><div class="grille2">${champ("Chambres", "donnees.nb_chambres", d.nb_chambres)}${champ("Séjours", "donnees.nb_sejours", d.nb_sejours)}
    ${champ("Cuisines", "donnees.nb_cuisines", d.nb_cuisines)}${champ("WC indépendants", "donnees.nb_wc_indep", d.nb_wc_indep)}</div></div>
    <div class="carte pad"><h3 class="h3">Gros œuvre (relevé sur plans)</h3><div class="grille2">
    ${champ("Semelles isolées (nb)", "donnees.nb_semelles_isolees", d.nb_semelles_isolees)}${champ("Semelle filante (ml)", "donnees.lineaire_semelle_filante", d.lineaire_semelle_filante)}
    ${champ("Longrines (ml)", "donnees.lineaire_longrines", d.lineaire_longrines)}${champ("Voiles en élévation (ml)", "donnees.lineaire_voile_elevation", d.lineaire_voile_elevation)}
    ${champ("Voiles enterrés (ml)", "donnees.lineaire_voile_enterre", d.lineaire_voile_enterre)}${champ("Poteaux (nb)", "donnees.nb_poteaux", d.nb_poteaux)}
    ${champ("Poutres (ml)", "donnees.lineaire_poutres", d.lineaire_poutres)}${champ("Maçonnerie de 15 plein (ml)", "donnees.lineaire_maconnerie_pleine", d.lineaire_maconnerie_pleine)}
    ${champ("Cloisons intérieures (ml)", "donnees.lineaire_cloisons", d.lineaire_cloisons)}${champ("Plinthes (ml)", "donnees.lineaire_plinthes", d.lineaire_plinthes, "0 = auto")}
    ${champ("Portes 204 × 73", "donnees.nb_portes_73", d.nb_portes_73)}${champ("Portes 204 × 93", "donnees.nb_portes_93", d.nb_portes_93)}${champ("Portes coulissantes", "donnees.nb_portes_coulissantes", d.nb_portes_coulissantes)}</div>
    <h3 class="h3">Toiture</h3><div class="grille2">${champ("Longueur dernier niveau (ml)", "donnees.toit_longueur", d.toit_longueur, "0 = longueur maison")}${champ("Largeur dernier niveau (ml)", "donnees.toit_largeur", d.toit_largeur, "0 = largeur maison")}
    ${champ("Débord (m)", "donnees.debord_toiture", d.debord_toiture)}${champ("Pente (°)", "donnees.pente_toiture", d.pente_toiture)}
    ${champ("Surface charpente (m²)", "donnees.surface_charpente", d.surface_charpente, "0 = auto")}${champ("Surface de tôle (m²)", "donnees.surface_toiture", d.surface_toiture, "0 = auto")}
    ${champ("Périmètre toiture (ml)", "donnees.perimetre_toiture", d.perimetre_toiture, "0 = auto")}${champ("Faîtages + arêtiers (ml)", "donnees.lineaire_faitages", d.lineaire_faitages, "0 = auto")}
    ${champ("Angles de toiture", "donnees.nb_angles_toiture", d.nb_angles_toiture)}</div></div></div>`;
  h += `<div class="grille g2e"><div class="carte"><div class="carte-tete"><h3>Salles de bain</h3><button class="btn sec petit" id="ajSdb">${ico("plus")} SDB</button></div>
    <table class="tableau"><thead><tr><th>Longueur</th><th>Largeur</th><th>À l'étage</th><th></th></tr></thead><tbody>${d.sdb.map((s, i) => `<tr><td><input class="mini" data-sdb="${i}.longueur" value="${s.longueur}"></td><td><input class="mini" data-sdb="${i}.largeur" value="${s.largeur}"></td>
    <td><input type="checkbox" data-sdb="${i}.etage" ${s.etage ? "checked" : ""}></td><td><button class="btn sec petit" data-supsdb="${i}">${ico("x")}</button></td></tr>`).join("") || `<tr><td colspan="4" class="vide">Aucune SDB.</td></tr>`}</tbody></table></div>
    <div class="carte"><div class="carte-tete"><h3>Menuiseries extérieures</h3><button class="btn sec petit" id="ajMen">${ico("plus")} Menuiserie</button></div>
    <table class="tableau"><thead><tr><th>Type</th><th>Larg.</th><th>Haut.</th><th>Nb</th><th></th></tr></thead><tbody>${d.menuiseries.map((m, i) => `<tr><td><select data-men="${i}.type">${Object.entries(AVPS.TYPES_MENUISERIE).map(([k, l]) => `<option value="${k}" ${m.type === k ? "selected" : ""}>${l}</option>`).join("")}</select></td>
    <td><input class="mini" data-men="${i}.largeur" value="${m.largeur}"></td><td><input class="mini" data-men="${i}.hauteur" value="${m.hauteur}"></td><td><input class="mini" data-men="${i}.nombre" value="${m.nombre}"></td>
    <td><button class="btn sec petit" data-supmen="${i}">${ico("x")}</button></td></tr>`).join("") || `<tr><td colspan="5" class="vide">Aucune menuiserie.</td></tr>`}</tbody></table></div></div>`;
  return h;
}
function avpsOptions(p, reno) {
  const o = p.options, chk = (lib, k, v) => `<label class="case"><input type="checkbox" data-chk="options.${k}" ${v ? "checked" : ""}> ${lib}</label>`;
  let h = `<div class="grille g2e"><div class="carte pad"><h3 class="h3">Options</h3><div class="grille2">
    <div><label>Type de sol</label><select data-sel="options.type_sol">${Object.entries(AVPS.TYPES_SOL).map(([k, v]) => `<option ${o.type_sol === k ? "selected" : ""} value="${k}">${k} (${v} m³ gros béton)</option>`).join("")}</select></div>
    <div><label>Assainissement</label><select data-sel="options.assainissement">${AVPS.ASSAINISSEMENTS.map(k => `<option ${o.assainissement === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
    ${champ("Climatiseurs", "options.nb_clims", o.nb_clims, "0 = un par chambre")}${champ("Cheminement béton (m²)", "options.surface_cheminement", o.surface_cheminement)}
    ${champ("Voile de soutènement (m²)", "options.surface_soutenement", o.surface_soutenement)}${champ("Taux PC/PRO/DCE (ex. 0,10)", "options.taux_moe", o.taux_moe)}
    ${champ("Taux dommage ouvrage (ex. 0,02)", "options.taux_do", o.taux_do)}</div>
    <div class="carte" style="margin-top:12px">${chk("Climatisation", "climatisation", o.climatisation)}${chk("Chauffe-eau solaire", "chauffe_eau_solaire", o.chauffe_eau_solaire)}${chk("Piscine", "piscine", o.piscine)}</div>
    ${o.piscine ? `<div class="grille3">${champ("Longueur (m)", "options.piscine_longueur", o.piscine_longueur)}${champ("Largeur (m)", "options.piscine_largeur", o.piscine_largeur)}${champ("Profondeur (m)", "options.piscine_profondeur", o.piscine_profondeur)}</div>` : ""}`;
  if (reno) h += `<h3 class="h3">Lot démolition (rénovation)</h3><div class="grille2">${champ("Démolition gros œuvre : quantité (forfait 3 000 €)", "options.demol_go", o.demol_go)}</div>
    <div class="carte" style="margin-top:8px">${chk("Dépose charpente / couverture — 15 €/m² (si lots charpente ou couverture cochés)", "demol_charpente", o.demol_charpente !== false)}
    ${chk("Démolition carrelage — 15 €/m² (si lot carrelage coché)", "demol_carrelage", o.demol_carrelage !== false)}
    ${chk("Dépose des menuiseries — 50 € l'unité (si lots menuiseries cochés)", "demol_menuiseries", o.demol_menuiseries !== false)}</div>`;
  h += `</div><div class="carte"><div class="carte-tete"><h3>Lots à chiffrer</h3></div><div class="lots-grille">${Object.entries(AVPS.LOTS).filter(([l]) => l !== "00").map(([l, t]) => `<label class="case"><input type="checkbox" data-lot="${l}" ${p.lots_actifs.includes(l) ? "checked" : ""}> ${l} · ${esc(t)}</label>`).join("")}</div></div></div>`;
  return h;
}
function avpsDQE(p, R) {
  const L = AVPS.nonNulles(R.lignes);
  let h = `<div class="btns"><button class="btn sec petit" id="raz">Revenir au calcul automatique</button><button class="btn petit" id="versAVP">Passer à l'AVP →</button>
    <span class="sous">Modifiez une quantité ou un prix directement (en bleu = modifié). Les lignes à 0 sont masquées.</span></div>
    <div class="carte"><div class="defile"><table class="tableau dqe"><thead><tr><th>N°</th><th>Désignation</th><th>U</th><th class="num">Quantité</th><th class="num">PU HT</th><th class="num">Montant HT</th></tr></thead><tbody>`;
  for (const x of L) {
    if (x.type === "titre") { h += `<tr class="${x.niveau ? "st" : "lot"}"><td>${x.code}</td><td colspan="4">${esc(x.titre)}</td><td class="num">${!x.niveau && R.totaux.lots[x.lot] ? euros(R.totaux.lots[x.lot].ht) : ""}</td></tr>`; continue; }
    const taux = AVPS.CODES_TAUX.includes(x.code);
    h += `<tr><td>${x.code}</td><td>${esc(x.titre)}</td><td>${esc(x.unite)}</td>
      <td class="num"><input class="mini ${x.modif_q ? "modif" : ""}" data-mq="${x.code}" value="${taux ? x.qte : x.qte}" title="calculé : ${nbFr(x.qte_calc)}"></td>
      <td class="num"><input class="mini ${x.modif_pu ? "modif" : ""}" data-mp="${x.code}" value="${x.pu}"></td><td class="num">${euros(x.montant)}</td></tr>`;
  }
  h += `</tbody><tfoot><tr><td colspan="5">Total HT</td><td class="num">${euros(R.totaux.ht)}</td></tr><tr><td colspan="5">TVA ${nbFr(R.totaux.taux_tva * 100)} %</td><td class="num">${euros(R.totaux.tva)}</td></tr>
    <tr><td colspan="5"><b>Total TTC</b></td><td class="num"><b>${euros(R.totaux.ttc)}</b></td></tr></tfoot></table></div></div>`;
  return h;
}
function planSVG(pl) {
  if (!pl) return "";
  const minX = Math.min(0, pl.terrasse.x), W = pl.Lo, H = pl.Do, k = 300 / Math.max(W, H);
  const C = {chambre: "#e8eff9", bureau: "#e8eff9", sdb: "#dff3f7", wc: "#dff3f7", sejour: "#fdf1e2", cuisine: "#fbe9d0", cellier: "#eef0f3", buanderie: "#eef0f3"};
  let s = `<svg viewBox="${minX * k - 4} -4 ${W * k + 8} ${H * k + 8}" class="plan">`;
  if (pl.Sterr) s += `<rect x="${pl.terrasse.x * k}" y="${pl.terrasse.y * k}" width="${pl.terrasse.w * k}" height="${pl.terrasse.h * k}" fill="#f6f7f2" stroke="#b8c0ca" stroke-dasharray="4 3"/><text x="${(pl.terrasse.x + pl.terrasse.w / 2) * k}" y="${(pl.terrasse.y + pl.terrasse.h / 2) * k}" class="pl-t">Terrasse</text>`;
  for (const p of pl.pieces) s += `<rect x="${p.x * k}" y="${p.y * k}" width="${p.w * k}" height="${p.h * k}" fill="${C[p.type] || "#fff"}" stroke="#4a5868" stroke-width="1.2"/>
    <text x="${(p.x + p.w / 2) * k}" y="${(p.y + p.h / 2) * k - 2}" class="pl-t">${esc(p.nom)}</text><text x="${(p.x + p.w / 2) * k}" y="${(p.y + p.h / 2) * k + 10}" class="pl-s">${nbFr(p.w * p.h, 1)} m²</text>`;
  return s + `<rect x="0" y="0" width="${pl.L * k}" height="${pl.D * k}" fill="none" stroke="#1b2433" stroke-width="3"/></svg>`;
}
