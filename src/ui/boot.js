/**
 * MyCash: ui/boot.
 */
import { APP_VERSION, UPDATES } from "../config/content.js";
import { auth, createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "../config/firebase.js";
import { initMessaging } from "../services/push.js";
import { state } from "../state/store.js";
import { applyHomeSections, renderHomeSectionsSettings } from "./homeSections.js";
import { startUtilityReminderTimer } from "./notifications.js";
import { subscribeUsersCount } from "./profileStats.js";
import { applyTheme, setCurrency, setGender, syncCustomInputs, updateCustomSwatch } from "./theme.js";
import { showSuggestionToast } from "./suggestions.js";
import { renderWhatsNew } from "./whatsNew.js";

applyTheme(localStorage.getItem("theme") || "light");

applyHomeSections();

renderHomeSectionsSettings();

updateCustomSwatch();

syncCustomInputs();

setCurrency(state.currency);

setGender(state.gender);

document.getElementById("whats-new-ver").textContent = "Beta " + APP_VERSION;

document.getElementById("profile-version").textContent = (UPDATES[0].name ? UPDATES[0].name + " · " : "") + "Версия " + APP_VERSION;

renderWhatsNew();

const betaBadge = document.getElementById("beta-badge-btn");
if (betaBadge) {
  betaBadge.onclick = () => showSuggestionToast({
    kind: "beta",
    title: "Приложение в BETA",
    text: "MyCash ещё в бета-версии. Возможны ошибки, а возможности могут меняться. Спасибо, что тестируете!",
    hold: 7000
  });
}

subscribeUsersCount();

initMessaging();

startUtilityReminderTimer();

document.getElementById("login-btn").onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth, document.getElementById("email").value.trim(), document.getElementById("password").value);
  } catch (e) { alert("Ошибка входа: " + e.message); }
};

document.getElementById("reg-btn").onclick = async () => {
  try {
    await createUserWithEmailAndPassword(auth, document.getElementById("email").value.trim(), document.getElementById("password").value);
  } catch (e) { alert("Ошибка регистрации: " + e.message); }
};

function showAuthMsg(text, ok) {
  const box = document.getElementById("auth-msg");
  if (!box) return;
  box.textContent = text;
  box.className = "auth-msg " + (ok ? "ok" : "err");
}

document.getElementById("reset-btn").onclick = async () => {
  const btn = document.getElementById("reset-btn");
  const email = document.getElementById("email").value.trim();
  if (!email) {
    showAuthMsg("Введите электронную почту, и мы отправим ссылку для сброса.", false);
    document.getElementById("email").focus();
    return;
  }
  btn.disabled = true;
  showAuthMsg("Отправляем письмо…", true);
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMsg("Письмо отправлено на " + email + ". Откройте ссылку в письме, задайте новый пароль и вернитесь в MyCash.", true);
  } catch (e) {
    const code = e && e.code ? e.code : "";
    if (code === "auth/invalid-email") showAuthMsg("Проверьте адрес почты.", false);
    else if (code === "auth/user-not-found") showAuthMsg("Аккаунта с такой почтой нет.", false);
    else if (code === "auth/too-many-requests") showAuthMsg("Слишком много попыток. Повторите позже.", false);
    else if (code === "auth/network-request-failed") showAuthMsg("Нет связи с сервером. Проверьте интернет.", false);
    else showAuthMsg("Не удалось отправить письмо: " + (e && e.message ? e.message : "неизвестная ошибка"), false);
  } finally {
    btn.disabled = false;
  }
};

document.getElementById("menu-logout").onclick = () => signOut(auth);
