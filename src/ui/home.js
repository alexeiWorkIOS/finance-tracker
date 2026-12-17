/**
 * MyCash: ui/home.
 */
import { publishBalance } from "../services/profile.js";
import { state } from "../state/store.js";
import { renderAnalytics } from "./analytics.js";
import { renderProfileStats } from "./profileStats.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";
import { opRow } from "./updateVotes.js";
import { fmt, fmtCompact } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { convertAmount, codeOf } from "./rates.js";
import { syncBalDots, updateBalNav } from "./transactions.js";

const CUR_META = {
  USD: { symbol: "$", name: "Доллар", icon: "dollar-sign" },
  EUR: { symbol: "€", name: "Евро", icon: "euro" },
  BYN: { symbol: "BYN", name: "Бел. рубль", icon: "coins" },
  RUB: { symbol: "₽", name: "Рубль", icon: "coins" }
};

export function syncCurrencyCards(totalBalance) {
  const track = document.getElementById("bal-track");
  if (!track) return;
  // remove existing currency cards
  track.querySelectorAll(".bal-card[data-acc^='cur-']").forEach(c => c.remove());
  if (!state.multiCurrency) {
    syncBalDots();
    updateBalNav();
    return;
  }
  const codes = (state.currencyAccounts || []).filter(c => c && c !== codeOf(state.currency));
  codes.forEach(code => {
    const meta = CUR_META[code] || { symbol: code, name: code, icon: "coins" };
    const val = convertAmount(totalBalance, state.currency, code);
    const card = document.createElement("div");
    card.className = "bal-card";
    card.dataset.acc = "cur-" + code;
    card.innerHTML = `
      <svg class="bal-art" viewBox="0 0 80 54" aria-hidden="true"><rect x="5" y="7" width="64" height="40" rx="7" fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.92)" stroke-width="2.5"/></svg>
      <div>
        <div class="bal-card-name"><span class="ico-wrap" data-icon="${meta.icon}" data-icon-size="15"></span>${meta.name}</div>
        <div class="bal-card-sum" id="cur-${code}-bal">${val == null ? "—" : fmtCompact(val) + " " + meta.symbol}</div>
        <div class="bal-flow"><span>конвертация</span><span></span></div>
      </div>`;
    track.appendChild(card);
  });
  syncBalDots();
  updateBalNav();
}

export function render() {
  const totals = { card: { inc: 0, exp: 0 }, cash: { inc: 0, exp: 0 }, savings: { inc: 0, exp: 0 } };
  state.allDocs.forEach(d => {
    const acc = totals[d.account] ? d.account : "card";
    const amt = convertAmount(d.amount, d.currency || state.currency, state.currency);
    const v = (amt == null) ? d.amount : amt;
    if (d.type === "income") totals[acc].inc += v; else totals[acc].exp += v;
  });
  const balanceOf = a => totals[a].inc - totals[a].exp;
  const cBal = balanceOf("card"), mBal = balanceOf("cash"), sBal = balanceOf("savings");
  document.getElementById("card-bal").textContent = fmtCompact(cBal);
  document.getElementById("cash-bal").textContent = fmtCompact(mBal);
  document.getElementById("savings-bal").textContent = fmtCompact(sBal);
  const extraLine = (bal) => {
    if (!state.multiCurrency) return "";
    const codes = (state.currencyAccounts || []).filter(c => c && c !== codeOf(state.currency));
    return codes.map(code => {
      const meta = CUR_META[code] || { symbol: code };
      const v = convertAmount(bal, state.currency, code);
      return v == null ? "" : "≈ " + fmtCompact(v) + " " + meta.symbol;
    }).filter(Boolean).join(" · ");
  };
  const ce = document.getElementById("card-extra"); if (ce) ce.textContent = extraLine(cBal);
  const me = document.getElementById("cash-extra"); if (me) me.textContent = extraLine(mBal);
  const se = document.getElementById("savings-extra"); if (se) se.textContent = extraLine(sBal);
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

  syncCurrencyCards(cBal + mBal + sBal);
  renderRecent();
  renderList();
  renderProfileStats();
  if (document.getElementById("analytics-view").style.display !== "none") renderAnalytics();
  if (document.getElementById("calendar-view").style.display !== "none") renderHeatmap();
  refreshEventsCalendar();
  publishBalance();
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

export function renderRecent() {
  const el = document.getElementById("recent-list");
  if (!el) return;
  const latest = state.allDocs.slice(0, 5);
  el.innerHTML = latest.length ? "" : "<div class='recent-empty'>Операций пока нет</div>";
  latest.forEach(d => el.appendChild(opRow(d, false)));
}
