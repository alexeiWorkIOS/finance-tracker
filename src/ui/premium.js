/**
 * MyCashᵖʳᵒ: ui/premium — экран Премиум (демо-режим, без оплаты).
 */
import { PREMIUM } from "../config/content.js";
import { db, doc, getDoc } from "../config/firebase.js";
import { svgIcon } from "../utils/icons.js";

const TRIAL_KEY = "premiumTrialUntil";
const PLAN_KEY = "premiumPlan";
const DAY_MS = 24 * 60 * 60 * 1000;

let selectedPlan = localStorage.getItem(PLAN_KEY) || "year";
if (!PREMIUM.plans.some(p => p.id === selectedPlan)) selectedPlan = "year";

export function trialUntil() {
  const raw = Number(localStorage.getItem(TRIAL_KEY) || 0);
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

/* Премиум в подарок от администратора (срок хранится в базе). */
let giftUntil = 0;

const grantOv = document.getElementById("premium-grant-overlay");
const grantChip = document.getElementById("pg-chip");
const grantTry = document.getElementById("pg-try");
const grantLater = document.getElementById("pg-later");

function dayWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "день";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "дня";
  return "дней";
}

function showPremiumGrantNotice(days, until) {
  if (!grantOv) return;
  const d = Number(days) || Math.max(1, Math.round((until - Date.now()) / DAY_MS));
  if (grantChip) grantChip.textContent = "Подарок · " + d + " " + dayWord(d) + " · до " + fmtDate(until);
  grantOv.hidden = false;
  document.body.classList.add("sheet-open");
}

function hidePremiumGrantNotice() {
  if (grantOv) grantOv.hidden = true;
  document.body.classList.remove("sheet-open");
}

export function isPremiumDemo() {
  return trialUntil() > Date.now() || giftUntil > Date.now();
}

/** Загружает подарок Премиума для пользователя; null — сбросить. */
export function syncGiftPremium(uid) {
  if (!uid) {
    giftUntil = 0;
    syncPremiumUi();
    return;
  }
  getDoc(doc(db, "gifts", uid)).then(snap => {
    const data = snap.exists() ? (snap.data() || {}) : {};
    const newUntil = snap.exists() ? Number(data.premiumUntil) || 0 : 0;
    const newDays = snap.exists() ? Number(data.days) || 0 : 0;
    giftUntil = newUntil;
    if (newUntil > Date.now()) {
      let seenUntil = 0;
      try { seenUntil = Number(localStorage.getItem("premiumGrantSeen:" + uid) || 0); } catch (e) { seenUntil = 0; }
      if (seenUntil !== newUntil) {
        showPremiumGrantNotice(newDays, newUntil);
        try { localStorage.setItem("premiumGrantSeen:" + uid, String(newUntil)); } catch (e) {}
      }
    }
    syncPremiumUi();
  }).catch(e => {
    console.warn("gift premium", e);
    giftUntil = 0;
    syncPremiumUi();
  });
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function renderFeatures() {
  const box = document.getElementById("prem-features");
  if (!box) return;
  box.innerHTML = PREMIUM.features.map(f =>
    "<div class='prem-feature'>" +
      "<span class='prem-feature-ico'>" + svgIcon(f.icon, 17) + "</span>" +
      "<div class='prem-feature-text'>" +
        "<div class='prem-feature-title'>" + f.title + "</div>" +
        "<div class='prem-feature-desc'>" + f.text + "</div>" +
      "</div>" +
    "</div>"
  ).join("");
}

function renderFree() {
  const box = document.getElementById("prem-free");
  if (!box) return;
  box.innerHTML = PREMIUM.free.map(t =>
    "<div class='prem-free-row'><span class='prem-free-ico'>" + svgIcon("check", 14) + "</span><span>" + t + "</span></div>"
  ).join("");
}

function renderPlans() {
  const box = document.getElementById("prem-plans");
  if (!box) return;
  box.innerHTML = PREMIUM.plans.map(p =>
    "<button class='prem-plan" + (p.id === selectedPlan ? " sel" : "") + "' type='button' role='radio' aria-checked='" + (p.id === selectedPlan) + "' data-plan='" + p.id + "'>" +
      "<span class='prem-plan-radio' aria-hidden='true'></span>" +
      "<span class='prem-plan-main'>" +
        "<span class='prem-plan-label'>" + p.label + (p.badge ? " <span class='prem-plan-badge'>" + p.badge + "</span>" : "") + "</span>" +
        "<span class='prem-plan-sub'>" + p.sub + "</span>" +
      "</span>" +
      "<span class='prem-plan-price'>" + p.price + "</span>" +
    "</button>"
  ).join("");
  box.querySelectorAll(".prem-plan").forEach(btn => {
    btn.onclick = () => {
      selectedPlan = btn.dataset.plan;
      localStorage.setItem(PLAN_KEY, selectedPlan);
      renderPlans();
    };
  });
}

export function syncPremiumUi() {
  const active = isPremiumDemo();
  const crown = document.getElementById("profile-crown");
  if (crown) crown.style.display = active ? "inline-flex" : "none";
  const planBadge = document.getElementById("profile-plan-badge");
  if (planBadge) {
    planBadge.classList.toggle("pro", active);
    planBadge.innerHTML = active
      ? '<span class="plan-text">MyCash<span class="plan-pro">pro</span></span>'
      : "MyCash";
    const label = active ? "Текущий тариф: MyCash Pro" : "Текущий тариф: MyCash";
    planBadge.title = label;
    planBadge.setAttribute("aria-label", label);
  }
  const tag = document.getElementById("menu-premium-tag");
  if (tag) tag.style.display = active ? "inline-flex" : "none";
  const heroStatus = document.getElementById("prem-hero-status");
  if (heroStatus) heroStatus.textContent = active ? "Премиум активен" : "Демо-режим · оплата не подключена";
  const trial = document.getElementById("prem-trial");
  if (trial) trial.style.display = active ? "none" : "block";
  const activeBox = document.getElementById("prem-active");
  if (activeBox) activeBox.style.display = active ? "block" : "none";
  if (active) {
    const giftActive = giftUntil > Date.now();
    const text = document.getElementById("prem-active-text");
    const sub = document.getElementById("prem-active-sub");
    if (text) text.textContent = giftActive ? "Премиум активен · подарок" : "Премиум активен · демо-режим";
    if (sub) sub.textContent = giftActive
      ? "Премиум в подарок до " + fmtDate(giftUntil) + "."
      : "Пробный период до " + fmtDate(trialUntil()) + ". Оплата не подключена.";
  }
  window.dispatchEvent(new CustomEvent("premiumchange"));
}

export function openPremium() {
  ["app-view", "profile-view", "premium-view"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === "premium-view" ? "block" : "none";
  });
  syncPremiumUi();
  window.scrollTo(0, 0);
}

export function closePremium() {
  document.getElementById("premium-view").style.display = "none";
  document.getElementById("profile-view").style.display = "block";
  syncPremiumUi();
  window.scrollTo(0, 0);
}

document.getElementById("menu-premium").onclick = openPremium;
document.getElementById("premium-back").onclick = closePremium;

document.getElementById("prem-trial-btn").onclick = () => {
  localStorage.setItem(TRIAL_KEY, String(Date.now() + PREMIUM.trialDays * DAY_MS));
  syncPremiumUi();
};

document.getElementById("prem-stop-btn").onclick = () => {
  localStorage.removeItem(TRIAL_KEY);
  syncPremiumUi();
};

if (grantTry) grantTry.onclick = () => {
  hidePremiumGrantNotice();
  openPremium();
};
if (grantLater) grantLater.onclick = () => {
  hidePremiumGrantNotice();
};

renderFeatures();
renderFree();
renderPlans();
syncPremiumUi();
