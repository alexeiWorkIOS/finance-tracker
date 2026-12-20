/**
 * MyCashᵖʳᵒ: services/bans — бан по email, подарки Премиума и обращения в поддержку.
 */
import { addDoc, auth, collection, db, deleteDoc, doc, getDoc, setDoc } from "../config/firebase.js";

export const BAN_SUPPORT_EMAIL = "Viktorkyxlenkov@gmail.com";
export const GIFT_DAYS = [3, 7, 14];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Пять причин блокировки: id и текст для пользователя и админки. */
export const BAN_REASONS = [
  { id: "abuse", label: "Оскорбления и агрессия" },
  { id: "fraud", label: "Мошенничество и обман" },
  { id: "spam", label: "Спам и реклама" },
  { id: "fake", label: "Фейковые данные" },
  { id: "rules", label: "Нарушение правил сервиса" }
];

/** Сроки блокировки: 0 — бессрочно. */
export const BAN_TERMS = [
  { days: 1, label: "1 день" },
  { days: 7, label: "7 дней" },
  { days: 30, label: "30 дней" },
  { days: 0, label: "Навсегда" }
];

export function banReasonText(id) {
  const found = BAN_REASONS.find(r => r.id === id);
  return found ? found.label : "";
}

/** true, если бан ещё действует: срок не вышел или бан бессрочный. */
export function isBanActive(ban, now) {
  if (!ban) return false;
  const until = Number(ban.until) || 0;
  return until === 0 || until > (now || Date.now());
}

export function banUntilText(until) {
  const ts = Number(until) || 0;
  if (!ts) return "навсегда";
  return "до " + new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
}

/** Ключ документа бана: email в нижнем регистре. */
export function emailKey(email) {
  return String(email || "").trim().toLowerCase();
}

/** Пишет действие в журнал блокировок: кто, когда, кого, причина и срок. */
async function writeBanLog(entry) {
  const user = auth.currentUser;
  try {
    await addDoc(collection(db, "banLogs"), {
      ...entry,
      byUid: user ? user.uid : "",
      byEmail: user && user.email ? user.email : "",
      createdAt: Date.now()
    });
  } catch (e) {
    console.warn("ban log", e);
  }
}

/** Возвращает данные бана, если email забанен и срок не вышел, иначе null. */
export async function isEmailBanned(email) {
  const key = emailKey(email);
  if (!key) return null;
  try {
    const snap = await getDoc(doc(db, "bans", key));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return isBanActive(data) ? data : null;
  } catch (e) {
    console.warn("ban check", e);
    return null;
  }
}

/** Блокирует email с причиной и сроком в днях (0 — навсегда). */
export async function banEmail(email, opts) {
  const key = emailKey(email);
  if (!key) throw new Error("Пустой email");
  const reasonId = String((opts && opts.reason) || "");
  const reason = banReasonText(reasonId);
  if (!reason) throw new Error("Выберите причину блокировки");
  const days = Number(opts && opts.days) || 0;
  if (days && !BAN_TERMS.some(t => t.days === days)) throw new Error("Неверный срок блокировки");
  const now = Date.now();
  const until = days ? now + days * DAY_MS : 0;
  const data = { email: key, reason: reasonId, reasonText: reason, days, until, createdAt: now };
  await setDoc(doc(db, "bans", key), data, { merge: true });
  await writeBanLog({ action: "ban", email: key, reason: reasonId, reasonText: reason, days, until });
  return data;
}

export async function unbanEmail(email) {
  const key = emailKey(email);
  if (!key) return;
  await deleteDoc(doc(db, "bans", key));
  await writeBanLog({ action: "unban", email: key });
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
