/**
 * MyCashᵖʳᵒ: ui/recurring.
 * Регулярные платежи: правило «каждый месяц в N-й день».
 * При открытии приложения просроченный платёж записывается автоматически.
 */
import { addDoc, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { getCol, getRecCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { esc, fmt } from "../utils/format.js";
import { resolveIconName, svgIcon } from "../utils/icons.js";
import { enableRecurringReminder } from "./notifications.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";
import { authorFields } from "../services/author.js";

const ACC_LABEL = { card: "Карта", cash: "Наличка", savings: "Копилка" };

export function monthKey(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function daysInMonth(d) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function ruleDay(rule, d) {
  return Math.min(Math.max(1, Math.round(Number(rule.day) || 1)), daysInMonth(d));
}

export function subscribeRecurring() {
  if (state.unsubRec) { state.unsubRec(); state.unsubRec = null; }
  if (!state.currentUser) {
    state.recDocs = [];
    renderRecurring();
    return;
  }
  state.unsubRec = onSnapshot(query(getRecCol(), orderBy("createdAt", "asc")), snap => {
    state.recDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderRecurring();
    processDueRecurring();
  }, err => console.error("recurring", err));
}

export function unsubscribeRecurring() {
  if (state.unsubRec) { state.unsubRec(); state.unsubRec = null; }
  state.recDocs = [];
  renderRecurring();
}

export async function deleteRule(id) {
  try { await deleteDoc(doc(getRecCol(), id)); } catch (e) { console.error("recurring delete", e); }
}

/** Записывает операции по правилам, у которых наступил день платежа в этом месяце. */
export async function processDueRecurring() {
  if (!state.currentUser || state.recBusy) return;
  const now = new Date();
  const mk = monthKey(now);
  const due = state.recDocs.filter(r => r && !r.paused && r.lastRun !== mk && ruleDay(r, now) <= now.getDate());
  if (!due.length) return;
  state.recBusy = true;
  try {
    for (const r of due) {
      const day = ruleDay(r, now);
      const scheduled = new Date(now.getFullYear(), now.getMonth(), day, 12, 0, 0).getTime();
      const createdAt = Math.min(scheduled, now.getTime());
      await addDoc(getCol(), {
        account: r.account || "card",
        type: r.type === "income" ? "income" : "expense",
        amount: Number(r.amount) || 0,
        note: r.note || "",
        createdAt,
        category: r.category || "Другое",
        categoryId: r.categoryId || null,
        categoryIcon: r.categoryIcon || "package",
        categoryColor: r.categoryColor || "#64748b",
        recurringId: r.id,
        ...(r.addedByUid ? { addedByUid: r.addedByUid, addedByName: r.addedByName || "" } : authorFields())
      });
      await updateDoc(doc(getRecCol(), r.id), { lastRun: mk, lastPostedAt: Date.now() });
    }
  } catch (e) {
    console.error("recurring post", e);
  } finally {
    state.recBusy = false;
  }
}

function renderRecurring() {
  const card = document.getElementById("rec-card");
  const box = document.getElementById("rec-list");
  if (!card || !box) return;
  const rules = state.recDocs || [];
  card.style.display = rules.length ? "block" : "none";
  box.innerHTML = "";
  rules.forEach(r => {
    const color = r.categoryColor || "#64748b";
    const name = r.note || r.category || "Платёж";
    const acc = ACC_LABEL[r.account || "card"] || ACC_LABEL.card;
    const row = document.createElement("div");
    row.className = "rec-row";
    row.innerHTML = "<span class='cat-ico sm' style='background:" + color + "22;color:" + color + "'>" + svgIcon(resolveIconName(r.categoryIcon), 16) + "</span>" +
      "<div class='rec-info'><div class='rec-name'>" + esc(name) + "</div>" +
      "<div class='rec-sub'>" + (r.paused ? "Приостановлен" : "Каждый месяц, " + ruleDay(r, new Date()) + " числа") + " · " + acc +
      (r.remind === false ? "" : " · напоминание") + "</div></div>" +
      "<span class='rec-sum " + (r.type === "income" ? "inc" : "exp") + "'>" + (r.type === "income" ? "+" : "−") + fmt(r.amount) + "</span>" +
      "<button type='button' class='rec-del' aria-label='Удалить регулярный платёж'>" + svgIcon("trash-2", 15) + "</button>";
    row.querySelector(".rec-del").onclick = async () => {
      if (!confirm("Удалить регулярный платёж «" + name + "»? Уже записанные операции останутся.")) return;
      await deleteRule(r.id);
    };
    box.appendChild(row);
  });
  refreshEventsCalendar();
}

function fillDaySelect() {
  const sel = document.getElementById("rec-day");
  if (!sel || sel.options.length) return;
  let html = "";
  for (let d = 1; d <= 31; d++) html += "<option value='" + d + "'>" + d + " числа</option>";
  sel.innerHTML = html;
  sel.value = String(new Date().getDate());
}

function isRepeatChecked() {
  const cb = document.getElementById("add-repeat");
  return !!(cb && cb.checked);
}

export function syncRecurForm() {
  fillDaySelect();
  const on = isRepeatChecked();
  const row = document.getElementById("add-recur-row");
  const label = document.getElementById("add-recur-label");
  if (label) label.textContent = on ? "Каждый месяц" : "Один раз";
  if (row) row.hidden = !on;
}

/** Создаёт правило повтора из формы добавления операции. Возвращает { id, day, remind } или null. */
export async function createRecurringFromForm(op) {
  if (!state.currentUser || !isRepeatChecked() || !op || !op.cat) return null;
  const dayEl = document.getElementById("rec-day");
  const remindEl = document.getElementById("rec-remind");
  const now = new Date();
  const day = Math.min(31, Math.max(1, Math.round(Number(dayEl && dayEl.value) || now.getDate())));
  const remind = !!(remindEl && remindEl.checked);
  const mk = monthKey(now);
  const data = {
    account: op.account,
    type: op.type,
    amount: op.amount,
    note: op.note || "",
    category: op.cat.name,
    categoryId: op.cat.id,
    categoryIcon: op.cat.icon,
    categoryColor: op.cat.color,
    day,
    remind,
    time: "10:00",
    lastRun: day <= now.getDate() ? mk : "",
    createdAt: Date.now(),
    ...authorFields()
  };
  let id;
  try {
    const ref = await addDoc(getRecCol(), data);
    id = ref.id;
  } catch (e) {
    alert("Операция добавлена, но повтор не сохранился: " + e.message);
    return null;
  }
  let remindOk = false;
  if (remind) remindOk = await enableRecurringReminder();
  return { id, day, remind: remindOk };
}

const repeatCb = document.getElementById("add-repeat");
if (repeatCb) repeatCb.onchange = syncRecurForm;
const daySel = document.getElementById("rec-day");
if (daySel) daySel.onchange = () => {};
syncRecurForm();

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) processDueRecurring();
});
setInterval(processDueRecurring, 5 * 60 * 1000);
