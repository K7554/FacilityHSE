/* ============================================================
   views/persone.js — Anagrafica personale e nomine/deleghe
   Manuale cap. 04:organigrammi e nomine; RLS eletto, non nominato
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.persone = {
  title: "Persone e nomine",
  subtitle: "Anagrafica del personale, mansioni, nomine e deleghe (D.Lgs. 81/08, art. 16)",

  RUOLI: ["RSPP", "ASPP", "Preposto", "Dirigente", "Addetto antincendio", "Addetto primo soccorso",
          "RLS (elezione lavoratori)", "Delega ex art. 16 D.Lgs. 81/08", "CSP", "CSE",
          "Terzo responsabile impianto termico", "Addetto emergenze", "Medico competente (esterno)", "Altro"],

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const store = FHSE.store;
    const ds = store.getData();
    const state = { tab: "persone", q: FHSE.app.consumeSearch("persone") || "" };
    const canWrite = store.canWrite();

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<div class="chips" id="tabs">' +
          '<button class="chip active" data-tab="persone">👤 Personale</button>' +
          '<button class="chip" data-tab="nomine">📜 Nomine e deleghe</button>' +
        "</div>" +
        '<div class="spacer"></div>' +
        (canWrite ? '<button class="btn btn-primary" id="btn-add">＋ Nuovo record</button>' : '<span class="badge badge-muted">sola lettura</span>') +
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
    const btnAdd = root.querySelector("#btn-add");
    if (btnAdd) btnAdd.addEventListener("click", function () {
      if (state.tab === "persone") openPersonaForm(null); else openNominaForm(null);
    });

    function nomePersona(id) {
      const p = ds.persone.find(function (x) { return x.id === id; });
      return p ? p.nome : "—";
    }
    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    /* ---------- Persone ---------- */
    function renderPersone() {
      let list = ds.persone;
      if (state.q) list = list.filter(function (p) {
        return [p.nome, p.codice, p.societa, p.reparto, p.mansione, p.sede].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      list = U.sortBy(list, function (p) { return p.nome || ""; }, "asc");

      const cols = [
        { key: "code", label: "Codice", width: "100px", render: function (p) { return '<span class="muted small">' + U.esc(p.code || "") + "</span>"; } },
        { key: "nome", label: "Nome e cognome", render: function (p) { return "<strong>" + U.esc(p.nome) + "</strong>"; } },
        { key: "societa", label: "Società" },
        { key: "sede", label: "Sede", render: function (p) { return U.esc(nomeSede(p.sede) || p.sede || "—"); } },
        { key: "reparto", label: "Reparto" },
        { key: "mansione", label: "Mansione" },
        { key: "stato", label: "Stato", render: function (p) {
            const s = p.stato || "attivo";
            return ui.badge(s, s === "attivo" ? "ok" : s === "sospeso" ? "warn" : "muted");
          } },
        { key: "dataAssunzione", label: "Assunzione", render: function (p) { return p.dataAssunzione ? U.formatDate(p.dataAssunzione) : "—"; } },
        { key: "_az", label: "", width: "90px", render: function (p) {
            if (!canWrite) return "";
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + p.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + p.id + '" title="Archivia">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML = '<div class="toolbar"><input class="search-input" id="q" placeholder="🔍 Cerca persona, mansione, reparto…"></div>' +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("👤", "Nessuna persona registrata", "Registra il personale per matrix formazione, nomine e idoneità.",
            canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Aggiungi persona</button>' : "")
        });
      bind(wrap);
    }

    function openPersonaForm(p) {
      const fields = [
        { name: "nome", label: "Nome e cognome", type: "text", required: true },
        { name: "societa", label: "Società / datore", type: "text" },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "reparto", label: "Reparto / area", type: "text" },
        { name: "mansione", label: "Mansione primaria", type: "text" },
        { name: "stato", label: "Stato occupazionale", type: "select", options: ["attivo", "sospeso", "cessato"] },
        { name: "dataAssunzione", label: "Data assunzione", type: "date" },
        { name: "contatti", label: "Recapiti di lavoro", type: "text", full: true, hint: "Solo recapiti lavorativi; evitare dati personali non necessari (minimizzazione GDPR)" },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: p ? "Modifica persona" : "Nuova persona",
        fields: fields,
        values: p || { stato: "attivo" },
        onSave: function (v) {
          const res = p ? store.updateItem("persone", p.id, v) : store.addItem("persone", v);
          if (!res) return false;
          ui.toast(p ? "Persona aggiornata" : "Persona registrata", "ok");
          renderContent();
        }
      });
    }

    /* ---------- Nomine ---------- */
    function renderNomine() {
      let list = ds.nomine;
      if (state.q) list = list.filter(function (n) {
        return [nomePersona(n.personaId), n.ruoloCode, n.stato, n.nominante].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      list = U.sortBy(list, function (n) { return n.effectiveFrom || ""; }, "desc");

      const cols = [
        { key: "code", label: "Codice", width: "100px", render: function (n) { return '<span class="muted small">' + U.esc(n.code || "") + "</span>"; } },
        { key: "personaId", label: "Persona", render: function (n) { return "<strong>" + U.esc(nomePersona(n.personaId)) + "</strong>"; } },
        { key: "ruoloCode", label: "Ruolo / incarico", render: function (n) { return ui.badge(n.ruoloCode, n.ruoloCode.indexOf("RLS") === 0 ? "purple" : "accent"); } },
        { key: "perimetro", label: "Perimetro (sedi)", render: function (n) {
            const ids = Array.isArray(n.perimetroSedi) ? n.perimetroSedi : [];
            return ids.length ? ids.map(function (i) { return U.esc(nomeSede(i) || "?"); }).join(", ") : "—";
          } },
        { key: "effectiveFrom", label: "Decorrenza", render: function (n) { return n.effectiveFrom ? U.formatDate(n.effectiveFrom) : "—"; } },
        { key: "effectiveTo", label: "Fine", render: function (n) { return n.effectiveTo ? U.formatDate(n.effectiveTo) : "—"; } },
        { key: "stato", label: "Stato", render: function (n) {
            const s = n.stato || "in_vigore";
            return ui.badge(s, s === "in_vigore" ? "ok" : s === "revocato" ? "danger" : s === "scaduto" ? "warn" : "muted");
          } },
        { key: "nominante", label: "Nominante / fonte" },
        { key: "_az", label: "", width: "90px", render: function (n) {
            if (!canWrite) return "";
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + n.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + n.id + '" title="Archivia">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="card no-print" style="margin-bottom:14px"><div class="card-sub" style="margin:0">' +
        "⚠️ <strong>Nota governance:</strong> l'RLS è <em>eletto o designato dai lavoratori</em>: registrare il verbale, non emettere nomina datoriale. " +
        "La delega ex art. 16 D.Lgs. 81/08 richiede verifica umana di presupposti, poteri e autonomia; non delegare obblighi non delegabili. " +
        "Il software traccia e stampa, ma non sostituisce la responsabilità del datore di lavoro." +
        "</div></div>" +
        '<div class="toolbar"><input class="search-input" id="q" placeholder="🔍 Cerca nomina, ruolo…"></div>' +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("📜", "Nessuna nomina registrata", "Registra nomine, deleghe e incarichi con decorrenze e perimetri.",
            canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Aggiungi nomina</button>' : "")
        });
      bind(wrap);
    }

    function openNominaForm(n) {
      if (!ds.persone.length) { ui.toast("Registra prima almeno una persona", "warn"); return; }
      const fields = [
        { name: "personaId", label: "Persona", type: "select", required: true, options: ds.persone.map(function (p) { return { value: p.id, label: p.nome }; }) },
        { name: "ruoloCode", label: "Ruolo / incarico", type: "select", required: true, options: FHSE.views.persone.RUOLI },
        { name: "perimetroSedi", label: "Perimetro (sedi coinvolte)", type: "multi", options: ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; }), full: true },
        { name: "effectiveFrom", label: "Decorrenza", type: "date", required: true, value: U.todayISO() },
        { name: "effectiveTo", label: "Cessazione / fine incarico", type: "date", hint: "Lascia vuoto se senza fine determinata" },
        { name: "stato", label: "Stato", type: "select", options: ["bozza", "in_vigore", "revocato", "scaduto"] },
        { name: "nominante", label: "Nominante / fonte dell'incarico", type: "text", full: true, hint: "Es. verbale elezione RLS, deliberazione, contratto professionale" },
        { name: "documento", label: "Riferimento documento/verbale", type: "text" },
        { name: "note", label: "Note (poteri, risorse, verifiche presupposti)", type: "textarea", full: true }
      ];
      ui.formModal({
        title: n ? "Modifica nomina" : "Nuova nomina / delega",
        fields: fields,
        values: n || { stato: "bozza", effectiveFrom: U.todayISO() },
        onSave: function (v) {
          const res = n ? store.updateItem("nomine", n.id, v) : store.addItem("nomine", v);
          if (!res) return false;
          ui.toast(n ? "Nomina aggiornata" : "Nomina registrata", "ok");
          renderContent();
        }
      });
    }

    function bind(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderContent(); }, 200));
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          const item = (state.tab === "persone" ? ds.persone : ds.nomine).find(function (x) { return x.id === b.dataset.edit; });
          if (state.tab === "persone") openPersonaForm(item); else openNominaForm(item);
        });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({
            title: "Archiviare il record?", danger: true, okLabel: "Archivia",
            html: "La cancellazione è <strong>logica</strong>: il record finisce nell'Archivio (Impostazioni) ed è ripristinabile. L'audit trail conserva traccia."
          }).then(function (ok) {
            if (!ok) return;
            store.removeItem(state.tab === "persone" ? "persone" : "nomine", b.dataset.del);
            ui.toast("Record archiviato (ripristinabile da Impostazioni → Archivio)", "ok");
            renderContent();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () {
        if (state.tab === "persone") openPersonaForm(null); else openNominaForm(null);
      });
    }

    function renderContent() {
      if (state.tab === "persone") renderPersone(); else renderNomine();
    }
    renderContent();
  }
};