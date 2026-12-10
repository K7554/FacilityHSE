/* ============================================================
   views/contratti.js — Contratti e accordi con fornitori
   Anagrafica contratti con validità, stati, allegati documentali
   e collegamento alle spese (modulo Spese).
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.contratti = {
  title: "Contratti",
  subtitle: "Contratti e accordi con fornitori: validità, rinnovi, allegati",

  TIPI: ["Forniture", "Servizi", "Licenze software", "Affitti/locazione", "Assicurazioni", "Consulenze", "Smaltimento", "Altro"],
  STATI: [["bozza", "Bozza"], ["in_corso", "In corso"], ["in_scadenza", "In scadenza"], ["rinnovato", "Rinnovato"], ["risolto", "Risolto"]],
  STATO_KIND: { bozza: "muted", in_corso: "ok", in_scadenza: "warn", rinnovato: "ok", risolto: "muted" },

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui, store = FHSE.store;
    const ds = store.getData();
    const state = { q: FHSE.app.consumeSearch("contratti") || "", tipo: "", stato: "" };
    const canWrite = store.canWrite();

    function filtered() {
      let list = ds.contratti;
      if (state.q) list = list.filter(function (c) {
        return [c.oggetto, c.fornitore, c.tipo, c.note].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.tipo) list = list.filter(function (c) { return c.tipo === state.tipo; });
      if (state.stato) list = list.filter(function (c) { return c.stato === state.stato; });
      return U.sortBy(list, function (c) { return c.dataFine || "9999"; }, "asc");
    }

    function openForm(c) {
      if (!store.canWrite()) { ui.toast("Profilo in sola lettura", "warn"); return; }
      const fields = [
        { name: "oggetto", label: "Oggetto del contratto", type: "text", required: true, full: true, value: c ? c.oggetto : "", placeholder: "Es. Fornitura energia elettrica — edificio A" },
        { name: "fornitore", label: "Fornitore / controparte", type: "text", value: c ? c.fornitore : "" },
        { name: "tipo", label: "Tipologia", type: "select", options: FHSE.views.contratti.TIPI, value: c ? c.tipo : "Forniture" },
        { name: "importo", label: "Importo annuo (€)", type: "number", min: 0, value: c ? c.importo : "" },
        { name: "dataInizio", label: "Inizio validità", type: "date", value: c ? c.dataInizio : "" },
        { name: "dataFine", label: "Fine validità", type: "date", value: c ? c.dataFine : "" },
        { name: "stato", label: "Stato", type: "select", options: FHSE.views.contratti.STATI.map(function (s) { return { value: s[0], label: s[1] }; }), value: c ? c.stato : "in_corso" },
        { name: "note", label: "Note", type: "textarea", full: true, value: c ? c.note : "" }
      ];
      ui.formModal({
        title: c ? "Modifica contratto" : "Nuovo contratto",
        fields: fields,
        okLabel: "Salva",
        onSave: function (values) {
          const res = c ? store.updateItem("contratti", c.id, values) : store.addItem("contratti", values);
          if (!res) return false;
          ui.toast(c ? "Contratto aggiornato" : "Contratto registrato", "ok");
          renderTable();
        }
      });
    }

    function renderTable() {
      const list = filtered();
      const cols = [
        { key: "code", label: "Codice", render: function (c) { return "<code>" + U.esc(c.code) + "</code>"; } },
        { key: "oggetto", label: "Oggetto", render: function (c) { return "<strong>" + U.esc(c.oggetto || "—") + "</strong>"; } },
        { key: "fornitore", label: "Fornitore" },
        { key: "tipo", label: "Tipologia", render: function (c) { return U.esc(c.tipo || "—"); } },
        { key: "importo", label: "Importo", align: "right", render: function (c) { return c.importo !== undefined && c.importo !== "" && c.importo !== null ? U.formatEuro(c.importo) : "—"; } },
        { key: "validita", label: "Validità", render: function (c) {
            return (c.dataInizio ? U.formatDate(c.dataInizio) : "—") + " → " + (c.dataFine ? U.formatDate(c.dataFine) : "—") + " " + ui.badge(statoLabel(c.stato), statoKind(c.stato));
          } },
        { key: "_docs", label: "Allegati", render: function (c) { return FHSE.docsUI.button("contratti", c.id, (c._docs || []).length); } },
        { key: "_az", label: "", width: "120px", render: function (c) {
            return '<span class="row-actions">' +
              (canWrite ? '<button class="btn btn-sm" data-edit="' + c.id + '" title="Modifica">✏️</button>' : "") +
              (canWrite ? '<button class="btn btn-sm btn-danger" data-del="' + c.id + '" title="Elimina">🗑</button>' : "") +
              "</span>";
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar" style="margin-bottom:12px">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca oggetto, fornitore…">' +
          '<select class="filter-select" id="f-tipo"><option value="">Tutte le tipologie</option>' +
            FHSE.views.contratti.TIPI.map(function (t) { return '<option' + (state.tipo === t ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select>" +
          '<select class="filter-select" id="f-stato"><option value="">Tutti gli stati</option>' +
            FHSE.views.contratti.STATI.map(function (s) { return '<option value="' + s[0] + '"' + (state.stato === s[0] ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") + "</select>" +
          '<div class="spacer"></div>' +
          '<span class="muted small">' + U.formatNum(list.length) + " contratti</span>" +
        "</div>" +
        ui.table(cols, list, { emptyHTML: ui.emptyState("📄", "Nessun contratto", "Registra contratti e accordi con fornitori per controllarne validità, rinnovi e costi collegati.",
          canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Nuovo contratto</button>' : "") });

      const q = wrap.querySelector("#q");
      q.addEventListener("input", function () { state.q = q.value; renderTable(); q.focus(); });
      wrap.querySelector("#f-tipo").addEventListener("change", function () { state.tipo = this.value; renderTable(); });
      wrap.querySelector("#f-stato").addEventListener("change", function () { state.stato = this.value; renderTable(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openForm(ds.contratti.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Archiviare il contratto?", danger: true, okLabel: "Archivia" }).then(function (ok) {
            if (!ok) return;
            store.removeItem("contratti", b.dataset.del);
            ui.toast("Contratto archiviato", "ok");
            renderTable();
          });
        });
      });
      wrap.querySelectorAll("[data-docs]").forEach(function (b) {
        b.addEventListener("click", function () {
          const parts = b.dataset.docs.split("|");
          FHSE.docsUI.open(parts[0], parts[1]);
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openForm(null); });
    }

    function statoLabel(s) {
      const f = FHSE.views.contratti.STATI.find(function (x) { return x[0] === s; });
      return f ? f[1] : (s || "—");
    }
    function statoKind(s) { return FHSE.views.contratti.STATO_KIND[s] || "muted"; }

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<button class="btn btn-primary" id="btn-add">＋ Nuovo contratto</button>' +
        '<div class="spacer"></div>' +
      "</div>" +
      '<div id="content"></div>';
    root.querySelector("#btn-add").addEventListener("click", function () { openForm(null); });
    renderTable();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "contratti") {
      const rec = ds.contratti.find(function (x) { return x.id === po.id; });
      if (rec) openForm(rec);
    }
  }
};