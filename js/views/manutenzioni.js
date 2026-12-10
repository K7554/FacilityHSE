/* ============================================================
   views/manutenzioni.js — Piano manutenzioni e storico interventi
   Riferimenti: D.P.R. 74/2013, D.M. 37/2022, DPR 430/2020, CEI
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.manutenzioni = {
  title: "Manutenzioni",
  subtitle: "Piano(manutenzioni programmate) e storico interventi",

  TIPI: ["Impianto termico/caldaia", "Climatizzazione/ventilazione", "Elettrico", "Ascensore", "Scariche atmosferiche", "Antincendio", "Trattamento acque", "Struttura/impianti civili", "Altro"],

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const soglia = ds.preferenze.sogliaScadenzaGiorni || 60;
    const state = { tab: "piano", q: "", sede: "" };

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<div class="chips" id="tabs">' +
          '<button class="chip active" data-tab="piano">📅 Piano manutenzioni</button>' +
          '<button class="chip" data-tab="interventi">🧾 Storico interventi</button>' +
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
      if (state.tab === "piano") openManutenzioneForm(null); else openInterventoForm(null);
    });

    /* ================= Piano manutenzioni ================= */
    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }
    function statoManutenzione(m) {
      if (!m.prossimaScadenza) return { kind: "muted", label: "—" };
      const d = U.daysUntil(m.prossimaScadenza);
      if (d < 0) return { kind: "danger", label: "Scaduto di " + Math.abs(d) + " gg" };
      if (d <= soglia) return { kind: "warn", label: "Tra " + d + " gg" };
      return { kind: "ok", label: "Regolare" };
    }
    function calcolaProssima(ultima, frequenzaGiorni) {
      if (!ultima || !frequenzaGiorni) return "";
      return U.addDaysISO(ultima, Number(frequenzaGiorni));
    }

    function renderPiano() {
      let list = ds.manutenzioni;
      if (state.q) list = list.filter(function (m) {
        return [m.impianto, m.descrizione, nomeSede(m.sede), m.responsabile].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.sede) list = list.filter(function (m) { return m.sede === state.sede; });
      list = U.sortBy(list, function (m) { return m.prossimaScadenza || "9999"; }, "asc");

      const cols = [
        { key: "impianto", label: "Impianto / servizio", render: function (m) { return "<strong>" + U.esc(m.impianto || m.descrizione || "—") + "</strong>"; } },
        { key: "sede", label: "Sede", render: function (m) { return U.esc(nomeSede(m.sede) || "—"); } },
        { key: "descrizione", label: "Descrizione" },
        { key: "frequenza", label: "Frequenza", align: "right", render: function (m) { return m.frequenzaGiorni ? (m.frequenzaGiorni + " gg") : "—"; } },
        { key: "ultima", label: "Ultima esecuzione", render: function (m) { return m.ultimaEsecuzione ? U.formatDate(m.ultimaEsecuzione) : "—"; } },
        { key: "prossima", label: "Prossima scadenza", render: function (m) {
            return (m.prossimaScadenza ? U.formatDate(m.prossimaScadenza) : "—") + " " + ui.badge(statoManutenzione(m).label, statoManutenzione(m).kind);
          } },
        { key: "responsabile", label: "Responsabile" },
        { key: "_docs", label: "Allegati", width: "90px", render: function (m) { return FHSE.docsUI.button("manutenzioni", m.id, (m._docs || []).length); } },
        { key: "_az", label: "", width: "150px", render: function (m) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm btn-success" data-done="' + m.id + '" title="Segna come eseguita oggi">✔ Eseguita</button>' +
              '<button class="btn btn-sm" data-edit="' + m.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + m.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML = toolbarSedi() + ui.table(cols, list, {
        emptyHTML: ui.emptyState("🔧", "Piano manutenzioni vuoto", "Aggiungi impianti e servizi programmati.",
          '<button class="btn btn-primary" id="empty-add">＋ Aggiungi</button>')
      });
      bind(wrap);
    }

    function toolbarSedi() {
      return '<div class="toolbar">' +
        '<input class="search-input" id="q" placeholder="🔍 Cerca impianto, descrizione…">' +
        '<select class="filter-select" id="filtro-sede"><option value="">Tutte le sedi</option>' +
          ds.sedi.map(function (s) { return '<option value="' + s.id + '">' + U.esc(s.nome) + "</option>"; }).join("") +
        "</select></div>";
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderPiano(); }, 200));
      const fs = wrap.querySelector("#filtro-sede");
      if (fs) fs.addEventListener("change", function (e) { state.sede = e.target.value; renderPiano(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openManutenzioneForm(ds.manutenzioni.find(function (m) { return m.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-done]").forEach(function (b) {
        b.addEventListener("click", function () { segnaEseguita(b.dataset.done); });
      });
      wrap.querySelectorAll("[data-docs]").forEach(function (b) {
        b.addEventListener("click", function () {
          const parts = b.dataset.docs.split("|");
          FHSE.docsUI.open(parts[0], parts[1]);
        });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare la manutenzione pianificata?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem("manutenzioni", b.dataset.del);
            ui.toast("Manutenzione rimossa", "ok");
            renderPiano();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openManutenzioneForm(null); });
    }

    function segnaEseguita(id) {
      const m = FHSE.store.getItem("manutenzioni", id);
      if (!m) return;
      const oggi = U.todayISO();
      const prossima = calcolaProssima(oggi, m.frequenzaGiorni);
      FHSE.store.updateItem("manutenzioni", id, { ultimaEsecuzione: oggi, prossimaScadenza: prossima });
      FHSE.store.addItem("interventi", {
        data: oggi, tipo: "Manutenzione programmata",
        descrizione: m.impianto + (m.descrizione ? " — " + m.descrizione : ""),
        sede: m.sede, manutentore: m.manutentore || "", costo: "", esito: "Eseguita (registrazione rapida)"
      });
      ui.toast("Manutenzione segnata come eseguita; intervento registrato", "ok");
      renderPiano();
    }

    function openManutenzioneForm(m) {
      const fields = [
        { name: "impianto", label: "Impianto / servizio", type: "select", options: FHSE.views.manutenzioni.TIPI, required: true },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "— Tutte / non specificata —" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "descrizione", label: "Descrizione intervento", type: "textarea", full: true, placeholder: "Es. Controllo efficienza caldaia, verifica cerniere, pulizia filtri…" },
        { name: "frequenzaGiorni", label: "Frequenza (giorni)", type: "number", min: 1, hint: "Es. 180 per semestrale, 365 per annuale" },
        { name: "ultimaEsecuzione", label: "Ultima esecuzione", type: "date" },
        { name: "prossimaScadenza", label: "Prossima scadenza", type: "date", hint: "Si aggiorna da sola quando segni l'intervanto come eseguito" },
        { name: "manutentore", label: "Manutentore / ditta", type: "text" },
        { name: "responsabile", label: "Responsabile interno", type: "text" },
        { name: "note", label: "Note normative / contrattuali", type: "textarea", full: true, placeholder: "Es. D.P.R. 74/2013, contratto n…, libretto impianto…" }
      ];
      ui.formModal({
        title: m ? "Modifica manutenzione" : "Nuova manutenzione pianificata",
        fields: fields,
        values: m || { frequenzaGiorni: 365 },
        onSave: function (v) {
          if (v.ultimaEsecuzione && v.frequenzaGiorni && !v.prossimaScadenza) {
            v.prossimaScadenza = calcolaProssima(v.ultimaEsecuzione, v.frequenzaGiorni);
          }
          if (m) { FHSE.store.updateItem("manutenzioni", m.id, v); ui.toast("Manutenzione aggiornata", "ok"); }
          else { FHSE.store.addItem("manutenzioni", v); ui.toast("Manutenzione pianificata", "ok"); }
          renderPiano();
        }
      });
    }

    /* ================= Storico interventi ================= */
    function renderInterventi() {
      let list = ds.interventi;
      if (state.q) list = list.filter(function (i) {
        return [i.descrizione, i.tipo, i.manutentore, nomeSede(i.sede)].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      list = U.sortBy(list, function (i) { return i.data || ""; }, "desc");

      const cols = [
        { key: "data", label: "Data", render: function (i) { return i.data ? U.formatDate(i.data) : "—"; } },
        { key: "tipo", label: "Tipo", render: function (i) { return ui.badge(i.tipo || "—", i.tipo === "Urgenza" ? "danger" : "info"); } },
        { key: "descrizione", label: "Descrizione" },
        { key: "sede", label: "Sede", render: function (i) { return U.esc(nomeSede(i.sede) || "—"); } },
        { key: "manutentore", label: "Manutentore" },
        { key: "costo", label: "Costo", align: "right", render: function (i) { return i.costo ? U.formatEuro(i.costo) : "—"; } },
        { key: "esito", label: "Esito" },
        { key: "_az", label: "", width: "90px", render: function (i) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + i.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + i.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML = '<div class="toolbar">' +
        '<input class="search-input" id="q" placeholder="🔍 Cerca intervento…">' +
        '<div class="spacer"></div>' +
        '<div class="muted small">Totale interventi: ' + U.formatNum(list.length) +
        (list.reduce(function (s, i) { return s + (Number(i.costo) || 0); }, 0) > 0 ? " · Costo registrato: " + U.formatEuro(list.reduce(function (s, i) { return s + (Number(i.costo) || 0); }, 0)) : "") +
        "</div></div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("🧾", "Nessun intervento registrato", "Registra qui gli interventi eseguiti (anche quelli generati dal piano).")
        });
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderInterventi(); }, 200));
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openInterventoForm(ds.interventi.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare l'intervento?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem("interventi", b.dataset.del);
            ui.toast("Intervento eliminato", "ok");
            renderInterventi();
          });
        });
      });
    }

    function openInterventoForm(i) {
      const fields = [
        { name: "data", label: "Data", type: "date", required: true, value: U.todayISO() },
        { name: "tipo", label: "Tipo", type: "select", options: ["Manutenzione programmata", "Manutenzione", "Riparazione", "Urgenza", "Verifica di legge", "Colloquio tecnico"] },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "descrizione", label: "Descrizione", type: "textarea", full: true, required: true },
        { name: "manutentore", label: "Manutentore / ditta", type: "text" },
        { name: "costo", label: "Costo (€)", type: "number", min: 0 },
        { name: "esito", label: "Esito", type: "text", full: true, placeholder: "Es. ripristinato, in attesa materiali, conforme…" }
      ];
      ui.formModal({
        title: i ? "Modifica intervento" : "Nuovo intervento",
        fields: fields,
        values: i || { data: U.todayISO(), tipo: "Manutenzione" },
        onSave: function (v) {
          if (i) { FHSE.store.updateItem("interventi", i.id, v); ui.toast("Intervento aggiornato", "ok"); }
          else { FHSE.store.addItem("interventi", v); ui.toast("Intervento registrato", "ok"); }
          renderInterventi();
        }
      });
    }

    function renderContent() {
      if (state.tab === "piano") renderPiano(); else renderInterventi();
    }
    renderContent();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "manutenzioni") {
      const m = ds.manutenzioni.find(function (x) { return x.id === po.id; });
      if (m) openManutenzioneForm(m);
    }
  }
};