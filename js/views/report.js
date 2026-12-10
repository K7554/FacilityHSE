/* ============================================================
   views/report.js — Report e statistiche HSE/Facility
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.report = {
  title: "Report e statistiche",
  subtitle: "Analisi trend, indicatori e esportazioni per la direzione",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();

    /* ---------- Indicatori ---------- */
    const anno = U.todayISO().slice(0, 4);
    const infortuniAnno = ds.infortuni.filter(function (i) { return (i.data || "").slice(0, 4) === anno; });
    const giorniPerduti = infortuniAnno.reduce(function (s, i) { return s + (Number(i.giorniPerdita) || 0); }, 0);
    const tassoFrequenza = ds.sedi.reduce(function (s, sede) {
      return s + (Number(sede.occupanti) || 0);
    }, 0);
    const tf = tassoFrequenza > 0 ? (infortuniAnno.length * 1000 / tassoFrequenza) : 0;

    /* ---------- Trend infortuni per mese (12 mesi) ---------- */
    const mesi = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i, 1);
      const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      mesi.push({ key: key, label: U.monthLabel(key), value: 0 });
    }
    ds.infortuni.forEach(function (inf) {
      const k = U.monthKey(inf.data);
      const m = mesi.find(function (x) { return x.key === k; });
      if (m) m.value++;
    });

    /* ---------- Distribuzione rischi ---------- */
    const rischiPerLivello = [0, 0, 0, 0];
    ds.rischi.forEach(function (r) { rischiPerLivello[FHSE.riskLevel(r)]++; });

    /* ---------- Infortuni per sede ---------- */
    const perSede = U.groupCount(ds.infortuni, function (i) {
      const s = ds.sedi.find(function (x) { return x.id === i.sede; });
      return s ? s.nome : "—";
    });

    /* ---------- Costi manutenzioni per anno ---------- */
    const costiPerAnno = U.groupCount(ds.interventi, function (v) { return (v.data || "").slice(0, 4); });

    /* ---------- Costruzione pagina ---------- */
    root.innerHTML =
      '<div class="grid grid-4" style="margin-bottom:16px">' +
        statTile("Infortuni " + anno, U.formatNum(infortuniAnno.length)) +
        statTile("Giorni di perdita", U.formatNum(giorniPerduti)) +
        statTile("Tasso frequenza (‱)", U.formatNum(Math.round(tf * 10) / 10)) +
        statTile("Near-miss totali", U.formatNum(ds.nearmiss.length)) +
      "</div>" +
      '<div class="grid grid-2" style="margin-bottom:16px">' +
        '<div class="card"><div class="card-head"><h3>Trend infortuni (12 mesi)</h3></div>' + ui.lineChart(mesi) + "</div>" +
        '<div class="card"><div class="card-head"><h3>Infortuni per sede</h3></div>' +
          (Object.keys(perSede).length ? ui.barChart(Object.keys(perSede).map(function (k) { return { label: k, value: perSede[k], kind: "danger" }; })) : '<div class="empty-state">Nessun dato</div>') +
        "</div>" +
      "</div>" +
      '<div class="grid grid-2" style="margin-bottom:16px">' +
        '<div class="card"><div class="card-head"><h3>Distribuzione livelli rischio (DVR)</h3></div>' +
          ui.barChart([
            { label: "Critico", value: rischiPerLivello[4], kind: "danger" },
            { label: "Alto", value: rischiPerLivello[3], kind: "warn" },
            { label: "Medio", value: rischiPerLivello[2], kind: "" },
            { label: "Basso", value: rischiPerLivello[1], kind: "ok" }
          ]) + "</div>" +
        '<div class="card"><div class="card-head"><h3>Costi interventi per anno</h3></div>' +
          (Object.keys(costiPerAnno).length ? ui.barChart(Object.keys(costiPerAnno).sort().map(function (k) {
              const tot = ds.interventi.filter(function (v) { return (v.data || "").slice(0, 4) === k; }).reduce(function (s, v) { return s + (Number(v.costo) || 0); }, 0);
              return { label: k, value: Math.round(tot), kind: "purple" };
            })) : '<div class="empty-state">Nessun costo registrato</div>') +
        "</div>" +
      "</div>" +
      '<div class="card"><div class="card-head"><h3>Esportazioni</h3></div>' +
        '<div class="toolbar" style="margin:0">' +
          '<button class="btn" id="exp-infortuni">⬇ Infortuni (CSV)</button>' +
          '<button class="btn" id="exp-rischi">⬇ Registro rischi (CSV)</button>' +
          '<button class="btn" id="exp-manut">⬇ Piano manutenzioni (CSV)</button>' +
          '<button class="btn" id="exp-ademp">⬇ Obblighi di legge (CSV)</button>' +
          '<button class="btn" id="exp-db">⬇ Backup database completo (JSON)</button>' +
          '<button class="btn" id="print-report">🖨 Stampa questa pagina</button>' +
        "</div></div>";

    function statTile(label, value) {
      return '<div class="stat-tile"><div class="st-value">' + value + '</div><div class="st-label">' + U.esc(label) + "</div></div>";
    }

    function exportCSV(name, headers, rows) {
      const csv = [headers].concat(rows).map(function (r) {
        return r.map(function (c) { return '"' + String(c === null || c === undefined ? "" : c).replace(/"/g, '""') + '"'; }).join(";");
      }).join("\r\n");
      U.downloadText(name + "_" + U.todayISO().replace(/-/g, "") + ".csv", "\uFEFF" + csv, "text/csv");
      ui.toast("CSV esportato", "ok");
    }

    root.querySelector("#exp-infortuni").addEventListener("click", function () {
      exportCSV("infortuni",
        ["Data", "Tipologia", "Lavoratore", "Sede", "Descrizione", "Giorni perdita", "Denuncia INAIL", "Azioni"],
        ds.infortuni.map(function (i) {
          const s = ds.sedi.find(function (x) { return x.id === i.sede; });
          return [i.data, i.tipo, i.lavoratore, s ? s.nome : "", i.descrizione, i.giorniPerdita || 0, i.denunciaINAIL || "", i.azioni || ""];
        }));
    });
    root.querySelector("#exp-rischi").addEventListener("click", function () {
      exportCSV("registro_rischi",
        ["Sede", "Processo", "Pericolo", "P", "S", "Livello", "Misure", "Stato"],
        ds.rischi.map(function (r) {
          const s = ds.sedi.find(function (x) { return x.id === r.sede; });
          return [s ? s.nome : "", r.processo, r.pericolo, r.probabilità, r.severità, FHSE.riskLabel(FHSE.riskLevel(r)), r.misure, r.stato];
        }));
    });
    root.querySelector("#exp-manut").addEventListener("click", function () {
      exportCSV("piano_manutenzioni",
        ["Impianto", "Sede", "Descrizione", "Frequenza (gg)", "Ultima esecuzione", "Prossima scadenza", "Responsabile"],
        ds.manutenzioni.map(function (m) {
          const s = ds.sedi.find(function (x) { return x.id === m.sede; });
          return [m.impianto, s ? s.nome : "", m.descrizione, m.frequenzaGiorni || "", m.ultimaEsecuzione || "", m.prossimaScadenza || "", m.responsabile || ""];
        }));
    });
    root.querySelector("#exp-ademp").addEventListener("click", function () {
      exportCSV("obblighi_legge",
        ["Adempimento", "Ambito", "Riferimento normativo", "Periodicità", "Stato", "Ultima esecuzione", "Prossima scadenza", "Responsabile"],
        ds.adempimenti.map(function (a) {
          return [a.titolo, a.categoria, a.riferimentoNormativo, a.periodicità, a.stato, a.ultimaEsecuzione || "", a.prossimaScadenza || "", a.responsabile || ""];
        }));
    });
    root.querySelector("#exp-db").addEventListener("click", function () { FHSE.store.exportBackup(); });
    root.querySelector("#print-report").addEventListener("click", function () { window.print(); });
  }
};