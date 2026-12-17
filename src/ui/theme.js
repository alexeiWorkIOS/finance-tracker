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
export const SHIRTS = ["none", "aurora", "sakura", "space", "ocean", "autumn", "newyear"];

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

const NEWYEAR_FLAKE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.2v19.6M3.5 7.1l17 9.8M20.5 7.1 3.5 16.9"/><path d="M9.6 3.8 12 5.6l2.4-1.8M9.6 20.2 12 18.4l2.4 1.8" stroke-width="1.25"/><path d="m4.8 5.9.4 2.9-2.6 1.4M19.2 18.1l-.4-2.9 2.6-1.4M22.1 10.2l-2.6 1.4.4 2.9M1.9 13.8l2.6-1.4-.4-2.9" stroke-width="1.25"/></g></svg>`;

const NEWYEAR_TREE_SVG = `
  <svg viewBox="0 0 120 172" aria-hidden="true">
    <defs>
      <linearGradient id="nyxTreeT1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient>
      <linearGradient id="nyxTreeT2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#047857"/></linearGradient>
      <linearGradient id="nyxTreeT3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#059669"/><stop offset="1" stop-color="#064e3b"/></linearGradient>
      <linearGradient id="nyxTreeSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbeafe"/></linearGradient>
      <linearGradient id="nyxTreeTrunk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a16207"/><stop offset="1" stop-color="#713f12"/></linearGradient>
      <radialGradient id="nyxTreeStar" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#fffbeb"/><stop offset=".55" stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/></radialGradient>
    </defs>
    <ellipse cx="60" cy="161" rx="42" ry="8" fill="#0f172a" opacity=".16"/>
    <rect x="53" y="142" width="14" height="22" rx="3.5" fill="url(#nyxTreeTrunk)"/>
    <path d="M60 66 C73 84 91 107 109 124 C98 131 80 129 68 120 C65 128 63 133 60 138 C57 133 55 128 52 120 C40 129 22 131 11 124 C29 107 47 84 60 66Z" fill="url(#nyxTreeT3)"/>
    <path d="M60 38 C72 54 87 77 101 94 C91 100 76 98 66 91 C64 98 62 102 60 106 C58 102 56 98 54 91 C44 98 29 100 19 94 C33 77 48 54 60 38Z" fill="url(#nyxTreeT2)"/>
    <path d="M60 12 C71 27 82 48 94 63 C85 68 73 67 65 61 C63 68 61 72 60 76 C59 72 57 68 55 61 C47 67 35 68 26 63 C38 48 49 27 60 12Z" fill="url(#nyxTreeT1)"/>
    <path d="M28 61 C38 47 48 28 60 13 C72 28 82 47 92 61" fill="none" stroke="url(#nyxTreeSnow)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M21 92 C33 76 47 55 60 39 C73 55 87 76 99 92" fill="none" stroke="url(#nyxTreeSnow)" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M14 122 C29 106 46 85 60 67 C74 85 91 106 106 122" fill="none" stroke="url(#nyxTreeSnow)" stroke-width="5.5" stroke-linecap="round"/>
    <g fill="#ffffff">
      <circle cx="28" cy="61" r="3.4"/><circle cx="92" cy="61" r="3.4"/>
      <circle cx="21" cy="92" r="3.6"/><circle cx="99" cy="92" r="3.6"/>
      <circle cx="14" cy="122" r="3.8"/><circle cx="106" cy="122" r="3.8"/>
    </g>
    <path d="M8 158 C20 151 38 153 50 156 C63 151 82 151 96 156 C105 154 113 156 116 159 C104 165 78 165 60 163 C42 165 20 164 8 158Z" fill="url(#nyxTreeSnow)"/>
    <g>
      <circle cx="48" cy="46" r="3.2" fill="#ef4444"/><circle cx="47" cy="45" r="1" fill="#fff" opacity=".75"/>
      <circle cx="72" cy="52" r="2.9" fill="#fbbf24"/><circle cx="71" cy="51" r=".9" fill="#fff" opacity=".8"/>
      <circle cx="37" cy="79" r="3.4" fill="#60a5fa"/><circle cx="36" cy="78" r="1" fill="#fff" opacity=".75"/>
      <circle cx="82" cy="86" r="3.2" fill="#f472b6"/><circle cx="81" cy="85" r=".95" fill="#fff" opacity=".75"/>
      <circle cx="59" cy="98" r="3.1" fill="#fbbf24"/>
      <circle cx="30" cy="113" r="3.5" fill="#ef4444"/>
      <circle cx="91" cy="116" r="3.6" fill="#fbbf24"/>
      <circle cx="52" cy="127" r="3.2" fill="#60a5fa"/>
      <circle cx="73" cy="124" r="2.9" fill="#f472b6"/>
    </g>
    <path d="M38 66 Q60 76 82 66" fill="none" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0.1 6.5"/>
    <path d="M29 99 Q60 112 91 99" fill="none" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0.1 7"/>
    <g class="nyx-star">
      <circle cx="60" cy="11" r="11" fill="#fde047" opacity=".22"/>
      <path d="M60 2l2.8 6 6.6.9-4.8 4.6 1.2 6.6L60 17l-5.8 3.1 1.2-6.6L50.6 8.9l6.6-.9z" fill="url(#nyxTreeStar)" stroke="#f59e0b" stroke-width=".7" stroke-linejoin="round"/>
    </g>
    <g class="nyx-lights">
      <circle cx="48" cy="46" r="2.2" fill="#ef4444"><animate attributeName="opacity" values=".3;1;.3" dur="1.2s" repeatCount="indefinite" begin="0s"/></circle>
      <circle cx="72" cy="52" r="2" fill="#fbbf24"><animate attributeName="opacity" values=".3;1;.3" dur="1.5s" repeatCount="indefinite" begin=".3s"/></circle>
      <circle cx="37" cy="79" r="2.4" fill="#60a5fa"><animate attributeName="opacity" values=".3;1;.3" dur="1.3s" repeatCount="indefinite" begin=".6s"/></circle>
      <circle cx="82" cy="86" r="2.2" fill="#f472b6"><animate attributeName="opacity" values=".3;1;.3" dur="1.4s" repeatCount="indefinite" begin=".9s"/></circle>
      <circle cx="59" cy="98" r="2" fill="#22c55e"><animate attributeName="opacity" values=".3;1;.3" dur="1.6s" repeatCount="indefinite" begin="1.2s"/></circle>
      <circle cx="30" cy="113" r="2.4" fill="#f97316"><animate attributeName="opacity" values=".3;1;.3" dur="1.25s" repeatCount="indefinite" begin=".15s"/></circle>
      <circle cx="91" cy="116" r="2.4" fill="#a855f7"><animate attributeName="opacity" values=".3;1;.3" dur="1.35s" repeatCount="indefinite" begin=".45s"/></circle>
      <circle cx="52" cy="127" r="2.2" fill="#ef4444"><animate attributeName="opacity" values=".3;1;.3" dur="1.45s" repeatCount="indefinite" begin=".75s"/></circle>
      <circle cx="73" cy="124" r="2" fill="#fbbf24"><animate attributeName="opacity" values=".3;1;.3" dur="1.55s" repeatCount="indefinite" begin="1.05s"/></circle>
    </g>
  </svg>`;

const NEWYEAR_SNOWMAN_SVG = `
  <svg viewBox="0 0 100 132" aria-hidden="true">
    <defs>
      <radialGradient id="nyxSnowmanBody" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".58" stop-color="#eff6ff"/><stop offset="1" stop-color="#bfdbfe"/></radialGradient>
      <linearGradient id="nyxSnowmanHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0f172a"/></linearGradient>
      <linearGradient id="nyxSnowmanScarf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>
      <linearGradient id="nyxSnowmanNose" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#ea580c"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="123" rx="34" ry="6" fill="#0f172a" opacity=".15"/>
    <path d="M12 121 C22 112 36 114 50 117 C64 112 80 113 89 120 C78 127 62 128 50 127 C36 128 22 127 12 121Z" fill="#f8fbff" opacity=".96"/>
    <g fill="none" stroke="#7c4a2d" stroke-width="3.2" stroke-linecap="round">
      <path d="M31 74 C22 68 15 59 10 49"/>
      <path d="M19 62 l-8 2"/><path d="M15 56 l-2 -7"/>
      <path d="M69 72 C78 66 85 57 90 47"/>
      <path d="M81 60 l8 2"/><path d="M85 54 l2 -7"/>
    </g>
    <circle cx="50" cy="98" r="26" fill="url(#nyxSnowmanBody)" stroke="#bfdbfe" stroke-opacity=".6" stroke-width="1.2"/>
    <circle cx="50" cy="66" r="19.5" fill="url(#nyxSnowmanBody)" stroke="#bfdbfe" stroke-opacity=".6" stroke-width="1.2"/>
    <circle cx="50" cy="40" r="16" fill="url(#nyxSnowmanBody)" stroke="#bfdbfe" stroke-opacity=".6" stroke-width="1.2"/>
    <path d="M33 109 C40 117 60 118 69 108" fill="none" stroke="#93c5fd" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M62 55 C67 58 70 66 69 76 L61 75 C62 67 59 61 55 58Z" fill="#dc2626"/>
    <path d="M64 70 l5 1 M63 74 l6 1" stroke="#fecaca" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>
    <path d="M33 53 C42 59 58 59 67 53 L67 60 C58 66 42 66 33 60Z" fill="url(#nyxSnowmanScarf)"/>
    <path d="M35 56 C43 61 57 61 65 56" fill="none" stroke="#fecaca" stroke-opacity=".65" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M31 30 C41 26 59 26 69 30 L69 36 C59 32 41 32 31 36Z" fill="url(#nyxSnowmanHat)"/>
    <path d="M36 29 L38 12 C44 9 56 9 62 12 L64 29 C55 26 45 26 36 29Z" fill="url(#nyxSnowmanHat)"/>
    <path d="M37.2 21.5 C46 19.6 54 19.6 62.8 21.5 L63.4 26.2 C54 24.6 46 24.6 36.6 26.2Z" fill="#ef4444"/>
    <path d="M42 15 C45 13.4 49 12.8 52 13" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/>
    <path d="M34 31.5 C41 29 59 29 66 31.5" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".95"/>
    <circle cx="43.5" cy="38.5" r="2.1" fill="#1e293b"/><circle cx="42.8" cy="37.8" r=".65" fill="#fff"/>
    <circle cx="56.5" cy="38.5" r="2.1" fill="#1e293b"/><circle cx="55.8" cy="37.8" r=".65" fill="#fff"/>
    <circle cx="37.5" cy="45.5" r="3" fill="#fca5a5" opacity=".55"/>
    <circle cx="62.5" cy="45.5" r="3" fill="#fca5a5" opacity=".55"/>
    <path d="M50 41 L64 43.5 L50 46.8Z" fill="url(#nyxSnowmanNose)" stroke="#c2410c" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M44.5 49 C47.5 51.6 52.5 51.6 55.5 49" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/>
    <g fill="#334155"><circle cx="50" cy="62" r="2"/><circle cx="50" cy="69" r="2"/><circle cx="50" cy="92" r="2.2"/><circle cx="50" cy="101" r="2.2"/></g>
    <g fill="#fff" opacity=".9"><circle cx="19" cy="29" r="1.6"/><circle cx="82" cy="25" r="1.3"/><circle cx="88" cy="84" r="1.2"/></g>
  </svg>`;

const NEWYEAR_GIFTS_SVG = `
  <svg viewBox="0 0 150 112" aria-hidden="true">
    <defs>
      <linearGradient id="nyxGiftRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset=".55" stop-color="#dc2626"/><stop offset="1" stop-color="#991b1b"/></linearGradient>
      <linearGradient id="nyxGiftBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset=".55" stop-color="#2563eb"/><stop offset="1" stop-color="#1e40af"/></linearGradient>
      <linearGradient id="nyxGiftGreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4ade80"/><stop offset=".55" stop-color="#16a34a"/><stop offset="1" stop-color="#166534"/></linearGradient>
      <linearGradient id="nyxGiftRibbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7d6"/><stop offset=".55" stop-color="#fde68a"/><stop offset="1" stop-color="#fbbf24"/></linearGradient>
      <linearGradient id="nyxGiftSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbeafe"/></linearGradient>
    </defs>
    <ellipse cx="78" cy="104" rx="66" ry="7.5" fill="#0f172a" opacity=".15"/>
    <rect x="82" y="33" width="48" height="66" rx="5" fill="url(#nyxGiftBlue)"/>
    <rect x="77" y="25" width="58" height="15" rx="4.5" fill="url(#nyxGiftBlue)"/>
    <rect x="103" y="25" width="8" height="74" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <rect x="77" y="53" width="58" height="7" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <path d="M78 33 C88 35 98 32 108 35 C116 32 124 34 131 38" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>
    <path d="M78 24 C84 18 94 19 99 22 C104 17 115 17 121 21 C126 18 132 19 136 24 C138 27 134 29 130 28 C122 31 112 27 104 29 C95 26 86 30 79 28 C75 27 75 25 78 24Z" fill="url(#nyxGiftSnow)"/>
    <g transform="translate(107 23)">
      <path d="M0 1 C-5-10-15-11-16-3-16 3-8 5 0 3Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".7"/>
      <path d="M0 1 C5-10 15-11 16-3 16 3 8 5 0 3Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".7"/>
      <circle cx="0" cy="2" r="3.4" fill="#fbbf24" stroke="#b45309" stroke-width=".7"/>
      <circle cx="-1" cy="1" r="1" fill="#fff7d6" opacity=".75"/>
    </g>
    <rect x="14" y="59" width="66" height="42" rx="5" fill="url(#nyxGiftRed)"/>
    <rect x="8" y="50" width="78" height="14" rx="4.5" fill="url(#nyxGiftRed)"/>
    <rect x="43" y="50" width="9" height="51" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <rect x="8" y="77" width="78" height="8" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <path d="M14 60 C26 62 38 58 50 61 C60 58 70 60 77 64" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>
    <path d="M6 50 C13 42 25 43 33 46 C41 40 55 41 63 45 C72 41 83 43 88 49 C91 53 85 55 79 54 C69 58 58 53 49 55 C38 52 28 57 19 55 C11 55 4 53 6 50Z" fill="url(#nyxGiftSnow)"/>
    <g transform="translate(47.5 47)">
      <path d="M0 1 C-6-11-18-12-19-3-19 4-9 6 0 4Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".7"/>
      <path d="M0 1 C6-11 18-12 19-3 19 4 9 6 0 4Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".7"/>
      <circle cx="0" cy="2.5" r="4" fill="#fbbf24" stroke="#b45309" stroke-width=".7"/>
      <circle cx="-1.2" cy="1.4" r="1.2" fill="#fff7d6" opacity=".75"/>
    </g>
    <rect x="76" y="73" width="44" height="31" rx="4.5" fill="url(#nyxGiftGreen)"/>
    <rect x="71" y="66" width="54" height="11" rx="3.5" fill="url(#nyxGiftGreen)"/>
    <rect x="94" y="66" width="7" height="38" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <rect x="71" y="86" width="54" height="6" fill="url(#nyxGiftRibbon)" opacity=".96"/>
    <path d="M76 74 C85 76 96 73 104 76 C111 74 116 75 120 78" fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="1.8"/>
    <path d="M69 66 C75 60 84 61 90 64 C96 59 106 60 111 64 C117 61 124 63 127 67 C128 70 123 72 118 71 C109 74 102 70 95 72 C86 69 78 73 72 71 C67 70 66 68 69 66Z" fill="url(#nyxGiftSnow)"/>
    <g transform="translate(97.5 64)">
      <path d="M0 1 C-4-7-11-8-11.5-2-11.5 3-6 4 0 3Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".6"/>
      <path d="M0 1 C4-7 11-8 11.5-2 11.5 3 6 4 0 3Z" fill="url(#nyxGiftRibbon)" stroke="#b45309" stroke-width=".6"/>
      <circle cx="0" cy="2" r="2.6" fill="#ef4444" stroke="#991b1b" stroke-width=".6"/>
    </g>
    <g fill="#ffffff" opacity=".9">
      <circle cx="20" cy="35" r="1.8"/><circle cx="57" cy="31" r="1.4"/><circle cx="140" cy="70" r="1.5"/>
      <circle cx="132" cy="92" r="1.2"/><circle cx="62" cy="96" r="1.3"/>
    </g>
  </svg>`;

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
  let nySnow = "";
  for (let i = 0; i < 36; i++) {
    const flake = i % 4 === 0;
    const sz = flake ? shirtRnd(11, 20) : shirtRnd(3, 7.5);
    nySnow += `<i class="${flake ? "flake" : "dot"}" style="left:${shirtRnd(1, 99)}%;--s:${sz}px;--sw:${shirtRnd(-46, 46)}px;--dur:${shirtRnd(8, 17)}s;--dl:${(-shirtRnd(0, 16)).toFixed(2)}s">${flake ? NEWYEAR_FLAKE_SVG : ""}</i>`;
  }
  let nyStars = "";
  for (let i = 0; i < 16; i++) {
    nyStars += `<i style="left:${shirtRnd(2, 98)}%;top:${shirtRnd(4, 92)}%;--s:${shirtRnd(2, 3.6)}px;animation-delay:${shirtRnd(0, 3)}s;animation-duration:${shirtRnd(2.4, 5)}s"></i>`;
  }
  const garlandColors = ["#ef4444", "#fbbf24", "#22c55e", "#3b82f6", "#a855f7", "#f97316"];
  let nyGarlandTop = "";
  for (let i = 0; i < 22; i++) {
    const x = (i / 21) * 100;
    const y = 14 + (i % 2 === 0 ? -4 : 4);
    const c = garlandColors[i % garlandColors.length];
    nyGarlandTop += `<i style="left:${x.toFixed(1)}%;top:${y}px;--c:${c};animation-delay:${(i * 0.13).toFixed(2)}s"></i>`;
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
    </div>
    <div class="shirt shirt-newyear">
      <span class="nyx-glow g1"></span><span class="nyx-glow g2"></span>
      <div class="nyx-garland-top">${nyGarlandTop}</div>
      <div class="nyx-stars">${nyStars}</div>
      <div class="nyx-snow">${nySnow}</div>
      <div class="nyx-drift"></div>
      <div class="nyx-tree">${NEWYEAR_TREE_SVG}</div>
      <div class="nyx-snowman">${NEWYEAR_SNOWMAN_SVG}</div>
      <div class="nyx-gifts">${NEWYEAR_GIFTS_SVG}</div>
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
