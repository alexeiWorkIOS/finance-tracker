/**
 * MyCashᵖʳᵒ: голосовой ввод суммы в форме «Добавить операцию».
 * Использует Web Speech API браузера, без внешних сервисов.
 */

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
  // Числа цифрами: «1 500,50», «523», «45.5»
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

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

export function initVoiceAmount() {
  const btn = document.getElementById("add-mic");
  const input = document.getElementById("amount");
  if (!btn || !input || !SR) return;

  btn.hidden = false;
  let rec = null;
  let listening = false;

  const stop = () => {
    listening = false;
    btn.classList.remove("rec");
    if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } rec = null; }
  };

  const start = () => {
    if (listening) { stop(); return; }
    try {
      rec = new SR();
      rec.lang = "ru-RU";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = e => {
        const transcript = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : "";
        const value = parseRuAmount(transcript);
        if (value) {
          input.value = String(value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (transcript) {
          alert("Не понял сумму: «" + transcript + "». Скажите, например: «пятьсот двадцать три рубля».");
        }
      };
      rec.onerror = e => {
        stop();
        if (e && e.error === "not-allowed") alert("Разрешите доступ к микрофону в настройках браузера.");
        else if (e && e.error === "no-speech") alert("Речь не распознана. Попробуйте ещё раз.");
      };
      rec.onend = stop;
      listening = true;
      btn.classList.add("rec");
      rec.start();
    } catch (e) {
      stop();
    }
  };

  btn.addEventListener("click", start);
}

initVoiceAmount();
