/**
 * MyCashᵖʳᵒ: services/newYear.
 */
import { collection, db, doc, getDoc, limit, onSnapshot, orderBy, query, setDoc, updateDoc } from "../config/firebase.js";
import { makeUserId } from "./data.js";

export const NEW_YEAR = 2027;
export const NEW_YEAR_THANKS = "newYearThanks";
export const NEW_YEAR_SEEN_FIELD = "newYear" + NEW_YEAR + "SeenAt";

const CAMPAIGN_START = new Date(NEW_YEAR, 0, 1, 0, 0, 0, 0).getTime();
// Показываем 1–10 января включительно; зарегистрированным после 10.01.2027 — не показываем.
const CAMPAIGN_END = new Date(NEW_YEAR, 0, 11, 0, 0, 0, 0).getTime();

export function isNewYearCampaignActive(now) {
  const ts = now == null ? Date.now() : Number(now);
  return ts >= CAMPAIGN_START && ts < CAMPAIGN_END;
}

export function isNewYearRegisteredBeforeCutoff(createdAt) {
  const ts = Number(createdAt) || 0;
  return !ts || ts < CAMPAIGN_END;
}

export function newYearSeenKey(uid) {
  return "mycashNewYear" + NEW_YEAR + "Seen:" + uid;
}

export async function loadNewYearProfile(uid) {
  const snap = await getDoc(doc(db, "profiles", uid));
  return snap.exists() ? snap.data() || {} : null;
}

export function markNewYearSeen(uid) {
  return updateDoc(doc(db, "profiles", uid), { [NEW_YEAR_SEEN_FIELD]: Date.now() });
}

export function sendNewYearThanks(user, profileName) {
  const uid = user.uid;
  const fallback = user.email ? String(user.email).split("@")[0] : "";
  const name = String(profileName || user.displayName || fallback || "Пользователь").trim().slice(0, 60) || "Пользователь";
  return setDoc(doc(db, NEW_YEAR_THANKS, uid), {
    uid,
    publicId: makeUserId(uid),
    name,
    email: user.email ? String(user.email).slice(0, 120) : "",
    year: NEW_YEAR,
    createdAt: Date.now()
  });
}

export function subscribeNewYearThanks(callback, onError) {
  const source = query(collection(db, NEW_YEAR_THANKS), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(source, callback, onError);
}
