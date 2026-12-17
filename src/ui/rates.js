/**
 * MyCashᵖʳᵒ: ui/rates — курсы валют в профиле (к выбранной валюте).
 */
import { state } from "../state/store.js";

const CURRENCIES = [
  { code: "RUB", symbol: "₽", name: "Рубль", cls: "c-rub" },
  { code: "USD", symbol: "$", name: "Доллар", cls: "c-usd" },
  { code: "EUR", symbol: "€", name: "Евро", cls: "c-eur" },
  { code: "BYN", symbol: "BYN", name: "Бел. рубль", cls: "c-byn" }
];

const STORAGE_KEY = "fxRatesV1";
const STALE_MS = 60 * 1000;
const FOCUS_STALE_MS = 15 * 1000;
const TICK_MS = 15 * 1000;
const FETCH_TIMEOUT = 8000;

let rates = null;      // { RUB: 1, USD, EUR, BYN } — сколько единиц валюты за 1 RUB
let fetchedAt = 0;
let dataAt = 0;
let source = "";
let loading = false;
let lastError = false;
let wired = false;
let convFrom = null;
let convTo = null;

export function codeOf(cur) {
  const hit = CURRENCIES.find(c => c.symbol === cur || c.code === cur);
  return hit ? hit.code : null;
}

function baseCode() {
  return codeOf(state.currency) || "RUB";
}

// Перевести сумму из одной валюты в другую по текущим курсам. null — курсов ещё нет.
export function convertAmount(amount, from, to) {
  if (!rates) return null;
  const fc = codeOf(from), tc = codeOf(to);
  if (!fc || !tc) return null;
  if (fc === tc) return amount;
  return amount / rates[fc] * rates[tc];
}

function loadCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || !raw.rates) return;
    const r = raw.rates;
    if (!["RUB", "USD", "EUR", "BYN"].every(k => Number(r[k]) > 0 && isFinite(Number(r[k])))) return;
    rates = { RUB: 1, USD: Number(r.USD), EUR: Number(r.EUR), BYN: Number(r.BYN) };
    fetchedAt = Number(raw.fetchedAt) || 0;
    dataAt = Number(raw.dataAt) || fetchedAt;
    source = String(raw.source || "");
  } catch (e) { /* localStorage недоступен — работаем без кеша */ }
}

function pickRates(src) {
  const out = { RUB: 1 };
  ["USD", "EUR", "BYN"].forEach(code => {
    const v = Number(src[code]);
    if (!(v > 0) || !isFinite(v)) throw new Error("bad rate " + code);
    out[code] = v;
  });
  return out;
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  try {
    const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fromErApi() {
  const j = await fetchJson("https://open.er-api.com/v6/latest/RUB");
  if (!j || j.result !== "success" || !j.rates) throw new Error("er-api");
  return {
    rates: pickRates(j.rates),
    dataAt: Number(j.time_last_update_unix) ? Number(j.time_last_update_unix) * 1000 : Date.now(),
    source: "open.er-api.com"
  };
}

async function fromCurrencyApi() {
  const j = await fetchJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/rub.json");
  const r = j && j.rub;
  if (!r) throw new Error("currency-api");
  return {
    rates: pickRates({ USD: r.usd, EUR: r.eur, BYN: r.byn }),
    dataAt: j.date ? Date.parse(j.date + "T12:00:00") : Date.now(),
    source: "currency-api"
  };
}

async function loadRates() {
  let err;
  for (const fn of [fromErApi, fromCurrencyApi]) {
    try { return await fn(); } catch (e) { err = e; }
  }
  throw err || new Error("rates unavailable");
}

function formatValue(v) {
  if (!isFinite(v) || v <= 0) return "—";
  const digits = v < 1 ? 4 : 2;
  return v.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: digits });
}

function shortDate(ts) {
  const d = new Date(ts || Date.now());
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

function shortTime(ts) {
  return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function homeVisible() {
  const v = document.getElementById("app-view");
  if (!v || v.style.display === "none") return false;
  const strip = document.getElementById("fx-home");
  return !strip || strip.style.display !== "none";
}

function ratesOverlayVisible() {
  const ov = document.getElementById("rates-overlay");
  return !!ov && ov.style.display === "flex";
}

function ratesVisible() {
  return homeVisible() || ratesOverlayVisible();
}

export function openRates() {
  if (!state.currentUser) return;
  const ov = document.getElementById("rates-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  renderRates();
  refreshIfStale(FOCUS_STALE_MS);
}

export function closeRates() {
  const ov = document.getElementById("rates-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

function parseConverterAmount(raw) {
  const s = String(raw == null ? "" : raw).replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!s || !/^\d*\.?\d+$/.test(s)) return NaN;
  return Number(s);
}

function formatConverted(v) {
  if (!isFinite(v)) return "—";
  const digits = Math.abs(v) > 0 && Math.abs(v) < 1 ? 4 : 2;
  return v.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: digits });
}

function ensureConverterDefaults() {
  if (!convFrom) convFrom = baseCode();
  if (!convTo) convTo = convFrom === "USD" ? "EUR" : "USD";
}

function fillConverterSelects() {
  const fromSel = document.getElementById("fx-conv-from");
  const toSel = document.getElementById("fx-conv-to");
  if (!fromSel || !toSel) return;
  ensureConverterDefaults();
  if (fromSel.options.length === CURRENCIES.length && toSel.options.length === CURRENCIES.length) return;
  const options = CURRENCIES.map(c => '<option value="' + c.code + '">' + c.symbol + ' ' + c.name + '</option>').join("");
  fromSel.innerHTML = options;
  toSel.innerHTML = options;
  fromSel.value = convFrom;
  toSel.value = convTo;
}

function renderConverter() {
  const fromSel = document.getElementById("fx-conv-from");
  const toSel = document.getElementById("fx-conv-to");
  const amountEl = document.getElementById("fx-conv-amount");
  const resultEl = document.getElementById("fx-conv-result");
  const rateEl = document.getElementById("fx-conv-rate");
  if (!fromSel || !toSel || !amountEl || !resultEl || !rateEl) return;
  fillConverterSelects();
  if (!CURRENCIES.some(c => c.code === fromSel.value) || !CURRENCIES.some(c => c.code === toSel.value)) return;
  convFrom = fromSel.value;
  convTo = toSel.value;
  const fromInfo = CURRENCIES.find(c => c.code === convFrom);
  const toInfo = CURRENCIES.find(c => c.code === convTo);
  const setMuted = (text) => {
    resultEl.textContent = text;
    resultEl.classList.add("is-muted");
  };
  rateEl.textContent = "";
  if (!rates) {
    setMuted(loading ? "Загружаем курсы…" : "Курсы недоступны");
    return;
  }
  if (!fromInfo || !toInfo) {
    setMuted("Выберите валюту");
    return;
  }
  if (convFrom === convTo) rateEl.textContent = "Одинаковая валюта";
  else rateEl.textContent = "1 " + fromInfo.symbol + " = " + formatValue(rates[convTo] / rates[convFrom]) + " " + toInfo.symbol;
  const amount = parseConverterAmount(amountEl.value);
  if (!isFinite(amount) || amount < 0) {
    setMuted(amountEl.value.trim() ? "Неверная сумма" : "Введите сумму");
    return;
  }
  const converted = convertAmount(amount, convFrom, convTo);
  if (converted == null || !isFinite(converted)) {
    setMuted("Курсы недоступны");
    return;
  }
  resultEl.textContent = formatConverted(converted) + " " + toInfo.symbol;
  resultEl.classList.remove("is-muted");
}

function renderHomeStrip() {
  const el = document.getElementById("fx-home-vals");
  if (!el) return;
  if (!rates) {
    el.textContent = loading ? "Загружаем курсы…" : (lastError ? "Нет связи" : "Загружаем курсы…");
    return;
  }
  const base = baseCode();
  el.innerHTML = CURRENCIES.filter(c => c.code !== base).map(c => {
    const value = rates[base] / rates[c.code];
    return c.symbol + " <b>" + formatValue(value) + "</b>";
  }).join(" · ") + " " + CURRENCIES.find(c => c.code === base).symbol;
}

export function renderRates() {
  renderHomeStrip();
  renderConverter();
  const rowsEl = document.getElementById("fx-rows");
  if (!rowsEl) return;
  const subEl = document.getElementById("fx-sub");
  const btn = document.getElementById("fx-refresh");

  if (btn) {
    btn.classList.toggle("loading", loading);
    btn.disabled = loading;
    btn.setAttribute("aria-busy", loading ? "true" : "false");
  }
  if (subEl) {
    if (rates) {
      const dated = shortDate(dataAt || fetchedAt);
      subEl.textContent = lastError
        ? "Нет связи · данные на " + dated
        : "Курсы на " + dated + " · онлайн, обновлено " + shortTime(fetchedAt);
      subEl.title = source ? "Источник: " + source + ". Проверяем обновления каждую минуту." : "";
    } else {
      subEl.textContent = loading ? "Загружаем курсы…" : (lastError ? "Не удалось загрузить" : "Загружаем курсы…");
      subEl.title = "";
    }
  }

  if (!rates) {
    rowsEl.innerHTML = loading || !lastError
      ? '<div class="fx-empty">Получаем актуальные курсы…</div>'
      : '<div class="fx-empty">Нет связи. Нажмите кнопку обновления, чтобы попробовать снова.</div>';
    return;
  }

  const base = baseCode();
  const baseInfo = CURRENCIES.find(c => c.code === base);
  rowsEl.innerHTML = CURRENCIES.filter(c => c.code !== base).map(c => {
    const value = rates[base] / rates[c.code];
    return '<div class="fx-row">' +
      '<span class="fx-badge ' + c.cls + '" aria-hidden="true">' + c.symbol + '</span>' +
      '<span class="fx-name">' + c.name + '</span>' +
      '<span class="fx-val">1 ' + c.symbol + ' = <b>' + formatValue(value) + ' ' + baseInfo.symbol + '</b></span>' +
      '</div>';
  }).join("");
}

export async function fetchRates() {
  if (loading) return;
  loading = true;
  renderRates();
  try {
    const data = await loadRates();
    rates = data.rates;
    dataAt = data.dataAt;
    source = data.source;
    fetchedAt = Date.now();
    lastError = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rates, fetchedAt, dataAt, source }));
    } catch (e) { /* ignore quota/private mode */ }
  } catch (e) {
    lastError = true;
  } finally {
    loading = false;
    renderRates();
  }
}

function refreshIfStale(maxAge) {
  if (loading) return;
  if (!rates || Date.now() - fetchedAt > maxAge) fetchRates();
}

export function initRates() {
  if (!wired) {
    wired = true;
    const btn = document.getElementById("fx-refresh");
    if (btn) btn.addEventListener("click", () => fetchRates());
    const strip = document.getElementById("fx-home");
    if (strip) strip.addEventListener("click", openRates);
    const closeBtn = document.getElementById("rates-close");
    if (closeBtn) closeBtn.addEventListener("click", closeRates);
    const ov = document.getElementById("rates-overlay");
    if (ov) ov.addEventListener("click", (e) => {
      if (e.target.id === "rates-overlay") closeRates();
    });
    const fromEl = document.getElementById("fx-conv-from");
    const toEl = document.getElementById("fx-conv-to");
    const amountEl = document.getElementById("fx-conv-amount");
    const swapEl = document.getElementById("fx-conv-swap");
    if (fromEl) fromEl.addEventListener("change", renderConverter);
    if (toEl) toEl.addEventListener("change", renderConverter);
    if (amountEl) amountEl.addEventListener("input", renderConverter);
    if (swapEl) swapEl.addEventListener("click", () => {
      const f = document.getElementById("fx-conv-from");
      const t = document.getElementById("fx-conv-to");
      if (!f || !t) return;
      const tmp = f.value;
      f.value = t.value;
      t.value = tmp;
      renderConverter();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && ratesVisible()) refreshIfStale(FOCUS_STALE_MS);
    });
    window.addEventListener("online", () => { if (ratesVisible()) fetchRates(); });
    setInterval(() => {
      if (document.visibilityState === "visible" && ratesVisible()) refreshIfStale(STALE_MS);
    }, TICK_MS);
  }
  renderRates();
  refreshIfStale(FOCUS_STALE_MS);
}

loadCache();
renderRates();
