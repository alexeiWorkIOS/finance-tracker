/**
 * MyCash: ui/theme.
 */
import { state } from "../state/store.js";
import { renderAvatar } from "./avatar.js";
import { render } from "./home.js";
import { renderRates } from "./rates.js";

export const THEMES = ["light", "dark", "gray", "custom", "ny-light", "ny-dark", "soft", "glass", "mono", "premium", "bank", "grad", "pastel", "brutal", "ios"];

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
    "--on-accent": isDarkHex(customTheme.btn) ? "#ffffff" : "#111827"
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
      soft: "#e8ecf2", glass: "#2563eb", mono: "#ffffff", premium: "#0f172a", bank: "#eef2f7",
      grad: "#6d28d9", pastel: "#fdf6f1", brutal: "#fef3c7", ios: "#f2f2f7"
    };
    if (meta) meta.setAttribute("content", colors[t] || "#2563eb");
  }
  document.querySelectorAll("#theme-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.themeVal === t));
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
