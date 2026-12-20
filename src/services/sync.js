/**
 * MyCashᵖʳᵒ: services/sync.
 */
export const syncStorageKey = uid => "syncSpace:" + uid;

import { DEFAULT_CATS } from "../config/constants.js";
import { arrayRemove, arrayUnion, collection, db, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch } from "../config/firebase.js";
import { subscribeData } from "./data.js";
import { state } from "../state/store.js";
import { avatarSvg, currentAvatarId } from "../ui/avatar.js";
import { memberNameOf } from "./author.js";

let lastPublished = "";
let membersCode = "";
let unsubMembers = null;

function memberName(user) {
  return (user && (user.displayName || (user.email || "").split("@")[0])) || "Участник";
}

function publishMemberInfo() {
  if (!state.syncCode || !state.currentUser) return;
  const uid = state.currentUser.uid;
  const name = memberName(state.currentUser);
  const avatar = currentAvatarId();
  const key = state.syncCode + "|" + name + "|" + JSON.stringify(avatar);
  if (key === lastPublished) return;
  lastPublished = key;
  updateDoc(doc(db, "spaces", state.syncCode), { ["membersInfo." + uid]: { name, avatar } }).catch(() => {
    lastPublished = "";
  });
}

function stopMembersListener() {
  if (unsubMembers) { unsubMembers(); unsubMembers = null; }
  membersCode = "";
  state.syncMembersInfo = {};
}

function renderSyncMembers(members, info) {
  const box = document.getElementById("sync-members");
  if (!box) return;
  box.innerHTML = "";
  const myUid = state.currentUser ? state.currentUser.uid : "";
  const uids = Array.isArray(members) ? members.slice() : [];
  if (myUid && !uids.includes(myUid)) uids.unshift(myUid);
  if (!uids.length) { box.style.display = "none"; return; }
  box.style.display = "flex";
  const map = info && typeof info === "object" ? info : {};
  uids.forEach(uid => {
    const data = map[uid] || {};
    const row = document.createElement("div");
    row.className = "sync-member";
    const av = document.createElement("span");
    av.className = "sync-member-av";
    const avatarData = uid === myUid ? currentAvatarId() : data.avatar;
    if (avatarData) {
      av.innerHTML = avatarSvg(avatarData, 28);
    } else {
      av.style.background = "#64748b";
      av.textContent = (data.name || "?").trim().charAt(0).toUpperCase() || "?";
    }
    const name = document.createElement("span");
    name.className = "sync-member-name";
    const nm = uid === myUid ? memberName(state.currentUser) : (data.name || "Участник");
    name.textContent = nm + (uid === myUid ? " (вы)" : "");
    row.appendChild(av);
    row.appendChild(name);
    box.appendChild(row);
  });
}

function subscribeMembers(code) {
  if (membersCode === code && unsubMembers) return;
  stopMembersListener();
  membersCode = code;
  unsubMembers = onSnapshot(doc(db, "spaces", code), snap => {
    if (membersCode !== code) return;
    const data = snap.exists() ? snap.data() : {};
    state.syncMembersInfo = data.membersInfo && typeof data.membersInfo === "object" ? data.membersInfo : {};
    renderSyncMembers(data.members, data.membersInfo);
    window.dispatchEvent(new Event("syncmemberschange"));
  }, () => {
    const box = document.getElementById("sync-members");
    if (box) box.style.display = "none";
  });
}

window.addEventListener("avatarchange", () => {
  lastPublished = "";
  publishMemberInfo();
});

export function updateSyncUI() {
  const active = !!state.syncCode;
  document.getElementById("sync-private").style.display = active ? "none" : "block";
  document.getElementById("sync-active").style.display = active ? "block" : "none";
  if (active) document.getElementById("sync-code-label").textContent = state.syncCode;
  const tag = document.getElementById("menu-sync-tag");
  if (tag) tag.style.display = active ? "inline-flex" : "none";
  if (active) {
    publishMemberInfo();
    subscribeMembers(state.syncCode);
  } else {
    stopMembersListener();
    const box = document.getElementById("sync-members");
    if (box) { box.innerHTML = ""; box.style.display = "none"; }
  }
}

export function makeSyncCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function uniqueSyncCode() {
  for (let i = 0; i < 6; i++) {
    const code = makeSyncCode();
    const snap = await getDoc(doc(db, "spaces", code));
    if (!snap.exists()) return code;
  }
  throw new Error("Не удалось создать код, попробуйте ещё раз");
}

export async function commitWrites(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach(op => batch.set(op.ref, op.data));
    await batch.commit();
  }
}

/** Все разделы, которые становятся общими в синхронизации. Тайник сюда не входит. */
const SYNC_COLLECTIONS = [
  "transactions", "recurring", "debts", "goals", "properties", "propertyBills", "propertyMeters", "propertyRequisites",
  "pets", "petEvents", "petVisits", "petWeights", "petMeds", "cars", "carExpenses", "events", "credits"
];

/** Переносит личные данные аккаунта в общее пространство (все разделы, кроме Тайника). */
export async function copyToSpace(code, merge) {
  const uid = state.currentUser.uid;
  const userCol = name => collection(db, "users", uid, name);
  const spaceCol = name => collection(db, "spaces", code, name);
  const catCol = spaceCol("categories");

  const src = {};
  await Promise.all(["categories", ...SYNC_COLLECTIONS].map(async name => {
    const snap = await getDocs(userCol(name));
    src[name] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }));

  let srcCats = src.categories;
  if (!srcCats.length && !merge) {
    srcCats = DEFAULT_CATS.map((c, i) => ({ ...c, id: "default-" + i, parentId: null, createdAt: Date.now() + i }));
  }

  let existing = [];
  if (merge) {
    const snap = await getDocs(catCol);
    existing = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }

  const catMap = {};
  const catOps = [];
  const addOrMatch = (c, parentId) => {
    let match = existing.find(e => e.type === c.type && e.name === c.name && (e.parentId || null) === parentId);
    if (!match) {
      const ref = doc(catCol);
      const data = {
        name: c.name, type: c.type, icon: c.icon, color: c.color,
        parentId, createdAt: c.createdAt || Date.now()
      };
      catOps.push({ ref, data });
      match = { id: ref.id, ...data };
      existing.push(match);
    }
    catMap[c.id] = match.id;
  };
  srcCats.filter(c => !c.parentId).forEach(c => addOrMatch(c, null));
  srcCats.filter(c => c.parentId).forEach(c => addOrMatch(c, catMap[c.parentId] || null));
  await commitWrites(catOps);

  const maps = { categories: catMap };
  const copyCol = async (name, link) => {
    const col = spaceCol(name);
    const map = {};
    const ops = (src[name] || []).map(item => {
      const { id, ...data } = item;
      if (link) link(data, maps);
      const ref = doc(col);
      map[id] = ref.id;
      return { ref, data };
    });
    maps[name] = map;
    await commitWrites(ops);
  };
  const catLink = (data, m) => { data.categoryId = (data.categoryId && m.categories[data.categoryId]) || null; };
  const authorLink = (data, m) => {
    catLink(data, m);
    if (!data.addedByUid) { data.addedByUid = uid; data.addedByName = memberNameOf(state.currentUser); }
  };
  const propLink = (data, m) => { data.propertyId = (data.propertyId && m.properties[data.propertyId]) || null; };
  const petLink = (data, m) => { data.petId = (data.petId && m.pets[data.petId]) || null; };
  const carLink = (data, m) => { data.carId = (data.carId && m.cars[data.carId]) || null; };

  await copyCol("transactions", authorLink);
  await copyCol("recurring", authorLink);
  await copyCol("debts");
  await copyCol("goals");
  await copyCol("properties");
  await copyCol("propertyBills", propLink);
  await copyCol("propertyMeters", propLink);
  await copyCol("propertyRequisites", propLink);
  await copyCol("pets");
  await copyCol("petEvents", petLink);
  await copyCol("petVisits", (data, m) => {
    petLink(data, m);
    data.opId = (data.opId && m.transactions[data.opId]) || null;
  });
  await copyCol("petWeights", petLink);
  await copyCol("petMeds", petLink);
  await copyCol("cars");
  await copyCol("carExpenses", carLink);
  await copyCol("events");
  await copyCol("credits", catLink);
}

export function persistSyncCode(code) {
  if (!state.currentUser) return;
  updateDoc(doc(db, "profiles", state.currentUser.uid), { syncCode: code || "" }).catch(err => {
    console.error("sync profile code", err);
  });
}

export function activateSyncSpace(code) {
  state.syncCode = code;
  if (state.currentUser) localStorage.setItem(syncStorageKey(state.currentUser.uid), code);
  persistSyncCode(code);
  subscribeData();
  updateSyncUI();
}

export function deactivateSyncSpace() {
  const code = state.syncCode;
  state.syncCode = "";
  if (state.currentUser) {
    localStorage.removeItem(syncStorageKey(state.currentUser.uid));
    persistSyncCode("");
    if (code) {
      updateDoc(doc(db, "spaces", code), { members: arrayRemove(state.currentUser.uid) }).catch(err => {
        console.error("sync leave", err);
      });
    }
  }
  subscribeData();
  updateSyncUI();
}

export async function createSyncSpace() {
  const uid = state.currentUser.uid;
  const code = await uniqueSyncCode();
  const ref = doc(db, "spaces", code);
  await setDoc(ref, {
    code,
    ownerUid: uid,
    createdAt: Date.now(),
    members: [uid],
    imported: { [uid]: true }
  });
  try {
    await copyToSpace(code, false);
  } catch (e) {
    try { await deleteDoc(ref); } catch (_) {}
    throw e;
  }
  activateSyncSpace(code);
}

export async function joinSyncSpace(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Код должен состоять из 6 символов");
  const uid = state.currentUser.uid;
  const ref = doc(db, "spaces", code);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Код не найден");
  const space = snap.data() || {};
  const imported = !!(space.imported && space.imported[uid]);

  if (!imported) {
    await updateDoc(ref, { members: arrayUnion(uid), ["imported." + uid]: true });
    try {
      await copyToSpace(code, true);
    } catch (e) {
      await updateDoc(ref, { members: arrayRemove(uid), ["imported." + uid]: false }).catch(() => {});
      throw e;
    }
  } else if (!(space.members || []).includes(uid)) {
    await updateDoc(ref, { members: arrayUnion(uid) });
  }
  activateSyncSpace(code);
}

export async function withSyncBusy(btn, busyText, fn) {
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = busyText;
  try {
    await fn();
  } catch (e) {
    alert("Синхронизация: " + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}
