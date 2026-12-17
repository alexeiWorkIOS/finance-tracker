/**
 * MyCashᵖʳᵒ: utils/format.
 */
import { state } from "../state/store.js";

export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

export const HIDE_MASK = "•••";

export const fmt = (n, cur = state.currency) => state.amountsHidden ? HIDE_MASK : (n.toFixed(2) + " " + cur);

export const fmtCompact = (n, cur = state.currency) => {
  if (state.amountsHidden) return HIDE_MASK;
  const abs = Math.abs(n);
  const unit = abs >= 1e9 ? [1e9, "млрд"] : abs >= 1e6 ? [1e6, "млн"] : null;
  if (!unit) return fmt(n, cur);
  const v = (n / unit[0]).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  return v + " " + unit[1] + " " + cur;
};

export const fmtShort = n => {
  if (state.amountsHidden) return HIDE_MASK;
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " млрд " + state.currency;
  if (abs >= 1e6) return (n / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " млн " + state.currency;
  return Math.round(n).toLocaleString("ru-RU") + " " + state.currency;
};
