/* ============================================================
   views/adempimenti.js — Obblighi di legge e scadenze normative
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.adempimenti = {
  title: "Obblighi di legge",
  subtitle: "Adempimenti normativi, periodicità e stato di conformità",

  CATEGORIE: ["sicurezza", "impianti", "ambientale", "documentazione"],
  STATI: ["da_pianificare", "in_corso", "conforme", "scaduto", "esonerato"],

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const soglia = ds.preferenze.sogliaScadenzaGiorni || 60;
    const state = { q: "", cat: "", stato: "" };

    function statoBadge(s) {
      const map = {
        da_pianificare: ["Da pianificare", "warn"],
        in_corso: ["In corso", "info"],
        conforme: ["Conforme", "ok"],
        scaduto: ["Scaduto", "danger"],
        esonerato: ["Esonerato", "muted"]
      };
      const m = map[s] || ["—", "muted"];
      return ui.badge(m[0], m[1]);
    }
    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    function rows() {
      let list = ds.adempimenti;
      if (state.q) list = list.filter(function (a) {
        return [a.titolo, a.riferimentoNormativo, a.note, a.responsabile].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.cat) list = list.filter(function (a) { return a.categoria === state.cat; });
      if (state.stato) list = list.filter(function (a) { return a.stato === state.stato; });
      return list;
    }

    function renderTable() {
      const list = rows();
      const cols = [
        { key: "titolo", label: "Adempimento", render: function (a) { return "<strong>" + U.esc(a.titolo) + "</strong>"; } },
        { key: "categoria", label: "Ambito", render: function (a) {
            const kind = a.categoria === "sicurezza" ? "danger" : a.categoria === "impianti" ? "warn" : a.categoria === "ambientale" ? "ok" : "info";
            return ui.badge(a.categoria || "—", kind);
          } },
        { key: "riferimentoNormativo", label: "Riferimento normativo" },
        { key: "periodicità", label: "Periodicità / scadenza" },
        { key: "stato", label: "Stato", render: function (a) { return statoBadge(a.stato); } },
        { key: "ultimaEsecuzione", label: "Ultima esecuzione", render: function (a) { return a.ultimaEsecuzione ? U.formatDate(a.ultimaEsecuzione) : "—"; } },
        { key: "prossimaScadenza", label: "Prossima scadenza", render: function (a) { return ui.scadenzaBadge(a.prossimaScadenza, soglia); } },
        { key: "responsabile", label: "Responsabile" },
        { key: "_az", label: "", width: "150px", render: function (a) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm btn-success" data-done="' + a.id + '" title="Segna eseguito oggi">✔ Eseguito</button>' +
              '<button class="btn btn-sm" data-edit="' + a.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + a.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca adempimento, norma…">' +
          '<select class="filter-select" id="filtro-cat"><option value="">Tutti gli ambiti</option>' +
            FHSE.views.adempimenti.CATEGORIE.map(function (c) { return '<option' + (state.cat === c ? " selected" : "") + ">" + c + "</option>"; }).join("") +
          "</select>" +
          '<select class="filter-select" id="filtro-stato"><option value="">Tutti gli stati</option>' +
            FHSE.views.adempimenti.STATI.map(function (s) {
              return '<option value="' + s + '"' + (state.stato === s ? " selected" : "") + ">" + statoBadge(s).replace(/<[^>]+>/g, "") + "</option>";
            }).join("") +
          "</select>" +
          '<div class="spacer"></div><div class="muted small">Totale: ' + U.formatNum(list.length) + "</div>" +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("📋", "Nessun adempimento", "Ricarica l'elenco standard degli obblighi di legge.",
            '<button class="btn btn-primary" id="empty-seed">📋 Ricarica obblighi standard</button>')
        });
      bind(wrap);
      const es = wrap.querySelector("#empty-seed");
      if (es) es.addEventListener("click", function () {
        FHSE.store.getData().adempimenti = FHSE.store.seedAdempimenti();
        FHSE.store.commit();
        ui.toast("Obblighi standard ripristinati", "ok");
        renderTable();
      });
    }

    function openForm(a) {
      const fields = [
        { name: "titolo", label: "Adempimento", type: "text", required: true, full: true },
        { name: "riferimentoNormativo", label: "Riferimento normativo", type: "text", full: true, placeholder: "Es. D.Lgs. 81/2008 art. 28" },
        { name: "categoria", label: "Ambito", type: "select", options: FHSE.views.adempimenti.CATEGORIE },
        { name: "stato", label: "Stato", type: "select", options: FHSE.views.adempimenti.STATI.map(function (s) {
            return { value: s, label: statoBadge(s).replace(/<[^>]+>/g, "") };
          }) },
        { name: "periodicità", label: "Periodicità / scadenza", type: "text", full: true, placeholder: "Es. annuale, quinquennale, a ogni cambio…" },
        { name: "ultimaEsecuzione", label: "Ultima esecuzione", type: "date" },
        { name: "prossimaScadenza", label: "Prossima scadenza", type: "date" },
        { name: "responsabile", label: "Responsabile", type: "text" },
        { name: "note", label: "Note operative", type: "textarea", full: true }
      ];
      ui.formModal({
        title: a ? "Modifica adempimento" : "Nuovo adempimento",
        size: "modal-lg",
        fields: fields,
        values: a || { categoria: "sicurezza", stato: "da_pianificare" },
        onSave: function (v) {
          if (a) { FHSE.store.updateItem("adempimenti", a.id, v); ui.toast("Adempimento aggiornato", "ok"); }
          else { FHSE.store.addItem("adempimenti", v); ui.toast("Adempimento aggiunto", "ok"); }
          renderTable();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderTable(); }, 200));
      const fc = wrap.querySelector("#filtro-cat");
      if (fc) fc.addEventListener("change", function (e) { state.cat = e.target.value; renderTable(); });
      const fs = wrap.querySelector("#filtro-stato");
      if (fs) fs.addEventListener("change", function (e) { state.stato = e.target.value; renderTable(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openForm(ds.adempimenti.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-done]").forEach(function (b) {
        b.addEventListener("click", function () {
          const a = FHSE.store.getItem("adempimenti", b.dataset.done);
          if (!a) return;
          const oggi = U.todayISO();
          FHSE.store.updateItem("adempimenti", a.id, { ultimaEsecuzione: oggi, stato: "conforme" });
          ui.toast("Adempimento segnato come eseguito", "ok");
          renderTable();
        });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare l'adempimento?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem("adempimenti", b.dataset.del);
            ui.toast("Adempimento eliminato", "ok");
            renderTable();
          });
        });
      });
    }

    root.innerHTML =
      '<div class="card" style="margin-bottom:16px"><h3>📜 Quadro normativo di riferimento</h3>' +
      '<div class="card-sub" style="margin:0">L\'elenco precaricato copre i principali obblighi per un\'azienda Facility/HSE in Italia: ' +
      '<strong>D.Lgs. 81/2008</strong> (DVR, RSPP/RLS, formazione, DPI, sorveglianza sanitaria), ' +
      '<strong>D.P.R. 74/2013 e D.M. 37/2022</strong> (impianti termici), <strong>D.P.R. 430/2020</strong> (ascensori), ' +
      '<strong>D.Lgs. 152/2006</strong> (rifiuti), <strong>D.Lgs. 192/2005</strong> (APE), <strong>D.P.R. 1124/1965</strong> (INAIL), ' +
      'GDPR per videosorveglianza. Personalizza stati, periodicità e responsabilità secondo il tuo sistema di gestione.' +
      "</div></div>" +
      '<div id="content"></div>';
    renderTable();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "adempimenti") {
      const rec = FHSE.store.getData().adempimenti.find(function (x) { return x.id === po.id; });
      if (rec) openForm(rec);
    }
  }
};