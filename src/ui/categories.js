/**
 * MyCashᵖʳᵒ: ui/categories.
 */
import { AGE18_COLOR, AGE18_ICON, COLORS, DEFAULT_CATS, ICONS } from "../config/constants.js";
import { addDoc, db, doc, updateDoc, writeBatch } from "../config/firebase.js";
import { getCatCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { resolveIconName, svgIcon } from "../utils/icons.js";

export async function seedCategories() {
  if (localStorage.getItem("catsSeeded:" + state.currentUser.uid)) return;
  const batch = writeBatch(db);
  const base = Date.now();
  DEFAULT_CATS.forEach((c, i) => {
    const ref = doc(getCatCol());
    batch.set(ref, { ...c, parentId: null, createdAt: base + i });
  });
  try {
    await batch.commit();
    localStorage.setItem("catsSeeded:" + state.currentUser.uid, "1");
  } catch (e) { console.error("seed categories", e); }
}

export function sortedCats(list) {
  return list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export function renderCatList() {
  const listEl = document.getElementById("cat-list");
  listEl.innerHTML = "";
  const items = state.categories.filter(c => c.type === state.catType);
  const roots = sortedCats(items.filter(c => !c.parentId));
  if (!roots.length) listEl.innerHTML = "<div class='empty'>Категорий пока нет</div>";
  roots.forEach(r => {
    listEl.appendChild(catRow(r, false));
    sortedCats(items.filter(c => c.parentId === r.id)).forEach(k => listEl.appendChild(catRow(k, true)));
  });
}

export function catRow(c, isSub) {
  const row = document.createElement("div");
  row.className = "cat-row" + (isSub ? " cat-sub" : "");
  const ico = document.createElement("span");
  ico.className = "cat-ico";
  ico.style.background = (c.color || "#64748b") + "22";
  ico.style.color = c.color || "#64748b";
  ico.innerHTML = svgIcon(resolveIconName(c.icon), 18);
  const name = document.createElement("span");
  name.className = "cat-name";
  name.textContent = (isSub ? "↳ " : "") + c.name;
  const del = document.createElement("button");
  del.className = "cat-del";
  del.innerHTML = svgIcon("trash-2", 15);
  del.onclick = (e) => { e.stopPropagation(); removeCategory(c); };
  row.appendChild(ico);
  row.appendChild(name);
  row.appendChild(del);
  row.onclick = () => openCatForm(c);
  return row;
}

export async function removeCategory(c) {
  const kids = state.categories.filter(x => x.parentId === c.id);
  const msg = "Удалить категорию «" + c.name + "»" + (kids.length ? " вместе с подкатегориями (" + kids.length + ")" : "") + "?";
  if (!confirm(msg)) return;
  const batch = writeBatch(db);
  kids.forEach(k => batch.delete(doc(getCatCol(), k.id)));
  batch.delete(doc(getCatCol(), c.id));
  try { await batch.commit(); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

export function openCatForm(c) {
  const editing = !!c;
  document.getElementById("cat-edit-id").value = editing ? c.id : "";
  document.getElementById("cat-name").value = editing ? c.name : "";
  document.getElementById("cat-form").style.display = "block";
  state.selectedIcon = editing ? resolveIconName(c.icon) : (state.catType === "income" ? "wallet" : "shopping-cart");
  state.selectedColor = editing ? (c.color || "#22c55e") : "#22c55e";
  if (state.selectedIcon === AGE18_ICON) state.selectedColor = AGE18_COLOR;
  const parentSel = document.getElementById("cat-parent");
  parentSel.innerHTML = "";
  const none = document.createElement("option");
  none.value = "";
  none.textContent = "Без родителя (основная категория)";
  parentSel.appendChild(none);
  const hasKids = editing && state.categories.some(x => x.parentId === c.id);
  sortedCats(state.categories.filter(x => x.type === state.catType && !x.parentId && (!editing || x.id !== c.id))).forEach(r => {
    const o = document.createElement("option");
    o.value = r.id;
    o.textContent = "↳ " + r.icon + " " + r.name;
    parentSel.appendChild(o);
  });
  parentSel.value = editing && c.parentId ? c.parentId : "";
  parentSel.disabled = hasKids;
  buildIconPicker();
  buildColorPicker();
  document.getElementById("cat-name").focus();
  document.getElementById("cat-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

export function buildIconPicker() {
  const grid = document.getElementById("cat-icons");
  grid.innerHTML = "";
  const names = [AGE18_ICON, ...ICONS.filter(name => name !== AGE18_ICON)];
  names.forEach(name => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn" + (name === state.selectedIcon ? " sel" : "");
    b.title = name === AGE18_ICON ? "18+" : name;
    b.innerHTML = svgIcon(name, 20);
    b.onclick = () => {
      const prevIcon = state.selectedIcon;
      state.selectedIcon = name;
      if (name === AGE18_ICON) state.selectedColor = AGE18_COLOR;
      else if (prevIcon === AGE18_ICON && state.selectedColor === AGE18_COLOR) state.selectedColor = "#22c55e";
      buildIconPicker();
      buildColorPicker();
    };
    grid.appendChild(b);
  });
}

export function buildColorPicker() {
  const row = document.getElementById("cat-colors");
  const lockNote = document.getElementById("cat-color-lock");
  row.innerHTML = "";
  row.classList.toggle("locked", state.selectedIcon === AGE18_ICON);
  if (lockNote) lockNote.style.display = state.selectedIcon === AGE18_ICON ? "block" : "none";

  if (state.selectedIcon === AGE18_ICON) {
    state.selectedColor = AGE18_COLOR;
    const b = document.createElement("span");
    b.className = "color-btn sel";
    b.style.background = AGE18_COLOR;
    b.title = "Красный — фиксированный цвет";
    row.appendChild(b);
    return;
  }

  COLORS.forEach(col => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "color-btn" + (col === state.selectedColor ? " sel" : "");
    b.dataset.color = col;
    b.style.background = col;
    b.onclick = () => { state.selectedColor = col; buildColorPicker(); };
    row.appendChild(b);
  });

  const isCustom = !COLORS.includes(state.selectedColor);
  const custom = document.createElement("label");
  custom.className = "color-btn custom" + (isCustom ? " sel" : "");
  custom.title = "Свой цвет";
  custom.setAttribute("aria-label", "Свой цвет");
  if (isCustom) custom.style.background = state.selectedColor;

  const input = document.createElement("input");
  input.type = "color";
  input.value = state.selectedColor;
  input.setAttribute("aria-label", "Выбрать свой цвет");
  input.addEventListener("input", () => {
    state.selectedColor = input.value;
    custom.style.background = state.selectedColor;
    row.querySelectorAll(".color-btn[data-color]").forEach(b => {
      b.classList.toggle("sel", b.dataset.color === state.selectedColor);
    });
    custom.classList.toggle("sel", !COLORS.includes(state.selectedColor));
  });
  custom.appendChild(input);
  row.appendChild(custom);
}

export function hideCatForm() {
  document.getElementById("cat-form").style.display = "none";
  document.getElementById("cat-edit-id").value = "";
  document.getElementById("cat-name").value = "";
}

document.getElementById("cat-save").onclick = async () => {
  if (!state.currentUser) return;
  const name = document.getElementById("cat-name").value.trim();
  if (!name) return alert("Введите название категории");
  const parentId = document.getElementById("cat-parent").value || null;
  const editId = document.getElementById("cat-edit-id").value;
  const color = state.selectedIcon === AGE18_ICON ? AGE18_COLOR : state.selectedColor;
  const data = { name, type: state.catType, icon: state.selectedIcon, color, parentId };
  try {
    if (editId) await updateDoc(doc(getCatCol(), editId), data);
    else await addDoc(getCatCol(), { ...data, createdAt: Date.now() });
    hideCatForm();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
};

document.getElementById("cat-cancel").onclick = hideCatForm;

document.getElementById("cat-add-toggle").onclick = () => {
  if (document.getElementById("cat-form").style.display === "block") hideCatForm();
  else openCatForm(null);
};

document.getElementById("menu-cats").onclick = () => {
  document.getElementById("cat-overlay").style.display = "flex";
  renderCatList();
  hideCatForm();
};

document.getElementById("cat-close").onclick = () => { document.getElementById("cat-overlay").style.display = "none"; };

document.getElementById("cat-overlay").onclick = (e) => {
  if (e.target.id === "cat-overlay") document.getElementById("cat-overlay").style.display = "none";
};

document.querySelectorAll("#cat-type-tabs .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll("#cat-type-tabs .tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    state.catType = tab.dataset.catType;
    renderCatList();
    hideCatForm();
  };
});
