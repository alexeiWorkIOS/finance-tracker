/**
 * MyCashᵖʳᵒ: services/author — кто из участников синхронизации добавил операцию.
 */
import { state } from "../state/store.js";

export function memberNameOf(user) {
  return (user && (user.displayName || (user.email || "").split("@")[0])) || "Участник";
}

/** Поля автора для нового документа операции. */
export function authorFields() {
  if (!state.currentUser) return {};
  return { addedByUid: state.currentUser.uid, addedByName: memberNameOf(state.currentUser) };
}

/** Имя участника, который добавил операцию. Пусто — для личных данных и старых записей. */
export function opAuthorName(d) {
  if (!state.syncCode || !d || !d.addedByUid) return "";
  if (state.currentUser && d.addedByUid === state.currentUser.uid) return "Вы";
  const info = state.syncMembersInfo && state.syncMembersInfo[d.addedByUid];
  return (info && info.name) || d.addedByName || "Участник";
}
