/**
 * MyCashᵖʳᵒ: services/push.
 */
import { app, db, doc, sdkPath } from "../config/firebase.js";
import { state } from "../state/store.js";

export const VAPID_KEY = "BCTt_M_O_iCsz3-Ta5lwveSCOowbgkXB_KfRMSAH58KwdcPEQrC4WoXhXschYNtWaVCd3vkaRMP8R3qmcjJFXvs";

let messaging = null, msgGetToken = null, messagingSupported = false, fcmReg = null;
let messagingInit = null;
let lastPushError = "";

export const NOTIF_DEFAULTS = () => ({
  enabled: false, daily: false, time: "20:00",
  meterEnabled: false, meterDay: 20, meterTime: "10:00",
  paymentEnabled: false, paymentDay: 25, paymentTime: "10:00",
  carEnabled: false, carTime: "10:00",
  petEnabled: false, petTime: "10:00", leadDays: 3,
  creditEnabled: false, creditTime: "10:00", creditLeadDays: 0
});

export const getNotifRef = () => state.currentUser ? doc(db, "notificationSubscriptions", state.currentUser.uid) : null;

export const getPushError = () => lastPushError;

async function setupMessaging() {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
  try {
    const mod = await import(sdkPath + "/firebase-messaging.js");
    if (!(mod.isSupported && await mod.isSupported())) return;
    messagingSupported = true;
    messaging = mod.getMessaging(app);
    msgGetToken = mod.getToken;
    mod.onMessage(messaging, payload => {
      const n = payload.notification || {};
      if (!n.title && !n.body) return;
      if (Notification.permission !== "granted") return;
      navigator.serviceWorker.ready
        .then(reg => reg.showNotification(n.title || "MyCashᵖʳᵒ", {
          body: n.body || "",
          icon: "icons/icon-192.png?v=20261230c",
          badge: "icons/icon-192.png?v=20261230c"
        }))
        .catch(() => {});
    });
  } catch (e) {
    lastPushError = e && e.message ? e.message : String(e);
    console.error("messaging init", e);
  }
}

export function initMessaging() {
  if (!messagingInit) messagingInit = setupMessaging();
  return messagingInit;
}

/* Ждём активации нового воркера после обновления sw.js. */
function waitForActivation(reg) {
  const worker = reg.installing || reg.waiting;
  if (!worker) return Promise.resolve(reg);
  return new Promise(resolve => {
    const done = () => {
      worker.removeEventListener("statechange", onChange);
      clearTimeout(timer);
      resolve(reg);
    };
    const onChange = () => {
      if (worker.state === "activated" || worker.state === "redundant") done();
    };
    const timer = setTimeout(done, 10000);
    worker.addEventListener("statechange", onChange);
  });
}

function getTokenWith(reg) {
  return msgGetToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
}

export async function ensureToken() {
  await initMessaging();
  if (!messagingSupported || !msgGetToken || !VAPID_KEY) return null;
  lastPushError = "";
  try {
    if (!fcmReg) {
      await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
      fcmReg = await navigator.serviceWorker.ready;
    }
    if (fcmReg.installing || fcmReg.waiting) await waitForActivation(fcmReg);
    return await getTokenWith(fcmReg);
  } catch (e) {
    /* Иногда воркер успевает обновиться только со второй попытки. */
    try {
      fcmReg = await navigator.serviceWorker.ready;
      await waitForActivation(fcmReg);
      return await getTokenWith(fcmReg);
    } catch (e2) {
      const err = e2 || e;
      lastPushError = err && err.code ? err.code : (err && err.message ? err.message : String(err));
      console.error("getToken", err);
      return null;
    }
  }
}

export async function requestNotificationPermission() {
  if (!("Notification" in window)) return "denied";
  let perm = Notification.permission;
  if (perm === "default") {
    try { perm = await Notification.requestPermission(); } catch (_) { perm = "denied"; }
  }
  return perm;
}
