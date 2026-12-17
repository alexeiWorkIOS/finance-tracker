/**
 * MyCashᵖʳᵒ: ui/syncSettings.
 */
import { createSyncSpace, deactivateSyncSpace, joinSyncSpace, withSyncBusy } from "../services/sync.js";
import { state } from "../state/store.js";

document.getElementById("sync-create").onclick = () => {
  if (!state.currentUser) return;
  withSyncBusy(document.getElementById("sync-create"), "Создаём код…", createSyncSpace);
};

document.getElementById("sync-join-btn").onclick = () => {
  if (!state.currentUser) return;
  withSyncBusy(document.getElementById("sync-join-btn"), "Подключаемся…", async () => {
    await joinSyncSpace(document.getElementById("sync-code-input").value);
    document.getElementById("sync-code-input").value = "";
  });
};

document.getElementById("sync-code-input").addEventListener("input", e => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
});

document.getElementById("sync-code-input").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("sync-join-btn").click();
});

document.getElementById("sync-copy").onclick = async () => {
  if (!state.syncCode) return;
  try {
    await navigator.clipboard.writeText(state.syncCode);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = state.syncCode;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const btn = document.getElementById("sync-copy");
  const label = btn.textContent;
  btn.textContent = "Скопировано";
  setTimeout(() => { btn.textContent = label; }, 1500);
};

document.getElementById("sync-leave").onclick = () => {
  if (!state.syncCode || !state.currentUser) return;
  if (!confirm("Отключиться от синхронизации? Общие данные останутся у остальных участников.")) return;
  deactivateSyncSpace();
};
