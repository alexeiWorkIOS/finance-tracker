/**
 * MyCashᵖʳᵒ: голосовой ввод суммы и категории в форме «Добавить операцию».
 * Использует Web Speech API браузера, без внешних сервисов.
 * Вариант 1: центрированное окно с микрофоном, волной и результатом.
 */

import { state } from "../state/store.js";

const UNITS = {
  ноль: 0, нуль: 0, один: 1, одна: 1, одно: 1, два: 2, две: 2, три: 3, четыре: 4,
  пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, одиннадцать: 11,
  двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16,
  семнадцать: 17, восемнадцать: 18, девятнадцать: 19
};

const TENS = {
  двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60,
  семьдесят: 70, восемьдесят: 80, девяносто: 90
};

const HUNDREDS = {
  сто: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500,
  шестьсот: 600, семьсот: 700, восемьсот: 800, девятьсот: 900
};

function parseGroup(words) {
  let total = 0;
  let current = 0;
  for (const w of words) {
    if (w in HUNDREDS) { total += HUNDREDS[w]; current += HUNDREDS[w]; }
    else if (w in TENS) { total += TENS[w]; current += TENS[w]; }
    else if (w in UNITS) { total += UNITS[w]; current += UNITS[w]; }
    else if (w === "полторы" || w === "полтора") { total += 1.5; current += 1.5; }
  }
  return { total, has: current > 0 || words.includes("ноль") || words.includes("нуль") };
}

function wordsToNumber(tokens) {
  if (!tokens.length) return null;
  let i = 0;
  let result = 0;
  let thousands = null;
  let rest = [];
  const tIdx = tokens.findIndex(t => t.startsWith("тысяч"));
  if (tIdx !== -1) {
    const left = tokens.slice(0, tIdx);
    rest = tokens.slice(tIdx + 1);
    if (!left.length) thousands = 1;
    else if (left.length === 1 && (left[0] === "полторы" || left[0] === "полтора")) thousands = 1.5;
    else {
      const g = parseGroup(left);
      thousands = g.has ? g.total : 1;
    }
    result = thousands * 1000;
    i = tIdx + 1;
  } else {
    rest = tokens;
    i = 0;
  }
  const g = parseGroup(rest);
  if (g.has) result += g.total;
  else if (thousands === null) return null;
  return result;
}

export function parseRuAmount(text) {
  if (!text) return null;
  let s = String(text).toLowerCase().replace(/ё/g, "е");
  const numMatch = s.replace(/\s+/g, "").match(/\d+(?:[.,]\d{1,2})?/);
  if (numMatch) {
    const n = parseFloat(numMatch[0].replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const tokens = s.replace(/[^а-я\s]/g, " ").split(/\s+/).filter(Boolean);
  const kopIdx = tokens.findIndex(t => t.startsWith("копейк") || t.startsWith("копеек") || t.startsWith("коп"));
  let kop = 0;
  let mainTokens = tokens;
  if (kopIdx !== -1) {
    const kopWords = tokens.slice(Math.max(0, kopIdx - 2), kopIdx).filter(w => w in UNITS || w in TENS || w in HUNDREDS);
    const kg = parseGroup(kopWords);
    kop = kg.has ? kg.total : 0;
    mainTokens = tokens.slice(0, kopWords.length ? kopIdx - kopWords.length : kopIdx).concat(tokens.slice(kopIdx + 1));
  }
  const rub = wordsToNumber(mainTokens.filter(w => !["рубль", "рубля", "рублей", "руб", "и", "пожалуйста", "целых", "целые"].includes(w)));
  if (rub === null) return null;
  const value = rub + (kop ? kop / 100 : 0);
  return value > 0 ? Math.round(value * 100) / 100 : null;
}

function findCategory(transcript) {
  const type = document.getElementById("type") ? document.getElementById("type").value : "expense";
  const cats = (state.categories || []).filter(c => c.type === type);
  const low = String(transcript || "").toLowerCase();
  let best = null;
  for (const c of cats) {
    const name = String(c.name || "").toLowerCase();
    if (!name) continue;
    if (low.includes(name)) {
      if (!best || name.length > String(best.name || "").length) best = c;
    }
  }
  return best;
}

const MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

export function initVoiceAmount() {
  const btn = document.getElementById("add-mic");
  const input = document.getElementById("amount");
  const catSelect = document.getElementById("category");
  if (!btn || !input || !SR) return;

  btn.hidden = false;

  // Создаём модальное окно один раз.
  const overlay = document.createElement("div");
  overlay.className = "voice-modal-overlay";
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="voice-modal">' +
      '<span class="voice-modal-mic">' + MIC_SVG + '</span>' +
      '<div class="voice-modal-title" id="voice-modal-title">Говорите…</div>' +
      '<div class="voice-modal-text" id="voice-modal-text">Скажите сумму и категорию, например: «500 рублей продукты».</div>' +
      '<div class="voice-modal-wave" id="voice-modal-wave"><span></span><span></span><span></span><span></span><span></span></div>' +
      '<div class="voice-modal-result" id="voice-modal-result">Слушаем…</div>' +
      '<div class="voice-modal-btns">' +
        '<button type="button" class="voice-modal-btn soft" id="voice-modal-cancel">Отмена</button>' +
        '<button type="button" class="voice-modal-btn primary" id="voice-modal-add">Добавить</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  const titleEl = overlay.querySelector("#voice-modal-title");
  const textEl = overlay.querySelector("#voice-modal-text");
  const waveEl = overlay.querySelector("#voice-modal-wave");
  const resultEl = overlay.querySelector("#voice-modal-result");
  const cancelBtn = overlay.querySelector("#voice-modal-cancel");
  const addBtn = overlay.querySelector("#voice-modal-add");

  let rec = null;
  let listening = false;
  let pendingAmount = null;
  let pendingCatId = null;
  let pendingTranscript = "";

  const stopRec = () => {
    listening = false;
    if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } rec = null; }
  };

  const openModal = () => {
    overlay.hidden = false;
    document.body.classList.add("sheet-open");
  };

  const closeModal = () => {
    overlay.hidden = true;
    document.body.classList.remove("sheet-open");
    stopRec();
  };

  const startListening = () => {
    openModal();
    pendingAmount = null;
    pendingCatId = null;
    pendingTranscript = "";
    if (titleEl) titleEl.textContent = "Говорите…";
    if (textEl) textEl.textContent = "Скажите сумму и категорию, например: «500 рублей продукты».";
    if (resultEl) resultEl.textContent = "Слушаем…";
    if (waveEl) waveEl.style.display = "flex";

    try {
      rec = new SR();
      rec.lang = "ru-RU";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = e => {
        const transcript = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : "";
        pendingTranscript = transcript;
        const value = parseRuAmount(transcript);
        const cat = findCategory(transcript);
        pendingAmount = value;
        pendingCatId = cat ? cat.id : null;

        if (value || cat) {
          const parts = [];
          if (value) parts.push(value + " ₽");
          if (cat) parts.push(cat.name);
          if (resultEl) resultEl.innerHTML = "Распознано: <b>" + (parts.length ? parts.join(" · ") : transcript) + "</b>";
        } else if (transcript) {
          if (resultEl) resultEl.textContent = "Не понял: «" + transcript + "». Попробуйте ещё раз.";
        } else {
          if (resultEl) resultEl.textContent = "Речь не распознана.";
        }
      };
      rec.onerror = e => {
        stopRec();
        if (waveEl) waveEl.style.display = "none";
        if (e && e.error === "not-allowed") {
          if (resultEl) resultEl.textContent = "Разрешите доступ к микрофону в настройках браузера.";
        } else if (e && e.error === "no-speech") {
          if (resultEl) resultEl.textContent = "Речь не распознана. Попробуйте ещё раз.";
        } else {
          if (resultEl) resultEl.textContent = "Ошибка распознавания.";
        }
      };
      rec.onend = () => {
        listening = false;
        if (waveEl) waveEl.style.display = "none";
      };
      listening = true;
      rec.start();
    } catch (e) {
      stopRec();
      if (waveEl) waveEl.style.display = "none";
      if (resultEl) resultEl.textContent = "Не удалось запустить микрофон.";
    }
  };

  btn.addEventListener("click", () => {
    if (overlay.hidden) startListening();
  });

  cancelBtn.addEventListener("click", () => {
    closeModal();
  });

  overlay.addEventListener("click", e => {
    if (e.target === overlay) closeModal();
  });

  addBtn.addEventListener("click", () => {
    if (!pendingAmount) {
      if (resultEl) resultEl.textContent = "Сначала скажите сумму.";
      return;
    }
    input.value = String(pendingAmount);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    if (pendingCatId && catSelect) {
      catSelect.value = pendingCatId;
      catSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
    closeModal();
  });
}

initVoiceAmount();
EOF