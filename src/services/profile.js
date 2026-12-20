/**
 * MyCashᵖʳᵒ: services/profile.
 */
import { db, doc, increment, runTransaction, updateDoc } from "../config/firebase.js";
import { makeUserId } from "./data.js";
import { persistSyncCode } from "./sync.js";
import { state } from "../state/store.js";

export async function registerUserProfile(user) {
  const now = Date.now();
  const publicId = makeUserId(user.uid);
  const name = String(user.displayName || (user.email ? user.email.split("@")[0] : "") || "Без имени").slice(0, 60);
  try {
    await runTransaction(db, async tx => {
      const profRef = doc(db, "profiles", user.uid);
      const prof = await tx.get(profRef);
      const mailPatch = user.email ? { email: user.email } : {};
      if (prof.exists()) {
        tx.set(profRef, { publicId, name, lastSeen: now, ...mailPatch }, { merge: true });
        return;
      }
      const statRef = doc(db, "stats", "users");
      const stat = await tx.get(statRef);
      const current = stat.exists() ? Number(stat.data().count) || 0 : 0;
      tx.set(profRef, { publicId, name, createdAt: now, lastSeen: now, totalTime: 0, ...mailPatch });
      tx.set(statRef, { count: current + 1, updatedAt: now }, { merge: true });
    });
    if (state.syncCode) persistSyncCode(state.syncCode);
    return true;
  } catch (e) {
    console.error("register profile", e);
    return false;
  }
}

export function currentProfileRef() {
  return state.currentUser ? doc(db, "profiles", state.currentUser.uid) : null;
}

export function computeBalances() {
  const sums = { card: 0, cash: 0, savings: 0 };
  state.allDocs.forEach(d => {
    const acc = sums[d.account] !== undefined ? d.account : "card";
    sums[acc] += (d.type === "income" ? 1 : -1) * (Number(d.amount) || 0);
  });
  const round = n => Math.round(n * 100) / 100;
  const card = round(sums.card), cash = round(sums.cash), savings = round(sums.savings);
  return { card, cash, savings, total: round(card + cash + savings) };
}

export function publishBalance(force) {
  const ref = currentProfileRef();
  if (!ref) return;
  const balances = computeBalances();
  const key = JSON.stringify(balances) + "|" + state.currency;
  if (!force && key === state.lastPublishedBalances) return;
  state.lastPublishedBalances = key;
  updateDoc(ref, {
    balances,
    balance: balances.total,
    balanceScope: state.syncCode ? "space" : "personal",
    currency: state.currency
  }).catch(e => {
    console.error("publish balance", e);
    state.lastPublishedBalances = "";
  });
}

export function publishRecentOps() {
  const ref = currentProfileRef();
  if (!ref) return;
  const ops = (state.allDocs || [])
    .slice()
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .slice(0, 5)
    .map(d => ({
      type: d.type === "income" ? "income" : "expense",
      amount: Number(d.amount) || 0,
      category: String(d.category || "Другое").slice(0, 60),
      account: d.account || "card",
      note: String(d.note || "").slice(0, 120),
      createdAt: Number(d.createdAt) || 0,
      currency: d.currency || state.currency
    }));
  const key = JSON.stringify(ops);
  if (key === state.lastPublishedOps) return;
  state.lastPublishedOps = key;
  updateDoc(ref, { recentOps: ops, recentOpsAt: Date.now() }).catch(e => {
    console.error("publish recent ops", e);
    state.lastPublishedOps = "";
  });
}

export function sendSessionTime(ms) {
  const ref = currentProfileRef();
  if (!ref || ms < 1000) return;
  updateDoc(ref, { totalTime: increment(ms), lastSeen: Date.now() }).catch(e => console.error("session time", e));
}

export function markSeen() {
  const ref = currentProfileRef();
  if (ref) updateDoc(ref, { lastSeen: Date.now() }).catch(() => {});
}

export function startSessionTracking() {
  stopSessionTracking();
  state.activeSince = document.visibilityState === "visible" ? Date.now() : 0;
  state.sessionTimer = setInterval(() => {
    if (!state.currentUser) return;
    if (document.visibilityState !== "visible") { state.activeSince = 0; return; }
    const now = Date.now();
    if (!state.activeSince) state.activeSince = now;
    const elapsed = now - state.activeSince;
    state.activeSince = now;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }, 30000);
  markSeen();
}

export function stopSessionTracking() {
  if (state.sessionTimer) { clearInterval(state.sessionTimer); state.sessionTimer = null; }
  if (state.activeSince && document.visibilityState === "visible") {
    const elapsed = Date.now() - state.activeSince;
    state.activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  } else {
    state.activeSince = 0;
  }
}

document.addEventListener("visibilitychange", () => {
  if (!state.currentUser) return;
  if (document.visibilityState === "visible") {
    state.activeSince = Date.now();
    markSeen();
  } else if (state.activeSince) {
    const elapsed = Date.now() - state.activeSince;
    state.activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }
});

window.addEventListener("pagehide", () => {
  if (state.activeSince && state.currentUser) {
    const elapsed = Date.now() - state.activeSince;
    state.activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }
});
