/**
 * MyCash: ui/uiScale — размер интерфейса и размер шрифта.
 */
export const UI_SIZES = ["compact", "normal", "large"];
export const FONT_SIZES = ["small", "normal", "large"];

const UI_LABELS = { compact: "Компактный", normal: "Обычный", large: "Крупный" };
const FONT_LABELS = { small: "Мелкий", normal: "Обычный", large: "Крупный" };

function currentUi() {
  const v = document.body.dataset.ui;
  return UI_SIZES.includes(v) ? v : "normal";
}

function currentFont() {
  const v = document.body.dataset.fs;
  return FONT_SIZES.includes(v) ? v : "normal";
}

export function updateSizeSummary() {
  const el = document.getElementById("set-size-value");
  if (el) el.textContent = UI_LABELS[currentUi()] + " · " + FONT_LABELS[currentFont()];
  document.querySelectorAll("#ui-size-seg .seg-btn").forEach(b => {
    b.classList.toggle("sel", b.dataset.uiSize === currentUi());
  });
  document.querySelectorAll("#font-size-seg .seg-btn").forEach(b => {
    b.classList.toggle("sel", b.dataset.fsSize === currentFont());
  });
}

export function applyUiSize(v) {
  if (!UI_SIZES.includes(v)) v = "normal";
  document.body.dataset.ui = v;
  localStorage.setItem("uiSize", v);
  updateSizeSummary();
}

export function applyFontSize(v) {
  if (!FONT_SIZES.includes(v)) v = "normal";
  document.body.dataset.fs = v;
  localStorage.setItem("fontSize", v);
  updateSizeSummary();
}

document.querySelectorAll("#ui-size-seg .seg-btn").forEach(b => {
  b.onclick = () => applyUiSize(b.dataset.uiSize);
});

document.querySelectorAll("#font-size-seg .seg-btn").forEach(b => {
  b.onclick = () => applyFontSize(b.dataset.fsSize);
});
