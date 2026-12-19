/**
 * MyCashᵖʳᵒ: services/receiptScanner — сервис сканирования чека.
 *
 * Слои:
 *   decodeQr(image)                     → строка QR или null
 *   parseQrByCountry(rawQr, country)    → ReceiptDraft по правилам страны
 *   verifyReceipt(draft)                → ReceiptVerificationResult (через провайдера)
 *   recognizeByOcr(image)               → ReceiptDraft из OCR (Tesseract.js, на устройстве)
 *   mergeAndNormalize(qr, ocr, verify)  → итоговый ReceiptDraft
 *
 * Сырое фото никуда не отправляется и не сохраняется. Сырой QR хранится только
 * в памяти черновика (draft.qrRaw) и в сохранённую операцию не попадает.
 */
import {
  parseQrByCountry,
  hashQrRaw,
  ByQrAdapter,
  isAllowedQrHost,
  BY_ALLOWED_HOSTS
} from "./receiptQrAdapter.js";
import {
  parseOcrReceiptText,
  preprocessReceiptImage,
  round2
} from "./receiptOcr.js";
import {
  verifyReceiptQr,
  getReceiptProvider,
  RECEIPT_VERIFY_STATUS
} from "./receiptProvider.js";

export { parseQrByCountry, hashQrRaw, ByQrAdapter, isAllowedQrHost, BY_ALLOWED_HOSTS };

const JSQR_SRC = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
const TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js";

let jsqrLoading = null;
let tesseractLoading = null;
let qrDetectorPromise = null;

function loadJsQR() {
  if (typeof window !== "undefined" && window.jsQR) return Promise.resolve(window.jsQR);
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

function loadTesseract() {
  if (typeof window !== "undefined" && window.Tesseract) return Promise.resolve(window.Tesseract);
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
        if (typeof window === "undefined" || typeof window.BarcodeDetector !== "function") return null;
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
    const w = canvas.width;
    const h = canvas.height;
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
  const text = scanQrCanvas(canvas);
  releaseCanvas(canvas);
  return text;
}

function releaseCanvas(canvas) {
  if (!canvas || typeof canvas !== "object") return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch (_) {}
}

/**
 * Декодирует QR из изображения: dataURL/objectURL, HTMLImageElement,
 * canvas или video. Возвращает строку или null.
 */
export async function decodeQr(image) {
  if (!image) return null;
  let source = image;
  let iw = 0;
  let ih = 0;
  try {
    if (typeof image === "string") {
      const img = new Image();
      const ok = await new Promise(resolve => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = image;
      });
      if (!ok) return null;
      source = img;
      iw = img.naturalWidth || img.width || 0;
      ih = img.naturalHeight || img.height || 0;
    } else {
      iw = image.naturalWidth || image.videoWidth || image.width || 0;
      ih = image.naturalHeight || image.videoHeight || image.height || 0;
    }
    if (!iw || !ih) return null;
    const native = await detectQrNative(source);
    if (native) return native;
    try {
      await loadJsQR();
    } catch (_) {
      return null;
    }
    const maxSide = Math.max(iw, ih);
    for (const k of [0.5, 1, 0.7]) {
      const text = qrFromRegion(source, 0, 0, iw, ih, maxSide * k);
      if (text) return text;
    }
    for (const grid of [2, 3]) {
      const tw = iw / grid;
      const th = ih / grid;
      const stepX = tw * 0.88;
      const stepY = th * 0.88;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const sx = Math.max(0, Math.min(iw - tw, gx * stepX));
          const sy = Math.max(0, Math.min(ih - th, gy * stepY));
          const text = qrFromRegion(source, sx, sy, tw, th, 1200);
          if (text) return text;
        }
      }
    }
  } catch (_) {}
  return null;
}

/** Проверка чека через активного провайдера. */
export async function verifyReceipt(draft) {
  const checkedAt = Date.now();
  const provider = getReceiptProvider();
  const providerId = provider && provider.id ? provider.id : "unavailable";
  if (!draft || !draft.qrRaw) {
    return {
      status: RECEIPT_VERIFY_STATUS.UNAVAILABLE,
      providerId,
      message: "QR-код не распознан — онлайн-проверка недоступна.",
      items: [],
      meta: null,
      checkedAt
    };
  }
  const res = await verifyReceiptQr(draft.qrRaw);
  return {
    status: res.status || RECEIPT_VERIFY_STATUS.ERROR,
    providerId,
    message: res.message || "",
    items: res.items || [],
    meta: res.meta || null,
    checkedAt
  };
}

/**
 * OCR на устройстве: предобработка изображения + Tesseract.js.
 * Возвращает ReceiptDraft. Текст чека остаётся в памяти (draft.text).
 */
export async function recognizeByOcr(image, opts = {}) {
  let canvas = null;
  try {
    canvas = await preprocessReceiptImage(image, opts.preprocess || {});
  } catch (_) {
    canvas = null;
  }
  const input = canvas || image;
  const T = await loadTesseract();
  let worker = null;
  try {
    worker = await T.createWorker(opts.lang || "rus+eng", 1, {
      logger: m => {
        if (opts.onProgress && m && m.status === "recognizing text") {
          opts.onProgress(m.progress || 0);
        }
      }
    });
    const { data } = await worker.recognize(input);
    const text = data && data.text ? data.text : "";
    const parsed = parseOcrReceiptText(text, { country: opts.country || "BY" });
    const conf = Number(data && data.confidence);
    const confidence = Number.isFinite(conf) ? Math.max(0, Math.min(1, conf / 100)) : 0.5;
    return {
      country: String(opts.country || "BY").toUpperCase(),
      source: "ocr",
      qrRawHash: "",
      qrKind: "",
      receiptId: "",
      receiptNumber: parsed.receiptNumber,
      date: parsed.date,
      time: parsed.time,
      total: parsed.total,
      currency: parsed.currency,
      merchant: parsed.merchant,
      unp: parsed.unp,
      items: [],
      text,
      confidence
    };
  } finally {
    if (worker) {
      try { await worker.terminate(); } catch (_) {}
    }
    if (canvas) releaseCanvas(canvas);
  }
}

function firstValue(...vals) {
  for (const v of vals) {
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "number" && !v) continue;
    return v;
  }
  return "";
}

/**
 * Сводит черновики QR и OCR и результат проверки в один ReceiptDraft.
 * Приоритет у данных QR; OCR дополняет пустые поля. Если данных мало
 * или уверенность низкая — needsConfirmation = true.
 */
export function mergeAndNormalize(qrDraft, ocrDraft, verification) {
  const qr = qrDraft && typeof qrDraft === "object" ? qrDraft : null;
  const ocr = ocrDraft && typeof ocrDraft === "object" ? ocrDraft : null;
  const qrItems = qr && Array.isArray(qr.items) ? qr.items : [];
  const ocrItems = ocr && Array.isArray(ocr.items) ? ocr.items : [];
  const rawItems = qrItems.length ? qrItems : ocrItems;
  const items = rawItems
    .filter(it => it && typeof it.name === "string" && it.name.trim() && Number(it.price) > 0)
    .map(it => ({ name: it.name.trim().slice(0, 80), price: round2(it.price), ...(it.catId ? { catId: it.catId } : {}) }));
  const itemsSum = round2(items.reduce((acc, it) => acc + it.price, 0));
  const qrHasData = !!(qr && (qr.receiptId || qr.date || qr.total > 0 || qrItems.length || qr.allowedUrl || qr.qrRaw));
  const total = round2(Number(firstValue(qr && qr.total, ocr && ocr.total, 0)) || 0) || itemsSum;
  const date = String(firstValue(qr && qr.date, ocr && ocr.date, ""));
  const time = String(firstValue(qr && qr.time, ocr && ocr.time, ""));
  const currency = String(firstValue(qr && qr.currency, ocr && ocr.currency, "BYN"));
  const merchant = String(firstValue(ocr && ocr.merchant, qr && qr.merchant, ""));
  const unp = String(firstValue(qr && qr.unp, ocr && ocr.unp, ""));
  const receiptId = String(firstValue(qr && qr.receiptId, qr && qr.receiptNumber, ""));
  const receiptNumber = String(firstValue(qr && qr.receiptNumber, ocr && ocr.receiptNumber, ""));
  const confidence = Math.max(0, Math.min(1, Math.max(Number(qr && qr.confidence) || 0, Number(ocr && ocr.confidence) || 0)));
  const sources = [];
  if (qrHasData) sources.push("qr");
  if (ocr) sources.push("ocr");
  if (!sources.length) sources.push("manual");
  const source = qrHasData && ocr ? "qr+ocr" : qrHasData ? "qr" : ocr ? "ocr" : "manual";
  const ver = verification && typeof verification === "object" ? verification : null;
  const verificationResult = {
    status: ver && ver.status ? ver.status : RECEIPT_VERIFY_STATUS.UNAVAILABLE,
    providerId: ver && ver.providerId ? ver.providerId : "unavailable",
    message: ver && ver.message ? ver.message : "",
    checkedAt: ver && ver.checkedAt ? ver.checkedAt : 0
  };
  const warnings = [];
  const missing = [];
  if (!(total > 0)) missing.push("amount");
  if (!date) missing.push("date");
  if (!items.length) missing.push("items");
  const lowConfidence = !ocr || confidence < 0.7;
  if (lowConfidence && !(qr && qr.receiptId && !qrItems.length)) warnings.push("low-confidence");
  if (qr && qr.unparsed) warnings.push("qr-format-unparsed");
  const needsConfirmation = missing.length > 0 || confidence < 0.7 || !ocr || (qr && qr.unparsed && !items.length);
  return {
    country: String(firstValue(qr && qr.country, ocr && ocr.country, "BY")),
    source,
    sources,
    qrRawHash: String(firstValue(qr && qr.qrRawHash, "")),
    qrKind: String(firstValue(qr && qr.qrKind, "")),
    allowedUrl: String(firstValue(qr && qr.allowedUrl, "")),
    receiptId,
    receiptNumber,
    date,
    time,
    currency,
    total,
    merchant,
    unp,
    items,
    confidence,
    needsConfirmation,
    missing,
    warnings,
    verification: verificationResult
  };
}

/* ===== Дубликаты и метаданные сохранённой операции ===== */

const SAVED_HASHES_KEY = "receiptSavedHashesV1";
const MAX_SAVED_HASHES = 60;

function getStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (_) {}
  return null;
}

function readSavedHashes(storage) {
  const st = getStorage(storage);
  if (!st) return [];
  try {
    const arr = JSON.parse(st.getItem(SAVED_HASHES_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

export function isDuplicateReceipt(hash, storage) {
  const h = String(hash || "");
  if (!h) return false;
  return readSavedHashes(storage).includes(h);
}

export function rememberReceiptHash(hash, storage) {
  const h = String(hash || "");
  if (!h) return false;
  const st = getStorage(storage);
  if (!st) return false;
  const arr = readSavedHashes(st).filter(x => x !== h);
  arr.unshift(h);
  try {
    st.setItem(SAVED_HASHES_KEY, JSON.stringify(arr.slice(0, MAX_SAVED_HASHES)));
    return true;
  } catch (_) {
    return false;
  }
}

/** Только текстовые метаданные чека. Фото, сырой QR и текст чека не сохраняются. */
export function buildReceiptMeta(draft) {
  const d = draft && typeof draft === "object" ? draft : {};
  const v = d.verification && typeof d.verification === "object" ? d.verification : {};
  return {
    source: d.source || "manual",
    qrRawHash: d.qrRawHash || "",
    verificationStatus: v.status || RECEIPT_VERIFY_STATUS.UNAVAILABLE,
    confidence: Number(d.confidence) || 0,
    merchant: d.merchant || "",
    unp: d.unp || "",
    receiptId: d.receiptId || "",
    receiptNumber: d.receiptNumber || "",
    date: d.date || "",
    total: Number(d.total) || 0,
    currency: d.currency || ""
  };
}

/** Освобождает изображение чека: отзывает object URL, чистит ссылки. */
export function releaseReceiptImage(holder) {
  if (!holder || typeof holder !== "object") return holder;
  const url = holder.objectUrl || "";
  if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    try { URL.revokeObjectURL(url); } catch (_) {}
  }
  if (holder.image && typeof holder.image === "object") {
    try { holder.image.src = ""; } catch (_) {}
  }
  holder.currentImage = "";
  holder.objectUrl = "";
  holder.image = null;
  return holder;
}
