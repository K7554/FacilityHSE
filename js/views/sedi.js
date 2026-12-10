/* ============================================================
   views/sedi.js — Anagrafica sedi ed edifici
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.sedi = {
  title: "Sedi ed edifici",
  subtitle: "Anagrafica delle unità operative e degli immobili gestiti",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const state = { q: "", tipo: "" };

    function tipi() {
      return Object.keys(U.groupCount(ds.sedi, function (s) { return s.tipologia; }));
    }

    function rows() {
      let r = ds.sedi;
      if (state.q) r = r.filter(function (s) {
        return [s.nome, s.indirizzo, s.città, s.provincia, s.cap, s.tipologia, s.note]
          .some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.tipo) r = r.filter(function (s) { return s.tipologia === state.tipo; });
      return r;
    }

    function renderTable() {
      const list = rows();
      const cols = [
        { key: "nome", label: "Denominazione", render: function (s) { return "<strong>" + U.esc(s.nome) + "</strong>"; } },
        { key: "tipologia", label: "Tipologia", render: function (s) { return ui.badge(s.tipologia || "—", "info"); } },
        { key: "tipoSede", label: "Tipo", width: "90px", render: function (s) { return s.tipoSede === "campus" ? ui.badge("Campus", "purple") : ui.badge("Edificio", "accent"); } },
        { key: "indirizzo", label: "Indirizzo" },
        { key: "città", label: "Città" },
        { key: "provincia", label: "Prov.", width: "60px" },
        { key: "cap", label: "CAP", width: "80px" },
        { key: "superficie", label: "Superficie (m²)", align: "right", render: function (s) { return s.superficie ? U.formatNum(s.superficie) : "—"; } },
        { key: "occupanti", label: "Occupanti", align: "right", render: function (s) { return s.occupanti ? U.formatNum(s.occupanti) : "—"; } },
        { key: "classeRischio", label: "Classe rischio", render: function (s) { return FHSE.views.sedi.rischioBadge(s.classeRischio); } },
        { key: "_az", label: "", width: "110px", render: function (s) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + s.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + s.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#sedi-table");
      wrap.innerHTML = ui.table(cols, list, {
        emptyHTML: ui.emptyState("🏢", "Nessuna sede registrata", "Aggiungi la prima unità operativa o edificio da gestire.",
          '<button class="btn btn-primary" id="empty-add">＋ Aggiungi sede</button>')
      });
      bindTable(wrap);
    }

    function bindTable(wrap) {
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openForm(ds.sedi.find(function (s) { return s.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () { removeSede(b.dataset.del); });
      });
      const emptyAdd = wrap.querySelector("#empty-add");
      if (emptyAdd) emptyAdd.addEventListener("click", function () { openForm(null); });
    }

    function openForm(sede) {
      const fields = [
        { name: "nome", label: "Denominazione sede / edificio", type: "text", required: true, full: true, placeholder: "Es. Stabilimento produttivo — Milano" },
        { name: "tipologia", label: "Tipologia", type: "select", options: ["Ufficio", "Industriale", "Logistico/magazzino", "Commerciale", "Pubblico/ricettivo", "Sanitario", "Altro"] },
        { name: "tipoSede", label: "Tipo sede (gerarchia manuale: campus → edifici)", type: "select", options: ["edificio", "campus"], value: "edificio", hint: "Il campus è il complesso complessivo (superficie e occupanti aggregati)" },
        { name: "classeRischio", label: "Classe di rischio (D.Lgs. 81/08)", type: "select", options: ["Basso", "Medio", "Alto"], hint: "Classe usata per formazione e sorveglianza (art. 34)" },
        { name: "indirizzo", label: "Indirizzo", type: "text", full: true },
        { name: "città", label: "Città", type: "text" },
        { name: "provincia", label: "Provincia", type: "text", placeholder: "Es. MI" },
        { name: "cap", label: "CAP", type: "text" },
        { name: "superficie", label: "Superficie (m²)", type: "number", min: 0 },
        { name: "occupanti", label: "Occupanti", type: "number", min: 0 },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: sede ? "Modifica sede" : "Nuova sede",
        fields: fields,
        values: sede || {},
        onSave: function (v) {
          if (sede) {
            FHSE.store.updateItem("sedi", sede.id, v);
            ui.toast("Sede aggiornata", "ok");
          } else {
            FHSE.store.addItem("sedi", v);
            ui.toast("Sede aggiunta", "ok");
          }
          renderTable();
        }
      });
    }

    function removeSede(id) {
      const s = FHSE.store.getItem("sedi", id);
      ui.confirmDialog({
        title: "Eliminare la sede?", danger: true, okLabel: "Elimina",
        html: "Stai eliminando <strong>" + U.esc(s ? s.nome : "") + "</strong>. I record collegati (rischi, manutenzioni…) manterranno il riferimento orfano."
      }).then(function (ok) {
        if (!ok) return;
        FHSE.store.removeItem("sedi", id);
        ui.toast("Sede eliminata", "ok");
        renderTable();
      });
    }

    root.innerHTML =
      '<div class="toolbar">' +
        '<input class="search-input" id="q" placeholder="🔍 Cerca per nome, indirizzo, città…">' +
        '<select class="filter-select" id="filtro-tipo"><option value="">Tutte le tipologie</option>' +
          tipi().map(function (t) { return '<option>' + U.esc(t) + "</option>"; }).join("") +
        "</select>" +
        '<div class="spacer"></div>' +
        '<button class="btn btn-primary" id="btn-add">＋ Nuova sede</button>' +
      "</div>" +
      '<div id="sedi-table"></div>';

    root.querySelector("#btn-add").addEventListener("click", function () { openForm(null); });
    root.querySelector("#q").addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderTable(); }, 200));
    root.querySelector("#filtro-tipo").addEventListener("change", function (e) { state.tipo = e.target.value; renderTable(); });

    renderTable();
  },

  rischioBadge: function (classe) {
    const ui = FHSE.ui;
    if (!classe) return ui.badge("—", "muted");
    const c = String(classe).toLowerCase();
    if (c.indexOf("basso") === 0) return ui.badge("Basso", "ok");
    if (c.indexOf("medio") === 0) return ui.badge("Medio", "warn");
    return ui.badge("Alto", "danger");
  }
};