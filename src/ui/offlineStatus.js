/**
 * MyCashᵖʳᵒ: индикатор оффлайн-режима и синхронизации.
 */
const TOAST_ID = "offline-status-toast";

function ensureToast() {
  let el = document.getElementById(TOAST_ID);
  if (el) return el;
  el = document.createElement("div");
  el.id = TOAST_ID;
  el.className = "offline-toast";
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

function show(text, kind) {
  const el = ensureToast();
  el.textContent = text;
  el.classList.toggle("offline", kind === "offline");
  el.classList.toggle("online", kind === "online");
  el.hidden = false;
  clearTimeout(el._t);
  if (kind === "online") {
    el._t = setTimeout(() => { el.hidden = true; }, 3000);
  }
}

export function initOfflineStatus() {
  const update = () => {
    if (navigator.onLine) {
      show("Соединение восстановлено. Данные синхронизируются.", "online");
    } else {
      show("Оффлайн: изменения сохраняются локально и синхронизируются при подключении.", "offline");
    }
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  if (!navigator.onLine) update();
}

initOfflineStatus();
EOF