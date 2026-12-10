/* ============================================================
   views/dashboard.js — Cruscella di bordo
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.dashboard = {
  title: "Dashboard",
  subtitle: "Panoramica operativa di Facility & HSE",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const soglia = ds.preferenze.sogliaScadenzaGiorni || 60;
    const today = U.todayISO();

    /* ---------- Calcoli KPI ---------- */
    const annoCorrente = today.slice(0, 4);
    const infortuniAnno = ds.infortuni.filter(function (i) { return (i.data || "").slice(0, 4) === annoCorrente; });
    const nearmiss30 = ds.nearmiss.filter(function (n) {
      const d = U.daysUntil(n.data); return d !== null && d >= -30;
    });
    const rischiCritici = ds.rischi.filter(function (r) { return FHSE.riskLevel(r) >= 3; });
    const manutenzioniScadute = ds.manutenzioni.filter(function (m) {
      return m.prossimaScadenza && U.daysUntil(m.prossimaScadenza) < 0;
    });
    const certificazioniInScadenza = ds.certificazioni.filter(function (c) {
      if (!c.scadenza) return false;
      const d = U.daysUntil(c.scadenza);
      return d !== null && d <= soglia;
    });
    const adempimentiDaFare = ds.adempimenti.filter(function (a) {
      return a.stato === "da_pianificare" || a.stato === "scaduto";
    });

    /* ---------- KPI cards ---------- */
    let kpis = '<div class="grid grid-4" style="margin-bottom:16px">';
    const edifici = ds.sedi.filter(function (s) { return s.tipoSede !== "campus"; });
    const campus = ds.sedi.find(function (s) { return s.tipoSede === "campus"; });
    const dipendentiAttivi = (ds.persone || []).filter(function (p) { return p.stato !== "cessato"; }).length;
    kpis += kpiCard("Edifici attivi", edifici.length, "🏢", campus ? ("Campus " + U.formatNum(campus.superficie || 0) + " m² — " + edifici.length + " edifici") : "Nessun edificio registrato", "");
    kpis += kpiCard("Dipendenti attivi", dipendentiAttivi, "👥", "anagrafica personale", dipendentiAttivi ? "" : "warn");
    kpis += kpiCard("Rischi alti/critici", rischiCritici.length, "⚠️", "da DVR (matrice 5×5)", rischiCritici.length ? "danger" : "ok");
    kpis += kpiCard("Infortuni " + annoCorrente, infortuniAnno.length, "🚑", "denunce INAIL da verificare", infortuniAnno.length ? "warn" : "ok");
    kpis += kpiCard("Near-miss (30 gg)", nearmiss30.length, "👁", "quasi incidenti segnalati", nearmiss30.length ? "warn" : "ok");
    kpis += kpiCard("Certificazioni in scadenza", certificazioniInScadenza.length, "📜", "entro " + soglia + " giorni", certificazioniInScadenza.length ? "warn" : "ok");
    kpis += kpiCard("Manutenzioni scadute", manutenzioniScadute.length, "🔧", "interventi(programmati) da eseguire", manutenzioniScadute.length ? "danger" : "ok");
    kpis += kpiCard("Adempimenti da pianificare", adempimentiDaFare.length, "📋", "obblighi di legge", adempimentiDaFare.length ? "warn" : "ok");
    kpis += kpiCard("DPI tracciati", ds.dpi.length, "🦺", "categorizzati per rischio", "");
    kpis += "</div>";

    /* ---------- Trend infortuni 12 mesi ---------- */
    const trend = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i, 1);
      const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      const count = ds.infortuni.filter(function (inf) { return U.monthKey(inf.data) === key; }).length;
      trend.push({ label: U.monthLabel(key), value: count });
    }

    /* ---------- Scadenze imminenti (manutenzioni + certificazioni) ---------- */
    const scadenze = [];
    ds.manutenzioni.forEach(function (m) {
      if (!m.prossimaScadenza) return;
      const d = U.daysUntil(m.prossimaScadenza);
      if (d === null) return;
      scadenze.push({ when: d, tipo: "Manutenzione", titolo: m.impianto || m.descrizione, sede: nomeSede(ds, m.sede), iso: m.prossimaScadenza });
    });
    ds.certificazioni.forEach(function (c) {
      if (!c.scadenza) return;
      const d = U.daysUntil(c.scadenza);
      if (d === null) return;
      scadenze.push({ when: d, tipo: "Certificazione", titolo: c.tipo + " — " + (c.lavoratore || "—"), iso: c.scadenza });
    });
    scadenze.sort(function (a, b) { return a.when - b.when; });
    const topScadenze = scadenze.slice(0, 8);

    /* ---------- Matrice rischi mini ---------- */
    const matrice = FHSE.views.rischi.matriceSintesi(ds.rischi);

    /* ---------- Ultimi near-miss ---------- */
    const ultimiNM = ds.nearmiss.slice(0, 5);

    root.innerHTML =
      '<div class="print-header"><h1>HSE Facility Manager — Dashboard</h1><div class="print-sub">' + U.esc(ds.organizzazione.ragioneSociale || "") + " · " + U.formatDate(today) + "</div></div>" +
      kpis +
      '<div class="grid grid-2-1" style="margin-bottom:16px">' +
        '<div class="card"><div class="card-head"><h3>Andamento infortuni (ultimi 12 mesi)</h3><span class="muted small">denunce registrate</span></div>' +
          ui.lineChart(trend) + "</div>" +
        '<div class="card"><div class="card-head"><h3>Matrice rischi (DVR)</h3><a class="btn btn-sm" href="#/rischi">Apri DVR →</a></div>' + matrice + "</div>" +
      "</div>" +
      '<div class="grid grid-2" style="margin-bottom:16px">' +
        '<div class="card"><div class="card-head"><h3>Scadenze imminenti</h3><span class="muted small">manutenzioni e certificazioni</span></div>' +
          (topScadenze.length ? '<div class="list">' + topScadenze.map(function (s) {
            const kind = s.when < 0 ? "danger" : (s.when <= soglia ? "warn" : "ok");
            return '<div class="list-item"><span class="dot ' + kind + '"></span>' +
              '<div class="li-main"><div class="li-title">' + U.esc(s.tipo) + ": " + U.esc(s.titolo) + "</div>" +
              '<div class="li-sub">' + U.esc(s.sede || "") + "</div></div>" +
              '<div class="li-right">' + ui.scadenzaBadge(s.iso, soglia) + "</div></div>";
          }).join("") + "</div>" : ui.emptyState("✅", "Nessuna scadenza imminente", "")) +
        "</div>" +
        '<div class="card"><div class="card-head"><h3>Ultimi near-miss</h3><a class="btn btn-sm" href="#/infortuni">Registro →</a></div>' +
          (ultimiNM.length ? '<div class="list">' + ultimiNM.map(function (n) {
            return '<div class="list-item"><span class="dot warn"></span>' +
              '<div class="li-main"><div class="li-title">' + U.esc((n.descrizione || "").slice(0, 70)) + "</div>" +
              '<div class="li-sub">' + U.esc(nomeSede(ds, n.sede)) + " · " + U.formatDate(n.data) + "</div></div></div>";
          }).join("") + "</div>" : ui.emptyState("👁", "Nessun near-miss registrato", "")) +
        "</div>" +
      "</div>" +
      '<div class="card"><div class="card-head"><h3>Azioni rapide</h3></div>' +
        '<div class="toolbar" style="margin:0">' +
          '<a class="btn btn-primary" href="#/infortuni">＋ Registra infortunio</a>' +
          '<a class="btn" href="#/infortuni">＋ Registra near-miss</a>' +
          '<a class="btn" href="#/manutenzioni">＋ Pianifica manutenzione</a>' +
          '<a class="btn" href="#/rischi">＋ Nuovo rischio (DVR)</a>' +
          '<a class="btn" href="#/formazione">＋ Nuovo corso/internamento</a>' +
          '<a class="btn" href="#/adempimenti">📋 Obblighi di legge</a>' +
        "</div></div>";

    function kpiCard(label, value, ico, hint, kind) {
      return '<div class="card kpi ' + kind + '">' +
        '<div class="kpi-ico">' + ico + "</div>" +
        '<div class="kpi-label">' + U.esc(label) + "</div>" +
        '<div class="kpi-value">' + U.formatNum(value) + "</div>" +
        '<div class="kpi-hint">' + U.esc(hint) + "</div></div>";
    }
    function nomeSede(ds, id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }
  }
};