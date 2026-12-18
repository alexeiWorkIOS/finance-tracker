/**
 * MyCashᵖʳᵒ: ui/debts.
 */
import { addDoc, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { getDebtCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { esc, fmt, fmtCompact } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { convertAmount } from "./rates.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";

export function debtWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "долг";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "долга";
  return "долгов";
}

const curOf = d => d.currency || state.currency;

function toMain(amount, from) {
  if (from === state.currency) return amount;
  const v = convertAmount(amount, from, state.currency);
  return v == null ? 0 : v;
}

export function renderDebts() {
  const active = state.debtDocs.filter(d => !d.paid);
  const closed = state.debtDocs.filter(d => d.paid);
  const lent = active.filter(d => d.type !== "borrowed").reduce((s, d) => s + toMain(Number(d.amount) || 0, curOf(d)), 0);
  const borrowed = active.filter(d => d.type === "borrowed").reduce((s, d) => s + toMain(Number(d.amount) || 0, curOf(d)), 0);
  const net = lent - borrowed;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText("debts-lent", fmtCompact(lent));
  setText("debts-borrowed", fmtCompact(borrowed));
  const netEl = document.getElementById("debts-net");
  if (netEl) {
    netEl.textContent = (net > 0 ? "+" : net < 0 ? "−" : "") + fmtCompact(Math.abs(net));
    netEl.className = net > 0 ? "inc" : net < 0 ? "exp" : "";
  }
  setText("debts-count", active.length ? active.length + " " + debtWord(active.length) : "");

  const stripSum = document.getElementById("debts-strip-sum");
  if (stripSum) {
    stripSum.textContent = active.length ? (net > 0 ? "+" : net < 0 ? "−" : "") + fmtCompact(Math.abs(net)) : "—";
    stripSum.className = "debt-strip-sum " + (net > 0 ? "inc" : net < 0 ? "exp" : "");
  }
  setText("debts-strip-sub", active.length ? active.length + " " + debtWord(active.length) : "Кто кому должен");

  const list = document.getElementById("debts-list");
  if (list) {
    list.innerHTML = active.length ? "" : "<div class='debts-empty'>Пока активных долгов нет.<br>Добавьте первый — и он появится здесь.</div>";
    active.forEach(d => list.appendChild(debtRow(d)));
  }

  const closedList = document.getElementById("debts-closed-list");
  const toggle = document.getElementById("debts-closed-toggle");
  if (closedList && toggle) {
    closedList.innerHTML = "";
    closedList.style.display = state.debtsShowClosed ? "flex" : "none";
    toggle.style.display = closed.length ? "flex" : "none";
    toggle.textContent = (state.debtsShowClosed ? "Скрыть закрытые" : "Показать закрытые") + " (" + closed.length + ")";
    if (state.debtsShowClosed) closed.forEach(d => closedList.appendChild(debtRow(d)));
  }
  if (reminderDebtId && !state.debtDocs.some(d => d.id === reminderDebtId)) closeDebtReminder();
  refreshEventsCalendar();
}

export function debtRow(d) {
  const row = document.createElement("div");
  const borrowed = d.type === "borrowed";
  row.className = "debt-row" + (borrowed ? " borrowed" : "") + (d.paid ? " closed" : "");
  const person = d.person || "Без имени";
  const initials = person.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
  const dt = new Date((d.paid ? d.paidAt : d.createdAt) || Date.now());
  const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  let dueStr = "";
  const due = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d.dueDate || ""));
  if (due && !d.paid) dueStr = " · до " + due[3] + "." + due[2];
  const meta = dateStr + dueStr + (d.note ? " · " + d.note : "");
  row.innerHTML = "<div class='debt-avatar'>" + esc(initials) + "</div>" +
    "<div class='debt-main'><div class='debt-person'>" + esc(person) + "</div>" +
    "<div class='debt-meta'>" + esc(meta) + "</div>" +
    (d.paid ? "<span class='debt-stamp'>Закрыт!</span>" : "") + "</div>" +
    "<div class='debt-side'><span class='debt-amount " + (borrowed ? "borrowed" : "lent") + "'>" +
    (borrowed ? "−" : "+") + fmt(Number(d.amount) || 0, curOf(d)) + "</span>" +
    "<div class='debt-actions'></div></div>";
  const actions = row.querySelector(".debt-actions");
  if (!d.paid && !borrowed) {
    const remindBtn = document.createElement("button");
    remindBtn.type = "button";
    remindBtn.className = "debt-act remind";
    remindBtn.title = "Напоминание должнику";
    remindBtn.setAttribute("aria-label", "Напоминание должнику");
    remindBtn.innerHTML = svgIcon("bell", 15);
    remindBtn.onclick = () => openDebtReminder(d);
    actions.appendChild(remindBtn);
  }
  const checkBtn = document.createElement("button");
  checkBtn.type = "button";
  checkBtn.className = "debt-act paid" + (d.paid ? " undo" : "");
  checkBtn.title = d.paid ? "Вернуть в активные" : "Погасить";
  checkBtn.setAttribute("aria-label", d.paid ? "Вернуть долг в активные" : "Погасить долг");
  checkBtn.innerHTML = svgIcon("check", 15);
  checkBtn.onclick = () => (d.paid ? unmarkDebtPaid(d) : markDebtPaid(d));
  actions.appendChild(checkBtn);
  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "debt-act del";
  delBtn.title = "Удалить";
  delBtn.setAttribute("aria-label", "Удалить долг");
  delBtn.innerHTML = svgIcon("trash-2", 14);
  let armed = 0;
  delBtn.onclick = () => {
    if (armed) { clearTimeout(armed); armed = 0; removeDebt(d); return; }
    delBtn.classList.add("armed");
    delBtn.title = "Нажмите ещё раз, чтобы удалить";
    armed = setTimeout(() => { armed = 0; delBtn.classList.remove("armed"); delBtn.title = "Удалить"; }, 3000);
  };
  actions.appendChild(delBtn);
  return row;
}

export function openDebts() {
  if (!state.currentUser) return;
  const ov = document.getElementById("debts-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.debtCurrency = state.currency;
  syncDebtCurBtns();
  forceFileMode = false;
  syncContactBtnUi();
  renderDebts();
}

export function closeDebts() {
  const ov = document.getElementById("debts-overlay");
  if (!ov || ov.style.display !== "flex") return;
  closeDebtReminder();
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

let reminderDebtId = null;
let reminderText = "";
let reminderCopyTimer = 0;

function fmtDebtSum(amount, cur) {
  if (state.amountsHidden) return fmt(amount, cur);
  try {
    return Number(amount).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + cur;
  } catch (e) {
    return fmt(amount, cur);
  }
}

function debtDueLabel(dueDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dueDate || ""));
  if (!m) return "";
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(dt.getTime())) return "";
  const opts = { day: "numeric", month: "long" };
  if (dt.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
  return dt.toLocaleDateString("ru-RU", opts);
}

function buildDebtReminder(d) {
  const person = d.person || "Без имени";
  const sum = fmtDebtSum(Number(d.amount) || 0, curOf(d));
  const due = debtDueLabel(d.dueDate);
  const msg = "Привет, " + person + "! Напоминаю про долг " + sum +
    (due ? " — вернуть до " + due : "") +
    ". Если уже оплатил, просто напиши. Спасибо!";
  return { person, sum, due, msg };
}

function resetReminderCopyUi() {
  const label = document.getElementById("debt-reminder-copy-label");
  const btn = document.getElementById("debt-reminder-copy");
  const hint = document.getElementById("debt-reminder-hint");
  if (label) label.textContent = "Скопировать текст";
  if (btn) btn.classList.remove("copied");
  if (hint) hint.textContent = "Вставьте текст в Telegram, WhatsApp или SMS";
}

export function openDebtReminder(d) {
  if (!d) return;
  const ov = document.getElementById("debt-reminder-overlay");
  if (!ov) return;
  const info = buildDebtReminder(d);
  reminderDebtId = d.id || "";
  reminderText = info.msg;
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText("debt-receipt-person", info.person);
  setText("debt-receipt-due", info.due || "не указан");
  setText("debt-receipt-type", "Долг · мне должны" + (d.note ? " · " + d.note : ""));
  setText("debt-receipt-amount", info.sum);
  setText("debt-receipt-msg", info.msg);
  resetReminderCopyUi();
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
}

export function closeDebtReminder() {
  const ov = document.getElementById("debt-reminder-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  reminderDebtId = null;
  const debtsOv = document.getElementById("debts-overlay");
  if (!debtsOv || debtsOv.style.display !== "flex") document.body.classList.remove("sheet-open");
}

function fallbackCopyText(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) {}
  ta.remove();
  return ok;
}

async function copyReminderToClipboard() {
  try {
    await navigator.clipboard.writeText(reminderText);
    return true;
  } catch (e) {
    return fallbackCopyText(reminderText);
  }
}

document.getElementById("debt-reminder-close").onclick = closeDebtReminder;

document.getElementById("debt-reminder-overlay").onclick = (e) => {
  if (e.target.id === "debt-reminder-overlay") closeDebtReminder();
};

document.getElementById("debt-reminder-copy").onclick = async () => {
  const ok = await copyReminderToClipboard();
  const label = document.getElementById("debt-reminder-copy-label");
  const btn = document.getElementById("debt-reminder-copy");
  const hint = document.getElementById("debt-reminder-hint");
  if (!ok) {
    if (hint) hint.textContent = "Не удалось скопировать — выделите текст в квитанции вручную";
    return;
  }
  if (label) label.textContent = "Скопировано ✓";
  if (btn) btn.classList.add("copied");
  if (hint) hint.textContent = "Текст скопирован — вставьте его в чат";
  clearTimeout(reminderCopyTimer);
  reminderCopyTimer = setTimeout(resetReminderCopyUi, 2200);
};

document.getElementById("debt-reminder-share").onclick = async () => {
  const hint = document.getElementById("debt-reminder-hint");
  if (navigator.share) {
    try {
      await navigator.share({ title: "Напоминание о долге", text: reminderText });
      if (hint) hint.textContent = "Напоминание отправлено";
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const ok = await copyReminderToClipboard();
  if (hint) hint.textContent = ok
    ? "Текст скопирован — вставьте его в Telegram или WhatsApp"
    : "Не удалось поделиться — скопируйте текст вручную";
};

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const ov = document.getElementById("debt-reminder-overlay");
  if (ov && ov.style.display === "flex") closeDebtReminder();
});

export async function addDebt() {
  if (!state.currentUser) return;
  const person = document.getElementById("debt-person").value.trim().slice(0, 40);
  const amount = parseFloat(document.getElementById("debt-amount").value);
  const note = document.getElementById("debt-note").value.trim().slice(0, 80);
  const dueEl = document.getElementById("debt-due");
  const dueDate = dueEl && /^\d{4}-\d{2}-\d{2}$/.test(dueEl.value) ? dueEl.value : "";
  if (!person) return alert("Введите имя человека");
  if (!amount || amount <= 0) return alert("Введите сумму");
  try {
    await addDoc(getDebtCol(), { type: state.debtType, person, amount, currency: state.debtCurrency || state.currency, note, dueDate, paid: false, paidAt: null, createdAt: Date.now() });
    document.getElementById("debt-person").value = "";
    document.getElementById("debt-amount").value = "";
    document.getElementById("debt-note").value = "";
    if (dueEl) dueEl.value = "";
    document.getElementById("debt-person").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function markDebtPaid(d) {
  try {
    await updateDoc(doc(getDebtCol(), d.id), { paid: true, paidAt: Date.now() });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function unmarkDebtPaid(d) {
  try {
    await updateDoc(doc(getDebtCol(), d.id), { paid: false, paidAt: null });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removeDebt(d) {
  try {
    await deleteDoc(doc(getDebtCol(), d.id));
  } catch (e) { alert("Ошибка удаления: " + e.message); }
}

export function subscribeDebts() {
  if (state.unsubDebts) { state.unsubDebts(); state.unsubDebts = null; }
  state.debtDocs = [];
  renderDebts();
  if (!state.currentUser) return;
  state.unsubDebts = onSnapshot(query(getDebtCol(), orderBy("createdAt", "desc")), snap => {
    state.debtDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderDebts();
  }, err => console.error("debts", err));
}

document.getElementById("open-debts").onclick = openDebts;

document.getElementById("debts-close").onclick = closeDebts;

document.getElementById("debts-overlay").onclick = (e) => {
  if (e.target.id === "debts-overlay") closeDebts();
};

document.getElementById("debt-add").onclick = addDebt;

export const debtContactBtn = document.getElementById("debt-contact");
const contactFileInput = document.getElementById("debt-contact-file");
const contactHint = document.getElementById("debt-contact-hint");

// Проверяем в момент нажатия: API телефонной книги есть только в Chrome на Android.
export function contactsAvailable() {
  return "contacts" in navigator && "ContactsManager" in window && !!(navigator.contacts && typeof navigator.contacts.select === "function");
}

export const contactsSupported = contactsAvailable();

let forceFileMode = false;
let contactHintTimer = 0;

function syncContactBtnUi() {
  if (!contactsAvailable() || forceFileMode) {
    debtContactBtn.title = "Выбрать контакт из файла (.vcf)";
    debtContactBtn.setAttribute("aria-label", "Выбрать контакт из файла .vcf");
  } else {
    debtContactBtn.title = "Выбрать из телефонной книги";
    debtContactBtn.setAttribute("aria-label", "Выбрать имя из телефонной книги");
  }
}

function showContactHint(text) {
  if (!contactHint) return;
  contactHint.textContent = text;
  contactHint.style.display = "block";
  clearTimeout(contactHintTimer);
  contactHintTimer = setTimeout(() => {
    contactHint.style.display = "none";
    contactHint.textContent = "";
  }, 6000);
}

function decodeQuotedPrintable(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const ch = s[i];
      const code = ch.charCodeAt(0);
      if (code < 128) bytes.push(code);
      else bytes.push(...new TextEncoder().encode(ch));
    }
  }
  try { return new TextDecoder("utf-8").decode(new Uint8Array(bytes)); } catch (e) { return s; }
}

function parseVcardNames(text) {
  const names = [];
  const blocks = String(text || "").replace(/\r\n/g, "\n").split(/BEGIN:VCARD/i).slice(1);
  blocks.forEach(block => {
    const card = block.split(/END:VCARD/i)[0];
    const lines = card.replace(/\n[ \t]/g, "").split("\n");
    let fn = "", n = "";
    lines.forEach(line => {
      const idx = line.indexOf(":");
      if (idx < 0) return;
      const head = line.slice(0, idx).toUpperCase();
      const field = head.split(";")[0];
      let val = line.slice(idx + 1);
      if (head.indexOf("QUOTED-PRINTABLE") >= 0) val = decodeQuotedPrintable(val);
      if (field === "FN" && !fn) fn = val.trim();
      else if (field === "N" && !n) {
        const parts = val.split(";").map(v => v.trim());
        n = [parts[1], parts[0]].filter(Boolean).join(" ");
      }
    });
    const full = (fn || n).replace(/\\,/g, ",").replace(/\\;/g, ";").trim();
    if (full) names.push(full);
  });
  return names;
}

syncContactBtnUi();

if (contactFileInput) {
  contactFileInput.addEventListener("change", async () => {
    const file = contactFileInput.files && contactFileInput.files[0];
    contactFileInput.value = "";
    if (!file) return;
    try {
      const names = parseVcardNames(await file.text());
      if (!names.length) {
        showContactHint("В файле нет контакта с именем. Введите имя вручную.");
        return;
      }
      const chosen = names[0].slice(0, 40);
      document.getElementById("debt-person").value = chosen;
      showContactHint(names.length > 1
        ? "В файле несколько контактов (" + names.length + "). Вставлено имя: " + chosen
        : "Имя взято из файла контакта. Его можно изменить.");
      document.getElementById("debt-amount").focus();
    } catch (e) {
      console.error("vcard", e);
      showContactHint("Не удалось прочитать файл контакта. Введите имя вручную.");
    }
  });
}

debtContactBtn.onclick = async () => {
  if (!contactsAvailable() || forceFileMode) {
    if (contactFileInput) {
      contactFileInput.value = "";
      contactFileInput.click();
    } else {
      showContactHint("Выбор из телефонной книги доступен в Chrome на Android. Введите имя вручную.");
    }
    return;
  }
  try {
    const contacts = await navigator.contacts.select(["name", "tel"], { multiple: false });
    if (!contacts || !contacts.length) return;
    const selected = contacts[0] || {};
    const name = (selected.name && selected.name[0]) || (selected.tel && selected.tel[0]) || "";
    if (!name) return;
    document.getElementById("debt-person").value = String(name).slice(0, 40);
    document.getElementById("debt-amount").focus();
  } catch (e) {
    if (e && (e.name === "InvalidStateError" || e.name === "AbortError")) return;
    console.error("contacts", e);
    if (contactFileInput) {
      forceFileMode = true;
      syncContactBtnUi();
      showContactHint(e && e.name === "SecurityError"
        ? "Браузер не дал доступ к телефонной книге. Нажмите кнопку ещё раз, чтобы выбрать файл контакта (.vcf), или введите имя вручную."
        : "Не удалось открыть телефонную книгу. Нажмите кнопку ещё раз, чтобы выбрать файл контакта (.vcf), или введите имя вручную.");
    } else {
      showContactHint("Не удалось открыть телефонную книгу. Введите имя вручную.");
    }
  }
};

["debt-person", "debt-amount", "debt-note"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addDebt();
  });
});

document.querySelectorAll("#debt-type .seg-btn").forEach(btn => btn.onclick = () => {
  state.debtType = btn.dataset.debtType;
  document.querySelectorAll("#debt-type .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
});

function syncDebtCurBtns() {
  document.querySelectorAll("#debt-currency .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.debtCur === state.debtCurrency));
}

document.querySelectorAll("#debt-currency .seg-btn").forEach(btn => btn.onclick = () => {
  state.debtCurrency = btn.dataset.debtCur;
  syncDebtCurBtns();
});

document.getElementById("debts-closed-toggle").onclick = () => {
  state.debtsShowClosed = !state.debtsShowClosed;
  renderDebts();
};
