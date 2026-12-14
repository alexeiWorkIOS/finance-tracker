/**
 * MyCash: ui/transactions.
 */
import { addDoc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { render } from "./home.js";

export function quickTopUp(acc) {
  document.getElementById("account").value = acc;
  document.getElementById("type").value = "income";
  fillCategorySelect();
  const inp = document.getElementById("amount");
  inp.focus();
  inp.scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("plus-card").onclick = () => quickTopUp("card");

document.getElementById("plus-cash").onclick = () => quickTopUp("cash");

document.getElementById("plus-savings").onclick = () => quickTopUp("savings");

export const balTrack = document.getElementById("bal-track");

export const balDots = document.getElementById("bal-dots");

export function balStep() {
  const card = balTrack.querySelector(".bal-card");
  if (!card) return balTrack.clientWidth;
  const gap = parseFloat(getComputedStyle(balTrack).columnGap) || 0;
  return card.offsetWidth + gap;
}

export function updateBalNav() {
  const max = balTrack.scrollWidth - balTrack.clientWidth - 1;
  document.getElementById("bal-prev").disabled = balTrack.scrollLeft <= 0;
  document.getElementById("bal-next").disabled = balTrack.scrollLeft >= max;
  const idx = Math.round(balTrack.scrollLeft / balStep());
  balDots.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("active", i === idx));
}

Array.from(balTrack.children).forEach((card, i) => {
  const dot = document.createElement("span");
  dot.className = "dot" + (i === 0 ? " active" : "");
  dot.onclick = () => balTrack.scrollTo({ left: i * balStep(), behavior: "smooth" });
  balDots.appendChild(dot);
});

document.getElementById("bal-prev").onclick = () => balTrack.scrollBy({ left: -balStep(), behavior: "smooth" });

document.getElementById("bal-next").onclick = () => balTrack.scrollBy({ left: balStep(), behavior: "smooth" });

balTrack.addEventListener("scroll", updateBalNav);

window.addEventListener("resize", updateBalNav);

updateBalNav();

document.querySelectorAll("#app-view .tabs .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    state.currentTab = tab.dataset.tab;
    if (state.currentTab !== "all") document.getElementById("account").value = state.currentTab;
    render();
  };
});

document.getElementById("type").onchange = fillCategorySelect;

document.getElementById("add-btn").onclick = async () => {
  if (!state.currentUser) return;
  const account = document.getElementById("account").value;
  const type = document.getElementById("type").value;
  const amount = parseFloat(document.getElementById("amount").value);
  const note = document.getElementById("note").value;
  const cat = state.categories.find(c => c.id === document.getElementById("category").value);
  if (!amount || amount <= 0) return alert("Введите сумму");
  if (!cat) return alert("Сначала добавьте категорию в разделе «Категории»");
  try {
    await addDoc(getCol(), {
      account, type, amount, note, createdAt: Date.now(),
      category: cat ? cat.name : "Другое",
      categoryId: cat ? cat.id : null,
      categoryIcon: cat ? cat.icon : "package",
      categoryColor: cat ? cat.color : "#64748b"
    });
    document.getElementById("amount").value = "";
    document.getElementById("note").value = "";
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
};

export function fillCategorySelect() {
  const type = document.getElementById("type").value;
  const sel = document.getElementById("category");
  const prev = sel.value;
  sel.innerHTML = "";
  const roots = state.categories.filter(c => c.type === type && !c.parentId);
  roots.forEach(r => {
    const kids = state.categories.filter(c => c.parentId === r.id);
    sel.appendChild(makeCatOption(r));
    if (!kids.length) return;
    const og = document.createElement("optgroup");
    og.label = "▾ " + r.name;
    kids.forEach(k => {
      const o = makeCatOption(k);
      o.textContent = "↳ " + k.name;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  if (!roots.length) {
    const o = document.createElement("option");
    o.value = "";
    o.textContent = "Нет категорий — добавьте в «Категории»";
    o.disabled = true;
    sel.appendChild(o);
  }
  if (state.categories.some(c => c.id === prev)) sel.value = prev;
}

export function makeCatOption(c) {
  const o = document.createElement("option");
  o.value = c.id;
  o.textContent = c.name;
  return o;
}
