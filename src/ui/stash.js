/**
 * MyCashᵖʳᵒ: ui/stash.
 */
import { addDoc, collection, db, deleteDoc, doc, onSnapshot, orderBy, query } from "../config/firebase.js";
import { state } from "../state/store.js";
import { opWord } from "./analytics.js";
import { esc, fmt, fmtCompact } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

let stashType = "income";

export const getStashCol = () => collection(db, "users", state.currentUser.uid, "stash");

export function openStash() {
  if (!state.currentUser) return;
  const ov = document.getElementById("stash-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  if (state.unsubStash) { state.unsubStash(); state.unsubStash = null; }
  state.unsubStash = onSnapshot(query(getStashCol(), orderBy("createdAt", "desc")), snap => {
    state.stashDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderStash();
  }, err => console.error("stash", err));
  renderStash();
}

export function closeStash() {
  const ov = document.getElementById("stash-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  if (state.unsubStash) { state.unsubStash(); state.unsubStash = null; }
}

export function renderStash() {
  const total = state.stashDocs.reduce((s, d) => s + (d.type === "income" ? Number(d.amount) || 0 : -(Number(d.amount) || 0)), 0);
  const totalEl = document.getElementById("stash-total");
  if (totalEl) totalEl.textContent = fmtCompact(total);
  const countEl = document.getElementById("stash-count");
  if (countEl) countEl.textContent = state.stashDocs.length ? state.stashDocs.length + " " + opWord(state.stashDocs.length) : "";

  const list = document.getElementById("stash-list");
  if (!list) return;
  list.innerHTML = state.stashDocs.length ? "" : "<div class='stash-empty'>Пока пусто. Добавьте первую операцию.</div>";
  state.stashDocs.forEach(d => {
    const row = document.createElement("div");
    row.className = "stash-op";
    const dt = new Date(d.createdAt || Date.now());
    const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ", " +
      dt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const income = d.type === "income";
    row.innerHTML = "<div class='stash-op-main'><div class='stash-op-cat'>" + esc(d.category || "Другое") + "</div>" +
      "<div class='stash-op-meta'>" + dateStr + (d.note ? " · " + esc(d.note) : "") + "</div></div>" +
      "<div class='stash-op-right'><span class='stash-op-val " + (income ? "inc" : "exp") + "'>" +
      (income ? "+" : "−") + fmt(Number(d.amount) || 0) + "</span>" +
      "<button class='cat-del stash-op-del' aria-label='Удалить'>" + svgIcon("trash-2", 14) + "</button></div>";
    row.querySelector(".stash-op-del").onclick = () => removeStashOp(d.id);
    list.appendChild(row);
  });

  const dl = document.getElementById("stash-cats");
  if (dl) {
    const cats = [...new Set(state.stashDocs.map(d => d.category).filter(Boolean))].slice(0, 30);
    dl.innerHTML = cats.map(c => "<option value=\"" + esc(c) + "\"></option>").join("");
  }
}

export async function addStashOp() {
  if (!state.currentUser) return;
  const amount = parseFloat(document.getElementById("stash-amount").value);
  if (!amount || amount <= 0) return alert("Введите сумму");
  const category = document.getElementById("stash-category").value.trim().slice(0, 40) || "Другое";
  const note = document.getElementById("stash-note").value.trim().slice(0, 80);
  try {
    await addDoc(getStashCol(), { type: stashType, amount, category, note, createdAt: Date.now() });
    document.getElementById("stash-amount").value = "";
    document.getElementById("stash-category").value = "";
    document.getElementById("stash-note").value = "";
    document.getElementById("stash-amount").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function removeStashOp(id) {
  if (!confirm("Удалить операцию из тайника?")) return;
  try { await deleteDoc(doc(getStashCol(), id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

document.getElementById("stash-btn").onclick = openStash;

document.getElementById("stash-close").onclick = closeStash;

document.getElementById("stash-overlay").onclick = (e) => {
  if (e.target.id === "stash-overlay") closeStash();
};

document.getElementById("stash-add").onclick = addStashOp;

["stash-amount", "stash-category", "stash-note"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addStashOp();
  });
});

document.querySelectorAll("#stash-type .seg-btn").forEach(btn => btn.onclick = () => {
  stashType = btn.dataset.stashType;
  document.querySelectorAll("#stash-type .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
});
