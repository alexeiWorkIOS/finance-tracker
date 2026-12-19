/**
 * MyCashᵖʳᵒ: ui/propertyDashboard.
 */
import { state } from "../state/store.js";
import { tintHex } from "./pets.js";
import { carryFixedBillsFromPrev, closePropertyBillForm, copyTextToClipboard, markAllPropertyBillsPaid, openMeterReading, openPhoto, openPropertyBillForm, removeProperty, removePropertyBill, removePropertyRequisite, startAddMeter, startAddProperty, startAddRequisite, startEditMeter, startEditProperty, startEditRequisite, togglePropertyBillPaid } from "./propertyForms.js";
import { esc, fmtShort } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { PROPERTY_ANOMALY_THRESHOLD, PROPERTY_KINDS, propBillKind, propBillWord, propCarryFixedBills, propCategory, propEcoStatus, propMeter, propMeterBaseline, propMeterBill, propMeterMonthBill, propMeterName, propMeterSeries, propMeterUnit, propMeters, propMoney, propMonthKey, propMonthLabel, propMonthShort, propMonthShortYear, propMonthStats, propNum, propProperty, propPropertyWord, propRequisite, propRequisites, propShiftMonth, propShortDate, propTariffText } from "../utils/propertyData.js";

export function renderPropertyStrip() {
  const sub = document.getElementById("property-strip-sub");
  const strip = document.getElementById("open-property");
  if (!sub || !strip) return;
  strip.classList.remove("warn");
  if (!state.propertyDocs.length) {
    sub.textContent = "Счётчики, тарифы и платежи";
    return;
  }
  const nowKey = propMonthKey(new Date());
  const withAnomalies = [];
  let paid = 0, count = 0;
  state.propertyDocs.forEach(p => {
    const stats = propMonthStats(p.id, nowKey);
    if (stats.anomalies.length) withAnomalies.push(p);
    paid += stats.paidCount;
    count += stats.count;
  });
  if (withAnomalies.length) {
    strip.classList.add("warn");
    sub.textContent = withAnomalies.length === 1
      ? (withAnomalies[0].name || "Объект") + " · есть отклонения в счетах"
      : withAnomalies.length + " " + propPropertyWord(withAnomalies.length) + " с отклонениями";
  } else if (count) {
    const p = propProperty(state.selectedPropertyId) || state.propertyDocs[0];
    sub.textContent = state.propertyDocs.length > 1
      ? "оплачено " + paid + " из " + count + " " + propBillWord(count)
      : (p.name || "Объект") + " · оплачено " + paid + " из " + count;
  } else {
    sub.textContent = state.propertyDocs.length + " " + propPropertyWord(state.propertyDocs.length);
  }
}

export function renderPropertySwitcher() {
  const el = document.getElementById("property-switcher");
  if (!el) return;
  if (!state.propertyDocs.length) {
    el.innerHTML = "";
    el.style.display = "none";
    return;
  }
  el.style.display = "flex";
  const viewKey = state.propertyMonth || propMonthKey(new Date());
  el.innerHTML = state.propertyDocs.map(p => {
    const stats = propMonthStats(p.id, viewKey);
    const dot = stats.anomalies.length ? " warn" : stats.count ? "" : " none";
    const frac = stats.count ? '<span class="prop-chip-frac">' + stats.paidCount + "/" + stats.count + '</span>' : "";
    const title = (p.name || "Объект") + " · " + propMonthLabel(viewKey) + (stats.count ? ": оплачено " + stats.paidCount + " из " + stats.count : ": счетов нет");
    return '<button class="prop-chip' + (p.id === state.selectedPropertyId ? " sel" : "") + '" type="button" data-prop-id="' + p.id + '" title="' + esc(title) + '">' +
      svgIcon(PROPERTY_KINDS[p.kind] ? PROPERTY_KINDS[p.kind].icon : "house", 14) +
      '<span>' + esc(p.name || "Объект") + '</span>' + frac +
      '<i class="prop-chip-dot' + dot + '" aria-hidden="true"></i></button>';
  }).join("") +
    '<button class="prop-chip add" type="button" data-prop-add aria-label="Добавить объект">' + svgIcon("plus", 14) + '</button>';
  el.querySelectorAll("[data-prop-id]").forEach(btn => {
    btn.onclick = () => {
      state.selectedPropertyId = btn.dataset.propId;
      state.propertyAdding = false;
      state.editingPropertyId = null;
      state.propertyBillFormOpen = false;
      state.editingBillId = null;
      state.propertyRequisiteFormOpen = false;
      state.editingRequisiteId = null;
      state.propertyChartMeterId = null;
      renderProperties();
    };
  });
  const add = el.querySelector("[data-prop-add]");
  if (add) add.onclick = startAddProperty;
}

export function renderProperties() {
  renderPropertyStrip();
  renderPropertySwitcher();
  const form = document.getElementById("property-form");
  if (form) form.style.display = (state.propertyAdding || state.editingPropertyId) ? "block" : "none";
  renderPropertyDashboard();
}

export function propBillRow(bill, anomaly, opts) {
  const allowEdit = !opts || opts.allowEdit !== false;
  const cat = propCategory(bill.category);
  const unit = bill.unit || cat.unit || "";
  const status = bill.paid
    ? '<span class="prop-bill-status paid"><i></i>Оплачен' + (bill.paidAt ? " · " + propShortDate(bill.paidAt) : "") + '</span>'
    : '<span class="prop-bill-status due"><i></i>Не оплачен</span>';
  const reading = Number(bill.reading) > 0
    ? '<span>· показание ' + propNum(bill.reading) + (unit ? " " + esc(unit) : "") + '</span>'
    : "";
  const usage = Number(bill.usage) > 0
    ? '<span>· расход ' + propNum(bill.usage) + (unit ? " " + esc(unit) : "") + '</span>'
    : "";
  const photo = bill.photo
    ? '<button class="prop-act photo" type="button" data-bill-photo title="Фото счётчика" aria-label="Фото счётчика"><img src="' + esc(bill.photo) + '" alt=""></button>'
    : "";
  const label = String(bill.name || "").trim() || cat.label;
  return '<div class="prop-bill' + (bill.paid ? " paid" : "") + (anomaly ? " warn" : "") + '" data-bill-id="' + bill.id + '">' +
    '<span class="prop-bill-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 15) + '</span>' +
    '<div class="prop-bill-main">' +
      '<div class="prop-bill-top"><span class="prop-bill-name">' + esc(label) + '</span>' +
        '<span class="prop-bill-amount">' + propMoney(Number(bill.amount) || 0) + '</span></div>' +
      '<div class="prop-bill-meta">' + status + reading + usage + '</div>' +
      (anomaly
        ? '<div class="prop-bill-warn">' + svgIcon("zap", 12) + '<span>+' + anomaly.pct + '% ' + anomaly.baseLabel + ': ' + esc(anomaly.why) + '</span></div>'
        : "") +
    '</div>' +
    '<div class="prop-bill-actions">' +
      photo +
      '<button class="prop-act' + (bill.paid ? " paid" : " pay") + '" type="button" data-bill-paid title="' + (bill.paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '" aria-label="' + (bill.paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '">' + svgIcon("check", 14) + '</button>' +
      (allowEdit
        ? '<button class="prop-act" type="button" data-bill-edit title="Изменить" aria-label="Изменить">' + svgIcon("pencil", 13) + '</button>'
        : "") +
      '<button class="prop-act" type="button" data-bill-del title="Удалить" aria-label="Удалить">' + svgIcon("trash-2", 13) + '</button>' +
    '</div>' +
  '</div>';
}

export function propRequisiteCard(req) {
  const cat = propCategory(req.category);
  const account = String(req.account || "").trim();
  const erip = String(req.erip || "").trim();
  const path = String(req.path || "").trim();
  const provider = String(req.provider || "").trim();
  const accountRow = account
    ? '<div class="req-line">' +
        '<div class="req-line-main"><span class="req-label">Лицевой счёт</span><span class="req-value">' + esc(account) + '</span></div>' +
        '<button class="req-copy" type="button" data-req-copy="account" data-req-id="' + req.id + '" title="Скопировать лицевой счёт" aria-label="Скопировать лицевой счёт">' +
          svgIcon("copy", 12) + '<span>Скопировать</span></button>' +
      '</div>'
    : "";
  const eripRow = erip
    ? '<div class="req-line">' +
        '<div class="req-line-main"><span class="req-label">Номер ЕРИП</span><span class="req-value">' + esc(erip) + '</span></div>' +
        '<button class="req-copy icon" type="button" data-req-copy="erip" data-req-id="' + req.id + '" title="Скопировать номер ЕРИП" aria-label="Скопировать номер ЕРИП">' +
          svgIcon("copy", 12) + '</button>' +
      '</div>'
    : "";
  const pathRow = path
    ? '<div class="req-path"><span class="req-path-ico">' + svgIcon("folder-tree", 12) + '</span><span><b>Путь в ЕРИП:</b> ' + esc(path) + '</span></div>'
    : "";
  return '<div class="req-card" data-req-id="' + req.id + '">' +
    '<div class="req-card-head">' +
      '<span class="req-card-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 15) + '</span>' +
      '<div class="req-card-info">' +
        '<div class="req-card-name">' + esc(cat.label) + '</div>' +
        (provider ? '<div class="req-card-provider">' + esc(provider) + '</div>' : "") +
      '</div>' +
      '<div class="req-card-actions">' +
        '<button class="prop-act" type="button" data-req-edit title="Изменить реквизиты" aria-label="Изменить реквизиты">' + svgIcon("pencil", 13) + '</button>' +
        '<button class="prop-act" type="button" data-req-del title="Удалить реквизиты" aria-label="Удалить реквизиты">' + svgIcon("trash-2", 13) + '</button>' +
      '</div>' +
    '</div>' +
    (accountRow || eripRow || pathRow ? '<div class="req-lines">' + accountRow + eripRow + pathRow + '</div>' : "") +
  '</div>';
}

export function propMeterCard(meter, month, anomalyMap) {
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const bill = propMeterBill(meter, month);
  const baseline = propMeterBaseline(meter, month, bill ? bill.id : null);
  const anomaly = bill ? anomalyMap.get(bill.id) : null;
  const paid = !!(bill && bill.paid);
  const estimated = !!(bill && bill.estimated);
  const cls = ["meter-card"];
  if (!bill) cls.push("no-bill");
  else if (paid) cls.push("paid");
  if (anomaly) cls.push("warn");

  const amountHtml = bill
    ? '<span class="meter-amount' + (estimated ? " est" : "") + '">' + propMoney(Number(bill.amount) || 0) + '</span>'
    : '<span class="meter-amount" style="color:var(--muted)">—</span>';

  const metaParts = [propTariffText(meter)];
  if (bill) metaParts.push(estimated ? "расчёт" : "из жировки");
  const metaHtml = esc(metaParts.join(" · ")) + (bill
    ? ' · <span class="meter-pay-state ' + (paid ? "paid" : "due") + '">' + (paid ? "оплачен" : "не оплачен") + '</span>'
    : "");

  const readingLabel = bill
    ? propNum(baseline.reading) + " → " + propNum(bill.reading)
    : "пред. " + propNum(baseline.reading);
  const usage = bill ? Math.max(0, Number(bill.usage) || 0) : null;
  const usagePill = bill
    ? '<span class="meter-usage-pill' + (estimated ? " est" : "") + (anomaly ? " warn" : "") + '">+' + propNum(usage) + " " + esc(unit) + '</span>'
    : "";
  const eco = propEcoStatus(meter, month);
  const ecoTip = eco
    ? "Расход снижается 3 месяца подряд: " + propNum(eco.from) + " → " + propNum(eco.to) + " " + eco.unit +
      (eco.known ? ". Экономия " + propMoney(eco.saved) + " по тарифам этих месяцев." : ".")
    : "";
  const ecoBadge = eco
    ? '<span class="meter-eco" title="' + esc(ecoTip) + '">' + svgIcon("leaf", 10) + "−" + eco.pct + "%" +
      (eco.known ? " · " + propMoney(eco.saved) : "") + '</span>'
    : "";
  const cta = '<span class="meter-cta">' + (bill ? "Изменить показание" : "Внести показания") + " " + svgIcon("chevron-right", 11) + "</span>";
  const warn = anomaly
    ? '<span class="prop-bill-warn">' + svgIcon("zap", 12) + '<span>+' + anomaly.pct + '% ' + anomaly.baseLabel + ": " + esc(anomaly.why) + '</span></span>'
    : "";
  const photo = bill && bill.photo
    ? '<button class="prop-act" type="button" data-meter-photo title="Фото счётчика" aria-label="Фото счётчика"><img class="meter-photo-mini" src="' + esc(bill.photo) + '" alt=""></button>'
    : "";
  const paidBtn = bill
    ? '<button class="prop-act' + (paid ? " paid" : " pay") + '" type="button" data-meter-paid title="' + (paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '" aria-label="' + (paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '">' + svgIcon("check", 14) + '</button>'
    : "";
  const title = propMeterName(meter) + " · " + propMonthLabel(month);

  return '<div class="' + cls.join(" ") + '" data-meter-id="' + meter.id + '">' +
    '<button class="meter-main" type="button" data-meter-read aria-label="' + esc(title) + '">' +
      '<span class="meter-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 16) + '</span>' +
      '<span class="meter-info">' +
        '<span class="meter-top"><span class="meter-name">' + esc(propMeterName(meter)) + '</span>' + amountHtml + '</span>' +
        '<span class="meter-meta">' + metaHtml + '</span>' +
        '<span class="meter-reading-line"><span class="meter-reading">' + readingLabel + ' <small>' + esc(unit) + '</small></span>' + usagePill + ecoBadge + '</span>' +
        warn + cta +
      '</span>' +
    '</button>' +
    '<div class="meter-actions">' + photo + paidBtn +
      '<button class="prop-act" type="button" data-meter-edit title="Настроить счётчик" aria-label="Настроить счётчик">' + svgIcon("pencil", 13) + '</button>' +
    '</div>' +
  '</div>';
}

export function propChartMeter(meters) {
  if (!meters.length) return null;
  const current = state.propertyChartMeterId ? meters.find(m => m.id === state.propertyChartMeterId) : null;
  return current ||
    meters.find(m => m.category === "water") ||
    meters.find(m => m.category === "electricity") ||
    meters[0];
}

export function propChartInsight(series) {
  const withUsage = series.filter(s => s.usage != null && s.usage > 0);
  if (withUsage.length < 2) return "";
  const first = withUsage[0], last = withUsage[withUsage.length - 1];
  const du = last.usage / first.usage - 1;
  const duPct = Math.round(du * 100);
  const usagePart = "Расход <b>" + (duPct === 0 ? "без изменений" : (duPct > 0 ? "+" : "−") + Math.abs(duPct) + "%") + "</b>";
  if (state.amountsHidden) {
    const tail = duPct < 0 ? " Хорошая динамика." : duPct > 0 ? " Стоит проверить показания." : "";
    return usagePart + " за период." + tail;
  }
  const withAmount = series.filter(s => s.amount != null && s.amount > 0);
  if (withAmount.length < 2) return usagePart + " за период.";
  const firstA = withAmount[0], lastA = withAmount[withAmount.length - 1];
  const da = lastA.amount / firstA.amount - 1;
  const daPct = Math.round(da * 100);
  const amountPart = "сумма <b>" + (daPct === 0 ? "без изменений" : (daPct > 0 ? "+" : "−") + Math.abs(daPct) + "%") + "</b>";
  let tail;
  if (duPct === 0 && daPct === 0) tail = " за период — всё стабильно.";
  else if (da - du >= 0.05) tail = " за период — вероятно, вырос тариф.";
  else if (du - da >= 0.05) tail = " за период — вероятно, тариф снизился.";
  else tail = " за период — расход и сумма меняются синхронно.";
  return usagePart + " · " + amountPart + tail;
}

export function propResourceChartHtml(meter, month, meters) {
  if (!meter) return "";
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const series = propMeterSeries(meter, month, 6);
  const usagePoints = series.filter(s => s.usage != null);
  const amountPoints = state.amountsHidden ? [] : series.filter(s => s.amount != null);
  const hasData = usagePoints.length > 0 || amountPoints.length > 0;
  const tabs = meters.length > 1
    ? '<div class="prop-chart-tabs">' + meters.map(m =>
        '<button class="prop-chart-tab' + (m.id === meter.id ? " sel" : "") + '" type="button" data-chart-meter="' + m.id + '">' + esc(propMeterName(m)) + '</button>'
      ).join("") + '</div>'
    : "";
  let body = "";
  if (!hasData) {
    body = '<div class="prop-yoy-empty">Пока нет данных для графика. Внесите показания за 2–3 месяца.</div>';
  } else {
    const W = 320, H = 152, padX = 12, topY = 24, baseY = 118;
    const plotH = baseY - topY;
    const step = (W - padX * 2) / series.length;
    const xAt = i => padX + step * (i + 0.5);
    const barW = Math.min(20, Math.max(8, step * 0.44));
    const maxU = Math.max(1, ...usagePoints.map(s => Number(s.usage) || 0));
    const maxA = Math.max(1, ...amountPoints.map(s => Number(s.amount) || 0));
    const yA = v => baseY - (v / maxA) * plotH;
    const midY = baseY - plotH / 2;
    let bars = "";
    const aPts = [];
    series.forEach((s, i) => {
      const x = xAt(i);
      if (s.usage != null) {
        const u = Math.max(0, Number(s.usage) || 0);
        const h = u > 0 ? Math.max(3, (u / maxU) * plotH) : 0;
        if (h > 0) {
          const tip = propMonthShortYear(s.month) + ": " + propNum(u) + " " + unit +
            (state.amountsHidden || s.amount == null ? "" : " · " + propMoney(Number(s.amount) || 0));
          bars += '<rect class="chart-bar-res" x="' + (x - barW / 2).toFixed(1) + '" y="' + (baseY - h).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="url(#propChartBarGrad)"><title>' + esc(tip) + '</title></rect>';
        }
      }
      if (!state.amountsHidden && s.amount != null) {
        aPts.push({ x, y: yA(Math.max(0, Number(s.amount) || 0)), s });
      }
    });
    let money = "";
    if (aPts.length > 1) money += '<polyline class="chart-line-money" points="' + aPts.map(p => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") + '" />';
    aPts.forEach(p => {
      money += '<circle class="chart-dot-money" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.8"><title>' + esc(propMonthShortYear(p.s.month) + ": " + propMoney(Number(p.s.amount) || 0)) + '</title></circle>';
    });
    const labels = series.map((s, i) =>
      '<text x="' + xAt(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(propMonthShort(s.month)) + '</text>'
    ).join("");
    const maxLabels =
      (usagePoints.length ? '<text x="' + padX + '" y="13" style="fill:' + cat.color + '">' + esc(propNum(maxU) + " " + unit) + '</text>' : '') +
      (amountPoints.length ? '<text class="chart-money-label" x="' + (W - padX) + '" y="13" text-anchor="end">' + esc(fmtShort(maxA)) + '</text>' : '');
    const defs = '<defs><linearGradient id="propChartBarGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + cat.color + '" stop-opacity="0.95" />' +
      '<stop offset="1" stop-color="' + cat.color + '" stop-opacity="0.38" /></linearGradient></defs>';
    body = '<svg class="prop-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" style="--chart-res:' + cat.color + '" role="img" aria-label="' + esc(propMeterName(meter) + ": расход и сумма за 6 месяцев") + '">' +
      defs +
      '<line class="chart-grid" x1="' + padX + '" y1="' + midY.toFixed(1) + '" x2="' + (W - padX) + '" y2="' + midY.toFixed(1) + '" />' +
      '<line class="chart-base" x1="' + padX + '" y1="' + baseY + '" x2="' + (W - padX) + '" y2="' + baseY + '" />' +
      bars + money + labels + maxLabels +
    '</svg>';
  }
  const legend = '<div class="prop-chart-legend">' +
    '<span class="res" style="color:' + cat.color + '"><i></i>Расход, ' + esc(unit) + '</span>' +
    (state.amountsHidden ? '<span>Суммы скрыты</span>' : '<span class="money"><i></i>Сумма, ' + esc(state.currency) + '</span>') +
  '</div>';
  const insight = hasData ? propChartInsight(series) : "";
  return '<div class="prop-chart">' +
    '<div class="prop-chart-head"><span class="prop-chart-title">Ресурсы и деньги</span><span class="prop-chart-sub">' + esc(propMeterName(meter)) + ' · 6 мес.</span></div>' +
    tabs + body + legend +
    (insight ? '<div class="prop-chart-note">' + insight + '</div>' : "") +
  '</div>';
}

export function propYoyHtml(meters, month) {
  const prevMonth = propShiftMonth(month, -12);
  const rows = [];
  let matchedNow = 0, matchedPrev = 0, matchedCount = 0, skipped = 0, anyTotal = false;
  meters.forEach(meter => {
    const now = propMeterMonthBill(meter, month);
    const prev = propMeterMonthBill(meter, prevMonth);
    if (!now && !prev) return;
    const cat = propCategory(meter.category);
    const unit = propMeterUnit(meter);
    const nowUsage = now && now.usage != null && isFinite(Number(now.usage)) ? Number(now.usage) : null;
    const prevUsage = prev && prev.usage != null && isFinite(Number(prev.usage)) ? Number(prev.usage) : null;
    const nowAmount = now ? (Number(now.amount) || 0) : null;
    const prevAmount = prev ? (Number(prev.amount) || 0) : null;
    if (nowAmount != null || prevAmount != null) anyTotal = true;
    if (nowAmount != null && prevAmount != null) {
      matchedNow += nowAmount;
      matchedPrev += prevAmount;
      matchedCount++;
    } else if (nowAmount != null || prevAmount != null) {
      skipped++;
    }
    let delta = "";
    if (nowUsage != null && prevUsage != null && prevUsage > 0) {
      const d = Math.round((nowUsage / prevUsage - 1) * 100);
      const cls = d < -1 ? "down" : d > 1 ? "up" : "flat";
      delta = '<span class="prop-yoy-delta ' + cls + '">' + (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d) + '%</span>';
    }
    const usageText = nowUsage == null && prevUsage == null
      ? "нет показаний"
      : "расход " + (nowUsage == null ? "—" : propNum(nowUsage)) + " vs " + (prevUsage == null ? "—" : propNum(prevUsage)) + " " + esc(unit);
    const moneyText = nowAmount == null && prevAmount == null
      ? ""
      : " · " + (nowAmount == null ? "—" : propMoney(nowAmount)) + " vs " + (prevAmount == null ? "—" : propMoney(prevAmount));
    rows.push('<div class="prop-yoy-row">' +
      '<span class="prop-yoy-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 14) + '</span>' +
      '<div class="prop-yoy-main">' +
        '<div class="prop-yoy-top"><span class="prop-yoy-name">' + esc(propMeterName(meter)) + '</span>' + delta + '</div>' +
        '<div class="prop-yoy-sub">' + usageText + moneyText + '</div>' +
      '</div>' +
    '</div>');
  });
  let totalRow = "";
  if (matchedCount) {
    let deltaText = "";
    if (matchedPrev > 0) {
      const d = Math.round((matchedNow / matchedPrev - 1) * 100);
      deltaText = " · " + (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d) + "%";
    }
    totalRow = '<div class="prop-yoy-total"><span>Итого по счётчикам</span><span>' + propMoney(matchedNow) + " vs " + propMoney(matchedPrev) + deltaText + '</span></div>' +
      (skipped ? '<div class="prop-yoy-note">В итог вошли только счётчики с данными за оба месяца.</div>' : "");
  } else if (anyTotal) {
    totalRow = '<div class="prop-yoy-note">Для итога нужны данные за оба месяца.</div>';
  }
  return '<div class="prop-yoy">' +
    '<div class="prop-yoy-head"><span class="prop-yoy-title">Год к году</span><span class="prop-yoy-period">' + esc(propMonthShortYear(month) + " vs " + propMonthShortYear(prevMonth)) + '</span></div>' +
    (rows.length ? rows.join("") : '<div class="prop-yoy-empty">Нет данных за ' + esc(propMonthShortYear(month)) + " и " + esc(propMonthShortYear(prevMonth)) + '.</div>') +
    totalRow +
  '</div>';
}

export function propAnalyticsHtml(meters, month) {
  if (!meters.length) return "";
  return '<div class="prop-analytics">' +
    propResourceChartHtml(propChartMeter(meters), month, meters) +
    propYoyHtml(meters, month) +
  '</div>';
}

export function renderPropertyDashboard() {
  const dash = document.getElementById("property-dashboard");
  const empty = document.getElementById("property-empty");
  const addBtn = document.getElementById("property-add-btn");
  const billForm = document.getElementById("property-bill-form");
  const reqForm = document.getElementById("property-requisite-form");
  if (!dash || !empty || !addBtn || !billForm) return;

  if (state.propertyAdding || state.editingPropertyId) {
    dash.style.display = "none";
    dash.innerHTML = "";
    empty.style.display = "none";
    addBtn.style.display = "none";
    billForm.style.display = "none";
    if (reqForm) reqForm.style.display = "none";
    return;
  }

  const p = propProperty(state.selectedPropertyId);
  if (!p) {
    dash.style.display = "none";
    dash.innerHTML = "";
    empty.style.display = "block";
    addBtn.style.display = "block";
    billForm.style.display = "none";
    if (reqForm) reqForm.style.display = "none";
    return;
  }

  const stats = propMonthStats(p.id, state.propertyMonth);
  const anomalyMap = new Map(stats.anomalies.map(a => [a.bill.id, a]));
  const kind = PROPERTY_KINDS[p.kind] ? p.kind : "other";
  const anomalyCats = Array.from(new Set(stats.anomalies.map(a => propCategory(a.bill.category).label)));
  const currentMonth = propMonthKey(new Date());
  const canNext = state.propertyMonth < currentMonth;
  const traffic = stats.anomalies.length
    ? '<span class="prop-traffic warn"><i></i>Отклонения: ' + stats.anomalies.length + '</span>'
    : stats.count
      ? '<span class="prop-traffic"><i></i>В норме</span>'
      : '<span class="prop-traffic none"><i></i>Нет платежей</span>';

  const mes = propMonthLabel(state.propertyMonth).toLowerCase();
  const meters = propMeters(p.id);
  const fixedBills = stats.bills.filter(b => propBillKind(b) === "fixed");
  const meterBills = stats.bills.filter(b => propBillKind(b) === "meter");
  const shownMeterBillIds = new Set(meters.map(m => propMeterBill(m, state.propertyMonth)).filter(Boolean).map(b => b.id));
  const strayMeterBills = meterBills.filter(b => !shownMeterBillIds.has(b.id));
  const meterTotal = meterBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const fixedTotal = fixedBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const meterCards = meters.map(m => propMeterCard(m, state.propertyMonth, anomalyMap)).join("");
  const strayHtml = strayMeterBills.length
    ? '<div class="stash-sec-head"><span>Показания без счётчика</span><span>' + strayMeterBills.length + '</span></div>' +
      '<div class="prop-bills">' + strayMeterBills.map(b => propBillRow(b, anomalyMap.get(b.id))).join("") + '</div>'
    : "";
  const carry = propCarryFixedBills(p.id, state.propertyMonth);
  const carryNames = carry.bills.map(b => String(b.name || "").trim() || propCategory(b.category).label);
  const carryTitle = carryNames.length
    ? "Перенести из прошлого месяца: " + carryNames.join(", ")
    : "";
  const carryBtn = carry.bills.length
    ? '<button class="prop-carry" type="button" data-carry-fixed title="' + esc(carryTitle) + '">' +
        svgIcon("copy", 13) + '<span>Перенести из прошлого месяца: <b>' + esc(carryNames.join(", ")) + '</b></span>' +
      '</button>'
    : "";
  const fixedHtml = fixedBills.length
    ? fixedBills.map(b => propBillRow(b, anomalyMap.get(b.id))).join("")
    : '<div class="prop-bills-empty">Фиксированных платежей за ' + mes + ' пока нет.' + (carry.bills.length ? "" : " Добавьте интернет, домофон, капремонт…") + '</div>';
  const unpaidCount = stats.count - stats.paidCount;
  const unpaidTotal = Math.max(0, stats.total - stats.paidTotal);
  const requisites = propRequisites(p.id);
  const reqHtml = requisites.length
    ? requisites.map(propRequisiteCard).join("")
    : '<div class="prop-sec-empty">Пока нет реквизитов. Добавьте услугу — лицевой счёт, номер ЕРИП и путь в дереве будут под рукой.</div>';

  const histMonths = [];
  for (let i = 5; i >= 0; i--) histMonths.push(propShiftMonth(state.propertyMonth, -i));
  const histStats = histMonths.map(k => ({ key: k, ...propMonthStats(p.id, k) }));
  const histMax = Math.max(1, ...histStats.map(s => s.total));
  const histSum = histStats.reduce((sum, s) => sum + s.total, 0);
  const bars = histStats.map(s => {
    const height = s.total ? Math.max(5, Math.round(s.total / histMax * 100)) : 0;
    const paidPct = s.total ? Math.round(s.paidTotal / s.total * 100) : 0;
    return '<button class="prop-hist' + (s.key === state.propertyMonth ? " active" : "") + '" type="button" data-hist-month="' + s.key + '" title="' + propMonthLabel(s.key) + ' — ' + fmtShort(s.total) + '" aria-label="' + propMonthLabel(s.key) + ', оплачено ' + fmtShort(s.paidTotal) + ' из ' + fmtShort(s.total) + '">' +
      '<span class="prop-hist-track"><span class="prop-hist-total" style="height:' + height + '%"><span class="prop-hist-paid" style="height:' + paidPct + '%"></span></span></span>' +
      '<span class="prop-hist-label">' + propMonthShort(s.key) + '</span>' +
    '</button>';
  }).join("");

  dash.style.display = "block";
  empty.style.display = "none";
  addBtn.style.display = "block";
  billForm.style.display = state.propertyBillFormOpen ? "block" : "none";
  if (reqForm) reqForm.style.display = state.propertyRequisiteFormOpen ? "block" : "none";

  dash.innerHTML =
    '<div class="prop-hero prop-kind-' + kind + '">' +
      '<div class="prop-hero-top">' +
        '<span class="prop-hero-ico">' + svgIcon(PROPERTY_KINDS[kind].icon, 20) + '</span>' +
        '<div class="prop-hero-info">' +
          '<div class="prop-hero-name">' + esc(p.name || "Объект") + '</div>' +
          '<div class="prop-hero-addr">' + esc(p.address || "Адрес не указан") + '</div>' +
        '</div>' +
        '<div class="prop-hero-actions">' +
          '<button class="prop-hero-act" type="button" data-prop-edit title="Изменить объект" aria-label="Изменить объект">' + svgIcon("pencil", 14) + '</button>' +
          '<button class="prop-hero-act" type="button" data-prop-del title="Удалить объект" aria-label="Удалить объект">' + svgIcon("trash-2", 14) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="prop-hero-meta">' +
        '<span class="prop-pill">' + svgIcon(PROPERTY_KINDS[kind].icon, 12) + esc(PROPERTY_KINDS[kind].label) + '</span>' +
        (p.account ? '<span class="prop-pill">ЛС ' + esc(p.account) + '</span>' : "") +
        traffic +
      '</div>' +
    '</div>' +
    '<div class="prop-month">' +
      '<button class="prop-month-btn" type="button" data-month-prev aria-label="Предыдущий месяц">' + svgIcon("chevron-left", 16) + '</button>' +
      '<div><div class="prop-month-label">' + propMonthLabel(state.propertyMonth) + '</div><div class="prop-month-sub">' +
        (state.propertyMonth === currentMonth
          ? "текущий месяц"
          : 'история платежей · <button class="prop-month-now" type="button" data-month-now>к текущему</button>') +
      '</div></div>' +
      '<button class="prop-month-btn" type="button" data-month-next aria-label="Следующий месяц"' + (canNext ? "" : " disabled") + '>' + svgIcon("chevron-right", 16) + '</button>' +
    '</div>' +
    (stats.count
      ? '<div class="prop-progress">' +
          '<div class="prop-progress-head"><span>Оплачено ' + stats.paidCount + ' из ' + stats.count + ' ' + propBillWord(stats.count) + '</span><b>' + stats.pct + '%</b></div>' +
          '<div class="prop-progress-bar"><div class="prop-progress-fill" style="width:' + stats.pct + '%"></div></div>' +
          '<div class="prop-progress-sub"><span>на сумму <b>' + fmtShort(stats.paidTotal) + '</b></span><span>из ' + fmtShort(stats.total) + '</span></div>' +
          (unpaidCount
            ? '<div class="prop-progress-foot"><span>Осталось оплатить <b>' + fmtShort(unpaidTotal) + '</b></span>' +
                '<button class="prop-payall" type="button" data-bill-payall>' + svgIcon("check", 12) + 'Отметить все оплаченными</button></div>'
            : "") +
        '</div>'
      : "") +
    (stats.anomalies.length
      ? '<div class="prop-alert"><span class="prop-alert-ico">' + svgIcon("zap", 16) + '</span><div><b>Светофор аномалий.</b> ' + esc(anomalyCats.map((name, i) => i ? name.toLowerCase() : name).join(", ")) + ' — рост на ' + Math.round(PROPERTY_ANOMALY_THRESHOLD * 100) + '% и больше к прошлому месяцу или к тому же месяцу год назад. Проверьте показания и тарифы.</div></div>'
      : "") +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Счётчики</span>' +
      (meterTotal ? '<span class="prop-sec-sum">' + fmtShort(meterTotal) + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-meter-add>' + svgIcon("plus", 13) + 'Счётчик</button></div>' +
    '<div class="meter-list">' + (meterCards || '<div class="prop-sec-empty">Пока нет счётчиков. Добавьте воду, свет или газ — расход и сумма посчитаются по тарифу.</div>') + '</div>' +
    strayHtml +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Фиксированные платежи</span>' +
      (fixedTotal ? '<span class="prop-sec-sum">' + fmtShort(fixedTotal) + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-bill-add>' + svgIcon("plus", 13) + 'Платёж</button></div>' +
    '<div class="prop-bills">' + fixedHtml + carryBtn + '</div>' +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Реквизиты и ЕРИП</span>' +
      (requisites.length ? '<span class="prop-sec-sum">' + requisites.length + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-req-add>' + svgIcon("plus", 13) + 'Услуга</button></div>' +
    '<div class="req-list">' + reqHtml + '</div>' +
    '<div class="prop-history">' +
      '<div class="prop-history-head"><span>История за 6 месяцев</span><span class="prop-history-sum">начислено ' + fmtShort(histSum) + '</span></div>' +
      '<div class="prop-history-bars">' + bars + '</div>' +
    '</div>' +
    (meters.length
      ? '<div class="prop-sec-head"><span class="prop-sec-title-wrap"><span class="prop-sec-title">Аналитика</span></span></div>' +
        propAnalyticsHtml(meters, state.propertyMonth)
      : "");

  const editBtn = dash.querySelector("[data-prop-edit]");
  if (editBtn) editBtn.onclick = () => startEditProperty(p);
  const delBtn = dash.querySelector("[data-prop-del]");
  if (delBtn) delBtn.onclick = () => removeProperty(p);
  const prev = dash.querySelector("[data-month-prev]");
  if (prev) prev.onclick = () => { state.propertyMonth = propShiftMonth(state.propertyMonth, -1); closePropertyBillForm(); renderProperties(); };
  const next = dash.querySelector("[data-month-next]");
  if (next) next.onclick = () => { state.propertyMonth = propShiftMonth(state.propertyMonth, 1); closePropertyBillForm(); renderProperties(); };
  const nowBtn = dash.querySelector("[data-month-now]");
  if (nowBtn) nowBtn.onclick = () => { state.propertyMonth = propMonthKey(new Date()); closePropertyBillForm(); renderProperties(); };
  const payAllBtn = dash.querySelector("[data-bill-payall]");
  if (payAllBtn) payAllBtn.onclick = () => markAllPropertyBillsPaid(p.id, state.propertyMonth);
  const carryBtnEl = dash.querySelector("[data-carry-fixed]");
  if (carryBtnEl) carryBtnEl.onclick = () => carryFixedBillsFromPrev(p.id, state.propertyMonth);
  dash.querySelectorAll("[data-hist-month]").forEach(btn => {
    btn.onclick = () => { state.propertyMonth = btn.dataset.histMonth; closePropertyBillForm(); renderProperties(); };
  });
  dash.querySelectorAll("[data-chart-meter]").forEach(btn => {
    btn.onclick = () => { state.propertyChartMeterId = btn.dataset.chartMeter; renderProperties(); };
  });
  const meterAdd = dash.querySelector("[data-meter-add]");
  if (meterAdd) meterAdd.onclick = startAddMeter;
  const billAdd = dash.querySelector("[data-bill-add]");
  if (billAdd) billAdd.onclick = () => openPropertyBillForm(null);
  const reqAdd = dash.querySelector("[data-req-add]");
  if (reqAdd) reqAdd.onclick = startAddRequisite;
  meters.forEach(meter => {
    const card = dash.querySelector('[data-meter-id="' + meter.id + '"]');
    if (!card) return;
    const bill = propMeterBill(meter, state.propertyMonth);
    const readBtn = card.querySelector("[data-meter-read]");
    const editMeterBtn = card.querySelector("[data-meter-edit]");
    const photoBtn = card.querySelector("[data-meter-photo]");
    const paidMeterBtn = card.querySelector("[data-meter-paid]");
    if (readBtn) readBtn.onclick = () => openMeterReading(meter.id);
    if (editMeterBtn) editMeterBtn.onclick = () => startEditMeter(meter);
    if (photoBtn) photoBtn.onclick = () => { if (bill && bill.photo) openPhoto(bill.photo); };
    if (paidMeterBtn && bill) paidMeterBtn.onclick = () => togglePropertyBillPaid(bill);
  });
  stats.bills.forEach(bill => {
    const row = dash.querySelector('[data-bill-id="' + bill.id + '"]');
    if (!row) return;
    const paidBtn = row.querySelector("[data-bill-paid]");
    const editBillBtn = row.querySelector("[data-bill-edit]");
    const delBillBtn = row.querySelector("[data-bill-del]");
    const photoBtn = row.querySelector("[data-bill-photo]");
    if (paidBtn) paidBtn.onclick = () => togglePropertyBillPaid(bill);
    if (editBillBtn) editBillBtn.onclick = () => openPropertyBillForm(bill);
    if (delBillBtn) delBillBtn.onclick = () => removePropertyBill(bill);
    if (photoBtn) photoBtn.onclick = () => { if (bill.photo) openPhoto(bill.photo); };
  });
  requisites.forEach(req => {
    const card = dash.querySelector('[data-req-id="' + req.id + '"]');
    if (!card) return;
    const editBtn = card.querySelector("[data-req-edit]");
    const delBtn = card.querySelector("[data-req-del]");
    if (editBtn) editBtn.onclick = () => startEditRequisite(req);
    if (delBtn) delBtn.onclick = () => removePropertyRequisite(req);
  });
  dash.querySelectorAll("[data-req-copy]").forEach(btn => {
    btn.onclick = async () => {
      const req = propRequisite(btn.dataset.reqId);
      if (!req) return;
      const value = btn.dataset.reqCopy === "account" ? req.account : req.erip;
      const text = String(value || "").trim();
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (!ok) {
        alert("Не удалось скопировать. Выделите номер вручную.");
        return;
      }
      const original = btn.innerHTML;
      btn.classList.add("copied");
      btn.innerHTML = svgIcon("check", 12) + (btn.dataset.reqCopy === "account" ? "<span>Скопировано</span>" : "");
      setTimeout(() => {
        btn.classList.remove("copied");
        btn.innerHTML = original;
      }, 1400);
    };
  });
}
