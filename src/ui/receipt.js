/**
 * MyCashᵖʳᵒ: ui/receipt — скан фото чека, разбор позиций и цен по разделам (категориям).
 * OCR работает в браузере (Tesseract.js), данные никуда не отправляются.
 */
import { addDoc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { registerReceiptProvider, verifyReceiptQr, RECEIPT_VERIFY_STATUS } from "../services/receiptProvider.js";
import { decodeQr, parseQrByCountry, verifyReceipt, recognizeByOcr, mergeAndNormalize, isDuplicateReceipt, rememberReceiptHash, buildReceiptMeta, releaseReceiptImage } from "../services/receiptScanner.js";
import { extractReceiptMeta, isoFromParts } from "../services/receiptOcr.js";
import { isFeatureEnabled } from "../config/features.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";

const TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js";
const JSQR_SRC = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
const FISCAL_API_URL = "https://proverkacheka.com/api/v1/check/get";
const RECEIPT_API_TOKEN_KEY = "receiptApiToken";
const RECEIPT_QR_CACHE_KEY = "receiptQrCacheV1";

let tesseractLoading = null;
let jsqrLoading = null;
let qrDetectorPromise = null;
let currentImage = "";
let items = [];
let receiptMeta = { date: "", shop: "", total: 0, unp: "", receiptNumber: "" };
let receiptId = null;
let receiptDraft = null;
let duplicateReceipt = false;
let busy = false;
let videoStream = null;
let scanLoop = null;

const money = n => (Number(n) || 0).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + state.currency;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function toNum(s) {
  return parseFloat(String(s || "").replace(/[\s\u00A0]/g, "").replace(",", "."));
}

function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (tesseractLoading) return tesseractLoading;
  tesseractLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = TESSERACT_SRC;
    s.async = true;
    s.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error("Tesseract не загрузился"));
    s.onerror = () => reject(new Error("Не удалось загрузить модуль распознавания. Проверьте интернет."));
    document.head.appendChild(s);
  });
  return tesseractLoading;
}

function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (jsqrLoading) return jsqrLoading;
  jsqrLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = JSQR_SRC;
    s.async = true;
    s.onload = () => window.jsQR ? resolve(window.jsQR) : reject(new Error("QR-модуль не загрузился"));
    s.onerror = () => reject(new Error("Не удалось загрузить QR-модуль"));
    document.head.appendChild(s);
  });
  return jsqrLoading;
}

function qrTextFromResult(res) {
  if (!res) return "";
  if (res.data) return String(res.data);
  if (res.binaryData && res.binaryData.length) {
    try {
      return new TextDecoder("utf-8").decode(new Uint8Array(res.binaryData));
    } catch (_) {}
  }
  return "";
}

function getQrDetector() {
  if (!qrDetectorPromise) {
    qrDetectorPromise = (async () => {
      try {
        if (typeof window.BarcodeDetector !== "function") return null;
        if (typeof window.BarcodeDetector.getSupportedFormats === "function") {
          const formats = await window.BarcodeDetector.getSupportedFormats();
          if (!Array.isArray(formats) || !formats.includes("qr_code")) return null;
        }
        return new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch (_) {
        return null;
      }
    })();
  }
  return qrDetectorPromise;
}

async function detectQrNative(source) {
  const detector = await getQrDetector();
  if (!detector || !source) return "";
  try {
    const found = await detector.detect(source);
    if (found && found.length) {
      for (const hit of found) {
        if (hit && hit.rawValue) return String(hit.rawValue);
      }
    }
  } catch (_) {}
  return "";
}

function scanQrCanvas(canvas) {
  try {
    const w = canvas.width, h = canvas.height;
    if (!w || !h) return "";
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h);
    const res = window.jsQR(data.data, w, h, { inversionAttempts: "attemptBoth" });
    return qrTextFromResult(res);
  } catch (_) {
    return "";
  }
}

function qrFromRegion(source, sx, sy, sw, sh, maxSide) {
  if (!source || !(sw > 0) || !(sh > 0)) return "";
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  return scanQrCanvas(canvas);
}

async function decodeQrImage(src) {
  const img = new Image();
  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("image"));
      img.src = src;
    });
  } catch (_) {
    return "";
  }
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih) return "";
  try {
    // Сначала пробуем нативный детектор браузера (если поддерживается).
    const native = await detectQrNative(img);
    if (native) return native;
    // Фото целиком в нескольких масштабах.
    const maxSide = Math.max(iw, ih);
    for (const k of [0.5, 1, 0.7]) {
      const text = qrFromRegion(img, 0, 0, iw, ih, maxSide * k);
      if (text) return text;
    }
    // Небольшой QR на общем фото чека: ищем по перекрывающимся плиткам.
    for (const grid of [2, 3]) {
      const tw = iw / grid;
      const th = ih / grid;
      const stepX = tw * 0.88;
      const stepY = th * 0.88;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const sx = Math.max(0, Math.min(iw - tw, gx * stepX));
          const sy = Math.max(0, Math.min(ih - th, gy * stepY));
          const text = qrFromRegion(img, sx, sy, tw, th, 1200);
          if (text) return text;
        }
      }
    }
  } catch (_) {}
  return "";
}

const normKey = k => String(k || "").toLowerCase().replace(/[^a-zа-яё0-9]/gi, "");
const NAME_KEYS = ["name", "title", "productname", "nomenclature", "itemname", "product", "nazvanie", "nazva", "naimenovanie", "tovar", "goodname", "description"];
const QTY_KEYS = ["quantity", "qty", "count", "kol", "kolvo", "number", "qnt"];
const TOTAL_KEYS = ["sum", "total", "linetotal", "totalprice", "pricesum", "pricesumdiscount", "pricewithdiscount", "summa", "stoimost", "totalamount", "amount", "cost"];
const UNIT_PRICE_KEYS = ["price", "unitprice", "priceperunit", "cena"];
const TOTAL_WORD_RE = /^(итог|итого|всего|сумма|к оплате|total|subtotal|discount|скидка|ндс)$/i;

function parseJsonNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[\s\u00A0]/g, "").replace(",", "."));
    return Number.isFinite(n) ? n : NaN;
  }
  return NaN;
}

function itemsFromJson(obj) {
  const out = [];
  const seen = new Set();
  const pick = (o, keys) => {
    for (const key of keys) {
      for (const k of Object.keys(o)) {
        if (normKey(k) !== key) continue;
        const v = o[k];
        if (v !== undefined && v !== null && v !== "") return v;
      }
    }
    return undefined;
  };
  const pushItem = (rawName, rawPrice) => {
    const name = typeof rawName === "string" ? rawName.replace(/\s+/g, " ").trim() : "";
    const price = Math.abs(rawPrice);
    if (!name || TOTAL_WORD_RE.test(name)) return;
    if (!Number.isFinite(price) || !(price > 0 && price < 10000000)) return;
    const key = name.toLowerCase() + "|" + round2(price);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name: name.slice(0, 80), price: round2(price) });
  };
  const walk = v => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const el of v) {
        if (el && typeof el === "object" && !Array.isArray(el)) {
          const rawName = pick(el, NAME_KEYS);
          const totalRaw = pick(el, TOTAL_KEYS);
          const unitRaw = pick(el, UNIT_PRICE_KEYS);
          const qtyRaw = pick(el, QTY_KEYS);
          const total = parseJsonNum(totalRaw);
          const unit = parseJsonNum(unitRaw);
          const qty = Math.abs(parseJsonNum(qtyRaw));
          let price = NaN;
          if (Number.isFinite(total) && total !== 0) price = total;
          else if (Number.isFinite(unit)) price = unit * (Number.isFinite(qty) && qty > 0 ? qty : 1);
          pushItem(rawName, price);
        }
        walk(el);
      }
      return;
    }
    for (const k of Object.keys(v)) walk(v[k]);
  };
  walk(obj);
  return out.slice(0, 200);
}

function htmlToText(html) {
  let s = String(html || "");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(tr|div|p|li|h[1-6]|table)>/gi, "\n").replace(/<\/(td|th)>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function decodeBytes(bytes, encoding, fatal) {
  try { return new TextDecoder(encoding, { fatal: !!fatal }).decode(bytes); } catch (_) { return ""; }
}

function decodeQrData(raw) {
  const s = String(raw || "").trim();
  if (!s) return [];
  const tryText = text => {
    const t = String(text || "").trim();
    if (!t) return [];
    if (/^[\[{]/.test(t)) {
      try {
        const items = itemsFromJson(JSON.parse(t));
        if (items.length) return items;
      } catch (_) {}
    }
    const clean = /<[a-z][\s\S]*>/i.test(t) ? htmlToText(t) : t;
    const parsed = parseReceiptText(clean);
    return parsed.items.filter(it => !(parsed.items.length === 1 && it.name === "Покупка по чеку"));
  };
  if (/^[\[{]/.test(s)) {
    try {
      const items = itemsFromJson(JSON.parse(s));
      if (items.length) return items;
    } catch (_) {}
  }
  let b64 = s.replace(/^data:[^,]*,/i, "").replace(/[\s\u00A0]/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(b64) && b64.length >= 16) {
    try {
      b64 += "=".repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
      let dec = decodeBytes(bytes, "utf-8", true);
      if (!dec) dec = decodeBytes(bytes, "windows-1251", false);
      dec = dec.trim();
      if (dec && dec !== s) {
        const items = tryText(dec);
        if (items.length) return items;
      }
    } catch (_) {}
  }
  // Обычный текст или HTML, переданный в QR без base64/JSON.
  if (/[\r\n]/.test(s) || /<[a-z][\s\S]*>/i.test(s)) {
    const items = tryText(s);
    if (items.length) return items;
  }
  return [];
}

function decodeQrPayload(qr) {
  const text = String(qr || "").trim();
  if (!text) return [];
  let items = decodeQrData(text);
  if (items.length) return items;
  if (/^https?:\/\//i.test(text)) {
    try {
      const u = new URL(text);
      for (const [, val] of u.searchParams) {
        items = decodeQrData(val);
        if (items.length) return items;
      }
    } catch (_) {}
  }
  return [];
}

async function fetchItemsByQrUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: "omit" });
    if (!res.ok) return [];
    const text = await res.text();
    try {
      const json = JSON.parse(text.trim());
      const found = itemsFromJson(json);
      if (found.length) return found;
    } catch (_) {}
    const bodyText = htmlToText(text);
    const parsed = parseReceiptText(bodyText);
    return parsed.items.filter(it => !(parsed.items.length === 1 && it.name === "Покупка по чеку"));
  } catch (_) {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/* ===== Фискальный QR: проверка чека через proverkacheka.com ===== */

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
];
let md5K = null;

function md5Hex(str) {
  if (!md5K) {
    md5K = new Int32Array(64);
    for (let i = 0; i < 64; i++) md5K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  }
  const bytes = new TextEncoder().encode(String(str));
  const len = bytes.length;
  const bitLen = len * 8;
  const totalLen = (((len + 8) >> 6) + 1) * 64;
  const buf = new Uint8Array(totalLen);
  buf.set(bytes);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(bitLen / 4294967296) >>> 0, true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Int32Array(16);
  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getInt32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + md5K[i] + M[g]) | 0;
      A = D; D = C; C = B;
      B = (B + ((F << MD5_SHIFTS[i]) | (F >>> (32 - MD5_SHIFTS[i])))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setInt32(0, a0, true); ov.setInt32(4, b0, true);
  ov.setInt32(8, c0, true); ov.setInt32(12, d0, true);
  let hex = "";
  for (let i = 0; i < 16; i++) hex += (out[i] < 16 ? "0" : "") + out[i].toString(16);
  return hex;
}

function parseFiscalQr(text) {
  const raw = String(text || "").trim();
  if (!raw || /^https?:\/\//i.test(raw)) return null;
  const clean = raw.replace(/^[?&]+/, "");
  if (!/[=&]/.test(clean)) return null;
  const params = {};
  for (const part of clean.split("&")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    params[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
  }
  const valid = {
    t: v => /^\d{8}[tT]\d{4}$/.test(v),
    s: v => /^\d+(?:[.,]\d{1,2})?$/.test(v),
    fn: v => /^\d{10,20}$/.test(v),
    i: v => /^\d{1,20}$/.test(v),
    fp: v => /^\d{1,20}$/.test(v),
    n: v => /^\d{1,5}$/.test(v)
  };
  for (const key of Object.keys(valid)) {
    const v = params[key];
    if (!v || !valid[key](v)) return null;
  }
  return params;
}

function getFiscalApiToken() {
  try { return (localStorage.getItem(RECEIPT_API_TOKEN_KEY) || "").trim(); } catch (_) { return ""; }
}

function autoFiscalToken(qrraw) {
  // Сервис просит token вида "0.N", где N — первое число, при котором
  // MD5(qrraw + "3" + N) содержит больше четырёх нулей (как в их веб-клиенте).
  const base = qrraw + "3";
  for (let i = 0; i < 10000; i++) {
    const h = md5Hex(base + i);
    let zeros = 0;
    for (let j = 0; j < h.length; j++) if (h.charCodeAt(j) === 48) zeros++;
    if (zeros > 4) return "0." + i;
  }
  return "0.0";
}

function readFiscalCache() {
  try {
    const obj = JSON.parse(localStorage.getItem(RECEIPT_QR_CACHE_KEY) || "{}");
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch (_) {
    return {};
  }
}

function saveFiscalCache(key, items) {
  try {
    const cache = readFiscalCache();
    cache[key] = { items, at: Date.now() };
    const keys = Object.keys(cache).sort((a, b) => (cache[b].at || 0) - (cache[a].at || 0));
    keys.slice(30).forEach(k => delete cache[k]);
    localStorage.setItem(RECEIPT_QR_CACHE_KEY, JSON.stringify(cache));
  } catch (_) {}
}

async function decryptFiscalPayload(buf) {
  if (!(window.crypto && window.crypto.subtle)) throw new Error("crypto unavailable");
  // Публичный ключ веб-клиента proverkacheka.com: SHA-256(crypto + localPassword).
  const keyBytes = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode("38s91f65nm"));
  const key = await window.crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const u8 = new Uint8Array(buf);
  if (u8.length <= 12) throw new Error("bad payload");
  const plain = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: u8.slice(u8.length - 12) },
    key,
    u8.slice(0, u8.length - 12)
  );
  return new TextDecoder().decode(plain);
}

async function requestFiscalCheck(qrraw, token) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const body = new URLSearchParams();
    body.append("qrraw", qrraw);
    body.append("qr", "3");
    body.append("status", "");
    body.append("token", token);
    const res = await fetch(FISCAL_API_URL, {
      method: "POST",
      body,
      credentials: "omit",
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const ct = res.headers.get("Content-Type") || "";
    const buf = await res.arrayBuffer();
    const text = ct.includes("+crypto")
      ? await decryptFiscalPayload(buf)
      : new TextDecoder().decode(buf);
    try {
      return JSON.parse(text);
    } catch (_) {
      return { code: 0, data: htmlToText(text) };
    }
  } finally {
    clearTimeout(timer);
  }
}

function itemsFromFiscalCheck(payload) {
  const data = payload && payload.data;
  const json = data && data.json;
  const rawItems = json && Array.isArray(json.items) ? json.items : [];
  const out = [];
  for (const it of rawItems) {
    if (!it) continue;
    const name = String(it.name || it.title || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) continue;
    const sum = Number(it.sum);
    const price = Number(it.price);
    const qty = Number(it.quantity);
    let value = NaN;
    if (Number.isFinite(sum) && sum > 0) value = sum / 100;
    else if (Number.isFinite(price) && price > 0) value = (price * (Number.isFinite(qty) && qty > 0 ? qty : 1)) / 100;
    value = round2(value);
    if (!(value > 0 && value < 10000000)) continue;
    out.push({ name, price: value });
  }
  return out;
}

function fiscalErrorMessage(payload) {
  const code = Number(payload && payload.code);
  const raw = payload && typeof payload.data === "string" ? payload.data.trim() : "";
  if (code === 401 || code === 403) return "Сервис проверки QR не принял API-токен.";
  if (code === 4) return "Сервис проверки QR попросил подождать несколько секунд.";
  if (code === 2 || code === 3 || code === 5) return "Лимит бесплатных проверок QR исчерпан — можно указать API-токен.";
  if (code === 0) return raw || "Чек не найден в базе.";
  return raw || "Не удалось проверить чек в базе.";
}

async function lookupFiscalCheck(qrraw) {
  const key = qrraw.replace(/\s+/g, "").toLowerCase();
  const cache = readFiscalCache();
  const hit = cache[key];
  if (hit && Array.isArray(hit.items) && hit.items.length) {
    const cached = hit.items
      .filter(it => it && typeof it.name === "string" && Number(it.price) > 0)
      .map(it => ({ name: it.name, price: round2(it.price) }));
    if (cached.length) return { items: cached };
  }
  const savedToken = getFiscalApiToken();
  let payload = savedToken
    ? await requestFiscalCheck(qrraw, savedToken)
    : await requestFiscalCheck(qrraw, autoFiscalToken(qrraw));
  const code = Number(payload && payload.code);
  if (savedToken && (code === 401 || code === 403)) {
    payload = await requestFiscalCheck(qrraw, autoFiscalToken(qrraw));
  }
  if (Number(payload && payload.code) !== 1) {
    return { items: [], message: fiscalErrorMessage(payload) };
  }
  const found = itemsFromFiscalCheck(payload);
  if (!found.length) return { items: [], message: "В чеке не нашлось товаров с ценами." };
  saveFiscalCache(key, found);
  return { items: found };
}

// Необязательный провайдер для фискальных чеков РФ. По умолчанию не активен:
// активен провайдер-заглушка "unavailable" (OCR + ручной ввод — основной путь).
registerReceiptProvider({
  id: "fiscalRu",
  title: "proverkacheka.com (РФ, неофициально)",
  isAvailable: () => true,
  verify: async qrraw => {
    try {
      const found = await lookupFiscalCheck(qrraw);
      if (found.items.length) {
        return { status: RECEIPT_VERIFY_STATUS.FOUND, items: found.items };
      }
      return { status: RECEIPT_VERIFY_STATUS.NOT_FOUND, message: found.message || "Чек не найден в базе.", items: [] };
    } catch (e) {
      return {
        status: RECEIPT_VERIFY_STATUS.ERROR,
        message: e && e.name === "AbortError"
          ? "Сервис проверки QR не ответил вовремя."
          : "Не удалось проверить QR в онлайн-базе.",
        items: []
      };
    }
  }
});

function stopQrCamera() {
  if (scanLoop) { cancelAnimationFrame(scanLoop); scanLoop = null; }
  if (videoStream) {
    try { videoStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    videoStream = null;
  }
  const video = document.getElementById("receipt-video");
  if (video) {
    try { video.pause(); } catch (_) {}
    try { video.srcObject = null; } catch (_) {}
  }
  const box = document.getElementById("receipt-cam");
  if (box) box.hidden = true;
  const camBtn = document.getElementById("receipt-qr-cam");
  if (camBtn) camBtn.textContent = "Сканировать QR-код камерой";
}

function scanVideoForQr(video, vw, vh, frameNo) {
  // Каждый третий кадр — весь кадр (QR может быть не в центре).
  if (frameNo % 3 === 2) {
    const full = qrFromRegion(video, 0, 0, vw, vh, 1280);
    if (full) return full;
  }
  // Основной режим — центральная область в высоком разрешении,
  // чтобы мелкие модули QR не «плыли» после уменьшения кадра.
  const cw = Math.round(vw * 0.72);
  const ch = Math.round(vh * 0.72);
  const sx = Math.round((vw - cw) / 2);
  const sy = Math.round((vh - ch) / 2);
  return qrFromRegion(video, sx, sy, cw, ch, 1400);
}

async function startQrCamera() {
  if (busy) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus("Камера недоступна в этом браузере.");
    return;
  }
  const box = document.getElementById("receipt-cam");
  const video = document.getElementById("receipt-video");
  if (!box || !video) return;
  try {
    await loadJsQR();
  } catch (e) {
    setStatus(e && e.message ? e.message : "Не удалось загрузить QR-модуль");
    return;
  }
  stopQrCamera();
  setStatus("Запрашиваем доступ к камере…");
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
  } catch (e) {
    setStatus("Не удалось открыть камеру: " + (e && e.message ? e.message : "нет доступа"));
    return;
  }
  void getQrDetector();
  try {
    const track = videoStream.getVideoTracks()[0];
    if (track && typeof track.getCapabilities === "function" && typeof track.applyConstraints === "function") {
      const caps = track.getCapabilities();
      if (caps && Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
        await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
      }
    }
  } catch (_) {}
  video.srcObject = videoStream;
  box.hidden = false;
  const camBtn = document.getElementById("receipt-qr-cam");
  if (camBtn) camBtn.textContent = "Остановить камеру";
  setStatus("Наведите камеру на QR-код чека…");
  try { await video.play(); } catch (_) {}

  let frameNo = 0;
  let lastScanAt = 0;
  let scanning = false;

  const finish = qrText => {
    if (!videoStream) return;
    let snapshot = "";
    try {
      const vwNow = video.videoWidth || 0;
      const vhNow = video.videoHeight || 0;
      if (vwNow && vhNow) {
        // Снимок кадра в полном разрешении — на случай распознавания текста.
        const snap = document.createElement("canvas");
        const fullW = Math.min(vwNow, 1800);
        const fullScale = fullW / vwNow;
        snap.width = fullW;
        snap.height = Math.max(1, Math.round(vhNow * fullScale));
        snap.getContext("2d").drawImage(video, 0, 0, snap.width, snap.height);
        snapshot = snap.toDataURL("image/jpeg", 0.9);
      }
    } catch (_) {}
    currentImage = snapshot;
    const img = document.getElementById("receipt-img");
    const prev = document.getElementById("receipt-prev");
    if (img && snapshot) img.src = snapshot;
    if (prev && snapshot) prev.hidden = false;
    stopQrCamera();
    scanReceipt(qrText);
  };

  const tryScan = async () => {
    const vw = video.videoWidth || 0;
    const vh = video.videoHeight || 0;
    if (!vw || !vh) return;
    // Нативный BarcodeDetector (Android Chrome / Edge) — быстро и точно.
    let text = await detectQrNative(video);
    if (!videoStream) return;
    if (!text) text = scanVideoForQr(video, vw, vh, frameNo++);
    if (text) finish(text);
  };

  const tick = () => {
    if (!videoStream) return;
    const now = performance.now();
    if (!scanning && now - lastScanAt >= 90) {
      lastScanAt = now;
      scanning = true;
      tryScan().catch(() => {}).finally(() => { scanning = false; });
    }
    scanLoop = requestAnimationFrame(tick);
  };
  scanLoop = requestAnimationFrame(tick);
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("Файл не выбран"));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Не удалось открыть изображение"));
      img.onload = () => {
        const maxSide = 1800;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ===== Разбор текста чека ===== */

const SKIP_LINE = /^(итог|итого|всего|сумма|к оплате|оплат|налич|сдач|получен|ндс|скидк|округл|фн(?![а-яё])|фд(?![а-яё])|фп(?![а-яё])|рн(?![а-яё])|ккт|кассир|касса|чек|офд|сайт|телефон|тел\.|дата|время|сно(?![а-яё])|приход|расход|возврат|терминал|эквайринг|банк(?![а-яё])|банковск|авторизац|место расчетов|пользовател|приложени|смен|документ|номер|счет|#|безналич|эл\.|предоплат|постоплат|наименован|товар(?![а-яё])|кол-во|количеств|цена(?![а-яё])|стоимост|наценк|налог|в т\.ч|включая ндс|артикул|штрих|подпись|спасибо|адрес|заказ|официант|гость|стол(?![а-яё])|ооо(?![а-яё])|зао(?![а-яё])|пао(?![а-яё])|ао(?![а-яё])|ип(?![а-яёa-z])|инн|кпп|фнс|карт(?:а|ы|ой)(?![а-яё])|банковск)/i;
const SERVICE_LINE = /(ООО|ИП\s|ИНН|КПП|ФНС|ОФД|КАССОВЫЙ ЧЕК|ЧЕК\s*№|САЙТ|ТЕЛЕФОН|СПАСИБО|ПРИХОД|РАСХОД)/i;
const TOTAL_START_RE = /^(?:итого|итог|всего|сумма|итого к оплате|всего к оплате|к оплате)(?![а-яёa-z])/i;
const TOTAL_NOT_FINAL_RE = /(ндс|позиц|товар|кол-во|количеств)/i;
const NUM = "\\d+(?:[\\s\\u00A0]\\d{3})*[.,]\\d{2}";
const CURRENCY_TAIL = "\\s*(?:₽|руб\\.?|byn)?";
const UNIT_RE = "(?:упак\\.?|бутыл\\.?|компл\\.?|пач\\.?|бут\\.?|пар[аы]?|шт\\.?|ед\\.?|уп\\.?|пэт|кг|гр?|мл|л|м)";
const QTY_PRICE_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(?:" + UNIT_RE + "\\s*)?[xхX×*]\\s*(" + NUM + ")(?:\\s*=\\s*(" + NUM + "))?" + CURRENCY_TAIL + "\\s*$", "i");
const PIECE_UNIT_RE = "(?:упак\\.?|бутыл\\.?|компл\\.?|пач\\.?|бут\\.?|пар[аы]?|шт\\.?|ед\\.?|уп\\.?|пэт)";
const QTY_PLAIN_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*" + PIECE_UNIT_RE + "\\s+(" + NUM + ")(?:\\s*=\\s*(" + NUM + "))?" + CURRENCY_TAIL + "\\s*$", "i");
const EQ_PRICE_RE = new RegExp("=\\s*(" + NUM + ")" + CURRENCY_TAIL + "\\s*$", "i");
const END_PRICE_RE = new RegExp("(" + NUM + ")" + CURRENCY_TAIL + "\\s*$", "i");
const NUM_RE = new RegExp(NUM, "gi");
const PURE_NUM_RE = /^[\d\s.,xхX×*=₽/\\-]+$/i;
const QTY_ONLY_RE = new RegExp("^(?:\\d+(?:[.,]\\d+)?\\s*)?(?:" + UNIT_RE + "\\s*)?[\\d\\s.,xхX×*=₽/\\\\-]*$", "i");
const TRAILING_QTY_RE = new RegExp("\\s+\\d+(?:[.,]\\d+)?\\s*(?:" + UNIT_RE + ")\\s*$", "i");

function hasName(s) {
  const t = String(s || "").trim();
  if (!t || QTY_ONLY_RE.test(t)) return false;
  return /[A-Za-zА-Яа-яЁё]/.test(t.replace(/[xхX×*]/g, ""));
}

function cleanName(raw) {
  let s = String(raw || "").replace(/[|_=*]+/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^\d{1,3}[.)]\s*/, "").replace(/^[-•·]\s*/, "");
  s = s.replace(/^\d{1,3}\s+(?=[A-Za-zА-Яа-яЁё])/, "");
  s = s.replace(TRAILING_QTY_RE, "");
  s = s.replace(/[=\s]+$/, "").replace(/\s+[xхX×]\s*$/i, "").trim();
  return s.slice(0, 80).trim();
}

export function parseReceiptText(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map(l => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let total = 0;
  let itemsOut = [];
  let pendingName = "";

  const pushItem = (name, price) => {
    name = cleanName(name);
    if (!name || !hasName(name)) return false;
    if (!(price > 0 && price < 10000000)) return false;
    itemsOut.push({ name, price: round2(price) });
    return true;
  };

  for (const line of lines) {
    if (TOTAL_START_RE.test(line) && !TOTAL_NOT_FINAL_RE.test(line)) {
      const nums = line.match(NUM_RE);
      if (nums && nums.length) {
        const v = toNum(nums[nums.length - 1]);
        if (v > 0) total = round2(v);
      }
      pendingName = "";
      continue;
    }

    if (SKIP_LINE.test(line) || SERVICE_LINE.test(line)) {
      pendingName = "";
      continue;
    }

    // Строка с количеством и ценой: «2 x 23.00 =46.00», «1 шт x 50.00 = 50.00» или «Колбаса 1.000 кг x 450.00».
    const qty = line.match(QTY_PRICE_RE);
    if (qty) {
      const prefix = cleanName(line.slice(0, qty.index));
      const name = hasName(prefix) ? prefix : pendingName;
      const count = toNum(qty[1]) || 1;
      const unit = toNum(qty[2]);
      const price = qty[3] != null ? toNum(qty[3]) : unit * count;
      if (hasName(name) && pushItem(name, price)) pendingName = "";
      continue;
    }

    // Строка без «x»: «2 шт 89.90 = 179.80», «Хлеб 1 шт 50.00».
    const qtyPlain = line.match(QTY_PLAIN_RE);
    if (qtyPlain) {
      const prefix = cleanName(line.slice(0, qtyPlain.index));
      const name = hasName(prefix) ? prefix : pendingName;
      const count = toNum(qtyPlain[1]) || 1;
      const unit = toNum(qtyPlain[2]);
      const price = qtyPlain[3] != null ? toNum(qtyPlain[3]) : unit * count;
      if (hasName(name) && pushItem(name, price)) pendingName = "";
      continue;
    }

    // Строка с итогом позиции: «=23.00».
    const eq = line.match(EQ_PRICE_RE);
    if (eq) {
      const prefix = cleanName(line.slice(0, eq.index));
      const price = toNum(eq[1]);
      if (hasName(prefix)) {
        if (pushItem(prefix, price)) pendingName = "";
      } else if (pendingName) {
        if (pushItem(pendingName, price)) pendingName = "";
      }
      continue;
    }

    // Цена в конце строки: «Колбаса 23,00» или отдельная строка «23,00».
    const end = line.match(END_PRICE_RE);
    if (end) {
      const prefix = cleanName(line.slice(0, end.index));
      const price = toNum(end[1]);
      if (hasName(prefix)) {
        if (pushItem(prefix, price)) pendingName = "";
      } else if (pendingName) {
        if (pushItem(pendingName, price)) pendingName = "";
      }
      continue;
    }

    // Числа, количество и единицы без названия не сбрасывают ожидание названия.
    if (PURE_NUM_RE.test(line) || QTY_ONLY_RE.test(line)) continue;

    if (hasName(line) && line.length >= 2 && line.length <= 90) {
      const candidate = cleanName(line);
      if (candidate && !/\d{2}[./]\d{2}[./]\d{2,4}/.test(line)) pendingName = candidate;
    }
  }

  itemsOut = itemsOut.slice(0, 120);
  if (!itemsOut.length && total > 0) {
    itemsOut.push({ name: "Покупка по чеку", price: round2(total) });
  }
  const sum = round2(itemsOut.reduce((acc, it) => acc + it.price, 0));
  return { items: itemsOut, total: round2(total || sum), sum };
}

/* ===== ID чека из QR (РФ фискальный + РБ через ByQrAdapter) ===== */

export function extractReceiptId(qrText, country) {
  const raw = String(qrText || "").trim();
  if (!raw) return null;
  const fiscal = parseFiscalQr(raw);
  if (fiscal) {
    let date = "";
    let time = "";
    const t = String(fiscal.t || "");
    if (/^\d{8}T\d{4}$/.test(t)) {
      date = isoFromParts(t.slice(6, 8), t.slice(4, 6), t.slice(0, 4));
      time = t.slice(9, 11) + ":" + t.slice(11, 13);
    }
    return {
      kind: "fiscal",
      fn: fiscal.fn,
      fd: fiscal.i,
      fp: fiscal.fp,
      fpd: fiscal.n,
      sum: round2(toNum(fiscal.s)),
      date,
      time,
      raw
    };
  }
  const parsed = parseQrByCountry(raw, country || "BY");
  if (parsed && (parsed.receiptId || parsed.receiptNumber || parsed.date || parsed.allowedUrl)) {
    return {
      kind: parsed.qrKind === "url" ? "link" : "by",
      id: parsed.receiptId || parsed.receiptNumber || parsed.allowedUrl || "",
      sum: parsed.total || 0,
      date: parsed.date || "",
      time: parsed.time || "",
      raw
    };
  }
  return { kind: "text", raw };
}

/* ===== Категории ===== */

function defaultCategoryId() {
  const type = document.getElementById("type") ? document.getElementById("type").value : "expense";
  const sel = document.getElementById("category");
  const current = sel ? sel.value : "";
  if (current && state.categories.some(c => c.id === current && c.type === type)) return current;
  const root = state.categories.find(c => c.type === type && !c.parentId) || state.categories.find(c => c.type === type);
  return root ? root.id : "";
}

function fillItemCatSelect(sel, selectedId) {
  const type = document.getElementById("type") ? document.getElementById("type").value : "expense";
  const cats = state.categories.filter(c => c.type === type && c.id !== (type === "expense" ? "income" : "expense"));
  const roots = cats.filter(c => !c.parentId);
  sel.innerHTML = "";
  const none = document.createElement("option");
  none.value = "";
  none.textContent = "Без раздела";
  sel.appendChild(none);
  roots.forEach(r => {
    const kids = cats.filter(c => c.parentId === r.id);
    const o = document.createElement("option");
    o.value = r.id;
    o.textContent = r.name;
    sel.appendChild(o);
    if (kids.length) {
      const og = document.createElement("optgroup");
      og.label = "▾ " + r.name;
      kids.forEach(k => {
        const ko = document.createElement("option");
        ko.value = k.id;
        ko.textContent = "↳ " + k.name;
        og.appendChild(ko);
      });
      sel.appendChild(og);
    }
  });
  if (selectedId && cats.some(c => c.id === selectedId)) sel.value = selectedId;
}

function categoryOf(id) {
  return state.categories.find(c => c.id === id) || null;
}

/* ===== UI ===== */

function setStatus(text) {
  const el = document.getElementById("receipt-status");
  if (el) el.textContent = text || "";
}

function showQrBlock(text) {
  const el = document.getElementById("receipt-qr");
  if (!el) return;
  el.innerHTML = "";
  if (!text) { el.hidden = true; return; }
  el.hidden = false;
  const row = document.createElement("div");
  row.appendChild(document.createTextNode("QR-код: "));
  const code = document.createElement("code");
  code.textContent = text.length > 240 ? text.slice(0, 240) + "…" : text;
  row.appendChild(code);
  el.appendChild(row);
  const links = document.createElement("div");
  links.className = "receipt-qr-links";
  if (/^https?:\/\//i.test(text.trim())) {
    const a = document.createElement("a");
    a.href = text.trim();
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Открыть ссылку из чека";
    links.appendChild(a);
  }
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "link-btn";
  copy.textContent = "Скопировать";
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "Скопировано";
      setTimeout(() => { copy.textContent = "Скопировать"; }, 1500);
    } catch (_) {}
  };
  links.appendChild(copy);
  el.appendChild(links);
}

function receiptIdText() {
  if (!receiptId) return "";
  if (receiptId.kind === "fiscal") {
    const parts = ["ФН " + receiptId.fn, "ФД " + receiptId.fd, "ФП " + receiptId.fp];
    if (receiptId.fpd && receiptId.fpd !== "1") parts.push("ФПД " + receiptId.fpd);
    return parts.join(" · ");
  }
  if (receiptId.kind === "link" || receiptId.kind === "by") return "ID " + receiptId.id;
  const raw = String(receiptId.raw || "").trim();
  return raw.length > 60 ? raw.slice(0, 60) + "…" : raw;
}

function showReceiptId(info) {
  const el = document.getElementById("receipt-id");
  if (!el) return;
  el.innerHTML = "";
  if (!info) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const label = document.createElement("span");
  label.textContent = "ID чека: ";
  const code = document.createElement("code");
  code.textContent = receiptIdText();
  el.appendChild(label);
  el.appendChild(code);
  const bits = [];
  if (info.sum > 0) bits.push("сумма " + money(info.sum));
  if (info.date) {
    const d = info.date.split("-").reverse().join(".");
    bits.push(d + (info.time ? " " + info.time : ""));
  }
  if (bits.length) {
    const sub = document.createElement("div");
    sub.className = "receipt-id-sub";
    sub.textContent = bits.join(" · ");
    el.appendChild(sub);
  }
}

function showResultMeta() {
  const shop = document.getElementById("receipt-shop");
  const date = document.getElementById("receipt-date");
  const unp = document.getElementById("receipt-unp");
  const number = document.getElementById("receipt-number");
  if (shop) shop.value = receiptMeta.shop || "";
  if (date) date.value = receiptMeta.date || "";
  if (unp) unp.value = receiptMeta.unp || "";
  if (number) number.value = receiptMeta.receiptNumber || "";
  const origin = document.getElementById("receipt-origin");
  const note = document.getElementById("receipt-confirm-note");
  const d = receiptDraft;
  if (origin) {
    if (d) {
      const srcLabel = d.source === "qr+ocr" ? "QR + OCR" : d.source === "qr" ? "QR" : d.source === "ocr" ? "OCR" : "вручную";
      const statusMap = {
        found: "чек найден в сервисе проверки",
        not_found: "чек не найден в сервисе проверки",
        unavailable: "онлайн-проверка недоступна",
        error: "ошибка проверки"
      };
      const v = d.verification || {};
      origin.textContent = "Источник: " + srcLabel + " · " + (statusMap[v.status] || "онлайн-проверка недоступна");
      origin.hidden = false;
    } else {
      origin.hidden = true;
    }
  }
  if (note) {
    if (d && d.needsConfirmation) {
      const parts = [];
      if (d.missing && d.missing.includes("amount")) parts.push("сумма");
      if (d.missing && d.missing.includes("date")) parts.push("дата");
      if (d.missing && d.missing.includes("items")) parts.push("позиции");
      if (Number(d.confidence) < 0.7) parts.push("низкая уверенность распознавания");
      note.textContent = "Проверьте поля перед сохранением" + (parts.length ? ": " + parts.join(", ") : "") + ".";
      note.hidden = false;
    } else {
      note.hidden = true;
    }
  }
}

function releaseImage() {
  const img = document.getElementById("receipt-img");
  const holder = { currentImage, objectUrl: "", image: img };
  releaseReceiptImage(holder);
  currentImage = holder.currentImage;
  if (img) img.removeAttribute("src");
  const prev = document.getElementById("receipt-prev");
  if (prev) prev.hidden = true;
}

function receiptBaseTime() {
  if (receiptMeta.date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(receiptMeta.date);
    if (m) {
      const now = new Date();
      const isToday = now.getFullYear() === Number(m[1]) && now.getMonth() + 1 === Number(m[2]) && now.getDate() === Number(m[3]);
      const d = isToday
        ? new Date(now.getTime())
        : new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
      const t = d.getTime();
      if (!isNaN(t) && t <= Date.now() + 86400000) return t;
    }
  }
  return Date.now();
}

function showStep(step) {
  const pick = document.getElementById("receipt-step-pick");
  const result = document.getElementById("receipt-step-result");
  if (pick) pick.hidden = step !== "pick";
  if (result) result.hidden = step !== "result";
}

function renderItems() {
  const list = document.getElementById("receipt-items");
  if (!list) return;
  list.innerHTML = "";
  if (!items.length) {
    const hint = document.createElement("div");
    hint.className = "receipt-empty";
    hint.textContent = "Позиции не найдены. Добавьте строку вручную или попробуйте другое фото.";
    list.appendChild(hint);
  }
  items.forEach((it, idx) => {
    const card = document.createElement("div");
    card.className = "receipt-item";

    const top = document.createElement("div");
    top.className = "receipt-item-top";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "receipt-item-check";
    cb.checked = it.checked !== false;
    cb.setAttribute("aria-label", "Учитывать позицию");
    cb.onchange = () => { it.checked = cb.checked; renderSections(); };

    const name = document.createElement("input");
    name.type = "text";
    name.className = "receipt-item-name";
    name.value = it.name;
    name.placeholder = "Название товара";
    name.maxLength = 80;
    name.oninput = () => { it.name = name.value; };

    const del = document.createElement("button");
    del.type = "button";
    del.className = "receipt-item-del";
    del.setAttribute("aria-label", "Удалить позицию");
    del.innerHTML = svgIcon("x", 14);
    del.onclick = () => {
      items.splice(idx, 1);
      renderItems();
      renderSections();
    };

    top.appendChild(cb);
    top.appendChild(name);
    top.appendChild(del);

    const bottom = document.createElement("div");
    bottom.className = "receipt-item-bottom";

    const cat = document.createElement("select");
    cat.className = "receipt-item-cat";
    cat.setAttribute("aria-label", "Раздел");
    fillItemCatSelect(cat, it.catId || defaultCategoryId());
    it.catId = cat.value;
    cat.onchange = () => { it.catId = cat.value; renderSections(); };

    const priceBox = document.createElement("div");
    priceBox.className = "receipt-item-price";
    const pInput = document.createElement("input");
    pInput.type = "number";
    pInput.step = "0.01";
    pInput.min = "0";
    pInput.inputMode = "decimal";
    pInput.value = Number(it.price) ? String(round2(it.price)) : "";
    pInput.setAttribute("aria-label", "Цена");
    pInput.oninput = () => {
      it.price = round2(parseFloat(String(pInput.value).replace(",", ".")) || 0);
      renderSections();
    };
    const cur = document.createElement("span");
    cur.textContent = state.currency;
    priceBox.appendChild(pInput);
    priceBox.appendChild(cur);

    bottom.appendChild(cat);
    bottom.appendChild(priceBox);

    card.appendChild(top);
    card.appendChild(bottom);
    list.appendChild(card);
  });
}

function renderSections() {
  const sectionsEl = document.getElementById("receipt-sections");
  const totalEl = document.getElementById("receipt-total");
  if (!sectionsEl) return;
  sectionsEl.innerHTML = "";
  const groups = new Map();
  let total = 0;
  items.forEach(it => {
    if (it.checked === false) return;
    const price = round2(it.price);
    if (price <= 0) return;
    total += price;
    const key = it.catId || "";
    const g = groups.get(key) || { cat: categoryOf(key), sum: 0, count: 0 };
    g.sum += price;
    g.count++;
    groups.set(key, g);
  });
  const totalName = document.createElement("div");
  totalName.className = "receipt-total-row";
  const tLabel = document.createElement("span");
  tLabel.textContent = "Итого к добавлению";
  const tVal = document.createElement("b");
  tVal.textContent = money(total);
  totalName.appendChild(tLabel);
  totalName.appendChild(tVal);
  sectionsEl.appendChild(totalName);
  if (totalEl) totalEl.textContent = money(total);
  groups.forEach(g => {
    const row = document.createElement("div");
    row.className = "receipt-section";
    const left = document.createElement("span");
    left.className = "receipt-section-name";
    if (g.cat && g.cat.color) {
      const dot = document.createElement("i");
      dot.style.background = g.cat.color;
      left.appendChild(dot);
    }
    left.appendChild(document.createTextNode((g.cat ? g.cat.name : "Без раздела") + " · " + g.count + " поз."));
    const sum = document.createElement("b");
    sum.textContent = money(g.sum);
    row.appendChild(left);
    row.appendChild(sum);
    sectionsEl.appendChild(row);
  });
}

function openOverlay() {
  const ov = document.getElementById("receipt-overlay");
  if (!ov) return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  if (typeof window.hydrateIcons === "function") window.hydrateIcons(ov);
}

function closeOverlay() {
  stopQrCamera();
  releaseImage();
  const ov = document.getElementById("receipt-overlay");
  if (ov) ov.style.display = "none";
  if (document.body.classList.contains("sheet-open")) document.body.classList.remove("sheet-open");
}

function resetPick() {
  releaseImage();
  items = [];
  receiptMeta = { date: "", shop: "", total: 0, unp: "", receiptNumber: "" };
  receiptId = null;
  receiptDraft = null;
  duplicateReceipt = false;
  const input = document.getElementById("receipt-file");
  if (input) input.value = "";
  stopQrCamera();
  const scan = document.getElementById("receipt-scan");
  if (scan) scan.disabled = true;
  showQrBlock("");
  showReceiptId(null);
  showResultMeta();
  setStatus("");
  showStep("pick");
}

async function onFilePicked() {
  const input = document.getElementById("receipt-file");
  const file = input && input.files ? input.files[0] : null;
  if (!file) return;
  const scan = document.getElementById("receipt-scan");
  try {
    releaseImage();
    items = [];
    receiptMeta = { date: "", shop: "", total: 0, unp: "", receiptNumber: "" };
    receiptId = null;
    receiptDraft = null;
    duplicateReceipt = false;
    if (scan) scan.disabled = true;
    showStep("pick");
    showQrBlock("");
    showReceiptId(null);
    setStatus("Готовим фото…");
    currentImage = await compressImage(file);
    const img = document.getElementById("receipt-img");
    const prev = document.getElementById("receipt-prev");
    if (img) img.src = currentImage;
    if (prev) prev.hidden = false;
    if (scan) scan.disabled = false;
    setStatus("");
  } catch (e) {
    if (scan) scan.disabled = true;
    setStatus(e && e.message ? e.message : "Не удалось открыть фото");
  }
}

async function scanReceipt(preQr) {
  if (busy || !currentImage) return;
  busy = true;
  stopQrCamera();
  const scanBtn = document.getElementById("receipt-scan");
  if (scanBtn) scanBtn.disabled = true;
  const byScanner = isFeatureEnabled("byReceiptScanner");
  try {
    let qrRaw = typeof preQr === "string" ? preQr.trim() : "";
    let qrProblem = "";
    let qrDraft = null;
    let verification = null;
    let qrItems = [];

    // 1. QR-код: jsQR / BarcodeDetector.
    if (!qrRaw) {
      setStatus("Ищем QR-код на фото…");
      try {
        qrRaw = String(await decodeQr(currentImage) || "").trim();
      } catch (_) { qrRaw = ""; }
    }
    if (qrRaw) {
      showQrBlock(qrRaw);
      const idInfo = extractReceiptId(qrRaw, "BY");
      receiptId = idInfo;
      if (byScanner) {
        const parsedBy = parseQrByCountry(qrRaw, "BY");
        qrDraft = { ...parsedBy, qrRaw, items: [] };
        if (parsedBy.receiptId || parsedBy.receiptNumber || parsedBy.date || parsedBy.total > 0) {
          receiptId = {
            kind: "by",
            id: parsedBy.receiptId || parsedBy.receiptNumber || "",
            sum: parsedBy.total || 0,
            date: parsedBy.date || "",
            time: parsedBy.time || "",
            raw: qrRaw
          };
        }
      } else {
        qrDraft = {
          country: "RU",
          source: "qr",
          qrRaw,
          receiptId: idInfo && idInfo.kind === "fiscal" ? [idInfo.fn, idInfo.fd, idInfo.fp].join("-") : "",
          date: idInfo && idInfo.date ? idInfo.date : "",
          time: idInfo && idInfo.time ? idInfo.time : "",
          total: idInfo && idInfo.sum > 0 ? idInfo.sum : 0,
          currency: state.currency,
          merchant: "",
          unp: "",
          receiptNumber: "",
          items: [],
          confidence: 0.6
        };
      }
      showReceiptId(receiptId);
      setStatus("QR-код найден, разбираем данные…");
      if (/^https?:\/\//i.test(qrRaw)) {
        try { qrItems = await fetchItemsByQrUrl(qrRaw); } catch (_) { qrItems = []; }
      }
      if (!qrItems.length) qrItems = decodeQrPayload(qrRaw);
      if (!qrItems.length) {
        const direct = parseReceiptText(qrRaw);
        qrItems = direct.items.filter(it => it.name !== "Покупка по чеку");
      }
      if (!qrItems.length && parseFiscalQr(qrRaw)) {
        if (!byScanner) {
          // Старый сценарий РФ без изменений.
          setStatus("Проверяем фискальный чек в базе…");
          try {
            const found = await lookupFiscalCheck(qrRaw);
            if (found.items.length) qrItems = found.items;
            else qrProblem = found.message || "Чек не найден в базе.";
          } catch (e) {
            qrProblem = e && e.name === "AbortError"
              ? "Сервис проверки QR не ответил вовремя."
              : "Не удалось проверить QR в онлайн-базе.";
          }
        } else {
          setStatus("Проверяем чек по ID…");
          verification = await verifyReceipt(qrDraft);
          if (verification.status === RECEIPT_VERIFY_STATUS.FOUND && verification.items.length) {
            qrItems = verification.items;
          } else if (verification.status === RECEIPT_VERIFY_STATUS.NOT_FOUND || verification.status === RECEIPT_VERIFY_STATUS.ERROR) {
            qrProblem = verification.message || "Чек не найден в базе.";
          }
        }
      }
      if (!verification && byScanner) {
        verification = await verifyReceipt(qrDraft || { qrRaw });
      }
      if (qrItems.length) qrDraft.items = qrItems;
    }

    // 2. OCR на устройстве — основной механизм для РБ.
    let ocrDraft = null;
    if (byScanner) {
      const needOcr = !qrDraft || !qrDraft.items.length || !qrDraft.date || !qrDraft.total;
      if (needOcr) {
        setStatus(qrRaw
          ? (qrProblem ? qrProblem + " " : "") + "Распознаём текст на фото…"
          : "Загружаем распознавание…");
        try {
          const ocr = await recognizeByOcr(currentImage, {
            country: "BY",
            onProgress: p => {
              if (!qrDraft || !qrDraft.items.length) setStatus("Распознаём чек… " + Math.round((p || 0) * 100) + "%");
            }
          });
          const parsedOcr = parseReceiptText(ocr.text || "");
          ocrDraft = { ...ocr, items: parsedOcr.items };
        } catch (e) {
          if (!qrDraft || !qrDraft.items.length) throw e;
        }
      }
    } else if (!qrItems.length) {
      // Старый сценарий OCR без РБ-слоя.
      setStatus(qrRaw ? (qrProblem ? qrProblem + " " : "") + "Распознаём текст на фото…" : "Загружаем распознавание…");
      const T = await loadTesseract();
      const worker = await T.createWorker("rus+eng", 1, {
        logger: m => {
          if (m && m.status === "recognizing text") setStatus("Распознаём чек… " + Math.round((m.progress || 0) * 100) + "%");
        }
      });
      try {
        setStatus("Распознаём чек…");
        const { data } = await worker.recognize(currentImage);
        const text = data && data.text ? data.text : "";
        const parsedOcr = parseReceiptText(text);
        const meta = extractReceiptMeta(text, parsedOcr);
        const conf = Number(data && data.confidence);
        ocrDraft = {
          country: "RU",
          source: "ocr",
          date: meta.date,
          merchant: meta.shop,
          total: meta.total,
          currency: state.currency,
          items: parsedOcr.items,
          text,
          confidence: Number.isFinite(conf) ? conf / 100 : 0.5
        };
      } finally {
        try { await worker.terminate(); } catch (_) {}
      }
    }

    // 3. Сводим QR, OCR и проверку в один черновик.
    receiptDraft = mergeAndNormalize(qrDraft, ocrDraft, verification);
    const d = receiptDraft;
    receiptMeta = {
      date: d.date || "",
      shop: d.merchant || "",
      total: d.total || 0,
      unp: d.unp || "",
      receiptNumber: d.receiptNumber || ""
    };
    duplicateReceipt = !!d.qrRawHash && isDuplicateReceipt(d.qrRawHash);
    const defaultCat = defaultCategoryId();
    items = (d.items || []).map(it => ({ name: it.name, price: it.price, catId: defaultCat, checked: true }));
    showStep("result");
    showResultMeta();
    renderItems();
    renderSections();
    if (!items.length) {
      setStatus((qrProblem ? qrProblem + " " : (qrRaw ? "" : "QR-код не найден. ")) + (byScanner
        ? "Позиции не найдены — добавьте их вручную."
        : "Позиции не распознаны. Попробуйте сфотографировать чек ближе и ровнее."));
    } else {
      setStatus("");
    }
  } catch (e) {
    setStatus("Ошибка распознавания: " + (e && e.message ? e.message : "неизвестная ошибка"));
  } finally {
    busy = false;
    if (scanBtn) scanBtn.disabled = !currentImage;
  }
}

function addEmptyItem() {
  items.push({ name: "", price: 0, catId: defaultCategoryId(), checked: true });
  renderItems();
  renderSections();
  const inputs = document.querySelectorAll("#receipt-items .receipt-item-name");
  if (inputs.length) inputs[inputs.length - 1].focus();
}

async function saveReceipt() {
  if (!state.currentUser) return;
  const account = document.getElementById("account") ? document.getElementById("account").value : "card";
  const type = document.getElementById("type") ? document.getElementById("type").value : "expense";
  const currency = (document.getElementById("op-currency") && document.getElementById("op-currency").value) || state.currency;
  const groups = new Map();
  items.forEach(it => {
    if (it.checked === false) return;
    const price = round2(it.price);
    if (!it.name || !it.name.trim() || price <= 0) return;
    const key = it.catId || "";
    const g = groups.get(key) || { cat: categoryOf(key), total: 0, names: [], items: [] };
    g.total = round2(g.total + price);
    g.names.push(it.name.trim());
    g.items.push({ name: it.name.trim(), price: price });
    groups.set(key, g);
  });
  if (!groups.size) {
    alert("Укажите название и цену хотя бы одной позиции.");
    return;
  }
  if (duplicateReceipt) {
    if (!window.confirm("Этот чек уже сохранялся в операциях. Сохранить ещё раз?")) return;
  }
  const saveBtn = document.getElementById("receipt-save");
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Сохраняем…"; }
  try {
    let idx = 0;
    let count = 0;
    let total = 0;
    const baseTime = receiptBaseTime();
    const idText = receiptIdText();
    const metaData = buildReceiptMeta(receiptDraft || {
      source: "manual",
      qrRawHash: "",
      verification: { status: RECEIPT_VERIFY_STATUS.UNAVAILABLE },
      confidence: 1,
      merchant: receiptMeta.shop || "",
      unp: receiptMeta.unp || "",
      receiptId: idText,
      receiptNumber: receiptMeta.receiptNumber || "",
      date: receiptMeta.date || "",
      total: receiptMeta.total || 0,
      currency
    });
    const prefix = "Чек" + (receiptMeta.shop ? " · " + receiptMeta.shop : "") + ": ";
    for (const g of groups.values()) {
      const cat = g.cat;
      const noteItems = g.items.map(x => x.name + " — " + x.price.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + currency);
      const noteText = prefix + noteItems.join(", ");
      await addDoc(getCol(), {
        account, type, amount: g.total, currency,
        note: noteText.length > 500 ? noteText.slice(0, 499) + "…" : noteText,
        createdAt: baseTime + idx++,
        category: cat ? cat.name : "Другое",
        categoryId: cat ? cat.id : null,
        categoryIcon: cat ? cat.icon : "package",
        categoryColor: cat ? cat.color : "#64748b",
        receiptItems: g.items,
        receiptId: idText,
        receiptShop: receiptMeta.shop || "",
        receiptDate: receiptMeta.date || "",
        receiptMeta: metaData
      });
      count++;
      total = round2(total + g.total);
    }
    if (receiptDraft && receiptDraft.qrRawHash) rememberReceiptHash(receiptDraft.qrRawHash);
    duplicateReceipt = false;
    closeOverlay();
    resetPick();
    alert("Добавлено операций: " + count + " на сумму " + money(total) + ".");
  } catch (e) {
    alert("Ошибка сохранения: " + e.message);
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "Сохранить операцию"; }
  }
}

/* ===== Обработчики ===== */

function initReceipt() {
  const openBtn = document.getElementById("receipt-open");
  if (!openBtn) return;
  openBtn.onclick = () => { resetPick(); openOverlay(); };

  const closeBtn = document.getElementById("receipt-close");
  if (closeBtn) closeBtn.onclick = closeOverlay;

  const ov = document.getElementById("receipt-overlay");
  if (ov) ov.onclick = e => { if (e.target.id === "receipt-overlay") closeOverlay(); };

  const input = document.getElementById("receipt-file");
  if (input) input.addEventListener("change", onFilePicked);

  const scanBtn = document.getElementById("receipt-scan");
  if (scanBtn) scanBtn.onclick = scanReceipt;

  const camBtn = document.getElementById("receipt-qr-cam");
  if (camBtn) camBtn.onclick = () => {
    if (videoStream) {
      stopQrCamera();
      setStatus("");
    } else {
      startQrCamera();
    }
  };

  const rescanBtn = document.getElementById("receipt-rescan");
  if (rescanBtn) rescanBtn.onclick = resetPick;

  const addLineBtn = document.getElementById("receipt-add-line");
  if (addLineBtn) addLineBtn.onclick = addEmptyItem;

  const saveBtn = document.getElementById("receipt-save");
  if (saveBtn) saveBtn.onclick = saveReceipt;

  const shopInp = document.getElementById("receipt-shop");
  if (shopInp) shopInp.oninput = () => { receiptMeta.shop = shopInp.value.trim(); };
  const dateInp = document.getElementById("receipt-date");
  if (dateInp) dateInp.oninput = () => { receiptMeta.date = dateInp.value; };
  const unpInp = document.getElementById("receipt-unp");
  if (unpInp) unpInp.oninput = () => { receiptMeta.unp = unpInp.value.replace(/\D/g, "").slice(0, 9); };
  const numInp = document.getElementById("receipt-number");
  if (numInp) numInp.oninput = () => { receiptMeta.receiptNumber = numInp.value.trim(); };

  const editBtn = document.getElementById("receipt-edit");
  if (editBtn) editBtn.onclick = () => {
    if (!items.length) addEmptyItem();
    const metaEl = document.getElementById("receipt-meta");
    if (metaEl && metaEl.scrollIntoView) metaEl.scrollIntoView({ block: "start", behavior: "smooth" });
    const shopEl = document.getElementById("receipt-shop");
    if (shopEl && !shopEl.value) { shopEl.focus(); return; }
    const first = document.querySelector("#receipt-items .receipt-item-name");
    if (first) first.focus();
  };

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && ov && ov.style.display === "flex") closeOverlay();
  });
}

initReceipt();
