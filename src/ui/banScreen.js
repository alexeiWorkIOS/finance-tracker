/**
 * MyCashᵖʳᵒ: ui/banScreen — тёмный экран «Вы забанены» (вариант 3).
 */
import { signOut } from "../config/firebase.js";
import { banReasonText, banUntilText, sendBanAppeal } from "../services/bans.js";

const ov = document.getElementById("ban-overlay");
const emailEl = document.getElementById("ban-email");
const infoEl = document.getElementById("ban-info");
const reasonEl = document.getElementById("ban-reason");
const untilEl = document.getElementById("ban-until");
const supportBtn = document.getElementById("ban-support-btn");
const closeBtn = document.getElementById("ban-close-btn");
const appealBox = document.getElementById("ban-appeal");
const appealText = document.getElementById("ban-appeal-text");
const sendBtn = document.getElementById("ban-appeal-send");
const hintEl = document.getElementById("ban-appeal-hint");
const doneBox = document.getElementById("ban-done");

let currentEmail = "";
let sending = false;

function setAppealOpen(open) {
  if (appealBox) appealBox.hidden = !open;
  if (supportBtn) supportBtn.style.display = open ? "none" : "";
}

export function showBanScreen(email, ban) {
  if (!ov) return;
  currentEmail = String(email || "");
  if (emailEl) emailEl.textContent = currentEmail;
  const reason = ban ? (ban.reasonText || banReasonText(ban.reason)) : "";
  if (infoEl) infoEl.hidden = !ban;
  if (reasonEl) reasonEl.textContent = reason || "причина не указана";
  if (untilEl) untilEl.textContent = ban ? banUntilText(ban.until) : "";
  if (appealText) appealText.value = "";
  if (doneBox) doneBox.hidden = true;
  if (hintEl) {
    hintEl.classList.remove("err");
    hintEl.textContent = "Ответ придёт на вашу почту";
  }
  setAppealOpen(false);
  ov.hidden = false;
}

export function hideBanScreen() {
  if (!ov) return;
  ov.hidden = true;
}

if (supportBtn) {
  supportBtn.onclick = () => {
    setAppealOpen(true);
    if (appealText) appealText.focus();
  };
}

if (closeBtn) {
  closeBtn.onclick = () => {
    hideBanScreen();
    signOut();
  };
}

if (sendBtn) {
  sendBtn.onclick = async () => {
    if (sending) return;
    const text = String(appealText ? appealText.value : "").trim();
    if (hintEl) hintEl.classList.remove("err");
    if (text.length < 3) {
      if (hintEl) {
        hintEl.classList.add("err");
        hintEl.textContent = "Напишите пару слов о ситуации";
      }
      return;
    }
    sending = true;
    sendBtn.disabled = true;
    sendBtn.textContent = "Отправляем…";
    const res = await sendBanAppeal(currentEmail, text);
    sending = false;
    sendBtn.disabled = false;
    sendBtn.textContent = "Отправить";
    if (res.saved || res.mailed) {
      setAppealOpen(false);
      if (doneBox) doneBox.hidden = false;
      if (appealText) appealText.value = "";
    } else if (hintEl) {
      hintEl.classList.add("err");
      hintEl.textContent = "Не удалось отправить сообщение. Попробуйте ещё раз.";
    }
  };
}
