/* ============================================================
   store.js — Modello dati v2, governance (Manuale cap. 00-02)
   - Envelope record: schemaVersion, id UUID, code leggibile,
     revision, createdAt/By, updatedAt/By, archivedAt
   - Validazione server-equivalente sugli scritture
   - Audit trail append-only (capped)
   - Cancellazione logica con motivazione + ripristino
   - Separazione dati DEMO (tag _demo) da dati reali
   - Profili di accesso locali (admin/gestore/lettura)
   - Persistenza: localStorage + file database.json (File System
     Access) + handle in IndexedDB
   ============================================================ */
window.FHSE = window.FHSE || {};

FHSE.store = (function () {
  "use strict";

  const U = FHSE.utils;
  const SCHEMA_VERSION = 2;
  const LS_KEY = "fhse_dataset_v1";
  const FS_DB_NAME = "fhse_fs";
  const FS_DB_STORE = "handles";
  const FS_DB_KEY = "databaseDir";
  const DB_FILENAME = "database.json";
  const AUDIT_CAP = 8000;

  /* Prefissi per codici leggibili univoci per ambito */
  const CODE_PREFIX = {
    sedi: "SED", manutentori: "MAN", manutenzioni: "MNT", interventi: "INT",
    rischi: "RIS", dpi: "DPI", infortuni: "INF", nearmiss: "NMS", audit: "AUD",
    formazione: "FRM", certificazioni: "CRT", contattiEmergenza: "CTT",
    adempimenti: "ADP", documenti: "DOC", persone: "PRS", nomine: "NOM",
    asset: "AST", scadenzeManuali: "SCD", contratti: "CTR", spese: "SPZ"
  };

  /* Schemi di validazione (required / enum / maxLength) — cap. 01.02 */
  const VALIDATION = {
    sedi: [
      { field: "nome", required: true, maxLength: 200 },
      { field: "tipologia", enum: ["Ufficio", "Industriale", "Logistico/magazzino", "Commerciale", "Pubblico/ricettivo", "Sanitario", "Altro"] },
      { field: "classeRischio", enum: ["Basso", "Medio", "Alto"] }
    ],
    persone: [
      { field: "nome", required: true, maxLength: 200 },
      { field: "stato", enum: ["attivo", "cessato", "sospeso"] }
    ],
    nomine: [
      { field: "personaId", required: true },
      { field: "ruoloCode", required: true },
      { field: "stato", enum: ["in_vigore", "revocato", "scaduto", "bozza"] }
    ],
    asset: [
      { field: "nome", required: true, maxLength: 200 },
      { field: "stato", enum: ["proposto", "attivo", "limitato", "fuori_servizio", "in_manutenzione", "ritirato", "alienato"] },
      { field: "criticita", enum: ["critica", "alta", "media", "bassa"] }
    ],
    rischi: [
      { field: "pericolo", required: true, maxLength: 300 },
      { field: "probabilità", min: 1, max: 5 },
      { field: "severità", min: 1, max: 5 }
    ],
    infortuni: [
      { field: "lavoratore", required: true, maxLength: 200 },
      { field: "descrizione", required: true },
      { field: "denunciaINAIL", enum: ["da verificare", "inviata", "non necessaria"] }
    ],
    manutenzioni: [
      { field: "impianto", required: true },
      { field: "frequenzaGiorni", min: 1 }
    ],
    scadenzeManuali: [
      { field: "titolo", required: true, maxLength: 300 },
      { field: "scadenza", required: true }
    ],
    documenti: [
      { field: "titolo", required: true, maxLength: 300 }
    ],
    certificazioni: [
      { field: "lavoratore", required: true },
      { field: "tipo", required: true }
    ],
    contratti: [
      { field: "oggetto", required: true, maxLength: 300 },
      { field: "stato", enum: ["bozza", "in_corso", "in_scadenza", "rinnovato", "risolto"] },
      { field: "importo", min: 0 }
    ],
    spese: [
      { field: "data", required: true },
      { field: "categoria", required: true },
      { field: "importo", min: 0, required: true }
    ]
  };

  class ValidationError extends Error {
    constructor(fields) {
      super("Validazione fallita: " + fields.map(function (f) { return f.field + ": " + f.msg; }).join("; "));
      this.name = "ValidationError";
      this.fields = fields;
    }
  }

  /* ================= Dataset vuoto ================= */
  function emptyDataset() {
    return {
      schema: SCHEMA_VERSION,
      meta: {
        created: U.todayISO(), updated: U.todayISO(), app: "HSE Facility Manager", version: "2.0.0",
        counters: {}
      },
      organizzazione: {
        ragioneSociale: "", codiceFiscale: "", pIVA: "", settore: "", addetti: "",
        sedeLegale: "", rspp: "", rlsv: "", medicoCompetente: "", coordinatoreSicurezza: ""
      },
      sedi: [], manutentori: [], manutenzioni: [], interventi: [],
      rischi: [], dpi: [], infortuni: [], nearmiss: [], audit: [],
      formazione: [], certificazioni: [], contattiEmergenza: [], adempimenti: [], documenti: [],
      persone: [], nomine: [], asset: [], scadenzeManuali: [], contratti: [], spese: [],
      archive: [],
      auditLog: [],
      preferenze: { seedDone: false, sogliaScadenzaGiorni: 60, profile: "admin", theme: "light" }
    };
  }

  /* ================= Seed: obblighi di legge (cap. 09) ================= */
  function seedAdempimenti() {
    const a = function (titolo, norma, periodicità, categoria, note) {
      return {
        id: U.uid("ademp"), titolo: titolo, riferimentoNormativo: norma,
        periodicità: periodicità, categoria: categoria, note: note || "",
        stato: "da_pianificare", ultimaEsecuzione: "", prossimaScadenza: "", responsabile: ""
      };
    };
    return [
      a("Valutazione dei Rischi (DVR)", "D.Lgs. 81/2008, artt. 17, 28-29 e Titolo II",
        "Rivalutazione almeno annuale e a ogni modifica significativa dell'organizzazione, processi o impianti", "sicurezza",
        "Il DVR deve contenere identità del datore di lavoro, descrizione dei processi, elenco rischi per unità produttiva, misure di prevenzione/protezione e programma degli interventi (art. 29)."),
      a("Nomina RSPP e incarichi responsabili", "D.Lgs. 81/2008, artt. 17 c.2, 32, 34-35",
        "In caso di modifiche organizzative o di nomina", "sicurezza",
        "Il datore di lavoro designa il RSPP e comunica la designazione agli organi di vigilanza (ATS/INAIL)."),
      a("Elezione/designa RLS", "D.Lgs. 81/2008, artt. 47-50",
        "Ogni mandato RLS (3 anni)", "sicurezza",
        "L'RLS è eletto o designato dai lavoratori: registrare il verbale di elezione, non generare una nomina datoriale impropria."),
      a("Formazione specifica lavoratori", "D.Lgs. 81/2008 art. 34-37; Accordo Stato-Regioni 21/12/2011",
        "Aggiornamento ogni 5 anni; formazione all'avvio e in caso di modifiche", "sicurezza",
        "Formazione specifica 4/8/12 ore secondo livello di rischio; documentare contenuti, durata, frequenza, verifica apprendimento."),
      a("Formazione preposti", "D.Lgs. 81/2008 art. 37; Accordo Stato-Regioni 21/12/2011",
        "Aggiornamento ogni 5 anni", "sicurezza",
        "Preposti: 8 ore iniziale + 6 ore aggiornamento quinquennale."),
      a("Formazione addetti antincendio ed emergenze", "D.Lgs. 81/2008 art. 37; D.M. 2 settembre 2021",
        "Verifica periodica e ad ogni cambio di addetti", "sicurezza",
        "4/8/12 ore in funzione del livello di rischio; prove di emergenza documentate (D.M. 3/8/2015 per attività aperte al pubblico)."),
      a("Sorveglianza sanitaria", "D.Lgs. 81/2008 artt. 35, 41, Titolo III",
        "Periodicità definita dal Medico Competente", "sicurezza",
        "Visita preventivamente all'assunzione e periodica; giudizio di idoneità; riservatezza dei dati sanitari. Nel gestionale NON archiviare diagnosi o referti."),
      a("Consegna e verifica DPI", "D.Lgs. 81/2008 artt. 77-80; Reg. UE 2016/425",
        "All'assunzione, a ogni cambio di mansione, secondo istruzioni fabbricante", "sicurezza",
        "DPI marchiati CE, gratuiti, formati all'uso; DPI di III categoria con verifiche periodiche e quarantena dopo eventi."),
      a("Manutenzione impianti termici (caldaie)", "D.P.R. 74/2013; D.M. 37/2022",
        "Controllo efficienza secondo disciplina vigente", "impianti",
        "Manutenzione da tecnico abilitato; libretto di impianto; conservare certificazioni di conformità."),
      a("Manutenzione ascensori", "D.P.R. 430/2020; norme UNI 11301/UNI EN 81",
        "Manutenzione periodica e controllo da ente notificato", "impianti",
        "Società abilitate; registro di controllo; conservare verbali."),
      a("Impianti elettrici e messa a terra", "D.M. 37/2022; CEI 11-61; CEI 64-8; D.M. 370/2008 (DPR 462)",
        "Verifiche periodiche con RVI; DPR 462 secondo classe l'installazione", "impianti",
        "Conservare Rapporti di Verifica Impianto e certificazioni ditte abilitate."),
      a("Scariche atmosferiche", "CEI 81-1; UNI 9914",
        "Verifica periodica (di norma biennale) e dopo fulmini", "impianti",
        "Misura resistenza di terra documentata."),
      a("Gestione rifiuti e formulari", "D.Lgs. 152/2006 e s.m.i. (Parte IV)",
        "Continuativa; registro cronologico e FIR per ogni trasporto", "ambientale",
        "Registro cronologico, FIR, Albo gestori; verificare obblighi di comunicazione vigenti."),
      a("Certificato di Prestazione Energetica (APE)", "D.Lgs. 192/2005 e s.m.i.",
        "In vendita/locazione; validità variabile regionale", "documentazione",
        "APE obbligatorio per edifici in vendita o locazione."),
      a("Denuncia infortuni INAIL", "D.P.R. 1124/1965",
        "Entro 5 giorni dalla denuncia dell'evento", "sicurezza",
        "Denuncia telemica di infortuni (sul lavoro, in itinere) e malattie professionali; la mancata denuncia è sanzionata."),
      a("Videosorveglianza (se presente)", "GDPR Reg. UE 2016/679; Disposizioni Garante",
        "Valutare periodicamente liceità, cartellonistica, registro trattamenti", "documentazione",
        "Minimizzazione, informativa lavoratori, registro dei trattamenti."),
      a("Sicurezza cantieri (appalti Titolo IV)", "D.Lgs. 81/2008, Titolo IV (artt. 89-108)",
        "Per ogni cantiere: PSC, CSP/CSE, coordinamento", "sicurezza",
        "Nomina CSP/CSE, PSC, idoneità tecnico-professionale, DURC; fascicolo opera."),
      a("Legionella e torri evaporative", "Linee guida ISS/Ministero della Salute",
        "Monitoraggio e manutenzione periodica", "ambientale",
        "Impianti che generano aerosol: manutenzione, monitoraggio, trattamenti."),
      a("Prove di emergenza", "D.Lgs. 81/2008; D.M. 2/9/2021; D.M. 3/8/2015",
        "Almeno annuale (o CSPVP regionale)", "sicurezza",
        "Documentare data, partecipanti aggregati, esiti, anomalie, azioni."),
      a("F-Gas e refrigeranti (se impianti presenti)", "Reg. UE 517/2013; D.M. vigente",
        "Registri e controlli secondo soglia tCO2eq", "ambientale",
        "Registro interventi F-Gas, qualifiche operatori; verificare applicabilità.")
    ];
  }

  /* ================= Normalizzazione / migrazione ================= */
  const COLLECTIONS = ["sedi", "manutentori", "manutenzioni", "interventi", "rischi", "dpi",
    "infortuni", "nearmiss", "audit", "formazione", "certificazioni", "contattiEmergenza",
    "adempimenti", "documenti", "persone", "nomine", "asset", "scadenzeManuali", "contratti", "spese"];

  function nextCode(name) {
    if (!data.meta.counters) data.meta.counters = {};
    const n = (data.meta.counters[name] || 0) + 1;
    data.meta.counters[name] = n;
    const prefix = CODE_PREFIX[name] || name.slice(0, 3).toUpperCase();
    return prefix + "-" + String(n).padStart(4, "0");
  }

  function envelope(rec, name, isNew) {
    if (!rec.id) rec.id = U.uid(name.slice(0, 4));
    if (!rec.code) rec.code = nextCode(name);
    rec.schemaVersion = SCHEMA_VERSION;
    if (isNew) {
      rec.createdAt = new Date().toISOString();
      rec.createdBy = currentActor();
      rec.revision = 1;
    }
    rec.updatedAt = new Date().toISOString();
    rec.updatedBy = currentActor();
    if (rec.archivedAt === undefined) rec.archivedAt = null;
    return rec;
  }

  function currentActor() {
    const p = (data && data.preferenze && data.preferenze.profile) || "admin";
    return { admin: "admin", gestore: "gestore", lettura: "lettura" }[p] || p;
  }

  function validate(name, rec) {
    const rules = VALIDATION[name];
    if (!rules) return;
    const errs = [];
    rules.forEach(function (r) {
      const v = rec[r.field];
      if (r.required && (v === undefined || v === null || String(v).trim() === "")) {
        errs.push({ field: r.field, msg: "campo obbligatorio" });
        return;
      }
      if (r.enum && v !== undefined && v !== "" && r.enum.indexOf(v) === -1) {
        errs.push({ field: r.field, msg: "valore non previsto: " + v });
      }
      if (r.maxLength !== undefined && typeof v === "string" && v.length > r.maxLength) {
        errs.push({ field: r.field, msg: "massimo " + r.maxLength + " caratteri" });
      }
      // Vincoli numerici: solo regole con min/max espliciti (es. probabilità 1-5).
      // Le lunghezze di testo usano maxLength, per non confondere i due vincoli.
      if ((r.min !== undefined || r.max !== undefined) && v !== undefined && v !== "" && v !== null) {
        const n = Number(v);
        if (isNaN(n)) errs.push({ field: r.field, msg: "valore numerico atteso" });
        else {
          if (r.min !== undefined && n < r.min) errs.push({ field: r.field, msg: "minimo " + r.min });
          if (r.max !== undefined && n > r.max) errs.push({ field: r.field, msg: "massimo " + r.max });
        }
      }
    });
    if (errs.length) throw new ValidationError(errs);
  }

  function normalizeDataset(raw) {
    const base = emptyDataset();
    if (!raw || typeof raw !== "object") return base;
    const ds = raw;
    COLLECTIONS.forEach(function (k) { if (!Array.isArray(ds[k])) ds[k] = []; });
    if (!Array.isArray(ds.archive)) ds.archive = [];
    if (!Array.isArray(ds.auditLog)) ds.auditLog = [];
    if (!ds.organizzazione || typeof ds.organizzazione !== "object") ds.organizzazione = base.organizzazione;
    if (!ds.meta || typeof ds.meta !== "object") ds.meta = base.meta;
    if (!ds.meta.counters || typeof ds.meta.counters !== "object") ds.meta.counters = {};
    if (!ds.preferenze || typeof ds.preferenze !== "object") ds.preferenze = base.preferenze;
    if (typeof ds.preferenze.seedDone === "undefined") ds.preferenze.seedDone = false;
    if (typeof ds.preferenze.sogliaScadenzaGiorni === "undefined") ds.preferenze.sogliaScadenzaGiorni = 60;
    if (!ds.preferenze.profile) ds.preferenze.profile = "admin";
    if (!ds.preferenze.theme) ds.preferenze.theme = "light";
    if (!ds.meta.created) ds.meta.created = U.todayISO();
    // migrazione: garantisce id/code/revision su record legacy
    COLLECTIONS.forEach(function (k) {
      ds[k].forEach(function (rec) {
        if (!rec.id) rec.id = U.uid(k.slice(0, 4));
        if (!rec.code) rec.code = nextCode(k);
        if (!rec.revision) rec.revision = 1;
        if (!rec.schemaVersion) rec.schemaVersion = SCHEMA_VERSION;
        if (!rec.createdAt) rec.createdAt = new Date().toISOString();
        if (!rec.createdBy) rec.createdBy = "migrazione";
        if (!rec.updatedAt) rec.updatedAt = rec.createdAt;
        if (!rec.updatedBy) rec.updatedBy = "migrazione";
        if (rec.archivedAt === undefined) rec.archivedAt = null;
      });
    });
    ds.meta.updated = U.todayISO();
    return ds;
  }

  /* ================= Stato ================= */
  let data = emptyDataset();
  let listeners = [];
  let saveTimer = null;
  let fsHandle = null;
  const fsAvailable = ("showDirectoryPicker" in window);
  let lastSaved = 0;
  let storageMode = "localStorage";
  let apiMode = false;
  let apiRevision = 0;
  let apiConflict = false;

  /* ---------- Persistenza: server locale (API REST, cap. 01.01-01.03) ---------- */
  function detectApi() {
    if (location.protocol !== "http:" && location.protocol !== "https:") return Promise.resolve(false);
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 1500);
    return fetch("/api/v1/health", { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(timer); return r.ok ? r.json() : null; })
      .then(function (j) { return !!(j && j.status === "ok"); })
      .catch(function () { clearTimeout(timer); return false; });
  }
  function fetchDatasetFromServer() {
    return fetch("/api/v1/dataset", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 404) {
          // Server raggiungibile ma dataset ancora inesistente: il primo
          // salvataggio lo creerà. Il modo storage deve comunque riflettere
          // la disponibilità del server (governance cap. 01.01).
          storageMode = "server+localStorage";
          return false;
        }
        if (!r.ok) throw new Error("HTTP " + r.status);
        apiRevision = Number(r.headers.get("X-Revision") || 0) || 0;
        return r.json();
      })
      .then(function (obj) {
        if (obj && typeof obj === "object" && obj.schema) {
          data = normalizeDataset(obj);
          storageMode = "server+localStorage";
          return true;
        }
        return false;
      })
      .catch(function () { return false; });
  }
  function putDatasetToServer() {
    return fetch("/api/v1/dataset", {
      method: "PUT", cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Revision": String(apiRevision) },
      body: JSON.stringify(data)
    }).then(function (r) {
      if (r.status === 409) {
        apiConflict = true;
        storageMode = "conflitto revisione (ricaricare la pagina)";
        notify("conflict");
        return false;
      }
      if (r.ok) {
        const rev = Number(r.headers.get("X-Revision") || 0);
        if (rev) apiRevision = rev;
        apiConflict = false;
        storageMode = "server+localStorage";
        return true;
      }
      throw new Error("HTTP " + r.status);
    }).catch(function () {
      apiMode = false;
      storageMode = "localStorage (server non raggiungibile)";
      notify("save-error");
      return false;
    });
  }

  function saveToLocalStorage() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); return true; }
    catch (e) { console.error("localStorage full", e); return false; }
  }
  function loadFromLocalStorage() {
    try { const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }

  function openFSDB() {
    return new Promise(function (resolve) {
      if (!("indexedDB" in window)) return resolve(null);
      const req = indexedDB.open(FS_DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(FS_DB_STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
    });
  }
  function saveFSHandle(handle) {
    return openFSDB().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        const tx = db.transaction(FS_DB_STORE, "readwrite");
        tx.objectStore(FS_DB_STORE).put(handle, FS_DB_KEY);
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = function () { db.close(); resolve(); };
      });
    });
  }
  function getFSHandle() {
    return openFSDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        const tx = db.transaction(FS_DB_STORE, "readonly");
        const req = tx.objectStore(FS_DB_STORE).get(FS_DB_KEY);
        req.onsuccess = function () { db.close(); resolve(req.result || null); };
        req.onerror = function () { db.close(); resolve(null); };
      });
    });
  }
  async function writeFileToFolder(handle, relPath, text) {
    const parts = relPath.split("/");
    let dir = handle;
    for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i], { create: true });
    const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true });
    const w = await fh.createWritable();
    await w.write(text);
    await w.close();
  }
  async function readFileFromFolder(handle) {
    try {
      const fh = await handle.getFileHandle(DB_FILENAME);
      const file = await fh.getFile();
      return JSON.parse(await file.text());
    } catch (e) { return null; }
  }
  async function ensurePermission(handle) {
    if (!handle) return "none";
    try {
      if (handle.queryPermission && (await handle.queryPermission({ mode: "readwrite" })) === "granted") return "granted";
      if (handle.requestPermission) return await handle.requestPermission({ mode: "readwrite" });
      return "unknown";
    } catch (e) { return "error"; }
  }

  function persistNow() {
    data.meta.updated = U.todayISO();
    saveToLocalStorage();
    lastSaved = Date.now();
    notify("saved");
    if (apiMode) { putDatasetToServer(); }
    if (fsHandle) {
      const text = JSON.stringify(data, null, 2);
      writeFileToFolder(fsHandle, DB_FILENAME, text).then(function () {
        storageMode = "file+localStorage";
        notify("saved");
      }).catch(function (err) {
        console.error("Scrittura file fallita", err);
        storageMode = "localStorage (errore scrittura file)";
        notify("save-error");
      });
    }
  }
  const persist = U.debounce(persistNow, 350);

  function getData() { return data; }
  function subscribe(fn) { listeners.push(fn); }
  function getApiMode() { return apiMode; }
  function hasConflict() { return apiConflict; }

  function notify(reason) {
    listeners.forEach(function (fn) { try { fn(reason, data); } catch (e) { console.error(e); } });
  }

  /* ================= Audit trail (cap. 01.02/02.08) ================= */
  function auditEvent(action, entityType, entityId, detail) {
    const ev = {
      id: U.uid("ev"), tenantId: "local", actor: currentActor(),
      action: action, entityType: entityType, entityId: entityId,
      detail: detail || {}, timestamp: new Date().toISOString()
    };
    data.auditLog.push(ev);
    if (data.auditLog.length > AUDIT_CAP) data.auditLog.splice(0, data.auditLog.length - AUDIT_CAP);
    return ev;
  }

  /* ================= API CRUD con governance ================= */
  function collection(name) {
    if (!Array.isArray(data[name])) data[name] = [];
    return data[name];
  }

  function assertWrite() {
    if (data.preferenze.profile === "lettura") {
      FHSE.ui.toast("Profilo in sola lettura: scrittura non consentita", "warn");
      return false;
    }
    return true;
  }

  function addItem(name, item) {
    if (!assertWrite()) return null;
    const rec = Object.assign({}, item);
    try { validate(name, rec); } catch (e) {
      if (e instanceof ValidationError) {
        FHSE.ui.toast("Dato non valido — " + e.fields.map(function (f) { return f.field + ": " + f.msg; }).join("; "), "err", 5000);
        return null;
      }
      throw e;
    }
    envelope(rec, name, true);
    collection(name).unshift(rec);
    auditEvent("CREATE", name, rec.id, { code: rec.code });
    commit();
    return rec;
  }

  function updateItem(name, id, patch) {
    if (!assertWrite()) return null;
    const arr = collection(name);
    const idx = arr.findIndex(function (x) { return x.id === id; });
    if (idx === -1) return null;
    const before = arr[idx];
    const rec = Object.assign({}, before, patch);
    try { validate(name, rec); } catch (e) {
      if (e instanceof ValidationError) {
        FHSE.ui.toast("Dato non valido — " + e.fields.map(function (f) { return f.field + ": " + f.msg; }).join("; "), "err", 5000);
        return null;
      }
      throw e;
    }
    rec.revision = (before.revision || 1) + 1;
    envelope(rec, name, false);
    const changed = Object.keys(patch).filter(function (k) {
      return JSON.stringify(before[k]) !== JSON.stringify(patch[k]);
    });
    arr[idx] = rec;
    auditEvent("UPDATE", name, id, { code: rec.code, revision: rec.revision, changedFields: changed });
    commit();
    return rec;
  }

  /* Cancellazione LOGICA con motivazione (cap. 01.02): il record finisce
     in archive, ripristinabile; l'audit trail conserva traccia. */
  function removeItem(name, id, reason) {
    if (!assertWrite()) return false;
    const arr = collection(name);
    const idx = arr.findIndex(function (x) { return x.id === id; });
    if (idx === -1) return false;
    const rec = arr.splice(idx, 1)[0];
    rec.archivedAt = new Date().toISOString();
    rec.archiveReason = reason || "cancellazione logica";
    rec.archivedBy = currentActor();
    rec.__originName = name;
    data.archive.push(rec);
    auditEvent("ARCHIVE", name, id, { code: rec.code, reason: rec.archiveReason });
    commit();
    return true;
  }

  function restoreItem(name, id) {
    if (!assertWrite()) return false;
    const arr = data.archive;
    let idx = arr.findIndex(function (x) { return x.id === id && x.__originName === name; });
    if (idx === -1) idx = arr.findIndex(function (x) { return x.id === id; });
    if (idx === -1) return false;
    const rec = arr.splice(idx, 1)[0];
    rec.archivedAt = null; rec.archiveReason = null; rec.archivedBy = null;
    const target = rec.__originName && COLLECTIONS.indexOf(rec.__originName) !== -1 ? rec.__originName : name;
    collection(target).unshift(rec);
    auditEvent("RESTORE", target, id, {});
    commit();
    return true;
  }

  function archivedList() { return data.archive; }

  function getItem(name, id) {
    return collection(name).find(function (x) { return x.id === id; }) || null;
  }

  function commit() { persist(); notify("changed"); }

  /* ================= Connessione cartella ================= */
  async function connectFolder() {
    if (!("showDirectoryPicker" in window)) {
      throw new Error("Browser senza File System Access API: usa Chrome/Edge oppure i backup manuali.");
    }
    const handle = await window.showDirectoryPicker({ id: "fhse-db", mode: "readwrite" });
    await writeFileToFolder(handle, DB_FILENAME, JSON.stringify(data, null, 2));
    fsHandle = handle;
    storageMode = "file+localStorage";
    await saveFSHandle(handle);
    auditEvent("FOLDER_CONNECTED", "system", "-", {});
    notify("folder-connected");
    return handle;
  }
  async function disconnectFolder() {
    fsHandle = null;
    storageMode = "localStorage";
    try {
      const db = await openFSDB();
      if (db) await new Promise(function (resolve) {
        const tx = db.transaction(FS_DB_STORE, "readwrite");
        tx.objectStore(FS_DB_STORE).delete(FS_DB_KEY);
        tx.oncomplete = resolve; tx.onerror = resolve; tx.onabort = resolve;
      });
    } catch (e) { /* ignora */ }
    notify("folder-disconnected");
  }

  /* Allegati documenti su disco (cap. 02.08): documenti/<uuid>/original.ext */
  async function putDocumentFile(docId, file, storedName) {
    if (!fsHandle) throw new Error("Collega la cartella database per allegare file binari.");
    const buf = await file.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buf);
    const sha = Array.prototype.map.call(new Uint8Array(hash), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    const ext = (file.name.split(".").pop() || "bin").toLowerCase();
    const fname = storedName || ("original." + ext);
    const parts = ["documents", docId];
    let dir = fsHandle;
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    const fh = await dir.getFileHandle(fname, { create: true });
    const w = await fh.createWritable();
    await w.write(buf);
    await w.close();
    return { storedName: fname, sizeBytes: file.size, sha256: sha, mime: file.type || "application/octet-stream" };
  }

  /* ================= Allegati per record (manutenzioni, contratti) =================
     I meta-documenti vivono nel dataset (rec._docs, così viaggiano nel backup JSON);
     i binari su disco:
       - modalità server: runtime/tenants/<t>/documents/<coll>/<recId>/<storedName> (API)
       - modalità file:   cartella collegata documents/<coll>__<recId>/<storedName> */
  const DOCS_ALLOWED = ["manutenzioni", "contratti"];
  function sanitizeDocName(name) {
    const base = String(name || "").split(/[\\/]/).pop() || "allegato";
    return base.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120) || "allegato";
  }
  function docsOf(coll, recId) {
    const rec = getItem(coll, recId);
    if (!rec) return [];
    if (!Array.isArray(rec._docs)) rec._docs = [];
    return rec._docs;
  }
  function docsURL(coll, recId, storedName) {
    if (!apiMode) return null;
    return "/api/v1/documents/" + encodeURIComponent(coll) + "/" + encodeURIComponent(recId) + "/" + encodeURIComponent(storedName);
  }
  function docsAdd(coll, recId, file) {
    if (DOCS_ALLOWED.indexOf(coll) === -1) return Promise.reject(new Error("Allegati non previsti per questa collezione."));
    const rec = getItem(coll, recId);
    if (!rec) return Promise.reject(new Error("Record non trovato."));
    if (apiMode) {
      return fetch("/api/v1/documents/" + encodeURIComponent(coll) + "/" + encodeURIComponent(recId), {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(file.name), "X-Mime": file.type || "application/octet-stream" },
        body: file
      }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.message || "HTTP " + r.status); });
        return r.json();
      }).then(function (meta) { registerDoc(coll, recId, meta, file); });
    }
    if (fsHandle) return putDocumentFile(coll + "__" + recId, file, sanitizeDocName(file.name)).then(function (meta) { registerDoc(coll, recId, meta, file); });
    return Promise.reject(new Error("Per allegare file: avvia il server locale (Avvia HSE Facility Manager.bat) oppure collega la cartella database in Impostazioni."));
  }
  function registerDoc(coll, recId, meta, file) {
    const rec = getItem(coll, recId);
    meta.id = U.uid("doc");
    meta.name = file.name;
    meta.uploadedAt = new Date().toISOString();
    rec._docs = rec._docs || [];
    rec._docs.push(meta);
    commit();
    return meta;
  }
  function docsRemove(coll, recId, docId) {
    const rec = getItem(coll, recId);
    if (!rec || !Array.isArray(rec._docs)) return Promise.resolve();
    const i = rec._docs.findIndex(function (d) { return d.id === docId; });
    if (i === -1) return Promise.resolve();
    const meta = rec._docs[i];
    const p = apiMode
      ? fetch("/api/v1/documents/" + encodeURIComponent(coll) + "/" + encodeURIComponent(recId) + "/" + encodeURIComponent(meta.storedName), { method: "DELETE" }).catch(function () {})
      : (fsHandle ? removeFileFromFolder(coll + "__" + recId, meta.storedName).catch(function () {}) : Promise.resolve());
    return p.then(function () {
      rec._docs.splice(i, 1);
      commit();
    });
  }
  async function removeFileFromFolder(docId, storedName) {
    if (!fsHandle) throw new Error("Cartella non collegata.");
    const dir = await fsHandle.getDirectoryHandle("documents", { create: true });
    const sub = await dir.getDirectoryHandle(docId, { create: true });
    await sub.removeEntry(storedName);
  }
  async function getDocumentFile(docId, storedName) {
    if (!fsHandle) throw new Error("Cartella non collegata.");
    let dir = fsHandle;
    dir = await dir.getDirectoryHandle("documents", { create: true });
    dir = await dir.getDirectoryHandle(docId, { create: false });
    const fh = await dir.getFileHandle(storedName, { create: false });
    return await fh.getFile();
  }

  /* ================= Backup / ripristino ================= */
  function exportBackup() {
    const stamp = U.todayISO().replace(/-/g, "");
    U.downloadText("database_" + stamp + ".json", JSON.stringify(data, null, 2));
    auditEvent("EXPORT", "system", "-", {});
  }
  function importBackup(obj) {
    const incoming = normalizeDataset(obj);
    auditEvent("IMPORT", "system", "-", { sedi: incoming.sedi.length });
    data = incoming;
    commit();
    notify("imported");
  }
  function resetAll() {
    auditEvent("RESET", "system", "-", {});
    data = emptyDataset();
    data.adempimenti = seedAdempimenti();
    data.preferenze.seedDone = true;
    commit();
    notify("reset");
  }
  function loadDemo() {
    const ok = FHSE.demoData ? FHSE.demoData.build(data) : null;
    if (ok) { auditEvent("DEMO_LOADED", "system", "-", {}); commit(); notify("demo-loaded"); }
    return ok;
  }
  /* Rimuove SOLO i record taggati _demo (cap. 00: dati demo rimovibili) */
  function removeDemoData() {
    let removed = 0;
    COLLECTIONS.forEach(function (k) {
      const arr = collection(k);
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i]._demo) { arr.splice(i, 1); removed++; }
      }
    });
    auditEvent("DEMO_REMOVED", "system", "-", { removed: removed });
    commit();
    notify("demo-removed");
    return removed;
  }
  function countDemo() {
    let n = 0;
    COLLECTIONS.forEach(function (k) {
      collection(k).forEach(function (r) { if (r._demo) n++; });
    });
    return n;
  }

  function setProfile(p) {
    data.preferenze.profile = p;
    auditEvent("PROFILE_CHANGED", "system", "-", { profile: p });
    commit();
  }
  function setTheme(t) {
    data.preferenze.theme = t;
    commit();
  }

  function getStorageMode() { return storageMode; }
  function getLastSaved() { return lastSaved; }
  function isFolderConnected() { return !!fsHandle; }
  function getProfile() { return data.preferenze.profile; }
  function canWrite() { return data.preferenze.profile !== "lettura"; }
  function isAdmin() { return data.preferenze.profile === "admin"; }

  function init() {
    const fromLS = loadFromLocalStorage();
    if (fromLS) {
      data = normalizeDataset(fromLS);
    } else {
      data = emptyDataset();
      data.adempimenti = seedAdempimenti();
      data.preferenze.seedDone = true;
      saveToLocalStorage();
    }
    return detectApi().then(function (ok) {
      apiMode = ok;
      return ok ? fetchDatasetFromServer() : false;
    }).then(function () {
    return getFSHandle().then(function (handle) {
      if (!handle) return;
      fsHandle = handle;
      return ensurePermission(handle).then(function (perm) {
        if (perm === "granted" || perm === "unknown") {
          storageMode = "file+localStorage";
          const p = readFileFromFolder(handle);
          if (p && typeof p.then === "function") {
            return p.then(function (fileData) {
              if (fileData && fileData.schema) {
                data = normalizeDataset(fileData);
                saveToLocalStorage();
                notify("loaded-from-file");
              }
            });
          }
        } else {
          storageMode = "localStorage (cartella non concessa)";
        }
      });
    }).catch(function (e) { console.error("Errore ripristino cartella", e); })
      .then(function () { notify("init"); return data; });
    });
  }

  return {
    init: init, getData: getData, subscribe: subscribe, commit: commit, persistNow: persistNow,
    collection: collection, addItem: addItem, updateItem: updateItem, removeItem: removeItem,
    restoreItem: restoreItem, archivedList: archivedList, getItem: getItem,
    connectFolder: connectFolder, disconnectFolder: disconnectFolder, isFolderConnected: isFolderConnected,
    getStorageMode: getStorageMode, getLastSaved: getLastSaved, fsAvailable: fsAvailable,
    getApiMode: getApiMode, hasConflict: hasConflict,
    exportBackup: exportBackup, importBackup: importBackup, resetAll: resetAll, loadDemo: loadDemo,
    removeDemoData: removeDemoData, countDemo: countDemo,
    setProfile: setProfile, getProfile: getProfile, canWrite: canWrite, isAdmin: isAdmin, setTheme: setTheme,
    seedAdempimenti: seedAdempimenti, emptyDataset: emptyDataset, normalizeDataset: normalizeDataset,
    putDocumentFile: putDocumentFile, getDocumentFile: getDocumentFile,
    docsOf: docsOf, docsAdd: docsAdd, docsRemove: docsRemove, docsURL: docsURL,
    auditLog: function () { return data.auditLog; },
    SCHEMA_VERSION: SCHEMA_VERSION, DB_FILENAME: DB_FILENAME,
    ValidationError: ValidationError
  };
})();