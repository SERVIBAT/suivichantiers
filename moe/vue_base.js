// Base d'articles : prix et descriptifs (base TOUT TRAVAUX + articles ajoutés), valables pour toutes les affaires
"use strict";
let chercheBase = "", lotBase = "";
function vueBase() {
  entete("Base d'articles", `<a href="#/">Accueil</a> › Base d'articles`, `<button class="btn" id="nvArtB">${ico("plus")}<span class="txt-l">Nouvel article</span></button>`);
  const a = affaireCourante(), s = surchBase(), q = sansAccent(chercheBase.toLowerCase());
  let arts = articles(null, "avp").filter(x => x.type === "ligne");
  if (lotBase) arts = arts.filter(x => x.lot === lotBase);
  if (q) arts = arts.filter(x => sansAccent((x.titre + " " + x.code).toLowerCase()).includes(q));
  const sansDesc = articles(null, "avp").filter(x => x.type === "ligne" && !x.desc).length;
  let h = `<div class="info">Prix unitaires et descriptifs de la base <b>TOUT TRAVAUX</b> (${BT.articles.filter(x => x.type === "ligne").length} articles) et des articles que vous ajoutez. Une modification ici vaut pour toutes les affaires ; dans une affaire, vous pouvez aussi changer le prix d'un article pour cette affaire seulement.
    ${sansDesc ? `<br><b>${sansDesc}</b> article(s) sans descriptif.` : ""}</div>
    <div class="barre-outils"><input id="chB" placeholder="Rechercher…" value="${esc(chercheBase)}"><select id="lotB"><option value="">Tous les lots</option>${lotsBase().map(([l, n]) => `<option value="${l}" ${l === lotBase ? "selected" : ""}>${l} · ${esc(n)}</option>`).join("")}</select></div>
    <div class="carte"><table class="tableau"><thead><tr><th>Code</th><th>Désignation</th><th>U</th><th class="num">PU HT</th><th></th></tr></thead><tbody>
    ${arts.slice(0, 400).map(x => `<tr><td>${x.code}</td><td>${esc(x.titre)}${x.perso ? ` <span class="pastille p-jaune">ajouté</span>` : ""}${!x.desc ? ` <span class="pastille p-rouge">sans descriptif</span>` : ""}</td><td>${esc(x.unite)}</td>
      <td class="num"><input class="mini ${x.code in s.prix ? "modif" : ""}" data-prixb="${x.code}" value="${x.pu}"></td>
      <td class="num"><button class="btn sec petit" data-descb="${x.code}">${ico("avp")} Descriptif</button>${x.perso ? ` <button class="btn sec petit" data-supb="${x.id}">${ico("x")}</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="5" class="vide">Aucun article.</td></tr>`}</tbody></table></div>`;
  vue(h);
  lier("#chB", () => { chercheBase = $("#chB").value; clearTimeout(vueBase.t); vueBase.t = setTimeout(() => { vueBase(); const c = $("#chB"); c.focus(); c.setSelectionRange(c.value.length, c.value.length); }, 350); }, "oninput");
  lier("#lotB", () => { lotBase = $("#lotB").value; vueBase(); }, "onchange");
  tous("[data-prixb]", e => e.onchange = () => {
    const c = e.dataset.prixb, perso = data.articles.find(x => x.code === c), v = e.value.trim();
    if (perso) { perso.pu = nb(v); enregistrer(perso); }
    else { const orig = (BT.articles.find(x => x.code === c) || {}).pu; if (v === "" || nb(v) === orig) delete s.prix[c]; else s.prix[c] = nb(v); enregistrer(s); }
    toast("Prix enregistré"); vueBase();
  });
  tous("[data-descb]", e => e.onclick = () => feuilleDescriptif(a, "avp", e.dataset.descb));
  tous("[data-supb]", e => e.onclick = () => { if (confirm("Supprimer cet article de la base ? (les affaires qui l'utilisent le perdront)")) { supprimer("articles", e.dataset.supb); vueBase(); } });
  lier("#nvArtB", () => {
    if (!a) return toast("Choisissez d'abord une affaire (l'article y sera coché dans l'AVP)", 4000);
    feuilleNouvelArticle(a, "avp");
  });
}
