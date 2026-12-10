/* ============================================================
   views/asset.js — Patrimonio, impianti e attrezzature
   Manuale cap. 05: schede asset, criticità, stati, ubicazione
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.asset = {
  title: "Asset e impianti",
  subtitle: "Patrimonio impiantistico: schede, criticità, stati, ubicazione",

  CATEGORIE: ["Elettrico e continuità", "HVAC e termico", "Idrico/sanitario", "Antincendio",
              "Aria compressa e gas", "Sollevamento e movimentazione", "Coperture e lavoro in quota",
              "Produzione", "Cleanroom/ESD/qualità", "Security/IT/telecom", "Edile e soft",
              "Ambiente", "Presidi HSE", "Altro"],
  STATI: ["proposto", "attivo", "limitato", "fuori_servizio", "in_manutenzione", "ritirato", "alienato"],
  CRITICITA: ["critica", "alta", "media", "bassa"],

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const store = FHSE.store;
    const ds = store.getData();
    const state = { q: FHSE.app.consumeSearch("asset") || "", cat: "", stato: "", crit: "" };
    const canWrite = store.canWrite();

    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    function rows() {
      let list = ds.asset;
      if (state.q) list = list.filter(function (a) {
        return [a.nome, a.code, a.produttore, a.modello, a.matricola, a.ubicazione].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.cat) list = list.filter(function (a) { return a.categoria === state.cat; });
      if (state.stato) list = list.filter(function (a) { return a.stato === state.stato; });
      if (state.crit) list = list.filter(function (a) { return a.criticita === state.crit; });
      return U.sortBy(list, function (a) { return a.nome || ""; }, "asc");
    }

    function statoBadge(s) {
      const map = { attivo: "ok", proposto: "info", limitato: "warn", fuori_servizio: "danger", in_manutenzione: "warn", ritirato: "muted", alienato: "muted" };
      return ui.badge(s || "—", map[s] || "muted");
    }
    function critBadge(c) {
      const map = { critica: "danger", alta: "warn", media: "info", bassa: "ok" };
      return ui.badge(c || "—", map[c] || "muted");
    }

    function renderTable() {
      const list = rows();
      const cols = [
        { key: "code", label: "Codice", width: "100px", render: function (a) { return '<span class="muted small">' + U.esc(a.code || "") + "</span>"; } },
        { key: "nome", label: "Denominazione", render: function (a) { return "<strong>" + U.esc(a.nome) + "</strong>"; } },
        { key: "categoria", label: "Categoria", render: function (a) { return ui.badge(a.categoria || "—", "info"); } },
        { key: "sede", label: "Sede", render: function (a) { return U.esc(nomeSede(a.sede) || "—"); } },
        { key: "ubicazione", label: "Ubicazione" },
        { key: "criticita", label: "Criticità", render: function (a) { return critBadge(a.criticita); } },
        { key: "stato", label: "Stato", render: function (a) { return statoBadge(a.stato); } },
        { key: "matricola", label: "Matricola" },
        { key: "fineGaranzia", label: "Fine garanzia", render: function (a) { return ui.scadenzaBadge(a.fineGaranzia, ds.preferenze.sogliaScadenzaGiorni); } },
        { key: "_az", label: "", width: "90px", render: function (a) {
            if (!canWrite) return "";
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + a.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + a.id + '" title="Archivia">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca asset, matricola, modello…">' +
          '<select class="filter-select" id="f-cat"><option value="">Tutte le categorie</option>' +
            FHSE.views.asset.CATEGORIE.map(function (c) { return '<option' + (state.cat === c ? " selected" : "") + ">" + U.esc(c) + "</option>"; }).join("") + "</select>" +
          '<select class="filter-select" id="f-stato"><option value="">Tutti gli stati</option>' +
            FHSE.views.asset.STATI.map(function (s) { return '<option value="' + s + '"' + (state.stato === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" +
          '<select class="filter-select" id="f-crit"><option value="">Tutte le criticità</option>' +
            FHSE.views.asset.CRITICITA.map(function (c) { return '<option value="' + c + '"' + (state.crit === c ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select>" +
          '<div class="spacer"></div><div class="muted small">Totale: ' + U.formatNum(list.length) + "</div>" +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("🏭", "Nessun asset registrato", "Registra impianti e attrezzature: codice, criticità, stato, garanzia e matricola.",
            canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Aggiungi asset</button>' : "")
        });
      bind(wrap);
    }

    function openForm(a) {
      const fields = [
        { name: "nome", label: "Denominazione", type: "text", required: true, full: true },
        { name: "categoria", label: "Categoria impianto", type: "select", options: FHSE.views.asset.CATEGORIE },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "ubicazione", label: "Ubicazione precisa", type: "text", placeholder: "Es. locale tecnico piano 2" },
        { name: "criticita", label: "Criticità", type: "select", options: FHSE.views.asset.CRITICITA, hint: "Sicurezza persone, continuità, produzione: valutare con responsabile competente" },
        { name: "stato", label: "Stato", type: "select", options: FHSE.views.asset.STATI },
        { name: "produttore", label: "Produttore", type: "text" },
        { name: "modello", label: "Modello", type: "text" },
        { name: "matricola", label: "Matricola / serial", type: "text" },
        { name: "dataMessaInServizio", label: "Messa in servizio", type: "date" },
        { name: "fineGaranzia", label: "Fine garanzia", type: "date" },
        { name: "valore", label: "Valore (€)", type: "number", min: 0, hint: "Valore d'acquisto o residue; usato per TCO" },
        { name: "note", label: "Note (dipendenze, limitazioni, documenti)", type: "textarea", full: true }
      ];
      ui.formModal({
        title: a ? "Modifica asset" : "Nuovo asset",
        size: "modal-lg",
        fields: fields,
        values: a || { stato: "attivo", criticita: "media" },
        onSave: function (v) {
          const res = a ? store.updateItem("asset", a.id, v) : store.addItem("asset", v);
          if (!res) return false;
          ui.toast(a ? "Asset aggiornato" : "Asset registrato", "ok");
          renderTable();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderTable(); }, 200));
      ["#f-cat", "#f-stato", "#f-crit"].forEach(function (sel, i) {
        const el = wrap.querySelector(sel);
        if (!el) return;
        el.addEventListener("change", function (e) {
          if (i === 0) state.cat = e.target.value;
          if (i === 1) state.stato = e.target.value;
          if (i === 2) state.crit = e.target.value;
          renderTable();
        });
      });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openForm(ds.asset.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({
            title: "Archiviare l'asset?", danger: true, okLabel: "Archivia",
            html: "Cancellazione <strong>logica</strong>: record ripristinabile dall'Archivio. Gli obblighi passati restano tracciati nell'audit trail."
          }).then(function (ok) {
            if (!ok) return;
            store.removeItem("asset", b.dataset.del);
            ui.toast("Asset archiviato", "ok");
            renderTable();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openForm(null); });
    }

    root.innerHTML =
      '<div class="card no-print" style="margin-bottom:14px"><div class="card-sub" style="margin:0">' +
      "Le schede asset tracciano codice, categoria, criticità e stato secondo il cap. 05 del manuale. " +
      "La messa fuori servizio e la dismissione restano atti decisionali umani: il software le registra e chiude i piani collegati dalla data effettiva, non cancella obblighi passati." +
      "</div></div>" +
      '<div id="content"></div>';
    renderTable();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "asset") {
      const rec = FHSE.store.getData().asset.find(function (x) { return x.id === po.id; });
      if (rec) openForm(rec);
    }
  }
};