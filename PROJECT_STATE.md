# PROJECT_STATE — HSE Facility Manager

> Stato del progetto secondo il cap. 00 del manuale ("sviluppo per fasi, non dichiarare completo ciò che è abbozzato").
> Legenda stato: **FATTO** = implementato e verificato; **PARZIALE** = implementato in forma minima/da estendere; **PIANIFICATO** = non ancora avviato.

## Increment completati

### v1.4.1 — Avvio con dati demo già caricati (sessione 6 — VERIFICATO)
- Auto-load del dataset demo al primo avvio (flag one-shot `preferenze.demoAutoDone` in preferenze, persistito con il dataset); purge demo → nessun reintro automatico; pulsante Impostazioni per ricarica manuale invariato.
- Verifica: test_v141 6/6 + regressioni complete verdi.

### v1.4.0 — Schermo intero/PWA, modali adattive, click-riga=modifica (sessione 5 — VERIFICATO end-to-end)
- Pulsante ⛶ con persistenza + rientro automatico in fullscreen alla prima interazione; meta PWA + manifest.webmanifest + sw.js (network-first) + icone 192/512 generate → installabile da home screen (Android/iOS standalone).
- 100dvh su app/sidebar; modali con safe-area, overscroll contain, footer ancorato e pulsanti full-width su mobile; toast full-width.
- Click sul testo riga = edit su tutte le tabelle (delegato globale in app.js, esclusioni interattive); scadenziario marcato data-no-row-edit per preservare dblclick→scheda.
- Verifica: test_v14 16/16 + regressioni 22/22, 38/38, 11/11, 26/26, 21/21 — 0 errori console.

### v1.3.0 — Ottimizzazione mobile (sessione 4 — VERIFICATO end-to-end)
- Layout responsive completo: breakpoint ≤860px (drawer+burger, KPI 2 col, modali sheet full-screen), ≤400px (KPI 1 col, topbar wrap), `(pointer:coarse)` target ≥40px, `(max-height:520px) and (orientation:landscape)` ritmi compatti.
- viewport-fit=cover + safe-area insets; input 16px anti-zoom iOS; tabelle con scroll interno su telefono.
- server.py: soppressione errori di connessione interrotta (WinError 10053/10054) nei log.
- Verifica: test_mobile 22/22 su 5 viewport + regressioni 38/38, 11/11, 26/26, 21/21 — 0 errori console.

### v1.0.0 — MVP gestionale (sessione 1)
- Shell HTML/CSS/JS puro, offline, router a hash, 11 moduli (dashboard, sedi, manutenzioni, DVR, infortuni/near-miss, formazione, audit, emergenze, adempimenti, report, impostazioni).
- Persistenza localStorage + File System Access API (cartella `database/`) + backup JSON.
- Seed di 20 obblighi di legge; dati demo base; design system professionale; responsive.

### v1.2.0 — Contratti, spese, allegati, doppio clic (sessione 3 — VERIFICATO end-to-end)

- **Contratti** (nuova collezione + vista): registro con validità/stati/importi, filtri, cancellazione logica, allegati, collegamento spese. FATTO.
- **Spese** (nuova collezione + vista): KPI per anno, grafici categoria/trend, filtri, CSV, collegamento contratto. FATTO.
- **Allegati documentali** manutenzione+contratti: API server documents (whitelist coll, sanitizzazione, 50 MB, audit), UI modale condivisa; meta nel dataset, binari su disco. FATTO (base: versioning documentale e firma non ancora).
- **Doppio clic scadenziario → scheda oggetto** via coda openRecord consumata dalle viste (manutenzioni, adempimenti, formazione, rischi, asset, scadenziario). FATTO.
- Demo: 7 contratti + registro spese multi-anno (tag `_demo`). FATTO.
- Verifica: test_v12 21/21 + regressioni 26/26, 38/38, 11/11 — 0 errori console.

### v1.1.0 — Allineamento al Manuale (sessione 2 — VERIFICATO end-to-end)

**Verifica (Playwright, Chromium headless, server.py su 127.0.0.1:8791):** suite `test_v11` 26/26 PASS, `test_app` 38/38 PASS, `test_interactions` 11/11 PASS — 0 errori console. Coperti: modalità server rilevata e persistenza su disco (dataset.json + audit JSONL), demo coerente (1 campus 22.000 m², 8 edifici, 200 dipendenti), KPI dashboard, viste persone/asset/scadenziario, ricerca globale, purge demo selettiva (solo tag `_demo`), CRUD e validazione, export CSV/backup, mobile, conflitti 409.

**Fix di sessione:** modalità storage con dataset 404; validazione `max`→`maxLength` (bloccava il salvataggio anagrafiche); stili CSS calendario scadenziario; rimozione `Cache-Control: no-store` dal server (bloccava `networkidle` in Chromium headless); test robusti all'ordine di esecuzione con dataset server condiviso.
- **server.py** (solo stdlib): API REST `/api/v1/{health,dataset,audit}`, PUT con optimistic locking `X-Revision` (409), scrittura atomica + backup `.bak`, audit trail append-only JSONL partizionato per mese, bind 127.0.0.1 di default. FATTO (base).
- **store.js**: adapter API (modalità server con fallback localStorage), validazione schema per collezione, envelope record (id UUID, code progressivo, schemaVersion, revision, createdAt/By, updatedAt/By, archivedAt), cancellazione logica con archive + restore, audit trail client, profili admin/gestore/lettura, purge dati demo (`_demo`). FATTO.
- **Viste nuove cablate**: persone (anagrafica + nomine/deleghe), asset (patrimonio), scadenziario (calendario mese + lista, sorgenti multiple). FATTO (funzionale).
- **Ricerca globale** in topbar con risultati per collezione e jump alla vista con filtro precompilato. FATTO.
- **Demo coerente riscritta** (cap. richiesta utente): campus 22.000 m², 8 edifici, 200 dipendenti, reparti/mansioni/turni per attività (meccatronica, attrezzeria, stampa 3D, SMT, collaudo ottico, WDM con laser del fornitore solo saldati su board), nomine (RSPP, RLS eletto con verbale, preposti, antincendio, primo soccorso), asset di produzione, piani manutenzione, rischi DVR per attività, DPI, formazione, certificazioni, infortuni/near-miss/audit, scadenze manuali, piano emergenza, 2 adempimenti extra (DPR 151/2011, DURC/appalti). FATTO.
- **Dashboard**: KPI edifici attivi + dipendenti attivi. FATTO.
- **Documenti**: REQUIREMENTS.json, CHANGELOG.md, README aggiornato. FATTO.

## Stato per capitolo del manuale

| Cap. | Ambito | Stato | Note |
|---|---|---|---|
| 00 | Vincoli: JSON su disco, no SQL, UI IT, UUID+codice, demo separata | FATTO (base) | server.py + envelope + `_demo` |
| 01 | Architettura/file system, lock, transazioni, API REST | PARZIALE | lock OS best-effort; journal/WAL transazioni multi-record non ancora; API minime (health/dataset/audit) |
| 02 | Modello dati, cataloghi, campi custom | PARZIALE | validazioni per collezione; cataloghi amministrabili e campi custom non ancora UI |
| 03 | UI Excel-like, scadenzario, ricorrenze, workflow | PARZIALE | scadenzario calendario+lista; ricorrenze: sola pianificazione manuale; workflow no-code non ancora |
| 04 | Anagrafiche, organigrammi, nomine | PARZIALE | persone+nomine; organigramma grafico non ancora |
| 05 | Immobili, spazi, servizi, asset, profili preset | PARZIALE | asset scheda base; piani/zone/locali, servizi, preset profilo non ancora |
| 06 | CMMS, piani, verifiche periodiche, tarature, KPI | PARZIALE | piani + interventi; verifiche periodiche/tarature come collezioni da definire |
| 07 | Coperture/linee vita | PIANIFICATO | |
| 08 | Ticketing/SLA | PIANIFICATO | |
| 09 | HSE/DVR/MOC/obblighi | PARZIALE | registro rischi+matrice; MOC e DVR assistito non ancora |
| 10 | Corsistica/formazione/abilitazioni | PARZIALE | corsi+certificazioni; matrice formazione e skill matrix non ancora |
| 11 | Sorveglianza sanitaria (riservato) | PIANIFICATO | solo aggregati; modulo riservato con ACL non ancora |
| 12 | DPI consegne | PARZIALE | catalogo DPI; consegne/verbali non ancora |
| 13 | Incidenti, audit, ISO, CAPA | PARZIALE | audit+incident; CAPA formale e matrice ISO non ancora |
| 14 | Emergenze, antincendio, permessi, cantieri | PARZIALE | contatti+piano; pratiche DPR 151, permessi LOTO non ancora |

## Prossimi passi pianificati (ordine)
1. Transazioni journal/WAL + locking robusto tra processi (cap. 01.02).
2. Verifiche periodiche e tarature come collezioni con workflow evidenza (cap. 06.03-06.04).
3. Matrice formazione persone×corsi con gap (cap. 10.02).
4. Organigramma grafico con export (cap. 04.03).
5. Ticketing/SLA (cap. 08) e permessi di lavoro/LOTO (cap. 14.03).
6. Modulo sanitario riservato con ACL e cifratura (cap. 11).