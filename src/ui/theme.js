/**
 * MyCash: ui/theme.
 */
import { state } from "../state/store.js";
import { renderAvatar } from "./avatar.js";
import { render } from "./home.js";
import { renderRates } from "./rates.js";

export const THEMES = ["light", "dark", "gray", "custom", "ny-light", "ny-dark", "aurora", "soft", "glass", "mono", "bank", "pastel", "ios"];

export const CUSTOM_DEFAULTS = {
  bg: "#eef2ff", surface: "#ffffff", accent: "#4f46e5", text: "#1f2937",
  field: "#ffffff", line: "#d6dcee", muted: "#6c7380", btn: "#4f46e5",
  green: "#16a34a", red: "#dc2626"
};

export const CUSTOM_FIELDS = {
  bg: "ct-bg", surface: "ct-surface", accent: "ct-accent", text: "ct-text",
  field: "ct-field", line: "ct-line", muted: "ct-muted", btn: "ct-btn",
  green: "ct-green", red: "ct-red"
};

export const CUSTOM_ADVANCED = ["field", "line", "muted", "btn", "green", "red"];

export function loadCustomTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem("customTheme") || "null");
    if (saved) {
      const merged = { ...CUSTOM_DEFAULTS, ...saved };
      if (Object.keys(CUSTOM_DEFAULTS).every(k => /^#[0-9a-f]{6}$/i.test(merged[k]))) return merged;
    }
  } catch (_) {}
  return { ...CUSTOM_DEFAULTS };
}

export function loadCustomTouched() {
  try {
    const arr = JSON.parse(localStorage.getItem("customTouched") || "[]");
    return Array.isArray(arr) ? arr.filter(k => CUSTOM_ADVANCED.includes(k)) : [];
  } catch (_) { return []; }
}

let customTheme = loadCustomTheme();

let customTouched = new Set(loadCustomTouched());

export function hexToRgb(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r, g, b) {
  const part = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + part(r) + part(g) + part(b);
}

export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
}

export function isDarkHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.35;
}

export function deriveCustom() {
  const dark = isDarkHex(customTheme.bg);
  return {
    field: dark ? mixHex(customTheme.surface, "#000000", 0.22) : customTheme.surface,
    line: mixHex(customTheme.bg, customTheme.text, dark ? 0.22 : 0.13),
    muted: mixHex(customTheme.text, customTheme.bg, dark ? 0.42 : 0.48),
    btn: customTheme.accent,
    green: dark ? "#4ade80" : "#16a34a",
    red: dark ? "#fb7185" : "#dc2626"
  };
}

export function deriveUntouched() {
  const derived = deriveCustom();
  CUSTOM_ADVANCED.forEach(k => {
    if (!customTouched.has(k)) customTheme[k] = derived[k];
  });
}

deriveUntouched();

export function saveCustomTheme() {
  localStorage.setItem("customTheme", JSON.stringify(customTheme));
  localStorage.setItem("customTouched", JSON.stringify([...customTouched]));
}

export function updateCustomSwatch() {
  const sw = document.getElementById("custom-swatch");
  if (!sw) return;
  sw.style.setProperty("--s1", customTheme.bg);
  sw.style.setProperty("--s2", customTheme.accent);
  sw.style.setProperty("--s3", customTheme.surface);
}

export function syncCustomInputs() {
  Object.entries(CUSTOM_FIELDS).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) el.value = customTheme[key];
    document.querySelectorAll('[data-hex="' + key + '"]').forEach(h => {
      h.textContent = String(customTheme[key] || "").toUpperCase();
    });
  });
}

export function applyCustomTheme() {
  const { bg, surface, accent, text } = customTheme;
  const dark = isDarkHex(bg);
  const vars = {
    "--bg": bg,
    "--surface": surface,
    "--text": text,
    "--muted": customTheme.muted,
    "--line": customTheme.line,
    "--field": customTheme.field,
    "--chip": mixHex(bg, text, dark ? 0.13 : 0.08),
    "--soft": mixHex(surface, bg, dark ? 0.38 : 0.55),
    "--accent": accent,
    "--accent-soft": mixHex(surface, accent, dark ? 0.28 : 0.14),
    "--btn": customTheme.btn,
    "--brand": accent,
    "--brand-soft": mixHex(surface, accent, dark ? 0.28 : 0.14),
    "--brand-2": mixHex(accent, "#ffffff", dark ? 0.45 : 0.35),
    "--green": customTheme.green,
    "--red": customTheme.red,
    "--on-accent": isDarkHex(customTheme.btn) ? "#ffffff" : "#111827",
    "--on-brand": isDarkHex(accent) ? "#ffffff" : "#111827",
    "--on-btn": isDarkHex(customTheme.btn) ? "#ffffff" : "#111827",
    "--on-green": isDarkHex(customTheme.green) ? "#ffffff" : "#111827",
    "--on-red": isDarkHex(customTheme.red) ? "#ffffff" : "#111827"
  };
  let style = document.getElementById("custom-theme-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "custom-theme-style";
    document.head.appendChild(style);
  }
  style.textContent = "body[data-theme=\"custom\"]{" +
    Object.entries(vars).map(([k, v]) => k + ":" + v).join(";") + "}";
  document.body.classList.toggle("custom-dark", dark);
  updateCustomSwatch();
  syncPageBg();
}

function syncPageBg() {
  document.documentElement.style.background = getComputedStyle(document.body).backgroundColor;
}

export function applyTheme(t) {
  if (!THEMES.includes(t)) t = "light";
  document.body.dataset.theme = t;
  localStorage.setItem("theme", t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (t === "custom") {
    applyCustomTheme();
    if (meta) meta.setAttribute("content", customTheme.bg);
    syncCustomInputs();
  } else {
    document.body.classList.remove("custom-dark");
    const colors = {
      dark: "#0f172a", gray: "#dfe3e8", "ny-light": "#f3f8ff", "ny-dark": "#0b1220",
      aurora: "#0a1c2a",
      soft: "#e8ecf2", glass: "#2563eb", mono: "#ffffff", bank: "#eef2f7",
      pastel: "#fdf6f1", ios: "#f2f2f7"
    };
    if (meta) meta.setAttribute("content", colors[t] || "#2563eb");
  }
  document.querySelectorAll("#theme-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.themeVal === t));
  syncPageBg();
  updateSettingsSummaries();
}

export function openPalette() {
  applyTheme("custom");
  const ov = document.getElementById("palette-overlay");
  if (!ov) return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  applyCustomTheme();
  syncCustomInputs();
}

export function closePalette() {
  const ov = document.getElementById("palette-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

export function setCurrency(c) {
  state.currency = c;
  localStorage.setItem("currency", c);
  document.querySelectorAll("#currency-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.cur === c));
  const curEl = document.getElementById("add-cur");
  if (curEl) curEl.textContent = c;
  updateSettingsSummaries();
  renderRates();
  if (state.currentUser) render();
}

export function setMultiCurrency(on) {
  state.multiCurrency = !!on;
  localStorage.setItem("multiCurrency", on ? "1" : "0");
  const el = document.getElementById("multi-currency-toggle");
  if (el) el.checked = state.multiCurrency;
  updateSettingsSummaries();
  if (state.currentUser) render();
}

export function toggleCurrencyAccount(code) {
  const set = new Set(state.currencyAccounts || []);
  if (set.has(code)) set.delete(code); else set.add(code);
  state.currencyAccounts = [...set];
  localStorage.setItem("currencyAccounts", JSON.stringify(state.currencyAccounts));
  document.querySelectorAll("#currency-accounts-seg .seg-btn").forEach(b => b.classList.toggle("sel", state.currencyAccounts.includes(b.dataset.accCur)));
  if (state.currentUser) render();
}

export function applyNameColor() {
  ["profile-name"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("name-male", state.gender === "male");
    el.classList.toggle("name-female", state.gender === "female");
  });
}

export function setGender(g) {
  state.gender = g;
  localStorage.setItem("gender", g);
  document.querySelectorAll("#gender-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.gender === g));
  applyNameColor();
  updateSettingsSummaries();
  if (!state.avatarId) renderAvatar();
}

export function updateSettingsSummaries() {
  const themeEl = document.getElementById("set-theme-value");
  if (themeEl) {
    const t = document.querySelector("#theme-seg .seg-btn.sel");
    themeEl.textContent = t ? t.textContent.trim() : "";
  }
  const mainEl = document.getElementById("set-main-value");
  if (mainEl) {
    const g = document.querySelector("#gender-seg .seg-btn.sel");
    const parts = [];
    if (g) parts.push(g.textContent.trim());
    if (state.currency) parts.push(state.currency);
    mainEl.textContent = parts.join(" · ");
  }
}

document.querySelectorAll("#theme-seg .seg-btn").forEach(b => b.onclick = () => {
  applyTheme(b.dataset.themeVal);
  if (b.dataset.themeVal === "custom") openPalette();
});

document.querySelectorAll("#palette-overlay input[type=color]").forEach(inp => {
  inp.addEventListener("input", () => {
    const key = inp.dataset.key;
    if (!key || !(key in CUSTOM_DEFAULTS) || !/^#[0-9a-f]{6}$/i.test(inp.value)) return;
    customTheme[key] = inp.value;
    if (CUSTOM_ADVANCED.includes(key)) customTouched.add(key);
    else deriveUntouched();
    saveCustomTheme();
    applyTheme("custom");
  });
});

document.getElementById("palette-reset").onclick = () => {
  customTheme = { ...CUSTOM_DEFAULTS };
  customTouched.clear();
  deriveUntouched();
  saveCustomTheme();
  applyTheme("custom");
};

document.getElementById("palette-close").onclick = closePalette;

document.getElementById("palette-done").onclick = closePalette;

document.getElementById("palette-overlay").onclick = (e) => {
  if (e.target.id === "palette-overlay") closePalette();
};

/* ===== Рубашки: визуальные эффекты поверх любой темы ===== */
export const SHIRTS = ["none", "aurora", "sakura", "space", "ocean", "autumn"];

const SAKURA_BRANCH_SVG = `
  <svg class="sak-branch" viewBox="0 0 200 140" aria-hidden="true">
    <path d="M205 4 C176 10 156 26 136 32 C114 39 96 52 74 56" fill="none" stroke="#6b4a3a" stroke-width="5" stroke-linecap="round"/>
    <path d="M152 23 C142 14 128 9 112 8" fill="none" stroke="#7c5643" stroke-width="3" stroke-linecap="round"/>
    <path d="M118 39 C110 46 100 52 88 58" fill="none" stroke="#7c5643" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M170 14 C166 26 160 34 154 42" fill="none" stroke="#7c5643" stroke-width="2.5" stroke-linecap="round"/>
    <g fill="#f9a8d4">
      <g transform="translate(115 10)"><circle cx="0" cy="-7" r="6"/><circle cx="7" cy="-2" r="6"/><circle cx="4" cy="6" r="6"/><circle cx="-4" cy="6" r="6"/><circle cx="-7" cy="-2" r="6"/></g>
      <g transform="translate(74 56)" fill="#fbcfe8"><circle cx="0" cy="-8" r="7"/><circle cx="8" cy="-2" r="7"/><circle cx="5" cy="7" r="7"/><circle cx="-5" cy="7" r="7"/><circle cx="-8" cy="-2" r="7"/></g>
      <g transform="translate(140 36) scale(.85)" fill="#f472b6"><circle cx="0" cy="-7" r="6"/><circle cx="7" cy="-2" r="6"/><circle cx="4" cy="6" r="6"/><circle cx="-4" cy="6" r="6"/><circle cx="-7" cy="-2" r="6"/></g>
      <g transform="translate(166 40) scale(.75)" fill="#fbcfe8"><circle cx="0" cy="-7" r="6"/><circle cx="7" cy="-2" r="6"/><circle cx="4" cy="6" r="6"/><circle cx="-4" cy="6" r="6"/><circle cx="-7" cy="-2" r="6"/></g>
      <g transform="translate(96 48) scale(.62)" fill="#f9a8d4"><circle cx="0" cy="-7" r="6"/><circle cx="7" cy="-2" r="6"/><circle cx="4" cy="6" r="6"/><circle cx="-4" cy="6" r="6"/><circle cx="-7" cy="-2" r="6"/></g>
    </g>
    <g fill="#fde68a">
      <circle cx="115" cy="10" r="3"/><circle cx="74" cy="56" r="3"/><circle cx="140" cy="36" r="2.6"/><circle cx="166" cy="40" r="2.4"/><circle cx="96" cy="48" r="2.2"/>
    </g>
  </svg>`;

const SAKURA_BLOSSOM_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(12 12.2)"><path d="M0-1.9C-3.1-4.3-2.9-8.4 0-10 2.9-8.4 3.1-4.3 0-1.9Z" fill="#f472b6" transform="rotate(0)"/><path d="M0-1.9C-3.1-4.3-2.9-8.4 0-10 2.9-8.4 3.1-4.3 0-1.9Z" fill="#fbcfe8" transform="rotate(72)"/><path d="M0-1.9C-3.1-4.3-2.9-8.4 0-10 2.9-8.4 3.1-4.3 0-1.9Z" fill="#f9a8d4" transform="rotate(144)"/><path d="M0-1.9C-3.1-4.3-2.9-8.4 0-10 2.9-8.4 3.1-4.3 0-1.9Z" fill="#fbcfe8" transform="rotate(216)"/><path d="M0-1.9C-3.1-4.3-2.9-8.4 0-10 2.9-8.4 3.1-4.3 0-1.9Z" fill="#f9a8d4" transform="rotate(288)"/><circle cx="0" cy="0" r="1.9" fill="#fde68a"/><circle cx="-.55" cy="-.45" r=".5" fill="#f59e0b" opacity=".6"/></g></svg>`;

const OCEAN_WAVES_HTML = `
  <div class="oc-waves">
    <div class="oc-wave w1"><svg viewBox="0 0 1200 130" preserveAspectRatio="none"><path d="M0,70 C100,40 180,100 300,70 C420,40 500,100 600,70 C700,40 780,100 900,70 C1020,40 1100,100 1200,70 L1200,130 L0,130 Z"/></svg></div>
    <div class="oc-wave w2"><svg viewBox="0 0 1200 130" preserveAspectRatio="none"><path d="M0,72 C120,104 190,38 310,70 C430,102 490,36 610,68 C730,100 800,40 920,72 C1040,104 1100,48 1200,72 L1200,130 L0,130 Z"/></svg></div>
    <div class="oc-wave w3"><svg viewBox="0 0 1200 130" preserveAspectRatio="none"><path d="M0,74 C90,44 200,102 300,72 C400,42 510,100 600,72 C690,44 800,102 900,72 C1000,42 1110,100 1200,74 L1200,130 L0,130 Z"/></svg></div>
  </div>`;

const LEAF_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l1.6 3.9 2.9-1.3-1 3.7 4.4.6-3.1 2.8 1.9 3.8-4.2-1.1L12 21.8l-2.5-7.2-4.2 1.1 1.9-3.8-3.1-2.8 4.4-.6-1-3.7 2.9 1.3z"/><path d="M12 8.6V20.5" fill="none" stroke="rgba(120,53,15,.4)" stroke-width="1" stroke-linecap="round"/></svg>`;

function shirtRnd(min, max) {
  return (min + Math.random() * (max - min)).toFixed(2);
}

function buildShirtLayer() {
  let layer = document.getElementById("shirt-deco");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "shirt-deco";
    layer.className = "shirt-deco";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
  }
  let stars = "";
  for (let i = 0; i < 20; i++) {
    const sz = shirtRnd(2, 3.8);
    stars += `<i style="left:${shirtRnd(3, 97)}%;top:${shirtRnd(3, 93)}%;width:${sz}px;height:${sz}px;animation-delay:${shirtRnd(0, 3)}s;animation-duration:${shirtRnd(2.4, 4.8)}s"></i>`;
  }
  let motes = "";
  for (let i = 0; i < 14; i++) {
    motes += `<i class="${i % 2 ? "alt" : ""}" style="left:${shirtRnd(3, 97)}%;--s:${shirtRnd(3.5, 6)}px;--dx:${shirtRnd(-36, 40)}px;--dur:${shirtRnd(8, 14)}s;--dl:${(-shirtRnd(0, 12)).toFixed(2)}s"></i>`;
  }
  let petals = "";
  for (let i = 0; i < 24; i++) {
    petals += `<i style="left:${shirtRnd(2, 97)}%;--s:${shirtRnd(8, 14)}px;--sw:${shirtRnd(30, 74)}px;--dur:${shirtRnd(8, 14)}s;--dl:${(-shirtRnd(0, 14)).toFixed(2)}s"></i>`;
  }
  let blossoms = "";
  for (let i = 0; i < 13; i++) {
    blossoms += `<i style="left:${shirtRnd(4, 93)}%;--s:${shirtRnd(15, 24)}px;--sw:${shirtRnd(26, 58)}px;--dur:${shirtRnd(10, 17)}s;--dl:${(-shirtRnd(0, 16)).toFixed(2)}s">${SAKURA_BLOSSOM_SVG}</i>`;
  }
  let pollen = "";
  for (let i = 0; i < 14; i++) {
    pollen += `<i style="left:${shirtRnd(4, 95)}%;top:${shirtRnd(8, 88)}%;animation-delay:${shirtRnd(0, 3)}s;animation-duration:${shirtRnd(2.4, 4.8)}s"></i>`;
  }
  let spaceStars = "";
  for (let i = 0; i < 24; i++) {
    const big = i % 6 === 0;
    const sz = big ? shirtRnd(8, 11) : shirtRnd(2, 3.6);
    spaceStars += `<i class="${big ? "big" : ""}" style="left:${shirtRnd(3, 97)}%;top:${shirtRnd(3, 94)}%;width:${sz}px;height:${sz}px;animation-delay:${shirtRnd(0, 3)}s;animation-duration:${shirtRnd(2.2, 4.4)}s"></i>`;
  }
  let bubbles = "";
  for (let i = 0; i < 14; i++) {
    bubbles += `<i style="left:${shirtRnd(3, 97)}%;--s:${shirtRnd(5, 12)}px;--dx:${shirtRnd(-16, 18)}px;--dur:${shirtRnd(8, 13)}s;--dl:${(-shirtRnd(0, 12)).toFixed(2)}s"></i>`;
  }
  let leaves = "";
  const leafColors = ["#fbbf24", "#f59e0b", "#f97316", "#ea580c", "#dc2626", "#d97706", "#fb923c"];
  for (let i = 0; i < 20; i++) {
    leaves += `<i style="left:${shirtRnd(2, 97)}%;--s:${shirtRnd(14, 24)}px;--sw:${shirtRnd(34, 68)}px;--rot:${shirtRnd(120, 220)}deg;--dur:${shirtRnd(8, 13)}s;--dl:${(-shirtRnd(0, 13)).toFixed(2)}s;--c:${leafColors[i % leafColors.length]}">${LEAF_SVG}</i>`;
  }
  layer.innerHTML = `
    <div class="shirt shirt-aurora">
      <span class="aur a1"></span><span class="aur a2"></span><span class="aur a3"></span>
      <div class="sh-stars">${stars}</div>
      <div class="sh-motes">${motes}</div>
    </div>
    <div class="shirt shirt-sakura">
      <span class="sak-glow g1"></span><span class="sak-glow g2"></span>
      ${SAKURA_BRANCH_SVG}
      <div class="sh-petals">${petals}</div>
      <div class="sh-blooms">${blossoms}</div>
      <div class="sh-pollen">${pollen}</div>
    </div>
    <div class="shirt shirt-space">
      <span class="sp-nebula n1"></span><span class="sp-nebula n2"></span>
      <span class="sp-planet"></span>
      <div class="sp-stars">${spaceStars}</div>
      <div class="sp-shooters"><i style="--dl:0s"></i><i style="--dl:3.2s"></i><i style="--dl:6.1s"></i></div>
    </div>
    <div class="shirt shirt-ocean">
      <span class="oc-light l1"></span><span class="oc-light l2"></span>
      ${OCEAN_WAVES_HTML}
      <div class="oc-bubbles">${bubbles}</div>
    </div>
    <div class="shirt shirt-autumn">
      <span class="au-glow g1"></span><span class="au-glow g2"></span>
      <div class="au-leaves">${leaves}</div>
    </div>`;
}

export function applyShirt(s) {
  if (!SHIRTS.includes(s)) s = "none";
  document.body.dataset.shirt = s;
  localStorage.setItem("shirt", s);
  document.querySelectorAll("#shirt-seg .seg-btn").forEach(b => {
    b.classList.toggle("sel", (b.dataset.shirtVal || "none") === s);
  });
}

buildShirtLayer();

function buildAuroraDeco() {
  const layer = document.getElementById("aurora-deco");
  if (!layer) return;
  let stars = "";
  for (let i = 0; i < 26; i++) {
    const big = i % 7 === 0;
    const sz = big ? shirtRnd(7, 10) : shirtRnd(2, 3.8);
    stars += `<i class="${big ? "big" : ""}" style="left:${shirtRnd(2, 98)}%;top:${shirtRnd(2, 94)}%;width:${sz}px;height:${sz}px;animation-delay:${shirtRnd(0, 3)}s;animation-duration:${shirtRnd(2.4, 4.8)}s"></i>`;
  }
  let dust = "";
  for (let i = 0; i < 14; i++) {
    dust += `<i style="left:${shirtRnd(3, 97)}%;--s:${shirtRnd(2.5, 5)}px;--dx:${shirtRnd(-26, 30)}px;--dur:${shirtRnd(9, 16)}s;--dl:${(-shirtRnd(0, 15)).toFixed(2)}s"></i>`;
  }
  layer.innerHTML = `<div class="ta-stars">${stars}</div><div class="ta-dust">${dust}</div>`;
}

buildAuroraDeco();

function buildSakuraBg() {
  const layer = document.getElementById("shirt-bg-deco");
  if (!layer) return;
  layer.innerHTML = `<span class="sakura-top left">${SAKURA_BRANCH_SVG}</span>` +
    `<span class="sakura-top right">${SAKURA_BRANCH_SVG}</span>`;
}

buildSakuraBg();

document.querySelectorAll("#shirt-seg .seg-btn").forEach(b => {
  b.onclick = () => applyShirt(b.dataset.shirtVal);
});
