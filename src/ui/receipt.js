/**
 * MyCash: ui/receipt — скан фото чека, разбор позиций и цен по разделам (категориям).
 * OCR работает в браузере (Tesseract.js), данные никуда не отправляются.
 */
import { addDoc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";

const TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js";

let tesseractLoading = null;
let currentImage = "";
let items = [];
let busy = false;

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

const SKIP_LINE = /^(итог|всего|сумма|к оплате|оплата|налич|карта|сдача|получено|ндс|скидка|округл|фн|фд|фп|рн|ккт|кассир|чек|офд|сайт|тел|дата|время|сно|приход|расход|терминал|эквайринг|банк|авторизация|место расчетов|пользователь|приложение|смена|документ|номер|касса|счет|#|итого|безналич|эл\.|предоплат|постоплат|наименование|товар\s+цена|кол-во|количество|цена\s+сумма)/i;
const SERVICE_LINE = /(ООО|ИП\s|ИНН|КПП|ФНС|ОФД|КАССОВЫЙ ЧЕК|ЧЕК\s*№|САЙТ|ТЕЛЕФОН|СПАСИБО|ПРИХОД|РАСХОД)/i;
const NUM = "\\d+(?:[\\s\\u00A0]\\d{3})*[.,]\\d{2}";
const CURRENCY_TAIL = "\\s*(?:₽|руб\\.?|byn)?";
const QTY_PRICE_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*[xхX×*]\\s*(" + NUM + ")(?:\\s*=\\s*(" + NUM + "))?" + CURRENCY_TAIL + "\\s*$", "i");
const EQ_PRICE_RE = new RegExp("=\\s*(" + NUM + ")" + CURRENCY_TAIL + "\\s*$", "i");
const END_PRICE_RE = new RegExp("(" + NUM + ")" + CURRENCY_TAIL + "\\s*$", "i");
const NUM_RE = new RegExp(NUM, "gi");
const PURE_NUM_RE = /^[\d\s.,xхX×*=₽/\\-]+$/i;

function hasName(s) {
  return /[A-Za-zА-Яа-яЁё]/.test(String(s || "").replace(/[xхX×*]/g, ""));
}

function cleanName(raw) {
  let s = String(raw || "").replace(/[|_=*]+/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^\d{1,3}[.)]\s*/, "").replace(/^[-•·]\s*/, "");
  s = s.replace(/^\d{1,3}\s+(?=[A-Za-zА-Яа-яЁё])/, "");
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
    if (/(итог|всего|к оплате|сумма|итого)/i.test(line)) {
      const nums = line.match(NUM_RE);
      if (nums && nums.length) {
        const v = toNum(nums[nums.length - 1]);
        if (v > 0) total = Math.max(total, v);
      }
      pendingName = "";
      continue;
    }

    if (SKIP_LINE.test(line) || SERVICE_LINE.test(line)) {
      pendingName = "";
      continue;
    }

    // Строка с количеством и ценой: «2 x 23.00 =46.00» или «Колбаса 1.000 x 23.00».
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

    // Строка с итогом позиции: «=23.00».
    const eq = line.match(EQ_PRICE_RE);
    if (eq) {
      const prefix = cleanName(line.slice(0, eq.index));
      const price = toNum(eq[1]);
      if (hasName(prefix) && !PURE_NUM_RE.test(prefix)) {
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
      if (hasName(prefix) && !PURE_NUM_RE.test(prefix)) {
        if (pushItem(prefix, price)) pendingName = "";
      } else if (pendingName) {
        if (pushItem(pendingName, price)) pendingName = "";
      }
      continue;
    }

    // Числа без названия (номер позиции, вес) не сбрасывают ожидание названия.
    if (PURE_NUM_RE.test(line)) continue;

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
    del.onclick = () => { items.splice(idx, 1); renderItems(); };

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
      it.price = round2(parseFloat(pInput.value) || 0);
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
  const ov = document.getElementById("receipt-overlay");
  if (ov) ov.style.display = "none";
  if (document.body.classList.contains("sheet-open")) document.body.classList.remove("sheet-open");
}

function resetPick() {
  currentImage = "";
  items = [];
  const img = document.getElementById("receipt-img");
  if (img) img.removeAttribute("src");
  const prev = document.getElementById("receipt-prev");
  if (prev) prev.hidden = true;
  const input = document.getElementById("receipt-file");
  if (input) input.value = "";
  const scan = document.getElementById("receipt-scan");
  if (scan) scan.disabled = true;
  setStatus("");
  showStep("pick");
}

async function onFilePicked() {
  const input = document.getElementById("receipt-file");
  const file = input && input.files ? input.files[0] : null;
  if (!file) return;
  const scan = document.getElementById("receipt-scan");
  try {
    setStatus("Готовим фото…");
    currentImage = await compressImage(file);
    const img = document.getElementById("receipt-img");
    const prev = document.getElementById("receipt-prev");
    if (img) img.src = currentImage;
    if (prev) prev.hidden = false;
    if (scan) scan.disabled = false;
    setStatus("");
  } catch (e) {
    setStatus(e && e.message ? e.message : "Не удалось открыть фото");
  }
}

async function scanReceipt() {
  if (busy || !currentImage) return;
  busy = true;
  const scanBtn = document.getElementById("receipt-scan");
  if (scanBtn) scanBtn.disabled = true;
  let worker = null;
  try {
    setStatus("Загружаем распознавание…");
    const T = await loadTesseract();
    worker = await T.createWorker("rus+eng", 1, {
      logger: m => {
        if (m && m.status === "recognizing text") {
          setStatus("Распознаём чек… " + Math.round((m.progress || 0) * 100) + "%");
        }
      }
    });
    setStatus("Распознаём чек…");
    const { data } = await worker.recognize(currentImage);
    const parsed = parseReceiptText(data && data.text ? data.text : "");
    const defaultCat = defaultCategoryId();
    items = parsed.items.map(it => ({ name: it.name, price: it.price, catId: defaultCat, checked: true }));
    if (!items.length) {
      setStatus("Текст на чеке не распознан. Попробуйте сфотографировать чек ближе и ровнее.");
      showStep("pick");
      return;
    }
    setStatus("");
    showStep("result");
    renderItems();
    renderSections();
  } catch (e) {
    setStatus("Ошибка распознавания: " + (e && e.message ? e.message : "неизвестная ошибка"));
  } finally {
    if (worker) { try { await worker.terminate(); } catch (_) {} }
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
  const saveBtn = document.getElementById("receipt-save");
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Сохраняем…"; }
  try {
    let idx = 0;
    let count = 0;
    let total = 0;
    for (const g of groups.values()) {
      const cat = g.cat;
      const noteItems = g.items.map(x => x.name + " — " + x.price.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + currency);
      const noteText = "Чек: " + noteItems.join(", ");
      await addDoc(getCol(), {
        account, type, amount: g.total, currency,
        note: noteText.length > 500 ? noteText.slice(0, 499) + "…" : noteText,
        createdAt: Date.now() + idx++,
        category: cat ? cat.name : "Другое",
        categoryId: cat ? cat.id : null,
        categoryIcon: cat ? cat.icon : "package",
        categoryColor: cat ? cat.color : "#64748b",
        receiptItems: g.items
      });
      count++;
      total = round2(total + g.total);
    }
    closeOverlay();
    resetPick();
    alert("Добавлено операций: " + count + " на сумму " + money(total) + ".");
  } catch (e) {
    alert("Ошибка сохранения: " + e.message);
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "Добавить в операции"; }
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

  const rescanBtn = document.getElementById("receipt-rescan");
  if (rescanBtn) rescanBtn.onclick = resetPick;

  const addLineBtn = document.getElementById("receipt-add-line");
  if (addLineBtn) addLineBtn.onclick = addEmptyItem;

  const saveBtn = document.getElementById("receipt-save");
  if (saveBtn) saveBtn.onclick = saveReceipt;

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && ov && ov.style.display === "flex") closeOverlay();
  });
}

initReceipt();
