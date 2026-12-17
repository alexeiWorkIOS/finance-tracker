/**
 * MyCashᵖʳᵒ: ui/suggestions.
 */
import { addDoc, collection, db, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, updateDoc, where } from "../config/firebase.js";
import { state } from "../state/store.js";
import { isAdminUser } from "./admin.js";
import { showLocalNotification } from "./notifications.js";
import { esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

export const SUGGESTION_MAX = 1200;

export const SUGGESTION_ADMIN_NAME = "Администратор MyCashᵖʳᵒ";

const SUGGESTION_KINDS = {
  bug: {
    icon: "bug",
    title: "Сообщить об ошибке",
    label: "Ваше сообщение",
    subUser: "Опишите проблему — администрация ответит лично вам",
    subAdmin: "Сообщения об ошибках и идеи пользователей — ответ увидит только автор",
    placeholder: "Что пошло не так? Опишите ошибку как можно подробнее…",
    inputAria: "Описание ошибки",
    emptyTitleUser: "Вы ещё не сообщали об ошибках",
    emptyTextUser: "Если что-то сломалось или работает странно — напишите нам.",
    emptyTitleAdmin: "Пока нет сообщений об ошибках",
    emptyTextAdmin: "Здесь появятся сообщения пользователей.",
    shortText: "Опишите ошибку подробнее — хотя бы несколько слов.",
    sentTitle: "Сообщение отправлено",
    sentText: "Спасибо! Администрация ответит лично вам."
  },
  idea: {
    icon: "sparkles",
    title: "Предложить идею",
    label: "Ваша идея",
    subUser: "Расскажите, что хотелось бы улучшить — администрация ответит лично вам",
    subAdmin: "Идеи пользователей — ответ увидит только автор",
    placeholder: "Какая идея? Опишите, как это должно работать…",
    inputAria: "Описание идеи",
    emptyTitleUser: "Вы ещё не предлагали идеи",
    emptyTextUser: "Расскажите, что хотелось бы улучшить или добавить в MyCashᵖʳᵒ.",
    emptyTitleAdmin: "Пока нет идей от пользователей",
    emptyTextAdmin: "Здесь появятся идеи пользователей.",
    shortText: "Опишите идею подробнее — хотя бы несколько слов.",
    sentTitle: "Идея отправлена",
    sentText: "Спасибо! Администрация ответит лично вам."
  }
};

export function suggestionKind() {
  return state.suggestionKind === "idea" ? "idea" : "bug";
}

function suggestionKindMeta() {
  return SUGGESTION_KINDS[suggestionKind()];
}

function applySuggestionKindUi() {
  const meta = suggestionKindMeta();
  const kind = suggestionKind();
  const title = document.getElementById("suggestions-title");
  if (title) title.textContent = meta.title;
  const heroIco = document.querySelector("#suggestions-overlay .sg-hero-ico");
  if (heroIco) heroIco.innerHTML = svgIcon(meta.icon, 21);
  const label = document.getElementById("sg-compose-label");
  if (label) label.innerHTML = "<span>" + svgIcon(meta.icon, 14) + "</span>" + meta.label;
  const input = document.getElementById("suggestion-text");
  if (input) {
    input.placeholder = meta.placeholder;
    input.setAttribute("aria-label", meta.inputAria);
  }
  document.querySelectorAll("#sg-kind .sg-kind-btn").forEach(btn => {
    const sel = btn.dataset.sgKind === kind;
    btn.classList.toggle("sel", sel);
    btn.setAttribute("aria-selected", String(sel));
  });
}

export function sgSeenKey(kind) {
  return "mycashSuggestionSeen:" + kind + ":" + (state.currentUser ? state.currentUser.uid : "anon");
}

export function sgSeenAt(kind) {
  const value = Number(localStorage.getItem(sgSeenKey(kind)));
  return Number.isFinite(value) ? value : 0;
}

export function sgMarkSeen() {
  if (!state.currentUser) return;
  const now = String(Date.now());
  localStorage.setItem(sgSeenKey("answer"), now);
  if (isAdminUser()) localStorage.setItem(sgSeenKey("admin"), now);
}

export function sgIsOpen() {
  const ov = document.getElementById("suggestions-overlay");
  return !!ov && ov.style.display === "flex";
}

export function sgPending() {
  return state.suggestionDocs.filter(s => s.status !== "answered");
}

export function sgUnreadAnswers() {
  if (!state.currentUser) return 0;
  const seen = sgSeenAt("answer");
  return state.suggestionDocs.filter(s =>
    s.authorUid === state.currentUser.uid &&
    s.status === "answered" &&
    Number(s.answeredAt) > seen
  ).length;
}

export function sgInitials(name) {
  return String(name || "").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
}

export function sgTruncate(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export function sgSuggestionWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "сообщение";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "сообщения";
  return "сообщений";
}

export function sgDate(ts) {
  const value = Number(ts);
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return "сегодня, " + time;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "вчера, " + time;
  const opts = { day: "numeric", month: "short" };
  if (d.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return d.toLocaleDateString("ru-RU", opts) + ", " + time;
}

export async function sgUserName() {
  let name = String(state.currentUser && state.currentUser.displayName || "").trim();
  if (!name && state.currentUser) {
    try {
      const snap = await getDoc(doc(db, "profiles", state.currentUser.uid));
      if (snap.exists()) name = String(snap.data().name || "").trim();
    } catch (_) {}
  }
  return (name || "Пользователь").slice(0, 60);
}

export function renderAdminSuggestionCard() {
  const card = document.getElementById("admin-sug-card");
  if (!card) return;
  if (!isAdminUser()) {
    card.style.display = "none";
    return;
  }
  const pending = sgPending();
  card.style.display = "flex";
  const ico = document.getElementById("admin-sug-ico");
  if (ico && !ico.innerHTML) ico.innerHTML = svgIcon("sparkles", 18);
  const count = document.getElementById("admin-sug-count");
  if (count) {
    count.textContent = String(pending.length);
    count.style.display = pending.length ? "inline-flex" : "none";
  }
  const sub = document.getElementById("admin-sug-sub");
  if (sub) {
    sub.textContent = pending.length
      ? "Без ответа: " + pending.length + " · последнее: " + (pending[0].authorName || "Пользователь")
      : "Все сообщения об ошибках и ответы администрации";
  }
}

export function updateSuggestionBadges() {
  const admin = isAdminUser();
  const pending = admin ? sgPending().length : 0;
  const unread = sgUnreadAnswers();
  const count = admin ? pending : unread;

  const menuBadge = document.getElementById("menu-suggestions-badge");
  if (menuBadge) {
    menuBadge.textContent = count > 99 ? "99+" : String(count);
    menuBadge.style.display = count ? "inline-flex" : "none";
  }

  const shield = document.getElementById("admin-shield-btn");
  if (shield) {
    const show = admin && pending > 0;
    shield.classList.toggle("has-count", show);
    if (show) {
      shield.dataset.count = pending > 9 ? "9+" : String(pending);
      shield.title = "Админ-панель · " + pending + " " + sgSuggestionWord(pending) + " без ответа";
      shield.setAttribute("aria-label", shield.title);
    } else {
      delete shield.dataset.count;
      shield.title = "Админ-панель";
      shield.setAttribute("aria-label", "Админ-панель");
    }
  }

  renderAdminSuggestionCard();
}

export function hideSuggestionToast() {
  const toast = document.getElementById("sg-toast");
  if (toast) toast.classList.remove("visible");
}

export function showSuggestionToast(opts, delay) {
  const toast = document.getElementById("sg-toast");
  if (!toast) return;
  clearTimeout(state.sgToastTimer);
  clearTimeout(state.sgToastHideTimer);
  const paint = () => {
    const icon = document.getElementById("sg-toast-ico");
    const title = document.getElementById("sg-toast-title");
    const text = document.getElementById("sg-toast-text");
    if (icon) {
      if (opts.kind === "beta") {
        icon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
      } else {
        const name = opts.kind === "admin" ? "megaphone" : opts.kind === "answer" ? "message-square" : "check";
        icon.innerHTML = svgIcon(name, 18);
      }
    }
    if (title) title.textContent = opts.title || "MyCashᵖʳᵒ";
    if (text) text.textContent = opts.text || "";
    toast.className = "sg-toast " + (opts.kind || "info") + " visible";
    state.sgToastHideTimer = setTimeout(hideSuggestionToast, opts.hold || 7500);
    if (opts.native) {
      showLocalNotification(opts.title || "MyCashᵖʳᵒ", opts.text || "", "mycash-suggestion-" + (opts.kind || "info")).catch(() => {});
    }
  };
  if (delay) state.sgToastTimer = setTimeout(paint, delay);
  else paint();
}

export function notifySuggestionChanges(prevMap, firstLoad) {
  if (!state.currentUser || sgIsOpen()) return;

  if (isAdminUser()) {
    const seen = sgSeenAt("admin");
    const fresh = (firstLoad
      ? sgPending().filter(s => Number(s.createdAt) > seen)
      : sgPending().filter(s => !prevMap.has(s.id))
    ).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    if (!fresh.length) return;
    const latest = fresh[0];
    showSuggestionToast({
      kind: "admin",
      title: fresh.length === 1 ? "Новое сообщение об ошибке" : "Новые сообщения об ошибке: " + fresh.length,
      text: (latest.authorName || "Пользователь") + ": " + sgTruncate(latest.text, 110),
      native: !firstLoad
    }, firstLoad ? 5000 : 300);
    return;
  }

  const seen = sgSeenAt("answer");
  const fresh = state.suggestionDocs.filter(s => {
    if (s.authorUid !== state.currentUser.uid || s.status !== "answered") return false;
    const answeredAt = Number(s.answeredAt || 0);
    if (answeredAt <= seen) return false;
    const prev = prevMap.get(s.id);
    return !prev || Number(prev.answeredAt || 0) < answeredAt;
  }).sort((a, b) => Number(b.answeredAt || 0) - Number(a.answeredAt || 0));
  if (!fresh.length) return;

  const latest = fresh[0];
  showSuggestionToast({
    kind: "answer",
    title: "Вам ответили на сообщение об ошибке",
    text: SUGGESTION_ADMIN_NAME + ": " + sgTruncate(latest.answer, 120),
    native: !firstLoad
  }, firstLoad ? 5000 : 300);
}

export function subscribeSuggestions() {
  if (!state.currentUser) return;
  if (state.unsubSuggestions) { state.unsubSuggestions(); state.unsubSuggestions = null; }
  state.suggestionsError = "";
  state.suggestionsLive = false;
  const admin = isAdminUser();
  const source = admin
    ? query(collection(db, "suggestions"), orderBy("createdAt", "desc"))
    : query(collection(db, "suggestions"), where("authorUid", "==", state.currentUser.uid));
  state.unsubSuggestions = onSnapshot(source, snap => {
    const prevMap = new Map(state.suggestionDocs.map(s => [s.id, s]));
    const firstLoad = !state.suggestionsLive && !snap.metadata.fromCache;
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!admin) docs.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    state.suggestionDocs = docs;
    if (!snap.metadata.fromCache) state.suggestionsLive = true;
    state.suggestionsError = "";
    notifySuggestionChanges(prevMap, firstLoad);
    renderSuggestions();
    updateSuggestionBadges();
  }, err => {
    console.error("suggestions", err);
    state.suggestionsLive = true;
    state.suggestionsError = err && err.message ? err.message : "Не удалось загрузить сообщения.";
    renderSuggestions();
    updateSuggestionBadges();
  });
}

export function suggestionCardHtml(s) {
  const name = s.authorName || "Пользователь";
  const answered = s.status === "answered" && !!s.answer;
  const kindLabel = s.kind === "idea" ? "Идея" : "Ошибка";
  const status = answered
    ? "<span class='sg-status answered'>Отвечено</span>"
    : "<span class='sg-status pending'>Ждёт ответа</span>";

  const reply = answered
    ? "<div class='sg-reply'>" +
        "<div class='sg-reply-head'>" +
          "<span class='sg-reply-ava'>A</span>" +
          "<div class='sg-reply-meta'>" +
            "<span class='sg-reply-name'>" + esc(SUGGESTION_ADMIN_NAME) + "</span>" +
            "<span class='sg-reply-date'>" + esc(sgDate(s.answeredAt)) + "</span>" +
          "</div>" +
          "<span class='sg-reply-check'>" + svgIcon("check", 15) + "</span>" +
        "</div>" +
        "<div class='sg-reply-text'>" + esc(s.answer) + "</div>" +
        "<div class='sg-signature'>С уважением,<br><b>Администрация MyCashᵖʳᵒ</b></div>" +
      "</div>"
    : "";

  let adminForm = "";
  if (isAdminUser()) {
    const deleteBtn = "<button class='sg-delete-btn' type='button' data-sg-delete='" + esc(s.id) + "' aria-label='Удалить сообщение'>" +
      svgIcon("trash-2", 13) + "Удалить</button>";
    if (!answered || state.sgEditingId === s.id) {
      const draft = state.sgDrafts[s.id] != null ? state.sgDrafts[s.id] : (answered ? s.answer : "");
      adminForm = "<div class='sg-admin'>" +
        "<textarea data-sg-draft='" + esc(s.id) + "' maxlength='" + SUGGESTION_MAX + "' rows='2' placeholder='Напишите ответ пользователю…'>" + esc(draft) + "</textarea>" +
        "<div class='sg-admin-actions'>" +
          "<button class='sg-answer-btn' type='button' data-sg-answer='" + esc(s.id) + "'>" + (answered ? "Обновить ответ" : "Ответить") + "</button>" +
          (answered ? "<button class='sg-cancel-btn' type='button' data-sg-cancel='" + esc(s.id) + "'>Отмена</button>" : "") +
          deleteBtn +
        "</div>" +
      "</div>";
    } else {
      adminForm = "<div class='sg-admin-tools'>" +
        "<button class='sg-edit-btn' type='button' data-sg-edit='" + esc(s.id) + "'>Изменить ответ</button>" +
        deleteBtn +
      "</div>";
    }
  }

  return "<article class='sg-card' data-sg-id='" + esc(s.id) + "'>" +
    "<div class='sg-card-head'>" +
      "<span class='sg-avatar'>" + esc(sgInitials(name)) + "</span>" +
      "<div class='sg-author'>" +
        "<span class='sg-author-name'>" + esc(name) + "</span>" +
        "<span class='sg-author-date'>" + esc(sgDate(s.createdAt)) + " · " + kindLabel + "</span>" +
      "</div>" +
      status +
    "</div>" +
    "<div class='sg-text'>" + esc(s.text) + "</div>" +
    reply + adminForm +
  "</article>";
}

export function renderSuggestions() {
  const feed = document.getElementById("suggestions-feed");
  if (!feed) return;
  const total = state.suggestionDocs.length;
  const answered = state.suggestionDocs.filter(s => s.status === "answered").length;
  const pending = total - answered;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set("sg-total", String(total));
  set("sg-answered", String(answered));
  set("sg-pending", String(pending));
  set("sg-feed-count", total ? total + " " + sgSuggestionWord(total) : "");
  set("sg-feed-title", isAdminUser() ? "Все сообщения" : "Ваши сообщения");
  const meta = suggestionKindMeta();
  set("sg-hero-sub", isAdminUser() ? meta.subAdmin : meta.subUser);
  applySuggestionKindUi();

  if (!total) {
    feed.innerHTML = state.suggestionsError
      ? "<div class='sg-empty'><span class='sg-empty-ico'>" + svgIcon("message-square", 22) + "</span><b>Не удалось загрузить ленту</b><span>Нужно загрузить правила Firestore из файла firestore.rules: firebase deploy --only firestore:rules</span></div>"
      : isAdminUser()
        ? "<div class='sg-empty'><span class='sg-empty-ico'>" + svgIcon(meta.icon, 22) + "</span><b>" + meta.emptyTitleAdmin + "</b><span>" + meta.emptyTextAdmin + "</span></div>"
        : "<div class='sg-empty'><span class='sg-empty-ico'>" + svgIcon(meta.icon, 22) + "</span><b>" + meta.emptyTitleUser + "</b><span>" + meta.emptyTextUser + "</span></div>";
    return;
  }
  feed.innerHTML = state.suggestionDocs.map(suggestionCardHtml).join("");
}

export function updateSuggestionCounter() {
  const input = document.getElementById("suggestion-text");
  const counter = document.getElementById("suggestion-counter");
  if (!input || !counter) return;
  const length = input.value.length;
  counter.textContent = length + " / " + SUGGESTION_MAX;
  counter.classList.toggle("near", length > SUGGESTION_MAX - 120);
}

export function openSuggestions(kind) {
  if (!state.currentUser) return;
  const ov = document.getElementById("suggestions-overlay");
  if (!ov) return;
  if (kind === "idea" || kind === "bug") state.suggestionKind = kind;
  state.sgEditingId = null;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  sgMarkSeen();
  applySuggestionKindUi();
  renderSuggestions();
  updateSuggestionBadges();
}

export function closeSuggestions() {
  const ov = document.getElementById("suggestions-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  state.sgEditingId = null;
  state.sgDrafts = {};
  const adminOv = document.getElementById("admin-overlay");
  if (!adminOv || adminOv.style.display !== "flex") document.body.classList.remove("sheet-open");
}

export async function submitSuggestion(event) {
  event.preventDefault();
  if (!state.currentUser) return;
  const input = document.getElementById("suggestion-text");
  const button = document.getElementById("suggestion-send");
  if (!input) return;
  const text = input.value.trim();
  const meta = suggestionKindMeta();
  const kind = suggestionKind();
  if (text.length < 3) {
    input.focus();
    showSuggestionToast({ kind: "info", title: "Слишком коротко", text: meta.shortText });
    return;
  }
  if (button) button.disabled = true;
  try {
    const authorName = await sgUserName();
    await addDoc(collection(db, "suggestions"), {
      authorUid: state.currentUser.uid,
      authorName,
      kind,
      text: text.slice(0, SUGGESTION_MAX),
      createdAt: Date.now(),
      status: "pending",
      answer: "",
      answerAuthor: "",
      answeredAt: 0
    });
    input.value = "";
    updateSuggestionCounter();
    showSuggestionToast({
      kind: "sent",
      title: meta.sentTitle,
      text: meta.sentText
    });
  } catch (e) {
    alert("Не удалось отправить сообщение: " + e.message);
  } finally {
    if (button) button.disabled = false;
  }
}

export async function deleteSuggestion(id, button) {
  if (!isAdminUser()) return;
  const item = state.suggestionDocs.find(s => s.id === id);
  if (!item) return;
  const author = item.authorName || "Пользователь";
  if (!confirm("Удалить сообщение от «" + author + "»? Его нельзя будет восстановить.")) return;
  if (button) button.disabled = true;
  try {
    await deleteDoc(doc(db, "suggestions", id));
    delete state.sgDrafts[id];
    if (state.sgEditingId === id) state.sgEditingId = null;
    showSuggestionToast({
      kind: "info",
      title: "Сообщение удалено",
      text: "Оно больше не отображается в ленте."
    });
  } catch (e) {
    alert("Не удалось удалить сообщение: " + e.message);
  } finally {
    if (button) button.disabled = false;
  }
}

export async function submitSuggestionAnswer(id, button) {
  if (!isAdminUser()) return;
  const input = document.querySelector("[data-sg-draft='" + id + "']");
  const answer = input ? input.value.trim() : "";
  if (answer.length < 2) {
    if (input) input.focus();
    return;
  }
  if (button) button.disabled = true;
  try {
    await updateDoc(doc(db, "suggestions", id), {
      answer: answer.slice(0, SUGGESTION_MAX),
      answerAuthor: SUGGESTION_ADMIN_NAME,
      answeredAt: Date.now(),
      status: "answered"
    });
    state.sgDrafts[id] = "";
    state.sgEditingId = null;
    showSuggestionToast({
      kind: "sent",
      title: "Ответ опубликован",
      text: "Автор сообщения получит уведомление с вашим ответом."
    });
  } catch (e) {
    alert("Не удалось отправить ответ: " + e.message);
  } finally {
    if (button) button.disabled = false;
  }
}

document.getElementById("menu-suggestions").onclick = () => openSuggestions("bug");

document.getElementById("menu-ideas").onclick = () => openSuggestions("idea");

document.querySelectorAll("#sg-kind .sg-kind-btn").forEach(btn => {
  btn.onclick = () => {
    const kind = btn.dataset.sgKind === "idea" ? "idea" : "bug";
    if (suggestionKind() === kind) return;
    state.suggestionKind = kind;
    applySuggestionKindUi();
    renderSuggestions();
    const input = document.getElementById("suggestion-text");
    if (input) input.focus();
  };
});

document.getElementById("suggestions-close").onclick = closeSuggestions;

document.getElementById("suggestions-overlay").onclick = (e) => {
  if (e.target.id === "suggestions-overlay") closeSuggestions();
};

document.getElementById("suggestion-form").addEventListener("submit", submitSuggestion);

document.getElementById("suggestion-text").addEventListener("input", updateSuggestionCounter);

export const suggestionsFeed = document.getElementById("suggestions-feed");

suggestionsFeed.addEventListener("input", (e) => {
  const input = e.target.closest("[data-sg-draft]");
  if (input) state.sgDrafts[input.dataset.sgDraft] = input.value;
});

suggestionsFeed.addEventListener("click", (e) => {
  const deleteBtn = e.target.closest("[data-sg-delete]");
  if (deleteBtn) {
    deleteSuggestion(deleteBtn.dataset.sgDelete, deleteBtn);
    return;
  }
  const answerBtn = e.target.closest("[data-sg-answer]");
  if (answerBtn) {
    submitSuggestionAnswer(answerBtn.dataset.sgAnswer, answerBtn);
    return;
  }
  const editBtn = e.target.closest("[data-sg-edit]");
  if (editBtn) {
    state.sgEditingId = editBtn.dataset.sgEdit;
    renderSuggestions();
    setTimeout(() => {
      const input = document.querySelector("[data-sg-draft='" + state.sgEditingId + "']");
      if (input) input.focus();
    }, 40);
    return;
  }
  const cancelBtn = e.target.closest("[data-sg-cancel]");
  if (cancelBtn) {
    state.sgEditingId = null;
    state.sgDrafts[cancelBtn.dataset.sgCancel] = "";
    renderSuggestions();
  }
});

document.getElementById("admin-sug-open").onclick = openSuggestions;

document.getElementById("sg-toast").onclick = () => {
  hideSuggestionToast();
  openSuggestions();
};

document.getElementById("sg-toast-close").onclick = (e) => {
  e.stopPropagation();
  hideSuggestionToast();
};

updateSuggestionCounter();
