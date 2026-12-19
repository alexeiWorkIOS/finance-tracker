/**
 * MyCashᵖʳᵒ: ui/cars.
 * Garage: the car list, the car card and the car form.
 */
import { addDoc, collection, db, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { getUserCol } from "../services/firestore.js";
import { esc, fmt } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { CAR_BRANDS, carBrandById, carIconHtml } from "../utils/carBrands.js";
import { dateInputToTs, tintHex } from "./pets.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";

export { CAR_BRANDS };

/** Тёмные фирменные цвета (Kia, Ford, Mazda…) на тёмной теме делаем светлыми. */
function isDarkTint(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 70;
}

/** Значок машины: вектор марки, а для старых записей — эмодзи. */
function paintCarIcon(el, icon, size) {
  const brand = carBrandById(icon);
  const svg = carIconHtml(icon, size);
  if (svg) {
    el.classList.toggle("car-logo-dark", !!brand && isDarkTint(brand.color));
    el.innerHTML = svg;
    return;
  }
  el.textContent = icon || "🚗";
}

export const CAR_EXPENSE_TYPES = [
  { id: "fuel", label: "Топливо", color: "#f59e0b" },
  { id: "service", label: "ТО", color: "#3b82f6" },
  { id: "repair", label: "Ремонт", color: "#ef4444" },
  { id: "insurance", label: "Страховка", color: "#8b5cf6" },
  { id: "tax", label: "Налог", color: "#64748b" },
  { id: "tires", label: "Шины", color: "#14b8a6" },
  { id: "other", label: "Другое", color: "#94a3b8" }
];

export const CAR_REMINDER_LABELS = { osago: "ОСАГО", tech: "Техосмотр", tires: "Шины" };

export const CAR_REMINDER_FIELDS = ["osago", "tech", "tires"];

export const getCarCol = () => getUserCol("cars");

export const getCarExpenseCol = () => getUserCol("carExpenses");

export function carExpenseType(id) { return CAR_EXPENSE_TYPES.find(t => t.id === id) || CAR_EXPENSE_TYPES[CAR_EXPENSE_TYPES.length - 1]; }

/** Сколько дней осталось до даты (строка YYYY-MM-DD). null — дата не задана. */
export function carDaysLeft(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!m) return null;
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const base = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - base) / 86400000);
}

/** Напоминания машины: сроки по датам и замена масла по пробегу. */
export function carReminders(c) {
  const out = [];
  if (!c) return out;
  CAR_REMINDER_FIELDS.forEach(k => {
    const d = carDaysLeft(c[k]);
    if (d === null) return;
    let text;
    if (d < 0) text = "просрочено на " + Math.abs(d) + " дн.";
    else if (d === 0) text = "сегодня";
    else text = "через " + d + " дн.";
    out.push({ id: k, label: CAR_REMINDER_LABELS[k], text, urgent: d <= 14 });
  });
  const oilKm = Number(c.oilKm) || 0;
  if (oilKm > 0) {
    const left = oilKm - (Number(c.mileage) || 0);
    const text = left <= 0 ? "пора менять" : left + " км";
    out.push({ id: "oil", label: "Масло", text, urgent: left <= 500 });
  }
  return out;
}

export function carExpenseTotal(carId) {
  return state.carExpenseDocs.filter(e => e.carId === carId).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
}

/** Сумма расходов на машину за текущий месяц. */
export function carMonthTotal(carId) {
  const now = new Date();
  return state.carExpenseDocs.filter(e => {
    if (e.carId !== carId) return false;
    const d = new Date(Number(e.date) || 0);
    return !isNaN(d.getTime()) && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
}

const MONTH_NAMES = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

function tsToDateInput(ts) {
  const d = new Date(Number(ts) || 0);
  if (isNaN(d.getTime())) return "";
  const p = n => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

let carDraft = { icon: "other", color: "#64748b" };
let carExpenseFilter = "all";
let editingExpenseId = null;

export function carById(id) { return state.carDocs.find(c => c.id === id); }

export function selectedCar() { return carById(state.selectedCarId); }

export function carWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "машина"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "машины"; return "машин"; }

export function mileageText(v) {
  const raw = String(v || "").replace(/[^\d]/g, "");
  if (!raw) return "";
  return Number(raw).toLocaleString("ru-RU") + " км";
}

/** Пробег и расход топлива: берём расходы с одометром, считаем разницу между заправками. */
export function carFuelStats(carId) {
  const all = state.carExpenseDocs.filter(e => e.carId === carId);
  const total = all.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const fuel = all.filter(e => Number(e.mileage) > 0).sort((a, b) => Number(a.mileage) - Number(b.mileage));
  if (fuel.length < 2) return { km: 0, liters: 0, per100: 0, perKm: 0, total, fuelCount: fuel.length };
  const km = Number(fuel[fuel.length - 1].mileage) - Number(fuel[0].mileage);
  const liters = fuel.slice(1).reduce((s, e) => s + (Number(e.liters) || 0), 0);
  return {
    km,
    liters,
    per100: km > 0 && liters > 0 ? (liters / km) * 100 : 0,
    perKm: km > 0 ? total / km : 0,
    total,
    fuelCount: fuel.length
  };
}

export function renderCarStats() {
  const el = document.getElementById("car-stats");
  const sub = document.getElementById("car-stats-sub");
  if (!el) return;
  const c = state.carAdding || state.editingCarId ? null : selectedCar();
  if (!c) { el.innerHTML = ""; if (sub) sub.textContent = ""; return; }
  const s = carFuelStats(c.id);
  const subParts = [];
  if (s.km > 0) subParts.push("за " + s.km.toLocaleString("ru-RU") + " км");
  if (s.fuelCount) subParts.push(s.fuelCount + " " + (s.fuelCount === 1 ? "заправка" : (s.fuelCount >= 2 && s.fuelCount <= 4 ? "заправки" : "заправок")));
  if (sub) sub.textContent = subParts.join(" · ");
  const monthSum = carMonthTotal(c.id);
  const rows = [
    ["Л/100 км", s.per100 ? s.per100.toFixed(1).replace(".", ",") : "—"],
    ["Цена км", s.perKm ? fmt(Math.round(s.perKm)) : "—"],
    ["За месяц", monthSum ? fmt(monthSum) : "—"]
  ];
  el.innerHTML = "";
  rows.forEach(([lbl, val]) => {
    const f = document.createElement("div");
    f.className = "car-field";
    f.innerHTML = "<span class='car-field-label'>" + esc(lbl) + "</span>" +
      "<span class='car-field-val'>" + esc(val) + "</span>";
    el.appendChild(f);
  });
}

export function renderCars() {
  renderCarSwitcher();
  renderCarCard();
  renderCarStats();
  renderCarExpenses();
  renderCarStrip();
  refreshEventsCalendar();
}

export function renderCarStrip() {
  const sub = document.getElementById("cars-strip-sub");
  if (!sub) return;
  if (!state.carDocs.length) { sub.textContent = "Машины, пробег и расходы"; return; }
  const c = selectedCar() || state.carDocs[0];
  const parts = [c.name || "Без названия"];
  const rem = carReminders(c);
  if (rem.length) {
    const r = rem.find(x => x.urgent) || rem[0];
    parts.push(r.label + " " + r.text);
  } else {
    const km = mileageText(c.mileage);
    if (km) parts.push(km);
    else if (state.carDocs.length > 1) parts.push(state.carDocs.length + " " + carWord(state.carDocs.length));
  }
  sub.textContent = parts.join(" · ");
}

export function renderCarSwitcher() {
  const el = document.getElementById("car-switcher");
  if (!el) return;
  if (!state.selectedCarId && state.carDocs.length) state.selectedCarId = state.carDocs[0].id;
  el.innerHTML = "";
  state.carDocs.forEach(c => {
    const b = document.createElement("button");
    b.className = "car-avatar-btn" + (c.id === state.selectedCarId ? " sel" : "");
    b.style.background = tintHex(c.color || "#f97316", 0.16);
    b.style.setProperty("--cc", c.color || "#f97316");
    b.title = c.name || "";
    b.style.color = c.color || "#f97316";
    const s = document.createElement("span");
    s.className = "car-avatar-emoji";
    paintCarIcon(s, c.icon, 28);
    b.appendChild(s);
    b.onclick = () => {
      if (state.selectedCarId !== c.id) {
        carExpenseFilter = "all";
        editingExpenseId = null;
        toggleCarExpenseForm(false);
      }
      state.selectedCarId = c.id;
      renderCars();
    };
    el.appendChild(b);
  });
  const add = document.createElement("button");
  add.className = "car-avatar-btn add";
  add.title = "Добавить машину";
  add.setAttribute("aria-label", "Добавить машину");
  add.innerHTML = svgIcon("plus", 22);
  add.onclick = startAddCar;
  el.appendChild(add);
}

export function renderCarCard() {
  const card = document.getElementById("car-card");
  const form = document.getElementById("car-form");
  const sections = document.getElementById("car-sections");
  const empty = document.getElementById("car-empty");
  if (!card || !form) return;
  if (state.carAdding || state.editingCarId) {
    card.style.display = "none";
    if (sections) sections.style.display = "none";
    if (empty) empty.style.display = "none";
    form.style.display = "block";
    fillCarForm();
    return;
  }
  const c = selectedCar();
  form.style.display = "none";
  if (!c) {
    card.style.display = "none";
    if (sections) sections.style.display = "none";
    if (empty) empty.style.display = "block";
    return;
  }
  if (empty) empty.style.display = "none";
  card.style.display = "block";
  if (sections) sections.style.display = "block";
  card.innerHTML = "";
  const top = document.createElement("div");
  top.className = "car-card-top";
  const av = document.createElement("span");
  av.className = "car-bigavatar";
  av.style.background = tintHex(c.color || "#f97316", 0.18);
  av.style.color = c.color || "#f97316";
  paintCarIcon(av, c.icon, 32);
  const name = document.createElement("div");
  name.className = "car-card-name";
  const subM = [c.year, c.plate].filter(Boolean).join(" · ");
  name.innerHTML = "<div class='car-name'>" + esc(c.name || "Без названия") + "</div>" +
    "<div class='car-subname'>" + esc(subM || "—") + "</div>";
  const actions = document.createElement("div");
  actions.className = "car-card-actions";
  const editBtn = document.createElement("button");
  editBtn.className = "car-act";
  editBtn.title = "Изменить";
  editBtn.setAttribute("aria-label", "Изменить машину");
  editBtn.innerHTML = svgIcon("pencil", 15);
  editBtn.onclick = () => startEditCar(c);
  const delBtn = document.createElement("button");
  delBtn.className = "car-act";
  delBtn.title = "Удалить";
  delBtn.setAttribute("aria-label", "Удалить машину");
  delBtn.innerHTML = svgIcon("trash-2", 15);
  delBtn.onclick = () => removeCar(c);
  actions.append(editBtn, delBtn);
  top.append(av, name, actions);
  card.appendChild(top);
  const fields = document.createElement("div");
  fields.className = "car-card-fields";
  [["Год", c.year], ["Номер", c.plate], ["Пробег", mileageText(c.mileage)]].forEach(([lbl, val]) => {
    const f = document.createElement("div");
    f.className = "car-field";
    f.innerHTML = "<span class='car-field-label'>" + esc(lbl) + "</span>" +
      "<span class='car-field-val'>" + esc(val || "—") + "</span>";
    fields.appendChild(f);
  });
  card.appendChild(fields);
  const spent = carExpenseTotal(c.id);
  if (spent > 0) {
    const month = carMonthTotal(c.id);
    const spend = document.createElement("div");
    spend.className = "car-spend";
    spend.innerHTML = "<span class='car-spend-label'>Потрачено на машину</span>" +
      "<span class='car-spend-val'>" + esc(fmt(spent)) + "</span>" +
      (month > 0 ? "<span class='car-spend-month'>в этом месяце " + esc(fmt(month)) + "</span>" : "");
    card.appendChild(spend);
  }
  renderCarReminders(card, carReminders(c));
}

function renderCarReminders(card, items) {
  if (!items.length) return;
  const box = document.createElement("div");
  box.className = "car-reminders";
  const head = document.createElement("div");
  head.className = "car-reminders-head";
  head.textContent = "Напоминания";
  box.appendChild(head);
  items.forEach(it => {
    const row = document.createElement("div");
    row.className = "car-reminder" + (it.urgent ? " urgent" : "");
    row.innerHTML = "<span class='car-reminder-dot'></span>" +
      "<span class='car-reminder-label'>" + esc(it.label) + "</span>" +
      "<span class='car-reminder-when'>" + esc(it.text) + "</span>";
    box.appendChild(row);
  });
  card.appendChild(box);
}

export function fillCarForm() {
  const grid = document.getElementById("car-icon-grid");
  if (grid) {
    grid.innerHTML = "";
    let cnHead = false;
    CAR_BRANDS.forEach(brand => {
      if (brand.cn && !cnHead) {
        cnHead = true;
        const sep = document.createElement("div");
        sep.className = "car-icon-sep";
        sep.textContent = "Китайские марки";
        grid.appendChild(sep);
      }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "car-icon-opt" + (brand.id === carDraft.icon ? " sel" : "");
      b.title = brand.name;
      b.setAttribute("aria-label", brand.name);
      b.style.setProperty("--cc", brand.color);
      b.style.background = tintHex(brand.color, 0.14);
      b.style.color = brand.color;
      b.classList.toggle("car-logo-dark", isDarkTint(brand.color));
      b.innerHTML = carIconHtml(brand.id, 26);
      b.onclick = () => { carDraft.icon = brand.id; carDraft.color = brand.color; fillCarForm(); };
      grid.appendChild(b);
    });
  }
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  const editing = state.editingCarId ? carById(state.editingCarId) : null;
  set("car-name", editing ? editing.name : "");
  set("car-year", editing ? editing.year : "");
  set("car-plate", editing ? editing.plate : "");
  set("car-mileage", editing ? editing.mileage : "");
  CAR_REMINDER_FIELDS.forEach(k => set("car-" + k, editing ? editing[k] : ""));
  set("car-oil-km", editing ? editing.oilKm : "");
}

export function startAddCar() {
  state.editingCarId = null;
  state.carAdding = true;
  carDraft = { icon: "other", color: "#64748b" };
  renderCars();
  const el = document.getElementById("car-name");
  if (el) el.focus();
}

export function startEditCar(c) {
  state.editingCarId = c.id;
  state.carAdding = false;
  carDraft = { icon: c.icon || "other", color: c.color || (carBrandById(c.icon) || {}).color || "#f97316" };
  renderCars();
}

export function cancelCarForm() {
  state.editingCarId = null;
  state.carAdding = false;
  renderCars();
}

export async function saveCar() {
  const name = document.getElementById("car-name").value.trim().slice(0, 40);
  if (!name) return alert("Введите марку и модель машины");
  const year = document.getElementById("car-year").value.trim().slice(0, 4);
  const plate = document.getElementById("car-plate").value.trim().slice(0, 12).toUpperCase();
  const mileage = String(document.getElementById("car-mileage").value || "").replace(/[^\d]/g, "").slice(0, 8);
  const data = { name, icon: carDraft.icon, color: carDraft.color, year, plate, mileage };
  CAR_REMINDER_FIELDS.forEach(k => {
    const el = document.getElementById("car-" + k);
    data[k] = el && carDaysLeft(el.value) !== null ? el.value : "";
  });
  data.oilKm = String(document.getElementById("car-oil-km").value || "").replace(/[^\d]/g, "").slice(0, 8);
  try {
    if (state.editingCarId) await updateDoc(doc(getCarCol(), state.editingCarId), data);
    else await addDoc(getCarCol(), { ...data, createdAt: Date.now() });
    state.editingCarId = null;
    state.carAdding = false;
    renderCars();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removeCar(c) {
  if (!confirm("Удалить машину «" + (c.name || "Без названия") + "»?")) return;
  try {
    await deleteDoc(doc(getCarCol(), c.id));
    if (state.selectedCarId === c.id) state.selectedCarId = null;
    renderCars();
  } catch (e) { alert("Ошибка удаления: " + e.message); }
}

function carMonthLabel(dt) {
  if (isNaN(dt.getTime())) return "";
  return MONTH_NAMES[dt.getMonth()] + " " + dt.getFullYear();
}

function renderCarBreakdown(items) {
  const wrap = document.getElementById("car-breakdown-wrap");
  const el = document.getElementById("car-breakdown");
  const sub = document.getElementById("car-breakdown-sub");
  if (!wrap || !el) return;
  const total = items.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const sums = {};
  items.forEach(e => { const t = carExpenseType(e.type); sums[t.id] = (sums[t.id] || 0) + (Number(e.amount) || 0); });
  const rows = CAR_EXPENSE_TYPES.filter(t => sums[t.id] > 0).sort((a, b) => sums[b.id] - sums[a.id]);
  if (!rows.length || total <= 0) { wrap.style.display = "none"; return; }
  wrap.style.display = "block";
  if (sub) sub.textContent = rows.length + " " + (rows.length === 1 ? "категория" : (rows.length >= 2 && rows.length <= 4 ? "категории" : "категорий"));
  el.innerHTML = "";
  rows.forEach(t => {
    const sum = sums[t.id];
    const pct = Math.round((sum / total) * 100);
    const row = document.createElement("div");
    row.className = "car-bd-row";
    row.style.setProperty("--c", t.color);
    row.innerHTML = "<div class='car-bd-top'><span class='car-bd-name'><i></i>" + esc(t.label) + "</span>" +
      "<span class='car-bd-val'>" + esc(fmt(sum)) + " <b>" + pct + "%</b></span></div>" +
      "<div class='car-bd-track'><i style='width:" + Math.max(2, pct) + "%'></i></div>";
    el.appendChild(row);
  });
}

export function renderCarExpenses() {
  const list = document.getElementById("car-expenses");
  const totalEl = document.getElementById("car-expenses-total");
  const filterEl = document.getElementById("car-filter");
  const bdWrap = document.getElementById("car-breakdown-wrap");
  if (!list) return;
  const c = selectedCar();
  list.innerHTML = "";
  if (filterEl) { filterEl.innerHTML = ""; filterEl.style.display = "none"; }
  if (totalEl) totalEl.textContent = c ? fmt(carExpenseTotal(c.id)) : "";
  if (!c || state.carAdding || state.editingCarId) {
    if (bdWrap) bdWrap.style.display = "none";
    return;
  }
  const items = state.carExpenseDocs.filter(e => e.carId === c.id)
    .sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));
  if (!items.length) {
    if (bdWrap) bdWrap.style.display = "none";
    list.innerHTML = "<div class='cars-empty'>Расходов пока нет.<br>Добавьте топливо, ТО или страховку.</div>";
    return;
  }
  renderCarBreakdown(items);
  const typeSums = {};
  items.forEach(e => { const t = carExpenseType(e.type); typeSums[t.id] = (typeSums[t.id] || 0) + (Number(e.amount) || 0); });
  const types = CAR_EXPENSE_TYPES.filter(t => typeSums[t.id] > 0);
  if (carExpenseFilter !== "all" && !typeSums[carExpenseFilter]) carExpenseFilter = "all";
  if (filterEl && types.length > 1) {
    filterEl.style.display = "flex";
    const mkChip = (id, label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "car-filter-chip" + (carExpenseFilter === id ? " sel" : "");
      b.textContent = label;
      b.onclick = () => { carExpenseFilter = id; renderCarExpenses(); };
      filterEl.appendChild(b);
    };
    mkChip("all", "Все");
    types.forEach(t => mkChip(t.id, t.label));
  }
  const shown = carExpenseFilter === "all" ? items : items.filter(e => carExpenseType(e.type).id === carExpenseFilter);
  const monthTotals = {};
  shown.forEach(e => {
    const dt = new Date(Number(e.date) || 0);
    const key = isNaN(dt.getTime()) ? "none" : dt.getFullYear() + "-" + dt.getMonth();
    monthTotals[key] = (monthTotals[key] || 0) + (Number(e.amount) || 0);
  });
  let lastKey = null;
  shown.forEach(e => {
    const t = carExpenseType(e.type);
    const dt = new Date(Number(e.date) || 0);
    const key = isNaN(dt.getTime()) ? "none" : dt.getFullYear() + "-" + dt.getMonth();
    if (key !== lastKey) {
      lastKey = key;
      const head = document.createElement("div");
      head.className = "car-month";
      head.innerHTML = "<span>" + esc(key === "none" ? "Без даты" : carMonthLabel(dt)) + "</span>" +
        "<span>" + esc(fmt(monthTotals[key] || 0)) + "</span>";
      list.appendChild(head);
    }
    const row = document.createElement("div");
    row.className = "car-expense";
    row.style.setProperty("--c", t.color);
    const dateStr = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    const liters = Number(e.liters) > 0 ? Number(e.liters).toLocaleString("ru-RU") + " л" : "";
    const title = [t.label, liters, e.note].filter(Boolean).join(" · ");
    row.innerHTML = "<span class='car-expense-dot'></span>" +
      "<div class='car-expense-main'><div class='car-expense-title'>" + esc(title) + "</div>" +
      "<div class='car-expense-date'>" + esc([dateStr, mileageText(e.mileage)].filter(Boolean).join(" · ")) + "</div></div>" +
      "<span class='car-expense-sum'>" + esc(fmt(Number(e.amount) || 0)) + "</span>" +
      "<span class='car-expense-acts'>" +
      "<button class='car-act car-exp-edit' title='Изменить' aria-label='Изменить расход'>" + svgIcon("pencil", 14) + "</button>" +
      "<button class='del' title='Удалить' aria-label='Удалить расход'>" + svgIcon("trash-2", 14) + "</button></span>";
    row.querySelector(".car-exp-edit").onclick = () => startEditCarExpense(e);
    row.querySelector(".del").onclick = () => removeCarExpense(e);
    list.appendChild(row);
  });
}

function clearCarExpenseForm() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set("car-expense-type", "fuel");
  set("car-expense-amount", "");
  set("car-expense-date", "");
  set("car-expense-note", "");
  set("car-expense-liters", "");
  set("car-expense-mileage", "");
}

export function startEditCarExpense(e) {
  editingExpenseId = e.id;
  toggleCarExpenseForm(true);
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set("car-expense-type", carExpenseType(e.type).id);
  set("car-expense-amount", Number(e.amount) || "");
  set("car-expense-date", tsToDateInput(e.date));
  set("car-expense-note", e.note || "");
  set("car-expense-liters", Number(e.liters) > 0 ? e.liters : "");
  set("car-expense-mileage", e.mileage || "");
  toggleFuelFields();
  const formEl = document.getElementById("car-expense-form");
  if (formEl && formEl.scrollIntoView) formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

export function toggleCarExpenseForm(show) {
  const formEl = document.getElementById("car-expense-form");
  const showBtn = document.getElementById("car-expense-show");
  if (!formEl || !showBtn) return;
  if (!show) editingExpenseId = null;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
  if (show) {
    const title = document.getElementById("car-expense-form-title");
    const saveBtn = document.getElementById("car-expense-add");
    if (title) title.textContent = editingExpenseId ? "Изменить расход" : "Новый расход";
    if (saveBtn) saveBtn.textContent = editingExpenseId ? "Сохранить" : "Добавить расход";
    toggleFuelFields();
  }
}

/** Поля литров и одометра нужны только для топлива. */
export function toggleFuelFields() {
  const box = document.getElementById("car-expense-fuel");
  const sel = document.getElementById("car-expense-type");
  if (!box || !sel) return;
  box.style.display = sel.value === "fuel" ? "block" : "none";
}

export async function addCarExpense() {
  const c = selectedCar();
  if (!c) return alert("Сначала добавьте машину");
  const type = document.getElementById("car-expense-type").value;
  const amount = Number(String(document.getElementById("car-expense-amount").value || "").replace(",", "."));
  const date = dateInputToTs(document.getElementById("car-expense-date").value) || Date.now();
  const note = document.getElementById("car-expense-note").value.trim().slice(0, 80);
  const liters = type === "fuel" ? Math.max(0, Number(String(document.getElementById("car-expense-liters").value || "").replace(",", ".")) || 0) : 0;
  const mileage = String(document.getElementById("car-expense-mileage").value || "").replace(/[^\d]/g, "").slice(0, 8);
  if (!amount || amount <= 0) return alert("Введите сумму расхода");
  const data = { carId: c.id, type, amount, date, note, liters, mileage };
  try {
    if (editingExpenseId) await updateDoc(doc(getCarExpenseCol(), editingExpenseId), data);
    else await addDoc(getCarExpenseCol(), { ...data, createdAt: Date.now() });
    if (mileage && Number(mileage) > Number(c.mileage || 0)) {
      await updateDoc(doc(getCarCol(), c.id), { mileage });
    }
    clearCarExpenseForm();
    toggleCarExpenseForm(false);
    renderCars();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removeCarExpense(e) {
  if (!confirm("Удалить расход «" + (e.note || carExpenseType(e.type).label) + "»?")) return;
  try { await deleteDoc(doc(getCarExpenseCol(), e.id)); } catch (err) { alert("Ошибка: " + err.message); }
}

export function openCars() {
  if (!state.currentUser) return;
  const ov = document.getElementById("cars-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.editingCarId = null;
  state.carAdding = false;
  carExpenseFilter = "all";
  editingExpenseId = null;
  clearCarExpenseForm();
  toggleCarExpenseForm(false);
  if (!state.selectedCarId && state.carDocs.length) state.selectedCarId = state.carDocs[0].id;
  renderCars();
  const sheet = ov.querySelector(".cars-sheet");
  if (sheet) sheet.scrollTop = 0;
}

export function closeCars() {
  const ov = document.getElementById("cars-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  state.editingCarId = null;
  state.carAdding = false;
  carExpenseFilter = "all";
  editingExpenseId = null;
}

export function subscribeCars() {
  if (state.unsubCars) { state.unsubCars(); state.unsubCars = null; }
  if (state.unsubCarExpenses) { state.unsubCarExpenses(); state.unsubCarExpenses = null; }
  state.carDocs = [];
  state.carExpenseDocs = [];
  renderCars();
  if (!state.currentUser) return;
  state.unsubCars = onSnapshot(query(getCarCol(), orderBy("createdAt", "asc")), snap => {
    state.carDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (state.selectedCarId && !carById(state.selectedCarId)) state.selectedCarId = state.carDocs.length ? state.carDocs[0].id : null;
    renderCars();
  }, err => console.error("cars", err));
  state.unsubCarExpenses = onSnapshot(query(getCarExpenseCol(), orderBy("date", "desc")), snap => {
    state.carExpenseDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCars();
  }, err => console.error("carExpenses", err));
}

document.getElementById("open-cars").onclick = openCars;

document.getElementById("cars-close").onclick = closeCars;

document.getElementById("cars-overlay").onclick = (e) => {
  if (e.target.id === "cars-overlay") closeCars();
};

document.getElementById("car-save").onclick = saveCar;

document.getElementById("car-cancel").onclick = cancelCarForm;

document.getElementById("car-name").addEventListener("keydown", e => { if (e.key === "Enter") saveCar(); });

document.getElementById("car-expense-add").onclick = addCarExpense;

document.getElementById("car-expense-cancel").onclick = () => toggleCarExpenseForm(false);

document.getElementById("car-expense-show").onclick = () => {
  editingExpenseId = null;
  clearCarExpenseForm();
  toggleCarExpenseForm(true);
};

document.getElementById("car-empty-add").onclick = startAddCar;

document.getElementById("car-expense-type").addEventListener("change", toggleFuelFields);
