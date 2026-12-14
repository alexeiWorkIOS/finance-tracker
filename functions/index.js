const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

const db = admin.firestore();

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

function sendReminder(token, title, body, tag) {
  return admin.messaging().send({
    token,
    notification: { title, body },
    data: { tag: "mycash-" + tag, url: "/" },
    webpush: {
      fcmOptions: { link: "/" },
      notification: {
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: "mycash-" + tag
      }
    }
  });
}

exports.sendReminders = functions.pubsub.schedule("every 5 minutes").onRun(async () => {
  const snap = await db.collection("notificationSubscriptions").where("enabled", "==", true).get();
  const tasks = [];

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

    const dailyEnabled = data.daily !== undefined ? !!data.daily : !!data.enabled;
    const queue = [];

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

    if (!queue.length) return;

    tasks.push((async () => {
      const updates = {};
      let tokenDead = false;
      for (const item of queue) {
        try {
          await sendReminder(data.token, item.title, item.body, item.tag);
          updates[item.field] = now.date;
        } catch (e) {
          console.error("reminder send failed for " + docSnap.id, e);
          if (e && (e.code === "messaging/registration-token-not-registered" || e.code === "messaging/invalid-registration-token")) {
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
    })().catch(e => console.error("reminder task failed for " + docSnap.id, e)));
  });

  await Promise.all(tasks);
});
