/* ============================================================
   views/audit.js — Audit interni, ispezioni e non conformità
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.audit = {
  title: "Audit e ispezioni",
  subtitle: "Audit interni, ispezioni, non conformità e azioni correttive (PDCA)",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const state = { q: "", esito: "" };

    function rows() {
      let list = ds.audit;
      if (state.q) list = list.filter(function (a) {
        return [a.tipo, a.sede, a.ispettore, a.esito, a.nonconformita].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.esito) list = list.filter(function (a) { return a.esito === state.esito; });
      return U.sortBy(list, function (a) { return a.data || ""; }, "desc");
    }

    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    function renderTable() {
      const list = rows();
      const cols = [
        { key: "data", label: "Data", render: function (a) { return a.data ? U.formatDate(a.data) : "—"; } },
        { key: "tipo", label: "Tipologia", render: function (a) { return ui.badge(a.tipo || "—", a.tipo === "Audit interno" ? "accent" : a.tipo === "Ispezione ASP/ATS" ? "warn" : "info"); } },
        { key: "sede", label: "Sede", render: function (a) { return U.esc(nomeSede(a.sede) || "—"); } },
        { key: "ispettore", label: "Ispettore / Auditore" },
        { key: "esito", label: "Esito", render: function (a) {
            const e = String(a.esito || "").toLowerCase();
            if (e.indexOf("conform") === 0 && e.indexOf("non") === -1) return ui.badge("Conforme", "ok");
            if (e.indexOf("non") === 0) return ui.badge("Non conforme", "danger");
            if (e) return ui.badge(a.esito, "warn");
            return "—";
          } },
        { key: "nonconformita", label: "Non conformità / anomalie" },
        { key: "azioni", label: "Azioni correttive" },
        { key: "_az", label: "", width: "90px", render: function (a) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + a.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + a.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca audit, ispezione…">' +
          '<select class="filter-select" id="filtro-esito"><option value="">Tutti gli esiti</option>' +
            ["Conforme", "Non conforme", "Parziale"].map(function (e) { return '<option' + (state.esito === e ? " selected" : "") + ">" + e + "</option>"; }).join("") +
          "</select>" +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("🔍", "Nessuna audit o ispezione", "Registra audit interni, ispezioni ASP/ATS/ARPA e verifiche di terze parti.",
            '<button class="btn btn-primary" id="empty-add">＋ Registra audit</button>')
        });
      bind(wrap);
    }

    function openAuditForm(a) {
      const fields = [
        { name: "data", label: "Data", type: "date", required: true, value: U.todayISO() },
        { name: "tipo", label: "Tipologia", type: "select", options: ["Audit interno", "Ispezione ASP/ATS", "Ispezione INAIL", "Verifica ente notificato", "Audit di parte terza", "Ispezione RLS", "Walk-through sicurezza"] },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "ispettore", label: "Ispettore / Auditore", type: "text" },
        { name: "esito", label: "Esito", type: "select", options: ["Conforme", "Non conforme", "Parziale", "In attesa"] },
        { name: "nonconformita", label: "Non conformità rilevate", type: "textarea", full: true },
        { name: "azioni", label: "Azioni correttive / migliorative", type: "textarea", full: true },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: a ? "Modifica audit" : "Nuovo audit / ispezione",
        size: "modal-lg",
        fields: fields,
        values: a || { data: U.todayISO(), tipo: "Audit interno", esito: "Conforme" },
        onSave: function (v) {
          if (a) { FHSE.store.updateItem("audit", a.id, v); ui.toast("Audit aggiornato", "ok"); }
          else { FHSE.store.addItem("audit", v); ui.toast("Audit registrato", "ok"); }
          renderTable();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderTable(); }, 200));
      const fe = wrap.querySelector("#filtro-esito");
      if (fe) fe.addEventListener("change", function (e) { state.esito = e.target.value; renderTable(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openAuditForm(ds.audit.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare il record?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem("audit", b.dataset.del);
            ui.toast("Record eliminato", "ok");
            renderTable();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openAuditForm(null); });
    }

    root.innerHTML =
      '<div class="card" style="margin-bottom:16px"><h3>Ciclo PDCA — miglioramento continuo</h3>' +
      '<div class="card-sub">Ogni audit/ispezione genera non conformità e azioni correttive tracciabili: è il cuore del sistema di gestione (UNI ISO 45001, D.Lgs. 81/08 art. 27).</div></div>' +
      '<div id="content"></div>';
    renderTable();
  }
};