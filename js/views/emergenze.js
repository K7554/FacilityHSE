/* ============================================================
   views/emergenze.js — Contatti di emergenza e piano di emergenza
   Riferimenti: D.Lgs. 81/2008 Titolo II (misure di prevenzione e protezione),
   D.M. 2 settembre 2021; prove di emergenza D.M. 3 agosto 2015
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.views = FHSE.views || {};

FHSE.views.emergenze = {
  title: "Emergenze e urgenze",
  subtitle: "Contatti di emergenza, numbers utili e piano di emergenza",

  render: function (root) {
    const U = FHSE.utils, ui = FHSE.ui;
    const ds = FHSE.store.getData();

    /* ---------- Contatti ---------- */
    function renderContatti() {
      const list = ds.contattiEmergenza;
      const cols = [
        { key: "ruolo", label: "Ruolo / servizio", render: function (c) { return "<strong>" + U.esc(c.ruolo || "—") + "</strong>"; } },
        { key: "nome", label: "Referente" },
        { key: "telefono", label: "Telefono", render: function (c) {
            return c.telefono ? '<a href="tel:' + U.esc(String(c.telefono).replace(/\s/g, "")) + '">' + U.esc(c.telefono) + "</a>" : "—";
          } },
        { key: "note", label: "Note / disponibilità" },
        { key: "_az", label: "", width: "90px", render: function (c) {
            return '<span class="row-actions">' +
              '<button class="btn btn-sm" data-edit="' + c.id + '" title="Modifica">✏️</button>' +
              '<button class="btn btn-sm btn-danger" data-del="' + c.id + '" title="Elimina">🗑</button></span>';
          } }
      ];
      const wrap = root.querySelector("#contatti");
      wrap.innerHTML = ui.table(cols, list, {
        emptyHTML: ui.emptyState("📞", "Nessun contatto di emergenza", "Inserisci i numeri utili: 112, 115, 113, 118, RSPP, manutentori, utilities…",
          '<button class="btn btn-primary" id="empty-add">＋ Aggiungi contatto</button>')
      });
      wrap.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () { openContattoForm(ds.contattiEmergenza.find(function (x) { return x.id === b.dataset.edit; })); });
      });
      wrap.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          ui.confirmDialog({ title: "Eliminare il contatto?", danger: true, okLabel: "Elimina" }).then(function (ok) {
            if (!ok) return;
            FHSE.store.removeItem("contattiEmergenza", b.dataset.del);
            ui.toast("Contatto eliminato", "ok");
            renderContatti();
          });
        });
      });
      const ea = wrap.querySelector("#empty-add");
      if (ea) ea.addEventListener("click", function () { openContattoForm(null); });
    }

    function openContattoForm(c) {
      const fields = [
        { name: "ruolo", label: "Ruolo / servizio", type: "text", required: true, placeholder: "Es. Emergenze 112, RSPP, Manutenzione ascensori…" },
        { name: "nome", label: "Referente / intestatario", type: "text" },
        { name: "telefono", label: "Telefono", type: "text", placeholder: "Es. 112 / +39 …" },
        { name: "note", label: "Note", type: "textarea", full: true }
      ];
      ui.formModal({
        title: c ? "Modifica contatto" : "Nuovo contatto di emergenza",
        fields: fields,
        values: c || {},
        onSave: function (v) {
          if (c) { FHSE.store.updateItem("contattiEmergenza", c.id, v); ui.toast("Contatto aggiornato", "ok"); }
          else { FHSE.store.addItem("contattiEmergenza", v); ui.toast("Contatto aggiunto", "ok"); }
          renderContatti();
        }
      });
    }

    /* ---------- Scheda piano di emergenza ---------- */
    const pianoFields = [
      { name: "puntiRiunione", label: "Punti di riunione / muster", type: "textarea", full: true, hint: "Luogo di raduno esterno, conta nominativa, figure preposte" },
      { name: "uscite", label: "Uscite di emergenza e vie di esodo", type: "textarea", full: true },
      { name: "estintori", label: "Estintori e presidi antincendio", type: "textarea", full: true, hint: "Tipologia, dotazione per piano, verifiche periodiche" },
      { name: "procedure", label: "Procedure di emergenza (incendio, sisma, emergenza chimica…)", type: "textarea", full: true },
      { name: "esercitazioni", label: "Prove di emergenza svolte (data, oggetto)", type: "textarea", full: true }
    ];

    function renderPiano() {
      const wrap = root.querySelector("#piano");
      const piano = ds.organizzazione.pianoEmergenza || {};
      wrap.innerHTML =
        '<div class="card"><div class="card-head"><h3>Scheda piano di emergenza</h3>' +
        '<button class="btn btn-primary btn-sm" id="btn-edit-piano">✏️ Modifica</button></div>' +
        ui.detailGrid([
          { label: "Punti di riunione", value: piano.puntiRiunione || "—", full: true, html: U.nl2br(piano.puntiRiunione || "Non compilato") },
          { label: "Uscite / vie di esodo", value: piano.uscite || "—", full: true, html: U.nl2br(piano.uscite || "Non compilato") },
          { label: "Presidi antincendio", value: piano.estintori || "—", full: true, html: U.nl2br(piano.estintori || "Non compilato") },
          { label: "Procedure", value: piano.procedure || "—", full: true, html: U.nl2br(piano.procedure || "Non compilato") },
          { label: "Prove di emergenza", value: piano.esercitazioni || "—", full: true, html: U.nl2br(piano.esercitazioni || "Non compilato") }
        ]) + "</div>";
      wrap.querySelector("#btn-edit-piano").addEventListener("click", function () {
        ui.formModal({
          title: "Scheda piano di emergenza",
          size: "modal-lg",
          fields: pianoFields,
          values: piano,
          onSave: function (v) {
            ds.organizzazione.pianoEmergenza = v;
            FHSE.store.commit();
            ui.toast("Piano di emergenza aggiornato", "ok");
            renderPiano();
          }
        });
      });
    }

    root.innerHTML =
      '<div class="grid grid-2" style="margin-bottom:16px;align-items:start">' +
        '<div class="card"><div class="card-head"><h3>📞 Contatti di emergenza</h3>' +
          '<button class="btn btn-primary btn-sm" id="btn-add-contatto">＋ Aggiungi</button></div>' +
          '<div id="contatti"></div></div>' +
        '<div id="piano"></div>' +
      "</div>" +
      '<div class="card"><h3>ℹ️ Nota normativa</h3><div class="card-sub" style="margin:0">' +
      "Le attività di emergenza e salvamento sono disciplinate dal <strong>D.Lgs. 81/2008</strong> (Titolo II, misure di prevenzione) e dal <strong>D.M. 2 settembre 2021</strong> (criteri gestione sicurezza antincendio). " +
      "Le prove di emergenza vanno documentate (data, partecipanti, esiti) e svolte con periodicità secondo il CSPVP regionale. I numeri 112 (NUE), 115 (Vigili del Fuoco), 113 (Polizia), 118 (emergenze sanitarie) sono gratuiti da qualsiasi telefono." +
      "</div></div>";

    root.querySelector("#btn-add-contatto").addEventListener("click", function () { openContattoForm(null); });
    renderContatti();
    renderPiano();
  }
};