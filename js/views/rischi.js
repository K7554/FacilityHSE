/* ============================================================
   views/rischi.js — DVR: valutazione rischi (matrice 5×5) e DPI
   Riferimenti: D.Lgs. 81/2008 artt. 15-18, 28-29, 71, 74-78
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

/* Livello di rischio globale (usato anche dalla dashboard) */
FHSE.riskLevel = function (r) {
  const p = Number(r.probabilità) || 0, s = Number(r.severità) || 0;
  const v = p * s;
  if (v <= 0) return 0;
  if (v <= 4) return 1;   // basso
  if (v <= 9) return 2;   // medio
  if (v <= 14) return 3;  // alto
  return 4;               // critico
};
FHSE.riskLabel = function (level) {
  return ["—", "Basso", "Medio", "Alto", "Critico"][level] || "—";
};

FHSE.views.rischi = {
  title: "Valutazione rischi (DVR)",
  subtitle: "Registro rischi, matrice 5×5 e DPI — D.Lgs. 81/2008",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();
    const state = { tab: "rischi", q: "", livello: 0, sede: "" };

    root.innerHTML =
      '<div class="toolbar" style="margin-bottom:18px">' +
        '<div class="chips" id="tabs">' +
          '<button class="chip active" data-tab="rischi">⚠️ Registro rischi</button>' +
          '<button class="chip" data-tab="matrice">🎯 Matrice 5×5</button>' +
          '<button class="chip" data-tab="dpi">🦺 DPI</button>' +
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
      if (state.tab === "dpi") openDpiForm(null); else openRischioForm(null);
    });

    function nomeSede(id) {
      const s = ds.sedi.find(function (x) { return x.id === id; });
      return s ? s.nome : "";
    }

    /* ================= Registro rischi ================= */
    function filteredRischi() {
      let list = ds.rischi;
      if (state.q) list = list.filter(function (r) {
        return [r.pericolo, r.processo, r.misure, nomeSede(r.sede)].some(function (v) { return U.fuzzyMatch(v, state.q); });
      });
      if (state.livello) list = list.filter(function (r) { return FHSE.riskLevel(r) === state.livello; });
      if (state.sede) list = list.filter(function (r) { return r.sede === state.sede; });
      return U.sortBy(list, function (r) { return -(Number(r.probabilità) * Number(r.severità)); }, "asc");
    }

    function renderRischi() {
      const list = filteredRischi();
      const cols = [
        { key: "pericolo", label: "Pericolo / rischio", render: function (r) { return "<strong>" + U.esc(r.pericolo || "—") + "</strong>"; } },
        { key: "processo", label: "Processo / attività" },
        { key: "sede", label: "Sede", render: function (r) { return U.esc(nomeSede(r.sede) || "—"); } },
        { key: "probabilità", label: "P (1-5)", align: "center", render: function (r) { return ui.badge(String(r.probabilità || "—"), "muted"); } },
        { key: "severità", label: "S (1-5)", align: "center", render: function (r) { return ui.badge(String(r.severità || "—"), "muted"); } },
        { key: "livello", label: "Livello", render: function (r) {
            const lv = FHSE.riskLevel(r);
            return ui.badge(FHSE.riskLabel(lv), lv >= 4 ? "danger" : lv === 3 ? "warn" : lv === 2 ? "info" : "ok");
          } },
        { key: "misure", label: "Misure di prevenzione/protezione" },
        { key: "_az", label: "", width: "90px", render: function (r) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + r.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + r.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="toolbar">' +
          '<input class="search-input" id="q" placeholder="🔍 Cerca pericolo, processo, misura…">' +
          '<select class="filter-select" id="filtro-livello"><option value="">Tutti i livelli</option>' +
            [1,2,3,4].map(function (l) { return '<option value="' + l + '"' + (state.livello === l ? " selected" : "") + ">" + FHSE.riskLabel(l) + "</option>"; }).join("") +
          "</select>" +
          '<select class="filter-select" id="filtro-sede"><option value="">Tutte le sedi</option>' +
            ds.sedi.map(function (s) { return '<option value="' + s.id + '">' + U.esc(s.nome) + "</option>"; }).join("") +
          "</select>" +
          '<div class="spacer"></div><div class="muted small">Totale rischi: ' + U.formatNum(list.length) + "</div>" +
        "</div>" +
        ui.table(cols, list, {
          emptyHTML: ui.emptyState("⚠️", "Nessun rischio registrato", "Compila il registro rischi: è la base del DVR (art. 28-29 D.Lgs. 81/08).",
            '<button class="btn btn-primary" id="empty-add">＋ Aggiungi rischio</button>')
        });
      bindCommon(wrap);
    }

    /* ================= Matrice 5×5 ================= */
    function renderMatrice() {
      const wrap = root.querySelector("#content");
      wrap.innerHTML =
        '<div class="grid grid-2-1">' +
          '<div class="card"><h3>Matrice probabilità × severità</h3><div class="card-sub">Clicca su una cella per filtrare il registro rischi. P = probabilità (1 remoto → 5 quasi certo), S = severità (1 lieve → 5 gravissimo).</div>' +
            FHSE.views.rischi.matriceSintesi(ds.rischi, true) +
          "</div>" +
          '<div class="card"><h3>Distribuzione livelli</h3><div class="card-sub">Quanti rischi per livello (matrice 5×5 standard).</div>' +
            FHSE.ui.barChart([
              { label: "Critico", value: ds.rischi.filter(function (r) { return FHSE.riskLevel(r) === 4; }).length, kind: "danger" },
              { label: "Alto", value: ds.rischi.filter(function (r) { return FHSE.riskLevel(r) === 3; }).length, kind: "warn" },
              { label: "Medio", value: ds.rischi.filter(function (r) { return FHSE.riskLevel(r) === 2; }).length, kind: "" },
              { label: "Basso", value: ds.rischi.filter(function (r) { return FHSE.riskLevel(r) === 1; }).length, kind: "ok" }
            ]) +
          "</div>" +
        "</div>";
      wrap.querySelectorAll(".matrix td.cell").forEach(function (cell) {
        cell.addEventListener("click", function () {
          state.livello = Number(cell.dataset.level);
          root.querySelectorAll("#tabs .chip").forEach(function (x) { x.classList.remove("active"); });
          root.querySelector('[data-tab="rischi"]').classList.add("active");
          state.tab = "rischi";
          renderContent();
        });
      });
    }

    /* ================= DPI ================= */
    function renderDpi() {
      const list = ds.dpi;
      const cols = [
        { key: "tipo", label: "DPI", render: function (d) { return "<strong>" + U.esc(d.tipo || "—") + "</strong>"; } },
        { key: "categoria", label: "Categoria", render: function (d) { return ui.badge("Cat. " + (d.categoria || "—"), d.categoria === "III" ? "warn" : "info"); } },
        { key: "rischi", label: "Rischi coperti" },
        { key: "sede", label: "Sede", render: function (d) { return U.esc(nomeSede(d.sede) || "—"); } },
        { key: "quantità", label: "Q.tà", align: "right", render: function (d) { return d.quantità ? U.formatNum(d.quantità) : "—"; } },
        { key: "scadenzaVerifica", label: "Verifica/validità", render: function (d) { return FHSE.ui.scadenzaBadge(d.scadenzaVerifica, ds.preferenze.sogliaScadenzaGiorni); } },
        { key: "norma", label: "Riferimento" },
        { key: "_az", label: "", width: "90px", render: function (d) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + d.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + d.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#content");
      wrap.innerHTML = ui.table(cols, list, {
        emptyHTML: ui.emptyState("🦺", "Nessun DPI tracciato", "Registra i DPI forniti ai lavoratori (artt. 77-78 D.Lgs. 81/08; Reg. UE 2016/425).",
          '<button class="btn btn-primary" id="empty-add">＋ Aggiungi DPI</button>')
      });
      bindCommon(wrap);
    }

    function bindCommon(wrap) {
      const q = wrap.querySelector("#q");
      if (q) q.addEventListener("input", U.debounce(function (e) { state.q = e.target.value; renderContent(); }, 200));
      const fl = wrap.querySelector("#filtro-livello");
      if (fl) fl.addEventListener("change", function (e) { state.livello = Number(e.target.value); renderContent(); });
      const fs = wrap.querySelector("#filtro-sede");
      if (fs) fs.addEventListener("change", function (e) { state.sede = e.target.value; renderContent(); });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          const isDpi = state.tab === "dpi";
          const item = (isDpi ? ds.dpi : ds.rischi).find(function (x) { return x.id === b.dataset.edit; });
          if (isDpi) openDpiForm(item); else openRischioForm(item);
        });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          const isDpi = state.tab === "dpi";
          ui.confirmDialog({ title: "Eliminare il record?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem(isDpi ? "dpi" : "rischi", b.dataset.del);
            ui.toast("Record eliminato", "ok");
            renderContent();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () {
        if (state.tab === "dpi") openDpiForm(null); else openRischioForm(null);
      });
    }

    /* ================= Form rischi ================= */
    function openRischioForm(r) {
      const fields = [
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "processo", label: "Processo / attività", type: "text", placeholder: "Es. movimentazione carichi, lavoro in quota…" },
        { name: "pericolo", label: "Pericolo / rischio individuato", type: "text", required: true, full: true },
        { name: "probabilità", label: "Probabilità (P)", type: "select", options: FHSE.views.rischi.probOptions(), hint: "1 = remoto … 5 = quasi certo" },
        { name: "severità", label: "Severità (S)", type: "select", options: FHSE.views.rischi.sevOptions(), hint: "1 = lieve … 5 = gravissimo/mortale" },
        { name: "misure", label: "Misure di prevenzione e protezione", type: "textarea", full: true, placeholder: "Misure tecniche, organizzative, formativi, DPI…" },
        { name: "risiduo", label: "Rischio residuo atteso", type: "text", placeholder: "Es. Basso dopo le misure" },
        { name: "stato", label: "Stato", type: "select", options: ["da_valutare", "in_valutazione", "valutato", "misure_attive", "monitorare"] },
        { name: "note", label: "Note / riferimenti normativi", type: "textarea", full: true }
      ];
      ui.formModal({
        title: r ? "Modifica rischio" : "Nuovo rischio (DVR)",
        size: "modal-lg",
        fields: fields,
        values: r || { probabilità: 3, severità: 3, stato: "da_valutare" },
        onSave: function (v) {
          if (r) { FHSE.store.updateItem("rischi", r.id, v); ui.toast("Rischio aggiornato", "ok"); }
          else { FHSE.store.addItem("rischi", v); ui.toast("Rischio registrato nel DVR", "ok"); }
          renderContent();
        }
      });
    }
    function openDpiForm(d) {
      const fields = [
        { name: "tipo", label: "Tipo di DPI", type: "text", required: true, placeholder: "Es. calzature antinfortunistiche S3" },
        { name: "categoria", label: "Categoria (Reg. UE 2016/425)", type: "select", options: ["I", "II", "III"], hint: "Cat. III = rischi mortali/pericoli irreversibili" },
        { name: "rischi", label: "Rischi coperti", type: "text", full: true },
        { name: "sede", label: "Sede", type: "select", options: [{ value: "", label: "—" }].concat(ds.sedi.map(function (s) { return { value: s.id, label: s.nome }; })) },
        { name: "quantità", label: "Quantità in dotazione", type: "number", min: 0 },
        { name: "scadenzaVerifica", label: "Verifica/validità", type: "date", hint: "Se prevista verifica periodica" },
        { name: "norma", label: "Riferimento normativo", type: "text", placeholder: "Es. art. 77-78 D.Lgs. 81/08" },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: d ? "Modifica DPI" : "Nuovo DPI",
        fields: fields,
        values: d || {},
        onSave: function (v) {
          if (d) { FHSE.store.updateItem("dpi", d.id, v); ui.toast("DPI aggiornato", "ok"); }
          else { FHSE.store.addItem("dpi", v); ui.toast("DPI registrato", "ok"); }
          renderContent();
        }
      });
    }

    function renderContent() {
      if (state.tab === "matrice") renderMatrice();
      else if (state.tab === "dpi") renderDpi();
      else renderRischi();
    }
    renderContent();

    /* Apertura scheda da doppio clic in scadenziario / ricerca globale */
    const po = FHSE.app.consumeOpen();
    if (po && (po.coll === "dpi" || po.coll === "rischi")) {
      const tab = po.coll === "dpi" ? "dpi" : "rischi";
      const chip = root.querySelector('#tabs .chip[data-tab="' + tab + '"]');
      if (chip) chip.click();
      const rec = (tab === "dpi" ? FHSE.store.getData().dpi : FHSE.store.getData().rischi).find(function (x) { return x.id === po.id; });
      if (rec) { if (tab === "dpi") openDpiForm(rec); else openRischioForm(rec); }
    }
  },

  probOptions: function () {
    return [
      { value: 1, label: "1 — Remoto / improbabile" },
      { value: 2, label: "2 — Possibile / poco probabile" },
      { value: 3, label: "3 — Probabile / eventuale" },
      { value: 4, label: "4 — Quasi certo / frequente" },
      { value: 5, label: "5 — Certo / ricorrente" }
    ];
  },
  sevOptions: function () {
    return [
      { value: 1, label: "1 — Lieve (primo soccorso)" },
      { value: 2, label: "2 — Moderato (infortunio con prognosis buona)" },
      { value: 3, label: "3 — Grave (infortunio con prognosi riservata)" },
      { value: 4, label: "4 — Gravissimo (invalidante / inabilità)" },
      { value: 5, label: "5 — Mortale / esposizione a rischio grave" }
    ];
  },

  /* Matrice HTML condivisa (dashboard + vista dedicata) */
  matriceSintesi: function (rischi, interactive) {
    const counts = {};
    rischi.forEach(function (r) {
      const p = FHSE.utils.clamp(Number(r.probabilità) || 0, 1, 5);
      const s = FHSE.utils.clamp(Number(r.severità) || 0, 1, 5);
      counts[p + "_" + s] = (counts[p + "_" + s] || 0) + 1;
    });
    function levelClass(v) {
      if (v <= 4) return "risk-1";
      if (v <= 9) return "risk-2";
      if (v <= 14) return "risk-3";
      return v >= 20 ? "risk-5" : "risk-4";
    }
    let html = '<table class="matrix"><caption>Probabilità (P) × Severità (S) — cella = n. rischi (clicca per filtrare)</caption><tr><th class="matrix-corner"></th>' +
      [1,2,3,4,5].map(function (s) { return '<th class="text-center axis-label">S' + s + '</th>'; }).join("") + "</tr>";
    for (let p = 5; p >= 1; p--) {
      html += "<tr><th class='axis-label'>P" + p + "</th>";
      for (let s = 1; s <= 5; s++) {
        const v = p * s;
        const n = counts[p + "_" + s] || 0;
        const lv = FHSE.riskLevel({ probabilità: p, severità: s });
        html += '<td class="cell ' + levelClass(v) + '"' + (interactive ? ' data-level="' + lv + '" title="Filtra livello ' + FHSE.riskLabel(lv) + '"' : "") + ">" + (n || "") + "</td>";
      }
      html += "</tr>";
    }
    html += "</table>";
    return html;
  }
};