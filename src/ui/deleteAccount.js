/**
 * MyCashᵖʳᵒ: ui/deleteAccount.
 * Deletes every document of the signed-in account, then the login itself.
 */
import { UPDATES } from "../config/content.js";
import {
  auth,
  arrayRemove,
  collection,
  db,
  deleteDoc,
  deleteUser,
  doc,
  EmailAuthProvider,
  getDoc,
  getDocs,
  reauthenticateWithCredential,
  updateDoc,
  writeBatch
} from "../config/firebase.js";
import { state } from "../state/store.js";

const USER_COLLECTIONS = [
  "transactions", "categories", "debts", "goals", "properties",
  "propertyBills", "propertyMeters", "propertyRequisites",
  "stash", "pets", "petEvents", "petVisits", "petWeights", "petMeds", "cars", "carExpenses", "recurring", "credits"
];

const SPACE_COLLECTIONS = [
  "transactions", "categories", "debts", "goals", "properties",
  "propertyBills", "propertyMeters", "propertyRequisites", "recurring", "credits"
];

function setStatus(text, kind) {
  const el = document.getElementById("del-status");
  if (!el) return;
  el.textContent = text || "";
  el.className = "del-status" + (kind ? " " + kind : "");
}

async function deleteRefs(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
}

async function deleteCollection(ref) {
  const snap = await getDocs(ref);
  await deleteRefs(snap.docs.map(d => d.ref));
  return snap.size;
}

async function removeSpace(uid, code) {
  const ref = doc(db, "spaces", code);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (e) {
    console.warn("delete account: space read", e);
    return;
  }
  if (!snap.exists()) return;
  const space = snap.data() || {};
  if (space.ownerUid === uid) {
    for (const name of SPACE_COLLECTIONS) {
      try {
        await deleteCollection(collection(db, "spaces", code, name));
      } catch (e) {
        console.warn("delete account: space " + name, e);
      }
    }
    try {
      await deleteDoc(ref);
    } catch (e) {
      console.warn("delete account: space doc", e);
    }
  } else if ((space.members || []).includes(uid)) {
    try {
      await updateDoc(ref, { members: arrayRemove(uid) });
    } catch (e) {
      console.warn("delete account: leave space", e);
    }
  }
}

function authError(e) {
  const code = e && e.code ? e.code : "";
  if (code === "auth/wrong-password" || code === "auth/invalid-credential") return "Неверный пароль.";
  if (code === "auth/too-many-requests") return "Слишком много попыток. Повторите позже.";
  if (code === "auth/network-request-failed") return "Нет связи с сервером. Проверьте интернет.";
  if (code === "auth/user-token-expired" || code === "auth/requires-recent-login") return "Сеанс устарел. Войдите снова и повторите удаление.";
  return (e && e.message) || "Неизвестная ошибка.";
}

/** Re-authenticates, deletes all account data, then deletes the login. */
export async function deleteMyAccount(password) {
  const user = auth.currentUser;
  if (!user) throw new Error("Нет активного входа.");
  if (!user.email) throw new Error("У аккаунта нет почты — удаление недоступно. Напишите в поддержку.");

  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } catch (e) {
    throw new Error(authError(e));
  }

  const uid = user.uid;
  let syncCode = state.syncCode || "";
  const profileRef = doc(db, "profiles", uid);
  try {
    const prof = await getDoc(profileRef);
    if (prof.exists() && prof.data().syncCode) syncCode = String(prof.data().syncCode).toUpperCase();
  } catch (e) {
    console.warn("delete account: profile read", e);
  }

  setStatus("Удаляем общие данные…");
  if (syncCode) await removeSpace(uid, syncCode);

  setStatus("Удаляем операции и категории…");
  for (const name of USER_COLLECTIONS) {
    try {
      await deleteCollection(collection(db, "users", uid, name));
    } catch (e) {
      console.warn("delete account: " + name, e);
    }
  }

  setStatus("Удаляем уведомления и оценки…");
  try {
    await deleteDoc(doc(db, "notificationSubscriptions", uid));
  } catch (e) {
    console.warn("delete account: notifications", e);
  }
  for (const u of UPDATES) {
    try {
      await deleteDoc(doc(db, "updateVotes", u.version, "votes", uid));
    } catch (e) {
      console.warn("delete account: vote", e);
    }
  }

  setStatus("Удаляем профиль…");
  try {
    await deleteDoc(profileRef);
  } catch (e) {
    console.warn("delete account: profile", e);
  }

  setStatus("Удаляем вход…");
  try {
    await deleteUser(user);
  } catch (e) {
    throw new Error(authError(e));
  }

  try {
    localStorage.clear();
  } catch (_) {}
}

document.getElementById("del-open").onclick = () => {
  const ov = document.getElementById("delete-overlay");
  if (!ov) return;
  document.getElementById("del-word").value = "";
  document.getElementById("del-pass").value = "";
  setStatus("");
  const btn = document.getElementById("del-confirm");
  btn.disabled = false;
  btn.textContent = "Удалить навсегда";
  ov.style.display = "flex";
};

function closeDelete() {
  const ov = document.getElementById("delete-overlay");
  if (ov) ov.style.display = "none";
}

document.getElementById("del-close").onclick = closeDelete;

document.getElementById("delete-overlay").onclick = (e) => {
  if (e.target.id === "delete-overlay") closeDelete();
};

document.getElementById("del-confirm").onclick = async () => {
  const btn = document.getElementById("del-confirm");
  const word = document.getElementById("del-word").value.trim().toUpperCase();
  const pass = document.getElementById("del-pass").value;
  if (word !== "УДАЛИТЬ") {
    setStatus("Введите слово УДАЛИТЬ заглавными буквами.", "err");
    return;
  }
  if (!pass) {
    setStatus("Введите пароль от аккаунта.", "err");
    document.getElementById("del-pass").focus();
    return;
  }
  btn.disabled = true;
  btn.textContent = "Удаляем…";
  try {
    await deleteMyAccount(pass);
    setStatus("Аккаунт и данные удалены.", "ok");
    closeDelete();
  } catch (e) {
    setStatus(e.message || "Не удалось удалить аккаунт.", "err");
    btn.disabled = false;
    btn.textContent = "Удалить навсегда";
  }
};
