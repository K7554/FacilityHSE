/* ============================================================
   views/scadenziario.js — Scadenziario universale + motore ricorrenze
   Manuale cap. 03.03/03.04: unifica manutenzioni, verifiche di legge,
   certificazioni, DPI, garanzie, scadenze manuali; calendario mese + lista
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.scadenziario = {
  title: "Scadenziario",
  subtitle: "Scadenze universali: manutenzioni, verifiche di legge, certificazioni, DPI, garanzie",

  FONTI: ["Manutenzione", "Obbligo di legge", "Certificazione", "DPI", "Garanzia asset", "Manuale"],
  COLORI: { "Manutenzione": "#2563eb", "Obbligo di legge": "#dc2626", "Certificazione": "#7c3aed", "DPI": "#d97706", "Garanzia asset": "#0284c7", "Manuale": "#16a34a" },

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const store = FHSE.store;
    const ds = store.getData();
    const state = { q: FHSE.app.consumeSearch("scadenziario") || "", fonte: "", mese: U.todayISO().slice(0, 7), view: "calendario", giorno: "" };
    const canWrite = store.canWrite();
    const soglia = ds.preferenze.sogliaScadenzaGiorni || 60;

    /* ---------- aggregazione ---------- */
    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }
    function collect() {
      const rows = [];
      const push = function (fonte, iso, titolo, sub, sedeId, critico, coll, id) {
        if (!iso) return;
        rows.push({ fonte: fonte, iso: iso, titolo: titolo, sub: sub || "", sede: nomeSede(sedeId), critico: !!critico, coll: coll, id: id });
      };
      ds.manutenzioni.forEach(function (m) {
        push("Manutenzione", m.prossimaScadenza, m.impianto || m.descrizione, m.descrizione, m.sede, Number(m.frequenzaGiorni) <= 90, "manutenzioni", m.id);
      });
      ds.adempimenti.forEach(function (a) {
        push("Obbligo di legge", a.prossimaScadenza, a.titolo, a.riferimentoNormativo, null, a.stato === "scaduto", "adempimenti", a.id);
      });
      ds.certificazioni.forEach(function (c) {
        push("Certificazione", c.scadenza, c.tipo + " — " + (c.lavoratore || ""), c.ente, null, false, "certificazioni", c.id);
      });
      ds.dpi.forEach(function (d) {
        push("DPI", d.scadenzaVerifica, d.tipo, "Cat. " + (d.categoria || "—"), d.sede, d.categoria === "III", "dpi", d.id);
      });
      ds.asset.forEach(function (a) {
        push("Garanzia asset", a.fineGaranzia, a.nome, (a.produttore || "") + " " + (a.modello || ""), a.sede, false, "asset", a.id);
      });
      ds.scadenzeManuali.forEach(function (s) {
        if (s.archivedAt) return;
        push("Manuale", s.scadenza, s.titolo, s.origine + (s.responsabile ? " · " + s.responsabile : ""), null, s.criticita === "alta", "scadenzeManuali", s.id);
      });
      return rows;
    }

    function filtered() {
      let rows = collect();
      if (state.fonte) rows = rows.filter(function (r) { return r.fonte === state.fonte; });
      if (state.q) rows = rows.filter(function (r) {
        return [r.titolo, r.sub, r.sede, r.fonte].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.giorno) rows = rows.filter(function (r) { return r.iso === state.giorno; });
      return U.sortBy(rows, function (r) { return r.iso; }, "asc");
    }

    /* ---------- calendario mese ---------- */
    function renderCalendario() {
      const [y, m] = state.mese.split("-").map(Number);
      const first = new Date(y, m - 1, 1);
      const startWeekday = (first.getDay() + 6) % 7; // lunedì = 0
      const daysInMonth = new Date(y, m, 0).getDate();
      const rows = filtered();
      const counts = {};
      rows.forEach(function (r) { counts[r.iso] = (counts[r.iso] || 0) + 1; });
      const todayIso = U.todayISO();

      let cells = "";
      for (let i = 0; i < startWeekday; i++) cells += '<td class="cal-empty"></td>';
      let dow = startWeekday;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        const n = counts[iso] || 0;
        const cls = ["cal-day"];
        if (iso === todayIso) cls.push("today");
        if (n) cls.push("has");
        if (iso === state.giorno) cls.push("selected");
        cells += '<td class="' + cls.join(" ") + '" data-iso="' + iso + '"><div class="cal-num">' + d + "</div>" +
          (n ? '<div class="cal-badge">' + n + "</div>" : "") + "</td>";
        dow++;
        if (dow % 7 === 0) { cells += "</tr><tr>"; dow = 0; }
      }
      while (dow % 7 !== 0) { cells += '<td class="cal-empty"></td>'; dow++; }
      cells += "</tr>";

      const prev = state.mese === todayIso.slice(0, 7) ? state.mese : shiftMonth(state.mese, -1);
      return '<div class="card"><div class="card-head"><h3>' + U.esc(meseLabel(state.mese)) + "</h3>" +
        '<div class="toolbar" style="margin:0">' +
          '<button class="btn btn-sm" id="cal-prev">◀</button>' +
          '<button class="btn btn-sm" id="cal-today">Oggi</button>' +
          '<button class="btn btn-sm" id="cal-next">▶</button>' +
          '<span class="muted small" style="margin-left:8px">' + U.formatNum(rows.length) + " scadenze nel mese filtrato</span>" +
        "</div></div>" +
        '<table class="cal-grid"><thead><tr>' + ["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map(function (d) { return "<th>" + d + "</th>"; }).join("") + "</tr></thead><tbody>" + cells + "</tbody></table>" +
        '<div class="legend">' + FHSE.views.scadenziario.FONTI.map(function (f) {
          return '<span class="legend-item"><span class="dot" style="background:' + FHSE.views.scadenziario.COLORI[f] + '"></span>' + f + "</span>";
        }).join("") + "</div></div>";
    }

    function shiftMonth(ym, delta) {
      const [y, m] = ym.split("-").map(Number);
      const d = new Date(y, m - 1 + delta, 1);
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    }
    function meseLabel(ym) {
      const [y, m] = ym.split("-").map(Number);
      const names = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
      return names[m - 1] + " " + y;
    }

    /* ---------- lista ---------- */
    function renderLista() {
      const rows = filtered();
      const cols = [
        { key: "fonte", label: "Fonte", render: function (r) {
            return '<span class="badge" style="background:' + FHSE.views.scadenziario.COLORI[r.fonte] + '22;color:' + FHSE.views.scadenziario.COLORI[r.fonte] + '">' + U.esc(r.fonte) + "</span>";
          } },
        { key: "iso", label: "Scadenza", render: function (r) { return U.formatDate(r.iso) + " " + ui.scadenzaBadge(r.iso, soglia); } },
        { key: "titolo", label: "Oggetto", render: function (r) { return "<strong>" + U.esc(r.titolo) + "</strong>"; } },
        { key: "sub", label: "Dettaglio" },
        { key: "sede", label: "Sede", render: function (r) { return U.esc(r.sede || "—"); } }
      ];
      return ui.table(cols, rows, {
        emptyHTML: ui.emptyState("📅", "Nessuna scadenza nel filtro corrente", "Modifica filtri o aggiungi una scadenza manuale.",
          canWrite ? '<button class="btn btn-primary" id="empty-add">＋ Scadenza manuale</button>' : "")
      });
    }

    /* ---------- scadenze manuali ---------- */
    function renderManuali() {
      const list = ds.scadenzeManuali.filter(function (s) { return !s.archivedAt; });
      const cols = [
        { key: "code", label: "Codice", width: "100px", render: function (s) { return '<span class="muted small">' + U.esc(s.code || "") + "</span>"; } },
        { key: "titolo", label: "Titolo", render: function (s) { return "<strong>" + U.esc(s.titolo) + "</strong>"; } },
        { key: "origine", label: "Origine" },
        { key: "scadenza", label: "Scadenza", render: function (s) { return U.formatDate(s.scadenza) + " " + ui.scadenzaBadge(s.scadenza, soglia); } },
        { key: "ricorrenza", label: "Ricorrenza", render: function (s) { return s.ricorrenza || "una tantum"; } },
        { key: "responsabile", label: "Responsabile" },
        { key: "_az", label: "", width: "90px", render: function (s) {
            if (!canWrite) return "";
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + s.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + s.id + '" title="Archivia">🗑</button></span>';
          } }
      ];
      return '<div class="card"><div class="card-head"><h3>Scadenze manuali e ricorrenze</h3>' +
        (canWrite ? '<button class="btn btn-primary btn-sm" id="btn-add-manuale">＋ Nuova</button>' : "") + "</div>" +
        ui.table(cols, list, { emptyHTML: '<div class="empty-state">Nessuna scadenza manuale</div>' }) + "</div>";
    }

    function openManualeForm(s) {
      const fields = [
        { name: "titolo", label: "Titolo scadenza", type: "text", required: true, full: true },
        { name: "origine", label: "Origine", type: "select", options: FHSE.views.scadenziario.FONTI },
        { name: "scadenza", label: "Prima scadenza", type: "date", required: true, value: U.todayISO() },
        { name: "ricorrenza", label: "Ricorrenza", type: "select", options: ["una tantum", "ogni 30 giorni", "ogni 90 giorni", "ogni 6 mesi", "ogni 12 mesi", "ogni 24 mesi", "fine mese"], hint: "Al completamento la scadenza successiva viene ricalcolata (motore ricorrenze cap. 03.04)" },
        { name: "responsabile", label: "Responsabile", type: "text" },
        { name: "criticita", label: "Criticità", type: "select", options: ["", "alta", "media", "bassa"] },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: s ? "Modifica scadenza" : "Nuova scadenza manuale",
        fields: fields,
        values: s || { origine: "Manuale" },
        onSave: function (v) {
          const res = s ? store.updateItem("scadenzeManuali", s.id, v) : store.addItem("scadenzeManuali", v);
          if (!res) return false;
          ui.toast(s ? "Scadenza aggiornata" : "Scadenza registrata", "ok");
          renderAll();
        }
      });
    }

    function renderAll() {
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca scadenza, oggetto, sede…">' +
          '<select class="filter-select" id="f-fonte"><option value="">Tutte le fonti</option>' +
            FHSE.views.scadenziario.FONTI.map(function (f) { return '<option' + (state.fonte === f ? " selected" : "") + ">" + f + "</option>"; }).join("") + "</select>" +
          '<div class="chips" id="view-chips">' +
            '<button class="chip' + (state.view === "calendario" ? " active" : "") + '" data-view="calendario">📅 Calendario</button>' +
            '<button class="chip' + (state.view === "lista" ? " active" : "") + '" data-view="lista">📋 Lista</button>' +
            (canWrite ? '<button class="chip' + (state.view === "manuali" ? " active" : "") + '" data-view="manuali">✍️ Manuali</button>' : "") +
          "</div>" +
          '<div class="spacer"></div>' +
        "</div>" +
        '<div id="body"></div>';
      const body = wrap.querySelector("#body");
      if (state.view === "calendario") body.innerHTML = renderCalendario();
      else if (state.view === "lista") body.innerHTML = renderLista();
      else body.innerHTML = renderManuali();

      const q = wrap.querySelector("#q");
      q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderAll(); }, 200));
      wrap.querySelector("#f-fonte").addEventListener("change", function (e) { state.fonte = e.target.value; state.giorno = ""; renderAll(); });
      wrap.querySelectorAll("#view-chips .chip").forEach(function (c) {
        c.addEventListener("click", function () { state.view = c.dataset.view; renderAll(); });
      });
      const prev = body.querySelector("#cal-prev"), next = body.querySelector("#cal-next"), tdy = body.querySelector("#cal-today");
      if (prev) prev.addEventListener("click", function () { state.mese = shiftMonth(state.mese, -1); state.giorno = ""; renderAll(); });
      if (next) next.addEventListener("click", function () { state.mese = shiftMonth(state.mese, 1); state.giorno = ""; renderAll(); });
      if (tdy) tdy.addEventListener("click", function () { state.mese = U.todayISO().slice(0, 7); state.giorno = ""; renderAll(); });
      /* Doppio clic sull'oggetto della scadenza: apre la scheda del record
         originale (manutenzione, obbligo, certificazione, DPI, asset, manuale).
         Sul calendario il doppio clic sulla cella apre la scheda se il giorno
         contiene un solo oggetto; con più oggetti filtra la lista. */
      body.querySelectorAll(".cal-day.has").forEach(function (td) {
        let clickTimer = null;
        td.addEventListener("click", function () {
          const iso = td.dataset.iso;
          if (clickTimer && clickTimer.iso === iso) {
            clearTimeout(clickTimer.t); clickTimer = null;
            openDayObjects(iso);
            return;
          }
          if (clickTimer) clearTimeout(clickTimer.t);
          clickTimer = { iso: iso, t: setTimeout(function () { clickTimer = null; selectDay(iso); }, 450) };
        });
      });
      if (state.view === "lista") {
        const rowsNow = filtered();
        body.querySelectorAll(".data-table tbody tr").forEach(function (tr, i) {
          tr.title = "Doppio clic: apri la scheda dell'oggetto";
          tr.setAttribute("data-no-row-edit", "1"); // il click singolo qui NON deve aprire l'edit (semantica doppio clic)
          tr.addEventListener("dblclick", function () { openRowScheda(rowsNow[i]); });
        });
      }
      if (state.view === "manuali") {
        const rowsNow = ds.scadenzeManuali.filter(function (s) { return !s.archivedAt; });
        body.querySelectorAll(".data-table tbody tr").forEach(function (tr, i) {
          tr.title = "Doppio clic: apri la scheda";
          tr.setAttribute("data-no-row-edit", "1"); // semantica doppio clic preservata
          tr.addEventListener("dblclick", function () { openManualeForm(rowsNow[i]); });
        });
      }
      const bm = wrap.querySelector("#btn-add-manuale");
      if (bm) bm.addEventListener("click", function () { openManualeForm(null); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openManualeForm(ds.scadenzeManuali.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Archiviare la scadenza?", danger: true, okLabel: "Archivia" }).then(function (ok) {
            if (!ok) return;
            store.removeItem("scadenzeManuali", b.dataset.del);
            ui.toast("Scadenza archiviata", "ok");
            renderAll();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openManualeForm(null); });
    }

    function selectDay(iso) {
      state.giorno = state.giorno === iso ? "" : iso;
      state.view = "lista";
      renderAll();
    }
    function openRowScheda(r) {
      if (!r || !r.id) { ui.toast("Scheda non disponibile per questa voce", "warn"); return; }
      if (r.coll === "scadenzeManuali") { openManualeForm(ds.scadenzeManuali.find(function (x) { return x.id === r.id; })); return; }
      FHSE.app.openRecord(r.coll, r.id);
    }
    function openDayObjects(iso) {
      const rows = filtered().filter(function (r) { return r.iso === iso; });
      if (rows.length === 1) openRowScheda(rows[0]);
      else if (rows.length > 1) {
        selectDay(iso);
        ui.toast("Più oggetti in questa data: doppio clic sulla riga in lista per aprire la scheda", "warn");
      }
    }

    root.innerHTML =
      '<div class="card no-print" style="margin-bottom:14px"><div class="card-sub" style="margin:0">' +
      "Scadenziario universale (cap. 03.03): unifica manutenzioni, obblighi di legge, certificazioni, DPI, garanzie e scadenze manuali. " +
      "Le scadenze legali non si spostano automaticamente per weekend/festività; un rinvio operativo non cancella il ritardo (cap. 03.04)." +
      "</div></div>" +
      '<div id="content"></div>';
    renderAll();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && po.coll === "scadenzeManuali") {
      const rec = ds.scadenzeManuali.find(function (x) { return x.id === po.id; });
      if (rec) openManualeForm(rec);
    }
  }
};