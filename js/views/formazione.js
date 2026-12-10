/* ============================================================
   views/formazione.js — Corsi, formazione obbligatoria e certificazioni
   Riferimenti: D.Lgs. 81/2008 artt. 34-37; Accordo Stato-Regioni 21/12/2011
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.formazione = {
  title: "Formazione e certificazioni",
  subtitle: "Corsi frequentati, attestati e scadenze obbligatorie",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const soglia = ds.preferenze.sogliaScadenzaGiorni || 60;
    const state = { tab: "corsi", q: "", soloScadenze: false };

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<div class="chips" id="tabs">' +
          '<button class="chip active" data-tab="corsi">🎓 Corsi</button>' +
          '<button class="chip" data-tab="certificazioni">📜 Certificazioni individuali</button>' +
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
      if (state.tab === "corsi") openCorsoForm(null); else openCertificazioneForm(null);
    });

    /* ================= Corsi ================= */
    function renderCorsi() {
      let list = ds.formazione;
      if (state.q) list = list.filter(function (c) {
        return [c.corso, c.ente, c.docente, c.partecipanti].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      list = U.sortBy(list, function (c) { return c.data || ""; }, "desc");

      const cols = [
        { key: "corso", label: "Corso", render: function (c) { return "<strong>" + U.esc(c.corso || "—") + "</strong>"; } },
        { key: "data", label: "Data", render: function (c) { return c.data ? U.formatDate(c.data) : "—"; } },
        { key: "durataOre", label: "Ore", align: "right", render: function (c) { return c.durataOre ? U.formatNum(c.durataOre) : "—"; } },
        { key: "ente", label: "Ente formazione" },
        { key: "partecipanti", label: "Partecipanti", render: function (c) {
            const p = Array.isArray(c.partecipanti) ? c.partecipanti : String(c.partecipanti || "").split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
            return p.length ? ui.badge(p.length + " pers.", "info") : "—";
          } },
        { key: "riferimento", label: "Riferimento normativo" },
        { key: "note", label: "Note" },
        { key: "_az", label: "", width: "90px", render: function (c) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + c.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + c.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca corso, ente, partecipante…">' +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("🎓", "Nessun corso registrato", "Registra i corsi di formazione obbligatoria (art. 34-37 D.Lgs. 81/08) e la formazione specifica.",
            '<button class="btn btn-primary" id="empty-add">＋ Aggiungi corso</button>')
        });
      bind(wrap);
    }

    function openCorsoForm(c) {
      const fields = [
        { name: "corso", label: "Denominazione corso", type: "text", required: true, full: true, placeholder: "Es. Formazione específica basso rischio — 4 ore" },
        { name: "data", label: "Data", type: "date", required: true, value: U.todayISO() },
        { name: "durataOre", label: "Durata (ore)", type: "number", min: 0 },
        { name: "ente", label: "Ente di formazione", type: "text" },
        { name: "docente", label: "Docente / relatore", type: "text" },
        { name: "partecipanti", label: "Partecipanti (separati da virgola)", type: "textarea", full: true },
        { name: "riferimento", label: "Riferimento normativo", type: "text", placeholder: "Es. Accordo Stato-Regioni 21/12/2011" },
        { name: "note", label: "Note (esito, verifica apprendimento)", type: "textarea", full: true }
      ];
      ui.formModal({
        title: c ? "Modifica corso" : "Nuovo corso",
        size: "modal-lg",
        fields: fields,
        values: c || { data: U.todayISO() },
        onSave: function (v) {
          v.partecipanti = String(v.partecipanti || "").split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
          if (c) { FHSE.store.updateItem("formazione", c.id, v); ui.toast("Corso aggiornato", "ok"); }
          else { FHSE.store.addItem("formazione", v); ui.toast("Corso registrato", "ok"); }
          renderContent();
        }
      });
    }

    /* ================= Certificazioni ================= */
    const TIPI_CERT = ["RSPP", "ASPP", "Addetto antincendio", "Addetto primo soccorso", "Preposto", "Formazione specifica generale", "Formazione specifica — aggiornamento", "Carrello elevatore", "Muletto", "Ponte mobile (PLE)", "Grue", "Addetto emergenze", "Antincendio (D.M. 2/9/2021)", "Altro"];

    function renderCertificazioni() {
      let list = ds.certificazioni;
      if (state.q) list = list.filter(function (c) {
        return [c.lavoratore, c.tipo, c.ente].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.soloScadenze) {
        list = list.filter(function (c) {
          if (!c.scadenza) return false;
          const d = U.daysUntil(c.scadenza);
          return d !== null && d <= soglia;
        });
      }
      list = U.sortBy(list, function (c) { return c.scadenza || "9999"; }, "asc");

      const cols = [
        { key: "lavoratore", label: "Lavoratore", render: function (c) { return "<strong>" + U.esc(c.lavoratore || "—") + "</strong>"; } },
        { key: "tipo", label: "Tipologia", render: function (c) { return ui.badge(c.tipo || "—", "accent"); } },
        { key: "dataRilascio", label: "Rilascio", render: function (c) { return c.dataRilascio ? U.formatDate(c.dataRilascio) : "—"; } },
        { key: "scadenza", label: "Scadenza", render: function (c) { return FHSE.ui.scadenzaBadge(c.scadenza, soglia); } },
        { key: "ente", label: "Ente" },
        { key: "note", label: "Note" },
        { key: "_az", label: "", width: "90px", render: function (c) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + c.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + c.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca lavoratore, tipologia…">' +
          '<label style="display:flex;align-items:center;gap:7px;font-size:13px;cursor:pointer"><input type="checkbox" id="solo-scadenze"' + (state.soloScadenze ? " checked" : "") + '> Solo in scadenza (≤ ' + soglia + ' gg)</label>' +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("📜", "Nessuna certificazione", "Registra RSPP, antincendio, primo soccorso, preposti e altre abilitazioni con le loro scadenze.",
            '<button class="btn btn-primary" id="empty-add">＋ Aggiungi certificazione</button>')
        });
      bind(wrap);
      wrap.querySelector("#solo-scadenze").addEventListener("change", function (e) {
        state.soloScadenze = e.target.checked; renderCertificazioni();
      });
    }

    function openCertificazioneForm(c) {
      const fields = [
        { name: "lavoratore", label: "Lavoratore / ruolo", type: "text", required: true, placeholder: "Es. Mario Rossi — addetto antincendio" },
        { name: "tipo", label: "Tipologia", type: "select", options: TIPI_CERT, required: true },
        { name: "dataRilascio", label: "Data rilascio", type: "date" },
        { name: "scadenza", label: "Scadenza", type: "date", hint: "Se la certificazione ha scadenza (es. aggiornam. quinquennale)" },
        { name: "ente", label: "Ente formatore" },
        { name: "durataOre", label: "Ore di formazione", type: "number", min: 0 },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: c ? "Modifica certificazione" : "Nuova certificazione",
        fields: fields,
        values: c || {},
        onSave: function (v) {
          if (c) { FHSE.store.updateItem("certificazioni", c.id, v); ui.toast("Certificazione aggiornata", "ok"); }
          else { FHSE.store.addItem("certificazioni", v); ui.toast("Certificazione registrata", "ok"); }
          renderContent();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderContent(); }, 200));
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          const item = (state.tab === "corsi" ? ds.formazione : ds.certificazioni).find(function (x) { return x.id === b.dataset.edit; });
          if (state.tab === "corsi") openCorsoForm(item); else openCertificazioneForm(item);
        });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare il record?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem(state.tab === "corsi" ? "formazione" : "certificazioni", b.dataset.del);
            ui.toast("Record eliminato", "ok");
            renderContent();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () {
        if (state.tab === "corsi") openCorsoForm(null); else openCertificazioneForm(null);
      });
    }

    function renderContent() {
      if (state.tab === "corsi") renderCorsi(); else renderCertificazioni();
    }
    renderContent();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && (po.coll === "certificazioni" || po.coll === "formazione")) {
      const tab = po.coll === "certificazioni" ? "certificazioni" : "corsi";
      const chip = root.querySelector('#tabs .chip[data-tab="' + tab + '"]');
      if (chip) chip.click();
      const rec = (tab === "corsi" ? FHSE.store.getData().formazione : FHSE.store.getData().certificazioni).find(function (x) { return x.id === po.id; });
      if (rec) { if (tab === "corsi") openCorsoForm(rec); else openCertificazioneForm(rec); }
    }
  }
};