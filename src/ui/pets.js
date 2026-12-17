/**
 * MyCashᵖʳᵒ: ui/pets.
 */
import { addDoc, collection, db, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { hexToRgb } from "./theme.js";
import { esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";

export const PET_AVATARS = ["🐶", "🐱", "🐰", "🐹", "🐦", "🐠", "🐢", "🦜", "🐴", "🦔", "🐍", "🦎"];

export const PET_COLORS = ["#f59e0b", "#8b5cf6", "#ec4899", "#10b981", "#3b82f6", "#ef4444", "#14b8a6", "#f97316", "#6366f1", "#84cc16", "#06b6d4", "#d946ef"];

export const getPetCol = () => collection(db, "users", state.currentUser.uid, "pets");

export const getPetEventCol = () => collection(db, "users", state.currentUser.uid, "petEvents");

export const getPetVisitCol = () => collection(db, "users", state.currentUser.uid, "petVisits");

let petDraft = { avatar: "🐶", color: "#f59e0b" };

export function tintHex(hex, a) { const c = hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${a})`; }

export function petById(id) { return state.petDocs.find(p => p.id === id); }

export function selectedPet() { return petById(state.selectedPetId); }

export function dayCount(ts) { return Math.ceil(((Number(ts) || 0) - Date.now()) / 86400000); }

export function daysWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "день"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "дня"; return "дней"; }

export function monthWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "месяц"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "месяца"; return "месяцев"; }

export function petWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "питомец"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "питомца"; return "питомцев"; }

export function countdownText(ts) {
  const d = dayCount(ts);
  if (d < 0) return "просрочено на " + (-d) + " " + daysWord(-d);
  if (d === 0) return "сегодня";
  if (d < 30) return "осталось " + d + " " + daysWord(d);
  return "через " + Math.round(d / 30.44) + " " + monthWord(Math.round(d / 30.44));
}

export function eventColor(ts) {
  const d = dayCount(ts);
  if (d < 0) return "#94a3b8";
  if (d <= 7) return "#ef4444";
  if (d <= 30) return "#f59e0b";
  if (d <= 90) return "#3b82f6";
  return "#10b981";
}

export function dateInputToTs(val) {
  if (!val) return 0;
  const parts = val.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return 0;
  return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
}

export function renderPets() {
  renderPetSwitcher();
  renderPetCard();
  renderPetEvents();
  renderPetVisits();
  renderPetsStrip();
  refreshEventsCalendar();
}

export function renderPetsStrip() {
  const sub = document.getElementById("pets-strip-sub");
  if (!sub) return;
  if (!state.petDocs.length) { sub.textContent = "Паспорт и здоровье"; return; }
  const next = state.petEventDocs.filter(e => (Number(e.date) || 0) >= Date.now() - 86400000)
    .sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0))[0];
  if (next) {
    const p = petById(next.petId);
    sub.textContent = (p ? p.avatar + " " : "") + esc(next.title) + " · " + countdownText(next.date);
  } else {
    sub.textContent = state.petDocs.length + " " + petWord(state.petDocs.length);
  }
}

export function renderPetSwitcher() {
  const el = document.getElementById("pet-switcher");
  if (!el) return;
  if (!state.selectedPetId && state.petDocs.length) state.selectedPetId = state.petDocs[0].id;
  el.innerHTML = "";
  state.petDocs.forEach(p => {
    const b = document.createElement("button");
    b.className = "pet-avatar-btn" + (p.id === state.selectedPetId ? " sel" : "");
    b.style.background = tintHex(p.color || "#f59e0b", 0.16);
    b.style.setProperty("--pc", p.color || "#f59e0b");
    b.title = p.name || "";
    const s = document.createElement("span");
    s.className = "pet-avatar-emoji";
    s.textContent = p.avatar || "🐾";
    b.appendChild(s);
    b.onclick = () => { state.selectedPetId = p.id; renderPets(); };
    el.appendChild(b);
  });
  const add = document.createElement("button");
  add.className = "pet-avatar-btn add";
  add.title = "Добавить питомца";
  add.setAttribute("aria-label", "Добавить питомца");
  add.innerHTML = svgIcon("plus", 22);
  add.onclick = startAddPet;
  el.appendChild(add);
}

export function renderPetCard() {
  const card = document.getElementById("pet-card");
  const form = document.getElementById("pet-form");
  const sections = document.getElementById("pet-sections");
  if (!card || !form || !sections) return;
  if (state.petAdding || state.editingPetId) {
    card.style.display = "none";
    sections.style.display = "none";
    form.style.display = "block";
    fillPetForm();
    return;
  }
  const p = selectedPet();
  form.style.display = "none";
  if (!p) {
    card.style.display = "none";
    sections.style.display = "none";
    return;
  }
  card.style.display = "block";
  sections.style.display = "block";
  card.innerHTML = "";
  const top = document.createElement("div");
  top.className = "pet-card-top";
  const av = document.createElement("span");
  av.className = "pet-bigavatar";
  av.style.background = tintHex(p.color || "#f59e0b", 0.18);
  av.textContent = p.avatar || "🐾";
  const name = document.createElement("div");
  name.className = "pet-card-name";
  const subM = [p.age, p.weight].filter(Boolean).join(" · ");
  name.innerHTML = "<div class='pet-name'>" + esc(p.name || "Без имени") + "</div>" +
    "<div class='pet-subname'>" + esc(subM || "—") + "</div>";
  const actions = document.createElement("div");
  actions.className = "pet-card-actions";
  const editBtn = document.createElement("button");
  editBtn.className = "pet-act";
  editBtn.title = "Изменить";
  editBtn.setAttribute("aria-label", "Изменить питомца");
  editBtn.innerHTML = svgIcon("pencil", 15);
  editBtn.onclick = () => startEditPet(p);
  const delBtn = document.createElement("button");
  delBtn.className = "pet-act";
  delBtn.title = "Удалить";
  delBtn.setAttribute("aria-label", "Удалить питомца");
  delBtn.innerHTML = svgIcon("trash-2", 15);
  delBtn.onclick = () => removePet(p);
  actions.append(editBtn, delBtn);
  top.append(av, name, actions);
  card.appendChild(top);
  const fields = document.createElement("div");
  fields.className = "pet-card-fields";
  [["Возраст", p.age], ["Вес", p.weight], ["Номер чипа", p.chip]].forEach(([lbl, val]) => {
    const f = document.createElement("div");
    f.className = "pet-field";
    f.innerHTML = "<span class='pet-field-label'>" + esc(lbl) + "</span>" +
      "<span class='pet-field-val'>" + esc(val || "—") + "</span>";
    fields.appendChild(f);
  });
  card.appendChild(fields);
}

export function fillPetForm() {
  const grid = document.getElementById("pet-avatar-grid");
  if (grid) {
    grid.innerHTML = "";
    PET_AVATARS.forEach((a, i) => {
      const col = PET_COLORS[i % PET_COLORS.length];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pet-avatar-opt" + (a === petDraft.avatar ? " sel" : "");
      b.style.setProperty("--pc", col);
      b.style.background = tintHex(col, 0.14);
      b.textContent = a;
      b.onclick = () => { petDraft.avatar = a; petDraft.color = col; fillPetForm(); };
      grid.appendChild(b);
    });
  }
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  const editing = state.editingPetId ? petById(state.editingPetId) : null;
  set("pet-name", editing ? editing.name : "");
  set("pet-age", editing ? editing.age : "");
  set("pet-weight", editing ? editing.weight : "");
  set("pet-chip", editing ? editing.chip : "");
}

export function startAddPet() {
  state.editingPetId = null;
  state.petAdding = true;
  petDraft = { avatar: "🐶", color: "#f59e0b" };
  renderPets();
  const el = document.getElementById("pet-name");
  if (el) el.focus();
}

export function startEditPet(p) {
  state.editingPetId = p.id;
  state.petAdding = false;
  petDraft = { avatar: p.avatar || "🐶", color: p.color || "#f59e0b" };
  renderPets();
}

export function cancelPetForm() {
  state.editingPetId = null;
  state.petAdding = false;
  renderPets();
}

export async function savePet() {
  const name = document.getElementById("pet-name").value.trim().slice(0, 40);
  if (!name) return alert("Введите кличку питомца");
  const age = document.getElementById("pet-age").value.trim().slice(0, 30);
  const weight = document.getElementById("pet-weight").value.trim().slice(0, 30);
  const chip = document.getElementById("pet-chip").value.trim().slice(0, 30);
  const data = { name, avatar: petDraft.avatar, color: petDraft.color, age, weight, chip };
  try {
    if (state.editingPetId) await updateDoc(doc(getPetCol(), state.editingPetId), data);
    else await addDoc(getPetCol(), { ...data, createdAt: Date.now() });
    state.editingPetId = null;
    state.petAdding = false;
    renderPets();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePet(p) {
  if (!confirm("Удалить питомца «" + (p.name || "Без имени") + "» вместе с событиями и визитами?")) return;
  try {
    await deleteDoc(doc(getPetCol(), p.id));
    state.petEventDocs.filter(e => e.petId === p.id).forEach(e => deleteDoc(doc(getPetEventCol(), e.id)).catch(() => {}));
    state.petVisitDocs.filter(v => v.petId === p.id).forEach(v => deleteDoc(doc(getPetVisitCol(), v.id)).catch(() => {}));
    if (state.selectedPetId === p.id) state.selectedPetId = null;
    renderPets();
  } catch (e) { alert("Ошибка удаления: " + e.message); }
}

export function renderPetEvents() {
  const el = document.getElementById("pet-events");
  if (!el) return;
  const p = selectedPet();
  el.innerHTML = "";
  if (!p) return;
  const events = state.petEventDocs.filter(e => e.petId === p.id).sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0));
  if (!events.length) { el.innerHTML = "<div class='pets-empty'>Событий пока нет.<br>Добавьте обработку или прививку.</div>"; return; }
  events.forEach(e => {
    const row = document.createElement("div");
    row.className = "pets-event";
    row.style.setProperty("--c", eventColor(e.date));
    row.innerHTML = "<span class='pets-event-dot'></span>" +
      "<div class='pets-event-main'><div class='pets-event-title'>" + esc(e.title || "Событие") + "</div>" +
      "<div class='pets-event-count'>" + countdownText(e.date) + "</div></div>" +
      "<button class='del' title='Удалить' aria-label='Удалить событие'>" + svgIcon("trash-2", 14) + "</button>";
    row.querySelector(".del").onclick = () => removePetEvent(e);
    el.appendChild(row);
  });
}

export function renderPetVisits() {
  const el = document.getElementById("pet-visits");
  if (!el) return;
  const p = selectedPet();
  el.innerHTML = "";
  if (!p) return;
  const visits = state.petVisitDocs.filter(v => v.petId === p.id).sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));
  if (!visits.length) { el.innerHTML = "<div class='pets-empty'>Визитов пока нет.<br>Сюда можно прикрепить фото и PDF результатов.</div>"; return; }
  visits.forEach(v => {
    const row = document.createElement("div");
    row.className = "pet-visit";
    const dt = new Date((Number(v.date) || 0));
    const dateStr = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    const head = document.createElement("div");
    head.className = "pet-visit-head";
    head.innerHTML = "<span class='pet-visit-date'>" + dateStr + "</span>" +
      "<button class='del' title='Удалить' aria-label='Удалить визит'>" + svgIcon("trash-2", 14) + "</button>";
    head.querySelector(".del").onclick = () => removePetVisit(v);
    row.appendChild(head);
    if (v.reason) {
      const r = document.createElement("div");
      r.className = "pet-visit-reason";
      r.textContent = v.reason;
      row.appendChild(r);
    }
    if (v.treatment) {
      const t = document.createElement("div");
      t.className = "pet-visit-treat";
      t.textContent = v.treatment;
      row.appendChild(t);
    }
    el.appendChild(row);
  });
}

export function togglePetEventForm(show) {
  const formEl = document.getElementById("pet-event-form");
  const showBtn = document.getElementById("pet-event-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
}

export function togglePetVisitForm(show) {
  const formEl = document.getElementById("pet-visit-form");
  const showBtn = document.getElementById("pet-visit-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
}

export async function addPetEvent() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const title = document.getElementById("pet-event-title").value.trim().slice(0, 60);
  const date = dateInputToTs(document.getElementById("pet-event-date").value);
  if (!title) return alert("Введите название события");
  if (!date) return alert("Выберите дату");
  try {
    await addDoc(getPetEventCol(), { petId: p.id, title, date, createdAt: Date.now() });
    document.getElementById("pet-event-title").value = "";
    document.getElementById("pet-event-date").value = "";
    togglePetEventForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePetEvent(e) {
  if (!confirm("Удалить событие «" + (e.title || "") + "»?")) return;
  try { await deleteDoc(doc(getPetEventCol(), e.id)); } catch (err) { alert("Ошибка: " + err.message); }
}

export async function addPetVisit() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const date = dateInputToTs(document.getElementById("pet-visit-date").value);
  if (!date) return alert("Выберите дату визита");
  const reason = document.getElementById("pet-visit-reason").value.trim().slice(0, 120);
  const treatment = document.getElementById("pet-visit-treatment").value.trim().slice(0, 400);
  try {
    await addDoc(getPetVisitCol(), { petId: p.id, date, reason, treatment, createdAt: Date.now() });
    document.getElementById("pet-visit-date").value = "";
    document.getElementById("pet-visit-reason").value = "";
    document.getElementById("pet-visit-treatment").value = "";
    togglePetVisitForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePetVisit(v) {
  if (!confirm("Удалить запись о визите?")) return;
  try { await deleteDoc(doc(getPetVisitCol(), v.id)); } catch (e) { alert("Ошибка: " + e.message); }
}

export function openPets() {
  if (!state.currentUser) return;
  const ov = document.getElementById("pets-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.editingPetId = null;
  state.petAdding = false;
  togglePetEventForm(false);
  togglePetVisitForm(false);
  if (!state.selectedPetId && state.petDocs.length) state.selectedPetId = state.petDocs[0].id;
  renderPets();
  const sheet = ov.querySelector(".pets-sheet");
  if (sheet) sheet.scrollTop = 0;
}

export function closePets() {
  const ov = document.getElementById("pets-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  state.editingPetId = null;
  state.petAdding = false;
}

export function subscribePets() {
  if (state.unsubPets) { state.unsubPets(); state.unsubPets = null; }
  if (state.unsubPetEvents) { state.unsubPetEvents(); state.unsubPetEvents = null; }
  if (state.unsubPetVisits) { state.unsubPetVisits(); state.unsubPetVisits = null; }
  state.petDocs = []; state.petEventDocs = []; state.petVisitDocs = [];
  renderPets();
  if (!state.currentUser) return;
  state.unsubPets = onSnapshot(query(getPetCol(), orderBy("createdAt", "asc")), snap => {
    state.petDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (state.selectedPetId && !petById(state.selectedPetId)) state.selectedPetId = state.petDocs.length ? state.petDocs[0].id : null;
    renderPets();
  }, err => console.error("pets", err));
  state.unsubPetEvents = onSnapshot(query(getPetEventCol(), orderBy("date", "asc")), snap => {
    state.petEventDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petEvents", err));
  state.unsubPetVisits = onSnapshot(query(getPetVisitCol(), orderBy("createdAt", "desc")), snap => {
    state.petVisitDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petVisits", err));
}

document.getElementById("open-pets").onclick = openPets;

document.getElementById("pets-close").onclick = closePets;

document.getElementById("pets-overlay").onclick = (e) => {
  if (e.target.id === "pets-overlay") closePets();
};

document.getElementById("pet-save").onclick = savePet;

document.getElementById("pet-cancel").onclick = cancelPetForm;

document.getElementById("pet-name").addEventListener("keydown", e => { if (e.key === "Enter") savePet(); });

document.getElementById("pet-event-add").onclick = addPetEvent;

document.getElementById("pet-event-cancel").onclick = () => togglePetEventForm(false);

document.getElementById("pet-event-show").onclick = () => togglePetEventForm(true);

document.getElementById("pet-visit-add").onclick = addPetVisit;

document.getElementById("pet-visit-cancel").onclick = () => togglePetVisitForm(false);

document.getElementById("pet-visit-show").onclick = () => togglePetVisitForm(true);
