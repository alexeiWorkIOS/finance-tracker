/**
 * MyCash: ui/avatar.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";

export const AVATARS = [
  { id: "m1", gender: "male", label: "Мужской 1", c1: "#7dd3fc", c2: "#2563eb", skin: "#f3c7a0", hair: "#3b2a20", shirt: "#1e3a8a" },
  { id: "m2", gender: "male", label: "Мужской 2", c1: "#5eead4", c2: "#0f766e", skin: "#e7b48c", hair: "#1f2937", shirt: "#134e4a" },
  { id: "f1", gender: "female", label: "Женский 1", c1: "#f9a8d4", c2: "#db2777", skin: "#f6c9a8", hair: "#5b3a29", shirt: "#9d174d" },
  { id: "f2", gender: "female", label: "Женский 2", c1: "#c4b5fd", c2: "#6d28d9", skin: "#f8d3b5", hair: "#2f2235", shirt: "#4c1d95" }
];

let avatarUid = 0;

export function avatarStorageKey(uid) {
  return "avatar:" + uid;
}

export function defaultAvatarId() {
  return state.gender === "female" ? "f1" : "m1";
}

export function currentAvatarId() {
  return AVATARS.some(a => a.id === state.avatarId) ? state.avatarId : defaultAvatarId();
}

export function avatarSvg(id, size) {
  const a = AVATARS.find(x => x.id === id) || AVATARS[0];
  const s = size || 52;
  const uid = "pa" + (++avatarUid);
  const backHair = {
    f1: '<path d="M24 43c-2 17 3 31 10 41h32c7-10 12-24 10-41 0-16-11-26-26-26S24 27 24 43z" fill="' + a.hair + '"/>',
    f2: '<path d="M27 45c0-16 10-26 23-26s23 10 23 26c0 8-2 14-5 19-1-8-1-13-2-17-4 3-10 5-16 5s-12-2-16-5c-1 4-1 9-2 17-3-5-5-11-5-19z" fill="' + a.hair + '"/><circle cx="50" cy="14" r="9" fill="' + a.hair + '"/>'
  }[a.id] || "";
  const frontHair = {
    m1: '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + a.hair + '"/>',
    m2: '<path d="M30 42.5c.5-13 9-21.5 20-21.5s19.5 8.5 20 21.5c-2-4-4.5-6-7-6.5-3.5-.7-6.5.5-13 .5s-9.5-1.2-13-.5c-2.5.5-5 2.5-7 6.5z" fill="' + a.hair + '"/><path d="M32 44c0 4 .5 7 1.5 9 .8-3 .8-6 .5-9zM68 44c0 4-.5 7-1.5 9-.8-3-.8-6-.5-9z" fill="' + a.hair + '"/>',
    f1: '<path d="M29 43c1-13 9.5-22 21-22s20 9 21 22c-3-4.5-7-7-11-7.5-3-.4-5.5 1-10 1s-7-1.4-10-1c-4 .5-8 3-11 7.5z" fill="' + a.hair + '"/>',
    f2: '<path d="M29.5 43c.5-13 9-22 20.5-22s20 9 20.5 22c-2.5-5-6.5-7.5-11-8-3-.3-6 .5-9.5.5s-6.5-.8-9.5-.5c-4.5.5-8.5 3-11 8z" fill="' + a.hair + '"/>'
  }[a.id] || "";
  const extra = a.id === "m2"
    ? '<g fill="none" stroke="#1f2937" stroke-width="2" opacity=".9"><circle cx="43" cy="45.5" r="5.3"/><circle cx="57" cy="45.5" r="5.3"/><path d="M48.3 45.5h3.4"/></g>'
    : a.id === "f1"
      ? '<circle cx="36.5" cy="51" r="3.4" fill="#ef7d8a" opacity=".3"/><circle cx="63.5" cy="51" r="3.4" fill="#ef7d8a" opacity=".3"/>'
      : a.id === "f2"
        ? '<circle cx="30.5" cy="55" r="1.7" fill="#fbbf24"/><circle cx="69.5" cy="55" r="1.7" fill="#fbbf24"/>'
        : "";
  const stubble = a.id === "m2" ? '<path d="M35 50c1 8 6 13 15 13s14-5 15-13c-2 4-7 6-15 6s-13-2-15-6z" fill="' + a.hair + '" opacity=".18"/>' : "";
  return '<svg viewBox="0 0 100 100" width="' + s + '" height="' + s + '" fill="none" aria-hidden="true">' +
    '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a.c1 + '"/><stop offset="1" stop-color="' + a.c2 + '"/></linearGradient></defs>' +
    '<rect width="100" height="100" rx="50" fill="url(#' + uid + ')"/>' +
    '<circle cx="80" cy="16" r="30" fill="#fff" opacity=".12"/>' +
    backHair +
    '<path d="M14 100c0-17 15-28 36-28s36 11 36 28z" fill="' + a.shirt + '"/>' +
    '<path d="M43 59h14v13a7 7 0 0 1-14 0z" fill="' + a.skin + '"/>' +
    '<path d="M43 59h14v4c-2 2-5 3-7 3s-5-1-7-3z" fill="#000" opacity=".1"/>' +
    '<circle cx="30.5" cy="47" r="3.3" fill="' + a.skin + '"/><circle cx="69.5" cy="47" r="3.3" fill="' + a.skin + '"/>' +
    '<circle cx="50" cy="44" r="20" fill="' + a.skin + '"/>' +
    frontHair + stubble + extra +
    '<circle cx="43" cy="45.5" r="2" fill="#2a211d"/><circle cx="57" cy="45.5" r="2" fill="#2a211d"/>' +
    '<path d="M39.5 40.5c1.6-1.4 4.4-1.4 6 0M54.5 40.5c1.6-1.4 4.4-1.4 6 0" stroke="' + a.hair + '" stroke-width="1.7" stroke-linecap="round"/>' +
    '<path d="M44.5 52.5c1.8 1.7 3.7 2.5 5.5 2.5s3.7-.8 5.5-2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round"/>' +
    '</svg>';
}

export function renderAvatar() {
  const el = document.getElementById("profile-avatar-img");
  if (el) el.innerHTML = avatarSvg(currentAvatarId(), 52);
}

export function renderAvatarPicker() {
  const grid = document.getElementById("avatar-grid");
  if (!grid) return;
  grid.innerHTML = AVATARS.map(a => {
    const sel = a.id === state.chosenAvatar;
    return '<button class="avatar-opt' + (sel ? " sel" : "") + '" type="button" role="radio" aria-checked="' + sel + '" data-avatar="' + a.id + '" aria-label="' + a.label + '">' +
      '<span class="avatar-opt-img">' + avatarSvg(a.id, 64) + '</span>' +
      '<span class="avatar-opt-label">' + a.label + '</span>' +
      '</button>';
  }).join("");
  grid.querySelectorAll(".avatar-opt").forEach(btn => {
    btn.onclick = () => {
      state.chosenAvatar = btn.dataset.avatar;
      renderAvatarPicker();
    };
  });
}

export function saveAvatar(id) {
  if (!AVATARS.some(a => a.id === id)) return;
  state.avatarId = id;
  if (state.currentUser) localStorage.setItem(avatarStorageKey(state.currentUser.uid), id);
  renderAvatar();
}

export function syncAvatarFromProfile(user) {
  if (!user) return;
  const key = avatarStorageKey(user.uid);
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!state.currentUser || state.currentUser.uid !== user.uid) return;
    const remote = snap.exists() ? snap.data().avatar : "";
    if (remote && AVATARS.some(a => a.id === remote)) {
      state.avatarId = remote;
      localStorage.setItem(key, remote);
      renderAvatar();
      return;
    }
    const local = localStorage.getItem(key);
    if (local && AVATARS.some(a => a.id === local)) {
      updateDoc(doc(db, "profiles", user.uid), { avatar: local }).catch(() => {});
    }
  }).catch(() => {});
}

export function openProfileEdit() {
  const name = (state.currentUser && state.currentUser.displayName) || "";
  const input = document.getElementById("profile-name-input");
  if (input) input.value = name;
  const birthIn = document.getElementById("profile-birthday-input");
  if (birthIn) birthIn.value = state.birthday || "";
  state.chosenAvatar = currentAvatarId();
  renderAvatarPicker();
  document.getElementById("profile-edit-overlay").style.display = "flex";
}

export function closeProfileEdit() {
  const ov = document.getElementById("profile-edit-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
}
