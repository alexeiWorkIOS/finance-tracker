/**
 * MyCashᵖʳᵒ: ui/uiScale — размер шрифта.
 */
export const FONT_SIZES = ["small", "normal", "large"];

const FONT_LABELS = { small: "Мелкий", normal: "Обычный", large: "Крупный" };

function currentFont() {
  const v = document.body.dataset.fs;
  return FONT_SIZES.includes(v) ? v : "normal";
}

export function updateSizeSummary() {
  const el = document.getElementById("set-size-value");
  if (el) el.textContent = FONT_LABELS[currentFont()];
  document.querySelectorAll("#font-size-seg .seg-btn").forEach(b => {
    b.classList.toggle("sel", b.dataset.fsSize === currentFont());
  });
}

export function applyFontSize(v) {
  if (!FONT_SIZES.includes(v)) v = "normal";
  document.body.dataset.fs = v;
  localStorage.setItem("fontSize", v);
  updateSizeSummary();
}

document.querySelectorAll("#font-size-seg .seg-btn").forEach(b => {
  b.onclick = () => applyFontSize(b.dataset.fsSize);
});
