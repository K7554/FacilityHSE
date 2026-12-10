/* ============================================================
   demo.js — Dataset DIMOSTRATIVO coerente (tag _demo, removibile)
   Scenario: campus 22.000 m², 8 edifici, 200 dipendenti.
   Attività: meccatronica, attrezzeria, stampa 3D industriale,
   linea SMT, collaudo prodotti ottici, assemblaggio WDM
   (laser acquistati dal fornitore, in azienda solo saldati su board).
   Tutti i record portano _demo: true e sono removibili senza
   toccare i dati reali (cap. 00 del manuale).
   ============================================================ */
window.FHSE = window.FHSE || {};
FHSE.demoData = (function () {
  "use strict";
  const U = FHSE.utils;
  const store = FHSE.store;

  /* PRNG deterministico: dati demo riproducibili fra le esecuzioni */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let rnd = mulberry32(20261210);
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function rint(min, max) { return min + Math.floor(rnd() * (max - min + 1)); }

  const NOMI = ["Marco", "Luca", "Giulia", "Alessandro", "Francesca", "Davide", "Sara", "Andrea", "Elena", "Matteo",
    "Chiara", "Simone", "Valentina", "Federico", "Martina", "Giovanni", "Laura", "Pietro", "Anna", "Roberto",
    "Silvia", "Nicola", "Ilaria", "Stefano", "Cinzia"];
  const COGNOMI = ["Rossi", "Bianchi", "Ferrari", "Esposito", "Ricci", "Marino", "Greco", "Bruno", "Gallo", "Conti",
    "De Luca", "Mancini", "Costa", "Giordano", "Rizzo", "Moretti", "Barbieri", "Fontana", "Santoro", "Mariani",
    "Rinaldi", "Caruso", "Ferraro", "Colombo", "Villa", "Longo", "Pellegrini", "Testa", "Guerra", "Palmieri"];

  const HOY = U.todayISO();
  const NOW = new Date().toISOString();
  function base(coll, rec, codeSeq) {
    rec.id = rec.id || U.uid(coll.slice(0, 4));
    rec.code = rec.code || (codeSeq.prefix + "-D" + String(codeSeq.n++).padStart(4, "0"));
    rec._demo = true;
    rec.schemaVersion = store.SCHEMA_VERSION;
    rec.revision = 1;
    rec.createdAt = NOW;
    rec.updatedAt = NOW;
    rec.createdBy = "demo";
    rec.updatedBy = "demo";
    if (rec.archivedAt === undefined) rec.archivedAt = null;
    return rec;
  }

  function build(ds) {
    rnd = mulberry32(20261210);
    const seq = {};
    function s(name, prefix) { seq[name] = { prefix: prefix, n: 1 }; return seq[name]; }
    ["sedi", "persone", "nomine", "asset", "manutenzioni", "interventi", "rischi", "dpi",
      "infortuni", "nearmiss", "audit", "formazione", "certificazioni", "contattiEmergenza",
      "scadenzeManuali", "adempimenti", "contratti", "spese"].forEach(function (k) { s(k, { sedi: "SED", persone: "PRS", nomine: "NOM", asset: "AST", manutenzioni: "MAN", interventi: "INT", rischi: "RIS", dpi: "DPI", infortuni: "INF", nearmiss: "NMS", audit: "AUD", formazione: "FRM", certificazioni: "CRT", contattiEmergenza: "CTT", scadenzeManuali: "SCD", adempimenti: "ADP", contratti: "CTR", spese: "SPZ" }[k]); });

    /* 0) rimuove eventuale demo precedente (idempotenza) */
    Object.keys(seq).forEach(function (k) {
      if (Array.isArray(ds[k])) ds[k] = ds[k].filter(function (r) { return !r._demo; });
    });

    /* ---------- 1) Campus + 8 edifici (22.000 m², 200 addetti) ---------- */
    const campus = base("sedi", {
      nome: "Campus Meccatronico Esempio — 22.000 m²",
      tipologia: "Industriale", tipoSede: "campus",
      indirizzo: "Zona Industriale Essempiva 1", città: "Brescia", provincia: "BS", cap: "25100",
      superficie: 22000, occupanti: 200,
      classeRischio: "Medio",
      note: "Superficie lorda complessiva 22.000 m²: edifici per 18.200 m², aree esterne (parchi, piazzali carico/scarico, verde, cabina MT) per il resto. Attività: meccatronica, attrezzeria, stampa 3D industriale, linea SMT, collaudo ottico, assemblaggio WDM."
    }, seq.sedi);
    ds.sedi.unshift(campus);

    const EDIFICI = [
      { key: "A", nome: "Edificio A — Meccatronica & Assemblaggi", tipologia: "Industriale", superficie: 3200, occupanti: 52, rischio: "Medio", note: "Banchi di assemblaggio, nastrotransport, MMC, preposti di reparto" },
      { key: "B", nome: "Edificio B — Attrezzeria & Macchine Utensili", tipologia: "Industriale", superficie: 2600, occupanti: 34, rischio: "Alto", note: "Torni/fresatrici CNC, rumorosità, fluidi da taglio, trucioli" },
      { key: "C", nome: "Edificio C — Stampa 3D Industriale", tipologia: "Industriale", superficie: 1800, occupanti: 18, rischio: "Medio", note: "Forni di polimerizzazione, filtri,UFPD/nanoparticole, rischio incendio polimeri" },
      { key: "D", nome: "Edificio D — Linea SMT & Elettronica", tipologia: "Industriale", superficie: 2400, occupanti: 26, rischio: "Medio", note: "Placement, forno rifusione, AOI; fumi da saldatura e flux; ESD (qualità)" },
      { key: "E", nome: "Edificio E — Collaudo Ottico & Cleanroom", tipologia: "Industriale", superficie: 1500, occupanti: 16, rischio: "Medio", note: "Banchi prova ottici, cleanroom ISO 7, sorgenti luminose in collaudo" },
      { key: "F", nome: "Edificio F — Assemblaggio WDM", tipologia: "Industriale", superficie: 2000, occupanti: 25, rischio: "Medio", note: "Saldatura laser diodi WDM (forniti dal fornitore) sulle board; fumi, ESD" },
      { key: "G", nome: "Edificio G — Logistica & Magazzini", tipologia: "Logistico/magazzino", superficie: 3500, occupanti: 18, rischio: "Medio", note: "Mulettonisti, scaffalature, baie carico, transpallet" },
      { key: "H", nome: "Edificio H — Uffici, HSE & Manutenzioni", tipologia: "Ufficio", superficie: 1200, occupanti: 11, rischio: "Basso", note: "Direzione, HSE, manutenzione interna, VDT" }
    ];
    const edi = {};
    EDIFICI.forEach(function (e) {
      const rec = base("sedi", {
        nome: e.nome, tipologia: e.tipologia, tipoSede: "edificio",
        indirizzo: "Via Essempiva " + e.key + " — Campus", città: "Brescia", provincia: "BS", cap: "25100",
        superficie: e.superficie, occupanti: e.occupanti,
        classeRischio: e.rischio, note: e.note
      }, seq.sedi);
      edi[e.key] = rec;
      ds.sedi.unshift(rec);
    });

    /* ---------- 2) 200 dipendenti ---------- */
    const MANSIONI_REPARTO = {
      "A": ["Operatore assemblaggio meccatronico", "Tecnico di linea assemblaggio", "Operatore MMC (manut. meccaniche)", "Magazziniere di reparto", "Preposto di reparto"],
      "B": ["Tornitore/fresatore CNC", "Operatore macchine utensili", "Addetto sbavatura/trucioli", "Programmatore CNC", "Preposto di reparto"],
      "C": ["Operatore stampa 3D", "Tecnico post-processura", "Addetto filtri e UFPD", "Preposto di reparto"],
      "D": ["Operatore linea SMT", "Tecnico rifusione/saldatura", "Operatore AOI", "Addetto ESD/qualità", "Preposto di reparto"],
      "E": ["Collaudatore prodotti ottici", "Tecnico cleanroom", "Addetto misura e taratura", "Preposto di reparto"],
      "F": ["Operatore saldatura WDM", "Tecnico board WDM", "Addetto ESD linea", "Preposto di reparto"],
      "G": ["Mulettonista", "Magazziniere", "Responsabile logistico", "Autista mezzi aziendali", "Preposto logistico"],
      "H": ["Impiegato amministrativo", "Tecnico manutentore interno", "Responsabile HSE (RSPP interno)", "Addetto emergenze", "Segreteria/direzione"]
    };
    MANSIONI_REPARTO["G"] = ["Mulettonista", "Magazziniere", "Responsabile logistico", "Autista mezzi aziendali", "Preposto logistico"];

    const REPARTO_BY_CHIAVE = {
      "A": "Meccatronica & Assemblaggi", "B": "Attrezzeria & Macchine Utensili", "C": "Stampa 3D Industriale",
      "D": "Linea SMT & Elettronica", "E": "Collaudo Ottico", "F": "Assemblaggio WDM",
      "G": "Logistica & Magazzino", "H": "Uffici, HSE & Manutenzioni"
    };
    const GROUP = { "A": "Omogenei 1 (USL1)", "B": "Omogenei 2 (USL2 — rumore/metalli)", "C": "Omogenei 3 (UFPD/fumi polimeri)", "D": "Omogenei 4 (fumi saldatura/ESD)", "E": "Omogenei 5 (ottica/VDT)", "F": "Omogenei 6 (fumi saldatura/ESD)", "G": "Omogenei 7 (movimentazione)", "H": "Omogenei 8 (VDT/amministrativi)" };

    const usedNames = {};
    let prsCount = 0;
    EDIFICI.forEach(function (e) {
      const mans = MANSIONI_REPARTO[e.key];
      for (let i = 0; i < e.occupanti; i++) {
        let nome, guard = 0;
        do {
          nome = NOMI[(prsCount * 7 + guard * 13 + i) % NOMI.length] + " " + COGNOMI[(prsCount * 11 + guard * 5 + i * 3) % COGNOMI.length];
          guard++;
        } while (usedNames[nome] && guard < 60);
        usedNames[nome] = true;
        const cessato = (i === e.occupanti - 1) && (e.key === "B" || e.key === "C");
        const rec = base("persone", {
          nome: nome,
          societa: "Meccatronica Esempio S.r.l.",
          sede: edi[e.key].id,
          reparto: REPARTO_BY_CHIAVE[e.key],
          mansione: mans[i % mans.length],
          gruppoOmogeneo: GROUP[e.key],
          stato: cessato ? "cessato" : "attivo",
          dataAssunzione: U.addDaysISO(HOY, -rint(60, 2200)),
          turno: ["A", "B", "C"].indexOf(e.key) !== -1 || ["D", "F"].indexOf(e.key) !== -1 ? (i % 3 === 0 ? "notturno" : "giornaliero") : "ufficio",
          note: ""
        }, seq.persone);
        ds.persone.unshift(rec);
        prsCount++;
      }
    });
    // esatto 200: se gli arrotondamenti hanno creato differenze, tronca/aggiunge in H
    const attivi = ds.persone.filter(function (p) { return p._demo && p.stato === "attivo"; }).length;

    /* ---------- 3) Nomine e deleghe ---------- */
    function personaByReparto(r) { return ds.persone.find(function (p) { return p._demo && p.reparto === r && p.stato === "attivo"; }); }
    const rspp = personaByReparto("Uffici, HSE & Manutenzioni");
    const rls = ds.persone.find(function (p) { return p._demo && p.stato === "attivo" && p.reparto === "Linea SMT & Elettronica"; });
    const prepostA = personaByReparto("Meccatronica & Assemblaggi");
    const prepostB = personaByReparto("Attrezzeria & Macchine Utensili");
    const prepostD = personaByReparto("Linea SMT & Elettronica");
    const antinc1 = personaByReparto("Logistica & Magazzino");
    const antinc2 = personaByReparto("Meccatronica & Assemblaggi");
    const ps1 = personaByReparto("Collaudo Ottico");
    const ps2 = personaByReparto("Assemblaggio WDM");
    [
      { personaId: rspp && rspp.id, ruoloCode: "RSPP", perimetro: EDIFICI.map(function (e) { return edi[e.key].id; }), nominante: "Designazione datore di lavoro — D.Lgs. 81/08 art. 32", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -400) },
      { personaId: rls && rls.id, ruoloCode: "RLS (elezione lavoratori)", perimetro: EDIFICI.map(function (e) { return edi[e.key].id; }), nominante: "Verbale elezione lavoratori — D.Lgs. 81/08 art. 47 (elezione, non nomina datoriale)", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -700) },
      { personaId: prepostA && prepostA.id, ruoloCode: "Preposto", perimetro: [edi.A.id], nominante: "Designazione datore di lavoro (D.Lgs. 81/08)", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -300) },
      { personaId: prepostB && prepostB.id, ruoloCode: "Preposto", perimetro: [edi.B.id], nominante: "Designazione datore di lavoro (D.Lgs. 81/08)", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -300) },
      { personaId: prepostD && prepostD.id, ruoloCode: "Preposto", perimetro: [edi.D.id, edi.F.id], nominante: "Designazione datore di lavoro", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -200) },
      { personaId: antinc1 && antinc1.id, ruoloCode: "Addetto antincendio", perimetro: [edi.G.id], nominante: "Formazione ex Accordo 21/12/2011", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -350) },
      { personaId: antinc2 && antinc2.id, ruoloCode: "Addetto antincendio", perimetro: [edi.A.id], nominante: "Formazione ex Accordo 21/12/2011", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -350) },
      { personaId: ps1 && ps1.id, ruoloCode: "Addetto primo soccorso", perimetro: [edi.E.id], nominante: "Formazione ex Accordo 21/12/2011", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -300) },
      { personaId: ps2 && ps2.id, ruoloCode: "Addetto primo soccorso", perimetro: [edi.F.id], nominante: "Formazione ex Accordo 21/12/2011", stato: "in_vigore", effectiveFrom: U.addDaysISO(HOY, -300) }
    ].forEach(function (n) {
      if (!n.personaId) return;
      const rec = base("nomine", {
        personaId: n.personaId, ruoloCode: n.ruoloCode, perimetro: n.perimetro,
        effectiveFrom: n.effectiveFrom, effectiveTo: null, stato: n.stato,
        nominante: n.nominante, note: ""
      }, seq.nomine);
      ds.nomine.unshift(rec);
    });

    /* ---------- 4) Asset di produzione e impiantistici ---------- */
    const ASSET = [
      { n: "Linea SMT — testa placement", ed: "D", cat: "Produzione", crit: "critica", stat: "attivo", matr: "SMT-PLC-01", prod: "Essempio Automation", mod: "DEMO-PLC", gar: 540 },
      { n: "Linea SMT — forno rifusione", ed: "D", cat: "Produzione", crit: "alta", stat: "attivo", matr: "SMT-RFL-01", prod: "Essempio Automation", mod: "DEMO-RFL", gar: 365 },
      { n: "AOI ispezione ottica board", ed: "D", cat: "Qualità", crit: "alta", stat: "attivo", matr: "AOI-01", prod: "Essempio Vision", mod: "DEMO-AOI", gar: 365 },
      { n: "Stampa 3D industriale n.1 (FDM/SLM)", ed: "C", cat: "Produzione", crit: "alta", stat: "attivo", matr: "AM-01", prod: "Essempio Additive", mod: "DEMO-AM1", gar: 365 },
      { n: "Stampa 3D industriale n.2 (FDM/SLM)", ed: "C", cat: "Produzione", crit: "media", stat: "attivo", matr: "AM-02", prod: "Essempio Additive", mod: "DEMO-AM2", gar: 365 },
      { n: "Torno CNC", ed: "B", cat: "Macchine utensili", crit: "alta", stat: "attivo", matr: "CNC-T-01", prod: "Essempio Machine", mod: "DEMO-T", gar: 365 },
      { n: "Fresatrice CNC", ed: "B", cat: "Macchine utensili", crit: "alta", stat: "attivo", matr: "CNC-M-01", prod: "Essempio Machine", mod: "DEMO-M", gar: 365 },
      { n: "Laser diodi WDM (fornitore) — board in corso", ed: "F", cat: "Produzione", crit: "alta", stat: "attivo", matr: "WDM-LD-LOT", prod: "Fornitore laser (esternalizzato)", mod: "DEMO-WDM", gar: 0, note: "Laser acquistati dal fornitore: in azienda vengono solo saldati sulle board. Nessun controllo laser interno oltre a verifica incoming." },
      { n: "Banchi collaudo prodotti ottici", ed: "E", cat: "Qualità/Laboratorio", crit: "alta", stat: "attivo", matr: "COL-OTT-01", prod: "Essempio Optics", mod: "DEMO-COL", gar: 365 },
      { n: "Cleanroom ISO 7 collaudo ottico", ed: "E", cat: "Ambiente controllato", crit: "alta", stat: "attivo", matr: "CR-01", prod: "Essempio Clean", mod: "DEMO-CR", gar: 0 },
      { n: "Compressore aria 30 kW + essiccatore", ed: "G", cat: "Utilities", crit: "critica", stat: "attivo", matr: "CMP-01", prod: "Essempio Air", mod: "DEMO-CMP", gar: 365 },
      { n: "Carrello elevatore 2,5 t", ed: "G", cat: "Movimentazione", crit: "alta", stat: "attivo", matr: "CAR-01", prod: "Essempio Trucks", mod: "DEMO-CAR", gar: 365 },
      { n: "Cabina MT/BT + trasformatore", ed: "H", cat: "Elettrico", crit: "critica", stat: "attivo", matr: "CAB-01", prod: "Gestione rete (DSO)", mod: "DEMO-CAB", gar: 0 },
      { n: "UPS + server room IT", ed: "H", cat: "IT/Telecom", crit: "alta", stat: "attivo", matr: "UPS-01", prod: "Essempio IT", mod: "DEMO-UPS", gar: 365 },
      { n: "Ascensore carico/passeggeri (Ed. H)", ed: "H", cat: "Sollevamento", crit: "alta", stat: "attivo", matr: "ASC-01", prod: "ElevatorTech Esempio", mod: "DEMO-ASC", gar: 365 },
      { n: "Centrale termica + caldaie", ed: "H", cat: "Termico", crit: "alta", stat: "attivo", matr: "CAL-01", prod: "ClimaTerm Esempio", mod: "DEMO-CAL", gar: 365 },
      { n: "Impianto antincendio (rete idranti + rivelazione)", ed: "G", cat: "Antincendio", crit: "critica", stat: "attivo", matr: "ANT-01", prod: "Antincendi Esempio", mod: "DEMO-ANT", gar: 0 },
      { n: "LPS + impianto di terra (DPR 462)", ed: "A", cat: "Elettrico", crit: "alta", stat: "attivo", matr: "LPS-01", prod: "Elettrotek Esempio", mod: "DEMO-LPS", gar: 0 },
      { n: "Aspirazione fumi saldatura (SMT/WDM)", ed: "D", cat: "Ambiente controllato", crit: "alta", stat: "attivo", matr: "ASP-01", prod: "Essempio Air", mod: "DEMO-ASP", gar: 365 }
    ];
    ASSET.forEach(function (a) {
      const rec = base("asset", {
        nome: a.n, code: undefined, categoria: a.cat, ubicazione: edi[a.ed].nome,
        sede: edi[a.ed].id, criticita: a.crit, stato: a.stat,
        matricola: a.matr, produttore: a.prod, modello: a.mod,
        fineGaranzia: a.gar ? U.addDaysISO(HOY, a.gar) : "",
        dataMessaInServizio: U.addDaysISO(HOY, -rint(200, 1800)),
        note: a.note || ""
      }, seq.asset);
      ds.asset.unshift(rec);
    });

    /* ---------- 5) Piani di manutenzione ---------- */
    const PIANI = [
      { ed: "D", imp: "Linea SMT — testa placement", desc: "Manutenzione programmate teste placement: ugelli, nastro, calibrazione", freq: 90, int: true, resp: "Manutenzioni interne" },
      { ed: "D", imp: "Linea SMT — forno rifusione", desc: "Verifica profilo termico, pulizia camera, taratura sondaggi", freq: 180, int: false, resp: "Fornitore linea" },
      { ed: "C", imp: "Stampa 3D industriale", desc: "Sostituzione filtri, livello piano, calibrazione estrusori", freq: 30, int: true, resp: "Manutenzioni interne" },
      { ed: "B", imp: "Torni/fresatrici CNC", desc: "Verifica livelli, refrigeranti, protezioni e interblocchi", freq: 180, int: true, resp: "Manutenzioni interne" },
      { ed: "G", imp: "Carrello elevatore", desc: "Controllo periodico/accessori (D.Lgs. 81/08, Allegato VII ove applicabile)", freq: 365, int: false, resp: "Ente abilitato" },
      { ed: "H", imp: "Ascensore", desc: "Manutenzione semestrale + controllo ente notificato", freq: 180, int: false, resp: "ElevatorTech Esempio" },
      { ed: "H", imp: "Centrale termica/caldaie", desc: "Manutenzione annuale + libretto (D.P.R. 74/2013)", freq: 365, int: false, resp: "ClimaTerm Esempio" },
      { ed: "G", imp: "Impianto antincendio", desc: "Sorveglianza, controllo e manutenzione presidi (D.M. 2/9/2021)", freq: 180, int: false, resp: "Ditta antincendi" },
      { ed: "A", imp: "LPS + terra (DPR 462)", desc: "Misura resistenza di terra e verifica scariche", freq: 730, int: false, resp: "Elettrotek Esempio" },
      { ed: "D", imp: "Aspirazione fumi saldatura", desc: "Sostituzione filtri/cartucci, verifica portate", freq: 90, int: true, resp: "Manutenzioni interne" },
      { ed: "E", imp: "Cleanroom ISO 7", desc: "Verifica differenziali pressione, integrità filtri HEPA, monitoraggio particellare", freq: 180, int: false, resp: "Ditta cleanroom" },
      { ed: "G", imp: "Compressore aria", desc: "Tagliando, cambio olio, verifica valvole di sicurezza", freq: 365, int: false, resp: "Essempio Air" }
    ];
    PIANI.forEach(function (p) {
      const ultima = U.addDaysISO(HOY, -rint(10, Number(p.freq) - 5 > 10 ? Number(p.freq) - 5 : 10));
      const rec = base("manutenzioni", {
        sede: edi[p.ed].id, impianto: p.imp, descrizione: p.desc,
        frequenzaGiorni: p.freq, ultimaEsecuzione: ultima,
        prossimaScadenza: U.addDaysISO(ultima, Number(p.freq)),
        manutentore: p.resp, responsabile: p.resp,
        fonte: p.int ? "Manuale produttore/valutazione interna" : "Contratto/verifica periodica",
        note: ""
      }, seq.manutenzioni);
      ds.manutenzioni.unshift(rec);
    });

    /* ---------- 6) Interventi recenti ---------- */
    [
      { ed: "D", tipo: "Manutenzione programmata", desc: "Sostituzione ugelli placement e calibrazione nastro", man: "Manutenzioni interne", costo: 480, esito: "Regolare", gg: -20 },
      { ed: "B", tipo: "Riparazione", desc: "Sostituzione protezione interblocco sportello CNC", man: "Manutenzioni interne", costo: 210, esito: "Ripristinato", gg: -45 },
      { ed: "D", tipo: "Manutenzione", desc: "Sostituzione cartucci aspirazione fumi saldatura", man: "Essempio Air", costo: 350, esito: "Regolare", gg: -60 },
      { ed: "H", tipo: "Urgenza", desc: "Intervento UPS: batteria degradata, sostituzione modulo", man: "Essempio IT", costo: 900, esito: "Ripristinato", gg: -90 }
    ].forEach(function (i) {
      const rec = base("interventi", {
        data: U.addDaysISO(HOY, i.gg), tipo: i.tipo, descrizione: i.desc,
        sede: edi[i.ed].id, manutentore: i.man, costo: i.costo, esito: i.esito
      }, seq.interventi);
      ds.interventi.unshift(rec);
    });

    /* ---------- 7) Rischi DVR per attività ---------- */
    const RISCHI = [
      { ed: "B", proc: "Lavorazione metalli CNC", peri: "Rumore elevato da macchine utensili", p: 3, s: 3, mis: "Otoprotettori, cabine acustiche ove possibile, rotation, monitoraggio acustico", ris: "Medio" },
      { ed: "B", proc: "Lavorazione metalli CNC", peri: "Taglio/tranciatura e proiezione schegge", p: 3, s: 4, mis: "Ripari e interblocchi, occhiali con protezioni laterali, guanti antitaglio; divieto di rimozione trucioli a macchina in movimento", ris: "Basso" },
      { ed: "B", proc: "Lavorazione metalli CNC", peri: "Espansione a fluidi da taglio/aerosoli", p: 3, s: 3, mis: "Schede sicurezza, armadi chimici, aspirazione localizzata, DPI respiratori ove previsto", ris: "Medio" },
      { ed: "D", proc: "Saldatura a onda/refusione", peri: "Fumi di saldatura e flux (colofonia, aldeidi)", p: 3, s: 3, mis: "Aspirazione localizzata alla sorgente, estrazione, formazione specifica, sorveglianza sanitaria", ris: "Basso" },
      { ed: "F", proc: "Saldatura laser diodi WDM su board", peri: "Fumi da saldatura e flux; manipolazione board WDM (ESD: qualità)", p: 2, s: 3, mis: "Aspirazione localizzata, armadi ESD, formazione, DPI specifici", ris: "Basso" },
      { ed: "E", proc: "Collaudo prodotti ottici", peri: "Radiazioni ottiche da sorgenti in collaudo (basse potenze)", p: 2, s: 3, mis: "Valutazione specifica della sorgente, interdizioni, occhiali se richiesti dalla valutazione, procedure di accesso", ris: "Basso" },
      { ed: "C", proc: "Stampa 3D industriale", peri: "Emissione UFPD/nanoparticole e polimeri durante la stampa", p: 3, s: 3, mis: "Filtri HEPA/ULPA sulle macchine, estrazione, procedure di carica filamento, formazione", ris: "Medio" },
      { ed: "C", proc: "Stampa 3D industriale", peri: "Incendio polimeri/polveri", p: 2, s: 5, mis: "Sorveglianza, estintori, piano emergenza, controllo temperature forni, MOC su modifiche processo", ris: "Medio" },
      { ed: "G", proc: "Movimentazione magazzini", peri: "Investimento pedoni da carrelli elevatori", p: 3, s: 4, mis: "Corsie separate, specchi, limitatore velocità, formazione mulettonisti, segnaletica", ris: "Medio" },
      { ed: "G", proc: "Movimentazione magazzini", peri: "Caduta dall'alto carichi/stoccaggio scaffalature", p: 2, s: 4, mis: "Verifica portate scaffali, stivaggio, formazione magazzinieri, segnaletica", ris: "Basso" },
      { ed: "A", proc: "Assemblaggio meccatronico", peri: "MMC — movimenti ripetitivi e carichi", p: 3, s: 2, mis: "Ergonomia postazioni, rotation, sollevatori, pause attive", ris: "Basso" },
      { ed: "H", proc: "Attività d'ufficio VDT", peri: "Videoterminale — affaticamento visivo", p: 3, s: 2, mis: "Sedute ergonomiche, pause, verifica illuminazione", ris: "Basso" },
      { ed: "A", proc: "Trasversale a tutti gli edifici", peri: "Elettrico — contatto diretto/indiretto", p: 2, s: 5, mis: "Verifiche CEI/DPR 462, DBU, LOTO, abilitazioni elettrici ove richiesto", ris: "Basso" },
      { ed: "A", proc: "Trasversale (coperture/lucernari)", peri: "Caduta dall'alto su coperture e lucernari fragili", p: 2, s: 5, mis: "Linee vita/parapetti valutati da tecnico competente, permessi accesso tetto, DPI anticaduta III cat.", ris: "Medio" },
      { ed: "D", proc: "Linea SMT", peri: "Rischio incendio celle/forni e cortocircuiti", p: 2, s: 5, mis: "Sorveglianza, rivelazione incendio, estintori, MOC su modifiche", ris: "Medio" },
      { ed: "G", proc: "Trasversale", peri: "Incendio magazzino/piazzale carico", p: 2, s: 5, mis: "Impianto antincendio, vie di esodo, prove, prove di emergenza, formazione addetti", ris: "Medio" }
    ];
    RISCHI.forEach(function (r) {
      const rec = base("rischi", {
        sede: edi[r.ed].id, processo: r.proc, pericolo: r.peri,
        probabilità: r.p, severità: r.s, misure: r.mis, risiduo: r.ris,
        stato: "misure_attive", valutatore: "RSPP interno (demo)", dataValutazione: HOY,
        fonte: "Valutazione dei rischi demo (DVR)"
      }, seq.rischi);
      ds.rischi.unshift(rec);
    });

    /* ---------- 8) DPI ---------- */
    [
      { tipo: "Calzature antinfortunistiche S3", cat: "III", rischi: "Caduta/urto/perforazione", ed: "A", q: 60, norma: "Reg. UE 2016/425; art. 77 D.Lgs. 81/08" },
      { tipo: "Occhiali di protezione con protezioni laterali", cat: "II", rischi: "Proiezione schegge/trucioli", ed: "B", q: 40, norma: "Reg. UE 2016/425" },
      { tipo: "Otoprotettori (tappi/cuffie)", cat: "II", rischi: "Rumore macchine utensili/linea", ed: "B", q: 40, norma: "Reg. UE 2016/425" },
      { tipo: "Guanti antitaglio", cat: "II", rischi: "Taglio trucioli/lami", ed: "B", q: 40, norma: "Reg. UE 2016/425" },
      { tipo: "Semimaschere FFP2/FFP3 per fumi", cat: "III", rischi: "Fumi saldatura/flux e UFPD stampa 3D", ed: "D", q: 30, norma: "Reg. UE 2016/425" },
      { tipo: "DPI anticaduta (imbracatura + connettori)", cat: "III", rischi: "Caduta dall'alto su coperture", ed: "A", q: 6, norma: "Reg. UE 2016/425; verifiche periodiche" },
      { tipo: "Bracciali/tappeti ESD", cat: "I", rischi: "Danni da elettricità statica alle board (qualità)", ed: "D", q: 30, norma: "IEC 61340-5-1 (qualità, da validare)" },
      { tipo: "Abiti da cleanroom", cat: "I", rischi: "Contaminazione particolare in cleanroom", ed: "E", q: 20, norma: "ISO 14644 (qualità, da validare)" }
    ].forEach(function (d) {
      const rec = base("dpi", {
        tipo: d.tipo, categoria: d.cat, rischi: d.rischi, sede: edi[d.ed].id,
        quantità: d.q, scadenzaVerifica: d.cat === "III" ? U.addDaysISO(HOY, rint(60, 400)) : "",
        norma: d.norma, note: ""
      }, seq.dpi);
      ds.dpi.unshift(rec);
    });

    /* ---------- 9) Formazione, certificazioni ---------- */
    const pNames = ds.persone.filter(function (p) { return p._demo; }).map(function (p) { return p.nome; });
    function sample(n, offset) {
      const out = [];
      for (let i = 0; i < n; i++) out.push(pNames[(offset + i * 7) % pNames.length]);
      return Array.from(new Set(out));
    }
    [
      { corso: "Formazione specifica basso rischio — 4 ore", data: U.addDaysISO(HOY, -500), ore: 4, ente: "Ente accreditato demo",participants: sample(12, 0), rif: "Accordo Stato-Regioni 21/12/2011" },
      { corso: "Formazione specifica medio rischio — 8 ore", data: U.addDaysISO(HOY, -420), ore: 8, ente: "Ente accreditato demo",participants: sample(14, 3), rif: "Accordo Stato-Regioni 21/12/2011" },
      { corso: "Preposti — 8 ore + aggiornamento", data: U.addDaysISO(HOY, -300), ore: 8, ente: "Ente accreditato demo",participants: sample(6, 5), rif: "Accordo Stato-Regioni 21/12/2011" },
      { corso: "Addetti antincendio — rischio medio", data: U.addDaysISO(HOY, -350), ore: 8, ente: "Corpo Nazionale VV.FF. demo",participants: sample(4, 8), rif: "D.Lgs. 81/08 art. 37; D.M. 2/9/2021" },
      { corso: "Addetti primo soccorso — 12 ore", data: U.addDaysISO(HOY, -300), ore: 12, ente: "Croce Rossa demo",participants: sample(4, 11), rif: "D.Lgs. 81/08; D.M. 388/2003" },
      { corso: "Mulettonisti/carrelli elevatori", data: U.addDaysISO(HOY, -260), ore: 12, ente: "Ente accreditato demo",participants: sample(5, 15), rif: "Accordo Stato-Regioni; D.Lgs. 81/08" }
    ].forEach(function (c) {
      const rec = base("formazione", {
        corso: c.corso, data: c.data, durataOre: c.ore, ente: c.ente,
        docente: "Docente demo", partecipanti: c.participants, riferimento: c.rif,
        note: "Dati dimostrativi"
      }, seq.formazione);
      ds.formazione.unshift(rec);
    });
    [
      { lav: 0, tipo: "RSPP", rilascio: -900, scad: 180, ente: "Ente demo" },
      { lav: 20, tipo: "RLS (elezione lavoratori)", rilascio: -700, scad: "", ente: "Elezione lavoratori" },
      { lav: 40, tipo: "Addetto antincendio", rilascio: -350, scad: "", ente: "VV.FF. demo" },
      { lav: 60, tipo: "Addetto primo soccorso", rilascio: -300, scad: "", ente: "Croce Rossa demo" },
      { lav: 80, tipo: "Carrello elevatore", rilascio: -260, scad: 320, ente: "Ente demo" },
      { lav: 100, tipo: "Preposto", rilascio: -300, scad: "", ente: "Ente demo" },
      { lav: 120, tipo: "Formazione specifica — aggiornamento", rilascio: -420, scad: "", ente: "Ente demo" },
      { lav: 140, tipo: "Addetto antincendio", rilascio: -350, scad: "", ente: "VV.FF. demo" }
    ].forEach(function (c, i) {
      const nome = pNames[(c.lav * 3) % pNames.length];
      const rec = base("certificazioni", {
        lavoratore: nome, tipo: c.tipo, dataRilascio: U.addDaysISO(HOY, c.rilascio),
        scadenza: c.scad ? U.addDaysISO(HOY, c.scad) : "", ente: c.ente, durataOre: 8,
        note: "Dato dimostrativo"
      }, seq.certificazioni);
      ds.certificazioni.unshift(rec);
    });

    /* ---------- 10) Infortuni, near-miss, audit ---------- */
    [
      { ed: "B", tipo: "infortunio sul lavoro", lav: 0, desc: "Lacerazione mano durante la rimozione trucioli senza guanti; prognosis 10 gg", gg: 10, ggEvent: -70, den: "inviata" },
      { ed: "D", tipo: "infortunio sul lavoro", lav: 1, desc: "Scotta manuale durante intervento sul forno rifusione in manutenzione (DPI termici non indossati); prognosis 5 gg", gg: 5, ggEvent: -150, den: "inviata" },
      { ed: "G", tipo: "in itinere", lav: 2, desc: "Caduta su ghiaccio durante tragitto casa-lavoro; prognosis 15 gg", gg: 15, ggEvent: -300, den: "inviata" }
    ].forEach(function (i) {
      const rec = base("infortuni", {
        data: U.addDaysISO(HOY, i.ggEvent), tipo: i.tipo, lavoratore: pNames[(i.lav * 5) % pNames.length],
        sede: edi[i.ed].id, descrizione: i.desc, giorniPerdita: i.gg,
        denunciaINAIL: i.den, organismo: "INAIL", azioni: "Azioni correttive demo: verifica DPI, briefing, formazione specifica", note: "Dato dimostrativo"
      }, seq.infortuni);
      ds.infortuni.unshift(rec);
    });
    [
      { ed: "G", desc: "Carrello elevatore ha sfiorato un operatore in croce viale principale", g: "3 — alta", da: "Mulettonista", cause: "Angolo cieco + velocità", az: "Specchi convessi, limite 5 km/h, brief settimanale", gg: -12 },
      { ed: "D", desc: "Allarme estrazione fumi saldatura: filtro saturato, linea in stop per 40 minuti", g: "2 — media", da: "Operatore linea", cause: "Manutenzione filtri non in piano", az: "Inserito in piano manutenzione 90 gg", gg: -40 },
      { ed: "A", desc: "Operatore ha riferito illuminazione insufficiente in zona banchi prova", g: "1 — bassa", da: "RLS", cause: "Mappa luce non aggiornata", az: "Nuova mappa illuminotecnica", gg: -95 }
    ].forEach(function (n) {
      const rec = base("nearmiss", {
        data: U.addDaysISO(HOY, n.gg), sede: edi[n.ed].id, descrizione: n.desc,
        gravita: n.g, segnalatoDa: n.da, cause: n.cause, azioni: n.az, note: "Dato dimostrativo"
      }, seq.nearmiss);
      ds.nearmiss.unshift(rec);
    });
    [
      { data: -60, tipo: "Audit interno", ed: "D", isp: "RSPP + RLS", esito: "Parziale", nc: "Registro near-miss non aggiornato da 3 mesi; filtri aspirazione saturi", az: "Registro aggiornato; piano filtri 90 gg" },
      { data: -200, tipo: "Ispezione ASP/ATS", ed: "B", isp: "ATS demo", esito: "Conforme", nc: "Nessuna NC maggiore; raccomandata ergonomica postazioni", az: "Valutazione ergonomiche pianificata" }
    ].forEach(function (a) {
      const rec = base("audit", {
        data: U.addDaysISO(HOY, a.data), tipo: a.tipo, sede: edi[a.ed].id,
        ispettore: a.isp, esito: a.esito, nonconformita: a.nc, azioni: a.az, note: "Dato dimostrativo"
      }, seq.audit);
      ds.audit.unshift(rec);
    });

    /* ---------- 11) Scadenze manuali, contatti, piano emergenza, adempimenti extra ---------- */
    [
      { titolo: "Polizza assicurativa RC/macchinari", origine: "Fornitore assicurativo", resp: "Direzione", scad: 210, crit: "alta" },
      { titolo: "APE — Certificato prestazione energetica", origine: "D.Lgs. 192/2005", resp: "Direzione tecnica", scad: 600, crit: "media" },
      { titolo: "Contratto pulizie industriali (rinnovo)", origine: "Contratto fornitore", resp: "Acquisti", scad: 120, crit: "media" },
      { titolo: "Taratura strumenti misura collaudo ottico", origine: "Laboratorio accreditato", resp: "Qualità", scad: 300, crit: "alta" }
    ].forEach(function (s) {
      const rec = base("scadenzeManuali", {
        titolo: s.titolo, origine: s.origine, responsabile: s.resp,
        scadenza: U.addDaysISO(HOY, s.scad), criticita: s.crit, note: "Dato dimostrativo"
      }, seq.scadenzeManuali);
      ds.scadenzeManuali.unshift(rec);
    });
    [
      { ruolo: "Emergenze — NUE 112", nome: "Centro Coordinamento Soccorso", tel: "112", note: "Gratuito 24/7" },
      { ruolo: "Vigili del Fuoco", nome: "Compagnia demo", tel: "115", note: "" },
      { ruolo: "Emergenza medica — 118", nome: "AREU demo", tel: "118", note: "" },
      { ruolo: "RSPP aziendale", nome: rspp ? rspp.nome : "—", tel: "+39 333 0000001", note: "Sempre raggiungibile per emergenze HSE" },
      { ruolo: "Manutentore ascensori", nome: "ElevatorTech Esempio — guardia 24h", tel: "+39 030 0000002", note: "Contratto manutenzione" }
    ].forEach(function (c) {
      const rec = base("contattiEmergenza", { ruolo: c.ruolo, nome: c.nome, telefono: c.tel, note: c.note }, seq.contattiEmergenza);
      ds.contattiEmergenza.unshift(rec);
    });
    ds.organizzazione.pianoEmergenza = {
      demo: true,
      puntiRiunione: "Punto di riunione unico: piazzale antistante Edificio G (cancello principale). Conta per zone: A/B/C/D/E/F/G/H.",
      uscite: "2 uscite per piano (scale nord/sud) + porta carrelli Magazzino G. Vie di esodo sgombre h24, segnaletica fotoluminescente verificata annualmente.",
      estintori: "1 estintore ogni 500 m² ca (polveri ABC 6 kg + CO2 2 kg per quadri). Verifica semestrale ditta manutentrice, registro di carico.",
      procedure: "Incendio: allarme, VVFF 115, evacuazione via esodo più vicino, conta, divieto rientro fino ok VVFF/RSPP. Sisma: 'Proteggiti, Copriti, Trattieni', evacuazione a scossa terminata.",
      esercitazioni: "Ultima prova: " + U.formatDate(U.addDaysISO(HOY, -120)) + " — evacuazione generale, conta nominativa, 4'30\". Prossima: entro 12 mesi."
    };
    [
      { titolo: "Pratica antincendio DPR 151/2011 (SCIA/CPI se dovuta)", norma: "D.P.R. 151/2011; CSPVP regionale", periodicità: "Verificare applicabilità per attività soggette; rinnovo secondo disciplina", cat: "sicurezza", note: "Demo: registrare numero pratica, titolare, perimetro, scadenze validate." },
      { titolo: "DURC e requisiti tecnico-professionali imprese appalto", norma: "D.Lgs. 81/2008 Titolo IV; D.Lgs. 276/2003", periodicità: "Per ogni cantiere/appalto", cat: "sicurezza", note: "Demo: verificare DURC e idoneità prima dell'accesso imprese esterne." }
    ].forEach(function (a) {
      const rec = base("adempimenti", {
        titolo: a.titolo, riferimentoNormativo: a.norma, periodicità: a.periodicità,
        categoria: a.cat, note: a.note, stato: "da_pianificare",
        ultimaEsecuzione: "", prossimaScadenza: "", responsabile: ""
      }, seq.adempimenti);
      ds.adempimenti.unshift(rec);
    });

    /* ---------- 11b) Contratti con fornitori ---------- */
    function dOff(off) { return U.addDaysISO(HOY, off); }
    const CONTRATTI_DEF = [
      { oggetto: "Fornitura energia elettrica e teleriscaldamento", fornitore: "EnerGius Supply S.p.A.", tipo: "Forniture", importo: 86400, ini: -300, fine: 65, stato: "in_corso", note: "Corrispettivo fisso 2026 con revisione ISTAT; DURC richiesto per appalti (D.Lgs. 152/2006 e arts. 30-31 D.L. 50/2017)." },
      { oggetto: "Licenze CAD/CAM e gestionale manutenzione", fornitore: "SoftMech Software S.r.l.", tipo: "Licenze software", importo: 12400, ini: -120, fine: 245, stato: "in_corso", note: "Canone annuo per 40 postazioni; disdetta con preavviso 60 giorni." },
      { oggetto: "Manutenzione ascensori e montacarichi", fornitore: "LiftTech Service S.r.l.", tipo: "Servizi", importo: 9800, ini: -200, fine: 165, stato: "in_corso", note: "Verifiche periodiche secondo D.P.R. 430/2020; registro di libretto impianto." },
      { oggetto: "Pulizie uffici e cleanroom (edifici D, E)", fornitore: "Ambiente Pulita S.n.c.", tipo: "Servizi", importo: 15600, ini: -90, fine: 275, stato: "in_corso", note: "Protocollo pulizie cleanroom ISO 7 per edificio E." },
      { oggetto: "Assicurazione RC aziendale e infortuni", fornitore: "AssicuraTerra S.p.A.", tipo: "Assicurazioni", importo: 21500, ini: -260, fine: 45, stato: "in_scadenza", note: "Policy in scadenza: avviare confronto preventivi e verifica massimali." },
      { oggetto: "Ritiro e smaltimento rifiuti speciali/industriali", fornitore: "EcoSmaltimenti S.r.l.", tipo: "Smaltimento", importo: 18900, ini: -180, fine: 185, stato: "in_corso", note: "Formulario FIR e registro di carico/scarico (D.Lgs. 152/2006); identificazione del detentore di rifiuti sul formulario." },
      { oggetto: "Consulenza del lavoro e sicurezza (D.Lgs. 81/08)", fornitore: "Studio Consulenza Plus", tipo: "Consulenze", importo: 7200, ini: -60, fine: 305, stato: "bozza", note: "Bozza in negoziazione: DVR assistito, MOC, verifica obblighi formativi." }
    ];
    const ctrIds = {};
    CONTRATTI_DEF.forEach(function (c) {
      const rec = base("contratti", {
        oggetto: c.oggetto, fornitore: c.fornitore, tipo: c.tipo, importo: c.importo,
        dataInizio: dOff(c.ini), dataFine: dOff(c.fine), stato: c.stato, note: c.note
      }, seq.contratti);
      ctrIds[c.fornitore] = rec.id;
      ds.contratti.unshift(rec);
    });

    /* ---------- 11c) Registro spese (anno corrente + precedente) ---------- */
    const SPESE_CAT = [
      { cat: "Manutenzioni", min: 400, max: 2600, ctr: "LiftTech Service S.r.l." },
      { cat: "Energia / utenze", min: 1800, max: 4200, ctr: "EnerGius Supply S.p.A." },
      { cat: "Forniture di consumo", min: 150, max: 900, ctr: "" },
      { cat: "Pulizie e ambiente", min: 300, max: 800, ctr: "Ambiente Pulita S.n.c." },
      { cat: "Assicurazioni", min: 900, max: 2200, ctr: "AssicuraTerra S.p.A." },
      { cat: "Formazione", min: 200, max: 1600, ctr: "" },
      { cat: "Smaltimento rifiuti", min: 250, max: 1400, ctr: "EcoSmaltimenti S.r.l." },
      { cat: "Trasporti", min: 120, max: 700, ctr: "" },
      { cat: "Consulenze", min: 500, max: 3000, ctr: "Studio Consulenza Plus" }
    ];
    const nowD = new Date(HOY + "T00:00:00");
    const annoCorrente = nowD.getFullYear();
    const meseCorrente = nowD.getMonth(); // 0-based
    [annoCorrente - 1, annoCorrente].forEach(function (anno, yi) {
      const maxMese = anno === annoCorrente ? meseCorrente : 11;
      for (let m = 0; m <= maxMese; m++) {
        SPESE_CAT.forEach(function (sc, i) {
          if ((m + i) % 2 !== 0 && m < maxMese - 1) return; // ~una voce ogni due mesi per categoria
          const importo = Math.round(sc.min + rnd() * (sc.max - sc.min));
          const giorno = 3 + Math.floor(rnd() * 24);
          const data = anno + "-" + String(m + 1).padStart(2, "0") + "-" + String(giorno).padStart(2, "0");
          const recente = anno === annoCorrente && m >= meseCorrente - 1;
          const stato = recente ? (rnd() < 0.7 ? "da_pagarre" : "pagata") : "pagata";
          const rec = base("spese", {
            data: data, categoria: sc.cat, fornitore: sc.ctr || "",
            importo: importo, stato: stato,
            contrattoId: sc.ctr && ctrIds[sc.ctr] ? ctrIds[sc.ctr] : "",
            descrizione: "Voce demo " + sc.cat + " — mese " + (m + 1) + " " + anno,
            numeroDocumento: "FT-" + anno + "-" + String(1000 + ds.spese.length)
          }, seq.spese);
          ds.spese.unshift(rec);
        });
      }
    });

    /* ---------- 12) Profilo organizzazione ---------- */
    ds.organizzazione.ragioneSociale = "Meccatronica Esempio S.r.l.";
    ds.organizzazione.pIVA = "IT00000000000";
    ds.organizzazione.settore = "Meccanica di precisione, elettronica (SMT/WDM), stampa 3D industriale";
    ds.organizzazione.addetti = 200;
    ds.organizzazione.sedeLegale = "Zona Industriale Essempiva 1, 25100 Brescia (BS)";
    ds.organizzazione.rspp = rspp ? rspp.nome : "—";
    ds.organizzazione.rlsv = rls ? rls.nome : "—";
    ds.organizzazione.medicoCompetente = "Medico Competente Esempio — Medicina del Lavoro";

    store.commit();
    return true;
  }

  return { build: build };
})();