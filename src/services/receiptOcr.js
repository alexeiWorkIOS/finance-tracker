/**
 * MyCashᵖʳᵒ: services/receiptOcr — разбор OCR-текста чека и предобработка изображения.
 * Работает только на устройстве. Изображение и текст чека никуда не отправляются.
 */

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function toNum(s) {
  return parseFloat(String(s || "").replace(/[\s\u00A0]/g, "").replace(",", "."));
}

/* ===== Дата и время ===== */

export function isoFromParts(day, month, year) {
  let y = Number(year);
  if (y < 100) y += 2000;
  const d = Number(day);
  const m = Number(month);
  if (!(y >= 2000 && y <= 2099) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return "";
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return "";
  return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}

export function extractDateFromText(text) {
  const s = String(text || "");
  let m = s.match(/\b(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\b/);
  if (m) return isoFromParts(m[3], m[2], m[1]);
  m = s.match(/\b(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2}|\d{4})\b/);
  if (m) return isoFromParts(m[1], m[2], m[3]);
  return "";
}

export function extractTimeFromText(text) {
  const m = String(text || "").match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!m) return "";
  return String(m[1]).padStart(2, "0") + ":" + m[2];
}

/* ===== Продавец, УНП, номер чека, валюта, итог ===== */

const SHOP_SKIP_RE = /(кассовый\s*чек|чек\s*№|итог|итого|всего|сумма|к\s*оплате|ндс|\bфн\b|\bфд\b|\bфп\b|инн|кпп|офд|ккт|кассир|касса|телефон|тел\.|сайт|адрес|место\s*расчетов|спасибо|приход|расход|смена|документ|номер|заказ|стол\b|официант|гость|счет\s*№|безналич|наличн|предоплат|постоплат|приложени|унп)/i;

export function extractShopFromText(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map(l => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 8)) {
    if (line.length < 2 || line.length > 70) continue;
    if (SHOP_SKIP_RE.test(line)) continue;
    if (/\d{2}[.\-/]\d{2}[.\-/]\d{2,4}/.test(line)) continue;
    const compact = line.replace(/\s/g, "");
    const letters = (compact.match(/[A-Za-zА-Яа-яЁё]/g) || []).length;
    if (letters < 3 || letters < compact.length * 0.4) continue;
    return line.replace(/[|_=*]+/g, " ").replace(/\s+/g, " ").replace(/^[-•·]\s*/, "").trim().slice(0, 80);
  }
  return "";
}

export function extractUnpFromText(text) {
  const s = String(text || "");
  const m = s.match(/(?:УНП|УHП|YHП|YNN|UNP)\s*[№#:]?\s*(\d{9})\b/i);
  if (m) return m[1];
  const m2 = s.match(/\b(\d{9})\b/);
  if (m2) {
    // 9 цифр рядом со словом УНП в той же строке.
    const line = s.split(/\r?\n/).find(l => l.includes(m2[1]));
    if (line && /(?:УНП|УHП|YHП|YNN|UNP)/i.test(line)) return m2[1];
  }
  return "";
}

export function extractReceiptNumberFromText(text) {
  const s = String(text || "");
  let m = s.match(/(?:номер\s+чека|чек\s*[№#]|документ\s*[№#]|№\s*чека)\s*[:№#]?\s*([A-Za-zА-Яа-я0-9-]{2,24})/i);
  if (m) return m[1];
  m = s.match(/(?:ФД|ФПД)\s*[:№#]?\s*(\d{2,20})\b/i);
  if (m) return m[1];
  m = s.match(/№\s*([A-Za-z0-9-]{3,20})\b/);
  if (m && /\d/.test(m[1])) return m[1];
  return "";
}

export function extractCurrencyFromText(text) {
  const s = String(text || "");
  if (/BYN|бел\.?\s*руб|белорусск/i.test(s)) return "BYN";
  if (/₽|\bRUB\b|рос\.?\s*руб/i.test(s)) return "RUB";
  if (/\bKZT\b|тенге/i.test(s)) return "KZT";
  return "";
}

const TOTAL_LINE_RE = /^(?:итого|итог|всего|сумма|к\s*оплате|всего\s*к\s*оплате|итого\s*к\s*оплате)(?![а-яёa-z])/i;
const TOTAL_NOT_FINAL_RE = /(ндс|позиц|товар|кол-во|количеств)/i;
const MONEY_RE = /\d+(?:[\s\u00A0]\d{3})*[.,]\d{2}/g;

export function extractTotalFromText(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map(l => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  let total = 0;
  for (const line of lines) {
    if (!TOTAL_LINE_RE.test(line) || TOTAL_NOT_FINAL_RE.test(line)) continue;
    const nums = line.match(MONEY_RE);
    if (nums && nums.length) {
      const v = toNum(nums[nums.length - 1]);
      if (v > 0 && v < 10000000) total = round2(v);
    }
  }
  return total;
}

/* ===== Полный разбор текста чека ===== */

export function parseOcrReceiptText(text, opts = {}) {
  const raw = String(text || "");
  const totalFound = extractTotalFromText(raw);
  const total = totalFound > 0 ? totalFound : round2(Number(opts.total) || 0);
  const date = extractDateFromText(raw);
  const time = extractTimeFromText(raw);
  return {
    total,
    date,
    time,
    currency: extractCurrencyFromText(raw) || opts.currency || "BYN",
    merchant: extractShopFromText(raw),
    unp: extractUnpFromText(raw),
    receiptNumber: extractReceiptNumberFromText(raw),
    text: raw
  };
}

export function extractReceiptMeta(text, parsed) {
  const p = parsed && Array.isArray(parsed.items) ? parsed : null;
  const ocr = parseOcrReceiptText(text, { total: p ? p.total || p.sum || 0 : 0 });
  return {
    date: ocr.date,
    shop: ocr.merchant,
    total: round2(ocr.total || (p ? p.total || p.sum || 0 : 0)),
    unp: ocr.unp,
    receiptNumber: ocr.receiptNumber,
    currency: ocr.currency
  };
}

/* ===== Предобработка изображения (crop, поворот, ч/б, контраст) ===== */

function applyGrayscaleContrast(canvas, contrast) {
  try {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const k = Number(contrast) > 0 ? Number(contrast) : 1;
    for (let i = 0; i < data.length; i += 4) {
      let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      gray = (gray - 128) * k + 128;
      gray = gray < 0 ? 0 : gray > 255 ? 255 : gray;
      data[i] = data[i + 1] = data[i + 2] = gray;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  } catch (_) {}
}

/**
 * Готовит canvas для OCR: crop (доли 0..1), поворот 0/90/180/270,
 * перевод в ч/б и усиление контраста.
 * opts: { crop: {x,y,w,h}, rotate, grayscale, contrast, maxSide }
 */
export function preprocessReceiptImage(src, opts = {}) {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || typeof Image === "undefined") {
      reject(new Error("Изображение недоступно в этой среде"));
      return;
    }
    const img = new Image();
    img.onerror = () => reject(new Error("Не удалось открыть изображение"));
    img.onload = () => {
      const iw = img.naturalWidth || img.width || 0;
      const ih = img.naturalHeight || img.height || 0;
      if (!iw || !ih) {
        reject(new Error("Пустое изображение"));
        return;
      }
      const rotate = (((Number(opts.rotate) || 0) % 360) + 360) % 360;
      let sx = 0;
      let sy = 0;
      let sw = iw;
      let sh = ih;
      const crop = opts.crop;
      if (crop && crop.w > 0 && crop.h > 0) {
        sx = Math.max(0, Math.min(iw - 1, Math.round(crop.x * iw)));
        sy = Math.max(0, Math.min(ih - 1, Math.round(crop.y * ih)));
        sw = Math.max(1, Math.min(iw - sx, Math.round(crop.w * iw)));
        sh = Math.max(1, Math.min(ih - sy, Math.round(crop.h * ih)));
      }
      const maxSide = Number(opts.maxSide) > 0 ? Number(opts.maxSide) : 1800;
      const scale = Math.min(1, maxSide / Math.max(sw, sh));
      const baseW = Math.max(1, Math.round(sw * scale));
      const baseH = Math.max(1, Math.round(sh * scale));
      const swap = rotate === 90 || rotate === 270;
      const canvas = document.createElement("canvas");
      canvas.width = swap ? baseH : baseW;
      canvas.height = swap ? baseW : baseH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas недоступен"));
        return;
      }
      ctx.save();
      if (rotate === 90) {
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
      } else if (rotate === 180) {
        ctx.translate(canvas.width, canvas.height);
        ctx.rotate(Math.PI);
      } else if (rotate === 270) {
        ctx.translate(0, canvas.height);
        ctx.rotate(-Math.PI / 2);
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, baseW, baseH);
      ctx.restore();
      if (opts.grayscale !== false || opts.contrast) {
        applyGrayscaleContrast(canvas, opts.contrast == null ? 1.4 : opts.contrast);
      }
      resolve(canvas);
    };
    img.src = src;
  });
}
