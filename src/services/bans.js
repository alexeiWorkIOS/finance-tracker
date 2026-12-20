/**
 * MyCashᵖʳᵒ: services/bans — бан по email, подарки Премиума и обращения в поддержку.
 */
import { addDoc, collection, db, deleteDoc, doc, getDoc, setDoc } from "../config/firebase.js";

export const BAN_SUPPORT_EMAIL = "Viktorkyxlenkov@gmail.com";
export const GIFT_DAYS = [3, 7, 14];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Ключ документа бана: email в нижнем регистре. */
export function emailKey(email) {
  return String(email || "").trim().toLowerCase();
}

/** Возвращает данные бана, если email забанен, иначе null. */
export async function isEmailBanned(email) {
  const key = emailKey(email);
  if (!key) return null;
  try {
    const snap = await getDoc(doc(db, "bans", key));
    return snap.exists() ? (snap.data() || {}) : null;
  } catch (e) {
    console.warn("ban check", e);
    return null;
  }
}

export async function banEmail(email) {
  const key = emailKey(email);
  if (!key) throw new Error("Пустой email");
  await setDoc(doc(db, "bans", key), { email: key, createdAt: Date.now() }, { merge: true });
  return key;
}

export async function unbanEmail(email) {
  const key = emailKey(email);
  if (!key) return;
  await deleteDoc(doc(db, "bans", key));
}

/** Выдаёт Премиум на days дней. Возвращает время окончания (мс). */
export async function grantPremium(uid, days) {
  const d = Number(days) || 0;
  if (!uid || !GIFT_DAYS.includes(d)) throw new Error("Неверный срок подарка");
  const until = Date.now() + d * DAY_MS;
  await setDoc(doc(db, "gifts", uid), { premiumUntil: until, days: d, grantedAt: Date.now() }, { merge: true });
  return until;
}

/** Письмо в поддержку от забаненного пользователя: копия в базе и письмо на почту. */
export async function sendBanAppeal(email, text) {
  const key = emailKey(email);
  const msg = String(text || "").trim().slice(0, 2000);
  let saved = false;
  try {
    await addDoc(collection(db, "banAppeals"), { email: key, text: msg, createdAt: Date.now() });
    saved = true;
  } catch (e) {
    console.warn("appeal save", e);
  }
  let mailed = false;
  try {
    const res = await fetch("https://formsubmit.co/ajax/" + BAN_SUPPORT_EMAIL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "MyCash — обращение забаненного пользователя",
        email: key,
        message: msg,
        _template: "table"
      })
    });
    mailed = !!res && res.ok;
  } catch (e) {
    console.warn("appeal email", e);
  }
  return { saved, mailed };
}
