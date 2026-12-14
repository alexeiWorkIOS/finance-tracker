"use strict";

/**
 * MyCash: отправка push-уведомлений из GitHub Actions.
 *
 * Режимы (первый аргумент):
 *   reminders   — ежедневное напоминание и напоминания по коммуналке
 *   suggestions — push администратору о новом предложении и автору об ответе
 *   all         — оба режима (по умолчанию)
 *
 * Нужны переменные окружения:
 *   FIREBASE_SERVICE_ACCOUNT — JSON ключа сервисного аккаунта Firebase
 */

const admin = require("firebase-admin");

const ICON = "/icon-192.png";
const ADMIN_PUBLIC_ID = "MC-8FA9UKWD";
const ADMIN_REPLY_NAME = "Администратор MyCash";

/* Окно проверки предложений: не отправляем push по старым записям. */
const SUGGESTION_WINDOW_MS = 6 * 60 * 60 * 1000;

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

function sendPush(token, title, body, tag) {
  return admin.messaging().send({
    token,
    notification: { title, body },
    data: { tag: "mycash-" + tag, url: "/" },
    webpush: {
      fcmOptions: { link: "/" },
      notification: {
        icon: ICON,
        badge: ICON,
        tag: "mycash-" + tag
      }
    }
  });
}

/* ===== Напоминания ===== */

function buildReminderQueue(data, now) {
  const queue = [];
  const dailyEnabled = data.daily !== undefined ? !!data.daily : !!data.enabled;

  if (dailyEnabled && shouldSend(now, null, data.time || "20:00", data.dailyLastSent)) {
    queue.push({
      field: "dailyLastSent",
      title: "MyCash",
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

  return queue;
}

async function sendReminders(db) {
  const snap = await db.collection("notificationSubscriptions").where("enabled", "==", true).get();
  const tasks = [];
  let sent = 0;
  let failed = 0;

  snap.forEach(docSnap => {
    const data = docSnap.data() || {};
    if (!data.token) return;

    let now;
    try {
      now = localNow(new Date(), data.tz || "UTC");
    } catch (e) {
      console.error("bad timezone for " + docSnap.id, e);
      return;
    }

    const queue = buildReminderQueue(data, now);
    if (!queue.length) return;

    tasks.push((async () => {
      const updates = {};
      let tokenDead = false;
      for (const item of queue) {
        try {
          await sendPush(data.token, item.title, item.body, item.tag);
          updates[item.field] = now.date;
          sent++;
        } catch (e) {
          failed++;
          console.error("reminder send failed for " + docSnap.id, e);
          if (isDeadToken(e)) {
            tokenDead = true;
            break;
          }
        }
      }
      if (tokenDead) {
        await docSnap.ref.set({ enabled: false, token: null, updatedAt: Date.now() }, { merge: true });
      } else if (Object.keys(updates).length) {
        await docSnap.ref.set({ ...updates, updatedAt: Date.now() }, { merge: true });
      }
    })().catch(e => {
      failed++;
      console.error("reminder task failed for " + docSnap.id, e);
    }));
  });

  await Promise.all(tasks);
  console.log("reminders: подписок " + snap.size + ", отправлено " + sent + ", ошибок " + failed);
  return failed;
}

/* ===== Предложения ===== */

async function findAdminUid(db) {
  const snap = await db.collection("profiles")
    .where("publicId", "==", ADMIN_PUBLIC_ID)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

async function sendToUser(db, uid, title, body, tag) {
  if (!uid) return false;
  try {
    const snap = await db.collection("notificationSubscriptions").doc(uid).get();
    const data = snap.exists ? snap.data() || {} : {};
    if (!data.token || data.enabled === false) return false;
    await sendPush(data.token, title, body, tag);
    return true;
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
    const ok = await sendToUser(db, adminUid, "Новое предложение", author + ": " + shortenText(data.text, 120), "suggestion-new");
    if (ok) sent++; else failed++;
    await docSnap.ref.set({ pushSentAt: Date.now() }, { merge: true });
  }

  const answeredSnap = await db.collection("suggestions").where("answeredAt", ">", cutoff).get();
  for (const docSnap of answeredSnap.docs) {
    const data = docSnap.data() || {};
    if (data.answerPushSentAt) continue;
    if (data.status !== "answered" || !data.answer) continue;
    const ok = await sendToUser(db, data.authorUid, "Вам ответили на предложение", ADMIN_REPLY_NAME + ": " + shortenText(data.answer, 120), "suggestion-answer");
    if (ok) sent++; else failed++;
    await docSnap.ref.set({ answerPushSentAt: Date.now() }, { merge: true });
  }

  console.log("suggestions: новых " + createdSnap.size + ", с ответом " + answeredSnap.size + ", отправлено " + sent + ", ошибок " + failed);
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
