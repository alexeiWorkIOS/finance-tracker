/**
 * MyCashᵖʳᵒ: ui/notifications.
 */
import { arrayUnion, getDoc, setDoc } from "../config/firebase.js";
import { NOTIF_DEFAULTS, VAPID_KEY, ensureToken, getNotifRef, getPushError, requestNotificationPermission } from "../services/push.js";
import { state } from "../state/store.js";
import { propBills, propMeterBill, propMonthKey } from "../utils/propertyData.js";

export function anyUtilityReminderOn() {
  return !!(state.notifPrefs.meterEnabled || state.notifPrefs.paymentEnabled);
}

function anyPushReminderOn() {
  return anyUtilityReminderOn() || !!state.notifPrefs.carEnabled || !!state.notifPrefs.petEnabled || !!state.notifPrefs.creditEnabled;
}

export async function saveNotifPatch(patch, opts) {
  if (!state.currentUser) return false;
  try {
    await setDoc(getNotifRef(), { ...patch, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (e) {
    if (!opts || !opts.silent) alert("Ошибка сохранения: " + e.message);
    return false;
  }
}

function tokenPatch(token) {
  return { token, tokens: arrayUnion(token) };
}

function pushErrorText() {
  return getPushError() || "не удалось получить токен устройства";
}

/* Обновляет токен этого устройства, если уведомления уже включены. */
export async function syncPushToken() {
  if (!state.currentUser) return false;
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  if (!state.notifPrefs.daily && !anyPushReminderOn()) return false;
  const token = await ensureToken();
  if (!token) return false;
  return saveNotifPatch(tokenPatch(token), { silent: true });
}

export async function enableNotifications() {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm, pushErrorText());
    return false;
  }
  const time = document.getElementById("remind-time").value || "20:00";
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const ok = await saveNotifPatch({ ...tokenPatch(token), enabled: true, daily: true, time, tz });
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  state.notifPrefs.enabled = true;
  state.notifPrefs.daily = true;
  state.notifPrefs.time = time;
  renderNotificationUI(perm);
  return true;
}

export async function enableRecurringReminder() {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") return false;
  const token = await ensureToken();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { enabled: true, tz };
  if (token) patch.token = token;
  const ok = await saveNotifPatch(patch, { silent: true });
  if (ok) state.notifPrefs.enabled = true;
  return ok;
}

export async function disableNotifications() {
  if (!state.currentUser) return;
  state.notifPrefs.daily = false;
  const patch = { daily: false };
  if (!anyPushReminderOn()) {
    patch.enabled = false;
    state.notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function saveRemindTime() {
  const time = document.getElementById("remind-time").value || "20:00";
  state.notifPrefs.time = time;
  renderNotificationUI();
  if (state.notifPrefs.daily && state.currentUser) await saveNotifPatch({ time }, { silent: true });
}

export function renderNotificationUI(perm, pushError) {
  const toggle = document.getElementById("remind-toggle");
  const timeRow = document.getElementById("remind-time-row");
  const timeInput = document.getElementById("remind-time");
  const status = document.getElementById("notif-status");
  if (!toggle) return;

  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);

  if (timeInput && !timeInput.value) timeInput.value = state.notifPrefs.time || "20:00";

  let msg = "";
  if (unsupported) {
    msg = "В этом браузере push-уведомления недоступны.";
  } else if (p === "denied") {
    msg = "Уведомления заблокированы. Разрешите их в настройках браузера для этого сайта.";
  } else if (!VAPID_KEY) {
    msg = "Push не настроен: добавьте VAPID-ключ в app.js (см. комментарий к VAPID_KEY).";
  } else if (pushError) {
    msg = "Не удалось подключить push: " + pushError + ".";
  } else if (state.notifPrefs.daily) {
    msg = "Включено — напомним каждый день в " + (state.notifPrefs.time || "20:00") + ".";
  } else {
    msg = "Включите, чтобы получать ежедневное напоминание о записи расходов.";
  }

  toggle.checked = !!state.notifPrefs.daily && p === "granted" && !!VAPID_KEY;
  if (timeRow) timeRow.style.display = toggle.checked ? "flex" : "none";
  if (status) status.textContent = msg;
  renderUtilityNotifUI(p);
  renderCarNotifUI(p);
  renderPetNotifUI(p);
  renderCreditNotifUI(p);
}

export function renderCreditNotifUI(perm) {
  const toggle = document.getElementById("credit-reminder-toggle");
  const row = document.getElementById("credit-reminder-settings");
  const status = document.getElementById("credit-notif-status");
  const timeEl = document.getElementById("credit-reminder-time");
  const daysEl = document.getElementById("credit-reminder-days");
  if (!toggle) return;
  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);
  state.notifPrefs.creditTime = utilityNotifTime(state.notifPrefs.creditTime);
  state.notifPrefs.creditLeadDays = notifDay(state.notifPrefs.creditLeadDays, 0, 0, 14);
  if (timeEl) timeEl.value = state.notifPrefs.creditTime;
  if (daysEl) {
    if (!daysEl.options.length) {
      let html = '<option value="0">В день платежа</option>';
      for (let n = 1; n <= 14; n++) html += '<option value="' + n + '">За ' + n + ' дн.</option>';
      daysEl.innerHTML = html;
    }
    daysEl.value = String(state.notifPrefs.creditLeadDays);
  }
  const on = !!state.notifPrefs.creditEnabled && p === "granted";
  toggle.checked = on;
  if (row) row.style.display = on ? "flex" : "none";
  let msg = "";
  if (unsupported) msg = "В этом браузере уведомления недоступны.";
  else if (p === "denied") msg = "Уведомления заблокированы. Разрешите их в настройках браузера.";
  else if (!on) msg = "Включите — напомним о платежах по кредитам, картам и рассрочкам.";
  else {
    const lead = state.notifPrefs.creditLeadDays;
    msg = "Включено — проверяем платежи каждый день в " + state.notifPrefs.creditTime +
      (lead > 0 ? ", напомним за " + lead + " дн. и в день платежа." : " в день платежа.");
  }
  if (status) status.textContent = msg;
}

export function renderPetNotifUI(perm) {
  const toggle = document.getElementById("pet-reminder-toggle");
  const row = document.getElementById("pet-reminder-settings");
  const status = document.getElementById("pet-notif-status");
  const timeEl = document.getElementById("pet-reminder-time");
  if (!toggle) return;
  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);
  state.notifPrefs.petTime = utilityNotifTime(state.notifPrefs.petTime);
  state.notifPrefs.leadDays = notifDay(state.notifPrefs.leadDays, 3, 1, 14);
  if (timeEl) timeEl.value = state.notifPrefs.petTime;
  const daysEl = document.getElementById("pet-reminder-days");
  if (daysEl) {
    if (!daysEl.options.length) {
      let html = "";
      for (let n = 1; n <= 14; n++) html += '<option value="' + n + '">За ' + n + ' дн.</option>';
      daysEl.innerHTML = html;
    }
    daysEl.value = String(state.notifPrefs.leadDays);
  }
  const on = !!state.notifPrefs.petEnabled && p === "granted";
  toggle.checked = on;
  if (row) row.style.display = on ? "flex" : "none";
  let msg = "";
  if (unsupported) msg = "В этом браузере уведомления недоступны.";
  else if (p === "denied") msg = "Уведомления заблокированы. Разрешите их в настройках браузера.";
  else if (!on) msg = "Включите — сообщим заранее о прививках и обработках питомцев.";
  else msg = "Включено — проверяем события каждый день в " + state.notifPrefs.petTime + ".";
  if (status) status.textContent = msg;
}

export function renderCarNotifUI(perm) {
  const toggle = document.getElementById("car-reminder-toggle");
  const row = document.getElementById("car-reminder-settings");
  const status = document.getElementById("car-notif-status");
  const timeEl = document.getElementById("car-reminder-time");
  if (!toggle) return;
  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);
  state.notifPrefs.carTime = utilityNotifTime(state.notifPrefs.carTime);
  if (timeEl) timeEl.value = state.notifPrefs.carTime;
  const on = !!state.notifPrefs.carEnabled && p === "granted";
  toggle.checked = on;
  if (row) row.style.display = on ? "flex" : "none";
  let msg = "";
  if (unsupported) msg = "В этом браузере уведомления недоступны.";
  else if (p === "denied") msg = "Уведомления заблокированы. Разрешите их в настройках браузера.";
  else if (!on) msg = "Включите — сообщим заранее про ОСАГО, техосмотр, масло и шины.";
  else msg = "Включено — проверяем сроки каждый день в " + state.notifPrefs.carTime + ".";
  if (status) status.textContent = msg;
}

export function notifDay(value, fallback, min, max) {
  const n = Math.round(Number(value));
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function fillUtilityDayOptions(el, min, max) {
  if (!el || el.options.length) return;
  let html = "";
  for (let day = min; day <= max; day++) html += '<option value="' + day + '">' + day + ' число</option>';
  el.innerHTML = html;
}

export function utilityNotifTime(value) {
  return /^\d{2}:\d{2}$/.test(String(value || "")) ? String(value) : "10:00";
}

export function renderUtilityNotifUI(perm) {
  const meterToggle = document.getElementById("utility-meter-toggle");
  const paymentToggle = document.getElementById("utility-payment-toggle");
  const meterRow = document.getElementById("utility-meter-settings");
  const paymentRow = document.getElementById("utility-payment-settings");
  const status = document.getElementById("utility-notif-status");
  if (!meterToggle || !paymentToggle) return;

  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);
  const meterOn = !!state.notifPrefs.meterEnabled && p === "granted";
  const paymentOn = !!state.notifPrefs.paymentEnabled && p === "granted";

  const meterDay = document.getElementById("utility-meter-day");
  const meterTime = document.getElementById("utility-meter-time");
  const paymentDay = document.getElementById("utility-payment-day");
  const paymentTime = document.getElementById("utility-payment-time");
  fillUtilityDayOptions(meterDay, 15, 20);
  fillUtilityDayOptions(paymentDay, 20, 25);

  state.notifPrefs.meterDay = notifDay(state.notifPrefs.meterDay, 20, 15, 20);
  state.notifPrefs.paymentDay = notifDay(state.notifPrefs.paymentDay, 25, 20, 25);
  state.notifPrefs.meterTime = utilityNotifTime(state.notifPrefs.meterTime);
  state.notifPrefs.paymentTime = utilityNotifTime(state.notifPrefs.paymentTime);

  if (meterDay) meterDay.value = String(state.notifPrefs.meterDay);
  if (meterTime) meterTime.value = state.notifPrefs.meterTime;
  if (paymentDay) paymentDay.value = String(state.notifPrefs.paymentDay);
  if (paymentTime) paymentTime.value = state.notifPrefs.paymentTime;

  meterToggle.checked = meterOn;
  paymentToggle.checked = paymentOn;
  if (meterRow) meterRow.style.display = meterOn ? "flex" : "none";
  if (paymentRow) paymentRow.style.display = paymentOn ? "flex" : "none";

  let msg = "";
  if (unsupported) {
    msg = "В этом браузере уведомления недоступны.";
  } else if (p === "denied") {
    msg = "Уведомления заблокированы. Разрешите их в настройках браузера.";
  } else if (!meterOn && !paymentOn) {
    msg = "Включите напоминания — сообщим, когда пора подать показания и оплатить счета.";
  } else {
    const parts = [];
    if (meterOn) parts.push("показания — " + state.notifPrefs.meterDay + "-го в " + state.notifPrefs.meterTime);
    if (paymentOn) parts.push("оплата — " + state.notifPrefs.paymentDay + "-го в " + state.notifPrefs.paymentTime);
    msg = "Включено: " + parts.join("; ") + ".";
    if (!VAPID_KEY) msg += " Пока приложение открыто; для push добавьте VAPID-ключ.";
  }
  if (status) status.textContent = msg;
}

export async function loadNotificationSettings() {
  state.notifPrefs = NOTIF_DEFAULTS();
  if (!state.currentUser) { renderNotificationUI(("Notification" in window) ? Notification.permission : "denied"); return; }
  try {
    const snap = await getDoc(getNotifRef());
    if (snap.exists()) {
      const d = snap.data() || {};
      state.notifPrefs = {
        enabled: !!d.enabled,
        daily: d.daily !== undefined ? !!d.daily : !!d.enabled,
        time: d.time || "20:00",
        meterEnabled: !!d.meterEnabled,
        meterDay: notifDay(d.meterDay, 20, 15, 20),
        meterTime: utilityNotifTime(d.meterTime),
        paymentEnabled: !!d.paymentEnabled,
        paymentDay: notifDay(d.paymentDay, 25, 20, 25),
        paymentTime: utilityNotifTime(d.paymentTime),
        carEnabled: !!d.carEnabled,
        carTime: utilityNotifTime(d.carTime),
        petEnabled: !!d.petEnabled,
        petTime: utilityNotifTime(d.petTime),
        leadDays: notifDay(d.leadDays, 3, 1, 14),
        creditEnabled: !!d.creditEnabled,
        creditTime: utilityNotifTime(d.creditTime),
        creditLeadDays: notifDay(d.creditLeadDays, 0, 0, 14)
      };
    }
  } catch (e) { console.error("load notif", e); }
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
  checkUtilityReminders();
  syncPushToken();
}

export async function enableUtilityReminder(kind) {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm);
    const status = document.getElementById("utility-notif-status");
    if (status) status.textContent = "Не удалось подключить push: " + pushErrorText() + ".";
    return false;
  }
  const dayEl = document.getElementById("utility-" + kind + "-day");
  const timeEl = document.getElementById("utility-" + kind + "-time");
  const fallbackDay = kind === "meter" ? 20 : 25;
  const minDay = kind === "meter" ? 15 : 20;
  const maxDay = kind === "meter" ? 20 : 25;
  const day = notifDay(dayEl && dayEl.value, fallbackDay, minDay, maxDay);
  const time = utilityNotifTime(timeEl && timeEl.value);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { ...tokenPatch(token), enabled: true, tz };
  patch[kind + "Enabled"] = true;
  patch[kind + "Day"] = day;
  patch[kind + "Time"] = time;
  const ok = await saveNotifPatch(patch);
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  state.notifPrefs.enabled = true;
  state.notifPrefs[kind + "Enabled"] = true;
  state.notifPrefs[kind + "Day"] = day;
  state.notifPrefs[kind + "Time"] = time;
  renderNotificationUI(perm);
  return true;
}

export async function disableUtilityReminder(kind) {
  state.notifPrefs[kind + "Enabled"] = false;
  const patch = {};
  patch[kind + "Enabled"] = false;
  if (!state.notifPrefs.daily && !anyPushReminderOn()) {
    patch.enabled = false;
    state.notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function saveUtilitySetting(kind) {
  const dayEl = document.getElementById("utility-" + kind + "-day");
  const timeEl = document.getElementById("utility-" + kind + "-time");
  const fallbackDay = kind === "meter" ? 20 : 25;
  const minDay = kind === "meter" ? 15 : 20;
  const maxDay = kind === "meter" ? 20 : 25;
  const day = notifDay(dayEl && dayEl.value, fallbackDay, minDay, maxDay);
  const time = utilityNotifTime(timeEl && timeEl.value);
  state.notifPrefs[kind + "Day"] = day;
  state.notifPrefs[kind + "Time"] = time;
  if (state.currentUser && state.notifPrefs[kind + "Enabled"]) {
    const patch = {};
    patch[kind + "Day"] = day;
    patch[kind + "Time"] = time;
    await saveNotifPatch(patch, { silent: true });
  }
  renderUtilityNotifUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function enableCarReminder() {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm);
    const status = document.getElementById("car-notif-status");
    if (status) status.textContent = "Не удалось подключить push: " + pushErrorText() + ".";
    return false;
  }
  const timeEl = document.getElementById("car-reminder-time");
  const time = utilityNotifTime(timeEl && timeEl.value);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { ...tokenPatch(token), enabled: true, tz, carEnabled: true, carTime: time };
  const ok = await saveNotifPatch(patch);
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  state.notifPrefs.enabled = true;
  state.notifPrefs.carEnabled = true;
  state.notifPrefs.carTime = time;
  renderNotificationUI(perm);
  return true;
}

export async function disableCarReminder() {
  state.notifPrefs.carEnabled = false;
  const patch = { carEnabled: false };
  if (!state.notifPrefs.daily && !anyPushReminderOn()) {
    patch.enabled = false;
    state.notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function saveCarReminderTime() {
  const timeEl = document.getElementById("car-reminder-time");
  const time = utilityNotifTime(timeEl && timeEl.value);
  state.notifPrefs.carTime = time;
  if (state.currentUser && state.notifPrefs.carEnabled) {
    await saveNotifPatch({ carTime: time }, { silent: true });
  }
  renderCarNotifUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function enablePetReminder() {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm);
    const status = document.getElementById("pet-notif-status");
    if (status) status.textContent = "Не удалось подключить push: " + pushErrorText() + ".";
    return false;
  }
  const timeEl = document.getElementById("pet-reminder-time");
  const daysEl = document.getElementById("pet-reminder-days");
  const time = utilityNotifTime(timeEl && timeEl.value);
  const leadDays = notifDay(daysEl && daysEl.value, 3, 1, 14);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { ...tokenPatch(token), enabled: true, tz, petEnabled: true, petTime: time, leadDays };
  const ok = await saveNotifPatch(patch);
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  state.notifPrefs.enabled = true;
  state.notifPrefs.petEnabled = true;
  state.notifPrefs.petTime = time;
  state.notifPrefs.leadDays = leadDays;
  renderNotificationUI(perm);
  return true;
}

export async function disablePetReminder() {
  state.notifPrefs.petEnabled = false;
  const patch = { petEnabled: false };
  if (!state.notifPrefs.daily && !anyPushReminderOn()) {
    patch.enabled = false;
    state.notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function savePetReminderTime() {
  const timeEl = document.getElementById("pet-reminder-time");
  const daysEl = document.getElementById("pet-reminder-days");
  const time = utilityNotifTime(timeEl && timeEl.value);
  const leadDays = notifDay(daysEl && daysEl.value, 3, 1, 14);
  state.notifPrefs.petTime = time;
  state.notifPrefs.leadDays = leadDays;
  if (state.currentUser && state.notifPrefs.petEnabled) {
    await saveNotifPatch({ petTime: time, leadDays }, { silent: true });
  }
  renderPetNotifUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function enableCreditReminder() {
  if (!state.currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm);
    const status = document.getElementById("credit-notif-status");
    if (status) status.textContent = "Не удалось подключить push: " + pushErrorText() + ".";
    return false;
  }
  const timeEl = document.getElementById("credit-reminder-time");
  const daysEl = document.getElementById("credit-reminder-days");
  const time = utilityNotifTime(timeEl && timeEl.value);
  const leadDays = notifDay(daysEl && daysEl.value, 0, 0, 14);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { ...tokenPatch(token), enabled: true, tz, creditEnabled: true, creditTime: time, creditLeadDays: leadDays };
  const ok = await saveNotifPatch(patch);
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  state.notifPrefs.enabled = true;
  state.notifPrefs.creditEnabled = true;
  state.notifPrefs.creditTime = time;
  state.notifPrefs.creditLeadDays = leadDays;
  renderNotificationUI(perm);
  return true;
}

export async function disableCreditReminder() {
  state.notifPrefs.creditEnabled = false;
  const patch = { creditEnabled: false };
  if (!state.notifPrefs.daily && !anyPushReminderOn()) {
    patch.enabled = false;
    state.notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

export async function saveCreditReminderSetting() {
  const timeEl = document.getElementById("credit-reminder-time");
  const daysEl = document.getElementById("credit-reminder-days");
  const time = utilityNotifTime(timeEl && timeEl.value);
  const leadDays = notifDay(daysEl && daysEl.value, 0, 0, 14);
  state.notifPrefs.creditTime = time;
  state.notifPrefs.creditLeadDays = leadDays;
  if (state.currentUser && state.notifPrefs.creditEnabled) {
    await saveNotifPatch({ creditTime: time, creditLeadDays: leadDays }, { silent: true });
  }
  renderCreditNotifUI(("Notification" in window) ? Notification.permission : "denied");
}

export function utilityReminderStillUseful(kind) {
  if (!state.propertyDocs.length) return false;
  const month = propMonthKey(new Date());
  if (kind === "meter") {
    if (!state.propertyMeterDocs.length) return false;
    return state.propertyMeterDocs.some(m => !propMeterBill(m, month));
  }
  const bills = [];
  state.propertyDocs.forEach(p => bills.push(...propBills(p.id, month)));
  if (!bills.length) return true;
  return bills.some(b => !b.paid);
}

export async function showLocalNotification(title, body, tag) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
  const options = {
    body,
    icon: "icons/icon-192.png?v=20261230c",
    badge: "icons/icon-192.png?v=20261230c",
    tag: tag || "mycash-reminder",
    renotify: true,
    data: { url: "/" }
  };
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
  } catch (_) {}
  try { new Notification(title, options); return true; } catch (_) { return false; }
}

export async function checkUtilityReminders() {
  if (!state.currentUser || !("Notification" in window) || Notification.permission !== "granted") return;
  if (VAPID_KEY) return;
  const now = new Date();
  const monthKey = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const reminders = [
    { kind: "meter", lastDay: 20, title: "Пора подать показания счётчиков", body: "Внесите показания в приложение, чтобы их учли в квитанции." },
    { kind: "payment", lastDay: 25, title: "Оплатить коммуналку без пени", body: "Проверьте неоплаченные счета за этот месяц — так не будет пени." }
  ];
  for (const reminder of reminders) {
    if (!state.notifPrefs[reminder.kind + "Enabled"]) continue;
    const day = Number(state.notifPrefs[reminder.kind + "Day"]);
    if (now.getDate() < day || now.getDate() > reminder.lastDay) continue;
    if (now.getDate() === day) {
      const [hours, minutes] = utilityNotifTime(state.notifPrefs[reminder.kind + "Time"]).split(":").map(Number);
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
      if (now < target) continue;
    }
    if (!utilityReminderStillUseful(reminder.kind)) continue;
    const seenKey = "utilityReminder:" + state.currentUser.uid + ":" + reminder.kind + ":" + monthKey;
    if (localStorage.getItem(seenKey) === "1") continue;
    const shown = await showLocalNotification(reminder.title, reminder.body, "mycash-" + reminder.kind);
    if (shown) localStorage.setItem(seenKey, "1");
  }
}

export function startUtilityReminderTimer() {
  checkUtilityReminders();
  setInterval(checkUtilityReminders, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkUtilityReminders();
  });
}

document.getElementById("remind-toggle").onchange = async () => {
  const toggle = document.getElementById("remind-toggle");
  if (toggle.checked) {
    const ok = await enableNotifications();
    if (!ok) toggle.checked = false;
  } else {
    await disableNotifications();
  }
};

document.getElementById("remind-time").onchange = saveRemindTime;

const carToggle = document.getElementById("car-reminder-toggle");
const carTime = document.getElementById("car-reminder-time");
if (carToggle) {
  carToggle.onchange = async () => {
    if (carToggle.checked) {
      const ok = await enableCarReminder();
      if (!ok) carToggle.checked = false;
    } else {
      await disableCarReminder();
    }
  };
}
if (carTime) carTime.onchange = saveCarReminderTime;

const petToggle = document.getElementById("pet-reminder-toggle");
const petTime = document.getElementById("pet-reminder-time");
if (petToggle) {
  petToggle.onchange = async () => {
    if (petToggle.checked) {
      const ok = await enablePetReminder();
      if (!ok) petToggle.checked = false;
    } else {
      await disablePetReminder();
    }
  };
}
if (petTime) petTime.onchange = savePetReminderTime;
const petDays = document.getElementById("pet-reminder-days");
if (petDays) petDays.onchange = savePetReminderTime;

const creditToggle = document.getElementById("credit-reminder-toggle");
const creditTime = document.getElementById("credit-reminder-time");
const creditDays = document.getElementById("credit-reminder-days");
if (creditToggle) {
  creditToggle.onchange = async () => {
    if (creditToggle.checked) {
      const ok = await enableCreditReminder();
      if (!ok) creditToggle.checked = false;
    } else {
      await disableCreditReminder();
    }
  };
}
if (creditTime) creditTime.onchange = saveCreditReminderSetting;
if (creditDays) creditDays.onchange = saveCreditReminderSetting;

["meter", "payment"].forEach(kind => {
  const toggle = document.getElementById("utility-" + kind + "-toggle");
  const day = document.getElementById("utility-" + kind + "-day");
  const time = document.getElementById("utility-" + kind + "-time");
  if (toggle) {
    toggle.onchange = async () => {
      if (toggle.checked) {
        const ok = await enableUtilityReminder(kind);
        if (!ok) toggle.checked = false;
      } else {
        await disableUtilityReminder(kind);
      }
    };
  }
  if (day) day.onchange = () => saveUtilitySetting(kind);
  if (time) time.onchange = () => saveUtilitySetting(kind);
});
