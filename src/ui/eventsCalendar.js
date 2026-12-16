/**
 * MyCash: ui/eventsCalendar.
 * Месячный календарь событий: регулярные платежи, сроки машины, долги с датой,
 * события питомцев и свои события с повтором.
 */
import { addDoc, collection, db, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { esc, fmt } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

const ACC_LABEL = { card: "Карта", cash: "Наличка", savings: "Копилка" };
const CAR_FIELDS = [["osago", "ОСАГО"], ["tech", "Техосмотр"], ["tires", "Шины"]];
const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const COLOR = { recurring: "#8b5cf6", car: "#f97316", debt: "#ef4444", pet: "#10b981", custom: "#3b82f6", profile: "#ec4899" };
const KIND_ORDER = { recurring: 0, car: 1, debt: 2, pet: 3, profile: 4, custom: 5 };

const start = new Date();
let viewYear = start.getFullYear();
let viewMonth = start.getMonth();
let selectedDay = start.getDate();
let evView = "calendar";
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

function getEventCol() { return collection(db, "users", state.currentUser.uid, "events"); }

function ensureEventsSub() {
  if (!state.currentUser) return;
  if (eventsUid === state.currentUser.uid && unsubEvents) return;
  if (unsubEvents) { unsubEvents(); unsubEvents = null; }
  eventsUid = state.currentUser.uid;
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
    if (ev.overdue === undefined) ev.overdue = false;
    if (!ev.done && ev.overdue) ev.c = "#ef4444";
    (map[day] = map[day] || []).push(ev);
  };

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

  (state.petEventDocs || []).forEach(e => {
    const ts = Number(e.date) || 0;
    if (!ts) return;
    const dt = new Date(ts);
    if (dt.getFullYear() !== y || dt.getMonth() !== m) return;
    const p = (state.petDocs || []).find(x => x.id === e.petId);
    const petName = p ? [(p.avatar || ""), (p.name || "Питомец")].filter(Boolean).join(" ") : "Питомец";
    add(dt.getDate(), {
      kind: "pet", id: e.id, icon: "paw-print", color: COLOR.pet,
      title: e.title || "Событие", sub: petName,
      link: { type: "pet", petId: e.petId }
    });
  });

  const bd = parseDateStr(state.birthday);
  if (bd && bd.m === m) {
    const day = Math.min(bd.d, dim);
    const age = y - bd.y;
    add(day, {
      kind: "profile", id: "me", icon: "cake", color: COLOR.profile,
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
    const subParts = ["Своё событие"];
    if (repeatText) subParts.push(repeatText);
    if (e.remind === false) subParts.push("без напоминания");
    if (overdue) subParts.push("просрочено на " + Math.abs(days) + " дн.");
    add(day, {
      kind: "custom", id: e.id, icon: "bell", color: COLOR.custom,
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
  row.className = "ev-row" + (ev.done ? " done" : "") + (overdue ? " overdue" : "");
  row.style.setProperty("--c", overdue ? "#ef4444" : ev.color);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ev-row-open";
  let sum = "";
  if (ev.sumText !== undefined) {
    sum = "<span class='ev-row-sum " + (ev.income ? "inc" : "exp") + "'>" +
      (ev.income ? "+" : "−") + esc(ev.sumText) + "</span>";
  }
  btn.innerHTML = "<span class='ev-row-ico'>" + svgIcon(ev.icon, 16) + "</span>" +
    "<div class='ev-row-main'><div class='ev-row-title'>" + esc(ev.title) +
    (overdue ? " <span class='ev-row-flag'>просрочено</span>" : "") + "</div>" +
    "<div class='ev-row-sub'>" + esc(ev.sub) + "</div></div>" + sum;
  btn.onclick = () => openEvent(ev);
  row.appendChild(btn);

  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "ev-done-btn" + (ev.done ? " on" : "");
  doneBtn.title = ev.done ? "Выполнено — нажмите, чтобы вернуть" : "Отметить выполненным";
  doneBtn.setAttribute("aria-label", ev.done ? "Снять отметку «выполнено»" : "Отметить событие выполненным");
  doneBtn.innerHTML = svgIcon("check", 14);
  doneBtn.onclick = (e) => { e.stopPropagation(); toggleDone(ev.doneKey); };
  row.appendChild(doneBtn);
  return row;
}

function openEvent(ev) {
  const link = ev.link || {};
  if (link.type === "custom") { openEventForm(ev.id); return; }
  if (link.type === "recurring") {
    const view = document.getElementById("events-view");
    if (view) view.style.display = "none";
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
  if (link.type === "profile") {
    const view = document.getElementById("events-view");
    if (view) view.style.display = "none";
    document.getElementById("profile-view").style.display = "block";
    import("../services/data.js").then(m => m.fillProfileFields()).catch(() => {});
    window.scrollTo(0, 0);
  }
}

/* ===== Блок «Скоро» ===== */

function collectSoon() {
  const t = todayParts();
  const out = [];
  for (let step = -1; step <= 2; step++) {
    const dt = new Date(t.y, t.m + step, 1);
    const y = dt.getFullYear(), m = dt.getMonth();
    const map = eventsForMonth(y, m);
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
  if (!card || !listEl) return;
  const all = collectSoon().filter(x => !x.ev.done && (x.diff >= 0 || x.ev.overdue));
  all.sort((a, b) => {
    const ao = a.diff < 0 ? 0 : 1, bo = b.diff < 0 ? 0 : 1;
    if (ao !== bo) return ao - bo;
    if (a.diff !== b.diff) return a.diff - b.diff;
    return (KIND_ORDER[a.ev.kind] - KIND_ORDER[b.ev.kind]);
  });
  const items = all.slice(0, 5);
  if (!items.length) {
    card.style.display = "none";
    return;
  }
  card.style.display = "block";
  const overdueCount = items.filter(x => x.diff < 0).length;
  if (subEl) subEl.textContent = overdueCount ? "есть просроченные" : "ближайшие события";
  listEl.innerHTML = "";
  items.forEach(x => {
    const ev = x.ev;
    const overdue = x.diff < 0;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ev-soon-row" + (overdue ? " overdue" : "");
    b.style.setProperty("--c", overdue ? "#ef4444" : ev.color);
    b.innerHTML = "<span class='ev-soon-date'><b>" + x.d + "</b><span>" + MONTHS[x.m].toLowerCase().slice(0, 3) + "</span></span>" +
      "<span class='ev-row-ico'>" + svgIcon(ev.icon, 15) + "</span>" +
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
    listEl.innerHTML = "<div class='ev-empty'>В этом месяце событий нет. Нажмите «+», чтобы добавить своё.</div>";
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
  const map = eventsForMonth(viewYear, viewMonth);
  const dim = new Date(viewYear, viewMonth + 1, 0).getDate();
  monthEl.textContent = MONTHS[viewMonth] + " " + viewYear;
  const today = todayParts();

  if (selectedDay < 1 || selectedDay > dim) selectedDay = 1;

  document.querySelectorAll("#ev-view-switch .ev-seg-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.evView === evView);
  });
  const calWrap = document.getElementById("ev-calendar-wrap");
  const listEl = document.getElementById("ev-list");
  if (calWrap) calWrap.style.display = evView === "calendar" ? "block" : "none";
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
      btn.setAttribute("aria-label", d + " " + MONTHS[viewMonth].toLowerCase() + ", событий: " + events.length);
      let dots = "";
      events.slice(0, 3).forEach(ev => {
        const c = ev.overdue && !ev.done ? "#ef4444" : ev.color;
        dots += "<i style='background:" + c + "'></i>";
      });
      btn.innerHTML = "<span class='ev-num'>" + d + "</span><span class='ev-dots'>" + dots + "</span>";
      btn.onclick = () => {
        selectedDay = d;
        renderEventsCalendar();
      };
      frag.appendChild(btn);
    }
    grid.appendChild(frag);
  }

  renderMonthList(map, dim);
  renderMonthSummary(viewYear, viewMonth);
  renderDayList(map[selectedDay] || []);
  renderSoon();
}

/* ===== Подпись на главном экране ===== */

export function renderEventsStrip() {
  if (state.currentUser && eventsUid !== state.currentUser.uid) ensureEventsSub();
  const sub = document.getElementById("events-strip-sub");
  if (!sub) return;
  const t = todayParts();
  let next = null;
  monthLoop:
  for (let step = 0; step <= 2; step++) {
    const dt = new Date(t.y, t.m + step, 1);
    const map = eventsForMonth(dt.getFullYear(), dt.getMonth());
    for (let d = 1; d <= 31; d++) {
      if (step === 0 && d < t.d) continue;
      const list = (map[d] || []).filter(ev => !ev.done);
      if (list.length) {
        next = { y: dt.getFullYear(), m: dt.getMonth(), d, ev: list[0] };
        break monthLoop;
      }
    }
  }
  if (!next) {
    sub.textContent = "Платежи, ОСАГО, долги и события питомцев";
    return;
  }
  const diff = Math.round((new Date(next.y, next.m, next.d) - new Date(t.y, t.m, t.d)) / 86400000);
  const when = diff === 0 ? "сегодня" : diff === 1 ? "завтра" : next.d + " " + MONTHS[next.m].toLowerCase().slice(0, 3) + ".";
  sub.textContent = next.ev.title + " · " + when;
}

export function refreshEventsCalendar() {
  renderEventsStrip();
  const view = document.getElementById("events-view");
  if (view && view.style.display !== "none") renderEventsCalendar();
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
  ["app-view", "profile-view", "ops-view", "calendar-view", "analytics-view", "updates-view", "premium-view"].forEach(id => {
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

/* ===== Форма своего события ===== */

function openEventForm(id) {
  const card = document.getElementById("ev-form-card");
  if (!card) return;
  editId = id || null;
  const ev = editId ? (state.eventDocs || []).find(e => e.id === editId) : null;
  const titleEl = document.getElementById("ev-form-title");
  const titleIn = document.getElementById("ev-f-title");
  const dateIn = document.getElementById("ev-f-date");
  const repeatIn = document.getElementById("ev-f-repeat");
  const remindIn = document.getElementById("ev-f-remind");
  const delBtn = document.getElementById("ev-f-del");
  if (titleEl) titleEl.textContent = ev ? "Изменить событие" : "Новое событие";
  if (titleIn) titleIn.value = ev ? (ev.title || "") : "";
  if (dateIn) dateIn.value = ev && parseDateStr(ev.date) ? ev.date : dateKey(viewYear, viewMonth, selectedDay);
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
  const repeatIn = document.getElementById("ev-f-repeat");
  const remindIn = document.getElementById("ev-f-remind");
  const title = (titleIn && titleIn.value || "").trim().slice(0, 60);
  const date = dateIn ? dateIn.value : "";
  const dt = parseDateStr(date);
  if (!title) { alert("Введите название события"); if (titleIn) titleIn.focus(); return; }
  if (!dt) { alert("Выберите дату события"); if (dateIn) dateIn.focus(); return; }
  const data = {
    title,
    date,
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

const addBtn = document.getElementById("ev-add");
if (addBtn) addBtn.onclick = () => openEventForm(null);

const switchEl = document.getElementById("ev-view-switch");
if (switchEl) {
  switchEl.querySelectorAll(".ev-seg-btn").forEach(b => {
    b.onclick = () => {
      evView = b.dataset.evView === "list" ? "list" : "calendar";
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

renderEventsStrip();
