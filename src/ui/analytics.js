/**
 * MyCashᵖʳᵒ: ui/analytics.
 */
import { state } from "../state/store.js";
import { esc, fmtShort } from "../utils/format.js";
import { resolveIconName, svgIcon } from "../utils/icons.js";

export const ANA_PERIODS = {
  week: { days: 7, label: "7 дней" },
  month: { days: 30, label: "30 дней" },
  year: { days: 365, label: "12 месяцев" },
  all: { days: 0, label: "всё время" }
};

export function opWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "операция";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "операции";
  return "операций";
}

let anaAnimToken = 0;

export function animateAnaTotal(target) {
  const el = document.getElementById("ana-total");
  if (!el) return;
  const token = ++anaAnimToken;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = fmtShort(target);
    return;
  }
  const start = performance.now(), dur = 750;
  const step = now => {
    if (token !== anaAnimToken) return;
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtShort(target * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function renderAnalytics() {
  const donut = document.getElementById("ana-donut");
  if (!donut) return;

  const cfg = ANA_PERIODS[state.anaPeriod] || ANA_PERIODS.month;
  const DAY = 86400000;
  const now = Date.now();
  const start = cfg.days ? now - cfg.days * DAY : 0;
  const docs = state.allDocs.filter(d =>
    d.type === "expense" &&
    (state.anaAccount === "all" || (d.account || "card") === state.anaAccount) &&
    (!start || (d.createdAt || 0) >= start)
  );

  const groups = {};
  let total = 0, biggest = 0, earliest = now;
  docs.forEach(d => {
    const amount = Number(d.amount) || 0;
    total += amount;
    if (amount > biggest) biggest = amount;
    if (d.createdAt && d.createdAt < earliest) earliest = d.createdAt;
    const key = d.categoryId || d.category || "other";
    if (!groups[key]) groups[key] = {
      name: d.category || "Другое",
      amount: 0,
      color: d.categoryColor || "#64748b",
      icon: resolveIconName(d.categoryIcon)
    };
    groups[key].amount += amount;
  });

  let rows = Object.values(groups).sort((a, b) => b.amount - a.amount);
  if (rows.length > 8) {
    const rest = rows.slice(7);
    rows = rows.slice(0, 7);
    rows.push({
      name: "Остальные",
      amount: rest.reduce((s, r) => s + r.amount, 0),
      color: "#94a3b8",
      icon: "package"
    });
  }

  document.getElementById("ana-count").textContent = docs.length + " " + opWord(docs.length);
  donut.parentElement.classList.toggle("is-empty", !docs.length);
  animateAnaTotal(total);

  const C = 2 * Math.PI * 80;
  let posFrac = 0;
  let segs = '<circle class="ana-ring-bg" cx="100" cy="100" r="80"></circle>';
  rows.forEach((r, i) => {
    const share = total ? r.amount / total : 0;
    const rawLen = share * C;
    const gap = rows.length > 1 ? Math.min(2.5, rawLen * 0.3) : 0;
    const draw = Math.max(0.5, rawLen - gap);
    const angle = posFrac * 360;
    posFrac += share;
    segs += '<circle class="ana-seg" cx="100" cy="100" r="80" stroke="' + esc(r.color) +
      '" stroke-dasharray="' + draw + " " + (C - draw) + '" transform="rotate(' + angle + ' 100 100)"' +
      ' style="--len:' + draw + ';--delay:' + (i * 0.08) + 's"></circle>';
  });
  donut.innerHTML = segs;

  const bars = document.getElementById("ana-bars");
  const empty = document.getElementById("ana-empty");
  bars.innerHTML = "";
  bars.style.display = docs.length ? "flex" : "none";
  empty.style.display = docs.length ? "none" : "block";
  rows.forEach((r, i) => {
    const pct = total ? Math.round((r.amount / total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "ana-bar-row";
    row.innerHTML = "<div class='ana-bar-top'><div class='ana-bar-name'>" +
      "<span class='cat-ico sm' style='background:" + esc(r.color) + "22;color:" + esc(r.color) + "'>" + svgIcon(r.icon, 15) + "</span>" +
      "<span class='ana-bar-label'>" + esc(r.name) + "</span></div>" +
      "<span class='ana-bar-val'>" + fmtShort(r.amount) + "<b>" + pct + "%</b></span></div>" +
      "<div class='ana-bar-track'><div class='ana-bar-fill' style='--c:" + esc(r.color) + ";--w:" + pct + "%;--delay:" + (i * 0.07) + "s'></div></div>";
    bars.appendChild(row);
  });

  const days = cfg.days || Math.max(1, Math.ceil((now - earliest) / DAY) + 1);
  const topEl = document.getElementById("ana-top");
  topEl.textContent = rows.length ? rows[0].name : "—";
  topEl.title = rows.length ? rows[0].name : "";
  document.getElementById("ana-avg").textContent = docs.length ? fmtShort(total / days) : "—";
  document.getElementById("ana-big").textContent = docs.length ? fmtShort(biggest) : "—";
  const catCount = Object.keys(groups).length;
  document.getElementById("ana-hint").textContent =
    (catCount ? catCount + " кат." : "нет трат") + " · " + cfg.label;
}

export function syncAnaUI() {
  document.querySelectorAll("#ana-period .tab").forEach(t => t.classList.toggle("active", t.dataset.anaPeriod === state.anaPeriod));
  document.querySelectorAll("#ana-accounts .ana-chip").forEach(b => b.classList.toggle("sel", b.dataset.anaAcc === state.anaAccount));
}

export function openAnalytics() {
  state.anaAccount = state.currentTab === "all" ? "all" : state.currentTab;
  syncAnaUI();
  ["app-view", "profile-view", "ops-view", "calendar-view", "updates-view", "events-view", "payments-view"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
  document.getElementById("analytics-view").style.display = "block";
  renderAnalytics();
  window.scrollTo(0, 0);
}

document.getElementById("open-analytics").onclick = openAnalytics;

document.getElementById("ana-back").onclick = () => {
  document.getElementById("analytics-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
  window.scrollTo(0, 0);
};

document.querySelectorAll("#ana-period .tab").forEach(tab => {
  tab.onclick = () => {
    state.anaPeriod = tab.dataset.anaPeriod;
    syncAnaUI();
    renderAnalytics();
  };
});

document.querySelectorAll("#ana-accounts .ana-chip").forEach(chip => {
  chip.onclick = () => {
    state.anaAccount = chip.dataset.anaAcc;
    syncAnaUI();
    renderAnalytics();
  };
});
