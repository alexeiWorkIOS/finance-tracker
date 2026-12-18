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

function paidOf(d) {
  const amount = Number(d.amount) || 0;
  const paid = Number(d.paidAmount) || 0;
  return Math.max(0, Math.min(amount, paid));
}

function remainingOf(d) {
  if (d.paid) return 0;
  return Math.max(0, (Number(d.amount) || 0) - paidOf(d));
}

function toMain(amount, from) {
  if (from === state.currency) return amount;
  const v = convertAmount(amount, from, state.currency);
  return v == null ? 0 : v;
}

export function renderDebts() {
  const active = state.debtDocs.filter(d => !d.paid);
  const closed = state.debtDocs.filter(d => d.paid);
  const lent = active.filter(d => d.type !== "borrowed").reduce((s, d) => s + toMain(remainingOf(d), curOf(d)), 0);
  const borrowed = active.filter(d => d.type === "borrowed").reduce((s, d) => s + toMain(remainingOf(d), curOf(d)), 0);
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
  if (payDebtId && !state.debtDocs.some(d => d.id === payDebtId && !d.paid)) closeDebtPay();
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
  const amount = Number(d.amount) || 0;
  const paid = paidOf(d);
  const rest = remainingOf(d);
  const hasPartial = !d.paid && paid > 0.005 && rest > 0.005;
  const shownAmount = d.paid ? amount : (hasPartial ? rest : amount);
  let progressHtml = "";
  if (hasPartial && amount > 0) {
    const pct = Math.max(0, Math.min(100, Math.round((paid / amount) * 100)));
    progressHtml = "<div class='debt-progress'><div class='debt-progress-bar'><i style='width:" + pct + "%'></i></div>" +
      "<div class='debt-progress-text'>" + (borrowed ? "Выплачено " : "Возвращено ") +
      esc(fmtDebtSum(paid, curOf(d))) + " из " + esc(fmtDebtSum(amount, curOf(d))) + "</div></div>";
  }
  row.innerHTML = "<div class='debt-avatar'>" + esc(initials) + "</div>" +
    "<div class='debt-main'><div class='debt-person'>" + esc(person) + "</div>" +
    "<div class='debt-meta'>" + esc(meta) + "</div>" + progressHtml +
    (d.paid ? "<span class='debt-stamp'>Закрыт!</span>" : "") + "</div>" +
    "<div class='debt-side'><span class='debt-amount " + (borrowed ? "borrowed" : "lent") + "'>" +
    (borrowed ? "−" : "+") + fmt(shownAmount, curOf(d)) + "</span>" +
    "<div class='debt-actions'></div></div>";
  const actions = row.querySelector(".debt-actions");
  if (!d.paid) {
    const payBtn = document.createElement("button");
    payBtn.type = "button";
    payBtn.className = "debt-act pay";
    payBtn.title = borrowed ? "Частично выплатить" : "Частично вернуть";
    payBtn.setAttribute("aria-label", borrowed ? "Частично выплатить долг" : "Частично вернуть долг");
    payBtn.innerHTML = svgIcon("hand-coins", 15);
    payBtn.onclick = () => openDebtPay(d);
    actions.appendChild(payBtn);
  }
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
  checkBtn.title = d.paid ? "Вернуть в активные" : "Погасить полностью";
  checkBtn.setAttribute("aria-label", d.paid ? "Вернуть долг в активные" : "Погасить долг полностью");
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
  closeDebtPay();
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

let reminderDebtId = null;
let reminderText = "";
let reminderCopyTimer = 0;
let payDebtId = null;
let payDebtData = null;
let payBusy = false;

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
  const total = Number(d.amount) || 0;
  const paid = paidOf(d);
  const rest = remainingOf(d);
  const sum = fmtDebtSum(rest, curOf(d));
  const paidSum = paid > 0.005 ? fmtDebtSum(paid, curOf(d)) : "";
  const due = debtDueLabel(d.dueDate);
  const phrase = paid > 0.005 ? "про оставшуюся часть долга " : "про долг ";
  const msg = "Привет, " + person + "! Напоминаю " + phrase + sum +
    (due ? " — вернуть до " + due : "") +
    ". Если уже оплатил, просто напиши. Спасибо!";
  return { person, sum, paidSum, paid, due, msg };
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
  const paidRow = document.getElementById("debt-receipt-paid-row");
  if (paidRow) paidRow.style.display = info.paid > 0.005 ? "" : "none";
  setText("debt-receipt-paid", info.paidSum);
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

function renderPaySheet(d) {
  const borrowed = d.type === "borrowed";
  const amount = Number(d.amount) || 0;
  const paid = paidOf(d);
  const rest = Math.max(0, amount - paid);
  const cur = curOf(d);
  const pct = amount > 0 ? Math.max(0, Math.min(100, Math.round((paid / amount) * 100))) : 0;
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const card = document.querySelector("#debt-pay-overlay .debt-pay-card");
  if (card) card.classList.toggle("borrowed", borrowed);
  setText("debt-pay-person", (d.person || "Без имени") + (borrowed ? " · я должен" : " · мне должны"));
  setText("debt-pay-rest-label", borrowed ? "Осталось выплатить" : "Осталось вернуть");
  setText("debt-pay-rest", fmtDebtSum(rest, cur));
  const bar = document.getElementById("debt-pay-progress-bar");
  if (bar) bar.style.width = pct + "%";
  setText("debt-pay-paid", paid > 0.005
    ? (borrowed ? "Выплачено " : "Возвращено ") + fmtDebtSum(paid, cur) + " из " + fmtDebtSum(amount, cur)
    : "Платежей ещё не было");
  setText("debt-pay-cur", cur);

  const history = document.getElementById("debt-pay-history");
  const list = document.getElementById("debt-pay-history-list");
  const payments = Array.isArray(d.payments) ? d.payments.filter(p => p && Number(p.amount) > 0) : [];
  if (history && list) {
    if (payments.length) {
      history.style.display = "block";
      list.innerHTML = "";
      payments.slice().reverse().forEach(p => {
        const row = document.createElement("div");
        row.className = "debt-pay-history-row";
        const dt = new Date(p.at || Date.now());
        const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) +
          (dt.getFullYear() !== new Date().getFullYear() ? " " + dt.getFullYear() : "");
        row.innerHTML = "<span>" + esc(dateStr) + "</span><b>" + esc(fmtDebtSum(Number(p.amount) || 0, cur)) + "</b>";
        list.appendChild(row);
      });
    } else {
      history.style.display = "none";
      list.innerHTML = "";
    }
  }
}

function updateDebtPayPreview(d) {
  const input = document.getElementById("debt-pay-amount");
  const preview = document.getElementById("debt-pay-preview");
  if (!input || !preview) return;
  const rest = remainingOf(d);
  const cur = curOf(d);
  preview.classList.remove("ok", "warn");
  const raw = String(input.value).trim().replace(",", ".");
  if (!raw) {
    preview.textContent = "Можно внести часть суммы или весь остаток";
    return;
  }
  const val = parseFloat(raw);
  if (!isFinite(val) || val <= 0) {
    preview.textContent = "Сумма должна быть больше нуля";
    preview.classList.add("warn");
    return;
  }
  if (val > rest + 0.005) {
    preview.textContent = "Больше остатка (" + fmtDebtSum(rest, cur) + ") внести нельзя";
    preview.classList.add("warn");
    return;
  }
  if (val >= rest - 0.005) {
    preview.textContent = "Долг будет закрыт полностью ✓";
    preview.classList.add("ok");
    return;
  }
  preview.textContent = "После платежа останется: " + fmtDebtSum(rest - val, cur);
}

function hideDebtPayError() {
  const el = document.getElementById("debt-pay-error");
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
}

function showDebtPayError(msg) {
  const el = document.getElementById("debt-pay-error");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
}

export function openDebtPay(d) {
  if (!d || d.paid) return;
  const ov = document.getElementById("debt-pay-overlay");
  if (!ov) return;
  payDebtId = d.id || "";
  payDebtData = d;
  renderPaySheet(d);
  const input = document.getElementById("debt-pay-amount");
  if (input) input.value = "";
  const preview = document.getElementById("debt-pay-preview");
  if (preview) {
    preview.textContent = "Можно внести часть суммы или весь остаток";
    preview.classList.remove("ok", "warn");
  }
  hideDebtPayError();
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => { if (input && ov.style.display === "flex") input.focus(); }, 60);
}

export function closeDebtPay() {
  const ov = document.getElementById("debt-pay-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  payDebtId = null;
  payDebtData = null;
  payBusy = false;
  const debtsOv = document.getElementById("debts-overlay");
  const remOv = document.getElementById("debt-reminder-overlay");
  if ((!debtsOv || debtsOv.style.display !== "flex") && (!remOv || remOv.style.display !== "flex")) {
    document.body.classList.remove("sheet-open");
  }
}

document.getElementById("debt-pay-close").onclick = closeDebtPay;

document.getElementById("debt-pay-overlay").onclick = (e) => {
  if (e.target.id === "debt-pay-overlay") closeDebtPay();
};

document.getElementById("debt-pay-amount").addEventListener("input", () => {
  if (payDebtData) updateDebtPayPreview(payDebtData);
  hideDebtPayError();
});

document.getElementById("debt-pay-amount").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("debt-pay-submit").click();
  }
});

document.getElementById("debt-pay-half").onclick = () => {
  if (!payDebtData) return;
  const rest = remainingOf(payDebtData);
  const val = Math.round((rest / 2) * 100) / 100;
  const input = document.getElementById("debt-pay-amount");
  if (input) input.value = String(val);
  updateDebtPayPreview(payDebtData);
  hideDebtPayError();
};

document.getElementById("debt-pay-full").onclick = () => {
  if (!payDebtData) return;
  const input = document.getElementById("debt-pay-amount");
  if (input) input.value = String(Math.round(remainingOf(payDebtData) * 100) / 100);
  updateDebtPayPreview(payDebtData);
  hideDebtPayError();
};

document.getElementById("debt-pay-submit").onclick = async () => {
  const d = payDebtData;
  if (!d || payBusy) return;
  const input = document.getElementById("debt-pay-amount");
  const rest = remainingOf(d);
  const val = parseFloat(String(input ? input.value : "").trim().replace(",", "."));
  if (!isFinite(val) || val <= 0) return showDebtPayError("Введите сумму больше нуля");
  if (val > rest + 0.005) return showDebtPayError("Сумма больше остатка долга (" + fmtDebtSum(rest, curOf(d)) + ")");
  hideDebtPayError();
  payBusy = true;
  const btn = document.getElementById("debt-pay-submit");
  if (btn) btn.disabled = true;
  try {
    await addDebtPayment(d, val);
    closeDebtPay();
  } catch (e) {
    payBusy = false;
    if (btn) btn.disabled = false;
    showDebtPayError("Не удалось сохранить платёж: " + (e && e.message ? e.message : "ошибка"));
  }
};

document.getElementById("debt-pay-undo").onclick = async () => {
  const d = payDebtData;
  if (!d || payBusy) return;
  const payments = Array.isArray(d.payments) ? d.payments.slice() : [];
  if (!payments.length) return;
  payments.pop();
  const amount = Number(d.amount) || 0;
  const paidSum = Math.min(amount, payments.reduce((s, p) => s + (Number(p && p.amount) || 0), 0));
  try {
    await updateDoc(doc(getDebtCol(), d.id), { payments, paidAmount: paidSum, paid: false, paidAt: null });
    closeDebtPay();
  } catch (e) {
    showDebtPayError("Не удалось отменить платёж: " + (e && e.message ? e.message : "ошибка"));
  }
};

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const ov = document.getElementById("debt-pay-overlay");
  if (ov && ov.style.display === "flex") closeDebtPay();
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
    await addDoc(getDebtCol(), { type: state.debtType, person, amount, currency: state.debtCurrency || state.currency, note, dueDate, paid: false, paidAt: null, paidAmount: 0, payments: [], createdAt: Date.now() });
    document.getElementById("debt-person").value = "";
    document.getElementById("debt-amount").value = "";
    document.getElementById("debt-note").value = "";
    if (dueEl) dueEl.value = "";
    document.getElementById("debt-person").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function addDebtPayment(d, paymentAmount) {
  const amount = Number(d.amount) || 0;
  const paidBefore = paidOf(d);
  const rest = Math.max(0, amount - paidBefore);
  const val = Math.round((Number(paymentAmount) || 0) * 100) / 100;
  if (!isFinite(val) || val <= 0) throw new Error("Введите сумму больше нуля");
  if (val > rest + 0.005) throw new Error("Сумма больше остатка долга");
  const fully = rest - val <= 0.005;
  const nextPaid = fully ? amount : Math.min(amount, Math.round((paidBefore + val) * 100) / 100);
  const payments = Array.isArray(d.payments) ? d.payments.slice() : [];
  payments.push({ amount: fully ? Math.min(val, rest) : val, at: Date.now() });
  await updateDoc(doc(getDebtCol(), d.id), {
    paidAmount: nextPaid,
    payments,
    paid: fully,
    paidAt: fully ? Date.now() : null
  });
  return { fully, remaining: fully ? 0 : Math.max(0, amount - nextPaid) };
}

export async function markDebtPaid(d) {
  const amount = Number(d.amount) || 0;
  const paidBefore = paidOf(d);
  const rest = Math.max(0, amount - paidBefore);
  const payments = Array.isArray(d.payments) ? d.payments.slice() : [];
  if (rest > 0.005) payments.push({ amount: rest, at: Date.now() });
  try {
    await updateDoc(doc(getDebtCol(), d.id), { paid: true, paidAt: Date.now(), paidAmount: amount, payments });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function unmarkDebtPaid(d) {
  const amount = Number(d.amount) || 0;
  const payments = Array.isArray(d.payments) ? d.payments.slice() : [];
  let restored = 0;
  if (payments.length) {
    const last = payments.pop();
    restored = Math.max(0, Math.min(amount, paidOf(d) - (Number(last && last.amount) || 0)));
  }
  try {
    await updateDoc(doc(getDebtCol(), d.id), { paid: false, paidAt: null, paidAmount: restored, payments });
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
