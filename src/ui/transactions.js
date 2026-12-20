/**
 * MyCashᵖʳᵒ: ui/transactions.
 */
import { addDoc, deleteDoc, doc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { render } from "./home.js";
import { resolveIconName, svgIcon } from "../utils/icons.js";
import { createRecurringFromForm, deleteRule, syncRecurForm } from "./recurring.js";
import { authorFields } from "../services/author.js";

const ADD_ACCOUNTS = {
  card: { icon: "credit-card", label: "Карта" },
  cash: { icon: "banknote", label: "Наличка" },
  savings: { icon: "piggy-bank", label: "Копилка" }
};

function spawnTypeSparks(btn, type) {
  if (!btn || btn.offsetParent === null) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dir = type === "income" ? -1 : 1;
  const color = type === "income" ? "var(--green)" : "var(--red)";
  for (let i = 0; i < 7; i++) {
    const spark = document.createElement("span");
    spark.className = "add-type-spark";
    const spread = (i - 3) * 6.5 + (Math.random() * 6 - 3);
    const dist = 15 + Math.random() * 14;
    spark.style.setProperty("--dx", spread.toFixed(1) + "px");
    spark.style.setProperty("--dy", (dir * dist).toFixed(1) + "px");
    spark.style.color = color;
    spark.style.animationDelay = (i * 14) + "ms";
    btn.appendChild(spark);
    setTimeout(() => spark.remove(), 780);
  }
}

export function syncAddForm() {
  const accountEl = document.getElementById("account");
  const typeEl = document.getElementById("type");
  const catEl = document.getElementById("category");
  if (!accountEl || !typeEl || !catEl) return;

  const acc = ADD_ACCOUNTS[accountEl.value] || ADD_ACCOUNTS.card;
  const accIco = document.getElementById("add-account-ico");
  const accLabel = document.getElementById("add-account-label");
  if (accIco) {
    accIco.dataset.icon = acc.icon;
    accIco.innerHTML = svgIcon(acc.icon, 15);
  }
  if (accLabel) accLabel.textContent = acc.label;

  const prevActive = document.querySelector("#add-type .add-type-btn.active");
  const prevType = prevActive ? prevActive.dataset.typeVal : "";
  document.querySelectorAll("#add-type .add-type-btn").forEach(btn => {
    const on = btn.dataset.typeVal === typeEl.value;
    btn.classList.toggle("active", on);
    btn.classList.toggle("exp", on && typeEl.value === "expense");
    btn.classList.toggle("inc", on && typeEl.value === "income");
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on && prevType && prevType !== typeEl.value) spawnTypeSparks(btn, typeEl.value);
  });

  const cat = state.categories.find(c => c.id === catEl.value);
  const catIco = document.getElementById("add-cat-ico");
  const catLabel = document.getElementById("add-cat-label");
  const catTile = document.getElementById("add-tile-cat");
  const color = cat && cat.color ? cat.color : "#64748b";
  const iconName = cat ? resolveIconName(cat.icon) : "package";
  if (catIco) {
    catIco.dataset.icon = iconName;
    catIco.innerHTML = svgIcon(iconName, 15);
  }
  if (catLabel) catLabel.textContent = cat ? cat.name : "Выберите";
  if (catTile) catTile.style.setProperty("--cat-color", color);

  const opCurEl = document.getElementById("op-currency");
  if (opCurEl && !opCurEl.dataset.touched) opCurEl.value = state.currency;
  const curCode = opCurEl ? opCurEl.value : state.currency;
  const curEl = document.getElementById("add-cur");
  if (curEl) curEl.textContent = curCode;
  const curLabel = document.getElementById("add-cur-label");
  if (curLabel) curLabel.textContent = curCode;
  const curIco = document.getElementById("add-cur-ico");
  if (curIco) { curIco.dataset.icon = "coins"; curIco.innerHTML = svgIcon("coins", 15); }
}

export function quickTopUp(acc) {
  document.getElementById("account").value = acc;
  document.getElementById("type").value = "income";
  const opCur = document.getElementById("op-currency");
  if (opCur) { opCur.value = state.currency; delete opCur.dataset.touched; }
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
  // Пока блок скрыт (до входа или на другой вкладке), размеров нет — не трогаем кнопки.
  if (!balTrack.clientWidth) return;
  const max = balTrack.scrollWidth - balTrack.clientWidth - 1;
  document.getElementById("bal-prev").disabled = balTrack.scrollLeft <= 0;
  document.getElementById("bal-next").disabled = balTrack.scrollLeft >= max;
  const idx = Math.round(balTrack.scrollLeft / balStep());
  balDots.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("active", i === idx));
}

let balSnapTimer = null;

function balScrollTo(left) {
  // Плавная прокрутка при scroll-snap-type: mandatory откатывается назад,
  // поэтому на время прокрутки отключаем привязку к карточке.
  balTrack.style.scrollSnapType = "none";
  clearTimeout(balSnapTimer);
  balSnapTimer = setTimeout(() => { balTrack.style.scrollSnapType = ""; }, 500);
  balTrack.scrollTo({ left, behavior: "smooth" });
}

export function syncBalDots() {
  if (!balDots) return;
  balDots.innerHTML = "";
  Array.from(balTrack.children).forEach((card, i) => {
    if (card.style.display === "none") return;
    const dot = document.createElement("span");
    dot.className = "dot" + (balDots.children.length === 0 ? " active" : "");
    dot.onclick = () => balScrollTo(i * balStep());
    balDots.appendChild(dot);
  });
}

syncBalDots();

function balGo(dir) {
  const step = balStep();
  const cards = balTrack.querySelectorAll(".bal-card");
  if (!step || !cards.length) return;
  const idx = Math.round(balTrack.scrollLeft / step);
  const next = Math.max(0, Math.min(cards.length - 1, idx + dir));
  balScrollTo(next * step);
}

document.getElementById("bal-prev").onclick = () => balGo(-1);

document.getElementById("bal-next").onclick = () => balGo(1);

balTrack.addEventListener("scroll", updateBalNav);

window.addEventListener("resize", updateBalNav);

// Пересчитываем кнопки, когда лента появляется на экране или меняет размер.
if ("ResizeObserver" in window) new ResizeObserver(updateBalNav).observe(balTrack);

updateBalNav();

document.querySelectorAll("#app-view .tabs .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    state.currentTab = tab.dataset.tab;
    if (state.currentTab !== "all") document.getElementById("account").value = state.currentTab;
    syncAddForm();
    render();
  };
});

document.getElementById("type").onchange = fillCategorySelect;

document.querySelectorAll("#add-type .add-type-btn").forEach(btn => {
  btn.onclick = () => {
    document.getElementById("type").value = btn.dataset.typeVal;
    fillCategorySelect();
  };
});

document.getElementById("account").onchange = syncAddForm;
document.getElementById("category").onchange = syncAddForm;
const opCurSel = document.getElementById("op-currency");
if (opCurSel) opCurSel.onchange = () => { opCurSel.dataset.touched = "1"; syncAddForm(); };
// reset touched on quick top-up? handled in quickTopUp

function closeAddAlert() {
  const modal = document.getElementById("add-alert");
  if (modal) modal.hidden = true;
}

function showAddAlert(opts) {
  const modal = document.getElementById("add-alert");
  if (!modal) return;
  const title = document.getElementById("add-alert-title");
  const text = document.getElementById("add-alert-text");
  const okBtn = document.getElementById("add-alert-ok");
  const cancelBtn = document.getElementById("add-alert-cancel");
  if (title) title.textContent = opts.title || "Добавлено!";
  if (text) text.innerHTML = opts.html || "";
  if (cancelBtn) cancelBtn.hidden = !opts.onCancel;
  modal.hidden = false;
  const onOk = () => { closeAddAlert(); };
  const onCancel = async () => {
    closeAddAlert();
    if (opts.onCancel) await opts.onCancel();
  };
  if (okBtn) {
    okBtn.onclick = onOk;
    setTimeout(() => okBtn.focus(), 60);
  }
  if (cancelBtn) cancelBtn.onclick = onCancel;
  modal.onclick = e => { if (e.target === modal) closeAddAlert(); };
  if (!modal.dataset.escBound) {
    modal.dataset.escBound = "1";
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !modal.hidden) closeAddAlert();
    });
  }
}

document.getElementById("add-btn").onclick = async () => {
  if (!state.currentUser) return;
  const account = document.getElementById("account").value;
  const type = document.getElementById("type").value;
  const amount = parseFloat(document.getElementById("amount").value);
  const currency = (document.getElementById("op-currency") && document.getElementById("op-currency").value) || state.currency;
  const note = document.getElementById("note").value;
  const cat = state.categories.find(c => c.id === document.getElementById("category").value);
  if (!amount || amount <= 0) return alert("Введите сумму");
  if (!cat) return alert("Сначала добавьте категорию в разделе «Категории»");
  try {
    const ref = await addDoc(getCol(), {
      account, type, amount, currency, note, createdAt: Date.now(),
      category: cat ? cat.name : "Другое",
      categoryId: cat ? cat.id : null,
      categoryIcon: cat ? cat.icon : "package",
      categoryColor: cat ? cat.color : "#64748b",
      ...authorFields()
    });
    document.getElementById("amount").value = "";
    document.getElementById("note").value = "";
    const rec = await createRecurringFromForm({ account, type, amount, note, cat });
    const repeatCb = document.getElementById("add-repeat");
    if (repeatCb) repeatCb.checked = false;
    syncRecurForm();
    const accLabel = (ADD_ACCOUNTS[account] || ADD_ACCOUNTS.card).label;
    const sumText = amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + currency;
    const typeText = type === "income" ? "Приход" : "Расход";
    showAddAlert({
      title: "Добавлено!",
      html: typeText + " <b>" + sumText + "</b><br>" + accLabel + " · " + cat.name +
        (rec ? "<br>Повтор каждый месяц, " + rec.day + " числа" + (rec.remind ? " · напомним в день платежа" : "") : ""),
      onCancel: async () => {
        try { await deleteDoc(doc(getCol(), ref.id)); } catch (e) { /* ignore */ }
        if (rec) await deleteRule(rec.id);
      }
    });
    if (document.documentElement.classList.contains("add-window")) {
      const ok = document.getElementById("add-alert-ok");
      if (ok) ok.addEventListener("click", () => {
        window.close();
        setTimeout(() => { if (!window.closed) location.href = new URL("index.html", location.href).href; }, 150);
      }, { once: true });
    }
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
  syncAddForm();
}

export function makeCatOption(c) {
  const o = document.createElement("option");
  o.value = c.id;
  o.textContent = c.name;
  return o;
}

syncAddForm();
