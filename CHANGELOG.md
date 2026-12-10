# CHANGELOG

## v1.4.1 — 2026-12-10 — Avvio con dati demo già caricati
### Aggiunto
- **Demo precaricata al primo avvio**: all'apertura (modalità server o file/localStorage) se il dataset non è mai stato avviato, il dataset dimostrativo viene caricato automaticamente (flag one-shot `preferenze.demoAutoDone`); toast informativo. Se l'utente rimuove i dati demo da Impostazioni, non tornano più da soli (pulsante dedicato per ricaricarli).
- Testo della sezione "Dati e dimostrazione" in Impostazioni aggiornato; versione sidebar/console → v1.4.1.
### Verificato
- test_v141 6/6 PASS (server: demo presente all'avvio; file:// installazione fresca: auto-load + flag; purge: riavvio senza reintro). Regressioni: test_v14 16/16, test_mobile 22/22, test_app 38/38, test_interactions 11/11, test_v11 26/26, test_v12 21/21 — 0 errori.

## v1.4.0 — 2026-12-10 — Schermo intero/PWA, modali adattive, click-riga = modifica
### Aggiunto
- **Sempre a schermo intero**: pulsante ⛶ nella topbar con persistenza della preferenza; con preferenza attiva l'app rientra in fullscreen alla prima interazione (l'API Fullscreen richiede un gesto utente). Uscita con Esc → preferenza sciolta (rispetto della scelta). Meta PWA (mobile-web-app-capable, apple-mobile-web-app-capable, theme-color) + `manifest.webmanifest` + service worker (network-first per le statiche, API sempre in rete) + icone generate: installabile da home screen come app standalone (Android/iOS).
- **Unità dinamiche del viewport**: `100dvh` su app e sidebar → la barra del browser mobile non copre più l'interfaccia.
- **Modali adattive su mobile/tablet**: safe-area insets su head/foot (notch/home bar), scroll con `overscroll-behavior: contain`, footer ancorato con pulsanti a piena larghezza su schermi piccoli, toast a larghezza piena.
- **Click sul testo di una riga = modifica**: su tutte le tabelle gestite (persone, sedi, asset, manutenzioni, rischi, DPI, formazione, certificazioni, audit, infortuni, emergenze, adempimenti, contratti, spese) cliccando direttamente sul testo della riga si apre la scheda di modifica; affordance visiva (cursore puntatore + evidenziazione hover via `:has`). Elementi interattivi (bottoni, input, select, chip) esclusi dal gestore delegato.
- Scadenziario escluso dal click-riga per preservare la semantica doppio clic → scheda oggetto richiesta in v1.2 (righe marcate `data-no-row-edit`).
### Verificato
- test_v14 16/16 PASS (PWA manifest/sw/icone, pulsante fullscreen e pin, click-riga→edit su persone, scadenziario click singolo inerte + dblclick preservato, modale mobile a piena larghezza senza overflow, toast full-width); regressioni: test_mobile 22/22, test_app 38/38, test_interactions 11/11, test_v11 26/26, test_v12 21/21 — 0 errori console.

## v1.3.0 — 2026-12-10 — Ottimizzazione mobile (telefono verticale/orizzontale, tablet)
### Aggiunto
- **Layout responsive completo**: breakpoint ≤860px (navigazione a drawer con burger, KPI 2 colonne, modali full-screen a "sheet"), ≤400px (KPI 1 colonna, topbar su più righe), regola `(pointer:coarse)` (target interattivi ≥40px).
- **Orientamento orizzontale telefono**: regola `(max-height:520px) and (orientation:landscape)` con ritmi compatti (riduzione padding, tabelle scorrevoli) per sfruttare al meglio lo spazio.
- **viewport-fit=cover + safe-area insets**: nessun contenuto nascosto da notch/home indicator su iOS/Android.
- **Input da 16px su touch**: evita lo zoom automatico di iOS al focus dei campi.
- server.py: soppressione log degli errori di connessione interrotta (WinError 10053/10054) per log puliti con client mobili che abbandonano le richieste.
### Verificato
- test_mobile 22/22 PASS su 5 viewport (390×844, 844×390, 360×640, 768×1024, 1024×768): nessun overflow orizzontale, drawer+burger, modali a piena larghezza; regressioni: test_app 38/38, test_interactions 11/11, test_v11 26/26, test_v12 21/21 — 0 errori console.

## v1.2.0 — 2026-12-10 — Contratti, spese, allegati, doppio clic scadenziario
### Aggiunto
- Modulo **Contratti**: registro contratti fornitori (tipologia, validità, stato, importi) con filtri, ricerca, cancellazione logica, **allegati documentali** e collegamento alle spese.
- Modulo **Spese**: registro spese con KPI (totale anno, registrazioni, importo medio, da pagare/contestate), grafici per categoria e trend mensile, filtri (anno/categoria/stato/testo), export CSV, collegamento a contratto.
- **Allegati per manutenzione e contratti**: API server `POST/GET/DELETE /api/v1/documents/<coll>/<recId>[/<storedName>]` con whitelist collezioni, sanitizzazione nomi file, limite 50 MB, audit trail; UI modale condivisa (js/docs.js) con caricamento multi-file, download, eliminazione; meta-documenti nel dataset (backup JSON li include), binari su disco in `runtime/tenants/<tenant>/documents/`.
- **Doppio clic in scadenziario** (lista e calendario): apre la scheda dell'oggetto originale (manutenzione, obbligo, certificazione, DPI, asset, manuale) via coda `openRecord` consumata dalla vista di destinazione.
- Demo: 7 contratti e registro spese multi-anno coerenti con lo scenario (tag `_demo`, rimovibili).
- Ricerca globale estesa a contratti e spese.
### Verificato
- test_v12 21/21 PASS (nav, demo, doppio clic→scheda, upload/download/eliminazione allegati su disco, KPI spese, CSV); regressioni: test_v11 26/26, test_app 38/38, test_interactions 11/11 — 0 errori console.

## v1.1.0 — 2026-12-10 — Allineamento al Manuale di sviluppo
### Aggiunto
- `server.py`: server locale (solo libreria standard) con API REST `/api/v1/health|dataset|audit`, optimistic locking `X-Revision` (409), scrittura atomica su disco + backup `.bak`, audit trail append-only JSONL partizionato per mese, bind 127.0.0.1 di default.
- Adapter API in `store.js`: modalità server con fallback automatico localStorage; conflitti revisione gestiti con avviso.
- Governance dati (cap. 01.02/02.08): envelope record (UUID immutabile, codice progressivo leggibile, schemaVersion, revision, timestamp ISO, autore), validazione per collezione, cancellazione logica con archive/restore, profili admin/gestore/lettura, audit trail client.
- Viste cablate: **Persone e nomine** (anagrafica 200 dipendenti demo, mansioni, gruppi omogenei, turni; nomine/deleghe con RLS da elezione), **Asset e impianti** (criticità, stati, matricola, garanzie), **Scadenziario** (calendario mese + lista, sorgenti multiple).
- Ricerca globale in topbar (Invio) con risultati raggruppati per collezione e jump alla vista con filtro precompilato.
- Dataset demo riscritto e coerente con lo scenario richiesto: campus 22.000 m², 8 edifici (A–H), 200 dipendenti; attività meccatronica, attrezzeria, stampa 3D industriale, linea SMT, collaudo ottico, assemblaggio WDM (laser del fornitore solo saldati su board); rischi per attività, DPI, piani manutenzione, asset, infortuni/near-miss/audit, piano emergenza, 2 adempimenti extra (DPR 151/2011, DURC/appalti). Tag `_demo` su tutti i record demo, rimovibili senza toccare dati reali.
- Dashboard: KPI "Edifici attivi" (con campus) e "Dipendenti attivi".
- Vista Sedi: campo `tipoSede` (campus/edificio) e badge in tabella.
- Documenti di governance: `PROJECT_STATE.md`, `REQUIREMENTS.json`, questo `CHANGELOG.md`; README aggiornato; `.bat` avvia `server.py`.

### Corretto
- `openModal` non tenta più di bindare pulsanti cancel/ok inesistenti con footer custom (bug che bloccava le conferme).
- Flush salvataggio su `pagehide`/`beforeunload` per non perdere scritture debounce.
- Modalità storage: con server raggiungibile ma dataset ancora inesistente (404) lo stato ora mostra "server+localStorage" invece di "localStorage"; la sidebar mostra "🟢 Salvataggio attivo su server locale" e i conflitti di revisione in rosso.
- Validazione: la chiave `max` delle regole testo (nomi/titoli, 200-300 caratteri) veniva interpretata anche come vincolo numerico massimo, bloccando ogni salvataggio di anagrafiche; rinominata in `maxLength` e rese distinti i vincoli testuali da quelli numerici (min/max su probabilità/severità).
- Scadenziario: aggiunti gli stili CSS del calendario mensile (`.cal-grid`, celle, badge conteggio, oggi/selezionato) e della legenda, prima assenti (calendario non leggibile).
- `server.py`: rimosso l'header `Cache-Control: no-store` dalle risposte — in Chromium headless le risposte fetch() con tale header non completano lato CDP e i test Playwright con `networkidle` restavano bloccati per sempre (il client controlla già il caching lato fetch).
- Test end-to-end (Playwright): check demo circoscritti ai record tag `_demo` e ricerca con termine certamente assente, per robustezza all'ordine di esecuzione con dataset server condiviso tra run.

## v1.0.0 — MVP iniziale
- 11 moduli gestionali HTML/CSS/JS offline; persistenza localStorage + File System Access (cartella `database/`) + backup JSON; seed 20 obblighi di legge; dati demo base; design system professionale responsive.