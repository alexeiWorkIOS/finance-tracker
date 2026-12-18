/**
 * MyCashᵖʳᵒ: ui/pets.
 */
import { addDoc, collection, db, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { getCatCol, getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { hexToRgb } from "./theme.js";
import { esc, fmt } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { refreshEventsCalendar } from "./eventsCalendar.js";

export const PET_AVATARS = ["🐶", "🐱", "🐰", "🐹", "🐦", "🐠", "🐢", "🦜", "🐴", "🦔", "🐍", "🦎"];

export const PET_COLORS = ["#f59e0b", "#8b5cf6", "#ec4899", "#10b981", "#3b82f6", "#ef4444", "#14b8a6", "#f97316", "#6366f1", "#84cc16", "#06b6d4", "#d946ef"];

const WEIGHT_REMINDER_TITLE = "Взвесить питомца";
const ACC_LABEL = { card: "Карта", cash: "Наличка", savings: "Копилка" };
const MAX_FILE_TOTAL = 700000;

export const getPetCol = () => collection(db, "users", state.currentUser.uid, "pets");

export const getPetEventCol = () => collection(db, "users", state.currentUser.uid, "petEvents");

export const getPetVisitCol = () => collection(db, "users", state.currentUser.uid, "petVisits");

export const getPetWeightCol = () => collection(db, "users", state.currentUser.uid, "petWeights");

export const getPetMedCol = () => collection(db, "users", state.currentUser.uid, "petMeds");

let petDraft = { avatar: "🐶", color: "#f59e0b" };

export function tintHex(hex, a) { const c = hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${a})`; }

export function petById(id) { return state.petDocs.find(p => p.id === id); }

export function selectedPet() { return petById(state.selectedPetId); }

export function dayCount(ts) { return Math.ceil(((Number(ts) || 0) - Date.now()) / 86400000); }

export function daysWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "день"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "дня"; return "дней"; }

export function monthWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "месяц"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "месяца"; return "месяцев"; }

export function yearsWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "год"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "года"; return "лет"; }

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

export function parseDateStr(val) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(val || ""));
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(dt.getTime())) return null;
  return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
}

export function dateStrToTs(val) {
  const p = parseDateStr(val);
  return p ? new Date(p.y, p.m, p.d).getTime() : 0;
}

/** Возраст текстом: по дате рождения, а если её нет — из поля «Возраст». */
export function petAgeText(p) {
  const bd = parseDateStr(p && p.birthDate);
  if (!bd) return (p && p.age) || "";
  const now = new Date();
  let years = now.getFullYear() - bd.y;
  let months = now.getMonth() - bd.m;
  if (now.getDate() < bd.d) months--;
  if (months < 0) { years--; months += 12; }
  if (years < 0 || (years === 0 && months < 0)) return "";
  const parts = [];
  if (years > 0) parts.push(years + " " + yearsWord(years));
  if (months > 0) parts.push(months + " " + monthWord(months));
  return parts.length ? parts.join(" ") : "меньше месяца";
}

function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }

/** Ближайшая дата события с учётом повтора (месяц или год). */
export function nextPetEventTs(ev) {
  const ts = Number(ev && ev.date) || 0;
  if (!ts) return 0;
  const repeat = (ev && ev.repeat) || "none";
  if (repeat === "none") return ts;
  const base = new Date(ts);
  const now = startOfDay(Date.now());
  const nowDt = new Date(now);
  const mk = (y, m) => new Date(y, m, Math.min(base.getDate(), new Date(y, m + 1, 0).getDate())).getTime();
  if (repeat === "yearly") {
    let d = mk(nowDt.getFullYear(), base.getMonth());
    if (d < now) d = mk(nowDt.getFullYear() + 1, base.getMonth());
    return d;
  }
  let d = mk(nowDt.getFullYear(), nowDt.getMonth());
  if (d < now) d = mk(nowDt.getFullYear(), nowDt.getMonth() + 1);
  return d;
}

export function renderPets() {
  renderPetSwitcher();
  renderPetCard();
  renderPetEvents();
  renderPetVisits();
  renderPetWeights();
  renderPetMeds();
  renderPetSpend();
  renderVisitFiles();
  renderPetsStrip();
  refreshEventsCalendar();
}

export function renderPetsStrip() {
  const sub = document.getElementById("pets-strip-sub");
  if (!sub) return;
  if (!state.petDocs.length) { sub.textContent = "Паспорт и здоровье"; return; }
  const next = state.petEventDocs.filter(e => nextPetEventTs(e) >= Date.now() - 86400000)
    .sort((a, b) => nextPetEventTs(a) - nextPetEventTs(b))[0];
  if (next) {
    const p = petById(next.petId);
    sub.textContent = (p ? p.avatar + " " : "") + next.title + " · " + countdownText(nextPetEventTs(next));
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
  const subM = [petAgeText(p), p.breed].filter(Boolean).join(" · ");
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
  const printBtn = document.createElement("button");
  printBtn.className = "pet-act";
  printBtn.title = "Карточка для печати (PDF)";
  printBtn.setAttribute("aria-label", "Открыть карточку питомца для печати или PDF");
  printBtn.innerHTML = svgIcon("printer", 15);
  printBtn.onclick = printPetCard;
  const delBtn = document.createElement("button");
  delBtn.className = "pet-act";
  delBtn.title = "Удалить";
  delBtn.setAttribute("aria-label", "Удалить питомца");
  delBtn.innerHTML = svgIcon("trash-2", 15);
  delBtn.onclick = () => removePet(p);
  actions.append(editBtn, printBtn, delBtn);
  top.append(av, name, actions);
  card.appendChild(top);
  const fields = document.createElement("div");
  fields.className = "pet-card-fields";
  const rows = [
    ["Возраст", petAgeText(p)],
    ["Вес", p.weight],
    ["Порода", p.breed],
    ["Чип", p.chip],
    ["Ветпаспорт", p.vetPassport],
    ["Клеймо", p.stigma]
  ];
  rows.forEach(([lbl, val]) => {
    const f = document.createElement("div");
    f.className = "pet-field";
    f.innerHTML = "<span class='pet-field-label'>" + esc(lbl) + "</span>" +
      "<span class='pet-field-val'>" + esc(val || "—") + "</span>";
    fields.appendChild(f);
  });
  card.appendChild(fields);
  if (p.vet) {
    const vet = document.createElement("div");
    vet.className = "pet-field pet-field-wide";
    vet.innerHTML = "<span class='pet-field-label'>Ветклиника</span>" +
      "<span class='pet-field-val'>" + esc(p.vet) + "</span>";
    card.appendChild(vet);
  }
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
  set("pet-breed", editing ? editing.breed : "");
  set("pet-birth", editing ? editing.birthDate : "");
  set("pet-age", editing ? editing.age : "");
  set("pet-weight", editing ? editing.weight : "");
  set("pet-chip", editing ? editing.chip : "");
  set("pet-stigma", editing ? editing.stigma : "");
  set("pet-vetpass", editing ? editing.vetPassport : "");
  set("pet-vet", editing ? editing.vet : "");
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
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
  const name = val("pet-name").slice(0, 40);
  if (!name) return alert("Введите кличку питомца");
  const birthDate = val("pet-birth");
  const data = {
    name, avatar: petDraft.avatar, color: petDraft.color,
    breed: val("pet-breed").slice(0, 40),
    birthDate: parseDateStr(birthDate) ? birthDate : "",
    age: val("pet-age").slice(0, 30),
    weight: val("pet-weight").slice(0, 30),
    chip: val("pet-chip").slice(0, 30),
    stigma: val("pet-stigma").slice(0, 40),
    vetPassport: val("pet-vetpass").slice(0, 40),
    vet: val("pet-vet").slice(0, 80)
  };
  try {
    if (state.editingPetId) await updateDoc(doc(getPetCol(), state.editingPetId), data);
    else await addDoc(getPetCol(), { ...data, createdAt: Date.now() });
    state.editingPetId = null;
    state.petAdding = false;
    renderPets();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePet(p) {
  if (!confirm("Удалить питомца «" + (p.name || "Без имени") + "» вместе с событиями, визитами, весом и лекарствами?")) return;
  try {
    await deleteDoc(doc(getPetCol(), p.id));
    state.petEventDocs.filter(e => e.petId === p.id).forEach(e => deleteDoc(doc(getPetEventCol(), e.id)).catch(() => {}));
    state.petVisitDocs.filter(v => v.petId === p.id).forEach(v => {
      if (v.opId) deleteDoc(doc(getCol(), v.opId)).catch(() => {});
      deleteDoc(doc(getPetVisitCol(), v.id)).catch(() => {});
    });
    (state.petWeightDocs || []).filter(w => w.petId === p.id).forEach(w => deleteDoc(doc(getPetWeightCol(), w.id)).catch(() => {}));
    (state.petMedDocs || []).filter(m => m.petId === p.id).forEach(m => deleteDoc(doc(getPetMedCol(), m.id)).catch(() => {}));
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
  const events = state.petEventDocs.filter(e => e.petId === p.id)
    .sort((a, b) => nextPetEventTs(a) - nextPetEventTs(b));
  if (!events.length) { el.innerHTML = "<div class='pets-empty'>Событий пока нет.<br>Добавьте обработку или прививку.</div>"; return; }
  const repeatText = r => r === "monthly" ? "каждый месяц" : r === "yearly" ? "каждый год" : "";
  events.forEach(e => {
    const nextTs = nextPetEventTs(e);
    const rep = repeatText(e.repeat || "none");
    const row = document.createElement("div");
    row.className = "pets-event";
    row.style.setProperty("--c", eventColor(nextTs));
    row.innerHTML = "<span class='pets-event-dot'></span>" +
      "<div class='pets-event-main'><div class='pets-event-title'>" + esc(e.title || "Событие") + "</div>" +
      "<div class='pets-event-count'>" + countdownText(nextTs) + (rep ? " · " + rep : "") + "</div></div>" +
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
    head.innerHTML = "<span class='pet-visit-date'>" + esc(dateStr) + "</span>" +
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
    if (Number(v.cost) > 0) {
      const c = document.createElement("div");
      c.className = "pet-visit-cost";
      c.textContent = "Расход: " + fmt(Number(v.cost), v.currency || state.currency) +
        " · " + (ACC_LABEL[v.account] || ACC_LABEL.card) + " · учтено в операциях";
      row.appendChild(c);
    }
    if (Array.isArray(v.attachments) && v.attachments.length) {
      const att = document.createElement("div");
      att.className = "pet-visit-att";
      v.attachments.forEach(f => {
        if (!f || !f.data) return;
        const a = document.createElement("a");
        a.href = f.data;
        a.target = "_blank";
        a.rel = "noopener";
        a.title = f.name || "Файл";
        if (String(f.type || "").indexOf("image/") === 0) {
          a.className = "pet-file-thumb";
          const img = document.createElement("img");
          img.src = f.data;
          img.alt = f.name || "Фото";
          a.appendChild(img);
        } else {
          a.className = "pet-file-link";
          a.innerHTML = svgIcon("file-text", 14) + "<span>" + esc(f.name || "PDF") + "</span>";
        }
        att.appendChild(a);
      });
      row.appendChild(att);
    }
    el.appendChild(row);
  });
}

/* ===== Вес и график ===== */

function weightChartSvg(list) {
  if (!list.length) return "";
  const W = 320, H = 110, padX = 26, padY = 16;
  const kgs = list.map(w => w.kg);
  const min = Math.min(...kgs), max = Math.max(...kgs);
  const span = max - min;
  const pts = list.map((w, i) => {
    const x = list.length === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (list.length - 1);
    const y = span ? H - padY - ((w.kg - min) / span) * (H - padY * 2) : H / 2;
    return [x, y];
  });
  const line = pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const dots = pts.map(p => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="#ec4899" stroke="#fff" stroke-width="1.5"/>').join("");
  const fmtKg = v => (Math.round(v * 10) / 10).toLocaleString("ru-RU");
  return '<svg class="pet-weight-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="График веса">' +
    '<line x1="' + padX + '" y1="' + (H - padY) + '" x2="' + (W - padX) + '" y2="' + (H - padY) + '" stroke="var(--line)" stroke-width="1"/>' +
    (list.length > 1 ? '<polyline points="' + line + '" fill="none" stroke="#ec4899" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' : "") +
    dots +
    '<text x="4" y="' + (H - padY) + '" font-size="10" fill="var(--muted)">' + fmtKg(min) + '</text>' +
    '<text x="4" y="' + (padY + 4) + '" font-size="10" fill="var(--muted)">' + fmtKg(max) + '</text>' +
    "</svg>";
}

export function renderPetWeights() {
  const listEl = document.getElementById("pet-weights");
  const nowEl = document.getElementById("pet-weight-now");
  const remBtn = document.getElementById("pet-weight-remind");
  if (!listEl) return;
  const p = selectedPet();
  listEl.innerHTML = "";
  if (remBtn) {
    const has = p && state.petEventDocs.some(e => e.petId === p.id && e.title === WEIGHT_REMINDER_TITLE && (e.repeat || "none") === "monthly");
    remBtn.textContent = has ? "Напоминание о взвешивании: вкл" : "Напоминать взвешивать раз в месяц";
    remBtn.classList.toggle("on", !!has);
    remBtn.style.display = p ? "flex" : "none";
  }
  if (!p) { if (nowEl) nowEl.textContent = ""; return; }
  const weights = (state.petWeightDocs || []).filter(w => w.petId === p.id)
    .sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0));
  if (nowEl) nowEl.textContent = weights.length ? "Сейчас: " + (Math.round(Number(weights[weights.length - 1].kg) * 10) / 10).toLocaleString("ru-RU") + " кг" : "";
  if (!weights.length) {
    listEl.innerHTML = "<div class='pets-empty'>Записей о весе пока нет.<br>Добавьте первое взвешивание — появится график.</div>";
    return;
  }
  const chart = document.createElement("div");
  chart.innerHTML = weightChartSvg(weights.slice(-14));
  listEl.appendChild(chart.firstChild);
  weights.slice().reverse().slice(0, 10).forEach(w => {
    const dt = new Date(Number(w.date) || 0);
    const dateStr = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
    const row = document.createElement("div");
    row.className = "pet-weight-row";
    row.innerHTML = "<span class='pet-weight-date'>" + esc(dateStr) + "</span>" +
      "<span class='pet-weight-kg'>" + esc((Math.round(Number(w.kg) * 100) / 100).toLocaleString("ru-RU")) + " кг</span>" +
      "<button class='del' title='Удалить' aria-label='Удалить запись о весе'>" + svgIcon("trash-2", 14) + "</button>";
    row.querySelector(".del").onclick = () => removePetWeight(w);
    listEl.appendChild(row);
  });
}

export async function addPetWeight() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const dateEl = document.getElementById("pet-weight-date");
  const kgEl = document.getElementById("pet-weight-kg");
  const date = dateInputToTs(dateEl && dateEl.value);
  if (!date) return alert("Выберите дату взвешивания");
  const kg = parseFloat(String(kgEl && kgEl.value || "").replace(",", "."));
  if (!kg || kg <= 0) return alert("Введите вес в кг");
  try {
    await addDoc(getPetWeightCol(), { petId: p.id, date, kg, createdAt: Date.now() });
    await updateDoc(doc(getPetCol(), p.id), { weight: (Math.round(kg * 100) / 100).toLocaleString("ru-RU") + " кг" });
    if (kgEl) kgEl.value = "";
    if (dateEl) dateEl.value = "";
    togglePetWeightForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePetWeight(w) {
  if (!confirm("Удалить запись о весе?")) return;
  try { await deleteDoc(doc(getPetWeightCol(), w.id)); } catch (e) { alert("Ошибка: " + e.message); }
}

export async function toggleWeightReminder() {
  const p = selectedPet();
  if (!p) return;
  const existing = state.petEventDocs.find(e => e.petId === p.id && e.title === WEIGHT_REMINDER_TITLE && (e.repeat || "none") === "monthly");
  try {
    if (existing) await deleteDoc(doc(getPetEventCol(), existing.id));
    else {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      await addDoc(getPetEventCol(), { petId: p.id, title: WEIGHT_REMINDER_TITLE, date: d.getTime(), repeat: "monthly", createdAt: Date.now() });
    }
  } catch (e) { alert("Ошибка: " + e.message); }
}

/* ===== Лекарства ===== */

function medState(med) {
  const start = startOfDay(Number(med.start) || 0);
  const days = Math.max(1, Math.round(Number(med.days) || 1));
  const today = startOfDay(Date.now());
  const idx = Math.floor((today - start) / 86400000) + 1;
  const left = days - idx + 1;
  return { idx, days, left, started: idx >= 1, finished: left < 1 };
}

export function renderPetMeds() {
  const el = document.getElementById("pet-meds");
  if (!el) return;
  const p = selectedPet();
  el.innerHTML = "";
  if (!p) return;
  const meds = (state.petMedDocs || []).filter(m => m.petId === p.id)
    .sort((a, b) => (Number(b.start) || 0) - (Number(a.start) || 0));
  if (!meds.length) { el.innerHTML = "<div class='pets-empty'>Курсов лечения пока нет.<br>Добавьте лекарство и расписание — напомним в push.</div>"; return; }
  meds.forEach(m => {
    const st = medState(m);
    const row = document.createElement("div");
    row.className = "pet-med" + (st.started && !st.finished ? " active" : "");
    let when;
    if (!st.started) when = "начнётся через " + (1 - st.idx) + " " + daysWord(1 - st.idx);
    else if (st.finished) when = "курс закончен";
    else when = "день " + st.idx + " из " + st.days + " · осталось " + st.left + " " + daysWord(st.left);
    const pct = st.finished ? 100 : Math.max(0, Math.min(100, Math.round((Math.max(0, st.idx - 1) / st.days) * 100)));
    row.innerHTML = "<div class='pet-med-head'><span class='pet-med-name'>" + svgIcon("pill", 14) + " " + esc(m.name || "Лекарство") + "</span>" +
      "<button class='del' title='Удалить' aria-label='Удалить курс'>" + svgIcon("trash-2", 14) + "</button></div>" +
      (m.dose ? "<div class='pet-med-dose'>" + esc(m.dose) + "</div>" : "") +
      "<div class='pet-med-sub'>" + esc(when) + "</div>" +
      "<div class='pet-med-bar'><i style='width:" + pct + "%'></i></div>";
    row.querySelector(".del").onclick = () => removePetMed(m);
    el.appendChild(row);
  });
}

export async function addPetMed() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
  const name = val("pet-med-name").slice(0, 60);
  const dose = val("pet-med-dose").slice(0, 40);
  const startEl = document.getElementById("pet-med-start");
  const start = dateInputToTs(startEl && startEl.value);
  const days = Math.round(Number(String(val("pet-med-days")).replace(",", ".")));
  if (!name) return alert("Введите название лекарства");
  if (!start) return alert("Выберите дату начала курса");
  if (!days || days < 1 || days > 365) return alert("Укажите, сколько дней длится курс (от 1 до 365)");
  try {
    await addDoc(getPetMedCol(), { petId: p.id, name, dose, start, days, createdAt: Date.now() });
    ["pet-med-name", "pet-med-dose", "pet-med-start", "pet-med-days"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
    togglePetMedForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePetMed(m) {
  if (!confirm("Удалить курс «" + (m.name || "Лекарство") + "»?")) return;
  try { await deleteDoc(doc(getPetMedCol(), m.id)); } catch (e) { alert("Ошибка: " + e.message); }
}

/* ===== Стоимость визитов и расходы ===== */

async function ensurePetCategory() {
  let cat = (state.categories || []).find(c => c.type === "expense" && /питомц|животн/i.test(c.name || ""));
  if (cat) return cat;
  const data = { name: "Питомцы", type: "expense", icon: "paw-print", color: "#ec4899", parentId: null, createdAt: Date.now() };
  const ref = await addDoc(getCatCol(), data);
  cat = { id: ref.id, ...data };
  state.categories = [...(state.categories || []), cat];
  return cat;
}

export function renderPetSpend() {
  const el = document.getElementById("pet-spend");
  if (!el) return;
  if (!state.petDocs || !state.petDocs.length) { el.style.display = "none"; return; }
  const now = new Date();
  let sum = 0;
  (state.allDocs || []).forEach(d => {
    if (!d || d.type !== "expense") return;
    if (!/питомц|животн/i.test(d.category || "")) return;
    const dt = new Date(Number(d.createdAt) || 0);
    if (dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth()) sum += Number(d.amount) || 0;
  });
  if (!sum) { el.style.display = "none"; return; }
  el.style.display = "flex";
  el.innerHTML = "<span class='pet-spend-ico'>" + svgIcon("paw-print", 15) + "</span>" +
    "<span>Расходы на питомцев за этот месяц: <b>" + esc(fmt(sum, state.currency)) + "</b></span>";
}

/* ===== Фото и PDF к визитам ===== */

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("не удалось прочитать файл"));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("не удалось прочитать файл"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("не удалось открыть изображение"));
      img.onload = () => {
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function renderVisitFiles() {
  const box = document.getElementById("pet-visit-files-pick");
  if (!box) return;
  box.innerHTML = "";
  (state.petVisitFiles || []).forEach((f, i) => {
    const chip = document.createElement("div");
    chip.className = "pet-file-chip";
    chip.innerHTML = "<span>" + svgIcon(f.type && f.type.indexOf("image/") === 0 ? "paperclip" : "file-text", 13) + " " + esc(f.name) + "</span>" +
      "<button type='button' aria-label='Убрать файл'>" + svgIcon("x", 12) + "</button>";
    chip.querySelector("button").onclick = () => { state.petVisitFiles.splice(i, 1); renderVisitFiles(); };
    box.appendChild(chip);
  });
}

export async function onPetVisitFilesSelected(ev) {
  const input = ev && ev.target ? ev.target : document.getElementById("pet-visit-files");
  const files = Array.from((input && input.files) || []);
  if (input) input.value = "";
  if (!Array.isArray(state.petVisitFiles)) state.petVisitFiles = [];
  for (const f of files) {
    try {
      let data, type;
      if ((f.type || "").indexOf("image/") === 0) {
        data = await compressImage(f);
        type = "image/jpeg";
      } else if (f.type === "application/pdf" || /\.pdf$/i.test(f.name || "")) {
        if (f.size > 500 * 1024) { alert("«" + f.name + "» больше 500 КБ. Выберите файл меньше."); continue; }
        data = await readAsDataUrl(f);
        type = "application/pdf";
      } else {
        alert("«" + f.name + "» не подходит. Можно прикрепить фото или PDF.");
        continue;
      }
      const total = state.petVisitFiles.reduce((s, x) => s + String(x.data || "").length, 0);
      if (total + data.length > MAX_FILE_TOTAL) { alert("Файлов уже слишком много. Уберите лишние и попробуйте снова."); break; }
      state.petVisitFiles.push({ name: f.name || "файл", type, data });
    } catch (e) {
      alert("Не удалось прикрепить «" + f.name + "»: " + (e && e.message ? e.message : "ошибка"));
    }
  }
  renderVisitFiles();
}

/* ===== Формы событий, визитов ===== */

export function togglePetEventForm(show) {
  const formEl = document.getElementById("pet-event-form");
  const showBtn = document.getElementById("pet-event-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
  if (show) {
    const d = document.getElementById("pet-event-date");
    if (d && !d.value) {
      const t = new Date();
      d.value = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    }
  }
}

export function togglePetVisitForm(show) {
  const formEl = document.getElementById("pet-visit-form");
  const showBtn = document.getElementById("pet-visit-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
}

export function togglePetWeightForm(show) {
  const formEl = document.getElementById("pet-weight-form");
  const showBtn = document.getElementById("pet-weight-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
  if (show) {
    const d = document.getElementById("pet-weight-date");
    if (d && !d.value) {
      const t = new Date();
      d.value = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    }
  }
}

export function togglePetMedForm(show) {
  const formEl = document.getElementById("pet-med-form");
  const showBtn = document.getElementById("pet-med-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
  if (show) {
    const d = document.getElementById("pet-med-start");
    if (d && !d.value) {
      const t = new Date();
      d.value = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    }
  }
}

export async function addPetEvent() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const title = document.getElementById("pet-event-title").value.trim().slice(0, 60);
  const date = dateInputToTs(document.getElementById("pet-event-date").value);
  const repEl = document.getElementById("pet-event-repeat");
  const repeat = repEl && repEl.value === "monthly" || repEl && repEl.value === "yearly" ? repEl.value : "none";
  if (!title) return alert("Введите название события");
  if (!date) return alert("Выберите дату");
  try {
    await addDoc(getPetEventCol(), { petId: p.id, title, date, repeat, createdAt: Date.now() });
    document.getElementById("pet-event-title").value = "";
    document.getElementById("pet-event-date").value = "";
    if (repEl) repEl.value = "none";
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
  const dateEl = document.getElementById("pet-visit-date");
  const date = dateInputToTs(dateEl && dateEl.value);
  if (!date) return alert("Выберите дату визита");
  const reasonEl = document.getElementById("pet-visit-reason");
  const treatEl = document.getElementById("pet-visit-treatment");
  const costEl = document.getElementById("pet-visit-cost");
  const accEl = document.getElementById("pet-visit-account");
  const reason = (reasonEl && reasonEl.value || "").trim().slice(0, 120);
  const treatment = (treatEl && treatEl.value || "").trim().slice(0, 400);
  const costRaw = parseFloat(String((costEl && costEl.value) || "").replace(",", "."));
  const cost = costRaw > 0 ? costRaw : 0;
  const account = ["card", "cash", "savings"].indexOf(accEl && accEl.value) >= 0 ? accEl.value : "card";
  const files = (state.petVisitFiles || []).slice();
  try {
    const data = { petId: p.id, date, reason, treatment, createdAt: Date.now() };
    if (files.length) data.attachments = files;
    if (cost > 0) { data.cost = cost; data.currency = state.currency; data.account = account; }
    const vRef = await addDoc(getPetVisitCol(), data);
    if (cost > 0) {
      try {
        const cat = await ensurePetCategory();
        const opRef = await addDoc(getCol(), {
          account, type: "expense", amount: cost, currency: state.currency,
          note: "Ветеринар: " + (reason || "визит") + " — " + (p.name || "питомец"),
          createdAt: date + 12 * 3600000,
          category: cat.name, categoryId: cat.id, categoryIcon: cat.icon || "paw-print", categoryColor: cat.color || "#ec4899"
        });
        await updateDoc(doc(getPetVisitCol(), vRef.id), { opId: opRef.id });
      } catch (opErr) {
        alert("Визит сохранён, но расход не добавился: " + opErr.message);
      }
    }
    if (dateEl) dateEl.value = "";
    if (reasonEl) reasonEl.value = "";
    if (treatEl) treatEl.value = "";
    if (costEl) costEl.value = "";
    state.petVisitFiles = [];
    togglePetVisitForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removePetVisit(v) {
  if (!confirm("Удалить запись о визите?" + (v.opId ? " Расход в операциях тоже удалится." : ""))) return;
  try {
    if (v.opId) { try { await deleteDoc(doc(getCol(), v.opId)); } catch (e) { /* операция уже удалена */ } }
    await deleteDoc(doc(getPetVisitCol(), v.id));
  } catch (e) { alert("Ошибка: " + e.message); }
}

/* ===== Карточка для печати (PDF) ===== */

function visitDateText(v) {
  const dt = new Date(Number(v.date) || 0);
  return isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function printPetCard() {
  const p = selectedPet();
  if (!p) return;
  const w = window.open("", "_blank");
  if (!w) return alert("Разрешите всплывающие окна, чтобы открыть карточку для печати.");
  const events = state.petEventDocs.filter(e => e.petId === p.id).sort((a, b) => nextPetEventTs(a) - nextPetEventTs(b));
  const visits = state.petVisitDocs.filter(v => v.petId === p.id).sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));
  const weights = (state.petWeightDocs || []).filter(x => x.petId === p.id).sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0));
  const rows = [
    ["Кличка", p.name || "Без имени"],
    ["Возраст", petAgeText(p) || "—"],
    ["Дата рождения", p.birthDate || "—"],
    ["Порода", p.breed || "—"],
    ["Вес", p.weight || "—"],
    ["Номер чипа", p.chip || "—"],
    ["Клеймо / родословная", p.stigma || "—"],
    ["Номер ветпаспорта", p.vetPassport || "—"],
    ["Ветклиника", p.vet || "—"]
  ];
  const repeatText = r => r === "monthly" ? " (каждый месяц)" : r === "yearly" ? " (каждый год)" : "";
  const html = '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Карточка питомца — ' + esc(p.name || "") + '</title>' +
    '<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;margin:28px;line-height:1.45}' +
    'h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:20px 0 8px;padding-bottom:4px;border-bottom:1px solid #cbd5e1}' +
    '.top{display:flex;align-items:center;gap:14px;margin-bottom:14px}.ava{font-size:42px}' +
    'table{width:100%;border-collapse:collapse;font-size:13px}td{padding:5px 6px;border-bottom:1px solid #e2e8f0;vertical-align:top}' +
    'td.k{width:38%;color:#475569}td.v{font-weight:600}.item{padding:6px 0;border-bottom:1px dashed #e2e8f0;font-size:13px}' +
    '.muted{color:#64748b;font-size:12px}.foot{margin-top:22px;font-size:11px;color:#64748b}</style></head><body>' +
    '<div class="top"><span class="ava">' + esc(p.avatar || "🐾") + '</span><div><h1>' + esc(p.name || "Без имени") + '</h1>' +
    '<div class="muted">Карточка питомца · MyCashᵖʳᵒ</div></div></div>' +
    '<table>' + rows.map(r => '<tr><td class="k">' + esc(r[0]) + '</td><td class="v">' + esc(r[1]) + '</td></tr>').join("") + '</table>' +
    '<h2>События</h2>' + (events.length ? events.map(e => '<div class="item"><b>' + esc(e.title || "Событие") + '</b> — ' +
      esc(visitDateText(e)) + esc(repeatText(e.repeat || "none")) + ' · ' + esc(countdownText(nextPetEventTs(e))) + '</div>').join("") : '<div class="muted">Нет событий</div>') +
    '<h2>Журнал визитов к ветеринару</h2>' + (visits.length ? visits.map(v => '<div class="item"><b>' + esc(visitDateText(v)) + '</b>' +
      (v.reason ? ' — ' + esc(v.reason) : '') + (v.treatment ? '<div class="muted">' + esc(v.treatment) + '</div>' : '') +
      (Number(v.cost) > 0 ? '<div class="muted">Стоимость: ' + esc(fmt(Number(v.cost), v.currency || state.currency)) + '</div>' : '') +
      (Array.isArray(v.attachments) && v.attachments.length ? '<div class="muted">Файлов: ' + v.attachments.length + '</div>' : '') + '</div>').join("") : '<div class="muted">Нет визитов</div>') +
    '<h2>История веса</h2>' + (weights.length ? weights.map(x => '<div class="item">' + esc(visitDateText(x)) + ' — <b>' +
      esc((Math.round(Number(x.kg) * 100) / 100).toLocaleString("ru-RU")) + ' кг</b></div>').join("") : '<div class="muted">Нет записей</div>') +
    '<div class="foot">Создано ' + esc(new Date().toLocaleString("ru-RU")) + ' · сохраните в PDF через печать</div>' +
    '</body></html>';
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch (e) { /* окно закрыли */ } }, 300);
}

/* ===== Открытие и подписка ===== */

export function openPets() {
  if (!state.currentUser) return;
  const ov = document.getElementById("pets-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.editingPetId = null;
  state.petAdding = false;
  state.petVisitFiles = [];
  togglePetEventForm(false);
  togglePetVisitForm(false);
  togglePetWeightForm(false);
  togglePetMedForm(false);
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
  state.petVisitFiles = [];
}

export function subscribePets() {
  if (state.unsubPets) { state.unsubPets(); state.unsubPets = null; }
  if (state.unsubPetEvents) { state.unsubPetEvents(); state.unsubPetEvents = null; }
  if (state.unsubPetVisits) { state.unsubPetVisits(); state.unsubPetVisits = null; }
  if (state.unsubPetWeights) { state.unsubPetWeights(); state.unsubPetWeights = null; }
  if (state.unsubPetMeds) { state.unsubPetMeds(); state.unsubPetMeds = null; }
  state.petDocs = []; state.petEventDocs = []; state.petVisitDocs = []; state.petWeightDocs = []; state.petMedDocs = [];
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
  state.unsubPetWeights = onSnapshot(query(getPetWeightCol(), orderBy("date", "asc")), snap => {
    state.petWeightDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petWeights", err));
  state.unsubPetMeds = onSnapshot(query(getPetMedCol(), orderBy("createdAt", "desc")), snap => {
    state.petMedDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petMeds", err));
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

document.getElementById("pet-visit-cancel").onclick = () => { state.petVisitFiles = []; renderVisitFiles(); togglePetVisitForm(false); };

document.getElementById("pet-visit-show").onclick = () => togglePetVisitForm(true);

const petVisitFilesInput = document.getElementById("pet-visit-files");
if (petVisitFilesInput) petVisitFilesInput.addEventListener("change", onPetVisitFilesSelected);

document.getElementById("pet-weight-add").onclick = addPetWeight;

document.getElementById("pet-weight-cancel").onclick = () => togglePetWeightForm(false);

document.getElementById("pet-weight-show").onclick = () => togglePetWeightForm(true);

document.getElementById("pet-weight-remind").onclick = toggleWeightReminder;

document.getElementById("pet-med-add").onclick = addPetMed;

document.getElementById("pet-med-cancel").onclick = () => togglePetMedForm(false);

document.getElementById("pet-med-show").onclick = () => togglePetMedForm(true);
