"use strict";

/**
 * MyCashᵖʳᵒ: отправка push-уведомлений из GitHub Actions.
 *
 * Режимы (первый аргумент):
 *   reminders   — ежедневное напоминание и напоминания по коммуналке
 *   suggestions — push администратору о новом сообщении об ошибке и автору об ответе
 *   all         — оба режима (по умолчанию)
 *
 * Нужны переменные окружения:
 *   FIREBASE_SERVICE_ACCOUNT — JSON ключа сервисного аккаунта Firebase
 */

const admin = require("firebase-admin");

const APP_URL = (process.env.PUSH_APP_URL || "https://alexeiworkios.github.io/finance-tracker/").replace(/\/+$/, "/");
const ICON = APP_URL + "icons/icon-192.png?v=20261230c";
const ADMIN_PUBLIC_ID = "MC-8FA9UKWD";
const ADMIN_REPLY_NAME = "Администратор MyCashᵖʳᵒ";

/* Окно проверки сообщений об ошибках: не отправляем push по старым записям. */
const SUGGESTION_WINDOW_MS = 6 * 60 * 60 * 1000;

/* Окно проверки сообщений чата: старые сообщения без pushSentAt не трогаем. */

function initDb() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT не задан");
  let creds;
  try {
    creds = JSON.parse(raw);
  } catch (e) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT — не JSON: " + e.message);
  }
  admin.initializeApp({ credential: admin.credential.cert(creds) });
  return admin.firestore();
}

function parseTime(value, fallback) {
  const source = String(value || "") || String(fallback || "10:00");
  const match = /^(\d{1,2}):(\d{2})$/.exec(source);
  if (!match) return { hour: 10, minute: 0 };
  return {
    hour: Math.min(23, Math.max(0, Number(match[1]) || 0)),
    minute: Math.min(59, Math.max(0, Number(match[2]) || 0))
  };
}

function localNow(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date).reduce((acc, part) => {
    if (part.type !== "literal") acc[part.type] = part.value;
    return acc;
  }, {});
  return {
    date: parts.year + "-" + parts.month + "-" + parts.day,
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute)
  };
}

function shouldSend(now, day, time, lastSent) {
  if (lastSent === now.date) return false;
  if (day != null && Number(day) !== now.day) return false;
  const target = parseTime(time, "10:00");
  return now.hour * 60 + now.minute >= target.hour * 60 + target.minute;
}

function shortenText(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

function isDeadToken(error) {
  const code = error && error.code;
  return code === "messaging/registration-token-not-registered" ||
    code === "messaging/invalid-registration-token";
}

/* Токены всех устройств пользователя. token — старый одиночный токен. */
function tokensOf(data) {
  const list = Array.isArray(data.tokens) ? data.tokens.filter(t => typeof t === "string" && t) : [];
  if (data.token && !list.includes(data.token)) list.push(data.token);
  return [...new Set(list)];
}

function deadTokensPatch(dead, legacyToken) {
  if (!dead.length) return null;
  const patch = {
    tokens: admin.firestore.FieldValue.arrayRemove(...dead),
    updatedAt: Date.now()
  };
  if (legacyToken && dead.includes(legacyToken)) patch.token = null;
  return patch;
}

/* Где лежат общие коллекции пользователя (pets, petEvents, petMeds, cars, events,
   recurring): в общем пространстве spaces/<code> или в личных users/<uid>.
   Код общего пространства хранится в profiles/<uid>.syncCode. */
async function dataBaseFor(db, uid) {
  const personal = { root: db.collection("users").doc(uid), owner: uid };
  let code = "";
  try {
    const prof = await db.collection("profiles").doc(uid).get();
    if (prof.exists) code = String(prof.data().syncCode || "").trim().toUpperCase();
  } catch (e) {
    console.error("profile load failed for " + uid, e);
    return personal;
  }
  if (!code) return personal;
  try {
    const space = await db.collection("spaces").doc(code).get();
    const members = space.exists ? (space.data().members || []) : [];
    if (space.exists && members.includes(uid)) {
      return { root: db.collection("spaces").doc(code), owner: code };
    }
  } catch (e) {
    console.error("space load failed for " + code, e);
  }
  return personal;
}

function colIn(base, name) {
  return base.root.collection(name);
}

function sendPush(token, title, body, tag) {
  return admin.messaging().send({
    token,
    notification: { title, body },
    data: { tag: "mycash-" + tag, url: APP_URL },
    webpush: {
      fcmOptions: { link: APP_URL },
      headers: { Urgency: "high", TTL: "86400" },
      notification: {
        icon: ICON,
        badge: ICON,
        tag: "mycash-" + tag
      }
    }
  });
}

/* ===== Напоминания ===== */

/* Напоминания машины: сроки по датам и замена масла по пробегу. */
const CAR_DATE_REMINDERS = [
  { field: "osago", label: "ОСАГО" },
  { field: "tech", label: "Техосмотр" },
  { field: "tires", label: "Шины" }
];
const CAR_DAY_STEPS = [30, 14, 7, 3, 1, 0];
const CAR_KM_STEPS = [1000, 500, 100, 0];

function daysUntil(dateStr, now) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!m) return null;
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const base = Date.UTC(Number(now.date.slice(0, 4)), Number(now.date.slice(5, 7)) - 1, Number(now.date.slice(8, 10)));
  return Math.round((target - base) / 86400000);
}

function dayText(days) {
  if (days < 0) return "просрочено на " + Math.abs(days) + " дн.";
  if (days === 0) return "сегодня";
  if (days === 1) return "завтра";
  return "через " + days + " дн.";
}

function buildCarQueue(data, now, cars) {
  const queue = [];
  if (!data.carEnabled || !cars.length) return queue;
  const target = parseTime(data.carTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const sent = (data.carSent && typeof data.carSent === "object") ? data.carSent : {};

  const add = (car, kind, label, step, when) => {
    const key = car.id + "|" + kind + "|" + step;
    if (sent[key]) return;
    queue.push({
      field: "carSent." + key,
      title: "" + label + ": " + (car.name || "машина"),
      body: "" + (car.name || "Машина") + " — " + when + ".",
      tag: "car-" + kind
    });
  };

  cars.forEach(car => {
    CAR_DATE_REMINDERS.forEach(r => {
      const days = daysUntil(car[r.field], now);
      if (days === null) return;
      let step = null;
      for (const s of CAR_DAY_STEPS) if (days <= s) step = s;
      if (step === null) return add(car, r.field, r.label, "late", "срок прошёл");
      add(car, r.field, r.label, step, dayText(days));
    });
    const oilKm = Number(car.oilKm) || 0;
    if (oilKm > 0) {
      const left = oilKm - (Number(car.mileage) || 0);
      let step = null;
      for (const s of CAR_KM_STEPS) if (left <= s) step = s;
      if (step === null) return;
      const when = left <= 0 ? "пора менять масло" : "масло через " + left + " км";
      add(car, "oil", "Масло", step, when);
    }
  });

  return queue;
}

function buildRecurringQueue(data, now, recs) {
  const queue = [];
  if (!recs || !recs.length) return queue;
  const sent = (data.recSent && typeof data.recSent === "object") ? data.recSent : {};
  const monthKey = now.date.slice(0, 7);
  const parts = monthKey.split("-").map(Number);
  const maxDay = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
  recs.forEach(rec => {
    if (!rec || rec.paused || rec.remind === false) return;
    const day = Math.min(Math.max(1, Number(rec.day) || 1), maxDay);
    if (day !== now.day) return;
    const target = parseTime(rec.time, "10:00");
    if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return;
    const key = rec.id + "|" + monthKey;
    if (sent[key]) return;
    const name = shortenText(rec.note || rec.category || "Регулярный платёж", 60);
    const amount = Number(rec.amount) || 0;
    const sum = amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
    queue.push({
      field: "recSent." + key,
      title: "Регулярный платёж сегодня",
      body: name + " — " + sum + " (каждый месяц, " + day + " числа).",
      tag: "recurring"
    });
  });
  return queue;
}

/* Напоминания по кредитам, кредитным картам и рассрочкам:
   за N дней (creditLeadDays, 0 — только в день платежа), за 1 день и в день платежа. */
const CURRENCY_SIGN = {
  RUB: "₽", USD: "$", EUR: "€", BYN: "Br",
  "₽": "₽", "$": "$", "€": "€"
};

function creditKindWord(credit) {
  const name = String(credit.name || "").toLowerCase();
  if (credit.kind === "card") return "кредитной карте";
  if (credit.kind === "installment") return "рассрочке";
  if (/ипотек/.test(name)) return "ипотеке";
  if (/авто/.test(name)) return "автокредиту";
  return "кредиту";
}

function creditPayIndex(credit) {
  const term = Math.max(0, Math.round(Number(credit.termMonths) || 0));
  if (!term) return "";
  const paid = Math.max(0, Math.round(Number(credit.paidMonths) || 0));
  return Math.min(term, paid + 1) + " из " + term;
}

function buildCreditQueue(data, now, credits) {
  const queue = [];
  if (!data.creditEnabled || !credits || !credits.length) return queue;
  const target = parseTime(data.creditTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const lead = Math.min(14, Math.max(0, Math.round(Number(data.creditLeadDays) || 0)));
  const steps = lead > 0 ? [...new Set([lead, 1, 0])] : [0];
  const sent = (data.creditSent && typeof data.creditSent === "object") ? data.creditSent : {};

  credits.forEach(c => {
    if (!c || c.closed || (Number(c.amountLeft) || 0) <= 0.005) return;
    const dateStr = String(c.nextPaymentDate || "");
    const days = daysUntil(dateStr, now);
    if (days === null) return;
    let step = null;
    if (days < 0) step = "late";
    else for (const s of steps) if (days <= s) step = s;
    if (step === null) return;
    const key = c.id + "|" + dateStr + "|" + step;
    if (sent[key]) return;

    const word = creditKindWord(c);
    let title;
    if (days < 0) title = "Платёж по " + word + " просрочен";
    else if (days === 0) title = "Платёж по " + word + " сегодня";
    else if (days === 1) title = "Платёж по " + word + " завтра";
    else title = "Платёж по " + word + " через " + days + " дн.";

    const cur = String(c.currency || "₽");
    const amount = Number(c.monthlyPayment) || 0;
    const sum = amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + (CURRENCY_SIGN[cur] || cur);
    const parts = [];
    if (c.bank) parts.push(shortenText(c.bank, 24));
    const idx = creditPayIndex(c);
    if (idx) parts.push(idx);
    parts.push(sum);
    if (c.name) parts.push(shortenText(c.name, 36));
    const body = shortenText(parts.join(" · "), 180);

    queue.push({
      field: "creditSent." + key,
      title: title,
      body: body,
      tag: "credit"
    });
  });
  return queue;
}

/* Напоминания о событиях питомцев и своих событиях:
   за N дней (leadDays), за 1 день и в день события. */
function leadSteps(data) {
  const lead = Math.min(14, Math.max(1, Number(data.leadDays) || 3));
  return lead > 1 ? [lead, 1, 0] : [1, 0];
}

function dateStrOfTs(ts, tz) {
  const ms = Number(ts) || 0;
  if (!ms) return null;
  try { return localNow(new Date(ms), tz || "UTC").date; } catch (e) { return null; }
}

function clampDayOfMonth(dateStr, now) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!m) return null;
  const parts = now.date.split("-").map(Number);
  const dim = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
  const day = Math.min(Math.max(1, Number(m[3]) || 1), dim);
  return parts[0] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

/* Дата ближайшего вхождения своего события для текущего дня пользователя. */
function customEventDate(ev, now) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ev.date || ""));
  if (!m) return null;
  const repeat = ev.repeat || "none";
  const parts = now.date.split("-").map(Number);
  if (repeat === "monthly") return clampDayOfMonth(ev.date, now);
  if (repeat === "yearly") return Number(m[2]) === parts[1] ? clampDayOfMonth(ev.date, now) : null;
  return ev.date;
}

function petEventDateStr(ev, now, tz) {
  const base = dateStrOfTs(ev.date, tz);
  if (!base) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(base);
  if (!m) return null;
  const repeat = ev.repeat || "none";
  if (repeat === "none") return base;
  const parts = now.date.split("-").map(Number);
  const dim = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
  const day = Math.min(Math.max(1, Number(m[3]) || 1), dim);
  if (repeat === "monthly") return parts[0] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  if (repeat === "yearly") return Number(m[2]) === parts[1] ? parts[0] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(day).padStart(2, "0") : null;
  return base;
}

function buildPetQueue(data, now, pets, petEvents, tz) {
  const queue = [];
  if (!data.petEnabled) return queue;
  const target = parseTime(data.petTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const sent = (data.petSent && typeof data.petSent === "object") ? data.petSent : {};
  const petById = {};
  (pets || []).forEach(p => { petById[p.id] = p; });
  const steps = leadSteps(data);

  (petEvents || []).forEach(ev => {
    const dateStr = petEventDateStr(ev, now, tz);
    if (!dateStr) return;
    const days = daysUntil(dateStr, now);
    if (days === null || days < 0) return;
    let step = null;
    for (const s of steps) if (days <= s) step = s;
    if (step === null) return;
    const key = ev.id + "|" + dateStr + "|" + step;
    if (sent[key]) return;
    const p = petById[ev.petId];
    const petName = p ? [p.avatar || "", p.name || "Питомец"].filter(Boolean).join(" ") : "Питомец";
    const title = shortenText(ev.title || "Событие", 60);
    const dayLabel = dateStr.slice(8, 10) + "." + dateStr.slice(5, 7);
    queue.push({
      field: "petSent." + key,
      title: "Событие питомца: " + title,
      body: petName + " — " + dayText(days) + " (" + dayLabel + ").",
      tag: "pet-event"
    });
  });

  (pets || []).forEach(p => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(p.birthDate || ""));
    if (!m) return;
    const parts = now.date.split("-").map(Number);
    if (Number(m[2]) !== parts[1]) return;
    const dim = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
    const day = Math.min(Math.max(1, Number(m[3]) || 1), dim);
    const dateStr = parts[0] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    const days = daysUntil(dateStr, now);
    if (days === null || days < 0) return;
    let step = null;
    for (const s of steps) if (days <= s) step = s;
    if (step === null) return;
    const key = "petbday|" + p.id + "|" + dateStr + "|" + step;
    if (sent[key]) return;
    const petName = [p.avatar || "", p.name || "Питомец"].filter(Boolean).join(" ");
    const dayLabel = dateStr.slice(8, 10) + "." + dateStr.slice(5, 7);
    queue.push({
      field: "petSent." + key,
      title: "День рождения питомца",
      body: petName + " — " + (days === 0 ? "сегодня день рождения 🎉" : "день рождения " + dayText(days) + " (" + dayLabel + ")."),
      tag: "pet-event"
    });
  });

  return queue;
}

function buildPetMedQueue(data, now, pets, meds) {
  const queue = [];
  if (!data.petEnabled || !meds || !meds.length) return queue;
  const target = parseTime(data.petTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const sent = (data.medSent && typeof data.medSent === "object") ? data.medSent : {};
  if (sent[now.date]) return queue;
  const petById = {};
  (pets || []).forEach(p => { petById[p.id] = p; });
  const nowMs = Date.parse(now.date + "T00:00:00Z");
  const active = [];
  meds.forEach(m => {
    const start = dateStrOfTs(m.start, data.tz);
    if (!start) return;
    const days = Math.max(1, Math.round(Number(m.days) || 1));
    const startMs = Date.parse(start + "T00:00:00Z");
    if (isNaN(startMs)) return;
    const idx = Math.round((nowMs - startMs) / 86400000) + 1;
    if (idx < 1 || idx > days) return;
    const p = petById[m.petId];
    const petName = p ? [p.avatar || "", p.name || "Питомец"].filter(Boolean).join(" ") : "Питомец";
    active.push(petName + ": " + (m.name || "Лекарство") + (m.dose ? " — " + m.dose : "") + " (" + idx + "/" + days + ")");
  });
  if (!active.length) return queue;
  queue.push({
    field: "medSent." + now.date,
    title: "Лекарства питомцу",
    body: shortenText(active.join("; "), 180),
    tag: "pet-meds"
  });
  return queue;
}

function buildCustomEventQueue(data, now, customEvents) {
  const queue = [];
  if (!data.petEnabled || !customEvents || !customEvents.length) return queue;
  const target = parseTime(data.petTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const sent = (data.eventSent && typeof data.eventSent === "object") ? data.eventSent : {};
  const steps = leadSteps(data);

  customEvents.forEach(ev => {
    if (!ev || ev.remind === false) return;
    const dateStr = customEventDate(ev, now);
    if (!dateStr) return;
    const days = daysUntil(dateStr, now);
    if (days === null || days < 0) return;
    let step = null;
    for (const s of steps) if (days <= s) step = s;
    if (step === null) return;
    const key = ev.id + "|" + dateStr + "|" + step;
    if (sent[key]) return;
    const title = shortenText(ev.title || "Событие", 60);
    const dayLabel = dateStr.slice(8, 10) + "." + dateStr.slice(5, 7);
    queue.push({
      field: "eventSent." + key,
      title: "Событие: " + title,
      body: dayText(days).charAt(0).toUpperCase() + dayText(days).slice(1) + " (" + dayLabel + ").",
      tag: "custom-event"
    });
  });

  return queue;
}

function buildBirthdayQueue(data, now, birthday) {
  const queue = [];
  if (!data.petEnabled || !birthday) return queue;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthday));
  if (!m) return queue;
  const parts = now.date.split("-").map(Number);
  if (Number(m[2]) !== parts[1]) return queue;
  const target = parseTime(data.petTime, "10:00");
  if (now.hour * 60 + now.minute < target.hour * 60 + target.minute) return queue;
  const dim = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
  const day = Math.min(Math.max(1, Number(m[3]) || 1), dim);
  const dateStr = parts[0] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  const days = daysUntil(dateStr, now);
  if (days === null || days < 0) return queue;
  let step = null;
  for (const s of leadSteps(data)) if (days <= s) step = s;
  if (step === null) return queue;
  const key = "birthday|" + dateStr + "|" + step;
  const sent = (data.eventSent && typeof data.eventSent === "object") ? data.eventSent : {};
  if (sent[key]) return queue;
  const dayLabel = dateStr.slice(8, 10) + "." + dateStr.slice(5, 7);
  queue.push({
    field: "eventSent." + key,
    title: days === 0 ? "С днём рождения!" : "День рождения",
    body: days === 0 ? "Сегодня ваш день рождения 🎉" : "Ваш день рождения — " + dayText(days) + " (" + dayLabel + ").",
    tag: "birthday"
  });
  return queue;
}

function buildReminderQueue(data, now, cars, recs, pets, petEvents, customEvents, birthday, petMeds, credits) {
  const queue = [];
  const dailyEnabled = data.daily !== undefined ? !!data.daily : !!data.enabled;

  if (dailyEnabled && shouldSend(now, null, data.time || "20:00", data.dailyLastSent)) {
    queue.push({
      field: "dailyLastSent",
      title: "MyCashᵖʳᵒ",
      body: "Не забудьте записать расходы за сегодня.",
      tag: "daily"
    });
  }

  if (data.meterEnabled && shouldSend(now, data.meterDay || 20, data.meterTime || "10:00", data.meterLastSent)) {
    queue.push({
      field: "meterLastSent",
      title: "Пора подать показания счётчиков",
      body: "Внесите показания в приложение, чтобы их учли в квитанции.",
      tag: "meter"
    });
  }

  if (data.paymentEnabled && shouldSend(now, data.paymentDay || 25, data.paymentTime || "10:00", data.paymentLastSent)) {
    queue.push({
      field: "paymentLastSent",
      title: "Оплатить коммуналку без пени",
      body: "Проверьте неоплаченные счета за этот месяц — так не будет пени.",
      tag: "payment"
    });
  }

  queue.push(...buildCarQueue(data, now, cars || []));
  queue.push(...buildRecurringQueue(data, now, recs || []));
  queue.push(...buildPetQueue(data, now, pets || [], petEvents || [], data.tz));
  queue.push(...buildPetMedQueue(data, now, pets || [], petMeds || []));
  queue.push(...buildCustomEventQueue(data, now, customEvents || []));
  queue.push(...buildBirthdayQueue(data, now, birthday || ""));
  queue.push(...buildCreditQueue(data, now, credits || []));

  return queue;
}

async function sendReminders(db) {
  const snap = await db.collection("notificationSubscriptions").where("enabled", "==", true).get();
  const tasks = [];
  let sent = 0;
  let failed = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data() || {};
    const tokens = tokensOf(data);
    if (!tokens.length) continue;

    let now;
    try {
      now = localNow(new Date(), data.tz || "UTC");
    } catch (e) {
      console.error("bad timezone for " + docSnap.id, e);
      continue;
    }

    const base = await dataBaseFor(db, docSnap.id);
    const loadCol = async (name, label) => {
      try {
        const s = await colIn(base, name).get();
        return s.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.error(label + " load failed for " + docSnap.id, e);
        return [];
      }
    };

    let cars = [];
    if (data.carEnabled) cars = await loadCol("cars", "cars");

    let recs = [];
    try {
      const recSnap = await colIn(base, "recurring").get();
      recs = recSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error("recurring load failed for " + docSnap.id, e);
    }

    let pets = [];
    let petEvents = [];
    let petMeds = [];
    let customEvents = [];
    if (data.petEnabled) {
      pets = await loadCol("pets", "pets");
      petEvents = await loadCol("petEvents", "petEvents");
      petMeds = await loadCol("petMeds", "petMeds");
      customEvents = await loadCol("events", "events");
    }

    let birthday = "";
    if (data.petEnabled) {
      try {
        const prof = await db.collection("profiles").doc(docSnap.id).get();
        if (prof.exists) birthday = String((prof.data() || {}).birthday || "");
      } catch (e) {
        console.error("profile birthday load failed for " + docSnap.id, e);
      }
    }

    let credits = [];
    if (data.creditEnabled) credits = await loadCol("credits", "credits");

    const queue = buildReminderQueue(data, now, cars, recs, pets, petEvents, customEvents, birthday, petMeds, credits);
    if (!queue.length) continue;

    tasks.push((async () => {
      const updates = {};
      const dead = new Set();
      let delivered = false;

      for (const item of queue) {
        let itemSent = false;
        for (const token of tokens) {
          if (dead.has(token)) continue;
          try {
            await sendPush(token, item.title, item.body, item.tag);
            itemSent = true;
            delivered = true;
            sent++;
          } catch (e) {
            failed++;
            console.error("reminder send failed for " + docSnap.id, e);
            if (isDeadToken(e)) dead.add(token);
          }
        }
        if (itemSent) updates[item.field] = now.date;
        if (dead.size === tokens.length) break;
      }

      const patch = { ...updates, updatedAt: Date.now() };
      const deadPatch = deadTokensPatch([...dead], data.token);
      if (deadPatch) Object.assign(patch, deadPatch);
      if (dead.size === tokens.length) {
        patch.enabled = false;
        patch.token = null;
      }
      if (Object.keys(patch).length > 1) await docSnap.ref.set(patch, { merge: true });
      if (!delivered) failed++;
    })().catch(e => {
      failed++;
      console.error("reminder task failed for " + docSnap.id, e);
    }));
  }

  await Promise.all(tasks);
  console.log("reminders: подписок " + snap.size + ", отправлено " + sent + ", ошибок " + failed);
  return failed;
}

/* ===== Сообщения об ошибках ===== */

async function findAdminUid(db) {
  const snap = await db.collection("profiles")
    .where("publicId", "==", ADMIN_PUBLIC_ID)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

async function sendToUser(db, uid, title, body, tag) {
  if (!uid) return false;
  const ref = db.collection("notificationSubscriptions").doc(uid);
  try {
    const snap = await ref.get();
    const data = snap.exists ? snap.data() || {} : {};
    if (data.enabled === false) return false;
    const tokens = tokensOf(data);
    if (!tokens.length) return false;

    const dead = [];
    let sent = false;
    for (const token of tokens) {
      try {
        await sendPush(token, title, body, tag);
        sent = true;
      } catch (e) {
        console.error("push failed for " + uid, e);
        if (isDeadToken(e)) dead.push(token);
      }
    }
    const patch = deadTokensPatch(dead, data.token);
    if (patch) await ref.set(patch, { merge: true });
    return sent;
  } catch (e) {
    console.error("push failed for " + uid, e);
    return false;
  }
}

async function sendSuggestionPushes(db) {
  const cutoff = Date.now() - SUGGESTION_WINDOW_MS;
  let failed = 0;
  let sent = 0;

  const adminUid = await findAdminUid(db);
  const createdSnap = await db.collection("suggestions").where("createdAt", ">", cutoff).get();
  for (const docSnap of createdSnap.docs) {
    const data = docSnap.data() || {};
    if (data.pushSentAt) continue;
    const author = data.authorName || "Пользователь";
    const ok = await sendToUser(db, adminUid, "Новое сообщение об ошибке", author + ": " + shortenText(data.text, 120), "suggestion-new");
    if (ok) sent++; else failed++;
    await docSnap.ref.set({ pushSentAt: Date.now() }, { merge: true });
  }

  const answeredSnap = await db.collection("suggestions").where("answeredAt", ">", cutoff).get();
  for (const docSnap of answeredSnap.docs) {
    const data = docSnap.data() || {};
    if (data.answerPushSentAt) continue;
    if (data.status !== "answered" || !data.answer) continue;
    const ok = await sendToUser(db, data.authorUid, "Вам ответили на сообщение об ошибке", ADMIN_REPLY_NAME + ": " + shortenText(data.answer, 120), "suggestion-answer");
    if (ok) sent++; else failed++;
    await docSnap.ref.set({ answerPushSentAt: Date.now() }, { merge: true });
  }

  console.log("bug reports: новых " + createdSnap.size + ", с ответом " + answeredSnap.size + ", отправлено " + sent + ", ошибок " + failed);
  return failed;
}

async function main() {
  const mode = process.argv[2] || "all";
  const db = initDb();
  let failed = 0;

  if (mode === "reminders" || mode === "all") failed += await sendReminders(db);
  if (mode === "suggestions" || mode === "all") failed += await sendSuggestionPushes(db);

  if (failed) process.exitCode = 1;
}

main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
