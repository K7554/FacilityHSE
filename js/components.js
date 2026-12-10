/* ============================================================
   components.js — Componenti UI riutilizzabili
   Namespace globale: FHSE.ui
   ============================================================ */
window.FHSE = window.FHSE || {};

FHSE.ui = (function () {
  "use strict";
  const U = FHSE.utils;
  const esc = U.esc;

  /* ================= Toast ================= */
  function toast(msg, type, ms) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast" + (type ? " toast-" + type : "");
    el.innerHTML = "<span>" + esc(msg) + "</span>";
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transition = "opacity .3s";
      setTimeout(function () { el.remove(); }, 320);
    }, ms || 2600);
  }

  /* ================= Modale ================= */
  let modalStack = [];

  /**
   * openModal({ title, bodyHTML | bodyNode, size, footerHTML | footerButtons, onMount })
   * restituisce { close }
   */
  function openModal(opts) {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML =
      '<div class="modal ' + (opts.size || "") + '" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><h2>' + esc(opts.title || "") + '</h2>' +
        '<button class="modal-close" aria-label="Chiudi">✕</button></div>' +
        '<div class="modal-body"></div>' +
        '<div class="modal-foot"></div>' +
      '</div>';
    const body = overlay.querySelector(".modal-body");
    const foot = overlay.querySelector(".modal-foot");

    if (typeof opts.bodyHTML === "string") body.innerHTML = opts.bodyHTML;
    else if (opts.bodyNode) body.appendChild(opts.bodyNode);

    if (opts.footerHTML) foot.innerHTML = opts.footerHTML;
    else foot.innerHTML =
      '<button class="btn" data-act="cancel">Annulla</button>' +
      '<button class="btn btn-primary" data-act="ok">' + esc(opts.okLabel || "Salva") + '</button>';

    document.getElementById("modal-root").appendChild(overlay);

    function close() {
      overlay.remove();
      modalStack = modalStack.filter(function (m) { return m !== api; });
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        // chiudi solo il modale in cima
        if (modalStack[modalStack.length - 1] === api) close();
      }
    }
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("mousedown", function (e) {
      if (e.target === overlay) close();
    });
    overlay.querySelector(".modal-close").addEventListener("click", close);
    const cancelBtn = foot.querySelector('[data-act="cancel"]');
    if (cancelBtn) cancelBtn.addEventListener("click", close);
    const okBtn = foot.querySelector('[data-act="ok"]');
    if (okBtn) okBtn.addEventListener("click", function () {
      if (!opts.onOk || opts.onOk(api) !== false) close();
    });

    const api = { close: close, root: overlay, body: body, foot: foot };
    modalStack.push(api);
    if (opts.onMount) opts.onMount(api);
    // focus primo campo
    const firstInput = body.querySelector("input, select, textarea");
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 60);
    return api;
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      const m = openModal({
        title: opts.title || "Conferma",
        size: "modal-sm",
        bodyHTML: '<div style="font-size:13.5px;line-height:1.55">' + (opts.html || esc(opts.text || "")) + '</div>',
        footerHTML:
          '<button class="btn" data-act="no">Annulla</button>' +
          '<button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" data-act="yes">' + esc(opts.okLabel || "Conferma") + '</button>',
        onMount: function (api) {
          api.foot.querySelector('[data-act="no"]').addEventListener("click", function () { resolve(false); api.close(); });
          api.foot.querySelector('[data-act="yes"]').addEventListener("click", function () { resolve(true); api.close(); });
        }
      });
      void m;
    });
  }

  /* ================= Empty state ================= */
  function emptyState(icon, title, text, actionHTML) {
    return '<div class="empty-state">' +
      '<div class="empty-ico">' + icon + '</div>' +
      '<div class="empty-title">' + esc(title) + '</div>' +
      (text ? '<div class="empty-text">' + esc(text) + '</div>' : "") +
      (actionHTML || "") +
      '</div>';
  }

  /* ================= Badge di stato ================= */
  function badge(text, kind) {
    return '<span class="badge badge-' + (kind || "muted") + '">' + esc(text) + '</span>';
  }
  function scadenzaBadge(iso, sogliaGiorni) {
    if (!iso) return badge("—", "muted");
    const d = U.daysUntil(iso);
    if (d === null) return badge("—", "muted");
    if (d < 0) return badge("Scaduto (" + Math.abs(d) + " gg)", "danger");
    if (d <= (sogliaGiorni || 60)) return badge("Tra " + d + " gg", "warn");
    return badge("OK", "ok");
  }

  /* ================= Costruttore tabella =================
     cols: [{ key, label, render?(row), value?(row), width?, sortable?, align? }]
     rows: array
     opts: { emptyHTML, onRowClick }
     returns HTML string. */
  function table(cols, rows, opts) {
    opts = opts || {};
    if (!rows.length) return '<div class="table-wrap">' + (opts.emptyHTML || emptyState("📭", "Nessun dato", "", "")) + '</div>';
    let head = "<tr>";
    cols.forEach(function (c) {
      head += "<th" + (c.width ? ' style="width:' + c.width + '"' : "") + ">" + esc(c.label) + "</th>";
    });
    head += "</tr>";
    let body = "";
    rows.forEach(function (row, i) {
      body += "<tr" + (opts.onRowClick ? ' data-row-idx="' + i + '" style="cursor:pointer"' : "") + ">";
      cols.forEach(function (c) {
        let v = "";
        if (c.render) v = c.render(row, i);
        else v = esc(row[c.key] === undefined || row[c.key] === null ? "—" : row[c.key]);
        body += "<td" + (c.align === "right" ? ' class="text-right"' : "") + ">" + v + "</td>";
      });
      body += "</tr>";
    });
    return '<div class="table-wrap"><table class="data-table"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>";
  }

  /* ================= Costruttore form schema-driven =================
     fields: [{ name, label, type: text|number|date|textarea|select|checkbox|multi,
                options?, required?, hint?, full?, value?, min?, max?, placeholder? }]
     values: oggetto iniziale
     Ritorna { html, read() } — read() valida e ritorna oggetto o null. */
  function buildForm(fields, values) {
    values = values || {};
    let html = '<div class="form-grid">';
    fields.forEach(function (f) {
      const val = values[f.name] !== undefined ? values[f.name] : (f.value !== undefined ? f.value : "");
      const id = "f_" + f.name;
      const req = f.required ? ' <span class="req">*</span>' : "";
      html += '<div class="field' + (f.full ? " field-full" : "") + '" data-field="' + f.name + '">';
      html += '<label for="' + id + '">' + esc(f.label) + req + "</label>";
      if (f.type === "textarea") {
        html += '<textarea id="' + id + '" name="' + f.name + '" placeholder="' + esc(f.placeholder || "") + '">' + esc(val) + "</textarea>";
      } else if (f.type === "select") {
        html += '<select id="' + id + '" name="' + f.name + '">';
        (f.options || []).forEach(function (o) {
          const ov = typeof o === "object" ? o.value : o;
          const ol = typeof o === "object" ? o.label : o;
          html += '<option value="' + esc(ov) + '"' + (String(ov) === String(val) ? " selected" : "") + ">" + esc(ol) + "</option>";
        });
        html += "</select>";
      } else if (f.type === "multi") {
        // options: [{value,label}] selezionabili multipli tramite checkbox chips
        const selected = Array.isArray(val) ? val.map(String) : [];
        html += '<div class="chips" data-multi="' + f.name + '">';
        (f.options || []).forEach(function (o) {
          const ov = typeof o === "object" ? o.value : o;
          const ol = typeof o === "object" ? o.label : o;
          const on = selected.indexOf(String(ov)) !== -1;
          html += '<button type="button" class="chip' + (on ? " active" : "") + '" data-val="' + esc(ov) + '">' + esc(ol) + "</button>";
        });
        html += "</div>";
      } else if (f.type === "checkbox") {
        html += '<label style="display:flex;align-items:center;gap:8px;font-weight:500"><input type="checkbox" id="' + id + '" name="' + f.name + '"' + (val ? " checked" : "") + ' style="width:auto"> ' + esc(f.hint || "") + "</label>";
      } else {
        html += '<input type="' + (f.type || "text") + '" id="' + id + '" name="' + f.name + '"' +
          ' value="' + esc(val) + '"' +
          (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "") +
          (f.min !== undefined ? ' min="' + f.min + '"' : "") +
          (f.max !== undefined ? ' max="' + f.max + '"' : "") + ">";
      }
      if (f.hint && f.type !== "checkbox") html += '<div class="field-hint">' + esc(f.hint) + "</div>";
      html += '<div class="field-error" style="display:none"></div></div>';
    });
    html += "</div>";

    function read() {
      const out = {};
      let valid = true;
      fields.forEach(function (f) {
        const wrap = document.querySelector('[data-field="' + f.name + '"]');
        const err = wrap.querySelector(".field-error");
        err.style.display = "none";
        wrap.classList.remove("invalid");
        let v;
        if (f.type === "checkbox") {
          v = wrap.querySelector("input").checked;
        } else if (f.type === "multi") {
          v = Array.prototype.map.call(wrap.querySelectorAll(".chip.active"), function (c) { return c.dataset.val; });
        } else if (f.type === "number") {
          const raw = wrap.querySelector("input").value;
          v = raw === "" ? "" : Number(raw);
          if (f.required && (raw === "" || isNaN(v))) { invalid(f, "Campo obbligatorio"); valid = false; }
        } else {
          v = wrap.querySelector("input, select, textarea").value.trim();
          if (f.required && !v) { invalid(f, "Campo obbligatorio"); valid = false; }
        }
        out[f.name] = v;
      });
      function invalid(f, msg) {
        const wrap = document.querySelector('[data-field="' + f.name + '"]');
        wrap.classList.add("invalid");
        const err = wrap.querySelector(".field-error");
        err.textContent = msg; err.style.display = "block";
      }
      return valid ? out : null;
    }

    return { html: html, read: read };
  }

  /* ================= Form modale CRUD ================= */
  /**
   * formModal({ title, fields, values, onSave })
   * Apre un modale con form; onSave(values) viene chiamato solo se valido.
   */
  function formModal(opts) {
    const form = buildForm(opts.fields, opts.values || {});
    openModal({
      title: opts.title,
      size: opts.size || "",
      bodyHTML: form.html,
      okLabel: opts.okLabel || "Salva",
      onOk: function () {
        const values = form.read();
        if (!values) return false;
        opts.onSave(values);
      }
    });
    // gestisci chip multipli
    document.querySelectorAll(".modal-overlay .chips").forEach(function (chips) {
      chips.addEventListener("click", function (e) {
        const chip = e.target.closest(".chip");
        if (chip) chip.classList.toggle("active");
      });
    });
  }

  /* ================= Dettaglio record ================= */
  function detailGrid(fields) {
    // fields: [{label, value, full?}]
    let html = '<div class="detail-grid">';
    fields.forEach(function (f) {
      html += '<div class="dt-field' + (f.full ? " dt-full" : "") + '">' +
        '<div class="dt-label">' + esc(f.label) + "</div>" +
        '<div class="dt-value">' + (f.html !== undefined ? f.html : esc(f.value)) + "</div></div>";
    });
    html += "</div>";
    return html;
  }

  /* ================= Grafico a barre CSS ================= */
  function barChart(rows, opts) {
    // rows: [{label, value, kind?}]
    opts = opts || {};
    const max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat([1]));
    let html = '<div class="chart-bars">';
    rows.forEach(function (r) {
      const pct = Math.round((r.value / max) * 100);
      html += '<div class="chart-row">' +
        '<div title="' + esc(r.label) + '">' + esc(r.label) + "</div>" +
        '<div class="bar-track"><div class="bar-fill ' + (r.kind || "") + '" style="width:' + pct + '%"></div></div>' +
        '<div class="bar-val">' + U.formatNum(r.value) + "</div></div>";
    });
    html += "</div>";
    return html;
  }

  /* ================= Line chart SVG (trend) ================= */
  function lineChart(points, opts) {
    // points: [{label, value}] — SVG inline
    opts = opts || {};
    const w = 640, h = 190, pad = 30;
    if (!points.length) return '<div class="empty-state">Nessun dato</div>';
    const max = Math.max.apply(null, points.map(function (p) { return p.value; }).concat([1]));
    const stepX = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
    const y = function (v) { return h - pad - (v / max) * (h - pad * 2); };
    let path = "", dots = "", labels = "";
    points.forEach(function (p, i) {
      const x = pad + i * stepX;
      path += (i === 0 ? "M" : "L") + x + " " + y(p.value);
      dots += '<circle cx="' + x + '" cy="' + y(p.value) + '" r="3.5" fill="#2563eb"></circle>';
      labels += '<text x="' + x + '" y="' + (h - 8) + '" font-size="10" fill="#64748b" text-anchor="middle">' + esc(p.label) + "</text>";
    });
    return '<svg class="line-chart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
      '<path d="' + path + '" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round"></path>' +
      dots + labels + "</svg>";
  }

  return {
    toast: toast,
    openModal: openModal,
    confirmDialog: confirmDialog,
    emptyState: emptyState,
    badge: badge,
    scadenzaBadge: scadenzaBadge,
    table: table,
    buildForm: buildForm,
    formModal: formModal,
    detailGrid: detailGrid,
    barChart: barChart,
    lineChart: lineChart
  };
})();