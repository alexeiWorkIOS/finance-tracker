/**
 * MyCashᵖʳᵒ: ui/admin.
 */
import { ADMIN_PUBLIC_ID } from "../config/appEnv.js";
import { collection, db, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query } from "../config/firebase.js";
import { makeUserId } from "../services/data.js";
import { state } from "../state/store.js";
import { updateSuggestionBadges } from "./suggestions.js";
import { esc, fmtCompact } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { avatarSvg, isAvatarValue } from "./avatar.js";
import { BAN_REASONS, BAN_TERMS, banEmail, banReasonText, banUntilText, emailKey, grantPremium, GIFT_DAYS, isBanActive, unbanEmail } from "../services/bans.js";

/* Баны, подарки Премиума и открытая панель действий в админке. */
let adminBans = {};
let adminGifts = {};
let adminPanel = { uid: null, mode: null, error: "", message: "" };
let adminBanInput = "";
let adminBanReason = "";
let adminBanDays = 7;
let adminLogs = [];
let adminSearch = "";
let adminRulesChecked = false;
let adminRulesRunning = false;
let adminRulesFailed = 0;
const ADMIN_BAN_SVG = "<svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' aria-hidden='true'><circle cx='12' cy='12' r='10'/><path d='m4.9 4.9 14.2 14.2'/></svg>";

function adminSetText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function updateAdminRulesUi() {
  const total = RULES_CHECKS.length;
  const quick = document.getElementById("admin-quick-rules-count");
  const summary = document.getElementById("admin-check-summary");
  const main = document.getElementById("admin-check-toggle");
  if (adminRulesRunning) {
    if (quick) quick.textContent = "…";
    if (summary) summary.textContent = "проверяем…";
    if (main) main.classList.remove("failed");
    return;
  }
  if (!adminRulesChecked) {
    if (quick) quick.textContent = String(total);
    if (summary) summary.textContent = "не проверялись";
    if (main) main.classList.remove("failed");
    return;
  }
  if (adminRulesFailed) {
    if (quick) quick.textContent = Math.max(0, total - adminRulesFailed) + "/" + total;
    if (summary) summary.textContent = "есть ошибки";
    if (main) main.classList.add("failed");
    return;
  }
  if (quick) quick.textContent = total + "/" + total;
  if (summary) summary.textContent = total + " из " + total;
  if (main) main.classList.remove("failed");
}

function setAdminCheckOpen(open, scrollTarget) {
  const box = document.getElementById("admin-check");
  if (!box) return;
  box.hidden = !open;
  const moreBtn = document.getElementById("admin-more-btn");
  if (moreBtn) moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
  const toggleBtn = document.getElementById("admin-check-toggle");
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  if (open && scrollTarget) {
    const target = scrollTarget === "log" ? box.querySelector(".admin-log") : box;
    if (target && target.scrollIntoView) target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

function scrollAdminItemIntoView(uid) {
  if (!uid) return;
  requestAnimationFrame(() => {
    const safe = window.CSS && CSS.escape ? CSS.escape(uid) : String(uid).replace(/["\\]/g, "\\$&");
    const el = document.querySelector("#admin-users-list [data-admin-uid=\"" + safe + "\"]");
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

function adminMatchesSearch(u, q) {
  if (!q) return true;
  const parts = [u.name, u.publicId, u.email];
  adminPeerAccounts(u).forEach(p => parts.push(p.name, p.publicId));
  return parts.join(" ").toLowerCase().includes(q);
}

function adminShownUsers() {
  const now = Date.now();
  const tab = state.adminTab === "inactive" ? "inactive" : "active";
  const q = adminSearch.trim().toLowerCase();
  return state.adminProfiles
    .slice()
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .filter(u => isActiveUser(u, now) === (tab === "active"))
    .filter(u => adminMatchesSearch(u, q));
}

function toggleAdminUserOps(u) {
  state.adminOpenUser = u.id;
  state.adminOpsUser = state.adminOpsUser === u.id ? null : u.id;
  renderAdmin();
  if (state.adminOpsUser) scrollAdminItemIntoView(u.id);
}

function toggleAdminUserPanel(u, email, mode) {
  const same = adminPanel.uid === u.id && adminPanel.mode === mode;
  state.adminOpenUser = u.id;
  if (same) {
    adminPanel = { uid: null, mode: null, error: "", message: "" };
    renderAdmin();
    return;
  }
  state.adminOpsUser = null;
  adminPanel = { uid: u.id, mode, error: "", message: "" };
  adminBanInput = email;
  if (mode === "ban") {
    adminBanReason = "";
    adminBanDays = 7;
  }
  renderAdmin();
  scrollAdminItemIntoView(u.id);
  if (mode === "ban") {
    setTimeout(() => {
      const banInput = document.querySelector("#admin-users-list .admin-ban-input");
      if (banInput) { banInput.focus(); banInput.select(); }
    }, 0);
  }
}

function dayWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "день";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "дня";
  return "дней";
}

function adminGiftText(ts) {
  return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

export function isAdminUser() {
  return !!state.currentUser && makeUserId(state.currentUser.uid) === ADMIN_PUBLIC_ID;
}

export function updateAdminUI() {
  const shield = document.getElementById("admin-shield-btn");
  if (shield) shield.style.display = isAdminUser() ? "flex" : "none";
  updateSuggestionBadges();
}

export function userWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "пользователь";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "пользователя";
  return "пользователей";
}

export function formatDuration(ms) {
  const totalMin = Math.floor((Number(ms) || 0) / 60000);
  if (totalMin < 1) return "0 мин";
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (h && m) return h + " ч " + m + " мин";
  if (h) return h + " ч";
  return m + " мин";
}

export function presenceText(lastSeen) {
  if (!lastSeen) return "не заходил";
  const diff = Date.now() - lastSeen;
  if (diff < 90000) return "онлайн";
  if (diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + " мин назад";
  if (diff < 86400000) return Math.round(diff / 3600000) + " ч назад";
  return new Date(lastSeen).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

export function activityPercent(u, now) {
  now = now || Date.now();
  const minutes = (Number(u && u.totalTime) || 0) / 60000;
  if (minutes <= 0) return 0;
  const timePct = Math.min(100, (minutes / 120) * 100);
  const last = Number(u && u.lastSeen) || 0;
  let factor = 0.25;
  if (last) {
    const days = Math.max(0, now - last) / 86400000;
    if (days <= 1) factor = 1;
    else if (days <= 7) factor = 0.8;
    else if (days <= 30) factor = 0.55;
    else factor = 0.3;
  }
  return Math.max(0, Math.round(Math.min(100, timePct * factor)));
}

export function activityLevel(pct) {
  if (pct <= 20) return "low";
  if (pct <= 40) return "mid";
  if (pct <= 60) return "warn";
  return "high";
}

export function loadAdminSpaces(users) {
  const codes = [...new Set(users
    .map(u => String(u.syncCode || "").trim().toUpperCase())
    .filter(c => /^[A-Z0-9]{6}$/.test(c)))];
  const missing = codes.filter(code => !(code in state.adminSpaces));
  if (!missing.length) return;
  missing.forEach(code => { state.adminSpaces[code] = null; });
  Promise.all(missing.map(async code => {
    try {
      const snap = await getDoc(doc(db, "spaces", code));
      state.adminSpaces[code] = snap.exists() ? { id: code, ...snap.data() } : false;
    } catch (e) {
      console.warn("admin space", code, e);
      state.adminSpaces[code] = false;
    }
  })).then(() => renderAdmin());
}

export function adminPeerAccounts(u) {
  const map = new Map();
  const addProfile = id => {
    if (!id || id === u.id || map.has(id)) return;
    const profile = state.adminProfiles.find(p => p.id === id);
    map.set(id, profile || { id, name: "Аккаунт " + String(id).slice(0, 6), publicId: "" });
  };
  const code = String(u.syncCode || "").trim().toUpperCase();
  if (code) {
    state.adminProfiles.forEach(p => {
      if (String(p.syncCode || "").trim().toUpperCase() === code) addProfile(p.id);
    });
  }
  Object.values(state.adminSpaces).forEach(space => {
    if (!space || !Array.isArray(space.members)) return;
    if (space.members.length < 2 || !space.members.includes(u.id)) return;
    space.members.forEach(addProfile);
  });
  return [...map.values()];
}

const ACTIVE_WINDOW_MS = 30 * 86400000;

function isActiveUser(u, now) {
  const last = Number(u && u.lastSeen) || 0;
  return last > 0 && now - last <= ACTIVE_WINDOW_MS;
}

export function renderAdmin() {
  const users = state.adminProfiles.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const now = Date.now();
  const online = users.filter(u => u.lastSeen && now - u.lastSeen < 90000).length;
  const activeUsers = users.filter(u => isActiveUser(u, now));
  const inactiveUsers = users.filter(u => !isActiveUser(u, now));
  const tab = state.adminTab === "inactive" ? "inactive" : "active";
  const q = adminSearch.trim().toLowerCase();
  const shown = (tab === "inactive" ? inactiveUsers : activeUsers).filter(u => adminMatchesSearch(u, q));
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set("admin-users-total", users.length.toLocaleString("ru-RU"));
  set("admin-online", online.toLocaleString("ru-RU"));
  set("admin-active-count", activeUsers.length.toLocaleString("ru-RU"));
  set("admin-inactive-count", inactiveUsers.length.toLocaleString("ru-RU"));
  updateAdminRulesUi();
  adminSetText("admin-quick-logs-count", String(adminLogs.length));
  adminSetText("admin-log-summary", String(adminLogs.length));
  const premiumActive = Object.keys(adminGifts).filter(id => {
    const gift = adminGifts[id];
    return gift && Number(gift.premiumUntil) > now;
  }).length;
  adminSetText("admin-quick-gift-count", String(premiumActive));
  const quickGift = document.getElementById("admin-quick-gift");
  if (quickGift) quickGift.disabled = !shown.length;
  document.querySelectorAll("#admin-tabs .tab").forEach(btn => {
    const sel = btn.dataset.adminTab === tab;
    btn.classList.toggle("active", sel);
    btn.setAttribute("aria-selected", sel ? "true" : "false");
  });

  const list = document.getElementById("admin-users-list");
  if (!list) return;
  if (!users.length) {
    list.innerHTML = "<div class='admin-empty'>Пользователей пока нет.</div>";
    return;
  }
  if (!shown.length) {
    list.innerHTML = "<div class='admin-empty'>" + (q
      ? "Ничего не найдено."
      : tab === "inactive"
        ? "Не активных пользователей нет — все заходили за последние 30 дней."
        : "Активных пользователей пока нет.") + "</div>";
    return;
  }
  list.innerHTML = "";
  const table = document.createElement("table");
  table.className = "admin-table";
  const thead = document.createElement("thead");
  thead.innerHTML = "<tr><th>Пользователь</th><th>ID</th><th>Баланс</th><th>%</th><th>Действия</th></tr>";
  table.appendChild(thead);
  const tbody = document.createElement("tbody");

  shown.forEach(u => {
    const name = u.name || "Без имени";
    const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
    const isOnline = u.lastSeen && now - u.lastSeen < 90000;
    const isOpen = state.adminOpenUser === u.id;
    const isOpsOpen = isOpen && state.adminOpsUser === u.id;
    const email = String(u.email || "");
    const isBanned = isBanActive(adminBans[emailKey(email)]);
    const gift = adminGifts[u.id];
    const isPremium = !!(gift && Number(gift.premiumUntil) > now);
    const peers = adminPeerAccounts(u);
    const isSynced = peers.length > 0;
    const peerTitle = peers.map(p => (p.name || "Без имени") + (p.publicId ? " · " + p.publicId : "")).join(", ");
    const peerLabel = peers.map(p => (p.name || "Без имени") + (p.publicId ? " (" + p.publicId + ")" : "")).join(", ");
    const actPct = activityPercent(u, now);
    const actLvl = activityLevel(actPct);
    const actTitle = "Активность " + actPct + "%" + (u.totalTime ? " · " + formatDuration(u.totalTime) + " в приложении" : "");

    const panel = adminPanel.uid === u.id ? adminPanel : null;
    const tr = document.createElement("tr");
    tr.className = "admin-table-row" + (isOpen ? " open" : "") + (isSynced ? " synced" : "") + (isBanned ? " banned" : "") + (isPremium ? " premium" : "");
    tr.dataset.adminUid = u.id;

    const userTd = document.createElement("td");
    const avatarHtml = isAvatarValue(u.avatar)
      ? "<div class='admin-avatar sm has-img'>" + avatarSvg(u.avatar, 22) + "</div>"
      : "<div class='admin-avatar sm'>" + esc(initials) + "</div>";
    userTd.innerHTML = "<div class='admin-table-user'>" + avatarHtml +
      "<div class='admin-table-user-main'><div class='admin-name'><span>" + esc(name) + "</span>" +
      "<i class='admin-dot" + (isOnline ? " online" : "") + "'></i>" +
      (isPremium ? "<span class='admin-tag prem'>" + svgIcon("crown", 10) + "</span>" : "") +
      (isBanned ? "<span class='admin-tag ban'>Забанен</span>" : "") + "</div>" +
      (email ? "<div class='admin-email'>" + esc(email) + "</div>" : "") + "</div></div>";
    userTd.style.cursor = "pointer";
    userTd.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      const next = state.adminOpenUser === u.id ? null : u.id;
      state.adminOpenUser = next;
      if (state.adminOpsUser !== next) state.adminOpsUser = null;
      if (next === null && adminPanel.uid === u.id) adminPanel = { uid: null, mode: null, error: "", message: "" };
      renderAdmin();
    });

    const idTd = document.createElement("td");
    idTd.innerHTML = "<span class='admin-table-id'>" + esc(u.publicId || "—") + "</span>" +
      "<div class='admin-sub'>" + formatDuration(u.totalTime) + "</div>";

    const info = adminBalanceInfo(u);
    const balTd = document.createElement("td");
    const totalText = info.total == null ? "нет данных" : fmtCompact(info.total, info.cur);
    balTd.innerHTML = "<b" + (info.total != null && info.total < 0 ? " class='neg'" : "") + ">" + esc(totalText) + "</b>";

    const pctTd = document.createElement("td");
    pctTd.innerHTML = "<span class='admin-pct " + actLvl + "' title='" + esc(actTitle) + "'>" + actPct + "%</span>";

    const actionsTd = document.createElement("td");
    const quick = document.createElement("div");
    quick.className = "admin-user-quick";
    quick.innerHTML =
      "<button type='button' class='admin-cmd-mini" + (isOpsOpen ? " open" : "") + "' data-admin-row-act='ops' aria-label='Операции' title='Операции'>" + svgIcon("clock", 12) + "</button>" +
      "<button type='button' class='admin-cmd-mini gold" + (panel && panel.mode === "gift" ? " open" : "") + "' data-admin-row-act='gift' aria-label='Подарить Премиум' title='Подарить Премиум'>" + svgIcon("crown", 12) + "</button>" +
      "<button type='button' class='admin-cmd-mini red" + (panel && panel.mode === "ban" ? " open" : "") + "' data-admin-row-act='ban' aria-label='Забанить' title='Забанить'>" + ADMIN_BAN_SVG + "</button>";
    actionsTd.appendChild(quick);

    tr.appendChild(userTd);
    tr.appendChild(idTd);
    tr.appendChild(balTd);
    tr.appendChild(pctTd);
    tr.appendChild(actionsTd);
    tbody.appendChild(tr);

    quick.querySelectorAll("[data-admin-row-act]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = btn.dataset.adminRowAct;
        if (act === "ops") { toggleAdminUserOps(u); return; }
        if (act === "gift" || act === "ban") toggleAdminUserPanel(u, email, act);
      });
    });

    if (isOpen) {
      const detailTr = document.createElement("tr");
      detailTr.className = "admin-detail-row";
      const detailTd = document.createElement("td");
      detailTd.colSpan = 5;
      const detail = document.createElement("div");
      detail.className = "admin-detail";
      const totalHtml = info.total == null
        ? "<b>нет данных</b>"
        : "<b" + (info.total < 0 ? " class='neg'" : "") + ">" + esc(fmtCompact(info.total, info.cur)) + "</b>";
      const partsHtml = info.parts
        ? "<b>" + esc(fmtCompact(info.parts.card, info.cur)) + " · " +
          esc(fmtCompact(info.parts.cash, info.cur)) + " · " +
          esc(fmtCompact(info.parts.savings, info.cur)) + "</b>"
        : "<b>—</b>";
      detail.innerHTML = "<div class='admin-detail-grid'>" +
        "<div class='admin-dcell'><span>Общий баланс</span>" + totalHtml + "</div>" +
        "<div class='admin-dcell'><span>Карта · нал. · копилка</span>" + partsHtml + "</div>" +
        "</div>";
      detail.appendChild(adminActionsBox(u, email));
      if (isOpsOpen) detail.appendChild(adminOpsBox(u));
      const note = document.createElement("div");
      note.className = "admin-detail-note";
      note.textContent = "Проверка правил базы — в нижней панели админки.";
      detail.appendChild(note);
      detailTd.appendChild(detail);
      detailTr.appendChild(detailTd);
      tbody.appendChild(detailTr);
    }
  });

  table.appendChild(tbody);
  list.appendChild(table);
}
const ADMIN_ACCOUNTS = { card: "Карта", cash: "Наличные", savings: "Копилка" };

function adminOpsBox(u) {
  const box = document.createElement("div");
  box.className = "admin-ops";
  const ops = Array.isArray(u.recentOps) ? u.recentOps.slice(0, 5) : [];
  let html = "<div class='admin-ops-head'>Последние операции</div>";
  if (!ops.length) {
    html += "<div class='admin-ops-empty'>Операций пока нет.</div>";
  } else {
    html += "<div class='admin-ops-list'>" + ops.map(op => {
      const inc = op && op.type === "income";
      const amount = Number(op && op.amount) || 0;
      const cur = (op && op.currency) || u.currency || state.currency;
      const amountText = amount.toFixed(2) + " " + cur;
      const cat = esc((op && op.category) || "Другое");
      const note = op && op.note ? " · <span class='admin-op-note'>" + esc(op.note) + "</span>" : "";
      const created = Number(op && op.createdAt) || 0;
      const when = created
        ? new Date(created).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        : "—";
      const acc = ADMIN_ACCOUNTS[op && op.account] || ADMIN_ACCOUNTS.card;
      return "<div class='admin-op " + (inc ? "inc" : "exp") + "'>" +
        "<span class='admin-op-sign' aria-hidden='true'>" + (inc ? "+" : "−") + "</span>" +
        "<div class='admin-op-main'><div class='admin-op-cat'>" + cat + "</div>" +
        "<div class='admin-op-meta'>" + esc(when) + " · " + acc + note + "</div></div>" +
        "<div class='admin-op-amount'>" + (inc ? "+" : "−") + esc(amountText) + "</div></div>";
    }).join("") + "</div>";
  }
  box.innerHTML = html;
  return box;
}

function adminActionsBox(u, email) {
  const box = document.createElement("div");
  box.className = "admin-actions";
  const key = emailKey(email);
  const banData = adminBans[key];
  const banned = isBanActive(banData);
  const gift = adminGifts[u.id];
  const panel = adminPanel.uid === u.id ? adminPanel : null;
  const opsOpen = state.adminOpsUser === u.id;
  let html = "<div class='admin-actions-row admin-dacts'>" +
    "<button type='button' class='admin-dact" + (opsOpen ? " open" : "") + "' data-act='ops'>" + svgIcon("clock", 13) + " Операции</button>" +
    "<button type='button' class='admin-dact gold" + (panel && panel.mode === "gift" ? " open" : "") + "' data-act='gift'>" + svgIcon("crown", 13) + " Подарить Премиум</button>" +
    "<button type='button' class='admin-dact red" + (panel && panel.mode === "ban" ? " open" : "") + "' data-act='ban'>" + ADMIN_BAN_SVG + " Забанить</button>" +
    "</div>";
  if (gift && gift.premiumUntil) {
    html += "<div class='admin-actions-note ok'>Премиум до " + adminGiftText(gift.premiumUntil) + (gift.days ? " · " + gift.days + " " + dayWord(gift.days) : "") + "</div>";
  }
  if (panel && panel.mode === "gift") {
    html += "<div class='admin-panel gift'><div class='admin-panel-title'>" + svgIcon("crown", 13) + " Выдать Премиум" + (email ? " · " + esc(email) : "") + "</div><div class='admin-panel-days'>" +
      GIFT_DAYS.map(d => "<button type='button' class='admin-day-btn' data-days='" + d + "'>" + d + " " + dayWord(d) + "</button>").join("") +
      "</div>" +
      (panel.error ? "<div class='admin-panel-err'>" + esc(panel.error) + "</div>" : "") +
      (panel.message ? "<div class='admin-panel-msg'>" + esc(panel.message) + "</div>" : "") + "</div>";
  }
  if (panel && panel.mode === "ban") {
    html += "<div class='admin-panel ban'><div class='admin-panel-title'>" + ADMIN_BAN_SVG + (banned ? " Блокировка по email" : " Заблокировать по email") + (email ? " · " + esc(email) : "") + "</div>" +
      (banned
        ? "<div class='admin-panel-banrow'><span class='admin-panel-mail'>" + esc(key) + "</span><button type='button' class='admin-ban-btn ok' data-act='unban'>Разблокировать</button></div>" +
          "<div class='admin-ban-info'><span>Причина: <b>" + esc((banData && banData.reasonText) || banReasonText(banData && banData.reason) || "причина не указана") + "</b></span>" +
          "<span>Срок: <b>" + esc(banUntilText(banData && banData.until)) + "</b></span></div>"
        : "<div class='admin-panel-banrow'><input class='admin-ban-input' type='email' placeholder='email пользователя' value='" + esc(adminBanInput || email) + "'><button type='button' class='admin-ban-btn' data-act='ban-email'>Заблокировать</button></div>" +
          "<div class='admin-ban-label'>Причина</div><div class='admin-ban-opts'>" +
          BAN_REASONS.map(r => "<button type='button' class='admin-ban-opt" + (adminBanReason === r.id ? " sel" : "") + "' data-reason='" + r.id + "'>" + esc(r.label) + "</button>").join("") +
          "</div><div class='admin-ban-label'>Срок</div><div class='admin-ban-opts'>" +
          BAN_TERMS.map(t => "<button type='button' class='admin-ban-term" + (adminBanDays === t.days ? " sel" : "") + "' data-days='" + t.days + "'>" + esc(t.label) + "</button>").join("") +
          "</div>" +
          (panel.error ? "<div class='admin-panel-err'>" + esc(panel.error) + "</div>" : "<div class='admin-panel-hint'>Пользователь с этим email не сможет войти в приложение до конца срока.</div>")) +
      (panel.message ? "<div class='admin-panel-msg'>" + esc(panel.message) + "</div>" : "") + "</div>";
  }
  box.innerHTML = html;

  const openPanel = mode => {
    const same = adminPanel.uid === u.id && adminPanel.mode === mode;
    adminPanel = same ? { uid: null, mode: null, error: "", message: "" } : { uid: u.id, mode, error: "", message: "" };
    adminBanInput = email;
    if (mode === "ban" && !same) { adminBanReason = ""; adminBanDays = 7; }
    renderAdmin();
    if (mode === "ban" && !same) {
      const banInput = document.querySelector("#admin-users-list .admin-ban-input");
      if (banInput) setTimeout(() => { banInput.focus(); banInput.select(); }, 0);
    }
  };
  const opsBtn = box.querySelector("[data-act='ops']");
  if (opsBtn) opsBtn.onclick = () => {
    state.adminOpsUser = state.adminOpsUser === u.id ? null : u.id;
    renderAdmin();
  };
  const giftBtn = box.querySelector("[data-act='gift']");
  if (giftBtn) giftBtn.onclick = () => openPanel("gift");
  const banBtn = box.querySelector("[data-act='ban']");
  if (banBtn) banBtn.onclick = () => openPanel("ban");

  box.querySelectorAll(".admin-day-btn").forEach(btn => {
    btn.onclick = async () => {
      const days = Number(btn.dataset.days);
      btn.disabled = true;
      try {
        const until = await grantPremium(u.id, days);
        adminGifts[u.id] = { premiumUntil: until, days };
        adminPanel = { uid: u.id, mode: "gift", error: "", message: "Премиум на " + days + " " + dayWord(days) + " выдан · до " + adminGiftText(until) };
        renderAdmin();
      } catch (e) {
        console.error("grant premium", e);
        adminPanel = { uid: u.id, mode: "gift", error: "Не удалось выдать Премиум. Проверьте правила базы.", message: "" };
        renderAdmin();
      }
    };
  });

  box.querySelectorAll(".admin-ban-opt").forEach(btn => {
    btn.onclick = () => {
      adminBanReason = btn.dataset.reason || "";
      if (adminPanel.error) adminPanel.error = "";
      renderAdmin();
    };
  });
  box.querySelectorAll(".admin-ban-term").forEach(btn => {
    btn.onclick = () => {
      adminBanDays = Number(btn.dataset.days) || 0;
      if (adminPanel.error) adminPanel.error = "";
      renderAdmin();
    };
  });
  const input = box.querySelector(".admin-ban-input");
  if (input) input.addEventListener("input", () => {
    adminBanInput = input.value;
    if (adminPanel.error) adminPanel.error = "";
  });
  const banEmailBtn = box.querySelector("[data-act='ban-email']");
  if (banEmailBtn) banEmailBtn.onclick = async () => {
    const mail = emailKey(input ? input.value : "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      adminPanel = { uid: u.id, mode: "ban", error: "Введите корректный email", message: "" };
      renderAdmin();
      return;
    }
    if (!adminBanReason) {
      adminPanel = { uid: u.id, mode: "ban", error: "Выберите причину блокировки", message: "" };
      renderAdmin();
      return;
    }
    banEmailBtn.disabled = true;
    try {
      const data = await banEmail(mail, { reason: adminBanReason, days: adminBanDays });
      adminBans[mail] = data;
      adminPanel = { uid: u.id, mode: "ban", error: "", message: "Заблокирован: " + mail + " · " + banUntilText(data.until) };
      adminBanReason = "";
      adminBanDays = 7;
      renderAdmin();
    } catch (e) {
      console.error("ban", e);
      adminPanel = { uid: u.id, mode: "ban", error: "Не удалось забанить. Проверьте правила базы.", message: "" };
      renderAdmin();
    }
  };
  const unbanBtn = box.querySelector("[data-act='unban']");
  if (unbanBtn) unbanBtn.onclick = async () => {
    unbanBtn.disabled = true;
    try {
      await unbanEmail(key);
      delete adminBans[key];
      adminPanel = { uid: u.id, mode: "ban", error: "", message: "Разблокирован: " + key };
      renderAdmin();
    } catch (e) {
      console.error("unban", e);
      adminPanel = { uid: u.id, mode: "ban", error: "Не удалось разбанить. Проверьте правила базы.", message: "" };
      renderAdmin();
    }
  };
  return box;
}

function renderAdminLog() {
  adminSetText("admin-quick-logs-count", String(adminLogs.length));
  adminSetText("admin-log-summary", String(adminLogs.length));
  const list = document.getElementById("admin-log-list");
  if (!list) return;
  if (!adminLogs.length) {
    list.innerHTML = "<div class='admin-log-empty'>Действий пока нет.</div>";
    return;
  }
  list.innerHTML = adminLogs.map(log => {
    const isBan = log.action === "ban";
    const created = Number(log.createdAt) || 0;
    const when = created
      ? new Date(created).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "—";
    const who = log.byEmail || "Администратор";
    const reason = log.reasonText || banReasonText(log.reason);
    const meta = when + " · " + who +
      (isBan && reason ? " · " + reason : "") +
      (isBan ? " · " + banUntilText(log.until) : "");
    return "<div class='admin-log-row " + (isBan ? "ban" : "ok") + "'>" +
      "<span class='admin-log-act'>" + (isBan ? "Забанен" : "Разбанен") + "</span>" +
      "<span class='admin-log-mail'>" + esc(log.email || "—") + "</span>" +
      "<span class='admin-log-meta'>" + esc(meta) + "</span></div>";
  }).join("");
}

export function adminBalanceInfo(u) {
  const cur = u.currency || state.currency;
  const num = v => Number(v) || 0;
  const b = u.balances && typeof u.balances === "object" ? u.balances : null;
  if (b) {
    const card = num(b.card), cash = num(b.cash), savings = num(b.savings);
    return {
      cur,
      total: b.total != null ? num(b.total) : card + cash + savings,
      parts: { card, cash, savings }
    };
  }
  if (u.balance != null && Number.isFinite(Number(u.balance))) {
    return { cur, total: Number(u.balance), parts: null };
  }
  return { cur, total: null, parts: null };
}

export function openAdmin() {
  if (!isAdminUser()) return;
  document.getElementById("settings-overlay").style.display = "none";
  const ov = document.getElementById("admin-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  const checkList = document.getElementById("admin-check-list");
  if (checkList) checkList.innerHTML = "";
  const checkHint = document.getElementById("admin-check-hint");
  if (checkHint) checkHint.textContent = "";
  adminSearch = "";
  const searchInput = document.getElementById("admin-search");
  if (searchInput) searchInput.value = "";
  adminRulesChecked = false;
  adminRulesRunning = false;
  adminRulesFailed = 0;
  setAdminCheckOpen(false);
  renderAdmin();
  if (state.unsubAdmin) { state.unsubAdmin(); state.unsubAdmin = null; }
  state.unsubAdmin = onSnapshot(query(collection(db, "profiles"), orderBy("createdAt", "desc")), snap => {
    state.adminProfiles = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    loadAdminSpaces(state.adminProfiles);
    renderAdmin();
  }, err => {
    console.error("admin profiles", err);
    const list = document.getElementById("admin-users-list");
    if (list) list.innerHTML = "<div class='admin-empty'>Не удалось загрузить пользователей.<br>Проверьте правила Firestore.</div>";
  });
  if (state.unsubAdminSpaces) { state.unsubAdminSpaces(); state.unsubAdminSpaces = null; }
  state.unsubAdminSpaces = onSnapshot(collection(db, "spaces"), snap => {
    const map = {};
    snap.docs.forEach(d => { map[d.id] = { id: d.id, ...d.data() }; });
    state.adminSpaces = map;
    renderAdmin();
  }, err => {
    console.warn("admin spaces list is unavailable", err);
  });
  adminPanel = { uid: null, mode: null, error: "", message: "" };
  adminBanInput = "";
  if (state.unsubAdminBans) { state.unsubAdminBans(); state.unsubAdminBans = null; }
  state.unsubAdminBans = onSnapshot(collection(db, "bans"), snap => {
    const map = {};
    snap.docs.forEach(d => { map[d.id] = d.data() || {}; });
    adminBans = map;
    renderAdmin();
  }, err => { console.warn("admin bans list is unavailable", err); });
  if (state.unsubAdminGifts) { state.unsubAdminGifts(); state.unsubAdminGifts = null; }
  state.unsubAdminGifts = onSnapshot(collection(db, "gifts"), snap => {
    const map = {};
    snap.docs.forEach(d => { map[d.id] = d.data() || {}; });
    adminGifts = map;
    renderAdmin();
  }, err => { console.warn("admin gifts list is unavailable", err); });
  adminBanReason = "";
  adminBanDays = 7;
  adminLogs = [];
  renderAdminLog();
  if (state.unsubAdminLogs) { state.unsubAdminLogs(); state.unsubAdminLogs = null; }
  state.unsubAdminLogs = onSnapshot(query(collection(db, "banLogs"), orderBy("createdAt", "desc"), limit(50)), snap => {
    adminLogs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAdminLog();
  }, err => { console.warn("admin ban logs list is unavailable", err); });
}

const RULES_CHECKS = [
  { label: "Профили", run: () => getDocs(query(collection(db, "profiles"), limit(1))) },
  { label: "Сообщения об ошибках", run: () => getDocs(query(collection(db, "suggestions"), limit(1))) },
  { label: "Синхронизация", run: () => getDocs(query(collection(db, "spaces"), limit(1))) },
  { label: "Уведомления", run: () => getDoc(doc(db, "notificationSubscriptions", state.currentUser.uid)) },
  { label: "Спасибо за Новый год", run: () => getDocs(query(collection(db, "newYearThanks"), limit(1))) }
];

/** Reads one document from each collection, so the admin sees which server rules allow it. */
export async function runRulesCheck() {
  const list = document.getElementById("admin-check-list");
  const hint = document.getElementById("admin-check-hint");
  const btn = document.getElementById("admin-check-btn");
  if (!list || !state.currentUser) return;
  if (adminRulesRunning) return;
  adminRulesRunning = true;
  adminRulesFailed = 0;
  updateAdminRulesUi();
  setAdminCheckOpen(true);
  if (btn) btn.disabled = true;
  list.innerHTML = "";
  if (hint) hint.textContent = "";
  let failed = 0;
  for (const check of RULES_CHECKS) {
    const row = document.createElement("div");
    row.className = "admin-check-row";
    row.innerHTML = "<span>" + esc(check.label) + "</span><span>проверяем…</span>";
    list.appendChild(row);
    const status = row.lastElementChild;
    try {
      await check.run();
      status.className = "ok";
      status.textContent = "доступ есть";
    } catch (e) {
      failed++;
      status.className = "bad";
      status.textContent = "нет доступа";
      console.warn("rules check:", check.label, e);
    }
  }
  adminRulesRunning = false;
  adminRulesChecked = true;
  adminRulesFailed = failed;
  updateAdminRulesUi();
  if (hint) {
    hint.textContent = failed
      ? "Сервер отклонил запрос. Загрузите правила из файла firestore.rules командой: firebase deploy --only firestore:rules"
      : "Правила базы загружены и разрешают все нужные действия.";
  }
  if (btn) btn.disabled = false;
}

document.getElementById("admin-check-btn").onclick = runRulesCheck;
const adminMoreBtn = document.getElementById("admin-more-btn");
if (adminMoreBtn) adminMoreBtn.onclick = () => {
  const box = document.getElementById("admin-check");
  if (!box) return;
  setAdminCheckOpen(box.hidden);
};
const adminCheckToggle = document.getElementById("admin-check-toggle");
if (adminCheckToggle) adminCheckToggle.onclick = () => {
  const box = document.getElementById("admin-check");
  if (!box) return;
  setAdminCheckOpen(box.hidden);
};
const adminCheckClose = document.getElementById("admin-check-close");
if (adminCheckClose) adminCheckClose.onclick = () => setAdminCheckOpen(false);
const adminSearchInput = document.getElementById("admin-search");
if (adminSearchInput) adminSearchInput.addEventListener("input", () => {
  adminSearch = adminSearchInput.value || "";
  renderAdmin();
});
document.addEventListener("keydown", e => {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
  const ov = document.getElementById("admin-overlay");
  if (!ov || ov.style.display !== "flex") return;
  const target = e.target;
  const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select" || (target && target.isContentEditable)) return;
  const input = document.getElementById("admin-search");
  if (!input) return;
  e.preventDefault();
  input.focus();
  input.select();
});
const adminQuickRules = document.getElementById("admin-quick-rules");
if (adminQuickRules) adminQuickRules.onclick = () => { runRulesCheck(); };
const adminQuickLogs = document.getElementById("admin-quick-logs");
if (adminQuickLogs) adminQuickLogs.onclick = () => setAdminCheckOpen(true, "log");
const adminQuickGift = document.getElementById("admin-quick-gift");
if (adminQuickGift) adminQuickGift.onclick = () => {
  const shown = adminShownUsers();
  const current = state.adminOpenUser ? shown.find(u => u.id === state.adminOpenUser) : null;
  const u = current || shown[0];
  if (!u) return;
  toggleAdminUserPanel(u, String(u.email || ""), "gift");
};
document.querySelectorAll("#admin-tabs .tab").forEach(tab => {
  tab.onclick = () => {
    const next = tab.dataset.adminTab === "inactive" ? "inactive" : "active";
    if (state.adminTab === next) return;
    state.adminTab = next;
    state.adminOpenUser = null;
    state.adminOpsUser = null;
    renderAdmin();
  };
});

export function closeAdmin() {
  const ov = document.getElementById("admin-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  state.adminOpenUser = null;
  state.adminOpsUser = null;
  state.adminTab = "active";
  adminSearch = "";
  const searchInput = document.getElementById("admin-search");
  if (searchInput) searchInput.value = "";
  adminRulesChecked = false;
  adminRulesRunning = false;
  adminRulesFailed = 0;
  setAdminCheckOpen(false);
  if (state.unsubAdmin) { state.unsubAdmin(); state.unsubAdmin = null; }
  if (state.unsubAdminSpaces) { state.unsubAdminSpaces(); state.unsubAdminSpaces = null; }
  if (state.unsubAdminBans) { state.unsubAdminBans(); state.unsubAdminBans = null; }
  if (state.unsubAdminGifts) { state.unsubAdminGifts(); state.unsubAdminGifts = null; }
  if (state.unsubAdminLogs) { state.unsubAdminLogs(); state.unsubAdminLogs = null; }
  adminBans = {};
  adminGifts = {};
  adminLogs = [];
  adminPanel = { uid: null, mode: null, error: "", message: "" };
  adminBanInput = "";
  adminBanReason = "";
  adminBanDays = 7;
  state.adminSpaces = {};
}
