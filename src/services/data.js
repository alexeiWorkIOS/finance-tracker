/**
 * MyCashᵖʳᵒ: services/data.
 */
import { onSnapshot, orderBy, query } from "../config/firebase.js";
import { getCatCol, getCol } from "./firestore.js";
import { state } from "../state/store.js";
import { renderAvatar } from "../ui/avatar.js";
import { renderCatList, seedCategories } from "../ui/categories.js";
import { renderDebts, subscribeDebts } from "../ui/debts.js";
import { subscribeGoals } from "../ui/goals.js";
import { render } from "../ui/home.js";
import { subscribeCars } from "../ui/cars.js";
import { subscribePets } from "../ui/pets.js";
import { subscribeProperties } from "../ui/property.js";
import { renderProperties } from "../ui/propertyDashboard.js";
import { closeMeterConfig, closeMeterReading, closePhoto } from "../ui/propertyForms.js";
import { fillCategorySelect } from "../ui/transactions.js";
import { subscribeRecurring, unsubscribeRecurring } from "../ui/recurring.js";
import { renderCredits, subscribeCredits } from "../ui/credits.js";

export function subscribeData() {
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (state.unsubCats) { state.unsubCats(); state.unsubCats = null; }
  if (state.unsubDebts) { state.unsubDebts(); state.unsubDebts = null; }
  if (state.unsubCredits) { state.unsubCredits(); state.unsubCredits = null; }
  if (state.unsubProperties) { state.unsubProperties(); state.unsubProperties = null; }
  if (state.unsubPropertyBills) { state.unsubPropertyBills(); state.unsubPropertyBills = null; }
  if (state.unsubPropertyMeters) { state.unsubPropertyMeters(); state.unsubPropertyMeters = null; }
  if (state.unsubPropertyRequisites) { state.unsubPropertyRequisites(); state.unsubPropertyRequisites = null; }
  if (!state.currentUser) {
    unsubscribeRecurring();
    state.debtDocs = [];
    state.creditDocs = [];
    state.propertyDocs = [];
    state.propertyBillDocs = [];
    state.propertyMeterDocs = [];
    state.propertyRequisiteDocs = [];
    state.selectedPropertyId = null;
    state.propertyChartMeterId = null;
    state.propertyRequisiteFormOpen = false;
    state.editingRequisiteId = null;
    closeMeterReading();
    closeMeterConfig();
    closePhoto();
    renderDebts();
    renderCredits();
    renderProperties();
    return;
  }
  state.allDocs = [];
  state.categories = [];
  fillCategorySelect();
  renderCatList();
  render();
  subscribeDebts();
  subscribeCredits();
  subscribeRecurring();
  subscribePets();
  subscribeCars();
  subscribeGoals();
  subscribeProperties();

  state.unsubCats = onSnapshot(query(getCatCol(), orderBy("createdAt", "asc")), snap => {
    state.categories = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (snap.empty && !state.syncCode) seedCategories();
    fillCategorySelect();
    renderCatList();
  }, err => console.error("categories", err));

  state.unsub = onSnapshot(query(getCol(), orderBy("createdAt", "desc")), snap => {
    state.allDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, err => { document.getElementById("list").innerHTML = "<div style='color:#dc2626;'>Ошибка: " + err.message + "</div>"; });
}

export function makeUserId(uid) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261 >>> 0;
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 8; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    out += chars[h % chars.length];
  }
  return "MC-" + out;
}

export function formatBirthday(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!m) return "";
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function fillProfileFields() {
  const name = (state.currentUser && state.currentUser.displayName) || "";
  document.getElementById("profile-name").textContent = name || "Без имени";
  document.getElementById("profile-email").textContent = state.currentUser ? state.currentUser.email : "";
  document.getElementById("profile-name-input").value = name;
  const birthIn = document.getElementById("profile-birthday-input");
  if (birthIn) birthIn.value = state.birthday || "";
  const birthEl = document.getElementById("profile-birthday");
  if (birthEl) {
    const text = formatBirthday(state.birthday);
    birthEl.textContent = text ? "День рождения: " + text : "";
    birthEl.style.display = text ? "block" : "none";
  }
  renderAvatar();
  const idEl = document.getElementById("profile-id");
  if (idEl) idEl.textContent = state.currentUser ? makeUserId(state.currentUser.uid) : "—";
}
