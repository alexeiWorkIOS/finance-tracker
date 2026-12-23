/**
 * MyCashᵖʳᵒ: подсказка об установке PWA и кнопка установки в профиле.
 */
const DISMISS_KEY = "installPromptDismissedAt";
const DISMISS_DAYS = 14;

const ANDROID_STEPS = [
  "Нажмите «⋮» в правом верхнем углу браузера.",
  "Выберите «Установить приложение» или «Добавить на главный экран».",
  "Подтвердите установку — значок MyCashᵖʳᵒ появится на главном экране."
];

const IOS_STEPS = [
  "Нажмите кнопку «Поделиться» (квадрат со стрелкой) внизу экрана Safari.",
  "Прокрутите список и выберите «На экран „Домой“».",
  "Нажмите «Добавить» — значок MyCashᵖʳᵒ появится на главном экране."
];

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent || "");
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
let installed = false;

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

function syncInstallButton() {
  const btn = document.getElementById("menu-install");
  if (!btn) return;
  btn.style.display = (isStandalone() || installed) ? "none" : "";
}

function closeInstallGuide() {
  const ov = document.getElementById("install-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

function buildStepsBlock(title, steps) {
  const block = document.createElement("div");
  block.className = "install-block";
  const head = document.createElement("div");
  head.className = "install-block-title";
  head.textContent = title;
  const list = document.createElement("ol");
  list.className = "install-steps-list";
  steps.forEach(step => {
    const li = document.createElement("li");
    li.textContent = step;
    list.appendChild(li);
  });
  block.append(head, list);
  return block;
}

function openInstallGuide() {
  const ov = document.getElementById("install-overlay");
  if (!ov) return;
  const lead = document.getElementById("install-lead");
  const stepsEl = document.getElementById("install-steps");
  if (!lead || !stepsEl) return;
  stepsEl.innerHTML = "";

  let leadText;
  let blocks;
  if (isIOS()) {
    leadText = "Добавьте MyCashᵖʳᵒ на экран «Домой» — приложение откроется без адресной строки и будет работать как обычное.";
    blocks = [{ title: "Safari на iPhone и iPad", steps: IOS_STEPS }];
  } else if (isAndroid()) {
    leadText = "Добавьте MyCashᵖʳᵒ на главный экран — приложение откроется без адресной строки и будет работать как обычное.";
    blocks = [{ title: "Chrome на Android", steps: ANDROID_STEPS }];
  } else {
    leadText = "Откройте MyCashᵖʳᵒ на телефоне в браузере и добавьте на главный экран.";
    blocks = [
      { title: "Android (Chrome)", steps: ANDROID_STEPS },
      { title: "iPhone и iPad (Safari)", steps: IOS_STEPS }
    ];
  }
  lead.textContent = leadText;
  blocks.forEach(block => stepsEl.appendChild(buildStepsBlock(block.title, block.steps)));

  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  const closeBtn = document.getElementById("install-close");
  if (closeBtn) setTimeout(() => closeBtn.focus(), 80);
}

async function runNativePrompt() {
  if (!deferredPrompt) return false;
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  try {
    promptEvent.prompt();
    const result = await promptEvent.userChoice;
    if (result && result.outcome === "accepted") {
      dismiss();
    }
    return true;
  } catch (e) {
    console.error("install prompt", e);
    return false;
  }
}

async function handleInstallClick() {
  if (isStandalone() || installed) return;
  if (deferredPrompt) {
    await runNativePrompt();
    return;
  }
  openInstallGuide();
}

function initInstallPrompt() {
  const installBtn = document.getElementById("menu-install");
  if (installBtn) installBtn.addEventListener("click", handleInstallClick);
  syncInstallButton();

  const closeBtn = document.getElementById("install-close");
  if (closeBtn) closeBtn.addEventListener("click", closeInstallGuide);
  const installOv = document.getElementById("install-overlay");
  if (installOv) {
    installOv.addEventListener("click", (e) => {
      if (e.target.id === "install-overlay") closeInstallGuide();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeInstallGuide();
    });
  }

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    dismiss();
    syncInstallButton();
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!dismissedRecently()) showBanner();
  });

  document.addEventListener("click", async (e) => {
    if (!e.target || !e.target.classList.contains("install-prompt-do")) return;
    if (!deferredPrompt) return;
    await runNativePrompt();
  });

  if (isStandalone() || dismissedRecently()) return;

  if (isIOS()) {
    setTimeout(() => {
      if (!deferredPrompt && !isStandalone() && !dismissedRecently()) {
        showBanner("<b>Установить MyCashᵖʳᵒ</b><br>На iPhone: нажмите «Поделиться» (квадрат со стрелкой), затем «На экран «Домой»».");
      }
    }, 2500);
  }
}

initInstallPrompt();
