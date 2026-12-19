/**
 * MyCashᵖʳᵒ: feature flags.
 * Значение по умолчанию можно переопределить remote-конфигом (window.MYCASH_FLAGS)
 * или локально ключом localStorage "ff.<name>" = "1" / "0".
 */
const DEFAULTS = {
  byReceiptScanner: true
};

export function isFeatureEnabled(name, envWindow) {
  const w = envWindow || (typeof window !== "undefined" ? window : null);
  const remote = w && w.MYCASH_FLAGS && typeof w.MYCASH_FLAGS === "object" ? w.MYCASH_FLAGS : null;
  if (remote && Object.prototype.hasOwnProperty.call(remote, name)) return !!remote[name];
  try {
    const ls = w && w.localStorage;
    const v = ls && typeof ls.getItem === "function" ? ls.getItem("ff." + name) : null;
    if (v === "1") return true;
    if (v === "0") return false;
  } catch (_) {}
  return DEFAULTS[name] !== false;
}
