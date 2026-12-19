/**
 * MyCashᵖʳᵒ: services/receiptQrAdapter — разбор QR-кода чека по стране.
 * Не завязан на один формат: набор правил (параметры, URL, ID, дата, сумма).
 * URL открывается/парсится только для доменов из allowlist.
 * В лог попадают только причина и длина строки — без содержимого QR и ID.
 */
import { extractDateFromText, extractTimeFromText, isoFromParts, extractUnpFromText, round2 } from "./receiptOcr.js";

export const BY_ALLOWED_HOSTS = [
  "ch.info-center.by",
  "www.ch.info-center.by",
  "vat.gov.by",
  "www.vat.gov.by",
  "mns.gov.by",
  "www.mns.gov.by"
];

export function isAllowedQrHost(hostname, allowlist) {
  const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  const list = Array.isArray(allowlist) ? allowlist : BY_ALLOWED_HOSTS;
  return list.some(h => h.toLowerCase() === host);
}

/** Короткий отпечаток QR для поиска дубликатов. Сырой QR не хранится. */
export function hashQrRaw(raw) {
  const s = String(raw || "");
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return "djb2:" + h.toString(16).padStart(8, "0") + ":" + s.length;
}

function logUnparsed(reason, raw) {
  try {
    if (typeof console !== "undefined" && console.debug) {
      console.debug("[receipt-qr] format not recognized: " + reason + ", len=" + String(raw || "").length);
    }
  } catch (_) {}
}

const ID_KEYS = ["receiptid", "receipt_id", "receipt", "id", "checkid", "check_id", "check", "doc", "document", "code", "uuid", "rn"];
const DATE_KEYS = ["date", "dt", "datetime", "saledate", "dateofsale", "time", "t"];
const SUM_KEYS = ["sum", "total", "amount", "total_sum", "totalsum", "s"];
const UNP_KEYS = ["unp", "unpnumber", "unp_number", "payerunp"];
const NUM_KEYS = ["receiptnumber", "receipt_number", "number", "num", "fd", "fpd"];

function parseParams(text) {
  const out = {};
  const parts = String(text || "").replace(/^[?&]+/, "").split(/[&;]/);
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    let k = part.slice(0, idx).trim().toLowerCase();
    let v = part.slice(idx + 1).trim();
    try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (_) {}
    if (k && v && !(k in out)) out[k] = v;
  }
  return out;
}

function pickParam(params, keys) {
  for (const key of keys) {
    for (const k of Object.keys(params)) {
      if (k.toLowerCase() === key) return params[k];
    }
  }
  return "";
}

function cleanId(v) {
  const s = String(v || "").trim();
  if (!s || s.length > 64) return "";
  return /^[A-Za-z0-9._\-]+$/.test(s) ? s : "";
}

function cleanDateParam(v) {
  if (!v) return { date: "", time: "" };
  const s = String(v);
  // 20261219T1530 или 20261219 1530
  const m = s.match(/^(\d{4})(\d{2})(\d{2})(?:[T\s]?(\d{2})(\d{2}))?$/);
  if (m) {
    const date = isoFromParts(m[3], m[2], m[1]);
    const time = m[4] && m[5] ? m[4].slice(0, 2) + ":" + m[5].slice(0, 2) : "";
    return { date, time };
  }
  return { date: extractDateFromText(s), time: extractTimeFromText(s) };
}

function emptyDraft() {
  return {
    country: "BY",
    source: "qr",
    qrRawHash: "",
    qrKind: "",
    receiptId: "",
    receiptNumber: "",
    date: "",
    time: "",
    total: 0,
    currency: "BYN",
    merchant: "",
    unp: "",
    items: [],
    confidence: 0.2,
    unparsed: false
  };
}

/**
 * ByQrAdapter: разбирает строку QR в ReceiptDraft.
 * Понимает: URL из allowlist, query-параметры (receiptId/id/date/sum/unp/…),
 * числовой/UUID/токенный ID, дату в строке, сумму. Неизвестный формат помечает unparsed.
 */
export function parseByQr(rawQr, allowlist) {
  const draft = emptyDraft();
  const raw = String(rawQr || "").trim();
  if (!raw) return draft;

  draft.qrRawHash = hashQrRaw(raw);
  let candidate = raw;
  let params = {};

  if (/^https?:\/\//i.test(raw) || /^www\./i.test(raw)) {
    draft.qrKind = "url";
    let u;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    } catch (_) {
      logUnparsed("bad-url", raw);
      draft.unparsed = true;
      return draft;
    }
    if (!isAllowedQrHost(u.hostname, allowlist)) {
      logUnparsed("host-not-allowed", raw);
      draft.unparsed = true;
      return draft;
    }
    draft.allowedUrl = u.href;
    candidate = u.search ? u.search.slice(1) : "";
    params = parseParams(candidate);
    // Иногда ID или дата лежат в пути: /check/<id>/<date>
    if (!Object.keys(params).length) {
      for (const seg of u.pathname.split("/").filter(Boolean).reverse()) {
        if (cleanId(seg) && /[A-Za-z]/.test(seg) && /\d/.test(seg)) {
          draft.receiptId = cleanId(seg);
          break;
        }
        const d = cleanDateParam(seg);
        if (d.date) {
          draft.date = d.date;
          break;
        }
      }
    }
  } else if (/[=&]/.test(raw)) {
    params = parseParams(raw);
    if (Object.keys(params).length) draft.qrKind = "params";
  }

  if (Object.keys(params).length) {
    const idKey = Object.keys(params).find(k => ID_KEYS.includes(k));
    if (idKey) draft.receiptId = cleanId(params[idKey]);
    const numRaw = pickParam(params, NUM_KEYS);
    if (numRaw) draft.receiptNumber = cleanId(numRaw);
    const dateRaw = pickParam(params, DATE_KEYS);
    if (dateRaw) {
      const d = cleanDateParam(dateRaw);
      draft.date = d.date;
      draft.time = d.time;
    }
    if (!draft.time) {
      const timeRaw = pickParam(params, ["time", "t"]);
      if (timeRaw) draft.time = extractTimeFromText(timeRaw);
    }
    const sumRaw = pickParam(params, SUM_KEYS);
    if (sumRaw && /^\d+(?:[.,]\d{1,2})?$/.test(sumRaw)) {
      const v = Number(String(sumRaw).replace(",", "."));
      if (v > 0 && v < 10000000) draft.total = round2(v);
    } else if (sumRaw) {
      const d = extractUnpFromText("УНП " + sumRaw);
      if (d) draft.unp = d;
    }
    const unpRaw = pickParam(params, UNP_KEYS);
    if (unpRaw && /^\d{9}$/.test(unpRaw)) draft.unp = unpRaw;
    if (!draft.qrKind) draft.qrKind = "params";
  }

  // Правила без параметров: строка-идентификатор, дата в тексте.
  if (!draft.date) {
    const d = cleanDateParam(raw);
    if (d.date) {
      draft.date = d.date;
      draft.time = draft.time || d.time;
    }
  }
  if (!draft.receiptId) {
    if (/^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/.test(raw)) {
      draft.receiptId = raw;
      draft.qrKind = draft.qrKind || "id";
    } else if (/^\d{8,24}$/.test(raw)) {
      draft.receiptId = raw;
      draft.qrKind = draft.qrKind || "id";
    } else if (!draft.qrKind && /^[A-Za-z0-9._-]{12,64}$/.test(raw) && /\d/.test(raw)) {
      draft.receiptId = raw;
      draft.qrKind = "id";
    }
  }
  if (draft.qrKind === "params") {
    // Похоже на фискальный формат РФ (t&s&fn&i&fp&n) — не наш формат, но ID извлекаем.
    const fiscal = params.t && params.fn && params.i && params.fp;
    if (fiscal) {
      draft.receiptId = cleanId(params.fn + "-" + params.i + "-" + params.fp);
      draft.receiptNumber = cleanId(params.i);
    }
  }
  if (!draft.qrKind) {
    if (draft.receiptId || draft.date) draft.qrKind = "text";
    else {
      draft.unparsed = true;
      logUnparsed("no-rules-matched", raw);
    }
  }

  const hasData = !!(draft.receiptId || draft.date || draft.total > 0 || draft.allowedUrl);
  draft.confidence = draft.receiptId && draft.date ? 0.7 : hasData ? 0.5 : 0.2;
  return draft;
}

export const ByQrAdapter = {
  id: "BY",
  country: "BY",
  allowedHosts: BY_ALLOWED_HOSTS,
  isAllowedHost: host => isAllowedQrHost(host, BY_ALLOWED_HOSTS),
  parse: rawQr => parseByQr(rawQr, BY_ALLOWED_HOSTS)
};

export function parseQrByCountry(rawQr, country) {
  const c = String(country || "BY").toUpperCase();
  if (c === "BY") return parseByQr(rawQr, BY_ALLOWED_HOSTS);
  const d = parseByQr(rawQr, BY_ALLOWED_HOSTS);
  d.country = c;
  return d;
}
