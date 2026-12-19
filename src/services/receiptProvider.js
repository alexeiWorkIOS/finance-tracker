/**
 * MyCashᵖʳᵒ: services/receiptProvider — интерфейс проверки чека по QR.
 *
 * Решение для РБ: официального открытого API проверки покупательских чеков нет.
 * Автоматизация сайта МНС не используется. Основной механизм — OCR на устройстве
 * и ручное редактирование. Для РБ включена заглушка ByReceiptVerificationStub
 * со статусом unavailable.
 *
 * Интерфейс ReceiptVerificationProvider:
 *   isAvailable(): boolean
 *   verify(qrRaw): Promise<{ status, message?, items: [{ name, price }], meta? }>
 *
 * Подключить официальный или коммерческий провайдер позже:
 *   registerReceiptProvider(new MyProvider());
 *   setReceiptProvider("my-provider");
 * Основную логику receipt.js переписывать не нужно.
 */

export const RECEIPT_VERIFY_STATUS = {
  UNAVAILABLE: "unavailable",
  FOUND: "found",
  NOT_FOUND: "not_found",
  ERROR: "error"
};

/** Базовый класс-интерфейс провайдера проверки чека. */
export class ReceiptVerificationProvider {
  constructor(id, title) {
    this.id = id || "provider";
    this.title = title || "";
  }
  isAvailable() {
    return false;
  }
  async verify() {
    return {
      status: RECEIPT_VERIFY_STATUS.UNAVAILABLE,
      message: "Проверка чека недоступна.",
      items: []
    };
  }
}

/** Заглушка для РБ: онлайн-проверка чека недоступна. */
export class ByReceiptVerificationStub extends ReceiptVerificationProvider {
  constructor() {
    super("by-stub", "Онлайн-проверка чеков РБ недоступна");
  }
  isAvailable() {
    return false;
  }
  async verify() {
    return {
      status: RECEIPT_VERIFY_STATUS.UNAVAILABLE,
      message: "Онлайн-проверка чека РБ недоступна. Данные распознаются на устройстве.",
      items: []
    };
  }
}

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

const byStub = new ByReceiptVerificationStub();

const registry = new Map([
  ["unavailable", unavailableProvider],
  ["by-stub", byStub]
]);
let activeId = "by-stub";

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
