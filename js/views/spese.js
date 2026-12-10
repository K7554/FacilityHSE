/* ============================================================
   views/spese.js — Gestione e controllo delle spese
   Registro spese per anno/categoria/fornitore con KPI, grafici,
   collegamento a contratti e manutenzione, export CSV.
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.spese = {
  title: "Spese",
  subtitle: "Controllo dei costi: registro, KPI per anno e categoria, collegamento a contratti",

  CATEGORIE: ["Manutenzioni", "Energia / utenze", "Forniture di consumo", "Pulizie e ambiente", "Assicurazioni", "Formazione", "Smaltimento rifiuti", "Trasporti", "Consulenze", "Altro"],
  STATI: [["da_pagarre", "Da pagare"], ["pagata", "Pagata"], ["contestata", "Contestata"], ["rimborsata", "Rimborsata"]],
  STATO_KIND: { da_pagarre: "warn", pagata: "ok", contestata: "danger", rimborsata: "ok" },

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui, store = FHSE.store;
    const ds = store.getData();
    const annoAttivo = U.todayISO().slice(0, 4);
    const state = { q: FHSE.app.consumeSearch("spese") || "", anno: annoAttivo, categoria: "", stato: "" };
    const canWrite = store.canWrite();

    function nomeContratto(id) {
      const c = ds.contratti.find(function (x) { return x.id === id; });
      return c ? (c.code + " — " + (c.oggetto || "")) : "";
    }
    function annoDi(s) { return (s || "").slice(0, 4); }

    function filtered(opts) {
      opts = opts || {};
      let list = ds.spese;
      if (opts.anno !== false && state.anno !== "tutti") list = list.filter(function (s) { return annoDi(s.data) === state.anno; });
      if (state.categoria) list = list.filter(function (s) { return s.categoria === state.categoria; });
      if (state.stato) list = list.filter(function (s) { return s.stato === state.stato; });
      if (state.q) list = list.filter(function (s) {
        return [s.descrizione, s.fornitore, s.categoria, s.numeroDocumento].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      return U.sortBy(list, function (s) { return s.data || ""; }, "desc");
    }

    function openForm(s) {
      if (!store.canWrite()) { ui.toast("Profilo in sola lettura", "warn"); return; }
      const fields = [
        { name: "data", label: "Data", type: "date", required: true, value: s ? s.data : U.todayISO() },
        { name: "categoria", label: "Categoria", type: "select", required: true, options: FHSE.views.spese.CATEGORIE, value: s ? s.categoria : "Manutenzioni" },
        { name: "importo", label: "Importo (€)", type: "number", required: true, min: 0, value: s ? s.importo : "" },
        { name: "stato", label: "Stato", type: "select", options: FHSE.views.spese.STATI.map(function (x) { return { value: x[0], label: x[1] }; }), value: s ? s.stato : "da_pagarre" },
        { name: "fornitore", label: "Fornitore", type: "text", value: s ? s.fornitore : "" },
        { name: "numeroDocumento", label: "Numero documento / fattura", type: "text", value: s ? s.numeroDocumento : "" },
        { name: "contrattoId", label: "Contratto collegato", type: "select", options: [{ value: "", label: "—" }].concat(ds.contratti.map(function (c) { return { value: c.id, label: c.code + " — " + (c.oggetto || "") }; })), value: s ? s.contratoId : "" },
        { name: "descrizione", label: "Descrizione", type: "textarea", full: true, value: s ? s.descrizione : "" }
      ];
      ui.formModal({
        title: s ? "Modifica spesa" : "Nuova spesa",
        fields: fields,
        okLabel: "Salva",
        onSave: function (values) {
          const res = s ? store.updateItem("spese", s.id, values) : store.addItem("spese", values);
          if (!res) return false;
          ui.toast(s ? "Spesa aggiornata" : "Spesa registrata", "ok");
          renderTable();
        }
      });
    }

    function exportCSV() {
      const list = filtered();
      const rows = [["Data", "Categoria", "Fornitore", "Descrizione", "Importo (€)", "Contratto", "Stato", "N. documento"]];
      list.forEach(function (s) {
        rows.push([s.data || "", s.categoria || "", s.fornitore || "", s.descrizione || "", s.importo || "", nomeContratto(s.contratoId), statoLabel(s.stato), s.numeroDocumento || ""]);
      });
      const csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n");
      U.downloadText("spese_" + U.todayISO().replace(/-/g, "") + ".csv", "\uFEFF" + csv, "text/csv");
      ui.toast("CSV esportato", "ok");
    }

    function renderTable() {
      const list = filtered();
      const annoList = ds.spese.filter(function (s) { return state.anno === "tutti" || annoDi(s.data) === state.anno; });
      const totale = annoList.reduce(function (a, s) { return a + (Number(s.importo) || 0); }, 0);
      const daPagare = annoList.filter(function (s) { return s.stato === "da_pagarre" || s.stato === "contestata"; }).reduce(function (a, s) { return a + (Number(s.importo) || 0); }, 0);

      /* KPI */
      let kpis = '<div class="grid grid-4" style="margin-bottom:16px">';
      kpis += '<div class="kpi"><div class="kpi-label">Totale ' + (state.anno === "tutti" ? "(tutti gli anni)" : state.anno) + '</div><div class="kpi-value">' + U.formatEuro(totale) + '</div></div>';
      kpis += '<div class="kpi"><div class="kpi-label">Registrazioni</div><div class="kpi-value">' + U.formatNum(annoList.length) + '</div></div>';
      kpis += '<div class="kpi"><div class="kpi-label">Importo medio</div><div class="kpi-value">' + U.formatEuro(annoList.length ? totale / annoList.length : 0) + '</div></div>';
      kpis += '<div class="kpi"><div class="kpi-label">Da pagare / contestate</div><div class="kpi-value">' + U.formatEuro(daPagare) + '</div></div>';
      kpis += "</div>";

      /* grafici anno selezionato */
      const perCat = {};
      annoList.forEach(function (s) { perCat[s.categoria || "Altro"] = (perCat[s.categoria || "Altro"] || 0) + (Number(s.importo) || 0); });
      const catRows = Object.keys(perCat).map(function (k) { return { label: k, value: Math.round(perCat[k]) }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8);
      const perMese = {};
      annoList.forEach(function (s) { const m = (s.data || "").slice(5, 7); if (m) perMese[m] = (perMese[m] || 0) + (Number(s.importo) || 0); });
      const mesiPoints = Object.keys(perMese).sort().map(function (m) { return { label: m, value: Math.round(perMese[m]) }; });

      const cols = [
        { key: "data", label: "Data", render: function (s) { return s.data ? U.formatDate(s.data) : "—"; } },
        { key: "categoria", label: "Categoria", render: function (s) { return U.esc(s.categoria || "—"); } },
        { key: "fornitore", label: "Fornitore" },
        { key: "descrizione", label: "Descrizione" },
        { key: "importo", label: "Importo", align: "right", render: function (s) { return "<strong>" + U.formatEuro(s.importo || 0) + "</strong>"; } },
        { key: "contratto", label: "Contratto", render: function (s) { return s.contratoId ? U.esc(nomeContratto(s.contratoId)) : "—"; } },
        { key: "stato", label: "Stato", render: function (s) { return ui.badge(statoLabel(s.stato), FHSE.views.spese.STATO_KIND[s.stato] || "muted"); } },
        { key: "_az", label: "", width: "90px", render: function (s) {
            return '<span class="row-actions">' +
              (canWrite ? '<button class="btn btn-sm" data-edit="' + s.id + '" title="Modifica">✏️</button>' : "") +
              (canWrite ? '<button class="btn btn-sm btn-danger" data-del="' + s.id + '" title="Elimina">🗑</button>' : "") +
              "</span>";
          } }
      ];

      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        kpis +
        '<div class="toolbar" style="margin-bottom:12px">' +
          '<select class="filter-select" id="f-anno"><option value="tutti">Tutti gli anni</option>' +
            anniDisponibili().map(function (a) { return '<option' + (state.anno === a ? " selected" : "") + ">" + a + "</option>"; }).join("") + "</select>" +
          '<select class="filter-select" id="f-cat"><option value="">Tutte le categorie</option>' +
            FHSE.views.spese.CATEGORIE.map(function (c) { return '<option' + (state.categoria === c ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select>" +
          '<select class="filter-select" id="f-stato"><option value="">Tutti gli stati</option>' +
            FHSE.views.spese.STATI.map(function (s) { return '<option value="' + s[0] + '"' + (state.stato === s[0] ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") + "</select>" +
          '<input class="search-input" id="q" placeholder="🔍 Cerca fornitore, descrizione…">' +
          '<div class="spacer"></div>' +
          '<button class="btn" id="btn-export-csv">⬇ Esporta CSV</button>' +
          '<span class="muted small">' + U.formatNum(list.length) + " voci filtrate</span>" +
        "</div>" +
        '<div class="grid grid-2" style="margin-bottom:16px">' +
          '<div class="card"><div class="card-head"><h3>Spese per categoria</h3></div>' + ui.barChart(catRows) + "</div>" +
          '<div class="card"><div class="card-head"><h3>Trend mensile</h3></div>' + ui.lineChart(mesiPoints) + "</div>" +
        "</div>" +
        ui.table(cols, list, { emptyHTML: ui.emptyState("💶", "Nessuna spesa registrata", "Registra le spese per anno, categoria e fornitore: KPI e grafici si aggiornano automaticamente.",
          canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Nuova spesa</button>' : "") });

      wrap.querySelector("#f-anno").addEventListener("change", function () { state.anno = this.value; renderTable(); });
      wrap.querySelector("#f-cat").addEventListener("change", function () { state.categoria = this.value; renderTable(); });
      wrap.querySelector("#f-stato").addEventListener("change", function () { state.stato = this.value; renderTable(); });
      const q = wrap.querySelector("#q");
      q.addEventListener("input", function () { state.q = q.value; renderTable(); q.focus(); });
      wrap.querySelector("#btn-export-csv").addEventListener("click", exportCSV);
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openForm(ds.spese.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare la spesa?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            store.removeItem("spese", b.dataset.del);
            ui.toast("Spesa eliminata", "ok");
            renderTable();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openForm(null); });
    }

    function anniDisponibili() {
      const set = {};
      ds.spese.forEach(function (s) { const a = annoDi(s.data); if (a) set[a] = true; });
      set[annoAttivo] = true;
      return Object.keys(set).sort().reverse();
    }
    function statoLabel(s) {
      const f = FHSE.views.spese.STATI.find(function (x) { return x[0] === s; });
      return f ? f[1] : (s || "—");
    }

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<button class="btn btn-primary" id="btn-add">＋ Nuova spesa</button>' +
        '<div class="spacer"></div>' +
      "</div>" +
      '<div id="content"></div>';
    root.querySelector("#btn-add").addEventListener("click", function () { openForm(null); });
    renderTable();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "spese") {
      const rec = ds.spese.find(function (x) { return x.id === po.id; });
      if (rec) openForm(rec);
    }
  }
};