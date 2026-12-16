/**
 * MyCash: ui/eventsCalendar.
 * Месячный календарь событий: регулярные платежи, сроки машины и события питомцев.
 */
import { state } from "../state/store.js";
import { esc, fmt } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

const ACC_LABEL = { card: "Карта", cash: "Наличка", savings: "Копилка" };
const CAR_FIELDS = [["osago", "ОСАГО"], ["tech", "Техосмотр"], ["tires", "Шины"]];
const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let selectedDay = now.getDate();

function dateKey(y, m, d) { return y + "-" + m + "-" + d; }
function todayParts() { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }; }

/** События за месяц: ключ — число месяца, значение — список событий. */
export function eventsForMonth(y, m) {
  const map = {};
  const add = (day, ev) => {
    if (day < 1 || day > 31) return;
    (map[day] = map[day] || []).push(ev);
  };

  const daysInMonth = new Date(y, m + 1, 0).getDate();
  (state.recDocs || []).forEach(r => {
    if (!r || r.paused) return;
    const day = Math.min(Math.max(1, Math.round(Number(r.day) || 1)), daysInMonth);
    const acc = ACC_LABEL[r.account || "card"] || ACC_LABEL.card;
    add(day, {
      kind: "recurring",
      icon: "calendar-clock",
      color: "#8b5cf6",
      title: r.note || r.category || "Платёж",
      sub: "Каждый месяц, " + day + " числа · " + acc,
      amount: Number(r.amount) || 0,
      income: r.type === "income"
    });
  });

  (state.carDocs || []).forEach(c => {
    CAR_FIELDS.forEach(([field, label]) => {
      const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(c[field] || ""));
      if (!mt || Number(mt[1]) !== y || Number(mt[2]) - 1 !== m) return;
      add(Number(mt[3]), {
        kind: "car",
        icon: "car",
        color: "#f97316",
        title: label,
        sub: (c.name || "Машина") + (c.plate ? " · " + c.plate : "")
      });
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
      kind: "pet",
      icon: "paw-print",
      color: "#10b981",
      title: e.title || "Событие",
      sub: petName
    });
  });

  return map;
}

function dayTitle(y, m, d) {
  const s = new Date(y, m, d).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function renderDayList(events) {
  const titleEl = document.getElementById("ev-day-title");
  const listEl = document.getElementById("ev-day-list");
  if (!titleEl || !listEl) return;
  if (viewYear === todayParts().y && viewMonth === todayParts().m && selectedDay === todayParts().d) {
    titleEl.textContent = "Сегодня, " + dayTitle(viewYear, viewMonth, selectedDay).toLowerCase();
  } else {
    titleEl.textContent = dayTitle(viewYear, viewMonth, selectedDay);
  }
  listEl.innerHTML = "";
  if (!events.length) {
    listEl.innerHTML = "<div class='ev-empty'>В этот день событий нет.</div>";
    return;
  }
  events.forEach(ev => {
    const row = document.createElement("div");
    row.className = "ev-row";
    row.style.setProperty("--c", ev.color);
    let sum = "";
    if (ev.kind === "recurring") {
      sum = "<span class='ev-row-sum " + (ev.income ? "inc" : "exp") + "'>" +
        (ev.income ? "+" : "−") + esc(fmt(ev.amount)) + "</span>";
    }
    row.innerHTML = "<span class='ev-row-ico'>" + svgIcon(ev.icon, 16) + "</span>" +
      "<div class='ev-row-main'><div class='ev-row-title'>" + esc(ev.title) + "</div>" +
      "<div class='ev-row-sub'>" + esc(ev.sub) + "</div></div>" + sum;
    listEl.appendChild(row);
  });
}

export function renderEventsCalendar() {
  const grid = document.getElementById("ev-grid");
  const monthEl = document.getElementById("ev-month");
  if (!grid || !monthEl) return;
  const map = eventsForMonth(viewYear, viewMonth);
  monthEl.textContent = MONTHS[viewMonth] + " " + viewYear;
  const today = todayParts();

  if (selectedDay < 1 || selectedDay > new Date(viewYear, viewMonth + 1, 0).getDate()) selectedDay = 1;

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  for (let i = 0; i < firstDow; i++) {
    const blank = document.createElement("span");
    blank.className = "ev-blank";
    frag.appendChild(blank);
  }
  const dim = new Date(viewYear, viewMonth + 1, 0).getDate();
  for (let d = 1; d <= dim; d++) {
    const events = map[d] || [];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ev-cell";
    if (d === selectedDay) btn.classList.add("sel");
    if (viewYear === today.y && viewMonth === today.m && d === today.d) btn.classList.add("today");
    if (events.length) btn.classList.add("has-ev");
    btn.setAttribute("aria-label", d + " " + MONTHS[viewMonth].toLowerCase() + ", событий: " + events.length);
    let dots = "";
    events.slice(0, 3).forEach(ev => { dots += "<i style='background:" + ev.color + "'></i>"; });
    btn.innerHTML = "<span class='ev-num'>" + d + "</span><span class='ev-dots'>" + dots + "</span>";
    btn.onclick = () => {
      selectedDay = d;
      renderEventsCalendar();
    };
    frag.appendChild(btn);
  }
  grid.appendChild(frag);
  renderDayList(map[selectedDay] || []);
}

/** Подпись на главном экране: ближайшее событие или число событий месяца. */
export function renderEventsStrip() {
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
      const list = map[d];
      if (list && list.length) {
        next = { y: dt.getFullYear(), m: dt.getMonth(), d, ev: list[0] };
        break monthLoop;
      }
    }
  }
  if (!next) {
    sub.textContent = "Платежи, ОСАГО и события питомцев";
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

export function openEventsCalendar() {
  if (!state.currentUser) return;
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

function goToday() {
  const t = todayParts();
  viewYear = t.y;
  viewMonth = t.m;
  selectedDay = t.d;
  renderEventsCalendar();
}

const stripBtn = document.getElementById("open-events");
if (stripBtn) stripBtn.onclick = openEventsCalendar;

const backBtn = document.getElementById("events-back");
if (backBtn) backBtn.onclick = () => {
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

renderEventsStrip();
