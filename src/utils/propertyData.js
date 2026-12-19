/**
 * MyCashᵖʳᵒ: utils/propertyData.
 */
import { state } from "../state/store.js";
import { HIDE_MASK } from "./format.js";

export const PROPERTY_KINDS = {
  apartment: { label: "Квартира", icon: "house" },
  dacha: { label: "Дача", icon: "trees" },
  rent: { label: "Съёмное жильё", icon: "key" },
  other: { label: "Другое", icon: "building-2" }
};

export const PROPERTY_MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

export const PROPERTY_MONTHS_FULL = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

export const METER_CATS = [
  { id: "water", label: "Вода", icon: "droplet", unit: "м³", color: "#3b82f6" },
  { id: "electricity", label: "Электричество", icon: "zap", unit: "кВт·ч", color: "#f59e0b" },
  { id: "gas", label: "Газ", icon: "flame", unit: "м³", color: "#f97316" },
  { id: "heating", label: "Отопление", icon: "flame", unit: "Гкал", color: "#ef4444" }
];

export const FIXED_CATS = [
  { id: "internet", label: "Интернет", icon: "wifi", unit: "", color: "#0ea5e9" },
  { id: "maintenance", label: "Квартплата", icon: "house", unit: "", color: "#8b5cf6" },
  { id: "capital", label: "Капремонт", icon: "wrench", unit: "", color: "#64748b" },
  { id: "garbage", label: "Вывоз мусора", icon: "trash-2", unit: "", color: "#16a34a" },
  { id: "domofon", label: "Домофон", icon: "key", unit: "", color: "#f59e0b" },
  { id: "other", label: "Другое", icon: "receipt", unit: "", color: "#64748b" }
];

export const UTILITY_CATS = [...METER_CATS, ...FIXED_CATS];

export const PROPERTY_ANOMALY_THRESHOLD = 0.18;

export function propMonthKey(d) {
  const dt = d || new Date();
  return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
}

export function propShiftMonth(key, delta) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  const d = new Date(parts[0], (parts[1] || 1) - 1 + delta, 1);
  return propMonthKey(d);
}

export function propMonthLabel(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS_FULL[(parts[1] || 1) - 1] + " " + parts[0];
}

export function propMonthShort(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS[(parts[1] || 1) - 1];
}

export function propShortDate(ts) {
  if (!ts) return "";
  try { return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }); } catch (e) { return ""; }
}

export function propNum(n) {
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("ru-RU");
}

export function propMoney(n) {
  if (state.amountsHidden) return HIDE_MASK;
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + " " + state.currency;
}

export function propMeterName(meter) {
  const cat = propCategory(meter && meter.category);
  const custom = meter && String(meter.name || "").trim();
  return custom || cat.label;
}

export function propMeterUnit(meter) {
  return (meter && meter.unit) || propCategory(meter && meter.category).unit || "ед.";
}

export function propTariffText(meter) {
  const tariff = Number(meter && meter.tariff) || 0;
  const unit = propMeterUnit(meter);
  if (!(tariff > 0)) return "тариф не указан";
  return "тариф " + (state.amountsHidden ? HIDE_MASK : propNum(tariff) + " " + state.currency) + "/" + unit;
}

export function propCategory(id) {
  return UTILITY_CATS.find(c => c.id === id) || UTILITY_CATS[UTILITY_CATS.length - 1];
}

export function propProperty(id) {
  return state.propertyDocs.find(p => p.id === id);
}

export function propBillKind(bill) {
  if (bill && (bill.kind === "meter" || bill.kind === "fixed")) return bill.kind;
  return bill && METER_CATS.some(c => c.id === bill.category) ? "meter" : "fixed";
}

export function propMeters(propertyId) {
  return state.propertyMeterDocs.filter(m => m.propertyId === propertyId);
}

export function propMeter(id) {
  return state.propertyMeterDocs.find(m => m.id === id);
}

export function propRequisites(propertyId) {
  return state.propertyRequisiteDocs.filter(r => r.propertyId === propertyId);
}

export function propRequisite(id) {
  return state.propertyRequisiteDocs.find(r => r.id === id);
}

export function propMeterBill(meter, month) {
  return propMeterMonthBill(meter, month);
}

export function propMeterBaseline(meter, month, excludeBillId) {
  if (!meter) return { reading: 0, month: null, bill: null };
  const target = String(month);
  const exclude = excludeBillId || null;
  const owned = state.propertyBillDocs.filter(b =>
    b.meterId === meter.id && b.month < target && b.id !== exclude &&
    isFinite(Number(b.reading)) && Number(b.reading) >= 0
  );
  let list = owned;
  if (!list.length) {
    list = state.propertyBillDocs.filter(b =>
      !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category &&
      b.month < target && b.id !== exclude &&
      isFinite(Number(b.reading)) && Number(b.reading) >= 0
    );
  }
  let best = null;
  list.forEach(b => {
    if (!best || b.month > best.month || (b.month === best.month && (Number(b.createdAt) || 0) > (Number(best.createdAt) || 0))) best = b;
  });
  if (best) return { reading: Number(best.reading) || 0, month: best.month, bill: best };
  return { reading: Number(meter.startReading) || 0, month: null, bill: null };
}

export function propMonthShortYear(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS[(parts[1] || 1) - 1] + " " + (parts[0] || "");
}

export function propMeterMonthBill(meter, month) {
  if (!meter) return null;
  const own = state.propertyBillDocs.find(b => b.meterId === meter.id && b.month === month);
  if (own) return own;
  const siblings = state.propertyMeterDocs.filter(m => m.propertyId === meter.propertyId && m.category === meter.category);
  if (siblings.length > 1) {
    const withoutOwn = siblings.filter(m => !state.propertyBillDocs.some(b => b.meterId === m.id && b.month === month));
    if (withoutOwn.length !== 1 || withoutOwn[0].id !== meter.id) return null;
  }
  return state.propertyBillDocs.find(b =>
    !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category && b.month === month
  ) || null;
}

export function propMeterSeries(meter, endMonth, count) {
  const total = Math.max(2, Number(count) || 6);
  const out = [];
  for (let i = total - 1; i >= 0; i--) {
    const month = propShiftMonth(endMonth, -i);
    const bill = propMeterMonthBill(meter, month);
    let usage = null;
    if (bill && bill.usage != null && isFinite(Number(bill.usage))) usage = Number(bill.usage);
    const amount = bill ? (Number(bill.amount) || 0) : null;
    const tariff = bill && Number(bill.tariff) > 0 ? Number(bill.tariff) : (Number(meter.tariff) || 0);
    out.push({ month, bill, usage, amount, tariff });
  }
  return out;
}

export function propEcoStatus(meter, month) {
  if (!meter || (meter.category !== "water" && meter.category !== "electricity")) return null;
  const months = [propShiftMonth(month, -2), propShiftMonth(month, -1), month];
  const series = months.map(m => {
    const bill = propMeterMonthBill(meter, m);
    if (!bill || bill.usage == null) return null;
    const usage = Number(bill.usage);
    if (!isFinite(usage)) return null;
    const tariff = Number(bill.tariff) > 0 ? Number(bill.tariff) : (Number(meter.tariff) || 0);
    return { month: m, bill, usage, tariff };
  });
  if (series.some(x => !x)) return null;
  const a = series[0], b = series[1], c = series[2];
  if (!(a.usage > 0 && b.usage < a.usage && c.usage < b.usage)) return null;
  const pct = Math.max(1, Math.round((1 - c.usage / a.usage) * 100));
  const known = b.tariff > 0 && c.tariff > 0;
  const saved = known ? (a.usage - b.usage) * b.tariff + (a.usage - c.usage) * c.tariff : 0;
  return {
    pct, saved, known, months,
    unit: propMeterUnit(meter),
    from: a.usage,
    to: c.usage
  };
}

export function propPropertyWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "объект";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "объекта";
  return "объектов";
}

export function propBillWord(n) {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? "счёта" : "счетов";
}

export function propBills(propertyId, month) {
  return state.propertyBillDocs.filter(b => b.propertyId === propertyId && b.month === month);
}

export function propFixedBillKey(bill) {
  const cat = propCategory(bill && bill.category);
  const label = String((bill && bill.name) || "").trim() || cat.label;
  return cat.id + "|" + label.toLowerCase();
}

export function propCarryFixedBills(propertyId, month) {
  const prevMonth = propShiftMonth(month, -1);
  const current = propBills(propertyId, month).filter(b => propBillKind(b) === "fixed");
  const taken = new Set(current.map(propFixedBillKey));
  const prev = propBills(propertyId, prevMonth).filter(b => propBillKind(b) === "fixed");
  const seen = new Set();
  const bills = [];
  prev.forEach(b => {
    const key = propFixedBillKey(b);
    if (taken.has(key) || seen.has(key)) return;
    if (!(Number(b.amount) > 0)) return;
    seen.add(key);
    bills.push(b);
  });
  return { prevMonth, bills };
}

export function propBillAnomaly(bill) {
  const amount = Number(bill.amount) || 0;
  if (amount <= 0) return null;
  const cat = propCategory(bill.category);
  const prevKey = propShiftMonth(bill.month, -1);
  const yearKey = propShiftMonth(bill.month, -12);
  let best = null;
  state.propertyBillDocs.forEach(base => {
    if (base.id === bill.id || base.propertyId !== bill.propertyId || base.category !== bill.category) return;
    if (bill.meterId && base.meterId !== bill.meterId) return;
    if (base.month !== prevKey && base.month !== yearKey) return;
    const baseAmount = Number(base.amount) || 0;
    if (baseAmount <= 0) return;
    const growth = amount / baseAmount - 1;
    if (growth < PROPERTY_ANOMALY_THRESHOLD) return;
    if (best && growth <= best.growth) return;
    const curUse = Number(bill.usage) || 0;
    const baseUse = Number(base.usage) || 0;
    const unit = bill.unit || base.unit || cat.unit || "";
    let why;
    if (unit && curUse > 0 && baseUse > 0) {
      const usageGrowth = curUse / baseUse - 1;
      const usageText = propNum(baseUse) + " → " + propNum(curUse) + " " + unit;
      if (usageGrowth <= 0.03) {
        why = "расход не вырос (" + usageText + ") — вероятно, вырос тариф.";
      } else if (growth - usageGrowth >= 0.08) {
        why = "выросли и расход (" + usageText + "), и тариф.";
      } else {
        why = "вырос расход: " + usageText + ". Проверьте показания.";
      }
    } else {
      why = propBillKind(bill) === "meter"
        ? "проверьте тариф и показания счётчика."
        : "проверьте тариф или условия оплаты.";
    }
    best = {
      growth,
      pct: Math.round(growth * 100),
      baseLabel: base.month === prevKey ? "к прошлому месяцу" : "к тому же месяцу год назад",
      why
    };
  });
  return best;
}

export function propMonthStats(propertyId, month) {
  const bills = propBills(propertyId, month);
  let total = 0, paidTotal = 0;
  let paidCount = 0;
  const anomalies = [];
  bills.forEach(b => {
    const amount = Number(b.amount) || 0;
    total += amount;
    if (b.paid) { paidCount++; paidTotal += amount; }
    const anomaly = propBillAnomaly(b);
    if (anomaly) anomalies.push({ bill: b, ...anomaly });
  });
  return {
    bills, total, paidTotal, paidCount, anomalies,
    count: bills.length,
    pct: bills.length ? Math.round(paidCount / bills.length * 100) : 0
  };
}
