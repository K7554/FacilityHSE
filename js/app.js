/* ============================================================
   app.js — Bootstrap, router a hash, navigazione, stato storage
   ============================================================ */
window.FHSE = window.FHSE || {};

FHSE.app = (function () {
  "use strict";

  const U = FHSE.utils;
  const ui = FHSE.ui;
  const store = FHSE.store;

  /* Definizione navigazione (sezioni → viste) */
  const NAV = [
    { section: "Panoramica", items: [
      { route: "dashboard", label: "Dashboard", ico: "📊" },
      { route: "report", label: "Report e statistiche", ico: "📈" },
      { route: "scadenziario", label: "Scadenziario", ico: "🗓️" }
    ]},
    { section: "Facility", items: [
      { route: "sedi", label: "Sedi ed edifici", ico: "🏢" },
      { route: "manutenzioni", label: "Manutenzioni", ico: "🔧" },
      { route: "asset", label: "Asset e impianti", ico: "🏭" }
    ]},
    { section: "Persone", items: [
      { route: "persone", label: "Persone e nomine", ico: "👥" }
    ]},
    { section: "Sicurezza (HSE)", items: [
      { route: "rischi", label: "Valutazione rischi (DVR)", ico: "⚠️" },
      { route: "infortuni", label: "Infortuni e near-miss", ico: "🚑" },
      { route: "formazione", label: "Formazione e certificazioni", ico: "🎓" },
      { route: "audit", label: "Audit e ispezioni", ico: "🔍" },
      { route: "emergenze", label: "Emergenze e urgenze", ico: "📞" },
      { route: "adempimenti", label: "Obblighi di legge", ico: "📜" }
    ]},
    { section: "Amministrazione", items: [
      { route: "contratti", label: "Contratti", ico: "📄" },
      { route: "spese", label: "Spese", ico: "💶" }
    ]},
    { section: "Sistema", items: [
      { route: "impostazioni", label: "Impostazioni e backup", ico: "⚙️" }
    ]}
  ];

  let currentRoute = null;
  const pendingSearch = {};

  /* Ricerca globale (cap. 03.01): coda di ricerca precompilata per vista */
  function queueSearch(route, q) { pendingSearch[route] = q; }
  function consumeSearch(route) {
    const v = pendingSearch[route] || "";
    delete pendingSearch[route];
    return v;
  }

  /* Apertura scheda record: doppio clic in scadenziario, ricerca globale.
     La vista di destinazione consuma la coda in render (consumeOpen). */
  const OPEN_ROUTE = {
    manutenzioni: "manutenzioni", interventi: "manutenzioni", contratti: "contratti", spese: "spese",
    adempimenti: "adempimenti", certificazioni: "formazione", formazione: "formazione",
    dpi: "rischi", rischi: "rischi", asset: "asset", persone: "persone", nomine: "persone",
    scadenzeManuali: "scadenziario"
  };
  const pendingOpen = {};
  function openRecord(coll, id) {
    const route = OPEN_ROUTE[coll];
    if (!route) { ui.toast("Apertura scheda non disponibile per " + coll, "warn"); return; }
    pendingOpen[route] = { coll: coll, id: id };
    if (route === currentRoute) renderRoute(route);
    else navigate(route);
  }
  function consumeOpen() {
    const p = pendingOpen[currentRoute] || null;
    delete pendingOpen[currentRoute];
    return p;
  }

  function globalSearch(q) {
    q = String(q || "").trim();
    if (q.length < 2) { ui.toast("Ricerca: inserisci almeno 2 caratteri", "warn"); return; }
    const ds = store.getData();
    const groups = [
      { route: "persone", label: "Persone", coll: "persone", keys: ["nome", "codice", "mansione", "reparto"] },
      { route: "sedi", label: "Sedi/edifici", coll: "sedi", keys: ["nome", "indirizzo", "città", "tipologia"] },
      { route: "asset", label: "Asset", coll: "asset", keys: ["nome", "code", "categoria", "ubicazione"] },
      { route: "manutenzioni", label: "Manutenzioni", coll: "manutenzioni", keys: ["impianto", "descrizione", "responsabile"] },
      { route: "rischi", label: "Rischi", coll: "rischi", keys: ["pericolo", "processo", "misure"] },
      { route: "infortuni", label: "Infortuni", coll: "infortuni", keys: ["lavoratore", "descrizione", "tipo"] },
      { route: "formazione", label: "Formazione", coll: "formazione", keys: ["corso", "ente", "partecipanti"] },
      { route: "adempimenti", label: "Obblighi", coll: "adempimenti", keys: ["titolo", "riferimentoNormativo"] },
      { route: "contratti", label: "Contratti", coll: "contratti", keys: ["oggetto", "fornitore", "tipo"] },
      { route: "spese", label: "Spese", coll: "spese", keys: ["descrizione", "fornitore", "categoria"] }
    ];
    let html = "";
    let total = 0;
    groups.forEach(function (g) {
      const list = (ds[g.coll] || []).filter(function (rec) {
        return g.keys.some(function (k) { return U.fuzzyMatch(rec[k], q); });
      }).slice(0, 5);
      if (!list.length) return;
      total += list.length;
      html += '<div class="nav-section" style="margin:12px 0 4px">' + U.esc(g.label) + "</div>";
      list.forEach(function (rec) {
        html += '<div class="list-item" data-goto="' + g.route + '" style="cursor:pointer">' +
          '<div class="li-main"><div class="li-title">' + U.esc(rec.nome || rec.titolo || rec.impianto || rec.pericolo || rec.corso || rec.lavoratore || rec.code || "—") + "</div>" +
          '<div class="li-sub">' + U.esc(g.label + " · " + (rec.code || "")) + "</div></div></div>";
      });
    });
    if (!total) {
      ui.openModal({ title: "Ricerca globale", size: "modal-sm", bodyHTML: ui.emptyState("🔍", "Nessun risultato", "Nessun record corrisponde a «" + U.esc(q) + "».") });
      return;
    }
    ui.openModal({
      title: "Ricerca globale — «" + U.esc(q) + "»",
      bodyHTML: html,
      footerHTML: '<button class="btn" data-act="close">Chiudi</button>',
      onMount: function (api) {
        api.foot.querySelector('[data-act="close"]').addEventListener("click", api.close);
        api.body.querySelectorAll("[data-goto]").forEach(function (el, i) {
          el.addEventListener("click", function () {
            const route = el.dataset.goto;
            api.close();
            queueSearch(route, q);
            navigate(route);
          });
        });
      }
    });
  }

  function buildNav() {
    const nav = document.getElementById("nav");
    let html = "";
    NAV.forEach(function (group) {
      html += '<div class="nav-section">' + U.esc(group.section) + "</div>";
      group.items.forEach(function (item) {
        html += '<div class="nav-item" data-route="' + item.route + '" role="link" tabindex="0">' +
          '<span class="nav-ico">' + item.ico + "</span><span>" + U.esc(item.label) + "</span>" +
          '<span class="nav-badge hidden"></span></div>';
      });
    });
    nav.innerHTML = html;
    nav.querySelectorAll(".nav-item").forEach(function (el) {
      el.addEventListener("click", function () { navigate(el.dataset.route); });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate(el.dataset.route); }
      });
    });
  }

  function setActiveNav(route) {
    document.querySelectorAll(".nav-item").forEach(function (el) {
      el.classList.toggle("active", el.dataset.route === route);
    });
  }

  function navigate(route) {
    if (!FHSE.views[route]) route = "dashboard";
    currentRoute = route;
    if (location.hash !== "#/" + route) {
      location.hash = "#/" + route; // innesca hashchange → renderRoute
      return;
    }
    renderRoute(route);
  }

  function renderRoute(route) {
    const view = FHSE.views[route] || FHSE.views.dashboard;
    currentRoute = route;
    setActiveNav(route);
    document.getElementById("page-title").textContent = view.title || route;
    document.getElementById("page-subtitle").textContent = view.subtitle || "";
    document.title = (view.title ? view.title + " — " : "") + "HSE Facility Manager";
    const root = document.getElementById("view");
    root.innerHTML = "";
    root.focus();
    try {
      view.render(root);
    } catch (e) {
      console.error("Errore render vista " + route, e);
      root.innerHTML = ui.emptyState("⚠️", "Errore nel caricamento della sezione", String(e && e.message ? e.message : e));
    }
    // chiudi menu mobile
    document.body.classList.remove("sidebar-open");
    window.scrollTo(0, 0);
  }

  function refreshDbStatus() {
    const el = document.getElementById("db-status");
    const footer = document.getElementById("footer-storage");
    if (!el) return;
    const mode = String(store.getStorageMode());
    if (mode.indexOf("server") !== -1 && mode.indexOf("conflitto") === -1) {
      el.className = "db-status ok";
      el.innerHTML = "🟢 Salvataggio attivo su <strong>server locale</strong> — file database JSON";
      if (footer) footer.textContent = "Database: server locale (file JSON) + localStorage";
    } else if (mode.indexOf("conflitto") !== -1) {
      el.className = "db-status err";
      el.innerHTML = "🔴 Conflitto di revisione: un'altra sessione ha salvato. Ricarica la pagina.";
      if (footer) footer.textContent = "Database: conflitto revisione";
    } else if (store.isFolderConnected()) {
      el.className = "db-status ok";
      el.innerHTML = "🟢 Salvataggio attivo su file <strong>database.json</strong>";
      if (footer) footer.textContent = "Database: file JSON in cartella collegata + localStorage";
    } else {
      el.className = "db-status";
      el.innerHTML = store.fsAvailable
        ? "🟡 Salvataggio in localStorage — collega la cartella <em>database</em> in Impostazioni"
        : "🟡 Salvataggio in localStorage (browser senza File System Access)";
      if (footer) footer.textContent = "Database: localStorage del browser";
    }
  }

  function boot() {
    store.init().then(function () {
      buildNav();
      document.getElementById("app").classList.remove("hidden");
      document.getElementById("app").setAttribute("aria-hidden", "false");
      document.getElementById("boot").remove();

      // route iniziale dall'hash
      function routeFromHash() {
        const h = (location.hash || "").replace(/^#\/?/, "") || "dashboard";
        renderRoute(h);
      }
      window.addEventListener("hashchange", routeFromHash);
      routeFromHash();

      refreshDbStatus();
      store.subscribe(function (reason) {
        if (reason === "saved" || reason === "save-error" || reason === "folder-connected" || reason === "folder-disconnected") {
          refreshDbStatus();
        }
      });

      // azioni topbar
      document.getElementById("btn-save-now").addEventListener("click", function () {
        store.persistNow();
        ui.toast("Dati salvati", "ok");
      });
      document.getElementById("btn-backup").addEventListener("click", function () {
        store.exportBackup();
        ui.toast("Backup JSON esportato", "ok");
      });
      document.getElementById("btn-menu").addEventListener("click", function () {
        document.body.classList.toggle("sidebar-open");
      });
      // chiudi menu mobile cliccando fuori
      document.addEventListener("click", function (e) {
        if (!document.body.classList.contains("sidebar-open")) return;
        const sidebar = document.getElementById("sidebar");
        if (sidebar.contains(e.target) || e.target.id === "btn-menu") return;
        document.body.classList.remove("sidebar-open");
      });

      // Salvataggio garantito alla chiusura/nascondimento della pagina
      window.addEventListener("pagehide", function () { store.persistNow(); });
      window.addEventListener("beforeunload", function () { store.persistNow(); });

      // Ricerca globale (Invio)
      const gs = document.getElementById("global-search");
      if (gs) gs.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); globalSearch(gs.value); }
      });

      // Ctrl+S = salva
      document.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          store.persistNow();
          ui.toast("Dati salvati (Ctrl+S)", "ok");
        }
      });

      console.log("%cHSE Facility Manager v1.0.0 — pronto. Dati in: " + store.getStorageMode(), "color:#2563eb;font-weight:bold");
    }).catch(function (e) {
      console.error("Boot fallito", e);
      document.getElementById("boot").innerHTML =
        '<div class="boot-title">Errore avvio</div><div class="boot-sub">' + U.esc(String(e && e.message ? e.message : e)) + "</div>";
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  return {
    navigate: navigate, openRecord: openRecord, consumeOpen: consumeOpen,
    get currentRoute() { return currentRoute; },
    refreshDbStatus: refreshDbStatus,
    queueSearch: queueSearch,
    consumeSearch: consumeSearch,
    globalSearch: globalSearch
  };
})();