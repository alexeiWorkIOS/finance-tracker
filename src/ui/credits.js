/**
 * MyCashᵖʳᵒ: ui/credits.
 * Кредиты, кредитные карты и рассрочки: общий долг, платежи, прогресс и оплата.
 */
import { addDoc, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { getCol, getCreditCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { esc, fmt, fmtCompact, HIDE_MASK } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { convertAmount } from "./rates.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";
import { authorFields } from "../services/author.js";

const KIND = {
  credit: { label: "Кредит", icon: "landmark", color: "#2563eb" },
  card: { label: "Кредитная карта", icon: "credit-card", color: "#0d9488" },
  installment: { label: "Рассрочка", icon: "shopping-bag", color: "#db2777" }
};

const KIND_PALETTE = {
  credit: ["#2563eb", "#7c3aed", "#4f46e5", "#1d4ed8"],
  card: ["#0d9488", "#0891b2", "#059669"],
  installment: ["#db2777", "#d97706", "#059669", "#7c3aed"]
};

const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const FALLBACK_CATEGORY = {
  category: "Кредиты и рассрочки",
  categoryId: null,
  categoryIcon: "landmark",
  categoryColor: "#059669"
};

const pad2 = n => String(n).padStart(2, "0");
const round2 = n => Math.round((Number(n) || 0) * 100) / 100;
const curOf = c => (c && c.currency) || state.currency;

function todayParts() {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
}

function isoOf(y, m, d) {
  return y + "-" + pad2(m + 1) + "-" + pad2(d);
}

function parseIso(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return { y, m: mo, d };
}

function daysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

function addMonthsIso(parts, delta) {
  let y = parts.y + Math.floor((parts.m + delta) / 12);
  let m = ((parts.m + delta) % 12 + 12) % 12;
  const d = Math.min(parts.d, daysInMonth(y, m));
  return isoOf(y, m, d);
}

function defaultNextDate() {
  return addMonthsIso(todayParts(), 1);
}

function daysUntil(iso) {
  const p = parseIso(iso);
  if (!p) return null;
  const t = todayParts();
  return Math.round((Date.UTC(p.y, p.m, p.d) - Date.UTC(t.y, t.m, t.d)) / 86400000);
}

function nextAfterPay(iso) {
  const p = parseIso(iso) || todayParts();
  const t = todayParts();
  let y = p.y, m = p.m;
  if (isoOf(y, m, p.d) < isoOf(t.y, t.m, t.d)) {
    y = t.y;
    m = t.m;
  }
  m += 1;
  if (m > 11) { m = 0; y += 1; }
  const d = Math.min(p.d, daysInMonth(y, m));
  return isoOf(y, m, d);
}

function shortDate(iso) {
  const p = parseIso(iso);
  if (!p) return "—";
  return p.d + " " + MONTHS_SHORT[p.m];
}

function shortDateTs(ts) {
  const dt = new Date(Number(ts) || Date.now());
  if (isNaN(dt.getTime())) return "";
  return dt.getDate() + " " + MONTHS_SHORT[dt.getMonth()];
}

function fmtSum(amount, cur) {
  if (state.amountsHidden) return HIDE_MASK;
  const v = Number(amount) || 0;
  try {
    return v.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + (cur || state.currency);
  } catch (e) {
    return fmt(v, cur || state.currency);
  }
}

function fmtMain(amount) {
  if (state.amountsHidden) return HIDE_MASK;
  const v = Number(amount) || 0;
  if (Math.abs(v) >= 1e6) return fmtCompact(v);
  return fmtSum(v, state.currency);
}

function toMain(amount, from) {
  if (!from || from === state.currency) return amount;
  const v = convertAmount(amount, from, state.currency);
  return v == null ? amount : v;
}

export function obligationWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "обязательство";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "обязательства";
  return "обязательств";
}

function hashStr(s) {
  let h = 0;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function defaultColor(kind, name) {
  if (kind === "credit" && /авто|машин|kia|car/i.test(String(name || ""))) return "#2563eb";
  const list = KIND_PALETTE[kind] || KIND_PALETTE.credit;
  return list[hashStr(String(name || "") + kind) % list.length];
}

function defaultIcon(kind, name) {
  const n = String(name || "");
  if (kind === "card") return "credit-card";
  if (kind === "installment") {
    if (/диван|мебел|sofa/i.test(n)) return "sofa";
    if (/курс|учёб|учеб|школ|study|english|англ/i.test(n)) return "graduation-cap";
    if (/телефон|смартфон|iphone|ноут|планшет|техник/i.test(n)) return "smartphone";
    if (/одежд|обув|shopping|магазин/i.test(n)) return "shopping-bag";
    return "shopping-bag";
  }
  if (/авто|машин|kia|car|mazda|toyota/i.test(n)) return "car";
  if (/ипотек|квартир|дом|жиль/i.test(n)) return "house";
  if (/ремонт/i.test(n)) return "landmark";
  return "landmark";
}

function kindOf(c) {
  return c && KIND[c.kind] ? c.kind : "credit";
}

/* ===== Отрисовка ===== */

export function renderCredits() {
  const docs = state.creditDocs || [];
  const active = docs.filter(c => c && !c.closed);
  const closed = docs.filter(c => c && c.closed);

  const totalMain = active.reduce((s, c) => s + toMain(Math.max(0, Number(c.amountLeft) || 0), curOf(c)), 0);
  const monthlyMain = active.reduce((s, c) => s + toMain(Math.max(0, Number(c.monthlyPayment) || 0), curOf(c)), 0);

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText("credits-total", fmtMain(totalMain));
  setText("credits-count", active.length
    ? active.length + " " + obligationWord(active.length)
    : "нет обязательств");
  setText("credits-monthly", fmtMain(monthlyMain));

  let nearestIso = "";
  active.forEach(c => {
    if (!parseIso(c.nextPaymentDate)) return;
    if (!nearestIso || c.nextPaymentDate < nearestIso) nearestIso = c.nextPaymentDate;
  });
  if (!nearestIso) {
    setText("credits-next", "нет платежей");
  } else {
    let nearestSum = 0;
    active.forEach(c => {
      if (c.nextPaymentDate === nearestIso) nearestSum += toMain(Math.max(0, Number(c.monthlyPayment) || 0), curOf(c));
    });
    const diff = daysUntil(nearestIso);
    const when = diff === 0 ? "сегодня" : diff < 0 ? "просрочено" : "до " + shortDate(nearestIso);
    setText("credits-next", when + " — " + fmtMain(nearestSum));
  }

  const stripSum = document.getElementById("credits-strip-sum");
  if (stripSum) stripSum.textContent = active.length ? fmtMain(totalMain) : "—";
  setText("credits-strip-sub", active.length
    ? active.length + " " + obligationWord(active.length) + " · " + fmtMain(monthlyMain) + "/мес"
    : "Кредиты, карты и рассрочки");

  document.querySelectorAll("#credits-filter .credits-seg-btn").forEach(btn => {
    btn.classList.toggle("active", (btn.dataset.creditFilter || "all") === (state.creditFilter || "all"));
  });

  const filter = state.creditFilter || "all";
  const matches = c => {
    if (filter === "all") return true;
    const kind = kindOf(c);
    if (filter === "installment") return kind === "installment";
    if (filter === "credit") return kind === "credit" || kind === "card";
    return kind === filter;
  };

  const list = document.getElementById("credits-list");
  if (list) {
    const shown = active.filter(matches);
    list.innerHTML = "";
    if (!shown.length) {
      list.innerHTML = active.length
        ? "<div class='debts-empty'>В этой категории обязательств нет.</div>"
        : "<div class='debts-empty'>Пока обязательств нет.<br>Добавьте кредит, карту или рассрочку — и они появятся здесь.</div>";
    } else {
      shown.forEach(c => list.appendChild(creditRow(c)));
    }
  }

  const closedList = document.getElementById("credits-closed-list");
  const toggle = document.getElementById("credits-closed-toggle");
  if (closedList && toggle) {
    const shownClosed = closed.filter(matches);
    closedList.innerHTML = "";
    closedList.style.display = state.creditsShowClosed && shownClosed.length ? "block" : "none";
    toggle.style.display = closed.length ? "flex" : "none";
    toggle.textContent = (state.creditsShowClosed ? "Скрыть закрытые" : "Показать закрытые") + " (" + closed.length + ")";
    if (state.creditsShowClosed) shownClosed.forEach(c => closedList.appendChild(creditRow(c)));
  }

  if (state.creditEditingId && !docs.some(c => c.id === state.creditEditingId)) closeCreditForm();

  refreshEventsCalendar();
}

export function creditRow(c) {
  const row = document.createElement("div");
  const kind = kindOf(c);
  const color = c.color || KIND[kind].color;
  const cur = curOf(c);
  const closed = !!c.closed;
  const total = Math.max(0, Number(c.amountTotal) || 0);
  const left = Math.max(0, Number(c.amountLeft) || 0);
  const monthly = Math.max(0, Number(c.monthlyPayment) || 0);
  const term = Math.max(0, Math.round(Number(c.termMonths) || 0));
  const paidMonths = Math.max(0, Math.round(Number(c.paidMonths) || 0));
  const pct = closed ? 100 : (total > 0 ? Math.max(0, Math.min(100, Math.round(((total - left) / total) * 100))) : 0);

  const subParts = [];
  if (c.bank) subParts.push(String(c.bank));
  if (monthly > 0) subParts.push(fmtSum(monthly, cur) + "/мес");
  if (term > 0) subParts.push(Math.min(paidMonths, term) + " из " + term);
  if (!subParts.length) subParts.push(KIND[kind].label);

  row.className = "credit-row" + (closed ? " is-closed" : "");
  row.style.setProperty("--c", color);
  row.dataset.creditId = c.id || "";
  row.title = (c.name || KIND[kind].label) + " · нажмите, чтобы изменить";

  const ring = "<span class='credit-ring' style='--p:" + pct + ";--c:" + esc(color) + "'><i>" +
    svgIcon(c.icon || KIND[kind].icon, 14) + "</i></span>";
  const main = "<div class='credit-row-main'><b>" + esc(c.name || KIND[kind].label) + "</b><span>" +
    esc(subParts.join(" · ")) + "</span></div>";

  let side = "";
  if (closed) {
    side = "<div class='credit-row-side'><b>Закрыт</b><small>" +
      esc(c.closedAt ? shortDateTs(c.closedAt) : "") + "</small></div>";
  } else {
    const diff = daysUntil(c.nextPaymentDate);
    const dateCls = diff === null ? "" : (diff < 0 ? "over" : (diff <= 3 ? "hot" : ""));
    side = "<div class='credit-row-side'><b>" + esc(fmtSum(left, cur)) + "</b><small class='" + dateCls + "'>" +
      esc(shortDate(c.nextPaymentDate)) + "</small></div>";
  }
  row.innerHTML = ring + main + side;

  if (!closed) {
    const pay = document.createElement("button");
    pay.type = "button";
    pay.className = "credit-pay-btn";
    pay.title = "Оплатить";
    pay.setAttribute("aria-label", "Оплатить платёж по обязательству " + (c.name || KIND[kind].label));
    pay.innerHTML = svgIcon("check", 15);
    pay.onclick = e => { e.stopPropagation(); openCreditPay(c); };
    row.appendChild(pay);
  }

  row.onclick = () => openCreditForm(c);
  return row;
}

/* ===== Оверлей раздела ===== */

export function openCredits(focusId) {
  if (!state.currentUser) return;
  const ov = document.getElementById("credits-overlay");
  if (!ov) return;
  if (ov.style.display === "flex") {
    if (focusId) highlightCredit(focusId);
    return;
  }
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  renderCredits();
  if (focusId) highlightCredit(focusId);
}

export function closeCredits() {
  const ov = document.getElementById("credits-overlay");
  if (!ov || ov.style.display !== "flex") return;
  closeCreditPay();
  closeCreditForm();
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

function highlightCredit(id) {
  if (!id) return;
  const selector = "#credits-overlay .credit-row[data-credit-id='" +
    (window.CSS && CSS.escape ? CSS.escape(String(id)) : String(id).replace(/'/g, "\\'")) + "']";
  let row = document.querySelector(selector);
  if (!row) {
    const c = (state.creditDocs || []).find(x => x.id === id);
    if (c && c.closed && !state.creditsShowClosed) {
      state.creditsShowClosed = true;
      renderCredits();
      row = document.querySelector(selector);
    }
  }
  if (!row) return;
  row.classList.add("ev-flash");
  setTimeout(() => row.classList.remove("ev-flash"), 1400);
  row.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* ===== Форма добавления и редактирования ===== */

function syncCreditKindBtns() {
  document.querySelectorAll("#credit-kind .seg-btn").forEach(b => {
    b.classList.toggle("sel", (b.dataset.creditKind || "credit") === (state.creditKind || "credit"));
  });
}

function syncCreditCurBtns() {
  document.querySelectorAll("#credit-currency .seg-btn").forEach(b => {
    b.classList.toggle("sel", (b.dataset.creditCur || state.currency) === (state.creditCurrency || state.currency));
  });
}

function fillCreditCategorySelect(selectedId) {
  const sel = document.getElementById("credit-category");
  if (!sel) return;
  const cats = (state.categories || []).filter(c => c.type === "expense" && !c.parentId);
  let html = "<option value=''>Без категории — «Кредиты и рассрочки»</option>";
  cats.forEach(r => {
    html += "<option value='" + esc(r.id) + "'>" + esc(r.name) + "</option>";
    (state.categories || []).filter(k => k.parentId === r.id && k.type === "expense").forEach(k => {
      html += "<option value='" + esc(k.id) + "'>↳ " + esc(k.name) + "</option>";
    });
  });
  sel.innerHTML = html;
  sel.value = selectedId && (state.categories || []).some(c => c.id === selectedId && c.type === "expense")
    ? selectedId
    : "";
}

export function openCreditForm(c) {
  const form = document.getElementById("credit-form");
  if (!form) return;
  const editing = !!(c && c.id);
  state.creditEditingId = editing ? c.id : null;
  state.creditFormOpen = true;
  state.creditKind = editing ? kindOf(c) : "credit";
  state.creditCurrency = editing ? curOf(c) : state.currency;

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val == null ? "" : val;
  };
  const title = document.getElementById("credit-form-title");
  if (title) title.textContent = editing ? "Изменить обязательство" : "Новое обязательство";
  syncCreditKindBtns();
  syncCreditCurBtns();
  fillCreditCategorySelect(editing ? (c.categoryId || "") : "");
  setVal("credit-name", editing ? (c.name || "") : "");
  setVal("credit-bank", editing ? (c.bank || "") : "");
  setVal("credit-total", editing && c.amountTotal != null ? c.amountTotal : "");
  setVal("credit-left", editing && c.amountLeft != null ? c.amountLeft : "");
  setVal("credit-monthly", editing && c.monthlyPayment != null ? c.monthlyPayment : "");
  setVal("credit-term", editing && c.termMonths ? c.termMonths : "");
  setVal("credit-rate", editing && c.rate ? c.rate : "");
  setVal("credit-next", editing ? (c.nextPaymentDate || "") : defaultNextDate());

  const save = document.getElementById("credit-save");
  if (save) save.textContent = editing ? "Сохранить изменения" : "Добавить обязательство";
  const del = document.getElementById("credit-delete");
  if (del) del.style.display = editing ? "flex" : "none";
  form.style.display = "block";
  const addToggle = document.getElementById("credit-add-toggle");
  if (addToggle) addToggle.style.display = "none";
  form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => {
    const nameEl = document.getElementById("credit-name");
    if (nameEl && form.style.display !== "none") nameEl.focus();
  }, 60);
}

export function closeCreditForm() {
  const form = document.getElementById("credit-form");
  if (form) form.style.display = "none";
  state.creditEditingId = null;
  state.creditFormOpen = false;
  const addToggle = document.getElementById("credit-add-toggle");
  if (addToggle) addToggle.style.display = "flex";
}

function readNum(id) {
  const el = document.getElementById(id);
  const raw = String(el && el.value != null ? el.value : "").trim().replace(",", ".");
  if (!raw) return NaN;
  return parseFloat(raw);
}

export async function saveCredit() {
  if (!state.currentUser) return;
  const name = String((document.getElementById("credit-name") || {}).value || "").trim().slice(0, 60);
  const bank = String((document.getElementById("credit-bank") || {}).value || "").trim().slice(0, 40);
  const kind = KIND[state.creditKind] ? state.creditKind : "credit";
  const cur = state.creditCurrency || state.currency;
  const total = readNum("credit-total");
  let left = readNum("credit-left");
  const monthly = readNum("credit-monthly");
  const termRaw = readNum("credit-term");
  const rateRaw = readNum("credit-rate");
  const nextRaw = String((document.getElementById("credit-next") || {}).value || "").trim();
  const next = parseIso(nextRaw) ? nextRaw : "";
  const editing = !!state.creditEditingId;
  const existing = editing ? (state.creditDocs || []).find(c => c.id === state.creditEditingId) : null;
  if (editing && !existing) { closeCreditForm(); return; }

  if (!name) return alert("Введите название");
  if (!isFinite(total) || total <= 0) return alert("Введите общую сумму больше нуля");
  if (!isFinite(left) || left < 0) return alert("Введите остаток долга");
  if (left > total + 0.005) return alert("Остаток не может быть больше общей суммы");
  if (!editing && left <= 0.005) return alert("Остаток долга должен быть больше нуля");
  if (left <= 0.005) left = 0;
  if (!isFinite(monthly) || monthly <= 0) return alert("Введите платёж в месяц больше нуля");
  if (!next) return alert("Выберите дату следующего платежа");
  const term = isFinite(termRaw) && termRaw > 0 ? Math.round(termRaw) : 0;
  const rate = isFinite(rateRaw) && rateRaw >= 0 ? rateRaw : 0;

  const catSel = document.getElementById("credit-category");
  const catId = catSel ? catSel.value : "";
  const cat = (state.categories || []).find(c => c.id === catId && c.type === "expense") || null;
  const catFields = cat
    ? { category: cat.name, categoryId: cat.id, categoryIcon: cat.icon || "landmark", categoryColor: cat.color || "#059669" }
    : { ...FALLBACK_CATEGORY };

  const sameKind = existing && kindOf(existing) === kind;
  const color = sameKind && existing.color ? existing.color : defaultColor(kind, name);
  const icon = defaultIcon(kind, name);
  const closed = left <= 0;
  let paidMonths = Math.max(0, Math.round(Number(existing && existing.paidMonths) || 0));
  if (term > 0) paidMonths = Math.min(paidMonths, term);

  const data = {
    name,
    bank,
    kind,
    amountTotal: round2(total),
    amountLeft: round2(left),
    monthlyPayment: round2(monthly),
    termMonths: term,
    rate,
    nextPaymentDate: next,
    currency: cur,
    icon,
    color,
    ...catFields,
    closed,
    closedAt: closed ? ((existing && existing.closedAt) || Date.now()) : null,
    updatedAt: Date.now()
  };

  if (existing) {
    data.paidMonths = paidMonths;
    try {
      await updateDoc(doc(getCreditCol(), existing.id), data);
      state.creditDocs = state.creditDocs.map(c => c.id === existing.id ? { ...c, ...data } : c);
      closeCreditForm();
      renderCredits();
    } catch (e) {
      alert("Ошибка сохранения: " + e.message);
    }
  } else {
    const docData = { ...data, paidMonths: 0, payments: [], createdAt: Date.now() };
    try {
      const ref = await addDoc(getCreditCol(), docData);
      state.creditDocs = [{ id: ref.id, ...docData }, ...state.creditDocs];
      closeCreditForm();
      renderCredits();
    } catch (e) {
      alert("Ошибка сохранения: " + e.message);
    }
  }
}

export async function removeCredit(c) {
  if (!c || !c.id) return;
  if (!confirm("Удалить обязательство «" + (c.name || "Кредит") + "»?")) return;
  try {
    await deleteDoc(doc(getCreditCol(), c.id));
    state.creditDocs = state.creditDocs.filter(x => x.id !== c.id);
    if (state.creditEditingId === c.id) closeCreditForm();
    renderCredits();
  } catch (e) {
    alert("Ошибка удаления: " + e.message);
  }
}

/* ===== Оплата платежа ===== */

let payCredit = null;
let payBusy = false;

function hideCreditPayError() {
  const el = document.getElementById("credit-pay-error");
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
}

function showCreditPayError(msg) {
  const el = document.getElementById("credit-pay-error");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
}

function updateCreditPayPreview() {
  const c = payCredit;
  if (!c) return;
  const input = document.getElementById("credit-pay-amount");
  const preview = document.getElementById("credit-pay-preview");
  const submit = document.getElementById("credit-pay-submit");
  if (!preview) return;
  const cur = curOf(c);
  const left = Math.max(0, Number(c.amountLeft) || 0);
  preview.classList.remove("ok", "warn");
  const raw = String(input && input.value != null ? input.value : "").trim().replace(",", ".");
  const val = parseFloat(raw);
  if (!raw || !isFinite(val) || val <= 0) {
    preview.textContent = "Введите сумму. Остаток долга: " + fmtSum(left, cur);
    if (submit) submit.textContent = "Оплатить";
    return;
  }
  if (val > left + 0.005) {
    preview.textContent = "Сумма больше остатка (" + fmtSum(left, cur) + ")";
    preview.classList.add("warn");
    if (submit) submit.textContent = "Оплатить";
    return;
  }
  const rest = Math.max(0, left - val);
  if (val >= left - 0.005) {
    preview.textContent = "Обязательство будет закрыто полностью ✓";
    preview.classList.add("ok");
  } else {
    preview.textContent = "Остаток после платежа: " + fmtSum(rest, cur) +
      " · следующий платёж " + shortDate(nextAfterPay(c.nextPaymentDate));
  }
  if (submit) submit.textContent = "Оплатить " + fmtSum(val, cur);
}

export function openCreditPay(c) {
  if (!c || c.closed) return;
  const ov = document.getElementById("credit-pay-overlay");
  if (!ov) return;
  payCredit = c;
  payBusy = false;
  const cur = curOf(c);
  const left = Math.max(0, Number(c.amountLeft) || 0);
  const monthly = Math.max(0, Number(c.monthlyPayment) || 0);
  const def = round2(Math.min(monthly > 0 ? monthly : left, left));

  const nameEl = document.getElementById("credit-pay-name");
  if (nameEl) nameEl.textContent = c.name || "Обязательство";
  const metaEl = document.getElementById("credit-pay-meta");
  if (metaEl) {
    const parts = [KIND[kindOf(c)].label];
    if (c.bank) parts.push(c.bank);
    const term = Math.max(0, Math.round(Number(c.termMonths) || 0));
    if (term > 0) parts.push("платёж " + Math.min(term, (Number(c.paidMonths) || 0) + 1) + " из " + term);
    metaEl.textContent = parts.join(" · ");
  }
  const restEl = document.getElementById("credit-pay-rest");
  if (restEl) restEl.textContent = fmtSum(left, cur);
  const curEl = document.getElementById("credit-pay-cur");
  if (curEl) curEl.textContent = cur;
  const input = document.getElementById("credit-pay-amount");
  if (input) input.value = String(def);
  const acc = document.getElementById("credit-pay-account");
  if (acc) acc.value = "card";
  const submit = document.getElementById("credit-pay-submit");
  if (submit) submit.disabled = false;
  hideCreditPayError();
  updateCreditPayPreview();
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => { if (input && ov.style.display === "flex") input.focus(); }, 60);
}

export function closeCreditPay() {
  const ov = document.getElementById("credit-pay-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  payCredit = null;
  payBusy = false;
  const creditsOv = document.getElementById("credits-overlay");
  if (!creditsOv || creditsOv.style.display !== "flex") document.body.classList.remove("sheet-open");
}

export async function submitCreditPay() {
  const current = payCredit ? (state.creditDocs || []).find(x => x.id === payCredit.id) || payCredit : null;
  const c = current;
  if (!c || payBusy) return;
  const input = document.getElementById("credit-pay-amount");
  const cur = curOf(c);
  const left = Math.max(0, Number(c.amountLeft) || 0);
  const val = round2(parseFloat(String(input && input.value != null ? input.value : "").trim().replace(",", ".")));
  if (!isFinite(val) || val <= 0) return showCreditPayError("Введите сумму больше нуля");
  if (val > left + 0.005) return showCreditPayError("Сумма больше остатка долга (" + fmtSum(left, cur) + ")");

  const accEl = document.getElementById("credit-pay-account");
  const account = accEl && ["card", "cash", "savings"].includes(accEl.value) ? accEl.value : "card";
  payBusy = true;
  const submit = document.getElementById("credit-pay-submit");
  if (submit) submit.disabled = true;
  hideCreditPayError();

  try {
    const now = Date.now();
    const fully = left - val <= 0.005;
    const newLeft = fully ? 0 : round2(left - val);
    const nextIso = fully ? (c.nextPaymentDate || "") : nextAfterPay(c.nextPaymentDate);
    const term = Math.max(0, Math.round(Number(c.termMonths) || 0));
    let paidMonths = Math.max(0, Math.round(Number(c.paidMonths) || 0)) + 1;
    if (term > 0) paidMonths = Math.min(paidMonths, term);
    const payments = Array.isArray(c.payments) ? c.payments.slice() : [];
    payments.push({ amount: val, at: now, account });

    const note = "Платёж: " + (c.name || "Кредит") + (c.bank ? " · " + c.bank : "");
    const txRef = await addDoc(getCol(), {
      account,
      type: "expense",
      amount: val,
      currency: cur,
      note,
      createdAt: now,
      category: c.category || FALLBACK_CATEGORY.category,
      categoryId: c.categoryId || null,
      categoryIcon: c.categoryIcon || FALLBACK_CATEGORY.categoryIcon,
      categoryColor: c.categoryColor || FALLBACK_CATEGORY.categoryColor,
      ...authorFields()
    });

    const patch = {
      amountLeft: newLeft,
      nextPaymentDate: nextIso,
      paidMonths,
      payments,
      closed: fully,
      closedAt: fully ? now : null,
      lastPaidAt: now,
      updatedAt: now
    };
    try {
      await updateDoc(doc(getCreditCol(), c.id), patch);
    } catch (e) {
      try { await deleteDoc(doc(getCol(), txRef.id)); } catch (_) {}
      throw e;
    }
    state.creditDocs = state.creditDocs.map(x => x.id === c.id ? { ...x, ...patch } : x);
    payBusy = false;
    closeCreditPay();
    renderCredits();
    refreshEventsCalendar();
  } catch (e) {
    payBusy = false;
    if (submit) submit.disabled = false;
    showCreditPayError("Не удалось сохранить платёж: " + (e && e.message ? e.message : "ошибка"));
  }
}

/* ===== Подписка ===== */

export function subscribeCredits() {
  if (state.unsubCredits) { state.unsubCredits(); state.unsubCredits = null; }
  state.creditDocs = [];
  renderCredits();
  if (!state.currentUser) return;
  state.unsubCredits = onSnapshot(query(getCreditCol(), orderBy("createdAt", "desc")), snap => {
    state.creditDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCredits();
  }, err => console.error("credits", err));
}

/* ===== Обработчики ===== */

const openBtn = document.getElementById("open-credits");
if (openBtn) openBtn.onclick = () => openCredits();

const closeBtn = document.getElementById("credits-close");
if (closeBtn) closeBtn.onclick = closeCredits;

const creditsOv = document.getElementById("credits-overlay");
if (creditsOv) creditsOv.onclick = e => { if (e.target.id === "credits-overlay") closeCredits(); };

const payOv = document.getElementById("credit-pay-overlay");
if (payOv) payOv.onclick = e => { if (e.target.id === "credit-pay-overlay") closeCreditPay(); };

const payClose = document.getElementById("credit-pay-close");
if (payClose) payClose.onclick = closeCreditPay;

const payAmount = document.getElementById("credit-pay-amount");
if (payAmount) {
  payAmount.addEventListener("input", () => {
    updateCreditPayPreview();
    hideCreditPayError();
  });
  payAmount.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitCreditPay();
    }
  });
}

const paySubmit = document.getElementById("credit-pay-submit");
if (paySubmit) paySubmit.onclick = submitCreditPay;

document.querySelectorAll("#credits-filter .credits-seg-btn").forEach(btn => {
  btn.onclick = () => {
    state.creditFilter = btn.dataset.creditFilter || "all";
    renderCredits();
  };
});

const closedToggle = document.getElementById("credits-closed-toggle");
if (closedToggle) {
  closedToggle.onclick = () => {
    state.creditsShowClosed = !state.creditsShowClosed;
    renderCredits();
  };
}

const addToggle = document.getElementById("credit-add-toggle");
if (addToggle) addToggle.onclick = () => openCreditForm(null);

document.querySelectorAll("#credit-kind .seg-btn").forEach(btn => {
  btn.onclick = () => {
    state.creditKind = btn.dataset.creditKind || "credit";
    syncCreditKindBtns();
  };
});

document.querySelectorAll("#credit-currency .seg-btn").forEach(btn => {
  btn.onclick = () => {
    state.creditCurrency = btn.dataset.creditCur || state.currency;
    syncCreditCurBtns();
  };
});

const saveBtn = document.getElementById("credit-save");
if (saveBtn) saveBtn.onclick = saveCredit;

const cancelBtn = document.getElementById("credit-cancel");
if (cancelBtn) cancelBtn.onclick = closeCreditForm;

const delBtn = document.getElementById("credit-delete");
if (delBtn) {
  delBtn.onclick = () => {
    const c = (state.creditDocs || []).find(x => x.id === state.creditEditingId);
    if (c) removeCredit(c);
  };
}

["credit-name", "credit-bank", "credit-total", "credit-left", "credit-monthly", "credit-term", "credit-rate", "credit-next"].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveCredit();
    }
  });
});
