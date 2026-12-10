/* ============================================================
   utils.js — Utilità condivise (date, ID, escape, download…)
   Namespace globale: FHSE.utils
   ============================================================ */
window.FHSE = window.FHSE || {};

FHSE.utils = (function () {
  "use strict";

  /* ---------- ID ---------- */
  function uid(prefix) {
    return (prefix || "id") + "_" +
      Date.now().toString(36) + "_" +
      Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Date ---------- */
  const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno",
                "luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const MESI_BREV = ["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  const GIORNI = ["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"];

  function todayISO() {
    const d = new Date();
    return toISO(d);
  }
  function toISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }
  function parseISO(s) {
    if (!s) return null;
    const p = String(s).slice(0, 10).split("-");
    if (p.length < 3) return null;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d) ? null : d;
  }
  function formatDate(s) {
    const d = parseISO(s);
    if (!d) return "—";
    return String(d.getDate()).padStart(2, "0") + "/" +
           String(d.getMonth() + 1).padStart(2, "0") + "/" +
           d.getFullYear();
  }
  function formatDateLong(s) {
    const d = parseISO(s);
    if (!d) return "—";
    return d.getDate() + " " + MESI[d.getMonth()] + " " + d.getFullYear();
  }
  function formatDateTime(ts) {
    if (!ts) return "—";
    const d = new Date(ts);
    return formatDate(toISO(d)) + " " +
      String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function daysUntil(s) {
    const d = parseISO(s);
    if (!d) return null;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    return Math.round((d - now) / 86400000);
  }
  function addDaysISO(iso, days) {
    const d = parseISO(iso);
    if (!d) return "";
    d.setDate(d.getDate() + days);
    return toISO(d);
  }
  function monthKey(s) { // "2026-12"
    const d = parseISO(s);
    if (!d) return "";
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }
  function monthLabel(key) {
    const p = String(key).split("-");
    return MESI_BREV[Number(p[1]) - 1] + " " + String(p[0]).slice(2);
  }
  function todayGiorno() { return GIORNI[new Date().getDay()]; }

  /* ---------- HTML / escape ---------- */
  function esc(v) {
    if (v === null || v === undefined) return "";
    return String(v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function nl2br(v) { return esc(v).replace(/\n/g, "<br>"); }

  /* ---------- Numberi / valute ---------- */
  function formatEuro(n) {
    const num = Number(n);
    if (!isFinite(num)) return "—";
    return num.toLocaleString("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
  }
  function formatNum(n) {
    const num = Number(n);
    return isFinite(num) ? num.toLocaleString("it-IT") : "—";
  }

  /* ---------- Download / upload ---------- */
  function downloadText(filename, text, mime) {
    const blob = new Blob(["\uFEFF" + text], { type: mime || "application/json" });
    downloadBlob(filename, blob);
  }
  function downloadBlob(filename, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 400);
  }
  function pickJSONFile() {
    return new Promise(function (resolve) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.style.display = "none";
      document.body.appendChild(input);
      input.addEventListener("change", function () {
        const f = input.files && input.files[0];
        input.remove();
        if (!f) return resolve(null);
        const reader = new FileReader();
        reader.onload = function () {
          try { resolve(JSON.parse(String(reader.result))); }
          catch (e) { resolve(null); }
        };
        reader.onerror = function () { resolve(null); };
        reader.readAsText(f, "utf-8");
      });
      input.click();
    });
  }

  /* ---------- Ricerca / ordinamento ---------- */
  function normalize(s) {
    return String(s === null || s === undefined ? "" : s).toLowerCase();
  }
  function fuzzyMatch(haystack, needle) {
    return normalize(haystack).indexOf(normalize(needle)) !== -1;
  }
  function sortBy(arr, getter, dir) {
    const mult = dir === "desc" ? -1 : 1;
    return arr.slice().sort(function (a, b) {
      const va = getter(a), vb = getter(b);
      if (va === vb) return 0;
      if (va === null || va === undefined || va === "") return 1;
      if (vb === null || vb === undefined || vb === "") return -1;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * mult;
      return String(va).localeCompare(String(vb), "it") * mult;
    });
  }

  /* ---------- Vari ---------- */
  function debounce(fn, ms) {
    let t = null;
    return function () {
      const args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function groupCount(arr, keyFn) {
    const map = {};
    arr.forEach(function (item) {
      const k = keyFn(item);
      if (k === null || k === undefined || k === "") return;
      map[k] = (map[k] || 0) + 1;
    });
    return map;
  }

  return {
    uid: uid,
    todayISO: todayISO, toISO: toISO, parseISO: parseISO,
    formatDate: formatDate, formatDateLong: formatDateLong, formatDateTime: formatDateTime,
    daysUntil: daysUntil, addDaysISO: addDaysISO,
    monthKey: monthKey, monthLabel: monthLabel, todayGiorno: todayGiorno, MESI: MESI,
    esc: esc, nl2br: nl2br,
    formatEuro: formatEuro, formatNum: formatNum,
    downloadText: downloadText, downloadBlob: downloadBlob, pickJSONFile: pickJSONFile,
    fuzzyMatch: fuzzyMatch, sortBy: sortBy, debounce: debounce,
    clamp: clamp, deepClone: deepClone, groupCount: groupCount
  };
})();