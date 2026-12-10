/* ============================================================
   docs.js — UI allegati per record (manutenzioni, contratti)
   I meta-documenti vivono nel dataset (rec._docs); i binari su
   disco via API server (modalità server) o cartella collegata
   (File System Access). Qui solo la presentazione.
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.docsUI = (function () {
  "use strict";
  const U = FHSE.utils, ui = FHSE.ui, store = FHSE.store;

  function fmtSize(n) {
    n = Number(n || 0);
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / 1024 / 1024).toFixed(2) + " MB";
  }

  function download(coll, recId, doc) {
    const url = store.docsURL(coll, recId, doc.storedName);
    if (url) {
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.name || doc.storedName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    store.getDocumentFile(coll + "__" + recId, doc.storedName).then(function (file) {
      U.downloadBlob(doc.name || doc.storedName, file);
    }).catch(function (e) {
      ui.toast("Download non riuscito: " + (e && e.message ? e.message : e), "err");
    });
  }

  /** Pulsante compattato per tabelle: "📎 n" (n = numero allegati). */
  function button(coll, recId, n) {
    const cls = n ? "btn btn-sm btn-docs" : "btn btn-sm btn-docs empty";
    return '<button class="' + cls + '" data-docs="' + coll + "|" + recId + '" title="Allegati documenti (' + n + ')">📎 ' + (n || 0) + "</button>";
  }

  /** Modale allegati: elenco, download, eliminazione, upload. */
  function open(coll, recId) {
    const canWrite = store.canWrite();
    const rec = store.getData()[coll].find(function (x) { return x.id === recId; });
    const titolo = (rec && (rec.code || rec.nome || rec.impianto || rec.oggetto || recId)) || recId;
    const m = ui.openModal({
      title: "Allegati — " + titolo,
      bodyHTML: "",
      footerHTML: '<button class="btn" data-act="cancel">Chiudi</button>' +
        (canWrite ? '<label class="btn btn-primary" style="cursor:pointer">＋ Carica file…<input type="file" id="docs-input" multiple style="display:none"></label>' : ""),
      onMount: function (api) { renderBody(api); }
    });
    const input = m.foot.querySelector("#docs-input");
    if (input) input.addEventListener("change", function () {
      const files = Array.prototype.slice.call(input.files || []);
      input.value = "";
      if (!files.length) return;
      let chain = Promise.resolve();
      files.forEach(function (f) {
        chain = chain.then(function () { return store.docsAdd(coll, recId, f); })
          .catch(function (e) { ui.toast("Caricamento non riuscito: " + (e && e.message ? e.message : e), "err"); });
      });
      chain.then(function () { renderBody(m); });
    });

    function renderBody(api) {
      const docs = store.docsOf(coll, recId);
      let html = '<div style="font-size:13px;color:var(--muted);margin-bottom:10px">Allegati del record <strong>' + U.esc(titolo) + "</strong> (" + docs.length + "). " +
        (store.getApiMode() ? "I file sono salvati su disco dal server locale." : "Collega la cartella database in Impostazioni per allegare file.") + "</div>";
      if (!docs.length) {
        html += ui.emptyState("📎", "Nessun allegato", "", "");
      } else {
        html += '<table class="data-table"><thead><tr><th>File</th><th>Dimensione</th><th>Caricato il</th><th style="text-align:right">Azioni</th></tr></thead><tbody>';
        docs.forEach(function (d) {
          html += "<tr><td>" + U.esc(d.name || d.storedName) + "</td><td>" + fmtSize(d.sizeBytes) + "</td><td>" + (d.uploadedAt ? U.formatDateTime(d.uploadedAt) : "—") + "</td>" +
            '<td style="text-align:right"><span class="row-actions">' +
            '<button class="btn btn-sm" data-dl="' + d.id + '">⬇ Scarica</button>' +
            (canWrite ? '<button class="btn btn-sm btn-danger" data-rm="' + d.id + '">🗑</button>' : "") +
            "</span></td></tr>";
        });
        html += "</tbody></table>";
      }
      api.body.innerHTML = html;
      api.body.querySelectorAll("[data-dl]").forEach(function (b) {
        b.addEventListener("click", function () {
          const d = store.docsOf(coll, recId).find(function (x) { return x.id === b.dataset.dl; });
          if (d) download(coll, recId, d);
        });
      });
      api.body.querySelectorAll("[data-rm]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare l'allegato?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            store.docsRemove(coll, recId, b.dataset.rm).then(function () { renderBody(m); });
          });
        });
      });
    }
  }

  return { open: open, button: button, fmtSize: fmtSize };
})();