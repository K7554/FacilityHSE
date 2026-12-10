# HSE Facility Manager - Under dev

Software gestionale **HTML/JavaScript** per la gestione **Facility & HSE** (sicurezza sul lavoro, impianti, ambiente) pensato per il mercato italiano. Funziona **offline**, senza dipendenze esterne, con salvataggio dei dati in **file JSON nella sottocartella `database/`** (più localStorage come rete di sicurezza).

## Avvio

### Opzione A — server locale (consigliata: dati autorevoli su disco)
Doppio click su **`Avvia HSE Facility Manager.bat`** (oppure `python server.py 8791` dalla cartella del progetto): il server locale espone l'app su `http://localhost:8791` e l'API di persistenza. Il dataset autorevole è salvato su disco in `runtime/tenants/demo/data/dataset.json` (+ `.bak` del precedente), l'audit trail in `runtime/tenants/demo/audit/events-YYYY-MM.jsonl` (append-only, partizionato per mese). Il browser mostra in sidebar lo stato "🟢 Salvataggio attivo su server locale".

API (solo 127.0.0.1 di default):
- `GET /api/v1/health` — stato del servizio e revisione corrente
- `GET /api/v1/dataset` — dataset JSON corrente (header `X-Revision`)
- `PUT /api/v1/dataset` — sostituzione atomica del dataset; `X-Revision` obbligatoria, `409` su conflitto (un'altra sessione ha salvato)
- `GET /api/v1/audit?tail=N` — ultimi eventi di audit

### Opzione B — doppio click (solo localStorage)
Aprire `index.html` con Chrome o Edge: l'app funziona offline e salva nel localStorage del browser; per l'auto-save su file JSON usare **Impostazioni → Collega cartella database…** e selezionare la sottocartella `database/` del progetto (File System Access API, Chrome/Edge). Su Firefox: backup manuali Esporta/Importa JSON.

> Con il server locale attivo, l'app usa automaticamente la modalità server con fallback a localStorage se il server non è raggiungibile; i conflitti di revisione sono segnalati in sidebar e richiedono un ricarica.

## Moduli

| Modulo | Contenuto | Riferimenti principali |
|---|---|---|
| Dashboard | KPI, trend infortuni, matrice rischi, scadenze | — |
| Sedi ed edifici | Anagrafica unità operative | D.Lgs. 81/08 |
| Manutenzioni | Piano programmato + storico interventi | D.P.R. 74/2013, D.M. 37/2022, D.P.R. 430/2020 |
| Valutazione rischi (DVR) | Registro rischi, matrice 5×5, DPI | D.Lgs. 81/08 artt. 15-18, 28-29, 71, 74-78 |
| Infortuni e near-miss | Registro, denuncia INAIL, azioni correttive | D.P.R. 1124/1965 |
| Formazione e certificazioni | Corsi, attestati, scadenze | Accordo Stato-Regioni 21/12/2011 |
| Audit e ispezioni | Audit interni, ispezioni, non conformità | UNI ISO 45001 (rd) |
| Emergenze e urgenze | Contatti, piano di emergenza | D.M. 2/9/2021 |
| Obblighi di legge | 20 adempimenti precaricati con norma e periodicità | Vedi `LEGISLAZIONE.md` |
| Report e statistiche | Trend, indicatori, esportazioni CSV | — |
| Contratti | Registro contratti fornitori: validità, stati, allegati documentali, collegamento spese | D.Lgs. 152/2006 (appalti/rifiuti), cod. civ. |
| Spese | Registro spese: KPI per anno, grafici per categoria e trend mensile, filtri, export CSV, collegamento a contratti | — |
| Impostazioni | Profilo, backup, dati demo, reset | GDPR |

## Dati dimostrativi
**Al primo avvio il dataset demo è già caricato automaticamente** (v1.4.1, one-shot: se lo rimuovi da Impostazioni non torna più da solo). In **Impostazioni → 🧪 Carica dati dimostrativi** viene popolato un dataset realistico e coerente con uno scenario industriale tipico: campus 22.000 m², 8 edifici (A–H: meccatronica, attrezzeria, stampa 3D industriale, linea SMT, collaudo ottico & cleanroom, assemblaggio WDM), 200 dipendenti con reparti/mansioni/turni, nomine (RSPP, RLS eletto, preposti, antincendio, primo soccorso), asset di produzione, piani manutenzione, rischi DVR per attività, DPI, formazione, certificazioni, infortuni/near-miss/audit, scadenziario, piano emergenza e 2 adempimenti extra (D.P.R. 151/2011, DURC/appalti). Tutti i record demo portano il tag `_demo` e sono rimovibili in blocco (**🧪 Rimuovi dati demo**) senza toccare i dati reali. Utile per demo commerciali.

## Allegati documentali e schede record
- **Doppio clic** su una scadenza in **Scadenziario** (vista lista o cella del calendario con un solo oggetto): apre la scheda dell'oggetto originale (manutenzione, obbligo di legge, certificazione, DPI, asset, scadenza manuale).
- **Allegati** per manutenzione e contratti: pulsante 📎 in tabella → modale con caricamento (max 50 MB/file), download ed eliminazione. I meta-documenti viaggiano nel dataset JSON (backup inclusi); i binari sono salvati su disco dal server locale in `runtime/tenants/<tenant>/documents/<coll>/<recId>/`.
- La **ricerca globale** include contratti e spese.

## Schermo intero e installazione come app (v1.4.0)
- **Pulsante ⛶** nella topbar: attiva/disattiva lo schermo intero; la preferenza viene ricordata e l'app rientra in fullscreen alla prima interazione. Uscendo con Esc la preferenza si scioglie.
- **PWA installabile**: da Android/iOS "Aggiungi alla schermata home" apre l'app a schermo intero senza barra del browser (manifest + service worker + icone). Le risorse statiche sono messe in cache (network-first); le API dati passano sempre in rete.
- **Unità dinamiche (dvh)**: su mobile l'altezza si adatta alla barra del browser senza parti nascoste.

## Click sulla riga = modifica (v1.4.0)
In tutte le tabelle gestite, un clic diretto sul testo della riga apre la scheda di modifica della voce (i pulsanti d'azione restano esclusi). Nel **Scadenziario** resta la semantica del doppio clic → scheda dell'oggetto originale (v1.2).

## Uso da smartphone e tablet (v1.3.0)
L'interfaccia è ottimizzata per l'uso in campo, in entrambe le orientazioni:
- **Verticale (telefono)**: navigazione a burger con drawer laterale, KPI su 1-2 colonne, schede e modali a piena schermata ("sheet" scorrevole), tabelle con scorrimento orizzontale interno.
- **Orizzontale (telefono)**: layout compatto che sfrutta la larghezza; tabelle e modali restano utilizzabili senza zoom.
- **Touch**: target interattivi ≥40px, campi input a 16px per evitare lo zoom automatico iOS, safe-area insets per notch/home indicator (viewport-fit=cover).
- **Tablet/desktop**: invariato — sidebar fissa, layout a colonne.

## Backup e portabilità
- **Esporta backup JSON**: scarica `database_YYYYMMDD.json`.
- **Importa backup JSON**: ripristina completamente il database.
- Il formato è JSON leggibile e versionato (`schema: 2`), facile da integrare con altri sistemi.

## Struttura del codice
```
index.html            shell dell'app
css/styles.css        design system (card, tabelle, modali, matrice, stampa)
js/utils.js           utility (date IT, ID, escape, download, sorting)
js/store.js           modello dati, seed normativa, persistenza (LS + File System Access + IndexedDB handle)
js/components.js      componenti UI (tabelle, form schema-driven, modali, toast, grafici)
js/demo.js            dataset dimostrativo
js/app.js             bootstrap, router a hash, navigazione
js/views/*.js         una vista per modulo
server.py             server locale di persistenza (solo stdlib Python): API REST, lock, audit
database/             cartella dati JSON (collegata dall'utente in modalità file)
runtime/tenants/<t>/  dataset autorevole + audit JSONL (creati dal server.py)
```

## Note
- I riferimenti normativi sono **indicativi**: verificare sempre i testi ufficiali e la CSPVP regionale.
- I dati restano **solo in locale**: nessun dato lascia la postazione. Il rispetto del GDPR resta a carico dell'organizzazione (vedi `LEGISLAZIONE.md`).
