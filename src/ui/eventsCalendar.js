/**
 * MyCashᵖʳᵒ: ui/eventsCalendar.
 * Месячный календарь событий: регулярные платежи, сроки машины, долги с датой,
 * события питомцев и свои события с повтором.
 */
import { addDoc, collection, db, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { getUserCol } from "../services/firestore.js";
import { esc, fmt } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

const ACC_LABEL = { card: "Карта", cash: "Наличка", savings: "Копилка" };
const CAR_FIELDS = [["osago", "ОСАГО"], ["tech", "Техосмотр"], ["tires", "Шины"]];
const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const COLOR = { recurring: "#8b5cf6", car: "#f97316", debt: "#ef4444", credit: "#059669", pet: "#10b981", custom: "#3b82f6", profile: "#ec4899" };
const KIND_ORDER = { holiday: -1, recurring: 0, credit: 1, car: 2, debt: 3, utility: 4, pet: 5, profile: 6, custom: 7 };
const CAT_STYLE = {
  holiday: { color: "#f59e0b", icon: "sparkles" },
  recurring: { color: COLOR.recurring, icon: "calendar-clock" },
  credit: { color: COLOR.credit, icon: "credit-card" },
  car: { color: COLOR.car, icon: "car" },
  pet: { color: COLOR.pet, icon: "paw-print" },
  debt: { color: COLOR.debt, icon: "hand-coins" },
  birthday: { color: COLOR.profile, icon: "cake" },
  custom: { color: COLOR.custom, icon: "bell" }
};
const CAT_LABEL = { holiday: "Праздник", recurring: "Регулярный платёж", credit: "Кредиты и рассрочки", car: "Машина", pet: "Питомцы", debt: "Долг", birthday: "День рождения", custom: "Своё событие" };

/* Большие праздники: показываются в календаре каждый год с красивыми иконками */
const HOLIDAYS = [
  { key: "newyear", m: 0, d: 1, title: "Новый год", sub: "Праздничный день", color: "#e11d48" },
  { key: "christmas", m: 0, d: 7, title: "Рождество Христово", sub: "Праздничный день", color: "#0ea5e9" },
  { key: "defender", m: 1, d: 23, title: "День защитника Отечества", sub: "Праздничный день", color: "#2563eb" },
  { key: "march8", m: 2, d: 8, title: "8 Марта", sub: "Международный женский день", color: "#db2777" },
  { key: "spring", m: 4, d: 1, title: "Праздник Весны и Труда", sub: "Первомай", color: "#16a34a" },
  { key: "victory", m: 4, d: 9, title: "День Победы", sub: "Праздничный день", color: "#dc2626" },
  { key: "russia", m: 5, d: 12, title: "День России", sub: "Праздничный день", color: "#2563eb" },
  { key: "unity", m: 10, d: 4, title: "День народного единства", sub: "Праздничный день", color: "#e11d48" }
];

const HOLIDAY_ICONS = {
  newyear: `<path d="M12 3.6 9.1 8h5.8z" fill="#34d399"/><path d="M12 7 7.2 12.3h9.6z" fill="#10b981"/><path d="M12 10.4 4.9 16.8h14.2z" fill="#059669"/><rect x="10.5" y="16.4" width="3" height="4.2" rx=".9" fill="#92400e"/><path d="M12 1.5l.75 1.55 1.7.22-1.25 1.18.33 1.7L12 5.3l-1.53.85.33-1.7-1.25-1.18 1.7-.22z" fill="#fbbf24"/><circle cx="9.5" cy="12.7" r=".85" fill="#fde047"/><circle cx="14.2" cy="14.3" r=".9" fill="#fb7185"/><circle cx="12.1" cy="9.1" r=".8" fill="#fef08a"/>`,
  christmas: `<g stroke="#0ea5e9" stroke-width="1.7" stroke-linecap="round"><path d="M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17"/></g><g stroke="#38bdf8" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 4.2 3 2.4 3-2.4M9 19.8l3-2.4 3 2.4M4.4 10.1l3.3.8-.9-3.2M19.6 13.9l-3.3-.8.9 3.2M19.6 10.1l-3.3.8.9-3.2M4.4 13.9l3.3-.8-.9 3.2"/></g><circle cx="12" cy="12" r="2.5" fill="#fbbf24" stroke="#f59e0b" stroke-width=".8"/>`,
  defender: `<path d="M12 2.2 4.6 5v6.1c0 4.4 3 7.6 7.4 10.7 4.4-3.1 7.4-6.3 7.4-10.7V5z" fill="#3b82f6" stroke="#1d4ed8" stroke-width="1.1" stroke-linejoin="round"/><path d="M12 8.1l1.25 2.5 2.75.4-2 1.95.47 2.75L12 14.4l-2.47 1.3.47-2.75-2-1.95 2.75-.4z" fill="#fde047" stroke="#f59e0b" stroke-width=".5"/>`,
  march8: `<path d="M12 13.2v8.2" stroke="#16a34a" stroke-width="1.8" stroke-linecap="round"/><path d="M12 20.6c-2.6-1.6-4.8-1.1-6 .3 1.7 1.2 4 .9 6-.3z" fill="#22c55e"/><path d="M12 20.6c2.6-1.6 4.8-1.1 6 .3-1.7 1.2-4 .9-6-.3z" fill="#22c55e"/><path d="M12 4c-1 1.2-1.5 2.3-1.5 3.4C9.4 6.6 8.5 6.2 7.4 6.2v3.2c0 2.5 2.1 4.2 4.6 4.2s4.6-1.7 4.6-4.2V6.2c-1.1 0-2 .4-3.1 1.2 0-1.1-.5-2.2-1.5-3.4z" fill="#f472b6" stroke="#db2777" stroke-width=".8" stroke-linejoin="round"/><path d="M12 6.6v6.5" stroke="#db2777" stroke-opacity=".45" stroke-width=".9" stroke-linecap="round"/>`,
  spring: `<g stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round"><path d="M12 2.4v2M12 17.6v2M3.4 11h2M18.6 11h2M5.9 4.9l1.5 1.5M16.6 15.6l1.5 1.5M18.1 4.9l-1.5 1.5M7.4 15.6l-1.5 1.5"/></g><circle cx="12" cy="11" r="4.4" fill="#fbbf24" stroke="#f59e0b" stroke-width="1"/><path d="M7 20.8c1.8-2.4 4.1-3 6.6-2.6-.6 2.2-3 3.6-6.6 2.6z" fill="#22c55e"/>`,
  victory: `<path d="M12 2.2l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 16.4 6.4 19.5l1.2-6.3L3 8.8l6.3-.8z" fill="#ef4444" stroke="#fbbf24" stroke-width="1.3" stroke-linejoin="round"/><circle cx="12" cy="11.3" r="2.1" fill="#fde047" opacity=".92"/>`,
  russia: `<path d="M5.2 3.4v17.2" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/><path d="M5.5 4.2C9 2.9 13.5 3.1 18.5 4.2v3.6C13.5 6.7 9 6.5 5.5 7.8z" fill="#f8fafc"/><path d="M5.5 7.8C9 6.5 13.5 6.7 18.5 7.8v3.5C13.5 10.2 9 10 5.5 11.3z" fill="#2563eb"/><path d="M5.5 11.3C9 10 13.5 10.2 18.5 11.3v3.5C13.5 13.7 9 13.5 5.5 14.8z" fill="#dc2626"/>`,
  unity: `<defs><clipPath id="__HZ__"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></clipPath></defs><g clip-path="url(#__HZ__)"><rect x="2" y="3" width="20" height="6" fill="#f8fafc"/><rect x="2" y="9" width="20" height="6" fill="#2563eb"/><rect x="2" y="15" width="20" height="7" fill="#dc2626"/></g><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="none" stroke="#1e293b" stroke-opacity=".25" stroke-width=".8"/>`
};

let holidaySvgUid = 0;
function holidayIconSvg(key, size) {
  let body = HOLIDAY_ICONS[key] || HOLIDAY_ICONS.newyear;
  if (body.indexOf("__HZ__") >= 0) body = body.replace(/__HZ__/g, "hzHeart" + (++holidaySvgUid));
  const s = size || 18;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
}

const start = new Date();
let viewYear = start.getFullYear();
let viewMonth = start.getMonth();
let selectedDay = start.getDate();
let evView = "calendar";
let evFilter = "all";
let unsubEvents = null;
let eventsUid = "";
let editId = null;

function pad2(n) { return String(n).padStart(2, "0"); }
function dateKey(y, m, d) { return y + "-" + pad2(m + 1) + "-" + pad2(d); }
function todayParts() { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }; }

function parseDateStr(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function daysDiff(y, m, d) {
  const t = todayParts();
  return Math.round((Date.UTC(y, m, d) - Date.UTC(t.y, t.m, t.d)) / 86400000);
}

/* ===== Отметка «выполнено» (локально для устройства) ===== */

function doneStoreKey() { return "evDone:" + (state.currentUser ? state.currentUser.uid : "guest"); }

function loadDone() {
  try {
    const obj = JSON.parse(localStorage.getItem(doneStoreKey()) || "{}");
    return obj && typeof obj === "object" ? obj : {};
  } catch (e) { return {}; }
}

function isDone(key) { return !!loadDone()[key]; }

function toggleDone(key) {
  const map = loadDone();
  if (map[key]) delete map[key];
  else map[key] = Date.now();
  const cut = Date.now() - 90 * 86400000;
  Object.keys(map).forEach(k => { if (Number(map[k]) < cut) delete map[k]; });
  try { localStorage.setItem(doneStoreKey(), JSON.stringify(map)); } catch (e) {}
  refreshEventsCalendar();
}

/* ===== Свои события: users/<uid>/events ===== */

function getEventCol() { return getUserCol("events"); }

function eventsScopeKey() { return state.currentUser.uid + "|" + (state.syncCode || ""); }

function ensureEventsSub() {
  if (!state.currentUser) return;
  const key = eventsScopeKey();
  if (eventsUid === key && unsubEvents) return;
  if (unsubEvents) { unsubEvents(); unsubEvents = null; }
  eventsUid = key;
  state.eventDocs = [];
  try {
    unsubEvents = onSnapshot(query(getEventCol(), orderBy("createdAt", "asc")), snap => {
      state.eventDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      refreshEventsCalendar();
    }, err => console.error("events", err));
  } catch (e) { console.error("events sub", e); }
}

export function unsubscribeCustomEvents() {
  if (unsubEvents) { unsubEvents(); unsubEvents = null; }
  eventsUid = "";
  state.eventDocs = [];
}

/* ===== Сбор событий ===== */

/** Своё событие про день рождения: показываем его розовым с иконкой торта. */
function isBirthdayTitle(title) {
  return /день\s+рожд|birthday/i.test(String(title || ""));
}

function customEventDay(ev, y, m, dim) {
  const base = parseDateStr(ev.date);
  if (!base) return null;
  const repeat = ev.repeat || "none";
  if (repeat === "monthly") return Math.min(base.d, dim);
  if (repeat === "yearly") return base.m === m ? Math.min(base.d, dim) : null;
  return base.y === y && base.m === m ? base.d : null;
}

/** События за месяц: ключ — число месяца, значение — список событий. */
export function eventsForMonth(y, m) {
  const map = {};
  const dim = new Date(y, m + 1, 0).getDate();
  const add = (day, ev) => {
    if (day < 1 || day > dim) return;
    ev.y = y; ev.m = m; ev.d = day;
    ev.doneKey = ev.kind + ":" + ev.id + ":" + dateKey(y, m, day);
    ev.done = isDone(ev.doneKey);
    if (!ev.cat) ev.cat = ev.kind;
    if (ev.overdue === undefined) ev.overdue = false;
    if (!ev.done && ev.overdue) ev.c = "#ef4444";
    (map[day] = map[day] || []).push(ev);
  };

  HOLIDAYS.forEach(h => {
    if (h.m !== m) return;
    add(h.d, {
      kind: "holiday", id: "holiday_" + h.key, icon: "sparkles", color: h.color,
      title: h.title, sub: h.sub,
      holidayKey: h.key, link: { type: "holiday" }
    });
  });

  (state.recDocs || []).forEach(r => {
    if (!r || r.paused) return;
    const day = Math.min(Math.max(1, Math.round(Number(r.day) || 1)), dim);
    const acc = ACC_LABEL[r.account || "card"] || ACC_LABEL.card;
    add(day, {
      kind: "recurring", id: r.id, icon: "calendar-clock", color: COLOR.recurring,
      title: r.note || r.category || "Платёж",
      sub: "Каждый месяц, " + day + " числа · " + acc,
      amount: Number(r.amount) || 0, sumText: fmt(Number(r.amount) || 0),
      income: r.type === "income",
      link: { type: "recurring", id: r.id }
    });
  });

  (state.creditDocs || []).forEach(c => {
    if (!c || c.closed) return;
    const dt = parseDateStr(c.nextPaymentDate);
    if (!dt || dt.y !== y || dt.m !== m) return;
    const days = daysDiff(y, m, dt.d);
    const overdue = days < 0;
    const cur = c.currency || state.currency;
    const monthly = Math.max(0, Number(c.monthlyPayment) || 0);
    const term = Math.max(0, Math.round(Number(c.termMonths) || 0));
    const paid = Math.max(0, Math.round(Number(c.paidMonths) || 0));
    const subParts = [];
    if (c.bank) subParts.push(c.bank);
    if (term > 0) subParts.push("платёж " + Math.min(term, paid + 1) + " из " + term);
    if (overdue) subParts.push("просрочено на " + Math.abs(days) + " дн.");
    if (!subParts.length) subParts.push("Платёж по обязательству");
    add(dt.d, {
      kind: "credit", cat: "credit", id: c.id, icon: c.icon || "credit-card",
      color: c.color || COLOR.credit,
      title: c.name || "Кредит",
      sub: subParts.join(" · "),
      amount: monthly, sumText: fmt(monthly, cur),
      income: false, overdue,
      link: { type: "credit", creditId: c.id }
    });
  });

  (state.carDocs || []).forEach(c => {
    CAR_FIELDS.forEach(([field, label]) => {
      const dt = parseDateStr(c[field]);
      if (!dt || dt.y !== y || dt.m !== m) return;
      const days = daysDiff(y, m, dt.d);
      const overdue = days < 0;
      add(dt.d, {
        kind: "car", id: c.id + "_" + field, icon: "car", color: COLOR.car,
        title: label,
        sub: (c.name || "Машина") + (c.plate ? " · " + c.plate : "") +
          (overdue ? " · просрочено на " + Math.abs(days) + " дн." : ""),
        overdue,
        link: { type: "car", carId: c.id, field }
      });
    });
  });

  (state.debtDocs || []).forEach(d => {
    if (!d || d.paid) return;
    const dt = parseDateStr(d.dueDate);
    if (!dt || dt.y !== y || dt.m !== m) return;
    const days = daysDiff(y, m, dt.d);
    const overdue = days < 0;
    const borrowed = d.type === "borrowed";
    const cur = d.currency || state.currency;
    const person = d.person || "Без имени";
    add(dt.d, {
      kind: "debt", id: d.id, icon: "hand-coins", color: COLOR.debt,
      title: "Долг: " + person,
      sub: (borrowed ? "Я должен" : "Мне должны") +
        (overdue ? " · просрочено на " + Math.abs(days) + " дн." : "") +
        (d.note ? " · " + d.note : ""),
      amount: Number(d.amount) || 0, sumText: fmt(Number(d.amount) || 0, cur),
      income: !borrowed, overdue,
      link: { type: "debt", id: d.id }
    });
  });

  const petRepeatText = r => r === "monthly" ? "Каждый месяц" : r === "yearly" ? "Каждый год" : "";
  (state.petEventDocs || []).forEach(e => {
    const ts = Number(e.date) || 0;
    if (!ts) return;
    const dt = new Date(ts);
    const rep = e.repeat || "none";
    let day = null;
    if (rep === "monthly") day = Math.min(dt.getDate(), dim);
    else if (rep === "yearly") day = dt.getMonth() === m ? Math.min(dt.getDate(), dim) : null;
    else day = dt.getFullYear() === y && dt.getMonth() === m ? dt.getDate() : null;
    if (!day) return;
    const p = (state.petDocs || []).find(x => x.id === e.petId);
    const petName = p ? [(p.avatar || ""), (p.name || "Питомец")].filter(Boolean).join(" ") : "Питомец";
    const days = daysDiff(y, m, day);
    const overdue = days < 0 && rep === "none";
    const subParts = [petName];
    if (petRepeatText(rep)) subParts.push(petRepeatText(rep));
    if (overdue) subParts.push("просрочено на " + Math.abs(days) + " дн.");
    add(day, {
      kind: "pet", cat: "pet", id: e.id, icon: "paw-print", color: COLOR.pet,
      title: e.title || "Событие", sub: subParts.join(" · "), overdue,
      link: { type: "pet", petId: e.petId }
    });
  });

  const petYearsWord = n => { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "год"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "года"; return "лет"; };
  (state.petDocs || []).forEach(p => {
    const bm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(p.birthDate || ""));
    if (!bm) return;
    if (Number(bm[2]) - 1 !== m) return;
    const day = Math.min(Math.max(1, Number(bm[3]) || 1), dim);
    const age = y - Number(bm[1]);
    const petName = [p.avatar || "", p.name || "Питомец"].filter(Boolean).join(" ");
    add(day, {
      kind: "pet", cat: "pet", id: "petbday-" + p.id, icon: "cake", color: COLOR.profile,
      title: "День рождения: " + (p.name || "Питомец"),
      sub: petName + (age >= 0 && age <= 40 ? " · " + age + " " + petYearsWord(age) : ""),
      link: { type: "pet", petId: p.id }
    });
  });

  const bd = parseDateStr(state.birthday);
  if (bd && bd.m === m) {
    const day = Math.min(bd.d, dim);
    const age = y - bd.y;
    add(day, {
      kind: "profile", cat: "birthday", id: "me", icon: "cake", color: COLOR.profile,
      title: "День рождения",
      sub: "Мой день рождения" + (age >= 0 && age <= 120 ? " · " + age + " лет" : ""),
      link: { type: "profile" }
    });
  }

  (state.eventDocs || []).forEach(e => {
    const day = customEventDay(e, y, m, dim);
    if (!day) return;
    const days = daysDiff(y, m, day);
    const overdue = days < 0;
    const repeat = e.repeat || "none";
    const repeatText = repeat === "monthly" ? "Каждый месяц" : repeat === "yearly" ? "Каждый год" : "";
    const cat = CAT_STYLE[e.cat] ? e.cat : (isBirthdayTitle(e.title) ? "birthday" : "custom");
    const style = CAT_STYLE[cat];
    const subParts = [CAT_LABEL[cat] || "Своё событие"];
    if (repeatText) subParts.push(repeatText);
    if (e.remind === false) subParts.push("без напоминания");
    if (overdue) subParts.push("просрочено на " + Math.abs(days) + " дн.");
    add(day, {
      kind: "custom", cat, id: e.id, icon: style.icon, color: style.color,
      title: e.title || "Событие", sub: subParts.join(" · "),
      overdue,
      link: { type: "custom", id: e.id }
    });
  });

  Object.keys(map).forEach(day => {
    map[day].sort((a, b) => (a.done - b.done) || (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]));
  });
  return map;
}

function dayTitle(y, m, d) {
  const s = new Date(y, m, d).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function relDaysText(days) {
  if (days < 0) return "просрочено на " + Math.abs(days) + " дн.";
  if (days === 0) return "сегодня";
  if (days === 1) return "завтра";
  return "через " + days + " дн.";
}

/* ===== Строка события ===== */

function buildRow(ev) {
  const row = document.createElement("div");
  const overdue = ev.overdue && !ev.done;
  const isHoliday = ev.kind === "holiday";
  row.className = "ev-row" + (ev.done ? " done" : "") + (overdue ? " overdue" : "") + (isHoliday ? " holiday" : "");
  row.style.setProperty("--c", overdue ? "#ef4444" : ev.color);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ev-row-open";
  let sum = "";
  if (ev.sumText !== undefined) {
    sum = "<span class='ev-row-sum " + (ev.income ? "inc" : "exp") + "'>" +
      (ev.income ? "+" : "−") + esc(ev.sumText) + "</span>";
  }
  const ico = isHoliday ? holidayIconSvg(ev.holidayKey, 20) : svgIcon(ev.icon, 16);
  btn.innerHTML = "<span class='ev-row-ico'>" + ico + "</span>" +
    "<div class='ev-row-main'><div class='ev-row-title'>" + esc(ev.title) +
    (overdue ? " <span class='ev-row-flag'>просрочено</span>" : "") + "</div>" +
    "<div class='ev-row-sub'>" + esc(ev.sub) + "</div></div>" + sum;
  btn.onclick = () => { if (!isHoliday) openEvent(ev); };
  row.appendChild(btn);

  if (!isHoliday) {
    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "ev-done-btn" + (ev.done ? " on" : "");
    doneBtn.title = ev.done ? "Выполнено — нажмите, чтобы вернуть" : "Отметить выполненным";
    doneBtn.setAttribute("aria-label", ev.done ? "Снять отметку «выполнено»" : "Отметить событие выполненным");
    doneBtn.innerHTML = svgIcon("check", 14);
    doneBtn.onclick = (e) => { e.stopPropagation(); toggleDone(ev.doneKey); };
    row.appendChild(doneBtn);
  }
  return row;
}

function openEvent(ev) {
  const link = ev.link || {};
  if (link.type === "custom") { openEventForm(ev.id); return; }
  if (link.type === "recurring") {
    ["events-view", "payments-view"].forEach(id => {
      const view = document.getElementById(id);
      if (view) view.style.display = "none";
    });
    document.getElementById("app-view").style.display = "block";
    const card = document.getElementById("rec-card");
    if (card && card.style.display !== "none") {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.add("ev-flash");
      setTimeout(() => card.classList.remove("ev-flash"), 1400);
    }
    return;
  }
  if (link.type === "car") {
    if (link.carId) state.selectedCarId = link.carId;
    import("./cars.js").then(m => m.openCars()).catch(() => {});
    return;
  }
  if (link.type === "pet") {
    if (link.petId) state.selectedPetId = link.petId;
    import("./pets.js").then(m => m.openPets()).catch(() => {});
    return;
  }
  if (link.type === "debt") {
    import("./debts.js").then(m => m.openDebts()).catch(() => {});
    return;
  }
  if (link.type === "credit") {
    import("./credits.js").then(m => m.openCredits(link.creditId)).catch(() => {});
    return;
  }
  if (link.type === "property") {
    import("./property.js").then(m => m.openProperty()).catch(() => {});
    return;
  }
  if (link.type === "profile") {
    ["events-view", "payments-view"].forEach(id => {
      const view = document.getElementById(id);
      if (view) view.style.display = "none";
    });
    document.getElementById("profile-view").style.display = "block";
    import("../services/data.js").then(m => m.fillProfileFields()).catch(() => {});
    window.scrollTo(0, 0);
  }
}

/* ===== Фильтр по категориям ===== */

function getFilteredMonth(y, m) {
  const raw = eventsForMonth(y, m);
  if (evFilter === "all") return raw;
  const out = {};
  Object.keys(raw).forEach(day => {
    const list = raw[day].filter(ev => ev.cat === evFilter);
    if (list.length) out[day] = list;
  });
  return out;
}

/* ===== Вид «Неделя» ===== */

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function startOfWeek(y, m, d) {
  const dt = new Date(y, m, d);
  const dow = (dt.getDay() + 6) % 7;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - dow);
}

function renderWeekGrid(today) {
  const grid = document.getElementById("ev-week");
  const rangeEl = document.getElementById("ev-week-range");
  if (!grid) return;
  const ws = startOfWeek(viewYear, viewMonth, selectedDay);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i);
    days.push({ y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() });
  }
  if (rangeEl) {
    const a = days[0], b = days[6];
    if (a.m === b.m) rangeEl.textContent = a.d + " – " + b.d + " " + MONTHS[b.m].toLowerCase();
    else rangeEl.textContent = a.d + " " + MONTHS[a.m].toLowerCase().slice(0, 3) + ". – " + b.d + " " + MONTHS[b.m].toLowerCase().slice(0, 3) + ".";
  }
  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  days.forEach((x, i) => {
    const events = getFilteredMonth(x.y, x.m)[x.d] || [];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ev-wday";
    const isSel = x.y === viewYear && x.m === viewMonth && x.d === selectedDay;
    const isToday = x.y === today.y && x.m === today.m && x.d === today.d;
    if (events.length) btn.classList.add("has-ev");
    if (events.some(ev => ev.overdue && !ev.done)) btn.classList.add("has-overdue");
    if (isToday) btn.classList.add("today");
    if (isSel) btn.classList.add("sel");
    let dots = "";
    events.slice(0, 3).forEach(ev => {
      const c = ev.overdue && !ev.done ? "#ef4444" : ev.color;
      dots += "<i style='background:" + c + "'></i>";
    });
    btn.innerHTML = "<span class='wname'>" + WEEKDAYS[i] + "</span><span class='wnum'>" + x.d + "</span><span class='wdots'>" + dots + "</span>";
    btn.setAttribute("aria-label", dayTitle(x.y, x.m, x.d) + ", событий: " + events.length);
    btn.onclick = () => {
      viewYear = x.y; viewMonth = x.m; selectedDay = x.d;
      renderEventsCalendar();
    };
    frag.appendChild(btn);
  });
  grid.appendChild(frag);
}

function shiftWeek(delta) {
  const d = new Date(viewYear, viewMonth, selectedDay + delta * 7);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  selectedDay = d.getDate();
  renderEventsCalendar();
}

/* ===== Блок «Скоро» ===== */

function collectSoon() {
  const t = todayParts();
  const out = [];
  for (let step = -1; step <= 2; step++) {
    const dt = new Date(t.y, t.m + step, 1);
    const y = dt.getFullYear(), m = dt.getMonth();
    const map = getFilteredMonth(y, m);
    Object.keys(map).forEach(day => {
      const d = Number(day);
      const diff = daysDiff(y, m, d);
      if (diff > 62 || diff < -31) return;
      map[day].forEach(ev => out.push({ ev, diff, y, m, d }));
    });
  }
  return out;
}

function renderSoon() {
  const card = document.getElementById("ev-soon-card");
  const listEl = document.getElementById("ev-soon-list");
  const subEl = document.getElementById("ev-soon-sub");
  const todayListEl = document.getElementById("ev-today-list");
  const todayDateEl = document.getElementById("ev-today-date");
  const sepEl = document.getElementById("ev-soon-sep");
  const headEl = document.getElementById("ev-soon-head");
  if (!card || !listEl) return;

  const t = todayParts();
  const today = getFilteredMonth(t.y, t.m)[t.d] || [];
  const all = collectSoon().filter(x => x.diff !== 0 && !x.ev.done && (x.diff >= 0 || x.ev.overdue));
  all.sort((a, b) => {
    const ao = a.diff < 0 ? 0 : 1, bo = b.diff < 0 ? 0 : 1;
    if (ao !== bo) return ao - bo;
    if (a.diff !== b.diff) return a.diff - b.diff;
    return (KIND_ORDER[a.ev.kind] - KIND_ORDER[b.ev.kind]);
  });
  const items = all.slice(0, 5);

  if (!today.length && !items.length) {
    card.style.display = "none";
    return;
  }
  card.style.display = "block";

  if (todayDateEl) {
    const dt = dayTitle(t.y, t.m, t.d);
    todayDateEl.textContent = dt.charAt(0).toLowerCase() + dt.slice(1);
  }
  if (todayListEl) {
    todayListEl.innerHTML = "";
    if (today.length) {
      today.forEach(ev => todayListEl.appendChild(buildRow(ev)));
    } else {
      todayListEl.innerHTML = "<div class='ev-soon-none'>На сегодня событий нет</div>";
    }
  }

  const hasSoon = items.length > 0;
  if (sepEl) sepEl.style.display = hasSoon ? "block" : "none";
  if (headEl) headEl.style.display = hasSoon ? "flex" : "none";
  const overdueCount = items.filter(x => x.diff < 0).length;
  if (subEl) subEl.textContent = overdueCount ? "есть просроченные" : "ближайшие события";
  listEl.innerHTML = "";
  if (!hasSoon) return;
  items.forEach(x => {
    const ev = x.ev;
    const overdue = x.diff < 0;
    const isHoliday = ev.kind === "holiday";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ev-soon-row" + (overdue ? " overdue" : "") + (isHoliday ? " holiday" : "");
    b.style.setProperty("--c", overdue ? "#ef4444" : ev.color);
    const soonIco = isHoliday ? holidayIconSvg(ev.holidayKey, 19) : svgIcon(ev.icon, 15);
    b.innerHTML = "<span class='ev-soon-date'><b>" + x.d + "</b><span>" + MONTHS[x.m].toLowerCase().slice(0, 3) + "</span></span>" +
      "<span class='ev-row-ico'>" + soonIco + "</span>" +
      "<span class='ev-soon-main'><span class='ev-row-title'>" + esc(ev.title) + "</span>" +
      "<span class='ev-row-sub'>" + esc(overdue ? relDaysText(x.diff) : ev.sub) + "</span></span>" +
      "<span class='ev-soon-when" + (overdue ? " over" : "") + "'>" + esc(relDaysText(x.diff)) + "</span>";
    b.onclick = () => {
      viewYear = x.y; viewMonth = x.m; selectedDay = x.d;
      renderEventsCalendar();
      const dayCard = document.querySelector(".ev-day-card");
      if (dayCard) dayCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    listEl.appendChild(b);
  });
}

/* ===== Список выбранного дня ===== */

function renderDayList(events) {
  const titleEl = document.getElementById("ev-day-title");
  const listEl = document.getElementById("ev-day-list");
  if (!titleEl || !listEl) return;
  const t = todayParts();
  const isToday = viewYear === t.y && viewMonth === t.m && selectedDay === t.d;
  titleEl.textContent = isToday ? "Сегодня, " + dayTitle(viewYear, viewMonth, selectedDay).toLowerCase() : dayTitle(viewYear, viewMonth, selectedDay);
  listEl.innerHTML = "";
  if (!events.length) {
    listEl.innerHTML = "<div class='ev-empty'>В этот день событий нет.</div>";
    return;
  }
  events.forEach(ev => listEl.appendChild(buildRow(ev)));
}

/* ===== Месяц: календарь, список, итог ===== */

function renderMonthList(map, dim) {
  const listEl = document.getElementById("ev-list");
  if (!listEl) return;
  listEl.innerHTML = "";
  let hasAny = false;
  const frag = document.createDocumentFragment();
  for (let d = 1; d <= dim; d++) {
    const events = map[d] || [];
    if (!events.length) continue;
    hasAny = true;
    const head = document.createElement("div");
    head.className = "ev-list-day";
    head.textContent = dayTitle(viewYear, viewMonth, d) + " · " + d + " " + MONTHS[viewMonth].toLowerCase();
    frag.appendChild(head);
    events.forEach(ev => frag.appendChild(buildRow(ev)));
  }
  if (!hasAny) {
    listEl.innerHTML = evFilter === "all"
      ? "<div class='ev-empty'>В этом месяце событий нет. Нажмите «+», чтобы добавить своё.</div>"
      : "<div class='ev-empty'>В этой категории событий нет.</div>";
    return;
  }
  listEl.appendChild(frag);
}

function renderMonthSummary(y, m) {
  const el = document.getElementById("ev-month-sum");
  if (!el) return;
  let count = 0, exp = 0, inc = 0;
  const dim = new Date(y, m + 1, 0).getDate();
  (state.recDocs || []).forEach(r => {
    if (!r || r.paused) return;
    const day = Math.min(Math.max(1, Math.round(Number(r.day) || 1)), dim);
    if (day < 1) return;
    count++;
    const amt = Number(r.amount) || 0;
    if (r.type === "income") inc += amt; else exp += amt;
  });
  if (!count) {
    el.textContent = "Регулярных платежей в этом месяце нет.";
    return;
  }
  const parts = [];
  if (exp > 0) parts.push("−" + fmt(exp));
  if (inc > 0) parts.push("+" + fmt(inc));
  const word = count % 10 === 1 && count % 100 !== 11 ? "платёж" : (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? "платежа" : "платежей");
  el.textContent = "В этом месяце " + count + " регулярных " + word + (parts.length ? " · " + parts.join(" / ") : "");
}

export function renderEventsCalendar() {
  const grid = document.getElementById("ev-grid");
  const monthEl = document.getElementById("ev-month");
  if (!grid || !monthEl) return;
  ensureEventsSub();
  const map = getFilteredMonth(viewYear, viewMonth);
  const dim = new Date(viewYear, viewMonth + 1, 0).getDate();
  monthEl.textContent = MONTHS[viewMonth] + " " + viewYear;
  const today = todayParts();

  if (selectedDay < 1 || selectedDay > dim) selectedDay = 1;

  document.querySelectorAll("#ev-view-switch .ev-seg-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.evView === evView);
  });
  document.querySelectorAll("#ev-filter .ev-fbtn").forEach(b => {
    b.classList.toggle("active", b.dataset.evCat === evFilter);
  });
  const calWrap = document.getElementById("ev-calendar-wrap");
  const weekWrap = document.getElementById("ev-week-wrap");
  const listEl = document.getElementById("ev-list");
  if (calWrap) calWrap.style.display = evView === "calendar" ? "block" : "none";
  if (weekWrap) weekWrap.style.display = evView === "week" ? "block" : "none";
  if (listEl) listEl.style.display = evView === "list" ? "block" : "none";

  if (evView === "calendar") {
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    for (let i = 0; i < firstDow; i++) {
      const blank = document.createElement("span");
      blank.className = "ev-blank";
      frag.appendChild(blank);
    }
    for (let d = 1; d <= dim; d++) {
      const events = map[d] || [];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ev-cell";
      if (d === selectedDay) btn.classList.add("sel");
      if (viewYear === today.y && viewMonth === today.m && d === today.d) btn.classList.add("today");
      if (events.length) btn.classList.add("has-ev");
      if (events.some(ev => ev.overdue && !ev.done)) btn.classList.add("has-overdue");
      const holiday = events.find(ev => ev.kind === "holiday");
      if (holiday) {
        btn.classList.add("is-holiday");
        btn.style.setProperty("--hc", holiday.color);
      }
      btn.setAttribute("aria-label", d + " " + MONTHS[viewMonth].toLowerCase() + (holiday ? ", " + holiday.title : "") + ", событий: " + events.length);
      let mark = "";
      if (holiday) {
        const others = events.filter(ev => ev.kind !== "holiday");
        let extraDots = "";
        others.slice(0, 2).forEach(ev => {
          const c = ev.overdue && !ev.done ? "#ef4444" : ev.color;
          extraDots += "<i style='background:" + c + "'></i>";
        });
        mark = "<span class='ev-holiday-row'><span class='ev-holiday-mark'>" + holidayIconSvg(holiday.holidayKey, 17) + "</span>" +
          (extraDots ? "<span class='ev-dots ev-dots-mini'>" + extraDots + "</span>" : "") + "</span>";
      } else {
        let dots = "";
        events.slice(0, 3).forEach(ev => {
          const c = ev.overdue && !ev.done ? "#ef4444" : ev.color;
          dots += "<i style='background:" + c + "'></i>";
        });
        mark = "<span class='ev-dots'>" + dots + "</span>";
      }
      btn.innerHTML = "<span class='ev-num'>" + d + "</span>" + mark;
      btn.onclick = () => {
        selectedDay = d;
        renderEventsCalendar();
      };
      frag.appendChild(btn);
    }
    grid.appendChild(frag);
  }
  if (evView === "week") renderWeekGrid(today);

  renderMonthList(map, dim);
  const sumEl = document.getElementById("ev-month-sum");
  if (sumEl) sumEl.style.display = (evView !== "week" && (evFilter === "all" || evFilter === "recurring")) ? "block" : "none";
  renderMonthSummary(viewYear, viewMonth);
  renderDayList(map[selectedDay] || []);
  renderSoon();
}

/* ===== Подпись на главном экране ===== */

function eventsWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "событие";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "события";
  return "событий";
}

export function renderEventsStrip() {
  if (state.currentUser && eventsUid !== eventsScopeKey()) ensureEventsSub();
  const sub = document.getElementById("events-strip-sub");
  if (!sub) return;
  const countEl = document.getElementById("events-strip-count");
  const showCount = n => {
    if (!countEl) return;
    countEl.textContent = String(n);
    countEl.style.display = n ? "inline-flex" : "none";
  };
  const t = todayParts();
  const today = eventsForMonth(t.y, t.m)[t.d] || [];
  if (today.length) {
    sub.innerHTML = "";
    const b = document.createElement("b");
    b.textContent = "Сегодня: " + today.length + " " + eventsWord(today.length);
    sub.appendChild(b);
    const names = today.slice(0, 2).map(ev => ev.title).join(", ");
    const more = today.length > 2 ? " и ещё " + (today.length - 2) : "";
    sub.appendChild(document.createTextNode(" · " + names + more));
    showCount(today.length);
    return;
  }
  showCount(0);
  let next = null;
  monthLoop:
  for (let step = 0; step <= 2; step++) {
    const dt = new Date(t.y, t.m + step, 1);
    const map = eventsForMonth(dt.getFullYear(), dt.getMonth());
    for (let d = 1; d <= 31; d++) {
      if (step === 0 && d <= t.d) continue;
      const list = (map[d] || []).filter(ev => !ev.done);
      if (list.length) {
        next = { y: dt.getFullYear(), m: dt.getMonth(), d, ev: list[0] };
        break monthLoop;
      }
    }
  }
  if (!next) {
    sub.textContent = "Сегодня событий нет";
    return;
  }
  const diff = Math.round((new Date(next.y, next.m, next.d) - new Date(t.y, t.m, t.d)) / 86400000);
  const when = diff === 1 ? "завтра" : next.d + " " + MONTHS[next.m].toLowerCase().slice(0, 3) + ".";
  sub.textContent = "Сегодня событий нет · " + when + ": " + next.ev.title;
}

export function refreshEventsCalendar() {
  renderEventsStrip();
  renderPaymentsStrip();
  const view = document.getElementById("events-view");
  if (view && view.style.display !== "none") renderEventsCalendar();
  const payView = document.getElementById("payments-view");
  if (payView && payView.style.display !== "none") renderPaymentsCalendar();
}

async function loadBirthday() {
  if (!state.currentUser) { state.birthday = ""; return; }
  try {
    const snap = await getDoc(doc(db, "profiles", state.currentUser.uid));
    state.birthday = snap.exists() ? String((snap.data() || {}).birthday || "") : "";
  } catch (e) { console.error("birthday load", e); }
}

export function openEventsCalendar() {
  if (!state.currentUser) return;
  ensureEventsSub();
  loadBirthday().then(() => refreshEventsCalendar());
  const t = todayParts();
  viewYear = t.y;
  viewMonth = t.m;
  selectedDay = t.d;
  ["app-view", "profile-view", "ops-view", "calendar-view", "analytics-view", "updates-view", "premium-view", "payments-view"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
  document.getElementById("events-view").style.display = "block";
  renderEventsCalendar();
  window.scrollTo(0, 0);
}

function shiftMonth(delta) {
  const d = new Date(viewYear, viewMonth + delta, 1);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  selectedDay = 1;
  renderEventsCalendar();
}

function shiftDay(delta) {
  const d = new Date(viewYear, viewMonth, selectedDay + delta);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  selectedDay = d.getDate();
  renderEventsCalendar();
}

function goToday() {
  const t = todayParts();
  viewYear = t.y;
  viewMonth = t.m;
  selectedDay = t.d;
  renderEventsCalendar();
}

/* ===== Календарь важных платежей ===== */

const PAY_UTILITY_COLOR = "#0ea5e9";
let payYear = start.getFullYear();
let payMonth = start.getMonth();
let payDay = start.getDate();

function payWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "платёж";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "платежа";
  return "платежей";
}

/** Важные платежи за месяц: регулярные расходы, сроки машины, мои долги и коммуналка. */
function paymentsForMonth(y, m) {
  const raw = eventsForMonth(y, m);
  const map = {};
  Object.keys(raw).forEach(day => {
    const list = raw[day].filter(ev => {
      if (ev.kind === "recurring") return !ev.income;
      if (ev.kind === "credit") return !ev.income;
      if (ev.kind === "car") return true;
      if (ev.kind === "debt") return String(ev.sub || "").indexOf("Я должен") === 0;
      return false;
    });
    if (list.length) map[day] = list.slice();
  });

  const dim = new Date(y, m + 1, 0).getDate();
  const monthKey = y + "-" + pad2(m + 1);
  const rawDue = Number(state.notifPrefs && state.notifPrefs.paymentDay) || 25;
  const dueDay = Math.min(Math.max(1, Math.round(rawDue)), dim);
  (state.propertyDocs || []).forEach(p => {
    const unpaid = (state.propertyBillDocs || []).filter(b => b.propertyId === p.id && b.month === monthKey && !b.paid);
    if (!unpaid.length) return;
    const amount = unpaid.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const days = daysDiff(y, m, dueDay);
    const ev = {
      kind: "utility", cat: "utility", id: p.id, icon: "house", color: PAY_UTILITY_COLOR,
      title: "Коммуналка: " + (p.name || "Недвижимость"),
      sub: "Оплатить до " + dueDay + " числа · не оплачено: " + unpaid.length,
      amount, sumText: fmt(amount, state.currency), income: false,
      overdue: days < 0,
      link: { type: "property" }
    };
    ev.y = y; ev.m = m; ev.d = dueDay;
    ev.doneKey = "utility:" + p.id + ":" + dateKey(y, m, dueDay);
    ev.done = isDone(ev.doneKey);
    if (!ev.done && ev.overdue) ev.c = "#ef4444";
    (map[dueDay] = map[dueDay] || []).push(ev);
  });

  Object.keys(map).forEach(day => {
    map[day].sort((a, b) => (a.done - b.done) || (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]));
  });
  return map;
}

function renderPaymentsCalendar() {
  const grid = document.getElementById("pay-grid");
  const monthEl = document.getElementById("pay-month");
  if (!grid || !monthEl) return;
  const map = paymentsForMonth(payYear, payMonth);
  const dim = new Date(payYear, payMonth + 1, 0).getDate();
  monthEl.textContent = MONTHS[payMonth] + " " + payYear;
  const today = todayParts();
  if (payDay < 1 || payDay > dim) payDay = 1;

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  const firstDow = (new Date(payYear, payMonth, 1).getDay() + 6) % 7;
  for (let i = 0; i < firstDow; i++) {
    const blank = document.createElement("span");
    blank.className = "ev-blank";
    frag.appendChild(blank);
  }
  for (let d = 1; d <= dim; d++) {
    const events = map[d] || [];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ev-cell";
    if (d === payDay) btn.classList.add("sel");
    if (payYear === today.y && payMonth === today.m && d === today.d) btn.classList.add("today");
    if (events.length) btn.classList.add("has-ev");
    if (events.some(ev => ev.overdue && !ev.done)) btn.classList.add("has-overdue");
    btn.setAttribute("aria-label", d + " " + MONTHS[payMonth].toLowerCase() + ", платежей: " + events.length);
    let dots = "";
    events.slice(0, 3).forEach(ev => {
      const c = ev.overdue && !ev.done ? "#ef4444" : ev.color;
      dots += "<i style='background:" + c + "'></i>";
    });
    btn.innerHTML = "<span class='ev-num'>" + d + "</span><span class='ev-dots'>" + dots + "</span>";
    btn.onclick = () => { payDay = d; renderPaymentsCalendar(); };
    frag.appendChild(btn);
  }
  grid.appendChild(frag);

  const sumEl = document.getElementById("pay-month-sum");
  if (sumEl) {
    let count = 0, total = 0, noSum = 0;
    Object.keys(map).forEach(day => map[day].forEach(ev => {
      count++;
      if (Number(ev.amount) > 0) total += Number(ev.amount);
      else noSum++;
    }));
    if (!count) {
      sumEl.textContent = "Платежей в этом месяце нет.";
    } else {
      let text = "В этом месяце " + count + " " + payWord(count);
      if (total > 0) text += " на сумму " + fmt(total, state.currency);
      if (noSum > 0) text += total > 0 ? " · без суммы: " + noSum : " · сумма не указана";
      sumEl.textContent = text;
    }
  }

  const titleEl = document.getElementById("pay-day-title");
  const listEl = document.getElementById("pay-day-list");
  const isToday = payYear === today.y && payMonth === today.m && payDay === today.d;
  if (titleEl) titleEl.textContent = isToday ? "Сегодня, " + dayTitle(payYear, payMonth, payDay).toLowerCase() : dayTitle(payYear, payMonth, payDay);
  if (listEl) {
    listEl.innerHTML = "";
    const events = map[payDay] || [];
    if (!events.length) listEl.innerHTML = "<div class='ev-empty'>В этот день платежей нет.</div>";
    else events.forEach(ev => listEl.appendChild(buildRow(ev)));
  }
}

function renderPaymentsStrip() {
  const sub = document.getElementById("pay-strip-sub");
  if (!sub) return;
  const countEl = document.getElementById("pay-strip-count");
  const t = todayParts();
  const map = paymentsForMonth(t.y, t.m);
  let count = 0, total = 0;
  Object.keys(map).forEach(day => map[day].forEach(ev => {
    if (ev.done) return;
    count++;
    if (Number(ev.amount) > 0) total += Number(ev.amount);
  }));
  if (countEl) {
    countEl.textContent = String(count);
    countEl.style.display = count ? "inline-flex" : "none";
  }
  if (!count) {
    sub.textContent = "Платежей в этом месяце нет";
    return;
  }
  sub.innerHTML = "";
  const b = document.createElement("b");
  b.textContent = "К оплате: " + count + " " + payWord(count);
  sub.appendChild(b);
  if (total > 0) sub.appendChild(document.createTextNode(" · " + fmt(total, state.currency)));
}

export function openPaymentsCalendar() {
  if (!state.currentUser) return;
  ensureEventsSub();
  const t = todayParts();
  payYear = t.y;
  payMonth = t.m;
  payDay = t.d;
  ["app-view", "profile-view", "ops-view", "calendar-view", "analytics-view", "updates-view", "premium-view", "events-view"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
  const view = document.getElementById("payments-view");
  if (view) view.style.display = "block";
  renderPaymentsCalendar();
  window.scrollTo(0, 0);
}

function shiftPayMonth(delta) {
  const d = new Date(payYear, payMonth + delta, 1);
  payYear = d.getFullYear();
  payMonth = d.getMonth();
  payDay = 1;
  renderPaymentsCalendar();
}

function shiftPayDay(delta) {
  const d = new Date(payYear, payMonth, payDay + delta);
  payYear = d.getFullYear();
  payMonth = d.getMonth();
  payDay = d.getDate();
  renderPaymentsCalendar();
}

function goPayToday() {
  const t = todayParts();
  payYear = t.y;
  payMonth = t.m;
  payDay = t.d;
  renderPaymentsCalendar();
}

/* ===== Форма своего события ===== */

function openEventForm(id) {
  const card = document.getElementById("ev-form-card");
  if (!card) return;
  editId = id || null;
  const ev = editId ? (state.eventDocs || []).find(e => e.id === editId) : null;
  const titleEl = document.getElementById("ev-form-title");
  const titleIn = document.getElementById("ev-f-title");
  const dateIn = document.getElementById("ev-f-date");
  const catIn = document.getElementById("ev-f-cat");
  const repeatIn = document.getElementById("ev-f-repeat");
  const remindIn = document.getElementById("ev-f-remind");
  const delBtn = document.getElementById("ev-f-del");
  if (titleEl) titleEl.textContent = ev ? "Изменить событие" : "Новое событие";
  if (titleIn) titleIn.value = ev ? (ev.title || "") : "";
  if (dateIn) dateIn.value = ev && parseDateStr(ev.date) ? ev.date : dateKey(viewYear, viewMonth, selectedDay);
  if (catIn) catIn.value = ev ? (CAT_STYLE[ev.cat] ? ev.cat : (isBirthdayTitle(ev.title) ? "birthday" : "custom")) : "custom";
  if (repeatIn) repeatIn.value = ev ? (ev.repeat || "none") : "none";
  if (remindIn) remindIn.checked = ev ? ev.remind !== false : true;
  if (delBtn) delBtn.style.display = ev ? "inline-block" : "none";
  card.style.display = "block";
  card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  if (titleIn) setTimeout(() => titleIn.focus(), 50);
}

function closeEventForm() {
  const card = document.getElementById("ev-form-card");
  if (card) card.style.display = "none";
  editId = null;
}

async function saveCustomEvent() {
  if (!state.currentUser) return;
  const titleIn = document.getElementById("ev-f-title");
  const dateIn = document.getElementById("ev-f-date");
  const catIn = document.getElementById("ev-f-cat");
  const repeatIn = document.getElementById("ev-f-repeat");
  const remindIn = document.getElementById("ev-f-remind");
  const title = (titleIn && titleIn.value || "").trim().slice(0, 60);
  const date = dateIn ? dateIn.value : "";
  const dt = parseDateStr(date);
  if (!title) { alert("Введите название события"); if (titleIn) titleIn.focus(); return; }
  if (!dt) { alert("Выберите дату события"); if (dateIn) dateIn.focus(); return; }
  const catVal = catIn && catIn.value;
  const data = {
    title,
    date,
    cat: CAT_STYLE[catVal] ? catVal : "custom",
    repeat: (repeatIn && repeatIn.value) || "none",
    remind: !(remindIn && !remindIn.checked),
    updatedAt: Date.now()
  };
  try {
    if (editId) {
      await updateDoc(doc(getEventCol(), editId), data);
    } else {
      await addDoc(getEventCol(), { ...data, createdAt: Date.now() });
    }
    viewYear = dt.y;
    viewMonth = dt.m;
    selectedDay = dt.d;
    closeEventForm();
    renderEventsCalendar();
  } catch (e) {
    alert("Ошибка сохранения: " + e.message);
  }
}

async function deleteCustomEvent() {
  if (!editId || !state.currentUser) return;
  if (!confirm("Удалить это событие?")) return;
  try {
    await deleteDoc(doc(getEventCol(), editId));
    closeEventForm();
    renderEventsCalendar();
  } catch (e) {
    alert("Ошибка удаления: " + e.message);
  }
}

/* ===== Обработчики ===== */

const stripBtn = document.getElementById("open-events");
if (stripBtn) stripBtn.onclick = openEventsCalendar;

const backBtn = document.getElementById("events-back");
if (backBtn) backBtn.onclick = () => {
  closeEventForm();
  document.getElementById("events-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
  window.scrollTo(0, 0);
};

const prevBtn = document.getElementById("ev-prev");
if (prevBtn) prevBtn.onclick = () => shiftMonth(-1);

const nextBtn = document.getElementById("ev-next");
if (nextBtn) nextBtn.onclick = () => shiftMonth(1);

const todayBtn = document.getElementById("ev-today");
if (todayBtn) todayBtn.onclick = goToday;

const dayPrev = document.getElementById("ev-day-prev");
if (dayPrev) dayPrev.onclick = () => shiftDay(-1);

const dayNext = document.getElementById("ev-day-next");
if (dayNext) dayNext.onclick = () => shiftDay(1);

const weekPrev = document.getElementById("ev-week-prev");
if (weekPrev) weekPrev.onclick = () => shiftWeek(-1);

const weekNext = document.getElementById("ev-week-next");
if (weekNext) weekNext.onclick = () => shiftWeek(1);

const addBtn = document.getElementById("ev-add");
if (addBtn) addBtn.onclick = () => openEventForm(null);

const switchEl = document.getElementById("ev-view-switch");
if (switchEl) {
  switchEl.querySelectorAll(".ev-seg-btn").forEach(b => {
    b.onclick = () => {
      evView = b.dataset.evView === "list" ? "list" : (b.dataset.evView === "week" ? "week" : "calendar");
      renderEventsCalendar();
    };
  });
}

const filterEl = document.getElementById("ev-filter");
if (filterEl) {
  filterEl.querySelectorAll(".ev-fbtn").forEach(b => {
    b.onclick = () => {
      const cat = b.dataset.evCat || "all";
      evFilter = (cat !== "all" && evFilter === cat) ? "all" : cat;
      renderEventsCalendar();
    };
  });
}

const saveBtn = document.getElementById("ev-f-save");
if (saveBtn) saveBtn.onclick = saveCustomEvent;
const cancelBtn = document.getElementById("ev-f-cancel");
if (cancelBtn) cancelBtn.onclick = closeEventForm;
const delBtn = document.getElementById("ev-f-del");
if (delBtn) delBtn.onclick = deleteCustomEvent;

const payStripBtn = document.getElementById("open-payments");
if (payStripBtn) payStripBtn.onclick = openPaymentsCalendar;

const payBackBtn = document.getElementById("payments-back");
if (payBackBtn) payBackBtn.onclick = () => {
  document.getElementById("payments-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
  window.scrollTo(0, 0);
};

const payPrevBtn = document.getElementById("pay-prev");
if (payPrevBtn) payPrevBtn.onclick = () => shiftPayMonth(-1);

const payNextBtn = document.getElementById("pay-next");
if (payNextBtn) payNextBtn.onclick = () => shiftPayMonth(1);

const payTodayBtn = document.getElementById("pay-today");
if (payTodayBtn) payTodayBtn.onclick = goPayToday;

const payDayPrev = document.getElementById("pay-day-prev");
if (payDayPrev) payDayPrev.onclick = () => shiftPayDay(-1);

const payDayNext = document.getElementById("pay-day-next");
if (payDayNext) payDayNext.onclick = () => shiftPayDay(1);

renderEventsStrip();
renderPaymentsStrip();
