#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
HSE Facility Manager — server locale di persistenza (solo libreria standard).

Il manuale di sviluppo richiede un server locale per scrittura affidabile su
disco, audit trail e multiutenza. Questo server espone:

  GET  /api/v1/health            -> stato del servizio
  GET  /api/v1/dataset           -> dataset JSON corrente (header X-Revision)
  PUT  /api/v1/dataset           -> sostituzione atomica del dataset (X-Revision; 409 su conflitto)
  GET  /api/v1/audit?tail=N      -> ultimi eventi di audit (append-only JSONL)
  /...                         -> file statici dell'app (con protezioni path traversal)

Storage su disco:
  runtime/tenants/<tenant>/data/dataset.json        (+ .bak del precedente)
  runtime/tenants/<tenant>/audit/events-YYYY-MM.jsonl

Scrittura atomica: file temporaneo nella stessa directory + os.replace.
Lock inter-processo tramite lockfile OS (fcntl/msvcrt) per scritture concorrenti.
Default bind 127.0.0.1; porta via argv[1] o env PORT (default 8791).
"""
import json
import os
import re
import sys
import time
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RUNTIME = ROOT / "runtime"
TENANT = os.environ.get("HSE_TENANT", "demo")
DATA_DIR = RUNTIME / "tenants" / TENANT / "data"
AUDIT_DIR = RUNTIME / "tenants" / TENANT / "audit"
DATA_FILE = DATA_DIR / "dataset.json"
LOCK_FILE = DATA_DIR / ".write.lock"
# Allegati binari per record (manutenzioni/contratti): fuori dal dataset JSON,
# su disco in runtime/tenants/<tenant>/documents/<coll>/<recId>/<storedName>
DOCS_DIR = RUNTIME / "tenants" / TENANT / "documents"
DOCS_ALLOWED = {"manutenzioni", "contratti"}
REC_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
STORED_RE = re.compile(r"^[A-Za-z0-9._-]{1,120}$")
MAX_DOC_BYTES = 50 * 1024 * 1024

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".bat": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".ico": "image/x-icon",
}

_lock = threading.Lock()


def now_iso():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def read_meta():
    try:
        return json.loads((DATA_DIR / "meta.json").read_text(encoding="utf-8"))
    except Exception:
        return {"revision": 0, "updatedAt": None}


def write_meta(meta):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = DATA_DIR / "meta.json.tmp"
    tmp.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, DATA_DIR / "meta.json")


def audit(action, entity_type, entity_id, detail=""):
    """Append-only: un evento JSON per riga, partizionato per mese."""
    AUDIT_DIR.mkdir(parents=True, exist_ok=True)
    month = time.strftime("%Y-%m", time.gmtime())
    path = AUDIT_DIR / ("events-" + month + ".jsonl")
    event = {
        "id": "ev-" + str(time.time_ns()),
        "tenantId": TENANT,
        "actorId": os.environ.get("HSE_ACTOR", "local"),
        "action": action,
        "entityType": entity_type,
        "entityId": entity_id,
        "detail": detail,
        "timestamp": now_iso(),
    }
    with _lock:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(event, ensure_ascii=False) + "\n")


class FileLock:
    """Lock OS semplice per scritture concorrenti (best effort)."""

    def __init__(self, path):
        self.path = str(path)
        self.fh = None

    def __enter__(self):
        try:
            import msvcrt
            self.fh = open(self.path, "a+")
            msvcrt.locking(self.fh.fileno(), msvcrt.LK_LOCK, 1)
        except Exception:
            try:
                import fcntl
                self.fh = open(self.path, "a+")
                fcntl.flock(self.fh.fileno(), fcntl.LOCK_EX)
            except Exception:
                pass  # best effort: anche senza lock la scrittura resta atomica
        return self

    def __exit__(self, *exc):
        try:
            if self.fh:
                try:
                    import msvcrt
                    msvcrt.locking(self.fh.fileno(), msvcrt.LK_UNLCK, 1)
                except Exception:
                    pass
                self.fh.close()
        except Exception:
            pass
        return False


class Handler(BaseHTTPRequestHandler):
    server_version = "HSE-FM/1.1.0"
    # HTTP/1.0 + chiusura connessione dopo ogni risposta: una connessione per
    # richiesta, niente socket keep-alive appesi.
    # NOTA: NON inviare header "Cache-Control: no-store" sulle risposte:
    # in Chromium headless le risposte fetch() con tale header non completano
    # la rete lato CDP (Network.loadingFinished non viene emesso) e i client
    # che attendono la rete idle (es. test Playwright con networkidle) restano
    # bloccati per sempre. Il client controlla già il caching con fetch(cache:
    # "no-store") sulle chiamate API.
    protocol_version = "HTTP/1.0"

    # ---------- helpers ----------
    def _send(self, code, body=b"", ctype="application/json; charset=utf-8", extra_headers=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        for k, v in (extra_headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if body:
            self.wfile.write(body)

    def _json(self, code, obj, extra_headers=None):
        self._send(code, json.dumps(obj, ensure_ascii=False), "application/json; charset=utf-8", extra_headers)

    def log_message(self, fmt, *args):  # log minimale, senza dati personali
        pass

    # ---------- routing ----------
    def do_GET(self):
        self.close_connection = True  # chiudi il socket dopo ogni risposta
        path = urlparse(self.path).path
        if path == "/api/v1/health":
            meta = read_meta()
            self._json(200, {"status": "ok", "tenant": TENANT, "revision": meta.get("revision", 0),
                             "updatedAt": meta.get("updatedAt"), "server": self.server_version})
        elif path == "/api/v1/dataset":
            self._get_dataset()
        elif path == "/api/v1/audit":
            self._get_audit()
        elif path.startswith("/api/v1/documents/"):
            self._doc_get(path)
        elif path in ("/", "/index.html"):
            self._serve_static(ROOT / "index.html")
        else:
            self._serve_static(ROOT / unquote(path).lstrip("/"))

    def _get_dataset(self):
        meta = read_meta()
        if DATA_FILE.exists():
            body = DATA_FILE.read_bytes()
            self._send(200, body, "application/json; charset=utf-8", {"X-Revision": str(meta.get("revision", 0))})
        else:
            self._json(404, {"code": "not_found", "message": "Dataset ancora non presente: creare il primo dato o caricare i dati demo."})

    def _get_audit(self):
        q = urlparse(self.path).query
        tail = 50
        for part in q.split("&"):
            if part.startswith("tail="):
                try:
                    tail = max(1, min(500, int(part[5:])))
                except Exception:
                    pass
        events = []
        if AUDIT_DIR.exists():
            for f in sorted(AUDIT_DIR.glob("events-*.jsonl")):
                events.extend([l for l in f.read_text(encoding="utf-8").splitlines() if l.strip()])
        events = events[-tail:]
        self._send(200, "\n".join(events) or "", "application/json; charset=utf-8")

    def do_PUT(self):
        self.close_connection = True
        path = urlparse(self.path).path
        if path != "/api/v1/dataset":
            self._json(404, {"code": "not_found", "message": "Endpoint non trovato."})
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 200 * 1024 * 1024:
            self._json(413, {"code": "payload_too_large", "message": "Payload non valido."})
            return
        raw = self.rfile.read(length)
        try:
            obj = json.loads(raw.decode("utf-8"))
        except Exception:
            self._json(400, {"code": "invalid_json", "message": "JSON non valido."})
            return
        if not isinstance(obj, dict) or "schema" not in obj:
            self._json(422, {"code": "validation", "message": "Dataset senza chiave 'schema'.", "fields": ["schema"]})
            return

        with FileLock(LOCK_FILE):
            meta = read_meta()
            client_rev = self.headers.get("X-Revision")
            current = meta.get("revision", 0)
            if client_rev is not None:
                try:
                    if int(client_rev) != current:
                        self._json(409, {"code": "revision_conflict", "message": "Record modificato da un'altra sessione (409).",
                                         "currentRevision": current}, {"X-Revision": str(current)})
                        return
                except ValueError:
                    pass
            # backup del precedente + scrittura atomica
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            if DATA_FILE.exists():
                try:
                    bak = DATA_FILE.with_suffix(".json.bak")
                    bak.write_bytes(DATA_FILE.read_bytes())
                except Exception:
                    pass
            tmp = DATA_FILE.with_suffix(".json.tmp")
            tmp.write_bytes(raw)
            os.replace(tmp, DATA_FILE)
            new_rev = current + 1
            write_meta({"revision": new_rev, "updatedAt": now_iso(), "tenant": TENANT})
            audit("UPDATE", "dataset", TENANT, "revisione " + str(current) + " -> " + str(new_rev))
        self._json(200, {"status": "saved", "revision": new_rev}, {"X-Revision": str(new_rev)})

    def do_POST(self):
        self.close_connection = True
        path = urlparse(self.path).path
        if path.startswith("/api/v1/documents/"):
            self._doc_put(path)
            return
        self._json(405, {"code": "method_not_allowed", "message": "Usare PUT /api/v1/dataset."})

    def do_DELETE(self):
        self.close_connection = True
        path = urlparse(self.path).path
        if path.startswith("/api/v1/documents/"):
            self._doc_del(path)
            return
        self._json(405, {"code": "method_not_allowed", "message": "Usare PUT /api/v1/dataset."})

    # ---------- allegati documenti (manutenzioni/contratti) ----------
    @staticmethod
    def _safe_filename(raw):
        base = os.path.basename(unquote(raw or ""))
        base = re.sub(r"[^A-Za-z0-9._-]+", "_", base)
        return base[-120:] or "allegato"

    @staticmethod
    def _guess_mime(name):
        ext = os.path.splitext(name)[1].lower()
        return MIME.get(ext, "application/octet-stream")

    def _docs_parts(self, path, need_stored):
        """Valida /api/v1/documents/<coll>/<recId>[/storedName]; ritorna (coll, recId, stored) o None."""
        rest = path[len("/api/v1/documents/"):].strip("/")
        parts = rest.split("/")
        if len(parts) == 2:
            coll, rec_id = parts
            stored = None
        elif len(parts) == 3 and need_stored:
            coll, rec_id, stored = parts
        else:
            stored = None
        if coll not in DOCS_ALLOWED or not REC_ID_RE.match(rec_id or ""):
            self._json(404, {"code": "not_found", "message": "Collezione o record non valido per gli allegati."})
            return None
        if need_stored and not STORED_RE.match(stored or ""):
            self._json(400, {"code": "validation", "message": "Nome file allegato non valido."})
            return None
        return coll, rec_id, stored

    def _doc_put(self, path):
        parts = self._docs_parts(path, need_stored=False)
        if not parts:
            return
        coll, rec_id, _ = parts
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_DOC_BYTES:
            self._json(413, {"code": "payload_too_large", "message": "File troppo grande (max 50 MB)."})
            return
        raw = self.rfile.read(length)
        name = self._safe_filename(self.headers.get("X-Filename"))
        d = DOCS_DIR / coll / rec_id
        d.mkdir(parents=True, exist_ok=True)
        stored = str(time.time_ns()) + "_" + name
        target = d / stored
        n = 1
        while target.exists():
            stored = str(time.time_ns()) + "_" + str(n) + "_" + name
            target = d / stored
            n += 1
        target.write_bytes(raw)
        audit("DOC_UPLOAD", coll, rec_id, stored)
        self._json(200, {"storedName": stored, "sizeBytes": len(raw), "mime": self._guess_mime(stored), "uploadedAt": now_iso(), "name": name})

    def _doc_get(self, path):
        parts = self._docs_parts(path, need_stored=True)
        if not parts:
            return
        coll, rec_id, stored = parts
        target = DOCS_DIR / coll / rec_id / stored
        if not target.is_file():
            self._json(404, {"code": "not_found", "message": "Allegato non presente su disco."})
            return
        body = target.read_bytes()
        self._send(200, body, self._guess_mime(stored), {
            "Content-Disposition": "attachment; filename=\"" + stored + "\"",
            "X-Original-Filename": unquote(self.headers.get("X-Original-Filename") or stored),
        })

    def _doc_del(self, path):
        parts = self._docs_parts(path, need_stored=True)
        if not parts:
            return
        coll, rec_id, stored = parts
        target = DOCS_DIR / coll / rec_id / stored
        if target.is_file():
            target.unlink()
            audit("DOC_DELETE", coll, rec_id, stored)
        self._json(200, {"status": "removed"})

    def _serve_static(self, target):
        try:
            target = target.resolve()
            target.relative_to(ROOT.resolve())
        except Exception:
            self._send(403, "Forbidden", "text/plain; charset=utf-8")
            return
        if target.is_dir():
            target = target / "index.html"
        if not target.exists() or not target.is_file():
            self._send(404, "Not found", "text/plain; charset=utf-8")
            return
        ctype = MIME.get(target.suffix.lower(), "application/octet-stream")
        self._send(200, target.read_bytes(), ctype)


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Intruzioni/abbandoni di connessione da client (navigazione via,
        # fetch annullati, tap che chiudono la pagina):rumore atteso, non un bug.
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError, OSError)) and getattr(exc, "winerror", None) in (10053, 10054, None) and not isinstance(exc, (BrokenPipeError,)):
            return
        if isinstance(exc, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        BaseHTTPRequestHandler.handle_error(self, request, client_address)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8791"))
    host = os.environ.get("HSE_HOST", "127.0.0.1")
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    AUDIT_DIR.mkdir(parents=True, exist_ok=True)
    srv = Server((host, port), Handler)
    srv.daemon_threads = True
    print("HSE Facility Manager server su http://%s:%d  (tenant: %s)" % (host, port, TENANT))
    print("Dati: %s" % DATA_FILE)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nArresto server.")


if __name__ == "__main__":
    main()