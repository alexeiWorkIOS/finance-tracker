/**
 * MyCashᵖʳᵒ: ui/transfer — перевод между счетами.
 */
import { addDoc, deleteDoc, doc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { authorFields } from "../services/author.js";
import { render } from "./home.js";

const ACCOUNT_LABELS = { card: "Карта", cash: "Наличка", savings: "Копилка" };

export function openTransfer() {
  const ov = document.getElementById("transfer-overlay");
  if (!ov) return;
  document.getElementById("transfer-from").value = "card";
  document.getElementById("transfer-to").value = "savings";
  document.getElementById("transfer-amount").value = "";
  document.getElementById("transfer-note").value = "";
  const err = document.getElementById("transfer-error");
  if (err) { err.hidden = true; err.textContent = ""; }
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => document.getElementById("transfer-amount").focus(), 60);
}

export function closeTransfer() {
  const ov = document.getElementById("transfer-overlay");
  if (ov) ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

document.getElementById("transfer-close").onclick = closeTransfer;
const transferOverlay = document.getElementById("transfer-overlay");
if (transferOverlay) transferOverlay.onclick = e => { if (e.target === transferOverlay) closeTransfer(); };

document.getElementById("transfer-submit").onclick = async () => {
  if (!state.currentUser) return;
  const from = document.getElementById("transfer-from").value;
  const to = document.getElementById("transfer-to").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);
  const note = (document.getElementById("transfer-note").value || "").trim().slice(0, 120);
  const err = document.getElementById("transfer-error");
  const showErr = (msg) => { if (err) { err.textContent = msg; err.hidden = false; } };
  if (from === to) { showErr("Выберите разные счета"); return; }
  if (!amount || amount <= 0) { showErr("Введите сумму больше нуля"); return; }
  if (err) err.hidden = true;
  const btn = document.getElementById("transfer-submit");
  if (btn) btn.disabled = true;
  try {
    const currency = state.currency;
    const now = Date.now();
    const transferId = "tr-" + now + "-" + Math.random().toString(36).slice(2, 8);
    const base = { currency, note: note || "Перевод", createdAt: now, category: "Перевод", categoryIcon: "send", categoryColor: "#2563eb", transfer: true, transferId, ...authorFields() };
    await addDoc(getCol(), { ...base, account: from, type: "expense", amount });
    await addDoc(getCol(), { ...base, account: to, type: "income", amount });
    closeTransfer();
  } catch (e) {
    showErr("Ошибка сохранения: " + e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

// Кнопка на главной
const homeBtn = document.getElementById("home-transfer-op");
if (homeBtn) homeBtn.onclick = openTransfer;
