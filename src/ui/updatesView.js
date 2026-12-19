/**
 * MyCashᵖʳᵒ: ui/updatesView.
 */
import { UPDATES } from "../config/content.js";
import { state } from "../state/store.js";
import { ratingRow, renderUpdateRatings } from "./updateVotes.js";
import { esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { initRates } from "./rates.js";

export function renderUpdates() {
  const list = document.getElementById("updates-list");
  if (!list) return;
  list.innerHTML = "";
  UPDATES.forEach((u, idx) => {
    const card = document.createElement("article");
    card.className = "update-card" + (idx === 0 ? " latest" : "");
    const head = document.createElement("div");
    head.className = "update-head";
    head.innerHTML = "<span class='update-badge'>" + esc(u.version) + "</span><span class='update-date'>" + esc(u.date) + "</span>";
    card.appendChild(head);
    if (u.name) {
      const nameEl = document.createElement("div");
      nameEl.className = "update-name";
      nameEl.textContent = u.name;
      card.appendChild(nameEl);
    }
    const items = document.createElement("div");
    items.className = "update-items";
    u.items.forEach(it => {
      const row = document.createElement("div");
      row.className = "update-item";
      row.innerHTML = "<span class='update-ico'>" + svgIcon(it.icon, 18) + "</span>" +
        "<div><div class='update-title'>" + esc(it.title) + "</div><div class='update-text'>" + esc(it.text) + "</div></div>";
      items.appendChild(row);
    });
    card.appendChild(items);
    card.appendChild(ratingRow(u.version));
    list.appendChild(card);
  });
  renderUpdateRatings();
}

export function openUpdates(returnTo) {
  state.updatesReturn = returnTo || "profile";
  ["app-view", "profile-view", "ops-view", "calendar-view", "events-view", "payments-view"].forEach(id => {
    document.getElementById(id).style.display = "none";
  });
  document.getElementById("settings-overlay").style.display = "none";
  document.getElementById("updates-view").style.display = "block";
  renderUpdates();
  window.scrollTo(0, 0);
}

export function closeUpdates() {
  document.getElementById("updates-view").style.display = "none";
  if (state.updatesReturn === "app") {
    document.getElementById("app-view").style.display = "block";
  } else {
    document.getElementById("profile-view").style.display = "block";
    initRates();
  }
  window.scrollTo(0, 0);
}

document.getElementById("menu-updates").onclick = () => openUpdates("profile");

document.getElementById("updates-back").onclick = closeUpdates;
