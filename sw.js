/* Service worker: PWA + push-уведомления (Firebase Cloud Messaging). */
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDhi4TZC8VWF1hkBDXo-hZlunt1uqgtA0U",
  authDomain: "moneytrack-001.firebaseapp.com",
  projectId: "moneytrack-001",
  storageBucket: "moneytrack-001.firebasestorage.app",
  messagingSenderId: "778536625147",
  appId: "1:778536625147:web:b63d88be02d8e81b15e15e"
});

const messaging = (() => {
  try { return firebase.messaging(); }
  catch (e) { console.warn("FCM не поддерживается", e); return null; }
})();

/* База приложения: /finance-tracker/ на GitHub Pages, / на своём домене. */
const APP_URL = new URL("./", self.location).href;
const CACHE_NAME = "mycash-app-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  /* Network-first для своих файлов: обновления HTML/CSS/JS подхватываются сразу,
     без ожидания HTTP-кэша GitHub Pages. */
  event.respondWith(
    fetch(req, { cache: "no-store" })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || Response.error()))
  );
});

/* FCM сам показывает уведомление, если в сообщении есть блок notification.
   Здесь показываем только data-only сообщения, чтобы не дублировать. */
if (messaging) messaging.onBackgroundMessage((payload) => {
  const n = payload.notification || {};
  if (n.title || n.body) return;
  const d = payload.data || {};
  const options = {
    body: d.body || "",
    icon: "icons/icon-192.png?v=20261230c",
    badge: "icons/icon-192.png?v=20261230c",
    tag: d.tag || "mycash-reminder",
    data: { url: d.url || APP_URL }
  };
  return self.registration.showNotification(d.title || "MyCashᵖʳᵒ", options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow(APP_URL);
    })
  );
});
