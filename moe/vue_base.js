// Base d'articles : prix et descriptifs (base TOUT TRAVAUX + articles ajoutés), valables pour toutes les affaires
// Modifier (désignation, unité, prix, descriptif), supprimer / rétablir des articles, ajouter / renommer / supprimer des lots
"use strict";
let chercheBase = "", lotBase = "", voirSupprimes = false;
function vueBase() {
  entete("Base d'articles", `<a href="#/">Accueil</a> › Base d'articles`, `<button class="btn sec" id="lotsB">${ico("base")}<span class="txt-l">Lots</span></button> <button class="btn" id="nvArtB">${ico("plus")}<span class="txt-l">Nouvel article</span></button>`);
  const a = affaireCourante(), s = surchBase(), q = sansAccent(chercheBase.toLowerCase());
  const tous_ = articles(null, "avp", true).filter(x => x.type === "ligne");
  const nbSup = tous_.filter(x => x.masque).length;
  if (lotBase && !(lotBase in BT.lots)) lotBase = "";
  let arts = tous_.filter(x => voirSupprimes ? x.masque : !x.masque);
  if (lotBase) arts = arts.filter(x => x.lot === lotBase);
  if (q) arts = arts.filter(x => sansAccent((x.titre + " " + x.code).toLowerCase()).includes(q));
  const sansDesc = tous_.filter(x => !x.masque && !x.desc).length;
  const lignes = arts.slice(0, 400).map(x => {
    const ren = x.code in s.titre, pm = x.code in s.prix, um = x.code in s.unite;
    if (x.masque) return `<tr class="sup"><td>${x.code}</td><td>${esc(x.titre)}${s.lotsSup[x.lot] ? ` <span class="pastille p-rouge">lot supprimé</span>` : ""}</td><td>${esc(x.unite)}</td><td class="num">${euros(x.pu, 2)}</td>
      <td class="num">${s.lotsSup[x.lot] ? "" : `<button class="btn sec petit" data-retb="${x.code}">Rétablir</button>`}</td></tr>`;
    return `<tr><td>${x.code}</td><td><input class="nom-art ${ren ? "modif" : ""}" data-titreb="${x.code}" value="${esc(x.titre)}" title="${ren ? "Nom d'origine : " + esc(x.titre_base) + " (videz la case pour le retrouver)" : "Modifier le nom de l'article"}">${x.perso ? ` <span class="pastille p-jaune">ajouté</span>` : ""}${ren ? ` <span class="pastille p-bleu">renommé</span>` : ""}${!x.desc ? ` <span class="pastille p-rouge">sans descriptif</span>` : ""}</td>
      <td><input class="mini ${um ? "modif" : ""}" data-uniteb="${x.code}" value="${esc(x.unite || "")}" style="width:52px" title="Unité"></td>
      <td class="num"><input class="mini ${pm ? "modif" : ""}" data-prixb="${x.code}" value="${x.pu}"></td>
      <td class="num" style="white-space:nowrap"><button class="btn sec petit" data-descb="${x.code}">${ico("avp")} Descriptif</button> <button class="btn sec petit" data-supb="${x.code}" title="Supprimer l'article de la base">${ico("x")}</button></td></tr>`;
  }).join("");
  let h = `<div class="info">Prix unitaires et descriptifs de la base <b>TOUT TRAVAUX</b> et des articles que vous ajoutez. Désignation, unité et prix modifiables directement dans le tableau (en bleu = modifié). Une modification ici vaut tout de suite pour toutes les affaires (AVP et PRO-DCE), sauf si un autre prix a été tapé exprès dans une affaire (case en bleu dans l'AVP ; videz-la pour reprendre le prix de la base).
    Un article supprimé n'est plus proposé, mais les affaires où il est déjà coché le gardent ; il peut être rétabli. Bouton <b>Lots</b> : ajouter, renommer ou supprimer des lots.
    ${sansDesc ? `<br><b>${sansDesc}</b> article(s) sans descriptif.` : ""}</div>
    <div class="barre-outils"><input id="chB" placeholder="Rechercher…" value="${esc(chercheBase)}"><select id="lotB"><option value="">Tous les lots</option>${lotsBase().map(([l, n]) => `<option value="${l}" ${l === lotBase ? "selected" : ""}>${l} · ${esc(n)}</option>`).join("")}</select>
    ${nbSup || voirSupprimes ? `<div class="seg"><button data-vsup="0" class="${voirSupprimes ? "" : "on"}">Articles</button><button data-vsup="1" class="${voirSupprimes ? "on" : ""}">Supprimés (${nbSup})</button></div>` : ""}
    <span class="sous" style="margin-left:auto">${arts.length} article(s)${arts.length > 400 ? " · 400 premiers affichés, précisez la recherche" : ""}</span></div>
    <div class="carte"><table class="tableau"><thead><tr><th>Code</th><th>Désignation</th><th>U</th><th class="num">PU HT</th><th></th></tr></thead><tbody>
    ${lignes || `<tr><td colspan="5" class="vide">${voirSupprimes ? "Aucun article supprimé." : "Aucun article."}${lotBase && !voirSupprimes ? ` <button class="btn sec petit" id="nvArtLot">${ico("plus")} Ajouter un article dans ce lot</button>` : ""}</td></tr>`}</tbody></table></div>`;
  vue(h);
  lier("#chB", () => { chercheBase = $("#chB").value; clearTimeout(vueBase.t); vueBase.t = setTimeout(() => { vueBase(); const c = $("#chB"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 350); }, "oninput");
  lier("#lotB", () => { lotBase = $("#lotB").value; vueBase(); }, "onchange");
  tous("[data-vsup]", b => b.onclick = () => { voirSupprimes = b.dataset.vsup === "1"; vueBase(); });
  const orig = c => BT.articles.find(x => x.code === c) || {};
  tous("[data-prixb]", e => e.onchange = () => {
    const c = e.dataset.prixb, perso = data.articles.find(x => x.code === c), v = e.value.trim();
    const avant = nb((tous_.find(x => x.code === c) || {}).pu);
    if (perso) { perso.pu = nb(v); enregistrer(perso); }
    else { if (v === "" || nb(v) === orig(c).pu) delete s.prix[c]; else s.prix[c] = nb(v); enregistrer(s); }
    // le nouveau prix s'applique tout de suite dans l'AVP et le PRO-DCE des affaires : on retire les prix figés
    // (ancien prix de la base ou prix repris de l'AVPS) ; un prix tapé exprès pour une affaire est gardé
    let n = 0;
    for (const af of data.affaires || []) {
      let ch = false;
      for (const ph of ["avp", "pro"]) {
        const x = ((af[ph] || {}).sel || {})[c];
        if (!x || x.pu === undefined || x.pu === "") continue;
        if (x.origine === "AVPS" || nb(x.pu) === avant) { delete x.pu; ch = true; }
      }
      if (ch) { enregistrer(af); n++; }
    }
    toast(`Prix enregistré${n ? ` · appliqué dans ${n} affaire(s)` : ""}`); vueBase();
  });
  tous("[data-uniteb]", e => e.onchange = () => {
    const c = e.dataset.uniteb, perso = data.articles.find(x => x.code === c), v = e.value.trim();
    if (perso) { perso.unite = v || "u"; enregistrer(perso); }
    else { if (!v || v === orig(c).unite) delete s.unite[c]; else s.unite[c] = v; enregistrer(s); }
    toast(v ? "Unité enregistrée" : "Unité d'origine rétablie"); vueBase();
  });
  // nom de l'article : article ajouté = modifié directement ; article de la base = nom remplacé (vide = nom d'origine)
  tous("[data-titreb]", e => e.onchange = () => {
    const c = e.dataset.titreb, perso = data.articles.find(x => x.code === c), v = e.value.trim().replace(/\s+/g, " ");
    if (perso) { if (!v) { toast("Le nom ne peut pas être vide"); return vueBase(); } perso.titre = v; enregistrer(perso); }
    else { if (!v || v === orig(c).titre) delete s.titre[c]; else s.titre[c] = v; enregistrer(s); }
    toast(v ? "Nom enregistré" : "Nom d'origine rétabli"); vueBase();
  });
  tous("[data-descb]", e => e.onclick = () => feuilleDescriptif(a, "avp", e.dataset.descb));
  tous("[data-supb]", e => e.onclick = () => {
    const c = e.dataset.supb, util = codeUtilise(c);
    if (!confirm(`Supprimer l'article ${c} de la base ?\n\nIl ne sera plus proposé dans les affaires.${util ? "\nLes affaires où il est déjà coché le gardent." : ""}\nVous pourrez le rétablir (bouton « Supprimés »).`)) return;
    s.masques[c] = true; enregistrer(s); toast("Article supprimé"); vueBase();
  });
  tous("[data-retb]", e => e.onclick = () => { delete s.masques[e.dataset.retb]; enregistrer(s); toast("Article rétabli"); vueBase(); });
  lier("#nvArtB", () => feuilleNouvelArticle(null, "avp", lotBase));
  lier("#nvArtLot", () => feuilleNouvelArticle(null, "avp", lotBase));
  lier("#lotsB", () => feuilleLots());
}
// lots : ajouter, renommer, supprimer (un lot ne peut être supprimé que si aucune affaire n'utilise ses articles)
function feuilleLots() {
  const s = surchBase(); majLots();
  const tous_ = articles(null, "avp", true).filter(x => x.type === "ligne");
  const lots = lotsBase(), sup = Object.keys(s.lotsSup).filter(k => k in LOTS_ORIG).sort(cmpCode);
  const nbArt = l => tous_.filter(x => x.lot === l && !s.masques[x.code]).length;
  ouvrirFeuille(`<h3>Lots de la base</h3><div class="sous">Renommez un lot directement dans sa case ; ▲ ▼ pour le déplacer (l'ordre vaut pour le choix des articles, le métré, le DQE et les exports ; le lot garde son numéro). Un nouveau lot reçoit le numéro suivant ; ajoutez-lui ensuite des articles avec « Nouvel article ».</div>
    <table class="tableau"><thead><tr><th>N°</th><th>Nom du lot</th><th class="num">Articles</th><th></th></tr></thead><tbody>
    ${lots.map(([l, n], k) => `<tr><td><b>${l}</b></td><td><input data-nomlot="${l}" value="${esc(n)}" class="${l in s.lots && l in LOTS_ORIG ? "modif" : ""}"></td><td class="num">${nbArt(l)}</td>
      <td class="num" style="white-space:nowrap"><button class="btn sec petit" data-monte="${l}" title="Monter" ${k === 0 ? "disabled" : ""}>▲</button> <button class="btn sec petit" data-descend="${l}" title="Descendre" ${k === lots.length - 1 ? "disabled" : ""}>▼</button> <button class="btn sec petit" data-suplot="${l}" title="Supprimer le lot">${ico("x")}</button></td></tr>`).join("")}
    </tbody></table>
    ${s.ordreLots.length ? `<div class="pad-s"><button class="btn sec petit" id="ordreNum">Remettre dans l'ordre des numéros</button></div>` : ""}
    ${sup.length ? `<label>Lots supprimés</label><div>${sup.map(l => `<button class="btn sec petit" data-retlot="${l}">Rétablir ${l} · ${esc(s.lots[l] || LOTS_ORIG[l])}</button>`).join(" ")}</div>` : ""}
    <label>Nouveau lot</label><div style="display:flex;gap:8px"><input id="nvLotNom" placeholder="Nom du lot (ex. CLIMATISATION)"><button class="btn" id="nvLotOk">${ico("plus")} Ajouter</button></div>
    <div class="btns"><button class="btn sec" id="ann">Fermer</button></div>`, true);
  $("#ann").onclick = () => fermerFeuille();
  tous("[data-nomlot]", e => e.onchange = () => {
    const l = e.dataset.nomlot, v = e.value.trim().replace(/\s+/g, " ");
    if (!v) { toast("Le nom ne peut pas être vide"); return feuilleLots(); }
    if (l in LOTS_ORIG && v === LOTS_ORIG[l]) delete s.lots[l]; else s.lots[l] = v;
    enregistrer(s); toast("Lot renommé"); feuilleLots();
  });
  tous("[data-suplot]", e => e.onclick = () => {
    const l = e.dataset.suplot, codes = tous_.filter(x => x.lot === l).map(x => x.code);
    const util = codes.filter(codeUtilise);
    if (util.length) return toast(`Impossible : ${util.length} article(s) de ce lot sont cochés dans des affaires (ex. ${util[0]}).`, 6000);
    if (!confirm(`Supprimer le lot ${l} · ${BT.lots[l]} ?${codes.length ? `\n\nSes ${codes.length} article(s) ne seront plus proposés.` : ""}`)) return;
    if (l in LOTS_ORIG) s.lotsSup[l] = true;
    else { delete s.lots[l]; for (const c of codes) s.masques[c] = true; }
    if (lotBase === l) lotBase = "";
    enregistrer(s); toast("Lot supprimé"); feuilleLots();
  });
  const deplacer = (l, sens) => {
    const o = lots.map(([x]) => x), i = o.indexOf(l), j = i + sens;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; s.ordreLots = o; enregistrer(s); feuilleLots();
  };
  tous("[data-monte]", e => e.onclick = () => deplacer(e.dataset.monte, -1));
  tous("[data-descend]", e => e.onclick = () => deplacer(e.dataset.descend, 1));
  lier("#ordreNum", () => { s.ordreLots = []; enregistrer(s); toast("Lots remis dans l'ordre des numéros"); feuilleLots(); });
  tous("[data-retlot]", e => e.onclick = () => { delete s.lotsSup[e.dataset.retlot]; enregistrer(s); toast("Lot rétabli"); feuilleLots(); });
  const ajouter = () => {
    const v = $("#nvLotNom").value.trim().replace(/\s+/g, " ").toUpperCase();
    if (!v) return toast("Indiquez le nom du lot");
    // numéro suivant (après tous les lots existants ou supprimés, y compris les articles ajoutés à un ancien lot)
    const nums = [...Object.keys(LOTS_ORIG), ...Object.keys(s.lots), ...data.articles.map(x => x.code.split(".")[0])].map(x => parseInt(x, 10)).filter(n => !isNaN(n));
    const l = String(Math.max(0, ...nums) + 1).padStart(2, "0");
    s.lots[l] = v; enregistrer(s); lotBase = l; toast(`Lot ${l} ajouté`); feuilleLots();
  };
  $("#nvLotOk").onclick = ajouter;
  $("#nvLotNom").onkeydown = ev => { if (ev.key === "Enter") ajouter(); };
}
