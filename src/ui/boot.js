/**
 * MyCash: ui/boot.
 */
import { APP_VERSION, UPDATES } from "../config/content.js";
import { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "../config/firebase.js";
import { initMessaging } from "../services/push.js";
import { state } from "../state/store.js";
import { applyHomeSections, renderHomeSectionsSettings } from "./homeSections.js";
import { startUtilityReminderTimer } from "./notifications.js";
import { subscribeUsersCount } from "./profileStats.js";
import { applyTheme, setCurrency, setGender, syncCustomInputs, updateCustomSwatch } from "./theme.js";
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

document.getElementById("menu-logout").onclick = () => signOut(auth);
