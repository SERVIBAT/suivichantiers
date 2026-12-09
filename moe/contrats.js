// Contrats de travaux Word (CMI / ECM) : modèle modifiable dans le programme, contrat retouchable avant fabrication
"use strict";

/* Écriture du modèle (une ligne = un paragraphe) :
   # Titre                → titre centré
   ## Article…           → titre d'article (gras souligné)
   **texte**             → gras ; __texte__ → souligné
   Libellé >> {CHAMP}    → libellé, pointillés, valeur calée à droite
   [SIGNATURES]          → cadre des signatures (maître d'ouvrage / entreprise)
   {CHAMP}               → remplacé par les données de l'affaire, de l'entreprise et du marché */
const MODELE_CONTRAT = `# CONTRAT DE TRAVAUX

## Article 1 - CONTRACTANTS :
Je soussigné : **{GERANT}**
Agissant au nom et pour le compte de l’Entreprise : **{ENTREPRISE}**
Ayant son siège social au :
{ENT_ADRESSE}
Mail : {ENT_MAIL}
Tel : {ENT_TEL}
- numéro d'identité d'établissement (SIRET) : {ENT_SIRET}
Après avoir pris connaissance des différents éléments constituant le dossier : PLANS, CCTP, DPGF et avoir vérifié toutes les quantités, pour « {NATURE} » au :
**{CHANTIER}**
pour le compte du maître d’ouvrage :
**{CLIENT}**
je m'engage sans réserve, conformément aux stipulations des documents visés ci-dessus, à exécuter les travaux suivants :
**{LOT}**
{OBJET}

## Article 2 - PRIX :
Les travaux seront rémunérés par application d'un prix global forfaitaire, égal à :
Prix hors taxes : >> {HT}
T.V.A. {TAUX} % : >> {TVA}
**PRIX TOUTES TAXES COMPRISES :** >> **{TTC}**
({TTC_LETTRES})
Les prestations seront réglées dans __un délai de 15 jours ouvrables__ après réception de la facture (facture faite à l’avancement du chantier).
Il est prévu une retenue de garantie de 5 % du devis.
Elle sera levée à la signature du PV de réception.

## Article 3 - DÉLAIS :
L’entreprise s'engage à exécuter lesdits travaux dans le délai de {DELAI} à compter de la date de signature de l’Ordre de Service.
Le délai de construction sera prorogé de plein droit :
- en cas de retards imputables au maître d’ouvrage,
- de la durée des interruptions pour cas de force majeure ou intempéries reconnues au sens de la loi n°46-2299 du 21 octobre 1946.
Dans tous les autres cas, l’entrepreneur supportera les conséquences financières du dépassement du délai contractuel et s'obligera, pour tout retard non justifié, à verser au maître d’ouvrage une indemnité de 50 €, par jour calendaire à compter du premier jour de retard.

## Article 4 - ASSURANCES
L’entrepreneur déclare qu'il a souscrit une police d'assurance pour couvrir les risques découlant de sa responsabilité civile professionnelle tant pour les dommages aux personnes, que pour ceux causés à son propre ouvrage et à ceux des autres intervenants sur le chantier ainsi qu’aux biens appartenant au maître d’ouvrage auprès de {ASSUREUR}, police n° {POLICE}, du {ASS_DEBUT} au {ASS_FIN}.
L’entrepreneur doit s'assurer avant le début des travaux et payer régulièrement les primes d'assurances. Il devra fournir toutes justifications utiles au maître d’ouvrage sur simple demande de celui-ci.
L'absence ou le retard de ces justificatifs sera une cause de blocage des sommes dues à l’entrepreneur au titre des travaux exécutés, et de résiliation des autres marchés n'ayant pas connu un début d'exécution.
L’entreprise est responsable de ses matériels et matériaux, des vols ou des dégradations suite à des évènements naturels.

## Article 5 - OBLIGATIONS DE L’ENTREPRISE
L’entrepreneur s’engage à remettre au maître d’ouvrage, à la signature du présent contrat et conformément aux articles L324-14 et R324-2 et suivants du code du travail, les documents suivants :
- copie de l'extrait d'inscription au registre du commerce et des sociétés (K ou K-bis) ou copie de la carte d'identification au répertoire des métiers, extrait d’inscription au répertoire des métiers.
- attestations fiscales et sociales de moins de 3 mois
- attestation sur l'honneur, en cas d'emploi de salariés, que le travail sera réalisé avec des salariés employés régulièrement au regard des articles L143-3, L143-5 et L620-3 du code du travail (remise du bulletin de paie, tenue du livre de paie, tenue du registre unique du personnel) et qu’il procède à ses déclarations sociales auprès de l’URSSAF et au règlement des cotisations afférentes.
Il est responsable de l'application des mesures légales et réglementaires d'hygiène relatives à son activité. En conséquence, il conçoit et met en œuvre les moyens de répondre à cette obligation et il rédige, le cas échéant, conformément à la loi n° 93-1418 du 31 décembre 1993, le plan particulier de sécurité et de protection de la santé. Dans ce cas, il s'engage à se conformer aux mesures prises pour la police et l'organisation générale du chantier et, en particulier, aux règles communes prescrites par le coordonnateur en matière de sécurité et de santé s’il y en a.
Il assumera toutes les obligations résultant des législations sociales et fiscales.
L’entreprise est responsable de l’évacuation de ses déchets divers ; s’ils ne sont pas retirés dans le délai imposé par le maître d’œuvre, leur évacuation lui sera facturée.

## Article 6 - DÉPENSES COMMUNES
Il n’y aura pas de compte prorata concernant des prestations ou services pour le déroulement du chantier.
Le maître d’ouvrage prend en charge la consommation d’eau.
Si une consommation anormale est remarquée, il est possible pour le maître d’ouvrage de la facturer à l’entreprise responsable.
Il est possible que des dépenses liées au nettoyage du chantier soient imputées aux entreprises.
Un rapport sera établi par le maître d’œuvre et la facture divisée en parts égales entre tous les lots responsables.

[SIGNATURES]`;

const NATURE_C = {CMI: "La construction d’une maison individuelle", ECM: "Les travaux de rénovation"};
const CHAMPS_C = [["GERANT", "gérant de l'entreprise"], ["ENTREPRISE", "nom de l'entreprise"], ["ENT_ADRESSE", "adresse de l'entreprise"], ["ENT_MAIL", "mail de l'entreprise"],
  ["ENT_TEL", "téléphone de l'entreprise"], ["ENT_SIRET", "SIRET"], ["NATURE", "nature des travaux (CMI / ECM)"], ["CHANTIER", "adresse du chantier"], ["CLIENT", "maître d'ouvrage (nom, adresse, tél., mail)"],
  ["CLIENT_NOM", "nom du maître d'ouvrage"], ["LOT", "nom du lot"], ["OBJET", "objet du marché"], ["HT", "montant HT"], ["TAUX", "taux de TVA"], ["TVA", "montant de TVA"], ["TTC", "montant TTC"],
  ["TTC_LETTRES", "TTC en lettres"], ["DELAI", "délai"], ["DEVIS_NUM", "n° du devis"], ["DEVIS_DATE", "date du devis"], ["ASSUREUR", "assureur décennale"], ["POLICE", "n° de police"],
  ["ASS_DEBUT", "début de l'assurance"], ["ASS_FIN", "fin de l'assurance"], ["PERMIS", "permis de construire"], ["DATE", "date du contrat"]];
const A_COMPLETER = "……………";

/* ---------------- modèles enregistrés (synchronisés avec les données, donc sur tous les appareils) */
function parametresContrats() {
  data.parametres = data.parametres || [];
  let p = data.parametres.find(x => x.id === "contrats");
  if (!p) { p = {id: "contrats", modeles: {}}; data.parametres.push(p); }
  p.modeles = p.modeles || {};
  return p;
}
const modeleContrat = type => parametresContrats().modeles[type === "ECM" ? "ECM" : "CMI"] || MODELE_CONTRAT;

/* ---------------- nombre en toutes lettres (orthographe traditionnelle) */
function enLettres(n) {
  const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
  const D = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
  const cent = (x, fin) => { // 0..999
    const c = Math.floor(x / 100), r = x % 100, out = [];
    if (c) out.push(c > 1 ? U[c] + " cent" + (r === 0 && fin ? "s" : "") : "cent");
    if (r) {
      if (r < 20) out.push(U[r]);
      else {
        const d = Math.floor(r / 10), u = r % 10;
        if (d === 7 || d === 9) out.push(D[d] + (d === 7 && u === 1 ? " et " : "-") + U[10 + u]);
        else out.push(D[d] + (u === 1 && d !== 8 ? " et un" : u ? "-" + U[u] : d === 8 && fin ? "s" : ""));
      }
    }
    return out.join(" ");
  };
  n = Math.floor(n); if (!n) return U[0];
  const parts = [], mi = Math.floor(n / 1e9), m = Math.floor(n / 1e6) % 1000, k = Math.floor(n / 1000) % 1000, r = n % 1000;
  if (mi) parts.push(cent(mi, true) + " milliard" + (mi > 1 ? "s" : ""));
  if (m) parts.push(cent(m, true) + " million" + (m > 1 ? "s" : ""));
  if (k) parts.push(k === 1 ? "mille" : cent(k, false) + " mille");
  if (r) parts.push(cent(r, true));
  return parts.join(" ");
}
function eurosEnLettres(x) {
  const c = Math.round((+x || 0) * 100), e = Math.floor(c / 100), ct = c % 100;
  let t = enLettres(e) + (e >= 1e6 && e % 1e6 === 0 ? " d'euros" : e > 1 ? " euros" : " euro");
  if (ct) t += " et " + enLettres(ct) + (ct > 1 ? " centimes" : " centime");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* ---------------- données d'un contrat */
function champsContrat(a, o, m) {
  const e = ent(m.entreprise_id) || {}, f = ((e.registre || {}).fiche) || {}, dec = e.decennale_contrat || {}, cl = o.client || {}, ch = o.chantier || {}, pm = o.permis || {}, dv = m.devis || {};
  const taux = m.taux_tva ?? TVA_C[o.type] ?? 8.5, ht = m.ht, ttc = m.ttc ?? (ht !== null && ht !== undefined ? Math.round(ht * (1 + taux / 100) * 100) / 100 : null);
  const tva = m.tva ?? (ht !== null && ht !== undefined && ttc !== null ? Math.round((ttc - ht) * 100) / 100 : null);
  const v = x => x === null || x === undefined ? "" : String(x).trim();
  const mt = x => x === null || x === undefined || x === "" ? "" : euros(x, 2);
  return {
    GERANT: v(e.gerant) || v(((f.dirigeants || [])[0] || "").replace(/\s*\(.*$/, "")),
    ENTREPRISE: v(e.nom).toUpperCase(), ENT_ADRESSE: v(e.adresse) || v(f.adresse), ENT_MAIL: v(e.contact_email || e.email), ENT_TEL: v(e.telephone),
    ENT_SIRET: v(e.siret || f.siret), NATURE: NATURE_C[o.type === "ECM" ? "ECM" : "CMI"],
    CHANTIER: [ch.adresse, ch.commune].filter(Boolean).join(", ") + (ch.cadastre ? " (cadastre " + ch.cadastre + ")" : ""),
    CLIENT: [cl.nom, cl.adresse, cl.telephone && cl.telephone !== "0" ? "Tél. " + cl.telephone : "", cl.email].filter(Boolean).join(" – "), CLIENT_NOM: v(cl.nom),
    LOT: libLot(m.lot).toUpperCase(), OBJET: v(m.objet), HT: mt(ht), TAUX: String(taux).replace(".", ","), TVA: mt(tva), TTC: mt(ttc),
    TTC_LETTRES: ttc !== null && ttc !== undefined && ttc !== "" ? eurosEnLettres(ttc) : "", DELAI: v(m.delai), DEVIS_NUM: v(dv.numero), DEVIS_DATE: v(dv.date),
    ASSUREUR: v(dec.assureur), POLICE: v(dec.police), ASS_DEBUT: v(dec.debut), ASS_FIN: v(dec.fin),
    PERMIS: pm.numero ? pm.numero + (pm.date ? " du " + pm.date : "") : "", DATE: fr(o.date_contrat) || fr(aujourdhui())
  };
}
// remplit le modèle ; renvoie le texte et la liste des informations manquantes
function remplirContrat(modele, champs) {
  const manque = new Set();
  const texte = modele.replace(/\{([A-Z_]+)\}/g, (t, k) => {
    if (!(k in champs)) return t;
    if (!champs[k]) { if (k !== "OBJET") manque.add(k); return k === "OBJET" ? "" : A_COMPLETER; }
    return champs[k];
  }).replace(/\n{3,}/g, "\n\n");
  return {texte, manque: [...manque].map(k => (CHAMPS_C.find(c => c[0] === k) || [k, k])[1])};
}
const texteContrat = (a, o, m) => m.contrat_texte || remplirContrat(modeleContrat(o.type), champsContrat(a, o, m)).texte;

/* ---------------- fabrication du Word */
function runsContrat(ligne, base = {}) {
  const X = D(), out = [];
  // **gras** et __souligné__
  for (const morceau of ligne.split(/(\*\*[^*]+\*\*|__[^_]+__)/).filter(s => s !== "")) {
    const gras = /^\*\*.*\*\*$/.test(morceau), sou = /^__.*__$/.test(morceau);
    const t = gras || sou ? morceau.slice(2, -2) : morceau;
    out.push(new X.TextRun(Object.assign({text: t, font: "Calibri", size: 24}, base, gras ? {bold: true} : {}, sou ? {underline: {}} : {})));
  }
  return out;
}
function docContrat(texte, titreBas) {
  const X = D(), enf = [], DROITE = 9600;
  for (const brut of texte.split("\n")) {
    const l = brut.replace(/\s+$/, "");
    if (!l.trim()) { enf.push(new X.Paragraph({children: [], spacing: {after: 60}})); continue; }
    if (l.trim() === "[SIGNATURES]") {
      const cadre = (titre, sous) => new X.TableCell({width: {size: 4800, type: X.WidthType.DXA}, borders: {top: {style: X.BorderStyle.NONE}, bottom: {style: X.BorderStyle.NONE}, left: {style: X.BorderStyle.NONE}, right: {style: X.BorderStyle.NONE}},
        children: [new X.Paragraph({children: runsContrat(titre, {bold: true, underline: {}}), spacing: {after: 120}}),
          new X.Paragraph({children: runsContrat("Fait à ………………………… le ……………………"), spacing: {after: 60}}),
          new X.Paragraph({children: runsContrat(sous, {italics: true, size: 20}), spacing: {after: 1400}})]});
      enf.push(new X.Paragraph({children: [], spacing: {before: 300}}));
      enf.push(new X.Table({width: {size: DROITE, type: X.WidthType.DXA}, borders: X.TableBorders ? X.TableBorders.NONE : undefined,
        rows: [new X.TableRow({cantSplit: true, children: [cadre("Le Maître d'ouvrage", "(Nom et signature)"), cadre("Pour l’entreprise", "(Signature et cachet de l'entreprise)")]})]}));
      continue;
    }
    if (/^#\s/.test(l)) { enf.push(new X.Paragraph({alignment: X.AlignmentType.CENTER, spacing: {after: 240}, children: runsContrat(l.replace(/^#\s*/, ""), {bold: true, size: 36})})); continue; }
    if (/^##\s/.test(l)) { enf.push(new X.Paragraph({spacing: {before: 240, after: 100}, keepNext: true, children: runsContrat(l.replace(/^##\s*/, ""), {bold: true, underline: {}})})); continue; }
    if (l.includes(">>")) {
      const [g, d] = l.split(">>");
      enf.push(new X.Paragraph({tabStops: [{type: X.TabStopType.RIGHT, position: DROITE, leader: "dot"}], spacing: {after: 60},
        children: [...runsContrat(g.trim() + " "), new X.TextRun({text: "\t", font: "Calibri", size: 24}), ...runsContrat(" " + d.trim())]}));
      continue;
    }
    enf.push(new X.Paragraph({alignment: X.AlignmentType.JUSTIFIED, spacing: {after: 60}, children: runsContrat(l)}));
  }
  return new X.Document({styles: {default: {document: {run: {font: "Calibri", size: 24}}}},
    sections: [{properties: {page: {margin: {top: 1418, bottom: 1134, left: 1418, right: 1418}}},
      footers: {default: new X.Footer({children: [new X.Paragraph({alignment: X.AlignmentType.CENTER, children: [new X.TextRun({children: [titreBas ? titreBas + " · Page " : "Page ", X.PageNumber.CURRENT, " sur ", X.PageNumber.TOTAL_PAGES], size: 16, color: "8B96A5", font: "Calibri"})]})]})},
      children: enf}]});
}
const nomContrat = (o, m) => `Contrat - ${libLot(m.lot)} - ${nomEnt(m.entreprise_id)}`;
// fabrique le Word d'un marché : téléchargé, et rangé dans OneDrive si connecté
async function fabriquerContrat(a, o, m, telechargerAussi = true) {
  const blob = await D().Packer.toBlob(docContrat(texteContrat(a, o, m), `${o.nom} · ${libLot(m.lot)}`));
  const nom = nomFichierDA(nomContrat(o, m)) + ".docx";
  if (telechargerAussi) telecharger(blob, nom);
  m.fichiers = m.fichiers || {};
  if (compte && navigator.onLine) {
    try {
      const f = new File([blob], nom, {type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
      m.fichiers.docx = await deposerDA(f, `Contrats/${nomFichierDA(o.nom)}/${libLot(m.lot)} - ${nomEnt(m.entreprise_id)}`, nomContrat(o, m));
    } catch (e) { console.warn(e); toast("Contrat téléchargé, mais pas rangé dans OneDrive : " + e.message, 6000); }
  }
  if (["a_preparer", "a_verifier"].includes(m.etat)) { m.etat = "pret"; (m.dates = m.dates || {}).pret = aujourdhui(); }
  m.contrat_le = aujourdhui();
  enregistrer(o);
}

/* ---------------- fenêtres */
function feuilleContrat(a, o, m) {
  const modele = remplirContrat(modeleContrat(o.type), champsContrat(a, o, m)), perso = !!m.contrat_texte;
  ouvrirFeuille(`<h3 style="margin-top:0">Contrat — ${esc(libLot(m.lot))} — ${esc(nomEnt(m.entreprise_id))}</h3>
    ${modele.manque.length ? `<div class="info" style="background:#fff4e0">À compléter (laissé en pointillés) : <b>${esc(modele.manque.join(", "))}</b>.
      <div class="sous">Complétez la <a href="#/entreprise/${m.entreprise_id}">fiche de l'entreprise</a> (gérant, SIRET, décennale) ou le marché (crayon), puis rouvrez ce contrat — ou écrivez-le directement ci-dessous.</div></div>` : ""}
    ${perso ? `<div class="info">Ce contrat a été modifié à la main : il ne suit plus les changements de montants ou de fiche. « Repartir du modèle » le recalcule.</div>` : ""}
    <label>Texte du contrat (modifiable pour ce contrat seulement)</label>
    <textarea id="ctTexte" style="min-height:420px;font-family:Consolas,'Courier New',monospace;font-size:13px;line-height:19px">${esc(texteContrat(a, o, m))}</textarea>
    <div class="sous"># titre · ## article · **gras** · __souligné__ · « libellé >> montant » = pointillés · [SIGNATURES] = cadre des signatures</div>
    <div class="btns"><button class="btn" id="ctWord">Fabriquer le Word</button><button class="btn sec" id="ctGarde">Enregistrer sans fabriquer</button>
      ${perso ? `<button class="btn sec" id="ctModele">Repartir du modèle</button>` : ""}<button class="btn sec" id="ctAn">Annuler</button></div>`, true);
  const lire = () => { const t = $("#ctTexte").value.replace(/\r/g, ""); m.contrat_texte = t.trim() === modele.texte.trim() ? "" : t; };
  lier("#ctAn", () => fermerFeuille());
  lier("#ctGarde", () => { lire(); enregistrer(o); fermerFeuille(); toast("Contrat enregistré"); });
  lier("#ctModele", () => { if (!confirm("Effacer les modifications faites à la main sur ce contrat ?")) return; m.contrat_texte = ""; enregistrer(o); feuilleContrat(a, o, m); });
  lier("#ctWord", async () => {
    lire(); const b = $("#ctWord"); b.disabled = true; b.textContent = "Fabrication…";
    try { await fabriquerContrat(a, o, m); fermerFeuille(); toast("Contrat fabriqué" + (m.fichiers && m.fichiers.docx ? " et rangé dans OneDrive" : ""), 4000); }
    catch (e) { console.error(e); alert("Fabrication du contrat impossible : " + e.message); b.disabled = false; b.textContent = "Fabriquer le Word"; }
  });
}
function feuilleModeleContrat(o) {
  const type = o.type === "ECM" ? "ECM" : "CMI", p = parametresContrats(), perso = !!p.modeles[type];
  ouvrirFeuille(`<h3 style="margin-top:0">Modèle de contrat ${type} ${type === "ECM" ? "(rénovation · 2,1 %)" : "(maison individuelle · 8,5 %)"}</h3>
    <div class="sous">Ce modèle sert à tous les contrats ${type} de toutes les affaires. Les contrats déjà modifiés à la main ne changent pas.</div>
    <textarea id="mcTexte" style="min-height:420px;font-family:Consolas,'Courier New',monospace;font-size:13px;line-height:19px">${esc(modeleContrat(type))}</textarea>
    <details class="archive"><summary>Champs disponibles et mise en forme</summary><div class="pad">
      ${CHAMPS_C.map(([k, lib]) => `<div><code>{${k}}</code> : ${esc(lib)}</div>`).join("")}
      <p class="sous"># titre · ## article · **gras** · __souligné__ · « libellé >> {TTC} » = pointillés puis valeur à droite · [SIGNATURES] = cadre des signatures</p></div></details>
    <div class="btns"><button class="btn" id="mcOk">Enregistrer le modèle</button>${perso ? `<button class="btn sec" id="mcOrig">Revenir au modèle d'origine</button>` : ""}<button class="btn sec" id="mcAn">Annuler</button></div>`, true);
  lier("#mcAn", () => fermerFeuille());
  lier("#mcOk", () => { const t = $("#mcTexte").value.replace(/\r/g, ""); p.modeles[type] = t.trim() === MODELE_CONTRAT.trim() ? "" : t; enregistrer(p); fermerFeuille(); toast("Modèle " + type + " enregistré"); });
  lier("#mcOrig", () => { if (!confirm("Revenir au modèle d'origine ? Vos modifications du modèle " + type + " seront perdues.")) return; p.modeles[type] = ""; enregistrer(p); feuilleModeleContrat(o); });
}
async function fabriquerTousContrats(a, o) {
  const ms = o.marches.filter(m => !(m.fichiers || {}).docx && !(m.fichiers || {}).pdf);
  const cibles = ms.length ? ms : (confirm("Tous les marchés ont déjà un contrat. Les refaire tous ?") ? o.marches : []);
  if (!cibles.length) return;
  const manques = cibles.map(m => [m, remplirContrat(modeleContrat(o.type), champsContrat(a, o, m)).manque]).filter(x => x[1].length && !x[0].contrat_texte);
  if (manques.length && !confirm(`Informations manquantes (laissées en pointillés) :\n\n${manques.map(([m, l]) => `- ${libLot(m.lot)} (${nomEnt(m.entreprise_id)}) : ${l.join(", ")}`).join("\n")}\n\nFabriquer quand même ?`)) return;
  let n = 0;
  for (const m of cibles) { toast(`Contrat ${++n}/${cibles.length} : ${libLot(m.lot)}…`, 60000); try { await fabriquerContrat(a, o, m, !compte); } catch (e) { console.error(e); alert(`Contrat ${libLot(m.lot)} impossible : ${e.message}`); } }
  toast(`${n} contrat(s) fabriqué(s)`, 4000); vueACT();
}
