/**
 * MyCashᵖʳᵒ: ui/home.
 */
import { publishBalance, publishRecentOps } from "../services/profile.js";
import { state } from "../state/store.js";
import { renderAnalytics } from "./analytics.js";
import { renderProfileStats } from "./profileStats.js";
import { renderAchievements } from "./achievements.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";
import { renderPetSpend } from "./pets.js";
import { opRow } from "./updateVotes.js";
import { fmt, fmtCompact, HIDE_MASK } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { codeOf } from "./rates.js";

const EXTRA_CURS = { USD: "$", EUR: "€" };
const EXTRA_TITLES = { USD: "Отдельный счёт в долларах", EUR: "Отдельный счёт в евро" };

function fmtExtraValue(v) {
  const abs = Math.abs(v);
  if (abs >= 1e6) return (v / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " млн";
  if (abs >= 1e5) return Math.round(v).toLocaleString("ru-RU");
  return v.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderBalanceExtras(extras) {
  const base = codeOf(state.currency) || "RUB";
  const codes = Object.keys(EXTRA_CURS).filter(code => code !== base);
  Object.entries(extras).forEach(([acc, vals]) => {
    const el = document.getElementById(acc + "-extra");
    if (!el) return;
    el.innerHTML = codes.map(code => {
      const val = state.amountsHidden ? HIDE_MASK : fmtExtraValue(vals[code] || 0);
      return `<span class="bal-cur" title="${EXTRA_TITLES[code]}"><span class="bal-cur-sym">${EXTRA_CURS[code]}</span><span class="bal-cur-val">${val}</span></span>`;
    }).join("");
  });
}

function syncAndroidWidget(balance, todayExpense) {
  const bridge = window.MyCashWidget;
  if (!bridge || typeof bridge.updateWidget !== "function") return;
  try {
    bridge.updateWidget(
      String(balance),
      String(todayExpense),
      String(state.currency || "₽"),
      !!state.amountsHidden
    );
  } catch (_) {}
}

export function render() {
  const totals = { card: { inc: 0, exp: 0 }, cash: { inc: 0, exp: 0 }, savings: { inc: 0, exp: 0 } };
  const baseCode = codeOf(state.currency) || "RUB";
  const extras = { card: { USD: 0, EUR: 0 }, cash: { USD: 0, EUR: 0 }, savings: { USD: 0, EUR: 0 } };
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  let todayExpense = 0;
  state.allDocs.forEach(d => {
    const cur = d.currency || state.currency;
    const code = codeOf(cur);
    const isBase = code ? code === baseCode : cur === state.currency;
    if (isBase) {
      const acc = totals[d.account] ? d.account : "card";
      if (d.type === "income") totals[acc].inc += d.amount; else totals[acc].exp += d.amount;
      if (d.type === "expense") {
        const t = new Date(d.createdAt).getTime();
        if (!Number.isNaN(t) && t >= dayStart.getTime()) todayExpense += Number(d.amount) || 0;
      }
      return;
    }
    // доллары и евро — отдельные счета, не конвертация
    if (code && EXTRA_CURS[code]) {
      const acc = extras[d.account] ? d.account : "card";
      extras[acc][code] += d.type === "income" ? d.amount : -d.amount;
    }
  });
  const balanceOf = a => totals[a].inc - totals[a].exp;
  const cBal = balanceOf("card"), mBal = balanceOf("cash"), sBal = balanceOf("savings");
  syncAndroidWidget(cBal + mBal + sBal, todayExpense);
  document.getElementById("card-bal").textContent = fmtCompact(cBal);
  document.getElementById("cash-bal").textContent = fmtCompact(mBal);
  document.getElementById("savings-bal").textContent = fmtCompact(sBal);
  ["card", "cash", "savings"].forEach(acc => {
    document.getElementById(acc + "-inc").textContent = (totals[acc].inc > 0 ? "+" : "") + fmtCompact(totals[acc].inc);
    document.getElementById(acc + "-exp").textContent = (totals[acc].exp > 0 ? "−" : "") + fmtCompact(totals[acc].exp);
  });

  const setUI = (title, bal, inc, exp) => {
    const balIcon = { all: "landmark", card: "credit-card", cash: "banknote", savings: "piggy-bank" }[state.currentTab] || "landmark";
    document.getElementById("bal-icon").innerHTML = svgIcon(balIcon, 15);
    document.getElementById("bal-title-text").textContent = title;
    document.getElementById("main-balance").textContent = fmtCompact(bal);
    document.getElementById("total-inc").textContent = fmtCompact(inc);
    document.getElementById("total-exp").textContent = fmtCompact(exp);
    const bc = document.getElementById("balance-card");
    if (bc) {
      if (state.currentTab === "all") bc.removeAttribute("data-acc");
      else bc.setAttribute("data-acc", state.currentTab);
    }
  };

  if (state.currentTab === "all") setUI("Общий баланс", cBal + mBal + sBal, totals.card.inc + totals.cash.inc + totals.savings.inc, totals.card.exp + totals.cash.exp + totals.savings.exp);
  else if (state.currentTab === "card") setUI("Баланс карты", cBal, totals.card.inc, totals.card.exp);
  else if (state.currentTab === "cash") setUI("Баланс наличных", mBal, totals.cash.inc, totals.cash.exp);
  else setUI("Баланс копилки", sBal, totals.savings.inc, totals.savings.exp);

  renderBalanceExtras(extras);
  renderRecent();
  renderList();
  renderProfileStats();
  renderAchievements();
  renderPetSpend();
  if (document.getElementById("analytics-view").style.display !== "none") renderAnalytics();
  if (document.getElementById("calendar-view").style.display !== "none") renderHeatmap();
  refreshEventsCalendar();
  publishBalance();
  publishRecentOps();
}

export function renderHeatmap() {
  const grid = document.getElementById("heatmap");
  const monthsEl = document.getElementById("cal-months");
  if (!grid || !monthsEl) return;
  const DAY = 86400000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = (today.getDay() + 6) % 7;
  const start = new Date(today.getTime() - (dow + 52 * 7) * DAY);
  const totalDays = Math.round((today - start) / DAY) + 1;

  const sums = {};
  state.allDocs.forEach(d => {
    if (d.type !== "expense") return;
    const dt = new Date(d.createdAt);
    const key = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate();
    sums[key] = (sums[key] || 0) + d.amount;
  });

  let total = 0, noSpend = 0, max = 0;
  const cells = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(start.getTime() + i * DAY);
    const key = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate();
    const val = sums[key] || 0;
    total += val;
    if (!val) noSpend++;
    if (val > max) max = val;
    cells.push([dt, val]);
  }

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  cells.forEach(([dt, val]) => {
    const cell = document.createElement("i");
    const lvl = val > 0 ? Math.max(1, Math.min(4, Math.ceil((val / (max || 1)) * 4))) : 0;
    cell.className = "heatmap-cell lvl" + lvl;
    cell.title = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) +
      " — " + (val > 0 ? fmt(val) : "нет трат");
    frag.appendChild(cell);
  });
  grid.appendChild(frag);

  monthsEl.innerHTML = "";
  const monthNames = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  let cur = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cur <= today) {
    const week = Math.max(0, Math.floor(Math.round((cur - start) / DAY) / 7));
    const label = document.createElement("span");
    label.textContent = monthNames[cur.getMonth()];
    label.style.left = (week * 15) + "px";
    monthsEl.appendChild(label);
    cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
  }

  document.getElementById("cal-total").textContent = fmtCompact(total);
  document.getElementById("cal-avg").textContent = fmtCompact(total / totalDays);
  document.getElementById("cal-nospend").textContent = noSpend;

  requestAnimationFrame(() => {
    const sc = document.getElementById("heatmap-scroll");
    sc.scrollLeft = sc.scrollWidth;
  });
}

export function renderList() {
  const filtered = state.allDocs.filter(d => (state.opsFilter === "all" || (d.account || "card") === state.opsFilter) && (state.opsType === "all" || d.type === state.opsType));
  let inc = 0, exp = 0;
  filtered.forEach(d => { if (d.type === "income") inc += d.amount; else exp += d.amount; });
  document.getElementById("ops-inc").textContent = fmt(inc);
  document.getElementById("ops-exp").textContent = fmt(exp);

  const listEl = document.getElementById("list");
  listEl.innerHTML = filtered.length ? "" : "<div style='color:#9ca3af;text-align:center;'>Операций пока нет</div>";
  filtered.forEach(d => listEl.appendChild(opRow(d, true)));
}

// Обновились имена участников синхронизации — перерисовать список операций.
window.addEventListener("syncmemberschange", () => { if (state.currentUser) render(); });

export function renderRecent() {
  const el = document.getElementById("recent-list");
  if (!el) return;
  const latest = state.allDocs.slice(0, 5);
  el.innerHTML = latest.length ? "" : "<div class='recent-empty'>Операций пока нет</div>";
  latest.forEach(d => el.appendChild(opRow(d, false)));
}
