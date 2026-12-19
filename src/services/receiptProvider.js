/**
 * MyCashᵖʳᵒ: services/receiptProvider — точка расширения для проверки чека по QR.
 *
 * Решение для РБ: официального открытого API проверки покупательских чеков нет.
 * Автоматизация сайта МНС не используется. Основной механизм — OCR на устройстве
 * (Tesseract.js) и ручное редактирование полей.
 *
 * Интерфейс ReceiptVerificationProvider:
 *   { id, title, isAvailable(), verify(qrRaw) }
 * verify возвращает { status, message?, items: [{ name, price }], meta? }.
 *
 * Подключить официальный или коммерческий провайдер позже:
 *   registerReceiptProvider({ id: "mns", title: "...", isAvailable: () => true, verify });
 *   setReceiptProvider("mns");
 * Логику receipt.js переписывать не нужно.
 */

export const RECEIPT_VERIFY_STATUS = {
  UNAVAILABLE: "unavailable",
  FOUND: "found",
  NOT_FOUND: "not_found",
  ERROR: "error"
};

const unavailableProvider = {
  id: "unavailable",
  title: "Онлайн-проверка недоступна",
  isAvailable() {
    return false;
  },
  async verify() {
    return {
      status: RECEIPT_VERIFY_STATUS.UNAVAILABLE,
      message: "Онлайн-проверка чека по QR недоступна. Данные распознаются на устройстве.",
      items: []
    };
  }
};

const registry = new Map([["unavailable", unavailableProvider]]);
let activeId = "unavailable";

export function registerReceiptProvider(provider) {
  if (!provider || !provider.id || typeof provider.verify !== "function") return false;
  registry.set(String(provider.id), provider);
  return true;
}

export function setReceiptProvider(id) {
  if (!registry.has(String(id))) return false;
  activeId = String(id);
  return true;
}

export function getReceiptProvider() {
  return registry.get(activeId) || unavailableProvider;
}

export function listReceiptProviders() {
  return Array.from(registry.values());
}

export async function verifyReceiptQr(qrRaw) {
  const text = String(qrRaw || "").trim();
  if (!text) {
    return { status: RECEIPT_VERIFY_STATUS.ERROR, message: "Нет QR-кода для проверки.", items: [] };
  }
  const provider = getReceiptProvider();
  if (!provider || typeof provider.isAvailable !== "function" || !provider.isAvailable()) {
    return unavailableProvider.verify(text);
  }
  try {
    const res = await provider.verify(text);
    if (!res || typeof res !== "object") {
      return { status: RECEIPT_VERIFY_STATUS.ERROR, message: "Провайдер вернул пустой ответ.", items: [] };
    }
    return {
      status: res.status || RECEIPT_VERIFY_STATUS.ERROR,
      message: res.message || "",
      items: Array.isArray(res.items) ? res.items : [],
      meta: res.meta || null
    };
  } catch (e) {
    return {
      status: RECEIPT_VERIFY_STATUS.ERROR,
      message: "Не удалось проверить QR в онлайн-базе.",
      items: []
    };
  }
}
