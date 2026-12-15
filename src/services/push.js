/**
 * MyCash: services/push.
 */
import { app, db, doc, sdkPath } from "../config/firebase.js";
import { state } from "../state/store.js";

export const VAPID_KEY = "BCTt_M_O_iCsz3-Ta5lwveSCOowbgkXB_KfRMSAH58KwdcPEQrC4WoXhXschYNtWaVCd3vkaRMP8R3qmcjJFXvs";

let messaging = null, msgGetToken = null, msgDeleteToken = null, messagingSupported = false, fcmReg = null;

export const NOTIF_DEFAULTS = () => ({
  enabled: false, daily: false, time: "20:00",
  meterEnabled: false, meterDay: 20, meterTime: "10:00",
  paymentEnabled: false, paymentDay: 25, paymentTime: "10:00",
  carEnabled: false, carTime: "10:00"
});

export const getNotifRef = () => state.currentUser ? doc(db, "notificationSubscriptions", state.currentUser.uid) : null;

export async function initMessaging() {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
  try {
    const mod = await import(sdkPath + "/firebase-messaging.js");
    if (!(mod.isSupported && await mod.isSupported())) return;
    messagingSupported = true;
    messaging = mod.getMessaging(app);
    msgGetToken = mod.getToken;
    msgDeleteToken = mod.deleteToken;
    mod.onMessage(messaging, payload => {
      const n = payload.notification || {};
      if (!n.title && !n.body) return;
      if (Notification.permission !== "granted") return;
      navigator.serviceWorker.getRegistration("firebase-messaging-sw.js")
        .then(reg => {
          if (reg) reg.showNotification(n.title || "MyCash", { body: n.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png" });
          else new Notification(n.title || "MyCash", { body: n.body || "", icon: "icons/icon-192.png" });
        })
        .catch(() => {});
    });
  } catch (e) {
    console.error("messaging init", e);
  }
}

export async function ensureToken() {
  if (!messagingSupported || !msgGetToken || !VAPID_KEY) return null;
  try {
    if (!fcmReg) fcmReg = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    return await msgGetToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: fcmReg });
  } catch (e) {
    console.error("getToken", e);
    return null;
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
