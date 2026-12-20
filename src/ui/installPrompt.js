/**
 * MyCashᵖʳᵒ: подсказка об установке PWA.
 */
const DISMISS_KEY = "installPromptDismissedAt";
const DISMISS_DAYS = 14;

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function dismissedRecently() {
  const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - t < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

function dismiss() {
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
  const el = document.getElementById("install-prompt");
  if (el) el.hidden = true;
}

function ensureBanner() {
  let el = document.getElementById("install-prompt");
  if (el) return el;
  el = document.createElement("div");
  el.id = "install-prompt";
  el.className = "install-prompt";
  el.hidden = true;
  el.innerHTML = `
    <div class="install-prompt-text">
      <b>Установить MyCashᵖʳᵒ</b><br>
      Приложение откроется как обычное, будет работать офлайн и запускаться быстрее.
    </div>
    <div class="install-prompt-btns">
      <button type="button" class="install-prompt-btn install-prompt-do">Установить</button>
      <button type="button" class="install-prompt-btn install-prompt-close">Не сейчас</button>
    </div>
  `;
  document.body.appendChild(el);
  el.querySelector(".install-prompt-close").addEventListener("click", dismiss);
  return el;
}

let deferredPrompt = null;

function showBanner(manualText) {
  if (isStandalone() || dismissedRecently()) return;
  const el = ensureBanner();
  if (manualText) {
    el.querySelector(".install-prompt-text").innerHTML = manualText;
    const btn = el.querySelector(".install-prompt-do");
    btn.style.display = "none";
  } else {
    el.querySelector(".install-prompt-text").innerHTML = "<b>Установить MyCashᵖʳᵒ</b><br>Приложение откроется как обычное, будет работать офлайн и запускаться быстрее.";
    const btn = el.querySelector(".install-prompt-do");
    btn.style.display = "";
  }
  el.hidden = false;
}

function initInstallPrompt() {
  if (isStandalone() || dismissedRecently()) return;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    showBanner();
  });

  document.addEventListener("click", async (e) => {
    if (!e.target || !e.target.classList.contains("install-prompt-do")) return;
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    deferredPrompt = null;
    if (result && result.outcome === "accepted") dismiss();
    else dismiss();
  });

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent || "") && !window.MSStream;
  if (isIOS) {
    setTimeout(() => {
      if (!deferredPrompt && !isStandalone() && !dismissedRecently()) {
        showBanner("<b>Установить MyCashᵖʳᵒ</b><br>На iPhone: нажмите «Поделиться» (квадрат со стрелкой), затем «На экран «Домой»».");
      }
    }, 2500);
  }
}

initInstallPrompt();