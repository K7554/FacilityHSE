/* ============================================================
   views/impostazioni.js — Profilo organizzazione, storage, backup, dati demo
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.impostazioni = {
  title: "Impostazioni",
  subtitle: "Profilo organizzazione, salvataggio dati, backup e ripristino",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const store = FHSE.store;
    const ds = store.getData();

    function storageInfo() {
      const mode = store.getStorageMode();
      const conFolder = store.isFolderConnected();
      const last = store.getLastSaved();
      let txt = "💾 ";
      if (conFolder) txt += "File <strong>database/" + store.DB_FILENAME + "</strong> + localStorage";
      else txt += "localStorage del browser" + (store.fsAvailable ? " (collega la cartella <em>database</em> per l'auto-save su file)" : " (File System Access API non disponibile: usa Esporta/Importa backup)");
      txt += "<br>Ultimo salvataggio: " + (last ? U.formatDateTime(last) : "—") + " · Mode: " + U.esc(mode);
      return txt;
    }

    function renderStorageCard() {
      const wrap = root.querySelector("#storage-card");
      wrap.innerHTML =
        '<div class="card"><div class="card-head"><h3>🗄 Salvataggio dati</h3></div>' +
        '<p style="font-size:13px;line-height:1.6;margin:0 0 14px">' + storageInfo() + "</p>" +
        '<div class="toolbar" style="margin:0">' +
          (store.fsAvailable ? '<button class="btn btn-primary" id="btn-connect">📁 Collega cartella database…</button>' : "") +
          (store.isFolderConnected() ? '<button class="btn" id="btn-disconnect">Scollega cartella</button>' : "") +
          '<button class="btn" id="btn-export">⬇ Esporta backup JSON</button>' +
          '<button class="btn" id="btn-import">⬆ Importa backup JSON</button>' +
          '<button class="btn" id="btn-save-now">💾 Salva ora</button>' +
        "</div></div>";
      const bc = wrap.querySelector("#btn-connect");
      if (bc) bc.addEventListener("click", function () {
        store.connectFolder().then(function () {
          ui.toast("Cartella database collegata: i dati ora vengono salvati anche su file JSON", "ok");
          renderStorageCard();
          FHSE.app.refreshDbStatus();
        }).catch(function (e) {
          if (e && e.name === "AbortError") return;
          ui.toast("Errore: " + (e && e.message ? e.message : e), "err", 5000);
        });
      });
      const bd = wrap.querySelector("#btn-disconnect");
      if (bd) bd.addEventListener("click", function () {
        ui.confirmDialog({ title: "Scollegare la cartella?", html: "I dati resteranno nel localStorage del browser. Potrai ricollegare la cartella in qualsiasi momento." }).then(function (ok) {
          if (!ok) return;
          store.disconnectFolder().then(function () {
            ui.toast("Cartella scollegata", "ok");
            renderStorageCard();
            FHSE.app.refreshDbStatus();
          });
        });
      });
      wrap.querySelector("#btn-export").addEventListener("click", function () { store.exportBackup(); ui.toast("Backup esportato", "ok"); });
      wrap.querySelector("#btn-import").addEventListener("click", function () {
        ui.confirmDialog({
          title: "Importare un backup?", danger: true, okLabel: "Importa e sostituisci",
          html: "L'importazione <strong>sostituisce completamente</strong> i dati attuali con quelli del file selezionato. Ti consigliamo di esportare prima un backup di sicurezza."
        }).then(function (ok) {
          if (!ok) return;
          U.pickJSONFile().then(function (obj) {
            if (!obj) { ui.toast("File non valido o non leggibile", "err"); return; }
            store.importBackup(obj);
            ui.toast("Database importato con successo", "ok");
            FHSE.app.navigate(FHSE.app.currentRoute || "dashboard");
          });
        });
      });
      wrap.querySelector("#btn-save-now").addEventListener("click", function () {
        store.persistNow();
        ui.toast("Dati salvati", "ok");
        renderStorageCard();
      });
    }

    function renderOrgCard() {
      const wrap = root.querySelector("#org-card");
      const o = ds.organizzazione;
      wrap.innerHTML =
        '<div class="card"><div class="card-head"><h3>🏢 Profilo organizzazione</h3>' +
        '<button class="btn btn-primary btn-sm" id="btn-edit-org">✏️ Modifica</button></div>' +
        ui.detailGrid([
          { label: "Ragione sociale", value: o.ragioneSociale || "—" },
          { label: "Partita IVA / CF", value: [o.pIVA, o.codiceFiscale].filter(Boolean).join(" · ") || "—" },
          { label: "Settore", value: o.settore || "—" },
          { label: "N. addetti", value: o.addetti || "—" },
          { label: "Sede legale", value: o.sedeLegale || "—", full: true },
          { label: "RSPP", value: o.rspp || "—" },
          { label: "RLS", value: o.rlsv || "—" },
          { label: "Medico competente", value: o.medicoCompetente || "—" },
          { label: "Coordinatore sicurezza", value: o.coordinatoreSicurezza || "—" }
        ]) + "</div>";
      wrap.querySelector("#btn-edit-org").addEventListener("click", function () {
        const fields = [
          { name: "ragioneSociale", label: "Ragione sociale", type: "text", full: true },
          { name: "pIVA", label: "Partita IVA", type: "text" },
          { name: "codiceFiscale", label: "Codice fiscale", type: "text" },
          { name: "settore", label: "Settore ATECO / attività", type: "text", placeholder: "Es. metalmeccanico, logistica, servizi…" },
          { name: "addetti", label: "Numero addetti", type: "number", min: 0 },
          { name: "sedeLegale", label: "Sede legale", type: "text", full: true },
          { name: "rspp", label: "RSPP", type: "text" },
          { name: "rlsv", label: "RLS", type: "text" },
          { name: "medicoCompetente", label: "Medico competente", type: "text" },
          { name: "coordinatoreSicurezza", label: "CSP / CSE (se cantieri)", type: "text" }
        ];
        ui.formModal({
          title: "Profilo organizzazione",
          fields: fields,
          values: o,
          onSave: function (v) {
            Object.keys(v).forEach(function (k) { ds.organizzazione[k] = v[k]; });
            store.commit();
            ui.toast("Profilo aggiornato", "ok");
            renderOrgCard();
          }
        });
      });
    }

    function renderDataCard() {
      const wrap = root.querySelector("#data-card");
      wrap.innerHTML =
        '<div class="card"><div class="card-head"><h3>🧪 Dati e dimostrazione</h3></div>' +
        '<p style="font-size:13px;line-height:1.6;margin:0 0 14px">Al primo avvio il dataset dimostrativo è <strong>già caricato automaticamente</strong>: è <strong>taggato e separabile</strong> dai dati reali (flag interno <code>_demo</code>, rimovibile in qualsiasi momento senza toccare i dati aziendali — cap. 00 del manuale). Il dataset demo include campus 22.000 m², 8 edifici, 200 dipendenti e le attività meccanica/attrezzeria/stampa 3D/SMT/collaudo ottico/WDM. Il pulsante in basso ricarica un set demo fresco anche dopo una rimozione.</p>' +
        '<div class="toolbar" style="margin:0">' +
          '<button class="btn" id="btn-demo">🧪 Carica dati dimostrativi</button>' +
          '<button class="btn" id="btn-purge-demo">🧹 Rimuovi dati demo (' + store.countDemo() + ')</button>' +
          '<button class="btn btn-danger" id="btn-reset">🗑 Azzera tutti i dati</button>' +
        "</div></div>";
      wrap.querySelector("#btn-demo").addEventListener("click", function () {
        ui.confirmDialog({
          title: "Caricare i dati dimostrativi?",
          html: "I record demo precedentemente caricati vengono <strong>sostituiti</strong> da un nuovo set coerente (campus 22.000 m², 8 edifici, 200 dipendenti, attività meccatronica/attrezzeria/stampa 3D/SMT/collaudo ottico/WDM). I dati reali inseriti dall'utente <strong>non vengono toccati</strong>."
        }).then(function (ok) {
          if (!ok) return;
          store.loadDemo();
          ui.toast("Dati dimostrativi caricati (tag _demo)", "ok");
          FHSE.app.navigate("dashboard");
        });
      });
      wrap.querySelector("#btn-purge-demo").addEventListener("click", function () {
        const n = store.countDemo();
        if (!n) { ui.toast("Nessun dato demo da rimuovere", "warn"); return; }
        ui.confirmDialog({
          title: "Rimuovere i dati demo?",
          html: "Verranno rimossi <strong>solo</strong> i record taggati <code>_demo</code> (" + n + "). I dati reali restano invariati."
        }).then(function (ok) {
          if (!ok) return;
          const removed = store.removeDemoData();
          ui.toast("Rimossi " + removed + " record demo", "ok");
          renderDataCard();
        });
      });
      wrap.querySelector("#btn-reset").addEventListener("click", function () {
        ui.confirmDialog({
          title: "Azzerare tutti i dati?", danger: true, okLabel: "Azzera",
          html: "L'operazione è <strong>irreversibile</strong>. Esporta prima un backup se ti serve conservare i dati."
        }).then(function (ok) {
          if (!ok) return;
          store.resetAll();
          ui.toast("Database azzerato (obblighi di legge ripristinati)", "ok");
          FHSE.app.navigate("dashboard");
        });
      });
    }

    root.innerHTML =
      '<div class="grid grid-2" style="margin-bottom:16px;align-items:start">' +
        '<div id="org-card"></div><div id="storage-card"></div>' +
      "</div>" +
      '<div class="grid grid-2" style="align-items:start">' +
        '<div id="data-card"></div>' +
        '<div class="card"><h3>ℹ️ Note su privacy e conformità</h3><div class="card-sub" style="margin:0">' +
        "I dati sono salvati <strong>esclusivamente in locale</strong> (browser + file JSON nella cartella a tua scelta): nessun dato lascia questa postazione. " +
        "Il trattamento dei dati personali dei lavoratori (infortuni, formazione) deve comunque avvenire nel rispetto del <strong>GDPR (Reg. UE 2016/679)</strong>: integra questo software nel tuo sistema di gestione, nomina RESPONSABILE del trattamento se dovuto e definisci le periodicità di conservazione. " +
        "Le referenze normative mostrate sono indicative: verifica sempre i testi ufficiali e la CSPVP della tua Regione." +
        "</div></div>" +
      "</div>";

    renderOrgCard();
    renderStorageCard();
    renderDataCard();
  }
};