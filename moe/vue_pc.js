// Fenêtre PC : PLU et PPRN (analyse par Claude), dossier de permis, permis validé
"use strict";
function etatPC(a) {
  a.pc = a.pc || {};
  const p = a.pc;
  p.plu = p.plu || []; p.pprn = p.pprn || []; p.dossier = p.dossier || []; p.infos = p.infos || {};
  p.valide = p.valide || {numero: "", date: "", fichiers: []}; p.valide.fichiers = p.valide.fichiers || [];
  if (p.autorisation !== "DP") p.autorisation = "PC";
  return p;
}
function vuePC() {
  const a = exigerAffaire("pc", "PC / DP — Permis de construire ou déclaration préalable");
  if (!a) return;
  const p = etatPC(a), I = p.infos, T = p.autorisation, dp = T === "DP";
  entete(`${T} — ${LIB_AUTO[T]}`, `<a href="#/">Accueil</a> › ${esc(a.nom)} › ${T}`,
    p.analyse ? `<button class="btn sec" id="xAna">${ico("word")}<span class="txt-l">Analyse en Word</span></button>` : "");
  const champ2 = (lib, k, ph = "") => `<div><label>${lib}</label><input data-inf="${k}" value="${esc(I[k] || "")}" placeholder="${esc(ph)}"></div>`;
  let h = selecteurAffaire("pc") + `<div class="bandeau">${boutonStatut(a, "pc")}
    <div class="seg" id="segAuto" title="Type d'autorisation d'urbanisme">${Object.entries(LIB_AUTO).map(([k, t]) => `<button data-auto="${k}" class="${T === k ? "on" : ""}">${k} · ${t}</button>`).join("")}</div>
    <div class="kpis-mini">${p.valide.numero ? `<span>${T} n° <b>${esc(p.valide.numero)}</b>${p.valide.date ? " du " + fr(p.valide.date) : ""}</span>` : `<span>${dp ? "Non-opposition non encore obtenue" : "Permis non encore obtenu"}</span>`}</div></div>`;
  h += `<div class="grille g2e"><div>
    <h2>Terrain et projet</h2><div class="carte pad"><div class="grille2">
      <div><label>Commune</label><input value="${esc(a.commune)}" disabled></div><div><label>Cadastre</label><input value="${esc(a.cadastre)}" disabled></div>
      ${champ2("Zone du PLU", "zone_plu", "ex. UB, AU, N…")}${champ2("Zone du PPRN", "zone_pprn", "ex. jaune, orange, blanche…")}
      ${champ2("Surface de plancher prévue (m²)", "surface_plancher")}${champ2("Emprise au sol prévue (m²)", "emprise")}
      ${champ2("Hauteur prévue (m)", "hauteur", "à l'égout / au faîtage")}${champ2("Nombre de niveaux", "niveaux")}</div>
      <label>Remarques sur le terrain (pente, accès, voisinage…)</label><textarea data-inf="remarques" style="min-height:70px">${esc(I.remarques || "")}</textarea>
      <div class="sous">Surface du terrain : ${esc(a.surface_terrain || "—")} m² (fiche de l'affaire).</div></div>
    <h2>Règlement du PLU<span class="a-droite"><button class="btn sec petit" id="ajPlu">${ico("plus")} PDF</button></span></h2><div class="carte">${listeFichiersHtml(p.plu, "supplu")}</div>
    <h2>PPRN (règlement et carte)<span class="a-droite"><button class="btn sec petit" id="ajPprn">${ico("plus")} PDF / image</button></span></h2><div class="carte">${listeFichiersHtml(p.pprn, "suppprn")}</div>
    <div class="btns"><button class="btn orange" id="analyser">${ico("ia")} Analyser le PLU et le PPRN</button></div>
    <div class="sous">Claude lit les documents (100 pages et 30 Mo au plus par analyse : ne joignez que les pages utiles du PLU, ex. dispositions générales + votre zone).</div>
  </div><div>
    <h2>Analyse<span class="a-droite">${p.analyse_le ? `<span class="sous">du ${fr(p.analyse_le)}</span>` : ""}</span></h2>
    <div class="carte pad analyse">${p.analyse ? markdown(p.analyse) : `<div class="vide">Ajoutez le règlement du PLU et du PPRN, puis cliquez sur « Analyser ». Vous obtiendrez la hauteur maximale, les reculs par rapport aux voies et aux limites, l'emprise, le stationnement, les espaces verts, l'aspect extérieur et les prescriptions du PPRN.</div>`}</div>
    ${p.analyse ? `<div class="btns"><button class="btn sec petit" id="modAna">${ico("edit")} Modifier le texte</button></div>` : ""}
  </div></div>`;
  h += `<div class="grille g2e"><div><h2>Dossier ${dp ? "de déclaration préalable" : "de permis"} complet<span class="a-droite"><button class="btn sec petit" id="ajDos">${ico("plus")} Pièces</button></span></h2>
    <div class="carte">${listeFichiersHtml(p.dossier, "supdos")}</div><div class="sous">${dp ? "DPMI 1 à 8, formulaire Cerfa 13703, notice" : "PCMI 1 à 8, formulaire Cerfa, notices"}… Rangés dans OneDrive › ${esc(dossierAffaire(a))}/PC/Dossier.</div></div>
    <div><h2>${dp ? "Déclaration validée (non-opposition)" : "Permis validé (arrêté)"}</h2><div class="carte pad"><div class="grille2"><div><label>Numéro ${dp ? "de la déclaration" : "du permis"}</label><input id="pcNum" value="${esc(p.valide.numero)}" placeholder="${T} 972 xxx xx Xxxxx"></div>
    <div><label>Date ${dp ? "de la non-opposition" : "de l'arrêté"}</label><input id="pcDate" type="date" value="${esc(p.valide.date)}"></div></div>
    <div class="sous" style="margin-top:6px">Ces informations serviront à remplir les contrats de travaux (ACT).</div></div>
    <div class="carte"><div class="carte-tete"><h3>Arrêté et pièces</h3><button class="btn sec petit" id="ajVal">${ico("plus")} Fichier</button></div>${listeFichiersHtml(p.valide.fichiers, "supval")}</div></div></div>`;
  vue(h);
  brancherSelecteur("pc"); brancherStatut(a, "pc");
  tous("[data-auto]", b => b.onclick = () => { p.autorisation = b.dataset.auto; enregistrer(a); toast(LIB_AUTO[p.autorisation]); vuePC(); });
  let t = null;
  tous("[data-inf]", e => e.oninput = () => { I[e.dataset.inf] = e.value; clearTimeout(t); t = setTimeout(() => enregistrer(a), 600); });
  $("#pcNum").oninput = () => { p.valide.numero = $("#pcNum").value.trim(); clearTimeout(t); t = setTimeout(() => enregistrer(a), 600); };
  $("#pcDate").onchange = () => { p.valide.date = $("#pcDate").value; enregistrer(a); };
  const ajout = (id, sous, liste, accept) => lier(id, async () => { if (await ajouterFichiers(a, sous, liste, accept)) vuePC(); });
  ajout("#ajPlu", "PC/PLU", p.plu, "application/pdf");
  ajout("#ajPprn", "PC/PPRN", p.pprn, "application/pdf,image/*");
  ajout("#ajDos", "PC/Dossier", p.dossier, "");
  ajout("#ajVal", "PC/Permis valide", p.valide.fichiers, "");
  brancherFichiers(a, p.plu, "supplu", vuePC); brancherFichiers(a, p.pprn, "suppprn", vuePC);
  brancherFichiers(a, p.dossier, "supdos", vuePC); brancherFichiers(a, p.valide.fichiers, "supval", vuePC);
  $("#analyser").onclick = async () => {
    if (!p.plu.length && !p.pprn.length) return toast("Ajoutez d'abord le règlement du PLU et/ou le PPRN");
    const b = $("#analyser"); b.disabled = true; b.innerHTML = `<span class="attente"></span> Lecture des documents…`;
    try { p.analyse = await analyserPLU(a, p, m => b.innerHTML = `<span class="attente"></span> ${esc(m)}`); p.analyse_le = aujourdhui(); enregistrer(a); vuePC(); toast("Analyse terminée"); }
    catch (e) { console.error(e); toast(e.message, 8000); b.disabled = false; b.innerHTML = `${ico("ia")} Analyser le PLU et le PPRN`; }
  };
  lier("#modAna", () => {
    ouvrirFeuille(`<h3>Analyse PLU / PPRN</h3><textarea id="aT" style="min-height:420px;font-family:inherit">${esc(p.analyse)}</textarea>
      <div class="btns"><button class="btn" id="ok">Enregistrer</button><button class="btn sec" id="ann">Annuler</button></div>`, true);
    $("#ann").onclick = () => fermerFeuille(); $("#ok").onclick = () => { p.analyse = $("#aT").value; enregistrer(a); fermerFeuille(); };
  });
  lier("#xAna", () => exporterAvecAttente(() => exporterAnalysePLU(a), "Analyse"));
}
async function analyserPLU(a, p, etape) {
  const contenu = [];
  let total = 0;
  for (const [titre, liste] of [["RÈGLEMENT DU PLU", p.plu], ["PPRN", p.pprn]]) {
    for (const f of liste) {
      etape(`Lecture de ${f.nom}…`);
      const b = await lireFichier(f.chemin);
      total += b.size;
      if (total > 30e6) throw new Error("Documents trop lourds (plus de 30 Mo) : ne gardez que les pages utiles du PLU");
      contenu.push({type: "text", text: `Document « ${f.nom} » (${titre}) :`});
      if (/\.pdf$/i.test(f.nom) || b.type === "application/pdf") contenu.push({type: "document", source: {type: "base64", media_type: "application/pdf", data: await enBase64(b)}});
      else { const im = await reduireImage(b, 2000); contenu.push({type: "image", source: {type: "base64", media_type: "image/jpeg", data: await enBase64(im)}}); }
    }
  }
  const I = p.infos;
  let surf = "";
  try { if (a.avps) { const R = AVPS.calculer(JSON.parse(JSON.stringify(a.avps)), estReno(a), prixPersoAVPS()); surf = `Surface de référence de l'AVPS : ${nbFr(R.infos.sref, 1)} m² ; niveaux : ${R.infos.donnees.nb_niveaux}.`; } } catch (e) {}
  contenu.push({type: "text", text: `Tu es architecte et maître d'œuvre en Martinique. Analyse les documents d'urbanisme ci-dessus pour préparer le dépôt ${a.pc && a.pc.autorisation === "DP" ? "d'une déclaration préalable de travaux" : "d'un permis de construire"}.
Projet : ${estReno(a) ? "rénovation / extension" : "construction neuve"} d'une maison individuelle.
Commune : ${a.commune || "?"} — adresse : ${a.adresse_projet || "?"} — cadastre : ${a.cadastre || "?"} — surface du terrain : ${a.surface_terrain || "?"} m².
Zone PLU indiquée : ${I.zone_plu || "à déterminer"} — zone PPRN indiquée : ${I.zone_pprn || "à déterminer"}.
Projet prévu : surface de plancher ${I.surface_plancher || "?"} m², emprise au sol ${I.emprise || "?"} m², hauteur ${I.hauteur || "?"} m, niveaux ${I.niveaux || "?"}. ${surf}
Remarques : ${I.remarques || "aucune"}

Rédige en français une fiche d'analyse claire, en markdown, avec ces parties :
# Synthèse (5 lignes maximum : ce qui est possible, les points bloquants)
# PLU — zone ${I.zone_plu || ""}
Pour chaque règle, donne la valeur chiffrée et l'article du règlement : occupations interdites ou soumises à conditions ; accès et voirie ; desserte par les réseaux (eau, assainissement, eaux pluviales) ; implantation par rapport aux voies et emprises publiques (recul) ; implantation par rapport aux limites séparatives (distance, H/2, etc.) ; implantation des constructions les unes par rapport aux autres ; emprise au sol maximale ; hauteur maximale (à l'égout, au faîtage, nombre de niveaux) ; aspect extérieur (toitures, pentes, couleurs, clôtures) ; stationnement ; espaces libres et plantations, coefficient de pleine terre.
# PPRN
Zone et aléas concernés (mouvement de terrain, inondation, submersion, séisme, liquéfaction…), constructions autorisées, prescriptions (cote de plancher, études géotechniques exigées, transparence hydraulique, etc.), recommandations.
# Vérification du projet
Compare les valeurs du projet aux règles (conforme / à vérifier / non conforme) dans un tableau markdown.
# Pièces et études à prévoir pour le dossier de ${a.pc && a.pc.autorisation === "DP" ? "DP" : "PC"}

Si une information n'est pas dans les documents, écris « non trouvé dans les documents fournis » au lieu de l'inventer. Cite les numéros d'article.`});
  etape("Analyse par Claude (1 à 2 minutes)…");
  return appelClaude(contenu, 12000);
}
