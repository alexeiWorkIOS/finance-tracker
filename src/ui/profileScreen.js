/**
 * MyCashᵖʳᵒ: ui/profileScreen.
 */
import { WHATS_NEW_VERSION } from "../config/content.js";
import { db, doc, getDoc, updateDoc, updateProfile } from "../config/firebase.js";
import { fillProfileFields, makeUserId } from "../services/data.js";
import { state } from "../state/store.js";
import { openAdmin } from "./admin.js";
import { closeProfileEdit, currentAvatarId, openProfileEdit, saveAvatar, saveAvatarFrame } from "./avatar.js";
import { saveNameStyle } from "./nameStyle.js";
import { saveProfileFlag } from "./profileFlag.js";
import { render } from "./home.js";
import { renderAchievements } from "./achievements.js";
import { syncPremiumUi } from "./premium.js";
import { openUpdates } from "./updatesView.js";
import { svgIcon } from "../utils/icons.js";

async function loadProfileBirthday() {
  if (!state.currentUser) { state.birthday = ""; return; }
  try {
    const snap = await getDoc(doc(db, "profiles", state.currentUser.uid));
    state.birthday = snap.exists() ? String((snap.data() || {}).birthday || "") : "";
  } catch (e) { console.error("profile birthday", e); }
  fillProfileFields();
}

document.getElementById("profile-btn").onclick = () => {
  document.getElementById("app-view").style.display = "none";
  document.getElementById("profile-view").style.display = "block";
  fillProfileFields();
  syncPremiumUi();
  renderAchievements();
  window.scrollTo(0, 0);
  loadProfileBirthday();
};

export const adminShieldBtn = document.getElementById("admin-shield-btn");

if (adminShieldBtn) adminShieldBtn.onclick = openAdmin;

export const hideAmountsBtn = document.getElementById("hide-amounts-btn");

export function syncHideAmountsBtn() {
  if (!hideAmountsBtn) return;
  const name = state.amountsHidden ? "eye-off" : "eye";
  const span = hideAmountsBtn.querySelector("[data-icon]");
  if (span) {
    span.dataset.icon = name;
    span.innerHTML = svgIcon(name, 16);
  } else {
    hideAmountsBtn.innerHTML = svgIcon(name, 16);
  }
  hideAmountsBtn.classList.toggle("active", state.amountsHidden);
  const label = state.amountsHidden ? "Показать суммы" : "Скрыть суммы";
  hideAmountsBtn.title = label;
  hideAmountsBtn.setAttribute("aria-label", label);
}

if (hideAmountsBtn) {
  hideAmountsBtn.onclick = () => {
    state.amountsHidden = !state.amountsHidden;
    localStorage.setItem("hideAmounts", state.amountsHidden ? "1" : "0");
    syncHideAmountsBtn();
    render();
    import("./credits.js").then(m => m.renderCredits()).catch(() => {});
  };
  syncHideAmountsBtn();
}

export function updateBellBadge() {
  const bell = document.getElementById("notify-bell-btn");
  if (bell) bell.classList.toggle("has-badge", localStorage.getItem("whatsNewSeen") !== WHATS_NEW_VERSION);
}

export const notifyBellBtn = document.getElementById("notify-bell-btn");

if (notifyBellBtn) {
  notifyBellBtn.onclick = () => {
    localStorage.setItem("whatsNewSeen", WHATS_NEW_VERSION);
    updateBellBadge();
    openUpdates("app");
  };
  updateBellBadge();
}

document.getElementById("profile-back").onclick = () => {
  document.getElementById("profile-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
};

document.getElementById("profile-avatar").onclick = openProfileEdit;

document.getElementById("profile-edit-close").onclick = closeProfileEdit;

document.getElementById("profile-edit-overlay").onclick = (e) => {
  if (e.target.id === "profile-edit-overlay") closeProfileEdit();
};

document.getElementById("profile-save").onclick = async () => {
  if (!state.currentUser) return;
  const name = document.getElementById("profile-name-input").value.trim().slice(0, 50);
  const birthEl = document.getElementById("profile-birthday-input");
  const birthday = birthEl && /^\d{4}-\d{2}-\d{2}$/.test(birthEl.value) ? birthEl.value : "";
  if (state.chosenAvatar) saveAvatar(state.chosenAvatar);
  saveAvatarFrame(state.chosenFrame);
  saveNameStyle(state.chosenNameStyle);
  saveProfileFlag(state.chosenFlag);
  try {
    await updateProfile(state.currentUser, { displayName: name || null });
    state.birthday = birthday;
    updateDoc(doc(db, "profiles", state.currentUser.uid), { name: name || "Без имени", avatar: currentAvatarId(), avatarFrame: state.avatarFrame || "", nameStyle: state.nameStyle || "auto", countryFlag: state.profileFlag || "none", birthday }).catch(() => {});
    fillProfileFields();
    closeProfileEdit();
    import("./eventsCalendar.js").then(m => m.refreshEventsCalendar()).catch(() => {});
  } catch (e) { alert("Ошибка сохранения имени: " + e.message); }
};

document.getElementById("profile-name-input").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("profile-save").click();
});

document.getElementById("copy-user-id").onclick = async () => {
  if (!state.currentUser) return;
  const id = makeUserId(state.currentUser.uid);
  try {
    await navigator.clipboard.writeText(id);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = id;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const icon = document.querySelector("#copy-user-id .profile-id-copy");
  if (icon) {
    icon.innerHTML = svgIcon("check", 14);
    setTimeout(() => { icon.innerHTML = svgIcon("copy", 14); }, 1500);
  }
};

document.getElementById("cal-back").onclick = () => {
  document.getElementById("calendar-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
};
