/**
 * MyCashᵖʳᵒ: ui/profileStats.
 */
import { db, doc, onSnapshot } from "../config/firebase.js";
import { state } from "../state/store.js";
import { daysWord } from "./pets.js";
import { fmtShort } from "../utils/format.js";

export const PULSE_LEVELS = [
  { min: 0, name: "Разгон" },
  { min: 3, name: "В ритме" },
  { min: 7, name: "Дисциплина" },
  { min: 14, name: "Система" },
  { min: 30, name: "Автопилот" }
];

export function renderProfileStats() {
  const DAY = 86400000;
  const daySet = new Set();
  const monthSet = new Set();
  let totalInc = 0, totalExp = 0, earliest = null, biggest = 0;
  state.allDocs.forEach(d => {
    const amt = Number(d.amount) || 0;
    if (d.type === "income") totalInc += amt; else totalExp += amt;
    if (amt > biggest) biggest = amt;
    const ts = d.createdAt ? new Date(d.createdAt).getTime() : null;
    if (ts) {
      const dt = new Date(ts);
      daySet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
      monthSet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1));
      if (!earliest || ts < earliest) earliest = ts;
    }
  });

  const total = totalInc - totalExp;
  const months = monthSet.size;
  const ops = state.allDocs.length;

  // Серия «дней без пропусков»
  const hasDay = ts => {
    const dt = new Date(ts);
    return daySet.has(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = today.getTime();
  if (!hasDay(cursor)) cursor -= DAY; // сегодня ещё можно успеть
  let streak = 0;
  while (hasDay(cursor)) { streak++; cursor -= DAY; }

  // Уровень дисциплины
  let lvlIdx = 0;
  for (let i = 0; i < PULSE_LEVELS.length; i++) if (streak >= PULSE_LEVELS[i].min) lvlIdx = i;
  const level = PULSE_LEVELS[lvlIdx];
  const next = PULSE_LEVELS[lvlIdx + 1];
  const pct = next ? Math.min(1, (streak - level.min) / (next.min - level.min)) : 1;

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("pulse-level", ops ? level.name : "Старт");
  setText("pulse-streak", streak + " " + daysWord(streak));

  if (totalExp <= 0) {
    setText("pulse-cushion", ops ? "∞" : "—");
  } else {
    const cushion = Math.max(0, total / (totalExp / months));
    setText("pulse-cushion", cushion.toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " мес.");
  }

  const fill = document.getElementById("pulse-bar-fill");
  if (fill) fill.style.width = Math.round((ops ? pct : 0) * 100) + "%";

  if (!ops) setText("pulse-note", "Добавьте первую операцию — и пульс запустится.");
  else if (!next) setText("pulse-note", "Месяц без пропусков — финансы на автопилоте. Так держать!");
  else {
    const left = next.min - streak;
    setText("pulse-note", "До уровня «" + next.name + "» — ещё " + left + " " + daysWord(left) + " регулярного учёта.");
  }

  setText("num-months", months ? months.toLocaleString("ru-RU") : "0");
  setText("num-ops", ops.toLocaleString("ru-RU"));
  setText("num-biggest", ops ? fmtShort(biggest) : "—");
  if (earliest) {
    const d = new Date(earliest);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    setText("num-since", d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + (sameYear ? "" : " " + String(d.getFullYear()).slice(2)));
  } else {
    setText("num-since", "—");
  }
}

let registeredUsers = null;

export function renderUsersCount() {
  const text = registeredUsers == null ? "—" : Number(registeredUsers).toLocaleString("ru-RU");
  document.querySelectorAll("[data-users-count]").forEach(el => {
    el.textContent = text;
    el.classList.remove("count-pop");
    void el.offsetWidth;
    el.classList.add("count-pop");
  });
}

export function subscribeUsersCount() {
  onSnapshot(doc(db, "stats", "users"), snap => {
    registeredUsers = snap.exists() ? Number(snap.data().count) || 0 : 0;
    renderUsersCount();
  }, err => {
    console.error("users count", err);
    registeredUsers = null;
    renderUsersCount();
  });
}
