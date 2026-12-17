/**
 * MyCashᵖʳᵒ: ui/goals.
 */
import { addDoc, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "../config/firebase.js";
import { getGoalCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { esc, fmtShort } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

export function goalWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "цель";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "цели";
  return "целей";
}

export function goalPct(g) {
  const target = Number(g.target) || 0;
  const saved = Math.max(0, Number(g.saved) || 0);
  return target > 0 ? Math.min(100, Math.round(saved / target * 100)) : 0;
}

export function renderGoalSpotlight() {
  const line = document.getElementById("goal-line");
  if (!line) return;
  const completed = state.goalDocs.filter(g => g.completed).sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0))[0];
  const active = state.goalDocs.filter(g => !g.completed).sort((a, b) => goalPct(b) - goalPct(a))[0];
  const label = document.getElementById("goal-line-label");
  const name = document.getElementById("goal-line-name");
  const ico = document.getElementById("goal-line-ico");

  if (completed) {
    if (label) label.textContent = "Главная закрытая цель";
    if (name) name.textContent = completed.name || "Цель";
    if (ico) ico.innerHTML = svgIcon("check", 16);
    line.style.display = "flex";
  } else if (active) {
    if (label) label.textContent = "Цель в работе";
    if (name) name.textContent = (active.name || "Цель") + " · " + goalPct(active) + "%";
    if (ico) ico.innerHTML = svgIcon("target", 16);
    line.style.display = "flex";
  } else {
    line.style.display = "none";
  }
}

export function renderGoals() {
  const active = state.goalDocs.filter(g => !g.completed);
  const closed = state.goalDocs.filter(g => g.completed);
  const totalSaved = active.reduce((s, g) => s + (Number(g.saved) || 0), 0);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  const stripSub = document.getElementById("goals-strip-sub");
  if (stripSub) {
    if (!state.goalDocs.length) stripSub.textContent = "Цели и накопления";
    else if (active.length) {
      const top = active.slice().sort((a, b) => goalPct(b) - goalPct(a))[0];
      stripSub.textContent = active.length + " " + goalWord(active.length) + (top ? " · " + (top.name || "Цель") + " " + goalPct(top) + "%" : "");
    } else {
      stripSub.textContent = "Все цели выполнены 🎉";
    }
  }

  renderGoalSpotlight();

  const list = document.getElementById("goals-list");
  if (!list) return;
  setText("goals-saved", fmtShort(totalSaved));
  setText("goals-active", String(active.length));
  setText("goals-count", state.goalDocs.length ? state.goalDocs.length + " " + goalWord(state.goalDocs.length) : "");

  list.innerHTML = "";
  if (!state.goalDocs.length) {
    list.innerHTML = "<div class='goals-empty'>Целей пока нет.<br>Добавьте первую — например, «Подушка на 3 месяца».</div>";
  } else if (!active.length) {
    list.innerHTML = "<div class='goals-empty'>Активных целей нет.<br>Все цели выполнены — отличная работа!</div>";
  } else {
    active.forEach(g => list.appendChild(goalRow(g)));
  }

  const closedList = document.getElementById("goals-closed-list");
  const toggle = document.getElementById("goals-closed-toggle");
  if (closedList && toggle) {
    closedList.innerHTML = "";
    closedList.style.display = state.goalsShowClosed ? "flex" : "none";
    toggle.style.display = closed.length ? "flex" : "none";
    toggle.textContent = (state.goalsShowClosed ? "Скрыть выполненные" : "Показать выполненные") + " (" + closed.length + ")";
    if (state.goalsShowClosed) closed.forEach(g => closedList.appendChild(goalRow(g)));
  }
}

export function goalRow(g) {
  const completed = !!g.completed;
  const target = Number(g.target) || 0;
  const saved = Math.max(0, Number(g.saved) || 0);
  const pct = goalPct(g);
  const row = document.createElement("div");
  row.className = "goal-row" + (completed ? " closed" : "");
  row.innerHTML = "<div class='goal-top'><div class='goal-name'>" + esc(g.name || "Цель") + "</div>" +
    "<span class='goal-pct'>" + (completed ? "✓ " : "") + pct + "%</span></div>" +
    "<div class='goal-bar'><div class='goal-bar-fill' style='--w:" + pct + "%'></div></div>" +
    "<div class='goal-meta'><span class='goal-saved'>" + (completed ? "выполнено · " : "накоплено ") + fmtShort(saved) + " из " + fmtShort(target) + "</span>" +
    "<span class='goal-actions'>" +
    (completed ? "" :
      "<button class='goal-act add' title='Пополнить' aria-label='Пополнить цель'>" + svgIcon("plus", 16) + "</button>" +
      "<button class='goal-act done' title='Отметить выполненной' aria-label='Отметить выполненной'>" + svgIcon("check", 16) + "</button>") +
    "<button class='goal-act' title='Удалить' aria-label='Удалить цель'>" + svgIcon("trash-2", 15) + "</button>" +
    "</span></div>";

  if (completed) {
    row.querySelector(".goal-act").onclick = () => removeGoal(g);
  } else {
    row.querySelector(".goal-act.add").onclick = () => toggleGoalTopup(g);
    row.querySelector(".goal-act.done").onclick = () => completeGoal(g);
    row.querySelector(".goal-act:last-child").onclick = () => removeGoal(g);
    if (state.goalTopupId === g.id) {
      const wrap = document.createElement("div");
      wrap.className = "goal-topup";
      const inp = document.createElement("input");
      inp.type = "number";
      inp.inputMode = "decimal";
      inp.step = "0.01";
      inp.placeholder = "Сумма пополнения";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "main-btn";
      btn.textContent = "Добавить";
      const apply = () => topUpGoal(g, inp.value);
      btn.onclick = apply;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") apply(); });
      wrap.appendChild(inp);
      wrap.appendChild(btn);
      row.appendChild(wrap);
      setTimeout(() => inp.focus(), 0);
    }
  }
  return row;
}

export function toggleGoalTopup(g) {
  state.goalTopupId = state.goalTopupId === g.id ? null : g.id;
  renderGoals();
}

export async function topUpGoal(g, raw) {
  const amount = parseFloat(raw);
  if (!amount || amount <= 0) return alert("Введите сумму");
  try {
    await updateDoc(doc(getGoalCol(), g.id), { saved: (Number(g.saved) || 0) + amount });
    state.goalTopupId = null;
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function completeGoal(g) {
  if (!confirm("Отметить цель «" + (g.name || "") + "» выполненной?")) return;
  try {
    await updateDoc(doc(getGoalCol(), g.id), { completed: true, completedAt: Date.now() });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removeGoal(g) {
  if (!confirm("Удалить цель «" + (g.name || "") + "»?")) return;
  try { await deleteDoc(doc(getGoalCol(), g.id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

export async function addGoal() {
  if (!state.currentUser) return;
  const name = document.getElementById("goal-name").value.trim().slice(0, 60);
  const target = parseFloat(document.getElementById("goal-target").value);
  if (!name) return alert("Введите название цели");
  if (!target || target <= 0) return alert("Введите целевую сумму");
  try {
    await addDoc(getGoalCol(), { name, target, saved: 0, completed: false, completedAt: null, createdAt: Date.now() });
    document.getElementById("goal-name").value = "";
    document.getElementById("goal-target").value = "";
    document.getElementById("goal-name").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export function openGoals() {
  if (!state.currentUser) return;
  const ov = document.getElementById("goals-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.goalTopupId = null;
  renderGoals();
  const sheet = ov.querySelector(".goals-sheet");
  if (sheet) sheet.scrollTop = 0;
}

export function closeGoals() {
  const ov = document.getElementById("goals-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  state.goalTopupId = null;
}

export function subscribeGoals() {
  if (state.unsubGoals) { state.unsubGoals(); state.unsubGoals = null; }
  state.goalDocs = [];
  renderGoals();
  if (!state.currentUser) return;
  state.unsubGoals = onSnapshot(query(getGoalCol(), orderBy("createdAt", "asc")), snap => {
    state.goalDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderGoals();
  }, err => console.error("goals", err));
}

document.getElementById("open-goals").onclick = openGoals;

document.getElementById("goal-line").onclick = openGoals;

document.getElementById("menu-goals").onclick = openGoals;

document.getElementById("goals-close").onclick = closeGoals;

document.getElementById("goals-overlay").onclick = (e) => {
  if (e.target.id === "goals-overlay") closeGoals();
};

document.getElementById("goal-add").onclick = addGoal;

["goal-name", "goal-target"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addGoal();
  });
});

document.getElementById("goals-closed-toggle").onclick = () => {
  state.goalsShowClosed = !state.goalsShowClosed;
  renderGoals();
};
