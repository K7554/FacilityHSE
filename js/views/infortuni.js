/* ============================================================
   views/infortuni.js — Registro infortuni e near-miss
   Riferimenti: D.P.R. 1124/1965 (INAIL), D.Lgs. 81/2008 art. 18? (segnalazione),
   procedura di denuncia telematica INAIL entro 5 giorni
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.infortuni = {
  title: "Infortuni e near-miss",
  subtitle: "Registro infortuni (INAIL), quasi incidenti e azioni correttive",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const state = { tab: "infortuni", q: "", tipo: "" };

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<div class="chips" id="tabs">' +
          '<button class="chip active" data-tab="infortuni">🚑 Infortuni</button>' +
          '<button class="chip" data-tab="nearmiss">👁 Near-miss</button>' +
        "</div>" +
        '<div class="spacer"></div>' +
        '<button class="btn btn-primary" id="btn-add">＋ Nuovo record</button>' +
      "</div>" +
      '<div id="content"></div>';

    root.querySelectorAll("#tabs .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        root.querySelectorAll("#tabs .chip").forEach(function (x) { x.classList.remove("active"); });
        c.classList.add("active");
        state.tab = c.dataset.tab;
        renderContent();
      });
    });
    root.querySelector("#btn-add").addEventListener("click", function () {
      if (state.tab === "infortuni") openInfortunioForm(null); else openNearMissForm(null);
    });

    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    /* ================= Infortuni ================= */
    function renderInfortuni() {
      let list = ds.infortuni;
      if (state.q) list = list.filter(function (i) {
        return [i.lavoratore, i.descrizione, i.luogo, nomeSede(i.sede), i.tipo].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.tipo) list = list.filter(function (i) { return i.tipo === state.tipo; });
      list = U.sortBy(list, function (i) { return i.data || ""; }, "desc");

      const cols = [
        { key: "data", label: "Data", render: function (i) { return i.data ? U.formatDate(i.data) : "—"; } },
        { key: "tipo", label: "Tipologia", render: function (i) {
            const t = i.tipo || "—infortunio—";
            const kind = t === "in itinere" ? "warn" : t === "malattia professionale" ? "purple" : "danger";
            return ui.badge(t, kind);
          } },
        { key: "lavoratore", label: "Lavoratore coinvolto", render: function (i) { return "<strong>" + U.esc(i.lavoratore || "—") + "</strong>"; } },
        { key: "sede", label: "Sede", render: function (i) { return U.esc(nomeSede(i.sede) || i.luogo || "—"); } },
        { key: "descrizione", label: "Descrizione evento" },
        { key: "giorniPerdita", label: "Giorni perdita", align: "right", render: function (i) { return i.giorniPerdita ? U.formatNum(i.giorniPerdita) : "0"; } },
        { key: "denunciaINAIL", label: "Denuncia INAIL", render: function (i) {
            if (!i.data) return "—";
            const d = U.daysUntil(U.addDaysISO(i.data, 5));
            return i.denunciaINAIL === "inviata" ? ui.badge("Inviata", "ok") :
                   i.denunciaINAIL === "non necessaria" ? ui.badge("Non necessaria", "muted") :
                   ui.badge("Da verificare (5 gg)", "warn");
          } },
        { key: "_az", label: "", width: "90px", render: function (i) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-view="' + i.id + '" title="Dettagli">👁</button>' +
              '<button class="btn btn-sm" data-edit="' + i.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + i.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca lavoratore, descrizione…">' +
          '<select class="filter-select" id="filtro-tipo"><option value="">Tutte le tipologie</option>' +
            ["infortunio sul lavoro", "in itinere", "malattia professionale"].map(function (t) {
              return '<option' + (state.tipo === t ? " selected" : "") + ">" + U.esc(t) + "</option>";
            }).join("") +
          "</select>" +
          '<div class="spacer"></div>' +
          '<button class="btn" id="btn-export-csv">⬇ Esporta CSV</button>' +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("🚑", "Nessun infortunio registrato", "Ottimo: nessun infortunio a registro. In caso contrario, documenta qui l'evento e la denuncia INAIL (entro 5 giorni).",
            '<button class="btn btn-primary" id="empty-add">＋ Registra infortunio</button>')
        });
      bind(wrap);
      wrap.querySelector("#btn-export-csv").addEventListener("click", exportInfortuniCSV);
    }

    function exportInfortuniCSV() {
      const rows = [["Data", "Tipologia", "Lavoratore", "Sede", "Descrizione", "Giorni di perdita", "Denuncia INAIL", "Azioni correttive"]];
      ds.infortuni.forEach(function (i) {
        rows.push([i.data || "", i.tipo || "", i.lavoratore || "", nomeSede(i.sede), (i.descrizione || "").replace(/\n/g, " "), i.giorniPerdita || 0, i.denunciaINAIL || "", (i.azioni || "").replace(/\n/g, " ")]);
      });
      const csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n");
      U.downloadText("infortuni_" + U.todayISO().replace(/-/g, "") + ".csv", "\uFEFF" + csv, "text/csv");
      ui.toast("CSV esportato", "ok");
    }

    function openInfortunioForm(inf) {
      const fields = [
        { name: "data", label: "Data evento", type: "date", required: true, value: U.todayISO() },
        { name: "tipo", label: "Tipologia", type: "select", options: ["infortunio sul lavoro", "in itinere", "malattia professionale", "altro"] },
        { name: "lavoratore", label: "Lavoratore coinvolto", type: "text", required: true },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "luogo", label: "Luogo preciso", type: "text", placeholder: "Es. reparto confezionamento, cantiere 2° piano" },
        { name: "descrizione", label: "Descrizione dell'evento", type: "textarea", full: true, required: true, placeholder: "Dinamica, corpo coinvolto, testimoni, circostanze…" },
        { name: "giorniPerdita", label: "Giorni di perdita (prognosi)", type: "number", min: 0 },
        { name: "denunciaINAIL", label: "Denuncia INAIL", type: "select", options: ["da verificare", "inviata", "non necessaria"], hint: "Obbligatoria entro 5 giorni (D.P.R. 1124/1965)" },
        { name: "organismo", label: "Organismo coinvolto", type: "text", placeholder: "INAIL / ATS / ARPA…" },
        { name: "azioni", label: "Azioni correttive / prevenzione", type: "textarea", full: true, placeholder: "Misure adottate, formazione, DPI reintrodotti, segnalazione RSPP/RLS…" },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: inf ? "Modifica infortunio" : "Registra infortunio",
        size: "modal-lg",
        fields: fields,
        values: inf || { data: U.todayISO(), tipo: "infortunio sul lavoro", denunciaINAIL: "da verificare" },
        onSave: function (v) {
          if (inf) { FHSE.store.updateItem("infortuni", inf.id, v); ui.toast("Infortunio aggiornato", "ok"); }
          else { FHSE.store.addItem("infortuni", v); ui.toast("Infortunio registrato — verifica denuncia INAIL entro 5 giorni", "warn"); }
          renderContent();
        }
      });
    }

    /* ================= Near-miss ================= */
    function renderNearMiss() {
      let list = ds.nearmiss;
      if (state.q) list = list.filter(function (n) {
        return [n.descrizione, nomeSede(n.sede), n.azioni].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      list = U.sortBy(list, function (n) { return n.data || ""; }, "desc");

      const cols = [
        { key: "data", label: "Data", render: function (n) { return n.data ? U.formatDate(n.data) : "—"; } },
        { key: "sede", label: "Sede", render: function (n) { return U.esc(nomeSede(n.sede) || "—"); } },
        { key: "descrizione", label: "Descrizione quasi incidente" },
        { key: "gravita", label: "Potenziale gravità", render: function (n) {
            const g = Number(n.gravita) || 0;
            return ui.badge(g >= 4 ? "Alta" : g >= 3 ? "Media" : g >= 1 ? "Bassa" : "—", g >= 4 ? "danger" : g >= 3 ? "warn" : "ok");
          } },
        { key: "segnalatoDa", label: "Segnalato da" },
        { key: "azioni", label: "Azioni intraprese" },
        { key: "_az", label: "", width: "90px", render: function (n) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + n.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + n.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca near-miss…">' +
          '<div class="spacer"></div><div class="muted small">I near-miss sono segnale anticipativo: la loro gestione riduce la frequenza infortuni (Deming/PDCA).</div>' +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("👁", "Nessun near-miss registrato", "Una cultura near-miss forte è il miglior indicatore preventivo; il coinvolgimento dei lavoratori è un obbligo di principio (D.Lgs. 81/08, art. 18).",
            '<button class="btn btn-primary" id="empty-add">＋ Registra near-miss</button>')
        });
      bind(wrap);
    }

    function openNearMissForm(n) {
      const fields = [
        { name: "data", label: "Data segnalazione", type: "date", required: true, value: U.todayISO() },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "descrizione", label: "Descrizione del quasi incidente", type: "textarea", full: true, required: true },
        { name: "gravita", label: "Gravità potenziale (se fosse accaduto)", type: "select", options: ["", "1 — bassa", "2 — media", "3 — alta", "4 — gravissima"], hint: "Valutazione del potenziale danno evitato" },
        { name: "segnalatoDa", label: "Segnalato da", type: "text", placeholder: "Nome lavoratore / ruolo" },
        { name: "cause", label: "Cause individuata", type: "textarea" },
        { name: "azioni", label: "Azioni correttive intraprese", type: "textarea", full: true },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: n ? "Modifica near-miss" : "Registra near-miss",
        fields: fields,
        values: n || { data: U.todayISO() },
        onSave: function (v) {
          if (n) { FHSE.store.updateItem("nearmiss", n.id, v); ui.toast("Near-miss aggiornato", "ok"); }
          else { FHSE.store.addItem("nearmiss", v); ui.toast("Near-miss registrato — grazie per la segnalazione", "ok"); }
          renderContent();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderContent(); }, 200));
      const ft = wrap.querySelector("#filtro-tipo");
      if (ft) ft.addEventListener("change", function (e) { state.tipo = e.target.value; renderContent(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          const item = (state.tab === "infortuni" ? ds.infortuni : ds.nearmiss).find(function (x) { return x.id === b.dataset.edit; });
          if (state.tab === "infortuni") openInfortunioForm(item); else openNearMissForm(item);
        });
      });
      wrap.querySelectorAll("[data-view]").forEach(function (b) {
        b.addEventListener("click", function () { viewInfortunio(b.dataset.view); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare il record?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem(state.tab === "infortuni" ? "infortuni" : "nearmiss", b.dataset.del);
            ui.toast("Record eliminato", "ok");
            renderContent();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () {
        if (state.tab === "infortuni") openInfortunioForm(null); else openNearMissForm(null);
      });
    }

    function viewInfortunio(id) {
      const i = FHSE.store.getItem("infortuni", id);
      if (!i) return;
      ui.openModal({
        title: "Dettaglio infortunio — " + U.formatDate(i.data),
        size: "modal-lg",
        bodyHTML: ui.detailGrid([
          { label: "Data", value: U.formatDateLong(i.data) },
          { label: "Tipologia", value: i.tipo || "—" },
          { label: "Lavoratore", value: i.lavoratore || "—" },
          { label: "Sede", value: nomeSede(i.sede) || i.luogo || "—" },
          { label: "Giorni di perdita", value: i.giorniPerdita || 0 },
          { label: "Denuncia INAIL", value: i.denunciaINAIL || "da verificare" },
          { label: "Descrizione", value: i.descrizione || "—", full: true, html: U.nl2br(i.descrizione || "—") },
          { label: "Azioni correttive", value: i.azioni || "—", full: true, html: U.nl2br(i.azioni || "—") },
          { label: "Note", value: i.note || "—", full: true, html: U.nl2br(i.note || "—") }
        ]),
        footerHTML: '<button class="btn" data-act="close">Chiudi</button>',
        onMount: function (api) {
          api.foot.querySelector('[data-act="close"]').addEventListener("click", api.close);
        }
      });
    }

    function renderContent() {
      if (state.tab === "infortuni") renderInfortuni(); else renderNearMiss();
    }
    renderContent();
  }
};