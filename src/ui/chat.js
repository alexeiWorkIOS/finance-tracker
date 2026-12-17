/**
 * MyCashᵖʳᵒ: ui/chat — общий чат участников синхронизации.
 */
import { addDoc, collection, db, doc, getDoc, limit, onSnapshot, orderBy, query } from "../config/firebase.js";
import { state } from "../state/store.js";
import { avatarSvg, currentAvatarId } from "./avatar.js";

let unsubChat = null;
let chatOpen = false;
let inboxCode = "";
let lastUiCode = "";
let lastDocs = [];
let unreadCount = 0;
let lastRead = 0;
let sending = false;
let memberInfo = {};

const AV_COLORS = ["#2563eb", "#db2777", "#059669", "#d97706", "#7c3aed", "#0891b2"];

function myName() {
  const u = state.currentUser;
  return (u && (u.displayName || (u.email || "").split("@")[0])) || "Участник";
}

function initials(name) {
  const s = String(name || "?").trim();
  return s ? s.charAt(0).toUpperCase() : "?";
}

function colorFor(uid) {
  let h = 0;
  for (const ch of String(uid || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AV_COLORS[h % AV_COLORS.length];
}

function timeLabel(ts) {
  const d = new Date(Number(ts) || Date.now());
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function dayLabel(ts) {
  const d = new Date(Number(ts) || Date.now());
  const now = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, now)) return "Сегодня";
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (same(d, y)) return "Вчера";
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function readKey(uid, code) {
  return "chatRead:" + uid + ":" + code;
}

function loadLastRead(uid, code) {
  const saved = Number(localStorage.getItem(readKey(uid, code)));
  if (saved > 0) return saved;
  const now = Date.now();
  localStorage.setItem(readKey(uid, code), String(now));
  return now;
}

function markRead() {
  const uid = state.currentUser ? state.currentUser.uid : "";
  if (!uid || !inboxCode) return;
  lastRead = Math.max(lastRead || 0, Date.now());
  localStorage.setItem(readKey(uid, inboxCode), String(lastRead));
  if (unreadCount !== 0) {
    unreadCount = 0;
    updateBadge();
  }
}

function updateBadge() {
  const btn = document.getElementById("chat-btn");
  if (!btn) return;
  if (unreadCount > 0) {
    btn.classList.add("has-count");
    btn.dataset.count = unreadCount > 99 ? "99+" : String(unreadCount);
  } else {
    btn.classList.remove("has-count");
    btn.removeAttribute("data-count");
  }
}

function countUnread(docs) {
  const myUid = state.currentUser ? state.currentUser.uid : "";
  return docs.filter(m => m.uid !== myUid && Number(m.createdAt || 0) > lastRead).length;
}

function renderMessages(docs) {
  const list = document.getElementById("chat-list");
  const empty = document.getElementById("chat-empty");
  if (!list) return;
  list.innerHTML = "";
  if (empty) empty.style.display = docs.length ? "none" : "flex";
  const myUid = state.currentUser ? state.currentUser.uid : "";
  let lastDay = "";
  docs.forEach(m => {
    const day = dayLabel(m.createdAt);
    if (day !== lastDay) {
      lastDay = day;
      const sep = document.createElement("div");
      sep.className = "chat-day";
      sep.textContent = day;
      list.appendChild(sep);
    }
    const mine = m.uid && m.uid === myUid;
    const row = document.createElement("div");
    row.className = "chat-msg" + (mine ? " mine" : "");
    if (!mine) {
      const av = document.createElement("span");
      av.className = "chat-av";
      const info = memberInfo[m.uid] || {};
      const avatarData = m.avatar || info.avatar;
      if (avatarData) {
        av.classList.add("has-avatar");
        av.innerHTML = avatarSvg(avatarData, 24);
      } else {
        av.style.background = colorFor(m.uid);
        av.textContent = initials(m.name || info.name);
      }
      row.appendChild(av);
    }
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    if (!mine) {
      const author = document.createElement("div");
      author.className = "chat-author";
      author.textContent = m.name || "Участник";
      bubble.appendChild(author);
    }
    const text = document.createElement("div");
    text.className = "chat-text";
    text.textContent = m.text || "";
    bubble.appendChild(text);
    const time = document.createElement("div");
    time.className = "chat-time";
    time.textContent = timeLabel(m.createdAt);
    bubble.appendChild(time);
    row.appendChild(bubble);
    list.appendChild(row);
  });
  list.scrollTop = list.scrollHeight;
}

function stopChatListener() {
  if (unsubChat) { unsubChat(); unsubChat = null; }
}

function subscribeChat(code) {
  stopChatListener();
  inboxCode = code;
  lastDocs = [];
  memberInfo = {};
  getDoc(doc(db, "spaces", code)).then(snap => {
    if (inboxCode !== code) return;
    const data = snap.exists() ? snap.data() : {};
    memberInfo = data.membersInfo && typeof data.membersInfo === "object" ? data.membersInfo : {};
    if (chatOpen && lastDocs.length) renderMessages(lastDocs);
  }).catch(() => {});
  const uid = state.currentUser ? state.currentUser.uid : "";
  if (uid) lastRead = loadLastRead(uid, code);
  const empty = document.getElementById("chat-empty");
  if (empty) { empty.textContent = "Загружаем сообщения…"; empty.style.display = "flex"; }
  const list = document.getElementById("chat-list");
  if (list) list.innerHTML = "";
  const ref = collection(db, "spaces", code, "messages");
  unsubChat = onSnapshot(
    query(ref, orderBy("createdAt", "asc"), limit(200)),
    snap => {
      if (inboxCode !== code) return;
      lastDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (chatOpen && state.syncCode === code) {
        const emptyEl = document.getElementById("chat-empty");
        if (emptyEl) emptyEl.textContent = "Сообщений пока нет. Напишите первым.";
        renderMessages(lastDocs);
        markRead();
      } else {
        unreadCount = countUnread(lastDocs);
        updateBadge();
      }
    },
    err => {
      const emptyEl = document.getElementById("chat-empty");
      if (emptyEl) { emptyEl.textContent = "Не удалось загрузить чат: " + err.message; emptyEl.style.display = "flex"; }
    }
  );
}

function openChat() {
  if (!state.syncCode || !state.currentUser) return;
  const overlay = document.getElementById("chat-overlay");
  if (!overlay) return;
  chatOpen = true;
  const label = document.getElementById("chat-code-label");
  if (label) label.textContent = "Код " + state.syncCode;
  overlay.style.display = "flex";
  document.body.classList.add("sheet-open");
  if (inboxCode !== state.syncCode) subscribeChat(state.syncCode);
  if (lastDocs.length) {
    const empty = document.getElementById("chat-empty");
    if (empty) empty.style.display = "none";
    renderMessages(lastDocs);
  }
  markRead();
  const input = document.getElementById("chat-input");
  if (input && typeof window.hydrateIcons === "function") window.hydrateIcons(overlay);
  requestAnimationFrame(() => { if (input) input.focus(); });
}

function closeChat() {
  if (!chatOpen) return;
  chatOpen = false;
  markRead();
  const overlay = document.getElementById("chat-overlay");
  if (overlay) overlay.style.display = "none";
  document.body.classList.remove("sheet-open");
}

export function updateChatUI() {
  const btn = document.getElementById("chat-btn");
  const active = !!(state.syncCode && state.currentUser);
  if (btn) btn.style.display = active ? "flex" : "none";
  if (!active) {
    if (chatOpen) closeChat();
    stopChatListener();
    inboxCode = "";
    lastUiCode = "";
    lastDocs = [];
    unreadCount = 0;
    updateBadge();
    return;
  }
  if (inboxCode !== state.syncCode) {
    subscribeChat(state.syncCode);
  }
  lastUiCode = state.syncCode;
}

async function sendMessage() {
  const input = document.getElementById("chat-input");
  if (!input) return;
  const text = input.value.trim();
  if (!text || !state.syncCode || !state.currentUser || sending) return;
  sending = true;
  const btn = document.querySelector("#chat-form .chat-send");
  if (btn) btn.disabled = true;
  try {
    await addDoc(collection(db, "spaces", state.syncCode, "messages"), {
      uid: state.currentUser.uid,
      name: myName(),
      avatar: currentAvatarId(),
      text: text.slice(0, 1000),
      createdAt: Date.now()
    });
    input.value = "";
  } catch (e) {
    alert("Не удалось отправить сообщение: " + e.message);
  } finally {
    sending = false;
    if (btn) btn.disabled = false;
    input.focus();
  }
}

const chatBtn = document.getElementById("chat-btn");
if (chatBtn) chatBtn.onclick = openChat;

const chatClose = document.getElementById("chat-close");
if (chatClose) chatClose.onclick = closeChat;

const chatOverlay = document.getElementById("chat-overlay");
if (chatOverlay) chatOverlay.onclick = e => { if (e.target.id === "chat-overlay") closeChat(); };

const chatForm = document.getElementById("chat-form");
if (chatForm) chatForm.addEventListener("submit", e => { e.preventDefault(); sendMessage(); });

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && chatOpen) closeChat();
});

updateChatUI();
