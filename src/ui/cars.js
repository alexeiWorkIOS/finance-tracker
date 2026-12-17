/**
 * MyCashᵖʳᵒ: ui/cars.
 * Garage: the car list, the car card and the car form.
 */
import { addDoc, collection, db, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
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

export const getCarCol = () => collection(db, "users", state.currentUser.uid, "cars");

export const getCarExpenseCol = () => collection(db, "users", state.currentUser.uid, "carExpenses");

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

let carDraft = { icon: "other", color: "#64748b" };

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
  if (sub) sub.textContent = s.km > 0 ? "за " + s.km.toLocaleString("ru-RU") + " км" : "";
  const rows = [
    ["Л/100 км", s.per100 ? s.per100.toFixed(1).replace(".", ",") : "—"],
    ["Цена км", s.perKm ? fmt(Math.round(s.perKm)) : "—"],
    ["Заправки", s.fuelCount ? String(s.fuelCount) : "—"]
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
  const km = mileageText(c.mileage);
  if (km) parts.push(km);
  else if (state.carDocs.length > 1) parts.push(state.carDocs.length + " " + carWord(state.carDocs.length));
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
    b.onclick = () => { state.selectedCarId = c.id; renderCars(); };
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
  if (!card || !form) return;
  if (state.carAdding || state.editingCarId) {
    card.style.display = "none";
    if (sections) sections.style.display = "none";
    form.style.display = "block";
    fillCarForm();
    return;
  }
  const c = selectedCar();
  form.style.display = "none";
  if (!c) {
    card.style.display = "none";
    if (sections) sections.style.display = "none";
    return;
  }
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

export function renderCarExpenses() {
  const list = document.getElementById("car-expenses");
  const totalEl = document.getElementById("car-expenses-total");
  if (!list) return;
  const c = selectedCar();
  list.innerHTML = "";
  if (totalEl) totalEl.textContent = c ? fmt(carExpenseTotal(c.id)) : "";
  if (!c || state.carAdding || state.editingCarId) return;
  const items = state.carExpenseDocs.filter(e => e.carId === c.id)
    .sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));
  if (!items.length) {
    list.innerHTML = "<div class='cars-empty'>Расходов пока нет.<br>Добавьте топливо, ТО или страховку.</div>";
    return;
  }
  items.forEach(e => {
    const t = carExpenseType(e.type);
    const row = document.createElement("div");
    row.className = "car-expense";
    row.style.setProperty("--c", t.color);
    const dt = new Date(Number(e.date) || 0);
    const dateStr = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
    const liters = Number(e.liters) > 0 ? Number(e.liters).toLocaleString("ru-RU") + " л" : "";
    const title = [t.label, liters, e.note].filter(Boolean).join(" · ");
    row.innerHTML = "<span class='car-expense-dot'></span>" +
      "<div class='car-expense-main'><div class='car-expense-title'>" + esc(title) + "</div>" +
      "<div class='car-expense-date'>" + esc([dateStr, mileageText(e.mileage)].filter(Boolean).join(" · ")) + "</div></div>" +
      "<span class='car-expense-sum'>" + esc(fmt(Number(e.amount) || 0)) + "</span>" +
      "<button class='del' title='Удалить' aria-label='Удалить расход'>" + svgIcon("trash-2", 14) + "</button>";
    row.querySelector(".del").onclick = () => removeCarExpense(e);
    list.appendChild(row);
  });
}

export function toggleCarExpenseForm(show) {
  const formEl = document.getElementById("car-expense-form");
  const showBtn = document.getElementById("car-expense-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
  if (show) toggleFuelFields();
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
  const data = { carId: c.id, type, amount, date, note };
  if (liters) data.liters = liters;
  if (mileage) data.mileage = mileage;
  try {
    await addDoc(getCarExpenseCol(), { ...data, createdAt: Date.now() });
    if (mileage && Number(mileage) > Number(c.mileage || 0)) {
      await updateDoc(doc(getCarCol(), c.id), { mileage });
    }
    document.getElementById("car-expense-amount").value = "";
    document.getElementById("car-expense-date").value = "";
    document.getElementById("car-expense-note").value = "";
    document.getElementById("car-expense-liters").value = "";
    document.getElementById("car-expense-mileage").value = "";
    toggleCarExpenseForm(false);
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

document.getElementById("car-expense-show").onclick = () => toggleCarExpenseForm(true);

document.getElementById("car-expense-type").addEventListener("change", toggleFuelFields);
