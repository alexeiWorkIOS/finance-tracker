import { describe, expect, test } from "bun:test";
import { parseByQr, parseQrByCountry, ByQrAdapter, hashQrRaw, isAllowedQrHost } from "../src/services/receiptQrAdapter.js";
import { parseOcrReceiptText, extractTotalFromText, extractDateFromText, extractUnpFromText } from "../src/services/receiptOcr.js";
import { verifyReceipt, mergeAndNormalize, isDuplicateReceipt, rememberReceiptHash, buildReceiptMeta, releaseReceiptImage, hashQrRaw as scannerHash } from "../src/services/receiptScanner.js";
import { getReceiptProvider, verifyReceiptQr, RECEIPT_VERIFY_STATUS, ByReceiptVerificationStub } from "../src/services/receiptProvider.js";
import { isFeatureEnabled } from "../src/config/features.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); }
  };
}

describe("ByQrAdapter", () => {
  test("валидный QR с параметрами даёт ID, дату, сумму, УНП", () => {
    const d = parseByQr("receiptId=BY1234567890&date=19.12.2026&time=14:35&sum=12.50&unp=123456789");
    expect(d.country).toBe("BY");
    expect(d.qrKind).toBe("params");
    expect(d.receiptId).toBe("BY1234567890");
    expect(d.date).toBe("2026-12-19");
    expect(d.time).toBe("14:35");
    expect(d.total).toBe(12.5);
    expect(d.unp).toBe("123456789");
    expect(d.unparsed).toBe(false);
    expect(d.qrRawHash).toBe(hashQrRaw("receiptId=BY1234567890&date=19.12.2026&time=14:35&sum=12.50&unp=123456789"));
  });

  test("числовой ID без параметров", () => {
    const d = ByQrAdapter.parse("1234567890123456");
    expect(d.receiptId).toBe("1234567890123456");
    expect(d.qrKind).toBe("id");
    expect(d.unparsed).toBe(false);
  });

  test("невалидный QR помечается unparsed", () => {
    const d = parseByQr("!!!???");
    expect(d.receiptId).toBe("");
    expect(d.unparsed).toBe(true);
    expect(d.confidence).toBeLessThan(0.5);
  });

  test("пустая строка", () => {
    const d = parseByQr("");
    expect(d.receiptId).toBe("");
    expect(d.date).toBe("");
    expect(d.qrRawHash).toBe("");
    expect(d.unparsed).toBe(false);
  });

  test("URL из allowlist парсится, чужой домен отбрасывается", () => {
    const ok = parseByQr("https://ch.info-center.by/check?id=ABC123&date=19.12.2026");
    expect(ok.qrKind).toBe("url");
    expect(ok.allowedUrl).toBe("https://ch.info-center.by/check?id=ABC123&date=19.12.2026");
    expect(ok.receiptId).toBe("ABC123");
    expect(ok.date).toBe("2026-12-19");

    const bad = parseByQr("https://evil.example/check?id=ABC123");
    expect(bad.allowedUrl).toBeUndefined();
    expect(bad.receiptId).toBe("");
    expect(bad.unparsed).toBe(true);
    expect(isAllowedQrHost("ch.info-center.by")).toBe(true);
    expect(isAllowedQrHost("evil.example")).toBe(false);
  });

  test("parseQrByCountry возвращает черновик для BY", () => {
    const d = parseQrByCountry("id=A1B2C3D4E5F6", "BY");
    expect(d.country).toBe("BY");
    expect(d.receiptId).toBe("A1B2C3D4E5F6");
  });
});

describe("OCR-парсинг чека", () => {
  const text = [
    "ООО Ромашка",
    "УНП 123456789",
    "КАССОВЫЙ ЧЕК",
    "19.12.2026 14:35",
    "ЧЕК № 0042",
    "Хлеб 50.00",
    "Молоко 2 x 63.50 =127.00",
    "ИТОГО 177.00",
    "Валюта: BYN"
  ].join("\n");

  test("сумма, дата, УНП, валюта, продавец, номер", () => {
    const r = parseOcrReceiptText(text);
    expect(r.total).toBe(177);
    expect(r.date).toBe("2026-12-19");
    expect(r.time).toBe("14:35");
    expect(r.unp).toBe("123456789");
    expect(r.currency).toBe("BYN");
    expect(r.merchant).toBe("ООО Ромашка");
    expect(r.receiptNumber).toBe("0042");
  });

  test("отдельные экстракторы", () => {
    expect(extractTotalFromText("ИТОГО 1 234,50")).toBe(1234.5);
    expect(extractDateFromText("5.12.26")).toBe("2026-12-05");
    expect(extractUnpFromText("УНП: 987654321")).toBe("987654321");
    expect(extractUnpFromText("нет данных")).toBe("");
  });
});

describe("провайдер проверки", () => {
  test("по умолчанию активна заглушка by-stub со статусом unavailable", async () => {
    expect(getReceiptProvider()).toBeInstanceOf(ByReceiptVerificationStub);
    expect(getReceiptProvider().id).toBe("by-stub");
    expect(getReceiptProvider().isAvailable()).toBe(false);
    const res = await verifyReceiptQr("receiptId=BY1234567890&date=19.12.2026");
    expect(res.status).toBe(RECEIPT_VERIFY_STATUS.UNAVAILABLE);
    expect(res.items).toEqual([]);
  });
});

describe("сценарии сканирования", () => {
  test("QR есть → проверка → сохранение метаданных", async () => {
    const qrRaw = "receiptId=BY1234567890&date=19.12.2026&sum=177.00&unp=123456789";
    const parsed = parseByQr(qrRaw);
    const qrDraft = { ...parsed, qrRaw, items: [] };
    const verification = await verifyReceipt(qrDraft);
    expect(verification.status).toBe(RECEIPT_VERIFY_STATUS.UNAVAILABLE);
    expect(verification.providerId).toBe("by-stub");

    const ocrDraft = { ...parseOcrReceiptText("ООО Ромашка\n19.12.2026\nИТОГО 177.00"), source: "ocr", confidence: 0.9, items: [{ name: "Хлеб", price: 177 }] };
    const draft = mergeAndNormalize(qrDraft, ocrDraft, verification);
    expect(draft.source).toBe("qr+ocr");
    expect(draft.receiptId).toBe("BY1234567890");
    expect(draft.unp).toBe("123456789");
    expect(draft.total).toBe(177);
    expect(draft.items.length).toBe(1);
    expect(draft.verification.status).toBe("unavailable");

    const meta = buildReceiptMeta(draft);
    expect(meta.source).toBe("qr+ocr");
    expect(meta.verificationStatus).toBe("unavailable");
    expect(meta.receiptId).toBe("BY1234567890");
    expect(meta.merchant).toBe("ООО Ромашка");
    expect(meta.qrRawHash).toBe(scannerHash(qrRaw));
    // Фото, сырой QR и текст чека в метаданные не попадают.
    expect(Object.keys(meta)).not.toContain("qrRaw");
    expect(Object.keys(meta)).not.toContain("image");
    expect(Object.keys(meta)).not.toContain("text");
    expect(JSON.stringify(meta)).not.toContain("receiptId=BY1234567890");
  });

  test("QR нет → OCR → ручное подтверждение", () => {
    const ocrDraft = {
      country: "BY",
      source: "ocr",
      date: "2026-12-19",
      currency: "BYN",
      total: 100,
      merchant: "",
      unp: "",
      items: [{ name: "Кофе", price: 100 }],
      confidence: 0.4
    };
    const draft = mergeAndNormalize(null, ocrDraft, null);
    expect(draft.source).toBe("ocr");
    expect(draft.sources).toEqual(["ocr"]);
    expect(draft.needsConfirmation).toBe(true);
    expect(draft.confidence).toBeLessThan(0.7);
    expect(draft.verification.status).toBe("unavailable");
    // Поля можно исправить вручную до сохранения.
    draft.merchant = "ООО Ромашка";
    draft.unp = "123456789";
    const meta = buildReceiptMeta(draft);
    expect(meta.merchant).toBe("ООО Ромашка");
    expect(meta.unp).toBe("123456789");
    expect(meta.confidence).toBeLessThan(0.7);
  });

  test("OCR без суммы и даты требует подтверждения", () => {
    const ocrDraft = { source: "ocr", items: [{ name: "Товар", price: 5 }], confidence: 0.9 };
    const draft = mergeAndNormalize(null, ocrDraft, null);
    expect(draft.needsConfirmation).toBe(true);
    expect(draft.missing).toContain("date");
    expect(draft.confidence).toBe(0.9);
  });

  test("дубликат чека", () => {
    const st = fakeStorage();
    const hash = hashQrRaw("receiptId=DUP123");
    expect(isDuplicateReceipt(hash, st)).toBe(false);
    rememberReceiptHash(hash, st);
    expect(isDuplicateReceipt(hash, st)).toBe(true);
    expect(isDuplicateReceipt(hashQrRaw("receiptId=OTHER"), st)).toBe(false);
  });

  test("очистка изображения после обработки", () => {
    const revoked = [];
    const prevURL = globalThis.URL;
    globalThis.URL = { revokeObjectURL: u => revoked.push(u) };
    try {
      const img = { src: "blob:receipt" };
      const holder = { currentImage: "data:image/jpeg;base64,xxx", objectUrl: "blob:receipt", image: img };
      releaseReceiptImage(holder);
      expect(revoked).toEqual(["blob:receipt"]);
      expect(holder.currentImage).toBe("");
      expect(holder.objectUrl).toBe("");
      expect(holder.image).toBe(null);
      expect(img.src).toBe("");
    } finally {
      globalThis.URL = prevURL;
    }
  });
});

describe("feature flag", () => {
  test("РБ-сканер включён по умолчанию и выключается флагом", () => {
    expect(isFeatureEnabled("byReceiptScanner", {})).toBe(true);
    expect(isFeatureEnabled("byReceiptScanner", { MYCASH_FLAGS: { byReceiptScanner: false } })).toBe(false);
    const ls = fakeStorage();
    ls.setItem("ff.byReceiptScanner", "0");
    expect(isFeatureEnabled("byReceiptScanner", { localStorage: ls })).toBe(false);
    ls.setItem("ff.byReceiptScanner", "1");
    expect(isFeatureEnabled("byReceiptScanner", { localStorage: ls })).toBe(true);
  });
});
