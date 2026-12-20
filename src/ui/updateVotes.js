/**
 * MyCashᵖʳᵒ: ui/updateVotes.
 */
import { APP_VERSION } from "../config/content.js";
import { collection, db, deleteDoc, doc, onSnapshot, setDoc } from "../config/firebase.js";
import { getCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { openOps } from "./operations.js";
import { openOpEdit } from "./operationEdit.js";
import { opAuthorName } from "../services/author.js";
import { esc, fmt } from "../utils/format.js";
import { resolveIconName, svgIcon } from "../utils/icons.js";

let voteStats = {}, myVotes = {}, voteUnsubs = {};

export const ratingKey = version => String(version).replace(/\./g, "-");

export function ratingValue(version) {
  const val = myVotes[ratingKey(version)];
  return val === 1 || val === -1 ? val : 0;
}

export function subscribeUpdateVotes(version) {
  if (!state.currentUser) return;
  const key = ratingKey(version);
  if (voteUnsubs[key]) return;
  voteUnsubs[key] = onSnapshot(collection(db, "updateVotes", key, "votes"), snap => {
    let likes = 0, dislikes = 0, mine = 0;
    snap.forEach(d => {
      const val = d.data() ? d.data().value : 0;
      if (val === 1) likes++;
      else if (val === -1) dislikes++;
      if (state.currentUser && d.id === state.currentUser.uid && (val === 1 || val === -1)) mine = val;
    });
    voteStats[key] = { likes, dislikes };
    myVotes[key] = mine;
    renderUpdateRatings();
  }, err => console.error("update votes", err));
}

export function unsubscribeUpdateVotes() {
  Object.keys(voteUnsubs).forEach(key => {
    try { voteUnsubs[key](); } catch (_) {}
  });
  voteUnsubs = {};
  voteStats = {};
  myVotes = {};
  renderUpdateRatings();
}

export function setUpdateRating(version, value) {
  if (!state.currentUser || (value !== 1 && value !== -1)) return;
  const key = ratingKey(version);
  const mine = ratingValue(version);
  const next = mine === value ? 0 : value;
  const stats = voteStats[key] || { likes: 0, dislikes: 0 };
  const likes = stats.likes - (mine === 1 ? 1 : 0) + (next === 1 ? 1 : 0);
  const dislikes = stats.dislikes - (mine === -1 ? 1 : 0) + (next === -1 ? 1 : 0);
  voteStats[key] = { likes: Math.max(0, likes), dislikes: Math.max(0, dislikes) };
  myVotes[key] = next;
  renderUpdateRatings();
  const ref = doc(db, "updateVotes", key, "votes", state.currentUser.uid);
  const op = next ? setDoc(ref, { value: next, updatedAt: Date.now() }, { merge: true }) : deleteDoc(ref);
  op.catch(e => {
    console.error("save rating", e);
    if (myVotes[key] === next) {
      myVotes[key] = mine;
      voteStats[key] = stats;
      renderUpdateRatings();
    }
  });
}

export function ratingRow(version) {
  const row = document.createElement("div");
  row.className = "rate-row";
  row.dataset.rateVersion = version;
  row.innerHTML = "<div class='rate-actions'>" +
    "<button type='button' class='rate-btn like' data-rate='1' aria-label='Нравится'>" + svgIcon("thumbs-up", 18) + "</button>" +
    "<span class='rate-count' aria-live='polite'>0</span>" +
    "<button type='button' class='rate-btn dislike' data-rate='-1' aria-label='Не нравится'>" + svgIcon("thumbs-down", 18) + "</button>" +
    "</div>";
  return row;
}

export function renderUpdateRatings() {
  document.querySelectorAll(".rate-row[data-rate-version]").forEach(row => {
    const key = ratingKey(row.dataset.rateVersion);
    const val = ratingValue(row.dataset.rateVersion);
    const stats = voteStats[key] || { likes: 0, dislikes: 0 };
    row.querySelectorAll(".rate-btn").forEach(btn => {
      const on = Number(btn.dataset.rate) === val;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const count = row.querySelector(".rate-count");
    if (count) {
      const total = stats.likes + stats.dislikes;
      count.textContent = total.toLocaleString("ru-RU");
      count.classList.toggle("pos", stats.likes > stats.dislikes);
      count.classList.toggle("neg", stats.dislikes > stats.likes);
      count.title = stats.likes + " нравится · " + stats.dislikes + " не нравится";
    }
  });
}

document.addEventListener("click", e => {
  const btn = e.target.closest(".rate-btn[data-rate]");
  if (!btn) return;
  const row = btn.closest(".rate-row[data-rate-version]");
  if (!row) return;
  setUpdateRating(row.dataset.rateVersion, Number(btn.dataset.rate));
});

(function initWhatsNewRating() {
  const box = document.getElementById("whats-new-rate");
  if (!box) return;
  box.appendChild(ratingRow(APP_VERSION));
  renderUpdateRatings();
})();

export function opRow(d, withDelete) {
  const dt = new Date(d.createdAt);
  const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ", " +
    dt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const accMeta = { card: ["credit-card", "Карта"], cash: ["banknote", "Наличка"], savings: ["piggy-bank", "Копилка"] }[d.account || "card"] || ["credit-card", "Карта"];
  const badge = "<span class='badge'>" + svgIcon(accMeta[0], 12) + accMeta[1] + "</span>";
  const color = d.categoryColor || "#64748b";
  const iconName = resolveIconName(d.categoryIcon);
  const edit = withDelete ? "<button type='button' class='op-edit-btn' aria-label='Редактировать операцию' title='Редактировать'>" + svgIcon("pencil", 14) + "</button>" : "";
  const del = withDelete ? "<button type='button' class='del' aria-label='Удалить' title='Удалить'>" + svgIcon("trash-2", 14) + "</button>" : "";
  const author = opAuthorName(d);
  const by = author ? "<div class='op-by' title='Кто добавил операцию'><span class='op-by-ico'>" + svgIcon("user", 11) + "</span>Добавил: <b>" + esc(author) + "</b></div>" : "";
  const row = document.createElement("div");
  row.className = "item" + (withDelete ? " item-editable" : " item-click");
  row.innerHTML = "<div class='item-main'><div class='item-left'><span class='cat-ico sm' style='background:" + color + "22;color:" + color + "'>" + svgIcon(iconName, 16) + "</span>" +
    "<div><div class='cat'>" + esc(d.category) + badge + "</div><div class='date'>" + dateStr + "</div>" + by + "</div></div>" +
    "<div style='display:flex;align-items:center;'><span class='" + (d.type === "income" ? "inc" : "exp") + "'>" +
    (d.type === "income" ? "+" : "-") + fmt(d.amount, d.currency || state.currency) + "</span>" + edit + del + "</div></div>" +
    (d.note ? "<div class='item-note'>" + esc(d.note) + "</div>" : "");
  if (withDelete) {
    row.querySelector(".del").onclick = (e) => {
      e.stopPropagation();
      if (d.transferId) {
        state.allDocs.filter(x => x.transferId === d.transferId).forEach(x => {
          deleteDoc(doc(getCol(), x.id)).catch(() => {});
        });
      } else {
        deleteDoc(doc(getCol(), d.id));
      }
    };
    const editBtn = row.querySelector(".op-edit-btn");
    if (editBtn) editBtn.onclick = (e) => {
      e.stopPropagation();
      openOpEdit(d);
    };
    row.onclick = () => openOpEdit(d);
  } else {
    row.onclick = openOps;
  }
  return row;
}
