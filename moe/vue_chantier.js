// Maître d'œuvre — suivi de chantier (SuiviChantiers intégré) : relances, interventions, planning, comptes-rendus
"use strict";
/* Les données du suivi de chantier restent celles de SuiviChantiers (chantiers.json dans OneDrive) :
   rien n'est recopié, donc pas de doublon. Les écrans de SuiviChantiers s'affichent ici, sans leur menu. */
const scDonnees = () => { try { return JSON.parse(localStorage.getItem("sc_donnees")) || null; } catch (e) { return null; } };
const chantierDe = a => a && a.chantier_id ? chantiersSC().find(c => c.id === a.chantier_id) || null : null;
const srcSC = hash => racineSC() + "?integre=1" + (hash || "#/");

// relances et interventions d'un chantier, lues dans les données de SuiviChantiers (pour l'accueil)
function resumeSuivi(cid) {
  const d = scDonnees(), j = aujourdhui();
  if (!d || !cid) return null;
  const c = (d.chantiers || []).find(x => x.id === cid);
  if (!c) return null;
  const pts = (d.points || []).filter(p => p.chantier_id === cid && p.etat === "ouvert");
  const dues = pts.filter(p => (p.relance_le && String(p.relance_le).slice(0, 10) <= j) || (p.echeance && String(p.echeance).slice(0, 10) < j));
  const inter = Object.entries(c.affectations || {}).filter(([, x]) => x.debut && x.fin && (+x.avancement || 0) < 100
    && (String(x.fin).slice(0, 10) < j || joursEntre(j, String(x.debut).slice(0, 10)) <= 21));
  return {c, points: pts.length, dues: dues.length, interventions: inter.length};
}

/* ---------------- fenêtre « Chantier » de l'affaire */
function vueChantier() {
  const a = exigerAffaire("chantier", "Chantier");
  if (!a) return;
  const ch = chantierDe(a), page = route[1] || "";
  entete("Chantier — " + a.nom, `<a href="#/">Accueil</a> › ${esc(a.nom)} › Chantier`,
    ch ? `<a class="btn sec" href="${srcSC("#/c/" + ch.id + "/").replace("?integre=1", "")}" target="_blank">${ico("lien")}<span class="txt-l">Grande fenêtre</span></a>` : "");
  if (!ch) {
    const chs = chantiersSC();
    vue(selecteurAffaire("chantier") + `<div class="carte pad"><h3 style="margin-top:0">Suivi de chantier</h3>
      <p>Reliez cette affaire à sa fiche de suivi : notes à faire et relances, entreprises et délais d'intervention, planning, photos, comptes-rendus.</p>
      <div class="grille2"><div><label>Fiche existante</label><select id="selCh"><option value="">—</option>${chs.map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join("")}</select></div><div></div></div>
      <div class="btns"><button class="btn sec" id="lier">Relier</button><button class="btn" id="creerCh">${ico("plus")} Créer la fiche « ${esc(a.nom)} »</button></div>
      ${chs.length || scDonnees() ? "" : `<div class="sous">Aucune donnée de suivi sur cet appareil : la première ouverture la télécharge depuis OneDrive. <a href="#/suivi">Ouvrir le suivi des chantiers</a></div>`}</div>`);
    brancherSelecteur("chantier");
    lier("#lier", () => { const v = $("#selCh").value; if (!v) return toast("Choisissez une fiche"); a.chantier_id = v; enregistrer(a); vueChantier(); });
    lier("#creerCh", () => { try { creerChantierSC(a); toast("Fiche de suivi créée"); vueChantier(); } catch (e) { toast(e.message, 5000); } });
    return;
  }
  majAnnuaireSC();
  vue(selecteurAffaire("chantier") + `<iframe id="cadreSC" class="cadre-sc" title="Suivi du chantier" src="${esc(srcSC("#/c/" + ch.id + "/" + page))}"></iframe>`);
  brancherSelecteur("chantier");
  ajusterCadre();
}
/* ---------------- toutes les relances du jour (tous les chantiers) */
function vueSuivi() {
  entete("Relances et chantiers", `<a href="#/">Accueil</a> › Relances et chantiers`);
  majAnnuaireSC();
  vue(`<iframe id="cadreSC" class="cadre-sc" title="Suivi des chantiers" src="${esc(srcSC("#/"))}"></iframe>`);
  ajusterCadre();
}
function ajusterCadre() {
  const f = $("#cadreSC"); if (!f) return;
  const h = () => { const g = $("#cadreSC"); if (g) g.style.height = Math.max(420, innerHeight - g.getBoundingClientRect().top - 10) + "px"; };
  h(); setTimeout(h, 50);
  window.onresize = h;
}

/* ---------------- annuaire des entreprises transmis à SuiviChantiers (destinataires des relances) */
let _annuaireT = null;
function majAnnuaireSC(plusTard) {
  if (plusTard) { clearTimeout(_annuaireT); _annuaireT = setTimeout(() => majAnnuaireSC(), 3000); return; }
  const d = scDonnees();
  if (!d || !Array.isArray(d.chantiers)) return;   // SuiviChantiers jamais ouvert sur cet appareil
  const liste = (data.entreprises || []).filter(e => e.id && e.nom).map(e => ({id: e.id, societe: e.nom || "", nom: e.contact_nom || "", email: e.contact_email || "",
    telephone: e.telephone || "", categories: [...(e.categories || [])], note: Math.max(0, Math.min(5, +e.note || 0))}))
    .sort((x, y) => x.id.localeCompare(y.id));
  const sig = (paramsDA().mail_signature || "").trim();
  const avant = JSON.stringify([...(d.annuaire_da || [])].sort((x, y) => String(x.id).localeCompare(String(y.id))));
  if (!liste.length || (avant === JSON.stringify(liste) && (d.signature_da || "") === sig)) return;
  d.annuaire_da = liste; d.signature_da = sig; d.annuaire_da_le = horodatage();
  try { localStorage.setItem("sc_donnees", JSON.stringify(d)); localStorage.setItem("sc_a_envoyer", "1"); } catch (e) { console.warn(e); }
}
