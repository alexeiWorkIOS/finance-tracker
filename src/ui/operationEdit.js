/**
 * MyCashᵖʳᵒ: ui/operationEdit.
 * Редактирование существующей операции: сумма, тип, счёт, категория, валюта, дата и комментарий.
 */
import { deleteDoc, doc, updateDoc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";

const ACC_OPTIONS = ["card", "cash", "savings"];
const CUR_OPTIONS = [
  { value: "₽", label: "₽ Рубль" },
  { value: "$", label: "$ Доллар" },
  { value: "€", label: "€ Евро" },
  { value: "BYN", label: "BYN" }
];

let editing = null;
let initialDate = "";
let saving = false;

const el = id => document.getElementById(id);

function toLocalInput(ms) {
  const d = new Date(Number(ms));
  if (isNaN(d.getTime())) return "";
  const p = n => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
}

function origType() {
  return editing && editing.type === "income" ? "income" : "expense";
}

function curType() {
  const btn = document.querySelector("#op-edit-type .seg-btn.sel");
  return btn && btn.dataset.opType === "income" ? "income" : "expense";
}

function makeCatOption(c, text) {
  const o = document.createElement("option");
  o.value = c.id;
  o.textContent = text;
  return o;
}

function buildCategoryOptions(prefer) {
  const sel = el("op-edit-category");
  if (!sel) return;
  const type = curType();
  const keepAllowed = !!editing && type === origType();
  const prev = prefer != null ? prefer : sel.value;
  const roots = state.categories.filter(c => c.type === type && !c.parentId);
  const idInList = !!editing && state.categories.some(c => c.id === editing.categoryId && c.type === type);
  const needKeep = keepAllowed && !idInList;

  sel.innerHTML = "";
  if (needKeep) {
    const keep = document.createElement("option");
    keep.value = "__keep__";
    keep.textContent = editing.category || "Без категории";
    sel.appendChild(keep);
  }
  roots.forEach(r => {
    sel.appendChild(makeCatOption(r, r.name));
    const kids = state.categories.filter(c => c.parentId === r.id);
    if (!kids.length) return;
    const og = document.createElement("optgroup");
    og.label = "▾ " + r.name;
    kids.forEach(k => og.appendChild(makeCatOption(k, "↳ " + k.name)));
    sel.appendChild(og);
  });
  if (!roots.length && !needKeep) {
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = "Нет категорий — добавьте в «Категории»";
    empty.disabled = true;
    sel.appendChild(empty);
  }

  const values = Array.from(sel.options).filter(o => !o.disabled).map(o => o.value);
  if (prev && values.includes(prev)) sel.value = prev;
  else if (needKeep) sel.value = "__keep__";
  else sel.selectedIndex = Math.max(0, Array.from(sel.options).findIndex(o => !o.disabled));
}

function selectedCategory() {
  if (!editing) return null;
  const value = el("op-edit-category").value;
  if (!value || value === "__keep__") {
    if (curType() === origType() && value === "__keep__") {
      return {
        category: editing.category || "Другое",
        categoryId: editing.categoryId || null,
        categoryIcon: editing.categoryIcon || "package",
        categoryColor: editing.categoryColor || "#64748b"
      };
    }
    return null;
  }
  const cat = state.categories.find(c => c.id === value);
  if (!cat) return null;
  return {
    category: cat.name,
    categoryId: cat.id,
    categoryIcon: cat.icon,
    categoryColor: cat.color
  };
}

function setStatus(text, kind) {
  const s = el("op-edit-status");
  if (!s) return;
  s.textContent = text || "";
  s.className = "op-edit-status" + (kind ? " " + kind : "");
}

export function openOpEdit(d) {
  const ov = el("op-edit-overlay");
  if (!ov || !d) return;
  editing = d;
  saving = false;
  const type = origType();
  const acc = ACC_OPTIONS.includes(d.account) ? d.account : "card";

  el("op-edit-amount").value = d.amount != null ? d.amount : "";
  el("op-edit-note").value = d.note || "";
  ov.querySelectorAll("#op-edit-type .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.opType === type));
  ov.querySelectorAll("#op-edit-account .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.opAccount === acc));

  const curSel = el("op-edit-currency");
  const cur = d.currency || state.currency;
  const opts = CUR_OPTIONS.slice();
  if (cur && !opts.some(o => o.value === cur)) opts.push({ value: cur, label: cur });
  curSel.innerHTML = "";
  opts.forEach(o => {
    const op = document.createElement("option");
    op.value = o.value;
    op.textContent = o.label;
    curSel.appendChild(op);
  });
  curSel.value = cur;
  const sym = el("op-edit-cur-sym");
  if (sym) sym.textContent = curSel.value;

  initialDate = toLocalInput(d.createdAt);
  el("op-edit-date").value = initialDate;

  const catId = state.categories.some(c => c.id === d.categoryId && c.type === type) ? d.categoryId : null;
  buildCategoryOptions(catId || "__keep__");

  setStatus("");
  const saveBtn = el("op-edit-save");
  const delBtn = el("op-edit-delete");
  if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "Сохранить"; }
  if (delBtn) delBtn.disabled = false;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => {
    const a = el("op-edit-amount");
    if (a) { try { a.focus(); a.select(); } catch (_) {} }
  }, 60);
}

export function closeOpEdit() {
  const ov = el("op-edit-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  editing = null;
  saving = false;
}

async function saveOp() {
  if (!editing || saving) return;
  const amountEl = el("op-edit-amount");
  const amount = parseFloat(String(amountEl.value).replace(",", "."));
  if (!amount || amount <= 0) {
    setStatus("Введите сумму больше нуля", "err");
    amountEl.focus();
    return;
  }
  const cat = selectedCategory();
  if (!cat) {
    setStatus("Выберите категорию", "err");
    return;
  }
  const type = curType();
  const accBtn = document.querySelector("#op-edit-account .seg-btn.sel");
  const account = accBtn ? accBtn.dataset.opAccount : (editing.account || "card");
  const currency = el("op-edit-currency").value || editing.currency || state.currency;
  const dateVal = el("op-edit-date").value;
  let createdAt = editing.createdAt || Date.now();
  if (dateVal && dateVal !== initialDate) {
    const t = new Date(dateVal).getTime();
    if (isNaN(t)) { setStatus("Некорректная дата", "err"); return; }
    createdAt = t;
  }
  const note = el("op-edit-note").value.trim();

  saving = true;
  const saveBtn = el("op-edit-save");
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Сохраняю…"; }
  setStatus("");
  try {
    await updateDoc(doc(getCol(), editing.id), {
      account, type, amount, currency, note,
      category: cat.category,
      categoryId: cat.categoryId,
      categoryIcon: cat.categoryIcon,
      categoryColor: cat.categoryColor,
      createdAt,
      updatedAt: Date.now()
    });
    saving = false;
    closeOpEdit();
  } catch (e) {
    saving = false;
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "Сохранить"; }
    setStatus("Не удалось сохранить: " + ((e && e.message) || "ошибка"), "err");
  }
}

async function deleteOp() {
  if (!editing) return;
  if (!confirm("Удалить операцию «" + (editing.category || "Без категории") + "»?")) return;
  const delBtn = el("op-edit-delete");
  if (delBtn) delBtn.disabled = true;
  setStatus("");
  try {
    await deleteDoc(doc(getCol(), editing.id));
    closeOpEdit();
  } catch (e) {
    if (delBtn) delBtn.disabled = false;
    setStatus("Не удалось удалить: " + ((e && e.message) || "ошибка"), "err");
  }
}

(function initOpEdit() {
  const ov = el("op-edit-overlay");
  if (!ov) return;
  const closeBtn = el("op-edit-close");
  if (closeBtn) closeBtn.onclick = closeOpEdit;
  ov.addEventListener("click", e => { if (e.target === ov) closeOpEdit(); });
  ov.querySelectorAll("#op-edit-type .seg-btn").forEach(btn => {
    btn.onclick = () => {
      ov.querySelectorAll("#op-edit-type .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
      const t = btn.dataset.opType;
      let prefer = null;
      if (editing && t === origType()) {
        prefer = state.categories.some(c => c.id === editing.categoryId && c.type === t) ? editing.categoryId : "__keep__";
      }
      buildCategoryOptions(prefer);
    };
  });
  ov.querySelectorAll("#op-edit-account .seg-btn").forEach(btn => {
    btn.onclick = () => ov.querySelectorAll("#op-edit-account .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
  });
  const curSel = el("op-edit-currency");
  if (curSel) curSel.onchange = () => {
    const sym = el("op-edit-cur-sym");
    if (sym) sym.textContent = curSel.value;
  };
  const saveBtn = el("op-edit-save");
  if (saveBtn) saveBtn.onclick = saveOp;
  const delBtn = el("op-edit-delete");
  if (delBtn) delBtn.onclick = deleteOp;
  ov.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target && e.target.tagName === "INPUT") {
      e.preventDefault();
      saveOp();
    }
  });
})();
