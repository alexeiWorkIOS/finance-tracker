/**
 * MyCashᵖʳᵒ: ui/newYear.
 */
import {
  NEW_YEAR,
  NEW_YEAR_SEEN_FIELD,
  isNewYearCampaignActive,
  isNewYearRegisteredBeforeCutoff,
  loadNewYearProfile,
  markNewYearSeen,
  newYearSeenKey,
  sendNewYearThanks,
  subscribeNewYearThanks as subscribeNewYearThanksDocs
} from "../services/newYear.js";
import { state } from "../state/store.js";
import { isAdminUser, openAdmin } from "./admin.js";
import { hideSuggestionToast, showSuggestionToast } from "./suggestions.js";
import { esc } from "../utils/format.js";

const THANKS_SEEN_KEY = "mycashNewYear" + NEW_YEAR + "ThanksSeen";
let pending = false;
let profileName = "";

function overlayEl() {
  return document.getElementById("ny2027-overlay");
}

export function isNewYearGreetingOpen() {
  const ov = overlayEl();
  return !!ov && !ov.hidden;
}

export function openNewYearGreeting() {
  const ov = overlayEl();
  if (!ov || !ov.hidden) return;
  ov.hidden = false;
  document.body.classList.add("sheet-open");
  const btn = document.getElementById("ny2027-thanks");
  if (btn) {
    btn.disabled = false;
    setTimeout(() => btn.focus({ preventScroll: true }), 120);
  }
}

function anyOtherSheetOpen() {
  const ov = overlayEl();
  return Array.from(document.querySelectorAll(".overlay, .whats-new-overlay")).some(el => {
    if (el === ov) return false;
    return getComputedStyle(el).display === "flex";
  });
}

export function closeNewYearGreeting() {
  const ov = overlayEl();
  if (!ov || ov.hidden) return;
  ov.hidden = true;
  if (!anyOtherSheetOpen()) document.body.classList.remove("sheet-open");
}

function waitForWhatsNew() {
  return new Promise(resolve => {
    const check = () => {
      const whats = document.getElementById("whats-new-overlay");
      if (!whats || whats.style.display !== "flex") {
        resolve();
        return;
      }
      setTimeout(check, 350);
    };
    check();
  });
}

export async function maybeShowNewYearGreeting() {
  const user = state.currentUser;
  if (!user || pending || isNewYearGreetingOpen()) return;
  if (!isNewYearCampaignActive()) return;
  const uid = user.uid;
  const localKey = newYearSeenKey(uid);
  if (localStorage.getItem(localKey) === "1") return;
  pending = true;
  try {
    let profile = null;
    try {
      profile = await loadNewYearProfile(uid);
    } catch (e) {
      console.warn("new year profile", e);
    }
    if (!state.currentUser || state.currentUser.uid !== uid) return;
    if (profile && Number(profile[NEW_YEAR_SEEN_FIELD]) > 0) {
      localStorage.setItem(localKey, "1");
      return;
    }
    const authCreated = user.metadata && user.metadata.creationTime ? Date.parse(user.metadata.creationTime) : 0;
    const createdAt = Number(profile && profile.createdAt) || authCreated || 0;
    if (!isNewYearRegisteredBeforeCutoff(createdAt)) return;
    profileName = String((profile && profile.name) || user.displayName || "").trim();
    await waitForWhatsNew();
    if (!state.currentUser || state.currentUser.uid !== uid) return;
    localStorage.setItem(localKey, "1");
    markNewYearSeen(uid).catch(e => console.warn("mark new year seen", e));
    openNewYearGreeting();
  } finally {
    pending = false;
  }
}

function onThanksClick() {
  const btn = document.getElementById("ny2027-thanks");
  if (btn) btn.disabled = true;
  const user = state.currentUser;
  if (user) sendNewYearThanks(user, profileName).catch(e => console.error("new year thanks", e));
  closeNewYearGreeting();
}

function thanksMeta(d) {
  return [d.publicId, d.email].filter(Boolean).map(v => String(v)).join(" · ");
}

function notifyAdminThanks(prev, firstLoad) {
  if (!state.currentUser || !isAdminUser()) return;
  const docs = state.newYearThanksDocs || [];
  if (!docs.length) return;
  const seen = Number(localStorage.getItem(THANKS_SEEN_KEY)) || 0;
  const fresh = (firstLoad
    ? docs.filter(d => Number(d.createdAt || 0) > seen)
    : docs.filter(d => {
        const old = prev.get(d.id);
        return !old || Number(old.createdAt || 0) < Number(d.createdAt || 0);
      })
  ).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  if (!fresh.length) return;
  const latest = fresh[0];
  const who = [latest.name || "Пользователь", thanksMeta(latest)].filter(Boolean).join(" · ");
  const title = fresh.length === 1
    ? "Пользователь нажал «Спасибо!»"
    : "Пользователи нажали «Спасибо!»";
  const text = fresh.length === 1 ? who : who + " (+" + (fresh.length - 1) + ")";
  localStorage.setItem(THANKS_SEEN_KEY, String(Date.now()));
  showSuggestionToast({ kind: "thanks", title, text, native: true, hold: 9000 }, firstLoad ? 1500 : 300);
}

function renderAdminThanks() {
  const btn = document.getElementById("admin-ny-btn");
  const box = document.getElementById("admin-ny");
  const count = document.getElementById("admin-ny-count");
  const list = document.getElementById("admin-ny-list");
  const admin = isAdminUser();
  const docs = admin ? (state.newYearThanksDocs || []) : [];
  if (btn) btn.style.display = admin && docs.length ? "flex" : "none";
  if (count) count.textContent = String(docs.length);
  if (!admin) {
    if (box) box.hidden = true;
    return;
  }
  if (!list) return;
  if (!docs.length) {
    list.innerHTML = "<div class='admin-ny-empty'>Пока никто не нажал «Спасибо!».</div>";
    return;
  }
  list.innerHTML = docs.map(d => {
    const created = Number(d.createdAt) || 0;
    const when = created
      ? new Date(created).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "—";
    const meta = thanksMeta(d);
    return "<div class='admin-ny-row'>" +
      "<div class='admin-ny-main'><b>" + esc(d.name || "Пользователь") + "</b>" +
      (meta ? "<span>" + esc(meta) + "</span>" : "") +
      "</div><time>" + esc(when) + "</time></div>";
  }).join("");
}

export function subscribeNewYearThanks() {
  if (!state.currentUser || !isAdminUser()) {
    renderAdminThanks();
    return;
  }
  if (state.unsubNewYearThanks) {
    state.unsubNewYearThanks();
    state.unsubNewYearThanks = null;
  }
  state.newYearThanksDocs = [];
  state.newYearThanksLive = false;
  let gotSnapshot = false;
  state.unsubNewYearThanks = subscribeNewYearThanksDocs(snap => {
    const prev = new Map(state.newYearThanksDocs.map(d => [d.id, d]));
    const firstLoad = !gotSnapshot;
    gotSnapshot = true;
    state.newYearThanksDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!snap.metadata.fromCache) state.newYearThanksLive = true;
    notifyAdminThanks(prev, firstLoad);
    renderAdminThanks();
  }, err => {
    console.warn("new year thanks", err);
    state.newYearThanksDocs = [];
    renderAdminThanks();
  });
}

export function unsubscribeNewYearThanks() {
  if (state.unsubNewYearThanks) {
    state.unsubNewYearThanks();
    state.unsubNewYearThanks = null;
  }
  state.newYearThanksDocs = [];
  state.newYearThanksLive = false;
  renderAdminThanks();
}

function openAdminThanks() {
  if (!isAdminUser()) return;
  openAdmin();
  const box = document.getElementById("admin-ny");
  if (box) {
    box.hidden = false;
    if (box.scrollIntoView) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

const overlay = overlayEl();
if (overlay) {
  overlay.addEventListener("click", e => {
    if (e.target === overlay) closeNewYearGreeting();
  });
}
const thanksBtn = document.getElementById("ny2027-thanks");
if (thanksBtn) thanksBtn.onclick = onThanksClick;
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && isNewYearGreetingOpen()) closeNewYearGreeting();
});
const adminThanksBtn = document.getElementById("admin-ny-btn");
if (adminThanksBtn) {
  adminThanksBtn.addEventListener("click", () => {
    const box = document.getElementById("admin-ny");
    if (!box) return;
    box.hidden = !box.hidden;
    if (!box.hidden && box.scrollIntoView) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}
const adminThanksClose = document.getElementById("admin-ny-close");
if (adminThanksClose) {
  adminThanksClose.addEventListener("click", () => {
    const box = document.getElementById("admin-ny");
    if (box) box.hidden = true;
  });
}
document.addEventListener("mycash:newyear-thanks", openAdminThanks);
const sgToast = document.getElementById("sg-toast");
if (sgToast) {
  sgToast.addEventListener("click", e => {
    if (!sgToast.classList.contains("thanks")) return;
    if (e.target && e.target.closest && e.target.closest("#sg-toast-close")) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    hideSuggestionToast();
    openAdminThanks();
  }, true);
}
