// Exports : DQE (Excel, PDF), descriptif et CCTP (Word), DPGF (Excel), rapport de diagnostic, analyse PLU, dossier DCE (ZIP)
"use strict";
const SOCIETE = {nom: "SERVIBAT CARAÏBES", role: "Maîtrise d'œuvre"};
const PHASES = {avps: "AVPS - Avant-projet sommaire", avp: "AVP - Avant-projet", pro: "PRO-DCE - Projet"};
const NAVY = "FF17283F", BLEU_C = "FFE8EFF9", ORANGE = "FFD9650B", GRIS = "FF647184";
let logoB64 = null;
async function logo() {
  if (logoB64 !== null) return logoB64;
  try { logoB64 = await enBase64(await (await fetch("logo.png")).blob()); } catch (e) { logoB64 = ""; }
  return logoB64;
}
const nomFichier = (a, quoi) => nomDossier(`${quoi} - ${a.nom}`);

/* ======================================================================= lignes communes d'un DQE */
// renvoie [{lot, titre, lignes:[{code, titre, unite, q, pu, montant, loc, metre:[{lib,valeur,texte}]}], ht}]
function blocsDQE(a, phase, R) {
  if (phase === "avps") {
    const L = AVPS.nonNulles(R.lignes), out = [];
    let cur = null;
    for (const x of L) {
      if (x.type === "titre" && x.niveau === 0) { cur = {lot: x.lot, titre: x.titre, lignes: [], ht: (R.totaux.lots[x.lot] || {}).ht || 0}; out.push(cur); continue; }
      if (x.type === "titre") { cur.lignes.push({sous: true, code: x.code, titre: x.titre}); continue; }
      cur.lignes.push({code: x.code, titre: x.titre, unite: x.unite, q: x.qte, pu: x.pu, montant: x.montant});
    }
    return out;
  }
  const tot = totauxDQE(a, phase), L = lignesDQE(a, phase), out = [], nums = renumActive(a, phase) ? numerosDQE(a, phase) : {};
  for (const [lot] of entreesLots(tot)) {
    out.push({lot, titre: BT.lots[lot] || "", ht: tot.lots[lot].ht, lignes: L.filter(x => x.art.lot === lot).map(x => ({code: nums[x.art.code] || x.art.code, code_base: x.art.code, titre: x.art.titre, unite: x.art.unite,
      q: x.q, pu: x.pu, montant: x.montant, loc: x.sel.loc || "", desc: x.art.desc, metre: x.lignes.filter(l => l).map((l, i) => ({lib: l.lib, valeur: l.valeur, repris: l.compte === false, texte: String(x.sel.metre || "").split("\n").filter(t => t.trim())[i] || ""}))}))});
  }
  return out;
}
function totauxPhase(a, phase, R) { return phase === "avps" ? R.totaux : totauxDQE(a, phase); }

/* ======================================================================= Excel */
function enteteFeuille(ws, a, titre, sousTitre, img, cols) {
  ws.pageSetup = {paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: {left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3}};
  ws.headerFooter.oddFooter = `&L&8${SOCIETE.nom} - ${a.nom}&R&8Page &P / &N`;
  if (img !== null) ws.addImage(img, {tl: {col: 0, row: 0}, ext: {width: 180, height: 42}});
  ws.getRow(1).height = 34;
  const t = ws.getCell(1, 3); t.value = titre; t.font = {bold: true, size: 15, color: {argb: NAVY}};
  ws.getCell(2, 3).value = sousTitre; ws.getCell(2, 3).font = {size: 10, color: {argb: GRIS}};
  ws.getCell(3, 3).value = `${a.nom}${a.commune ? " — " + a.commune : ""}`; ws.getCell(3, 3).font = {bold: true, size: 11};
  ws.getCell(4, 3).value = `Maître d'ouvrage : ${a.client.nom || ""}    ·    ${fr(aujourdhui())}    ·    TVA ${estReno(a) ? "2,10 %" : "8,50 %"}`; ws.getCell(4, 3).font = {size: 9.5, color: {argb: GRIS}};
  ws.columns = cols;
}
const bord = {top: {style: "thin", color: {argb: "FFD5DCE5"}}, bottom: {style: "thin", color: {argb: "FFD5DCE5"}}, left: {style: "thin", color: {argb: "FFD5DCE5"}}, right: {style: "thin", color: {argb: "FFD5DCE5"}}};
const fmtE = '#,##0.00 "€"', fmtQ = "#,##0.00";
// écrit les blocs d'un DQE dans une feuille ; prix = false → DPGF (prix à remplir)
function ecrireDQE(ws, blocs, {prix = true, metre = false, tva = 0.085} = {}) {
  let r = 6;
  const tete = ws.getRow(r);
  ["N°", "Désignation", "U", "Quantité", "PU HT", "Montant HT"].forEach((t, i) => { const c = tete.getCell(i + 1); c.value = t; c.font = {bold: true, color: {argb: "FFFFFFFF"}, size: 10}; c.fill = {type: "pattern", pattern: "solid", fgColor: {argb: NAVY}}; c.alignment = {vertical: "middle", horizontal: i >= 3 ? "right" : "left"}; c.border = bord; });
  tete.height = 20; r++;
  const totaux = [];
  for (const b of blocs) {
    const lr = ws.getRow(r); lr.getCell(1).value = b.lot; lr.getCell(2).value = `LOT ${b.lot} — ${b.titre}`;
    for (let i = 1; i <= 6; i++) { const c = lr.getCell(i); c.font = {bold: true, color: {argb: NAVY}, size: 11}; c.fill = {type: "pattern", pattern: "solid", fgColor: {argb: BLEU_C}}; c.border = bord; }
    r++;
    const debut = r;
    for (const x of b.lignes) {
      const row = ws.getRow(r);
      if (x.sous) { row.getCell(1).value = x.code; row.getCell(2).value = x.titre; row.getCell(2).font = {bold: true, size: 9.5}; r++; continue; }
      row.getCell(1).value = x.code; row.getCell(2).value = x.titre + (x.loc ? `\nLocalisation : ${x.loc}` : "");
      row.getCell(2).alignment = {wrapText: true, vertical: "top"};
      row.getCell(3).value = x.unite; row.getCell(4).value = x.q; row.getCell(4).numFmt = fmtQ;
      if (prix) row.getCell(5).value = x.pu; else row.getCell(5).fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FFFFF7E6"}};
      row.getCell(5).numFmt = fmtE;
      row.getCell(6).value = {formula: `ROUND(D${r}*E${r},2)`, result: prix ? x.montant : 0}; row.getCell(6).numFmt = fmtE;
      for (let i = 1; i <= 6; i++) { row.getCell(i).border = bord; if (i !== 2) row.getCell(i).alignment = {vertical: "top", horizontal: i >= 4 ? "right" : "left"}; }
      if (x.loc) row.height = 28;
      r++;
      if (metre && x.metre && x.metre.length) for (const m of x.metre) {
        const mr = ws.getRow(r); mr.getCell(2).value = "    " + m.texte + (m.repris ? "   (repris ligne suivante)" : ""); mr.getCell(4).value = m.valeur; mr.getCell(4).numFmt = fmtQ;
        mr.getCell(2).font = mr.getCell(4).font = {italic: true, size: 9, color: {argb: GRIS}}; r++;
      }
    }
    const st = ws.getRow(r); st.getCell(2).value = `Sous-total HT lot ${b.lot}`; st.getCell(6).value = {formula: `SUM(F${debut}:F${r - 1})`, result: prix ? b.ht : 0};
    st.getCell(6).numFmt = fmtE; st.getCell(2).font = st.getCell(6).font = {bold: true}; st.getCell(6).alignment = {horizontal: "right"};
    totaux.push({lot: b.lot, titre: b.titre, cell: `F${r}`, ht: b.ht}); r += 2;
  }
  return {r, totaux};
}
function ecrireTotaux(ws, r, cellsHT, tva, montant) {
  const lignes = [["TOTAL HT", `SUM(${cellsHT.join(",")})`, montant.ht], [`TVA ${nbFr(tva * 100)} %`, `ROUND(F${r}*${tva},2)`, montant.tva], ["TOTAL TTC", `F${r}+F${r + 1}`, montant.ttc]];
  lignes.forEach(([t, f, v], i) => {
    const row = ws.getRow(r + i); row.getCell(5).value = t; row.getCell(6).value = {formula: f, result: v}; row.getCell(6).numFmt = fmtE;
    row.getCell(5).font = row.getCell(6).font = {bold: true, size: i === 2 ? 12 : 11, color: {argb: i === 2 ? NAVY : "FF1B2433"}}; row.getCell(5).alignment = {horizontal: "right"};
    if (i === 2) { row.getCell(5).fill = row.getCell(6).fill = {type: "pattern", pattern: "solid", fgColor: {argb: BLEU_C}}; }
  });
}
async function classeurDQE(a, phase, R, {metre = false} = {}) {
  const wb = new ExcelJS.Workbook(); wb.creator = SOCIETE.nom;
  const lg = await logo(), img = lg ? wb.addImage({base64: lg, extension: "png"}) : null;
  const tot = totauxPhase(a, phase, R), blocs = blocsDQE(a, phase, R), tva = tot.taux_tva;
  const ws = wb.addWorksheet("DQE", {views: [{state: "frozen", ySplit: 6}]});
  enteteFeuille(ws, a, "DÉCOMPOSITION QUANTITATIVE ESTIMATIVE", PHASES[phase], img, [{width: 11}, {width: 62}, {width: 6}, {width: 11}, {width: 13}, {width: 15}]);
  const {r, totaux} = ecrireDQE(ws, blocs, {metre, tva});
  ecrireTotaux(ws, r, totaux.map(t => t.cell), tva, tot);
  // récapitulatif
  const rc = wb.addWorksheet("Récapitulatif");
  enteteFeuille(rc, a, "RÉCAPITULATIF PAR LOT", PHASES[phase], img, [{width: 8}, {width: 48}, {width: 16}, {width: 14}, {width: 16}]);
  const t = rc.getRow(6); ["Lot", "Désignation", "Montant HT", "TVA", "Montant TTC"].forEach((x, i) => { const c = t.getCell(i + 1); c.value = x; c.font = {bold: true, color: {argb: "FFFFFFFF"}}; c.fill = {type: "pattern", pattern: "solid", fgColor: {argb: NAVY}}; });
  let k = 7;
  for (const x of totaux) {
    const row = rc.getRow(k); row.getCell(1).value = x.lot; row.getCell(2).value = x.titre;
    row.getCell(3).value = {formula: `DQE!${x.cell}`, result: x.ht}; row.getCell(4).value = {formula: `ROUND(C${k}*${tva},2)`}; row.getCell(5).value = {formula: `C${k}+D${k}`};
    for (let i = 3; i <= 5; i++) row.getCell(i).numFmt = fmtE;
    for (let i = 1; i <= 5; i++) row.getCell(i).border = bord;
    k++;
  }
  const tr = rc.getRow(k); tr.getCell(2).value = "TOTAL"; ["C", "D", "E"].forEach((c, i) => { tr.getCell(i + 3).value = {formula: `SUM(${c}7:${c}${k - 1})`}; tr.getCell(i + 3).numFmt = fmtE; });
  for (let i = 1; i <= 5; i++) { tr.getCell(i).font = {bold: true}; tr.getCell(i).fill = {type: "pattern", pattern: "solid", fgColor: {argb: BLEU_C}}; }
  if (phase === "avps" && R.infos.sref) { rc.getCell(k + 2, 2).value = `Surface de référence : ${nbFr(R.infos.sref, 1)} m² — coût HT au m² : ${euros(R.totaux.ht_m2)}`; rc.getCell(k + 2, 2).font = {italic: true, color: {argb: GRIS}}; }
  return wb;
}
const blobXlsx = async wb => new Blob([await wb.xlsx.writeBuffer()], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
async function exporterDQEExcel(a, phase, R) {
  const avecMetre = phase !== "avps" && lignesDQE(a, phase).some(x => x.metre) && confirm("Inclure le détail du métré sous chaque article ?\n(OK = avec métré, Annuler = sans métré)");
  const wb = await classeurDQE(a, phase, R, {metre: avecMetre});
  telecharger(await blobXlsx(wb), nomFichier(a, `DQE ${phase.toUpperCase()}${avecMetre ? " avec metre" : ""}`) + ".xlsx");
}
async function classeurDPGF(a, lot) {
  const wb = new ExcelJS.Workbook(); wb.creator = SOCIETE.nom;
  const lg = await logo(), img = lg ? wb.addImage({base64: lg, extension: "png"}) : null;
  const blocs = blocsDQE(a, "pro").filter(b => b.lot === lot);
  const ws = wb.addWorksheet("DPGF");
  enteteFeuille(ws, a, `DPGF — LOT ${lot} ${BT.lots[lot] || ""}`, "Décomposition du prix global et forfaitaire — prix à compléter par l'entreprise", img, [{width: 11}, {width: 62}, {width: 6}, {width: 11}, {width: 13}, {width: 15}]);
  const {r, totaux} = ecrireDQE(ws, blocs, {prix: false});
  const tva = tauxTVA(a);
  ecrireTotaux(ws, r, totaux.map(t => t.cell), tva, {ht: 0, tva: 0, ttc: 0});
  const e = r + 4;
  ws.getCell(e, 2).value = "Entreprise :"; ws.getCell(e + 1, 2).value = "Date, cachet et signature :"; ws.getCell(e, 2).font = ws.getCell(e + 1, 2).font = {bold: true};
  ws.getCell(e + 3, 2).value = "Les quantités sont données à titre indicatif : l'entreprise les vérifie sous sa responsabilité ; le prix est global et forfaitaire.";
  ws.getCell(e + 3, 2).font = {italic: true, size: 9, color: {argb: GRIS}}; ws.getCell(e + 3, 2).alignment = {wrapText: true};
  return wb;
}
async function exporterEstimatifLots(a, phase) {
  const wb = new ExcelJS.Workbook(), lg = await logo(), img = lg ? wb.addImage({base64: lg, extension: "png"}) : null;
  const tot = totauxDQE(a, phase), ws = wb.addWorksheet("Estimatif");
  enteteFeuille(ws, a, "ESTIMATIF PAR LOT — CONSULTATION", PHASES[phase], img, [{width: 8}, {width: 46}, {width: 16}, {width: 28}, {width: 16}]);
  const t = ws.getRow(6); ["Lot", "Désignation", "Estimation HT", "Entreprise retenue", "Marché HT"].forEach((x, i) => { const c = t.getCell(i + 1); c.value = x; c.font = {bold: true, color: {argb: "FFFFFFFF"}}; c.fill = {type: "pattern", pattern: "solid", fgColor: {argb: NAVY}}; });
  let k = 7;
  for (const [l, v] of entreesLots(tot)) {
    const x = ((a.act || {}).lots || {})[l] || {}, row = ws.getRow(k);
    row.getCell(1).value = l; row.getCell(2).value = BT.lots[l]; row.getCell(3).value = v.ht; row.getCell(4).value = x.entreprise || ""; row.getCell(5).value = x.montant === "" || x.montant === undefined ? null : nb(x.montant);
    row.getCell(3).numFmt = row.getCell(5).numFmt = fmtE; for (let i = 1; i <= 5; i++) row.getCell(i).border = bord; k++;
  }
  const tr = ws.getRow(k); tr.getCell(2).value = "TOTAL HT"; tr.getCell(3).value = {formula: `SUM(C7:C${k - 1})`}; tr.getCell(5).value = {formula: `SUM(E7:E${k - 1})`};
  tr.getCell(3).numFmt = tr.getCell(5).numFmt = fmtE; tr.font = {bold: true};
  telecharger(await blobXlsx(wb), nomFichier(a, "Estimatif par lot") + ".xlsx");
}

/* ======================================================================= PDF du DQE */
async function exporterDQEPdf(a, phase, R) {
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit: "mm", format: "a4"});
  const tot = totauxPhase(a, phase, R), blocs = blocsDQE(a, phase, R);
  const M = 12, L = 186, BAS = 282, T = s => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/→/g, "->").replace(/[  ]/g, " ").replace(/²/g, "2").replace(/³/g, "3").replace(/[^\x00-\xFFŒœ€–—…]/g, "");
  const E = x => T(euros(x, 2));
  let y = 14;
  const lg = await logo();
  if (lg) try { doc.addImage("data:image/png;base64," + lg, "PNG", M, 8, 42, 10); } catch (e) {}
  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(23, 40, 63); doc.text(T("DÉCOMPOSITION QUANTITATIVE ESTIMATIVE"), M + L, 12, {align: "right"});
  doc.setFontSize(9.5); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 113, 132); doc.text(T(`${PHASES[phase]} · ${fr(aujourdhui())}`), M + L, 17, {align: "right"});
  y = 26; doc.setTextColor(27, 36, 51); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(T(a.nom), M, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.text(T(`Maître d'ouvrage : ${a.client.nom || ""}   ·   ${[a.adresse_projet, a.commune].filter(Boolean).join(", ")}`), M, y + 5); y += 11;
  const X = [M, M + 16, M + 124], POS = [[M + 1, "left"], [M + 17, "left"], [M + 125, "left"], [M + 150, "right"], [M + 168, "right"], [M + L - 1, "right"]];
  const tete = () => { doc.setFillColor(23, 40, 63); doc.rect(M, y, L, 6, "F"); doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(8);
    ["N°", "Désignation", "U", "Qté", "PU HT", "Montant HT"].forEach((t, i) => doc.text(T(t), POS[i][0], y + 4.2, {align: POS[i][1]})); y += 7; doc.setTextColor(27, 36, 51); };
  const place = h => { if (y + h > BAS) { doc.addPage(); y = 14; tete(); } };
  tete();
  for (const b of blocs) {
    place(14); doc.setFillColor(232, 239, 249); doc.rect(M, y, L, 6, "F"); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(23, 40, 63);
    doc.text(T(`LOT ${b.lot} — ${b.titre}`), M + 1, y + 4.2); doc.text(E(b.ht), M + L - 1, y + 4.2, {align: "right"}); y += 7; doc.setTextColor(27, 36, 51);
    for (const x of b.lignes) {
      doc.setFontSize(8); doc.setFont("helvetica", x.sous ? "bold" : "normal");
      const ls = doc.splitTextToSize(T(x.titre + (x.loc ? " — " + x.loc : "")), 106), h = ls.length * 3.4 + 1.6;
      place(h); doc.text(T(x.code), M + 1, y + 3); ls.forEach((l, i) => doc.text(l, X[1] + 1, y + 3 + i * 3.4));
      if (!x.sous) { doc.text(T(x.unite), X[2] + 1, y + 3); doc.text(T(nbFr(x.q)), POS[3][0], y + 3, {align: "right"}); doc.text(E(x.pu), POS[4][0], y + 3, {align: "right"}); doc.text(E(x.montant), M + L - 1, y + 3, {align: "right"}); }
      y += h; doc.setDrawColor(227, 232, 239); doc.line(M, y, M + L, y);
    }
    y += 2;
  }
  place(24); y += 3; doc.setFontSize(10);
  [["Total HT", tot.ht], [`TVA ${nbFr(tot.taux_tva * 100)} %`, tot.tva], ["Total TTC", tot.ttc]].forEach(([t, v], i) => {
    doc.setFont("helvetica", "bold"); if (i === 2) { doc.setFillColor(232, 239, 249); doc.rect(M + 110, y - 1, L - 110, 7, "F"); }
    doc.text(T(t), M + 150, y + 4, {align: "right"}); doc.text(E(v), M + L - 1, y + 4, {align: "right"}); y += 7;
  });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 113, 132); doc.text(T(`${SOCIETE.nom} — ${a.nom}`), M, 291); doc.text(`Page ${i} / ${n}`, M + L, 291, {align: "right"}); }
  telecharger(doc.output("blob"), nomFichier(a, `DQE ${phase.toUpperCase()}`) + ".pdf");
}

/* ======================================================================= Word */
const D = () => window.docx;
const para = (t, o = {}) => new (D().Paragraph)(Object.assign({children: [new (D().TextRun)(Object.assign({text: t, size: 21, font: "Calibri"}, o.run || {}))], spacing: {after: 80}}, o.p || {}));
const titreW = (t, niveau = 1) => new (D().Paragraph)({heading: [D().HeadingLevel.HEADING_1, D().HeadingLevel.HEADING_2, D().HeadingLevel.HEADING_3][niveau - 1],
  children: [new (D().TextRun)({text: t, font: "Calibri", bold: true, size: [30, 25, 22][niveau - 1], color: ["17283F", "1F4E8C", "1B2433"][niveau - 1]})], spacing: {before: niveau === 1 ? 300 : 200, after: 100}});
const textesW = t => String(t || "").split("\n").filter(l => l.trim()).map(l => /^[-•*]\s/.test(l.trim()) ? para(l.trim().replace(/^[-•*]\s*/, ""), {p: {bullet: {level: 0}}}) : para(l.trim(), {p: {alignment: D().AlignmentType.JUSTIFIED}}));
async function pageDeGarde(a, titre, sous, photo) {
  const X = D(), lg = await logo(), out = [];
  if (lg) out.push(new X.Paragraph({children: [new X.ImageRun({type: "png", data: Uint8Array.from(atob(lg), c => c.charCodeAt(0)), transformation: {width: 220, height: 52}})]}));
  out.push(new X.Paragraph({spacing: {before: photo ? 500 : 2200}, children: [new X.TextRun({text: titre, bold: true, size: 44, color: "17283F", font: "Calibri"})]}));
  if (sous) out.push(new X.Paragraph({spacing: {before: 120}, children: [new X.TextRun({text: sous, size: 28, color: "D9650B", font: "Calibri"})]}));
  out.push(new X.Paragraph({spacing: {before: 900}, children: [new X.TextRun({text: a.nom, bold: true, size: 30, font: "Calibri"})]}));
  for (const [k, v] of [["Maître d'ouvrage", a.client.nom], ["Adresse des travaux", [a.adresse_projet, a.commune].filter(Boolean).join(", ")], ["Cadastre", a.cadastre],
    ["Maîtrise d'œuvre", SOCIETE.nom], ["Date", fr(aujourdhui())]].filter(x => x[1]))
    out.push(new X.Paragraph({spacing: {after: 60}, children: [new X.TextRun({text: k + " : ", color: "647184", size: 22, font: "Calibri"}), new X.TextRun({text: v, size: 22, font: "Calibri", bold: true})]}));
  // photo de présentation (rapport photo) : en grand, en bas de la page de garde
  if (photo) try { out.push(new X.Paragraph({alignment: X.AlignmentType.CENTER, spacing: {before: 360}, children: [await imageW(photo.chemin, 620, 400)]})); }
    catch (e) { out.push(para("(photo de présentation non disponible)", {run: {italics: true, size: 18}})); }
  out.push(new X.Paragraph({children: [new X.PageBreak()]}));
  return out;
}
function documentW(a, enfants, titreCourt) {
  const X = D();
  return new X.Document({styles: {default: {document: {run: {font: "Calibri", size: 21}}}},
    sections: [{properties: {page: {margin: {top: 1100, bottom: 1000, left: 1100, right: 1100}}},
      headers: {default: new X.Header({children: [new X.Paragraph({alignment: X.AlignmentType.RIGHT, children: [new X.TextRun({text: `${titreCourt} — ${a.nom}`, size: 16, color: "8B96A5"})]})]})},
      footers: {default: new X.Footer({children: [new X.Paragraph({alignment: X.AlignmentType.RIGHT, children: [new X.TextRun({children: [`${SOCIETE.nom} · Page `, X.PageNumber.CURRENT, " / ", X.PageNumber.TOTAL_PAGES], size: 16, color: "8B96A5"})]})]})},
      children: enfants}]});
}
const blobDocx = doc => D().Packer.toBlob(doc);
// texte des titres de la base (prescriptions du lot) + prescriptions du Word sans article
function prescriptionsLot(lot) {
  const out = [];
  for (const h of (BT.prescriptions || {})[lot] || []) out.push({titre: `${h.num}  ${h.titre}`, texte: h.texte.join("\n"), niv: h.niv});
  for (const t of BT.articles.filter(x => x.type === "titre" && x.code.split(".")[0] === lot && x.code !== lot && x.desc)) out.push({titre: `${t.code}  ${t.titre}`, texte: t.desc, niv: t.code.split(".").length});
  return out;
}
function articlesW(lignes, {quantites = true} = {}) {
  const out = [];
  for (const x of lignes) {
    if (x.sous) continue;
    out.push(titreW(`${x.code}  ${x.titre}`, 3));
    out.push(...textesW(x.desc || "Descriptif à compléter."));
    const info = [x.loc ? `Localisation : ${x.loc}` : "", quantites ? `Quantité indicative : ${nbFr(x.q)} ${x.unite}` : `Unité : ${x.unite}`].filter(Boolean).join("   ·   ");
    out.push(para(info, {run: {italics: true, color: "647184", size: 19}}));
  }
  return out;
}
async function exporterDescriptif(a, phase) {
  const blocs = blocsDQE(a, phase);
  if (!blocs.length) throw new Error("Aucun article coché");
  const enf = await pageDeGarde(a, "DESCRIPTIF DES TRAVAUX", PHASES[phase]);
  for (const b of blocs) { enf.push(titreW(`LOT ${b.lot} — ${b.titre}`, 1)); enf.push(...articlesW(b.lignes)); }
  telecharger(await blobDocx(documentW(a, enf, "Descriptif " + phase.toUpperCase())), nomFichier(a, `Descriptif ${phase.toUpperCase()}`) + ".docx");
}
async function docCCTP(a, lot, lignes) {
  const enf = await pageDeGarde(a, `CCTP — LOT ${lot}`, `${BT.lots[lot] || ""} — Cahier des clauses techniques particulières`);
  enf.push(titreW("1. Prescriptions générales du lot", 1));
  const pr = prescriptionsLot(lot);
  if (pr.length) for (const p of pr) { enf.push(titreW(p.titre, 2)); enf.push(...textesW(p.texte)); }
  else enf.push(para("Les prescriptions communes à tous les lots (CCTP « Clauses communes ») s'appliquent au présent lot."));
  enf.push(titreW("2. Description des ouvrages", 1));
  enf.push(...articlesW(lignes, {quantites: false}));
  return blobDocx(documentW(a, enf, `CCTP lot ${lot}`));
}
async function docClausesCommunes(a) {
  const enf = await pageDeGarde(a, "CCTP — CLAUSES COMMUNES", "À tous les lots");
  for (const t of BT.articles.filter(x => x.code.split(".")[0] === LOT_CLAUSES && x.code !== LOT_CLAUSES)) { enf.push(titreW(`${t.code}  ${t.titre}`, Math.min(3, t.code.split(".").length))); enf.push(...textesW(t.desc)); }
  for (const h of (BT.prescriptions || {})[LOT_CLAUSES] || []) { enf.push(titreW(h.titre, 2)); enf.push(...textesW(h.texte.join("\n"))); }
  return blobDocx(documentW(a, enf, "CCTP clauses communes"));
}
// image d'une photo OneDrive pour Word (taille maxi en pixels)
async function imageW(chemin, maxL, maxH) {
  const X = D(), b = await lireFichier(chemin), bmp = await createImageBitmap(b), k = Math.min(1, maxL / bmp.width, maxH / bmp.height);
  return new X.ImageRun({type: "jpg", data: new Uint8Array(await b.arrayBuffer()), transformation: {width: Math.round(bmp.width * k), height: Math.round(bmp.height * k)}});
}
// rapport de rénovation : synthèse, diagnostic par poste (comme Dossier AAH), rapport photo (2 photos par pièce, 3 pièces par page)
async function exporterRapportDiagnostic(a) {
  const g = etatDiag(a), X = D();
  const enf = await pageDeGarde(a, "SYNTHÈSE, DIAGNOSTIC ET RAPPORT PHOTO", "Avant-projet — rénovation", g.presentation);
  const bordT = {style: X.BorderStyle.SINGLE, size: 4, color: "C9D1DC"}, bords = {top: bordT, bottom: bordT, left: bordT, right: bordT};
  const cellule = (enfants, {largeur, fond, gras} = {}) => new X.TableCell({borders: bords, width: {size: largeur, type: X.WidthType.DXA}, margins: {top: 60, bottom: 60, left: 90, right: 90},
    shading: fond ? {type: X.ShadingType.CLEAR, color: "auto", fill: fond} : undefined, verticalAlign: X.VerticalAlign.CENTER,
    children: typeof enfants === "string" ? [para(enfants, {run: {bold: !!gras, size: 19}})] : enfants});
  enf.push(titreW("1. Synthèse", 1), ...textesW(g.synthese || "—"));
  enf.push(titreW("2. Diagnostic", 1));
  if (g.diagnostic) enf.push(...textesW(g.diagnostic));
  const L = [2300, 1150, 4300, 1950], lignes = [new X.TableRow({tableHeader: true, children: ["Poste", "État", "Observations", "Photo"].map((t, i) => cellule(t, {largeur: L[i], fond: "17283F", gras: true}))})];
  let rub = "";
  for (const [k, r, lib] of POSTES_DIAG) {
    const d = g.postes[k];
    if (!d.texte && !d.etat && !d.photo) continue;
    if (r !== rub) { rub = r; lignes.push(new X.TableRow({children: [new X.TableCell({borders: bords, columnSpan: 4, shading: {type: X.ShadingType.CLEAR, color: "auto", fill: "E8EFF9"}, children: [para(r, {run: {bold: true, size: 19, color: "17283F"}})]})]})); }
    let ph = [para("—", {p: {alignment: X.AlignmentType.CENTER}})];
    if (d.photo) try { ph = [new X.Paragraph({alignment: X.AlignmentType.CENTER, children: [await imageW(d.photo.chemin, 120, 100)]})]; } catch (e) { ph = [para("(photo non disponible)", {run: {italics: true, size: 16}})]; }
    lignes.push(new X.TableRow({cantSplit: true, children: [cellule(lib, {largeur: L[0], gras: true}), cellule([para(d.etat || "—", {p: {alignment: X.AlignmentType.CENTER}, run: {bold: true, size: 19}})], {largeur: L[1], fond: (COUL_ETAT[d.etat] || "#FFFFFF").slice(1)}),
      cellule(d.texte ? d.texte.split("\n").filter(x => x.trim()).map(x => para(x.trim(), {run: {size: 19}})) : [para("—")], {largeur: L[2]}), cellule(ph, {largeur: L[3]})]}));
  }
  if (lignes.length > 1) enf.push(new X.Table({width: {size: 9700, type: X.WidthType.DXA}, rows: lignes}));
  else enf.push(para("Aucun poste renseigné.", {run: {italics: true}}));
  const pieces = g.pieces.filter(p => p.photo1 || p.photo2);
  if (pieces.length) {
    enf.push(new X.Paragraph({pageBreakBefore: true, children: []}), titreW("3. Rapport photo", 1));
    for (const [n, p] of pieces.entries()) {
      if (n && n % 3 === 0) enf.push(new X.Paragraph({pageBreakBefore: true, children: []}));
      enf.push(new X.Paragraph({keepNext: true, spacing: {before: 120, after: 60}, shading: {type: X.ShadingType.CLEAR, color: "auto", fill: "17283F"}, children: [new X.TextRun({text: (p.titre || "").toUpperCase(), bold: true, color: "FFFFFF", size: 21})]}));
      const cases = [];
      for (const ph of [p.photo1, p.photo2]) {
        let c = [para("")];
        if (ph) try { c = [new X.Paragraph({alignment: X.AlignmentType.CENTER, children: [await imageW(ph.chemin, 300, 215)]})]; } catch (e) { c = [para("(photo non disponible)", {run: {italics: true}})]; }
        cases.push(new X.TableCell({borders: {top: {style: X.BorderStyle.NONE}, bottom: {style: X.BorderStyle.NONE}, left: {style: X.BorderStyle.NONE}, right: {style: X.BorderStyle.NONE}}, width: {size: 4850, type: X.WidthType.DXA}, children: c}));
      }
      enf.push(new X.Table({width: {size: 9700, type: X.WidthType.DXA}, rows: [new X.TableRow({cantSplit: true, children: cases})]}));
    }
  }
  telecharger(await blobDocx(documentW(a, enf, "Diagnostic")), nomFichier(a, "Synthese diagnostic rapport photo") + ".docx");
}
async function exporterAnalysePLU(a) {
  const X = D(), enf = await pageDeGarde(a, "ANALYSE PLU ET PPRN", LIB_AUTO[autorisation(a)]);
  for (const l of String(a.pc.analyse || "").split("\n")) {
    const m = l.match(/^(#{1,4})\s+(.*)$/);
    if (m) enf.push(titreW(m[2].replace(/\*\*/g, ""), Math.min(3, m[1].length)));
    else if (/^\s*\|[\s:-|]+\|\s*$/.test(l)) continue;
    else if (l.trim().startsWith("|")) enf.push(para(l.trim().replace(/^\||\|$/g, "").split("|").map(x => x.trim().replace(/\*\*/g, "")).join("   |   "), {run: {size: 19}}));
    else if (l.trim()) enf.push(...textesW(l.replace(/\*\*/g, "")));
  }
  telecharger(await blobDocx(documentW(a, enf, "Analyse PLU")), nomFichier(a, "Analyse PLU PPRN") + ".docx");
}

/* ======================================================================= dossier DCE (ZIP) */
// pièces du DCE : [{dossier (dans le ZIP), nom, blob, categorie (DossierAdmin), lot (lot DossierAdmin, "" = tous)}]
const lotDA = l => LOT_SC[l] || (BT.lots[l] || l).toUpperCase();
async function piecesDCE(a, etat) {
  const blocs = blocsDQE(a, "pro");
  if (!blocs.length) throw new Error("Le DQE du PRO est vide");
  const out = [], xl = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const enBlob = (buf, type) => buf instanceof Blob ? buf : new Blob([buf], {type});
  etat("DQE…"); out.push({dossier: "", nom: nomFichier(a, "DQE PRO") + ".xlsx", blob: enBlob(await (await classeurDQE(a, "pro")).xlsx.writeBuffer(), xl), categorie: "", lot: "", dqe: true});
  etat("CCTP clauses communes…"); out.push({dossier: "CCTP", nom: "CCTP 00 - Clauses communes.docx", blob: enBlob(await docClausesCommunes(a)), categorie: "CCTP", lot: ""});
  for (const b of blocs) {
    const nom = `${b.lot} - ${nomDossier(b.titre)}`;
    etat(`CCTP et DPGF du lot ${b.lot}…`);
    out.push({dossier: "CCTP", nom: `CCTP ${nom}.docx`, blob: enBlob(await docCCTP(a, b.lot, b.lignes)), categorie: "CCTP", lot: lotDA(b.lot)});
    out.push({dossier: "DPGF", nom: `DPGF ${nom}.xlsx`, blob: enBlob(await (await classeurDPGF(a, b.lot)).xlsx.writeBuffer(), xl), categorie: "DPGF", lot: lotDA(b.lot)});
  }
  const pl = (a.pro || {}).plans || {};
  for (const [l, liste] of Object.entries(pl)) for (const p of liste) {
    etat(`Plans : ${p.nom}…`);
    let blob; try { blob = await lireFichier(p.chemin); } catch (e) { throw new Error(`Plan « ${p.nom} » illisible (réseau ou connexion OneDrive)`); }
    out.push({dossier: "Plans/" + (l === "00" ? "00 - Generaux" : `${l} - ${nomDossier(BT.lots[l] || "")}`), nom: p.nom, blob, categorie: "Plans d'exécution", lot: l === "00" ? "" : lotDA(l)});
  }
  return out;
}
async function exporterDCE(a, versOneDrive, etat, pieces) {
  pieces = pieces || await piecesDCE(a, etat);
  const z = new JSZip(), racine = nomDossier(`DCE - ${a.nom}`), f = z.folder(racine);
  for (const p of pieces) (p.dossier ? p.dossier.split("/").reduce((d, n) => d.folder(n), f) : f).file(p.nom, p.blob);
  etat("Compression…");
  const zip = await z.generateAsync({type: "blob", compression: "DEFLATE"}, m => etat(`Compression ${Math.round(m.percent)} %`));
  telecharger(zip, racine + ".zip");
  if (versOneDrive) { etat("Envoi dans OneDrive…"); await deposer(`${dossierAffaire(a)}/PRO-DCE/${racine} ${aujourdhui()}.zip`, zip, p => etat(`Envoi dans OneDrive ${Math.round(p * 100)} %`)); }
  etat(`Dossier créé : ${racine}.zip${versOneDrive ? " (et copie dans OneDrive)" : ""}`);
}
/* Fin du DCE → consultation (onglet ACT) + fiche de suivi du chantier.
   Les pièces (CCTP, DPGF, plans ; pas le DQE chiffré) sont rangées dans
   <dossier des pièces>/Consultations/<affaire>/Dossier de consultation/<catégorie>/,
   puis la consultation de l'affaire est créée ici (ou mise à jour : lots, estimations, pièces ;
   les entreprises consultées et leurs offres ne sont pas touchées). */
async function envoyerConsultationDA(a, etat, pieces) {
  if (!compte) throw new Error("Connectez-vous à OneDrive pour ranger les pièces de la consultation");
  pieces = pieces || await piecesDCE(a, etat);
  let ch = null, avert = "";
  try { ch = creerChantierSC(a); } catch (e) { avert = e.message; }
  const nomC = nomFichierDA(a.nom), base = `Consultations/${nomC}/Dossier de consultation`, liste = [];
  const aRanger = pieces.filter(p => !p.dqe);
  for (const [i, p] of aRanger.entries()) {
    const rel = `${base}/${nomFichierDA(p.categorie)}/${p.nom}`;
    etat(`Rangement des pièces ${i + 1}/${aRanger.length} : ${p.nom}…`);
    await deposer(`${dossierDA()}/${rel}`, p.blob);
    liste.push({categorie: p.categorie, lot: p.lot, fichier: rel.replace(/\//g, "\\"), nom: p.nom});
  }
  const est = estimationsParLot(a);
  const c = consultationsDe(a)[0] || nouvelleConsultation(a);
  for (const [lot, v] of Object.entries(est)) {
    const x = Math.round(v * 100) / 100, l = c.lots.find(y => y.lot === lot);
    if (l) l.estimation_ht = x; else c.lots.push({lot, entreprises: [], retenue: "", retenues: [], estimation_ht: x});
  }
  c.lots.sort((x, y) => ordreLot(x.lot) - ordreLot(y.lot));
  const parFichier = new Map((c.pieces || []).map(p => [p.fichier, p]));
  for (const p of liste) parFichier.set(p.fichier, p);
  c.pieces = [...parFichier.values()];
  c.suivi_id = a.chantier_id || c.suivi_id || "";
  c.type_contrat = c.type_contrat || (estReno(a) ? "ECM" : "CMI");
  a.pro.consultation_le = aujourdhui();
  a.statuts = a.statuts || {}; if (a.statuts.pro !== "fait") a.statuts.pro = "fait"; if (!a.statuts.act) a.statuts.act = "cours";
  enregistrer(a, c);
  etat(`Consultation prête dans ACT (${liste.length} pièces, ${c.lots.length} lots)${ch ? ` · fiche de suivi « ${ch.nom} »` : ""}.`);
  return {pieces: liste.length, lots: c.lots.length, chantier: ch, avert};
}
