// Moteur AVPS : reprise des règles de calcul du logiciel DQE SERVIBAT (moteur.py)
// + lot Démolition pour les dossiers de rénovation.
"use strict";
const AVPS = (() => {
  const LOTS = {
    "00": "DÉMOLITION (rénovation)",
    "01": "TERRASSEMENTS GÉNÉRAUX", "02": "TRAITEMENT ANTI-TERMITE", "03": "GROS-ŒUVRE - MAÇONNERIE", "04": "PLÂTRERIE",
    "05": "CHARPENTE ET OSSATURE BOIS", "06": "COUVERTURE - ZINGUERIE", "07": "CLOISONS ET FAUX PLAFONDS",
    "08": "MENUISERIES INTÉRIEURES", "09": "MENUISERIES EXTÉRIEURES", "10": "ÉLECTRICITÉ COURANTS FAIBLES",
    "11": "PLOMBERIES SANITAIRES", "12": "CARRELAGES REVÊTEMENTS", "13": "PEINTURES", "14": "ÉVACUATION DES EAUX PLUVIALES",
    "15": "ÉTANCHÉITÉ", "16": "VRD-ESPACES EXTÉRIEURS", "17": "PISCINE", "18": "ASSAINISSEMENT / RECUPERATION D'EAU",
    "19": "FOURNITURES", "20": "ETUDES, SUIVI DIVERS"};
  // lignes du lot démolition (rénovation) : code AVPS, libellé, unité, PU, code de la base TOUT TRAVAUX
  const DEMOL = [
    {code: "00.1", titre: "Démolition gros œuvre (forfait de base)", unite: "ft", pu: 3000, base: "02.15"},
    {code: "00.2", titre: "Dépose de charpente et couverture", unite: "m²", pu: 15, base: "02.18"},
    {code: "00.3", titre: "Démolition de carrelage au sol ou faïence", unite: "m²", pu: 15, base: "02.9"},
    {code: "00.4", titre: "Dépose de menuiseries existantes", unite: "u", pu: 50, base: "02.2"}];
  const TYPES_SOL = {"Bon sol": 6, "Sol moyen": 8, "Mauvais sol": 20};
  const ASSAINISSEMENTS = ["Fosse septique", "Micro station", "Raccordement tout-à-l'égout", "Aucun"];
  const TYPES_MENUISERIE = {fenetre: "Fenêtre", porte_fenetre: "Porte-fenêtre", jalousie: "Jalousie Security", porte_entree: "Porte d'entrée"};
  const CODES_TAUX = ["20.4", "20.5"];
  const nb = (x, d = 0) => { if (x === null || x === undefined || x === "") return d; const v = parseFloat(String(x).replace(",", ".")); return isNaN(v) ? d : v; };
  const sup = x => Math.ceil(Math.round(+x * 1e6) / 1e6);
  const rad = d => d * Math.PI / 180;

  function projetVide() {
    return {
      methode: "rapide",
      donnees: {
        nb_niveaux: 1, surface_rdc: 0, surface_etages: 0, perimetre_rdc: 0, longueur_maison: 0, largeur_maison: 0,
        lineaire_murs_ext: 0, hauteur_murs: 2.6, nb_angles_murs: 4, surface_terrasse: 0, lineaire_garde_corps: 0,
        nb_logements: 1, surface_carrelage: 0, surface_plafond: 0,
        nb_chambres: 0, nb_sejours: 1, nb_cuisines: 1, nb_wc_indep: 0, sdb: [],
        nb_semelles_isolees: 0, lineaire_semelle_filante: 0, lineaire_longrines: 0, lineaire_voile_elevation: 0,
        lineaire_voile_enterre: 0, nb_poteaux: 0, lineaire_poutres: 0, lineaire_maconnerie_pleine: 0,
        lineaire_cloisons: 0, lineaire_plinthes: 0, menuiseries: [], nb_portes_73: 0, nb_portes_93: 0, nb_portes_coulissantes: 0,
        toit_longueur: 0, toit_largeur: 0, debord_toiture: 0.5, pente_toiture: 15, surface_charpente: 0, surface_toiture: 0,
        perimetre_toiture: 0, lineaire_faitages: 0, nb_angles_toiture: 4},
      rapide: {pieces: {}, surface_brute: 0},
      options: {type_sol: "Sol moyen", assainissement: "Fosse septique", piscine: false, piscine_longueur: 8, piscine_largeur: 4,
        piscine_profondeur: 1.5, chauffe_eau_solaire: true, climatisation: true, nb_clims: 0, surface_cheminement: 0,
        surface_soutenement: 0, taux_moe: 0.10, taux_do: 0.02,
        demol_go: 1, demol_charpente: true, demol_carrelage: true, demol_menuiseries: true},
      lots_actifs: Object.keys(LOTS).filter(l => l !== "00"),
      surcharges: {qte: {}, pu: {}}};
  }
  function completer(p) {
    const b = projetVide();
    p = p || {};
    for (const [k, v] of Object.entries(b)) {
      if (!(k in p)) p[k] = JSON.parse(JSON.stringify(v));
      else if (v && typeof v === "object" && !Array.isArray(v)) for (const [kk, vv] of Object.entries(v)) if (!(kk in p[k])) p[k][kk] = JSON.parse(JSON.stringify(vv));
    }
    return p;
  }

  function toiture4Pentes(longueur, largeur, pente) {
    const A = Math.max(longueur, largeur), B = Math.min(longueur, largeur);
    if (A <= 0 || B <= 0) return [0, 0, 0];
    const t = Math.tan(rad(pente)), demi = B / 2;
    return [A * B / Math.cos(rad(pente)), (A - B) + 4 * Math.sqrt(2 * demi * demi + (demi * t) ** 2), 2 * (A + B)];
  }

  /* ---------------- méthode rapide : plan type */
  const PROF_NUIT = 3.20;
  const PIECES = [["chambre", "Chambre", 10, 3], ["bureau", "Bureau", 9, 0], ["sdb", "Salle de bain", 5, null], ["wc", "WC indépendant", 1.5, 0],
    ["sejour", "Séjour", 35, 1], ["cuisine", "Cuisine", 10, 1], ["cellier", "Cellier", 4, 1], ["buanderie", "Buanderie", 4, 0], ["terrasse", "Terrasse couverte", 0, 1]];
  const NOMS = Object.fromEntries(PIECES.map(p => [p[0], p[1]]));
  const sdbAuto = n => n <= 2 ? 1 : 1 + (n - 2);
  function programme(rapide) {
    const saisi = (rapide || {}).pieces || {}, P = {};
    for (const [cle, , sDef, nDef] of PIECES) {
      const p = saisi[cle] || {};
      const n = ("n" in p) ? p.n : nDef;
      const s = nb(p.s, 0) > 0 ? nb(p.s) : sDef;
      P[cle] = {n, s: cle === "terrasse" ? Math.max(0, s) : Math.max(1, s)};
    }
    const nCh = Math.max(0, Math.trunc(nb(P.chambre.n, 0)));
    P.chambre.n = nCh;
    if (P.sdb.n === null || P.sdb.n === "" || P.sdb.n === "auto") P.sdb.n = nCh ? sdbAuto(nCh) : 1;
    for (const k in P) P[k].n = Math.max(0, Math.trunc(nb(P[k].n, 0)));
    P.terrasse.n = Math.min(1, P.terrasse.n);
    return P;
  }
  function planRapide(rapide) {
    const P = programme(rapide), surfaceBrute = nb((rapide || {}).surface_brute, 0);
    const serie = cle => Array.from({length: P[cle].n}, (_, i) => {
      const nom = {sdb: "SDB", wc: "WC"}[cle] || NOMS[cle];
      return [(P[cle].n > 1 || cle === "chambre" || cle === "sdb") ? `${nom} ${i + 1}` : nom, P[cle].s / PROF_NUIT, cle];
    });
    const secs = [...serie("chambre"), ...serie("bureau")], humides = [...serie("sdb"), ...serie("wc")];
    let nuit = [];
    secs.forEach((e, i) => { nuit.push(e); if (humides.length && (i % 2 === 1 || i === secs.length - 1)) nuit.push(humides.shift()); });
    nuit.push(...humides);
    let humJour = [];
    if (!secs.length && nuit.length) { humJour = nuit.map(([n, w, t]) => [n, w * PROF_NUIT, t]); nuit = []; }
    let bandes = [];
    const totNuit = nuit.reduce((s, e) => s + e[1], 0);
    if (nuit.length && totNuit <= 13) bandes = [nuit];
    else if (nuit.length) {
      const cible = totNuit / 2, a = []; let cum = 0;
      for (const e of nuit) { if (cum + e[1] / 2 <= cible || !a.length) { a.push(e); cum += e[1]; } else break; }
      bandes = nuit.slice(a.length).length ? [a, nuit.slice(a.length)] : [a];
    }
    const sejours = Array.from({length: P.sejour.n}, (_, i) => [P.sejour.n === 1 ? "Séjour" : `Séjour ${i + 1}`, P.sejour.s]);
    const autres = [];
    for (const cle of ["cuisine", "cellier", "buanderie"]) for (let i = 0; i < P[cle].n; i++) autres.push([P[cle].n === 1 ? NOMS[cle] : `${NOMS[cle]} ${i + 1}`, P[cle].s, cle]);
    autres.push(...humJour);
    const Sj = sejours.reduce((s, e) => s + e[1], 0) + autres.reduce((s, e) => s + e[1], 0);
    const pieces = [], vertical = bandes.length === 1 && totNuit < 7 && Sj > 0, uneBande = bandes.length <= 1;
    const poserJour = (x0, y0, Lj, Dj, ext) => {
      let x = x0;
      for (const [nom, s] of sejours) { const w = s / Dj; pieces.push({nom, type: "sejour", x, y: y0, w, h: Dj, ext}); x += w; }
      const Wk = x0 + Lj - x; let yy = y0;
      for (const [nom, s, typ] of autres) { const h = s / Wk; pieces.push({nom, type: typ, x, y: yy, w: Wk, h, ext: "droite"}); yy += h; }
    };
    let L, D;
    if (vertical) {
      D = nuit.reduce((s, [, w]) => s + w * PROF_NUIT, 0) / PROF_NUIT;
      let y = 0;
      nuit.forEach(([nom, w, typ], i) => { pieces.push({nom, type: typ, x: 0, y, w: PROF_NUIT, h: w, ext: (0 < i && i < nuit.length - 1) || nuit.length === 1 ? "gauche" : (i === 0 ? "haut" : "bas")}); y += w; });
      const Lj = Sj / D; poserJour(PROF_NUIT, 0, Lj, D, "bas"); L = PROF_NUIT + Lj;
    } else {
      if (bandes.length === 2) L = (bandes[0].reduce((s, e) => s + e[1], 0) + bandes[1].reduce((s, e) => s + e[1], 0)) / 2;
      else if (bandes.length) L = totNuit;
      else L = Sj ? Math.max(7, Math.sqrt(Sj)) : 7;
      let y = 0;
      const poserBande = (bande, y0, ext) => {
        const prof = bande.reduce((s, [, w]) => s + w, 0) * PROF_NUIT / L; let x = 0;
        for (const [nom, w, typ] of bande) { const larg = w * PROF_NUIT / prof; pieces.push({nom, type: typ, x, y: y0, w: larg, h: prof, ext}); x += larg; }
        return prof;
      };
      if (bandes.length) y += poserBande(bandes[0], 0, "haut");
      if (Sj > 0) { const Dj = Sj / L; poserJour(0, y, L, Dj, uneBande ? "bas" : "gauche"); y += Dj; }
      if (bandes.length > 1) y += poserBande(bandes[1], y, "bas");
      D = y;
    }
    if (!(D > 0)) throw new Error("Programme vide : choisissez au moins une pièce.");
    let S = L * D;
    const tN = P.terrasse.n, tS = P.terrasse.s;
    let k = 1;
    if (surfaceBrute > 1) {
      const cible = !tN ? surfaceBrute : tS > 0 ? Math.max(1, surfaceBrute - tS) : surfaceBrute / 1.2;
      k = Math.sqrt(cible / S);
      for (const p of pieces) for (const c of ["x", "y", "w", "h"]) p[c] *= k;
      L *= k; D *= k; S = L * D;
    }
    const Sterr = !tN ? 0 : (tS > 0 ? tS : 0.2 * S);
    let terrasse, Lo, Do;
    if (uneBande) { terrasse = {x: 0, y: D, w: L, h: Sterr / L}; Lo = L; Do = D + Sterr / L; }
    else { const tw = Sterr / D; terrasse = {x: -tw, y: 0, w: tw, h: D}; Lo = L + tw; Do = D; }
    const ouv = []; let entree = false;
    for (const p of pieces) {
      const t = p.type;
      if (t === "chambre" || t === "bureau") ouv.push(["fenetre", 1.2, 1.2]);
      else if (["sdb", "wc", "cellier", "buanderie"].includes(t)) ouv.push(["jalousie", 0.6, 0.6]);
      else if (t === "sejour") { ouv.push(["porte_fenetre", 1.2, 2.2], ["fenetre", 1.2, 1.2]); if (!entree) { ouv.push(["fenetre", 1.2, 1.2], ["porte_entree", 0.9, 2.15]); entree = true; } }
      else if (t === "cuisine") ouv.push(["fenetre", 1.0, 1.2]);
    }
    if (!entree && pieces.length) ouv.push(["porte_entree", 0.9, 2.15]);
    return {L, D, Lo, Do, pieces, terrasse, S, Sterr, ouv, P};
  }
  function donneesDepuisPlan(pl) {
    const {L, D, Lo, Do, pieces, terrasse: t, P} = pl;
    const Pm = 2 * (L + D), Pt = 2 * (Lo + Do);
    const somPer = pieces.reduce((s, p) => s + 2 * (p.w + p.h), 0);
    const cloisons = Math.max(0, (somPer - Pm) / 2);
    const perTerr = t.w * t.h > 0 ? 2 * (t.w + t.h) - (t.y >= D - 1e-6 ? t.w : t.h) : 0;
    const nFiles = Math.max(0, Math.ceil(Lo / 4) - 1), linFil = Pt + nFiles * Do;
    const g = {};
    for (const [typ, w, h] of pl.ouv) { const k = typ + "|" + w + "|" + h; g[k] = (g[k] || 0) + 1; }
    const menuiseries = Object.entries(g).map(([k, n]) => { const [type, l, h] = k.split("|"); return {type, largeur: +l, hauteur: +h, nombre: n}; });
    const d = projetVide().donnees;
    return Object.assign(d, {
      nb_niveaux: 1, surface_rdc: pl.S + pl.Sterr, perimetre_rdc: Pt, longueur_maison: Math.max(Lo, Do), largeur_maison: Math.min(Lo, Do),
      lineaire_murs_ext: Pm, surface_terrasse: pl.Sterr, surface_plafond: pl.S,
      nb_chambres: P.chambre.n, nb_sejours: P.sejour.n, nb_cuisines: P.cuisine.n, nb_wc_indep: P.wc.n,
      sdb: pieces.filter(p => p.type === "sdb").map(p => ({longueur: p.h, largeur: p.w, etage: false})),
      lineaire_semelle_filante: linFil, lineaire_longrines: linFil, lineaire_voile_elevation: 8, nb_poteaux: Math.ceil(Pt / 5),
      lineaire_poutres: linFil, lineaire_cloisons: cloisons, lineaire_plinthes: somPer + perTerr, menuiseries,
      nb_portes_73: P.chambre.n + P.bureau.n + P.wc.n, nb_portes_93: 1, nb_portes_coulissantes: 1,
      toit_longueur: Lo, toit_largeur: Do});
  }

  /* ---------------- métrés (règles du cahier des charges) */
  function metres(d, opt, renovation) {
    const q = {}, pu = {}, unite = {};
    const niv = Math.max(1, Math.trunc(nb(d.nb_niveaux, 1))), etages = niv - 1;
    const Srdc = nb(d.surface_rdc);
    let Setg = etages ? nb(d.surface_etages) : 0;
    if (etages && !Setg) Setg = Math.max(0, Srdc - nb(d.surface_terrasse)) * etages;
    const P = nb(d.perimetre_rdc), Lm = nb(d.longueur_maison), H = nb(d.hauteur_murs, 2.6) || 2.6;
    const linMext = nb(d.lineaire_murs_ext) || P * niv, Smext = linMext * H, angles = nb(d.nb_angles_murs, 4);
    const nCh = nb(d.nb_chambres), nSej = nb(d.nb_sejours, 1), nCui = nb(d.nb_cuisines, 1), nWc = nb(d.nb_wc_indep);
    const sdbs = d.sdb || [], nSdb = sdbs.length, menus = d.menuiseries || [];
    const somme = (typ, champ) => menus.filter(m => m.type === typ).reduce((t, m) => {
      const n = nb(m.nombre, 1);
      return t + (champ === "surface" ? n * nb(m.largeur, 1.2) * nb(m.hauteur, 1.2) : champ === "largeur" ? n * nb(m.largeur, 1.2) : n);
    }, 0);
    const nbFen = somme("fenetre"), nbPf = somme("porte_fenetre"), nbPe = somme("porte_entree");
    let nbJal = somme("jalousie");
    const Sfen = somme("fenetre", "surface"), Spf = somme("porte_fenetre", "surface");
    let Sjal = somme("jalousie", "surface"), linFJ = somme("fenetre", "largeur") + somme("jalousie", "largeur");
    if (!nbJal && nSdb + nWc > 0) { nbJal = nSdb + nWc; Sjal = 0.36 * nbJal; linFJ += 0.6 * nbJal; }
    const nbMext = nbFen + nbPf + nbJal + nbPe;
    const deb = nb(d.debord_toiture, 0.5), pente = nb(d.pente_toiture, 15) || 15;
    const tl = nb(d.toit_longueur) || Lm, tL = nb(d.toit_largeur) || nb(d.largeur_maison);
    const A = tl + 2 * deb, B = tL + 2 * deb;
    const [sAuto, accAuto, perAuto] = toiture4Pentes(A, B, pente);
    const Scharp = nb(d.surface_charpente) || (tl && tL ? A * B : 0);
    const Stole = nb(d.surface_toiture) || (Scharp ? Scharp / Math.cos(rad(pente)) : sAuto);
    const rive = nb(d.perimetre_toiture) || perAuto, acc = nb(d.lineaire_faitages) || accAuto, anglesToit = nb(d.nb_angles_toiture, 4);

    q["01.1.1.1"] = 1; unite["01.1.1.1"] = "ft"; pu["01.1.1.1"] = Srdc <= 150 ? 1500 : 3000;
    q["01.1.1.2"] = 1; unite["01.1.1.2"] = "ft"; pu["01.1.1.2"] = 750;
    q["02.1"] = Srdc ? Srdc + P + 4 : 0;
    const nbSem = nb(d.nb_semelles_isolees), linFil = nb(d.lineaire_semelle_filante), linLon = nb(d.lineaire_longrines);
    const linVe = nb(d.lineaire_voile_elevation), linVent = nb(d.lineaire_voile_enterre), linPlein = nb(d.lineaire_maconnerie_pleine);
    Object.assign(q, {"03.1.1": 1, "03.1.2": 1, "03.1.3.1": 5 + 2 * etages, "03.1.4": 1, "03.1.5": 1, "03.1.6": TYPES_SOL[opt.type_sol] ?? 8,
      "03.1.7": nbSem * 0.30 + linFil * 0.35, "03.1.8": nbSem * 0.0225 + linFil * 0.15, "03.1.9": linLon * 0.06,
      "03.1.10": Srdc * 0.30, "03.1.11": Srdc * 0.15, "03.1.12": linVe * 2.6 * 0.15, "03.1.13": linVent * 2.5 * 0.15,
      "03.1.14": nb(d.nb_poteaux) * 0.15 * 0.25 * 2.5, "03.1.15": nb(d.lineaire_poutres) * 0.06,
      "03.1.16": linFJ * 0.03 + 2 * nbMext * 0.15 * 0.15 * 2.5, "03.1.17": Setg * 0.15,
      "03.1.18": Math.max(0, Smext - linVe * 2.6), "03.1.19": linPlein * 2.5, "03.1.20": Smext, "03.1.21": linFJ, "03.1.22": etages});
    const Sep = q["03.1.20"] + 2 * q["03.1.19"];
    q["04.1.1"] = Sep; q["04.1.2"] = 2.5 * angles;
    Object.assign(q, {"05.1": Scharp, "05.2": Scharp, "05.3": rive, "05.4": rive, "05.5": 1, "06.1.1.1": Stole, "06.1.1.2": acc, "06.1.2": 1});
    const Scl = nb(d.lineaire_cloisons) * 2.5;
    const Splaf = nb(d.surface_plafond) || (etages ? Setg / etages : Srdc - nb(d.surface_terrasse));
    Object.assign(q, {"07.1.1": Scl, "07.2.1": Splaf, "07.2.2": nb(d.surface_terrasse) + 0.5 * rive, "07.2.3": Math.max(1, nb(d.nb_logements, 1)), "07.3": 2.5, "07.4": 1});
    const n73 = nb(d.nb_portes_73), n93 = nb(d.nb_portes_93), nco = nb(d.nb_portes_coulissantes);
    Object.assign(q, {"08.1.1": n73, "08.1.2": n93, "08.2": nco, "09.1.1": Sfen, "09.1.2": Spf, "09.2.1": Sjal, "09.2.2": nbPe,
      "09.3.1": etages ? nb(d.lineaire_garde_corps) : 0, "09.4": 1, "09.5.1": nbMext});
    for (const c of ["10.1", "10.2", "10.4", "10.5", "10.7", "10.9", "10.11", "10.12", "10.13", "10.14", "10.16"]) q[c] = 1;
    q["10.3"] = 3 * nCh + 5 * nSej + 5 * nCui + 3; q["10.6"] = 3; q["10.8"] = nCh + 2 * nSej + nCui + nWc + nSdb; q["10.10"] = 4; q["10.15"] = 30;
    q["10.17"] = opt.climatisation !== false ? (nb(opt.nb_clims) || nCh) : 0;
    Object.assign(q, {"11.1": nSdb, "11.2": nSdb, "11.3": nSdb, "11.4": nSdb + nWc, "11.5": nCui, "11.6.1": 15 * nSdb + 10 * nCui, "11.6.2": 2 * Lm, "11.6.3": 1,
      "11.7.1": sdbs.reduce((s, x) => s + nb(x.longueur) + 3, 0), "11.7.2": sdbs.reduce((s, x) => s + nb(x.longueur) + 2, 0), "11.8": nSdb + nCui});
    for (const c of ["11.9", "11.10", "11.11", "11.13", "11.14"]) q[c] = 1;
    const cesi = opt.chauffe_eau_solaire !== false ? 1 : 0; q["11.12"] = cesi; q["11.15"] = cesi;
    const Scarr = nb(d.surface_carrelage) || (Srdc + Setg);
    const faience = sdbs.reduce((s, x) => s + 2 * (nb(x.longueur) + nb(x.largeur)), 0) * 2;
    const plinthes = nb(d.lineaire_plinthes) || (linMext + 2 * nb(d.lineaire_cloisons));
    const etanch = sdbs.reduce((s, x) => s + (x.etage ? nb(x.longueur) * nb(x.largeur) : 5), 0);
    Object.assign(q, {"12.1": Scarr, "12.2": faience, "12.3": plinthes, "12.4": etanch, "12.5": 1,
      "13.1": Sep + Scl * 2, "13.2": Sep + Scl * 2 + Splaf + (etages ? Setg : 0), "13.3": n73 + n93 + nco, "13.4": q["03.1.20"], "13.5": P * 0.5, "13.6": rive * 0.6,
      "14.1": rive, "14.2": 3 * anglesToit, "15.1": linVent * 2.5,
      "16.1.1.1.1": P ? P + 20 : 0, "16.1.1.2.1": P ? P + 20 : 0, "16.1.2.1.1": 30, "16.1.3.1.1": 30, "16.1.4.1.1": 30, "16.1.4.2.1": 30, "16.2.1": 0,
      "16.3.1.1.1.1": anglesToit + 2, "16.3.2.1": anglesToit + 2, "16.3.2.2": 3, "16.4.1": nb(opt.surface_cheminement), "16.5.1": nb(opt.surface_soutenement)});
    if (opt.piscine) {
      const Lp = nb(opt.piscine_longueur), lp = nb(opt.piscine_largeur), pp = nb(opt.piscine_profondeur);
      const lin = 2 * Lp + 3 * lp, Sd = Lp * lp, Sv = (2 * Lp + 2 * lp) * pp;
      Object.assign(q, {"17.1.1.1": 1, "17.1.1.2": 1, "17.1.1.3.1": 2, "17.1.1.4": 1, "17.1.1.5": 1, "17.1.1.6": 6, "17.1.1.7": lin * 0.3, "17.1.1.8": lin * 0.15,
        "17.1.1.9": lin * 0.045, "17.1.1.10": Sd * 0.3, "17.1.1.11": Sd * 0.15, "17.1.1.12": Sv * 0.2, "17.1.1.13": Sd + Sv, "17.2": Sd + Sv, "17.3": 1, "17.4": 2 * (Lp + lp)});
    }
    const ass = opt.assainissement || "Fosse septique";
    if (ass !== "Aucun") Object.assign(q, {"18.1": ass === "Fosse septique" ? 1 : 0, "18.2": ass === "Micro station" ? 1 : 0, "18.3": ass.startsWith("Raccordement") ? 1 : 0, "18.4": 3, "18.5": 1});
    Object.assign(q, {"19.1.1": Scarr * 1.05, "19.1.2": faience * 1.05, "19.1.3": plinthes * 1.05, "19.1.4": 1, "19.2.1": nSdb, "19.2.2": nSdb + nWc, "19.2.3": nSdb, "19.2.4": nCui,
      "20.1": Srdc + Setg, "20.2.1": 1, "20.3": 1, "20.4": nb(opt.taux_moe, 0.1), "20.5": nb(opt.taux_do, 0)});
    // lot démolition (rénovation) : seulement si le lot correspondant est coché
    if (renovation) {
      q["00.1"] = nb(opt.demol_go, 1);
      q["00.2"] = opt.demol_charpente !== false ? Scharp : 0;
      q["00.3"] = opt.demol_carrelage !== false ? Scarr : 0;
      q["00.4"] = opt.demol_menuiseries !== false ? nbMext + n73 + n93 + nco : 0;
    }
    const infos = {S_hab: (Srdc - nb(d.surface_terrasse)) + Setg, S_tot: Srdc + Setg, S_mext: Smext, S_charp: Scharp, S_tole: Stole, rive, acc, nbMext, nSdb};
    return {q, pu, unite, infos};
  }

  /* ---------------- calcul complet */
  function catalogue(renovation) {
    const cat = [];
    if (renovation) { cat.push({code: "00", titre: LOTS["00"], type: "titre"}); for (const l of DEMOL) cat.push(Object.assign({type: "ligne"}, l)); }
    return cat.concat(window.CAT_AVPS);
  }
  // lot démolition : dépend des lots cochés (gros œuvre, charpente/couverture, carrelage, menuiseries)
  function demolActif(code, actifs) {
    return {"00.1": ["03"], "00.2": ["05", "06"], "00.3": ["12"], "00.4": ["08", "09"]}[code].some(l => actifs.has(l));
  }
  function calculer(projet, renovation, prixPerso = {}) {
    projet = completer(projet);
    const opt = projet.options;
    let donnees = projet.donnees, plan = null;
    if (projet.methode === "rapide") { plan = planRapide(projet.rapide); donnees = donneesDepuisPlan(plan); }
    const {q, pu: puR, unite: uR, infos} = metres(donnees, opt, renovation);
    const actifs = new Set(projet.lots_actifs || Object.keys(LOTS));
    if (renovation) actifs.add("00"); else actifs.delete("00");
    const sq = projet.surcharges.qte, sp = projet.surcharges.pu;
    const lignes = [];
    for (const it of catalogue(renovation)) {
      const lot = it.code.split(".")[0];
      if (!actifs.has(lot)) continue;
      const L = Object.assign({}, it, {lot, niveau: it.code.split(".").length - 1});
      if (it.type === "ligne") {
        const taux = CODES_TAUX.includes(it.code);
        let brut = q[it.code] || 0;
        if (lot === "00" && !demolActif(it.code, actifs)) brut = 0;
        let qte = taux ? brut : sup(brut);
        let p = puR[it.code] ?? prixPerso[it.code] ?? it.pu ?? 0;
        L.unite = uR[it.code] || it.unite || "";
        L.modif_q = it.code in sq; L.modif_pu = it.code in sp;
        if (L.modif_q) qte = taux ? nb(sq[it.code]) : sup(nb(sq[it.code]));
        if (L.modif_pu) p = nb(sp[it.code]);
        L.qte = qte; L.pu = taux ? p : sup(p); L.qte_calc = brut;
      }
      lignes.push(L);
    }
    let travaux = 0;
    for (const L of lignes) if (L.type === "ligne" && !CODES_TAUX.includes(L.code)) { L.montant = sup(L.qte * L.pu); if (L.lot !== "20") travaux += L.montant; }
    for (const L of lignes) if (L.type === "ligne" && CODES_TAUX.includes(L.code)) { if (!L.modif_pu) L.pu = travaux; L.montant = sup(L.qte * L.pu); }
    const tva = renovation ? 0.021 : 0.085;
    const lots = {};
    for (const L of lignes) if (L.type === "ligne") lots[L.lot] = (lots[L.lot] || 0) + L.montant;
    const tot = {lots: {}, ht: 0, tva: 0, taux_tva: tva};
    for (const lot of Object.keys(LOTS)) if (actifs.has(lot) && lots[lot] > 0) {
      const ht = lots[lot], t = sup(ht * tva); tot.lots[lot] = {ht, tva: t, ttc: ht + t}; tot.ht += ht; tot.tva += t;
    }
    tot.ttc = tot.ht + tot.tva;
    const sref = infos.S_tot || infos.S_hab || 0;
    tot.ht_m2 = sref ? sup(tot.ht / sref) : 0; tot.ttc_m2 = sref ? sup(tot.ttc / sref) : 0;
    infos.plan = plan; infos.donnees = donnees; infos.sref = sref;
    return {lignes, totaux: tot, infos};
  }
  function nonNulles(lignes) {
    const garde = new Set(lignes.filter(L => L.type === "ligne" && L.montant > 0 && L.qte > 0).map(L => L.code));
    return lignes.filter(L => L.type === "ligne" ? garde.has(L.code) : [...garde].some(c => c.startsWith(L.code + ".")));
  }
  return {LOTS, DEMOL, TYPES_SOL, ASSAINISSEMENTS, TYPES_MENUISERIE, PIECES, CODES_TAUX, projetVide, completer, calculer, nonNulles, planRapide, programme, nb, sup};
})();
