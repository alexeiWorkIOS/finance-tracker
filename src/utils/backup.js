/**
 * MyCashᵖʳᵒ: utils/backup.
 * Saves all data of the account to one JSON file and restores it back.
 */
import { APP_VERSION } from "../config/content.js";
import { collection, db, doc, getDocs, writeBatch } from "../config/firebase.js";
import {
  getCatCol,
  getCol,
  getCreditCol,
  getDebtCol,
  getGoalCol,
  getPropertyBillCol,
  getPropertyCol,
  getPropertyMeterCol,
  getPropertyRequisiteCol,
  getRecCol
} from "../services/firestore.js";
import { getStashCol } from "../ui/stash.js";
import { getPetCol, getPetEventCol, getPetVisitCol, getPetWeightCol, getPetMedCol } from "../ui/pets.js";
import { getCarCol, getCarExpenseCol } from "../ui/cars.js";
import { state } from "../state/store.js";

const FORMAT = 1;
const SETTINGS_KEYS = ["theme", "shirt", "currency", "gender"];
const LOCAL_KEY = "mycash_auto_backup";
const LOCAL_ERR_KEY = "mycash_auto_backup_err";
let restoring = false;

function formatWhen(ts) {
  return new Date(ts).toLocaleString("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function setStatus(text, kind) {
  const el = document.getElementById("backup-status");
  if (!el) return;
  el.textContent = text || "";
  el.className = "del-status" + (kind ? " " + kind : "");
}

function collections() {
  return {
    categories: getCatCol(),
    transactions: getCol(),
    debts: getDebtCol(),
    goals: getGoalCol(),
    properties: getPropertyCol(),
    propertyBills: getPropertyBillCol(),
    propertyMeters: getPropertyMeterCol(),
    propertyRequisites: getPropertyRequisiteCol(),
    stash: getStashCol(),
    pets: getPetCol(),
    petEvents: getPetEventCol(),
    petVisits: getPetVisitCol(),
    petWeights: getPetWeightCol(),
    petMeds: getPetMedCol(),
    cars: getCarCol(),
    carExpenses: getCarExpenseCol(),
    recurring: getRecCol(),
    credits: getCreditCol()
  };
}

const fromState = {
  categories: () => state.categories,
  transactions: () => state.allDocs,
  debts: () => state.debtDocs,
  goals: () => state.goalDocs,
  properties: () => state.propertyDocs,
  propertyBills: () => state.propertyBillDocs,
  propertyMeters: () => state.propertyMeterDocs,
  propertyRequisites: () => state.propertyRequisiteDocs,
  stash: () => state.stashDocs,
  pets: () => state.petDocs,
  petEvents: () => state.petEventDocs,
  petVisits: () => state.petVisitDocs,
  petWeights: () => state.petWeightDocs || [],
  petMeds: () => state.petMedDocs || [],
  cars: () => state.carDocs,
  carExpenses: () => state.carExpenseDocs,
  recurring: () => state.recDocs,
  credits: () => state.creditDocs || []
};

export function buildBackup() {
  const data = {};
  Object.keys(fromState).forEach(key => {
    data[key] = fromState[key]().map(d => ({ ...d }));
  });
  const settings = {};
  SETTINGS_KEYS.forEach(key => {
    const value = localStorage.getItem(key);
    if (value != null) settings[key] = value;
  });
  return {
    app: "MyCashᵖʳᵒ",
    format: FORMAT,
    version: APP_VERSION,
    exportedAt: Date.now(),
    space: state.syncCode || "",
    settings,
    data
  };
}

export function downloadBackup() {
  const backup = buildBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const d = new Date();
  const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const a = document.createElement("a");
  a.href = url;
  a.download = "mycash-backup-" + stamp + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return backup;
}

export function backupCount(backup) {
  const data = (backup && backup.data) || {};
  return Object.keys(data).reduce((sum, key) => sum + (Array.isArray(data[key]) ? data[key].length : 0), 0);
}

function readLocalBackup() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    return parseBackup(raw);
  } catch (_) {
    return null;
  }
}

/** Saves a fresh copy on this device. Empty data never overwrites a good copy. */
export function saveAutoBackup(force) {
  if (restoring) return false;
  try {
    const backup = buildBackup();
    const total = backupCount(backup);
    const existing = readLocalBackup();
    if (total === 0 && existing && backupCount(existing) > 0) return false;
    if (!force && existing && JSON.stringify(existing.data) === JSON.stringify(backup.data)) {
      localStorage.removeItem(LOCAL_ERR_KEY);
      return false;
    }
    localStorage.setItem(LOCAL_KEY, JSON.stringify(backup));
    localStorage.removeItem(LOCAL_ERR_KEY);
    renderBackupInfo();
    return true;
  } catch (_) {
    try { localStorage.setItem(LOCAL_ERR_KEY, "1"); } catch (__) {}
    renderBackupInfo();
    return false;
  }
}

export function renderBackupInfo() {
  const el = document.getElementById("backup-last");
  const btn = document.getElementById("backup-restore-local");
  if (!el) return;
  const local = readLocalBackup();
  const failed = localStorage.getItem(LOCAL_ERR_KEY) === "1";
  if (local && local.exportedAt) {
    el.textContent = failed
      ? "Копия на устройстве не обновляется: не хватает памяти. Скачайте копию в файл."
      : "Последняя копия сохранена: " + formatWhen(local.exportedAt) + " · записей: " + backupCount(local) + ".";
    el.className = "backup-last" + (failed ? " err" : "");
    if (btn) btn.disabled = false;
  } else if (failed) {
    el.textContent = "Копия на устройстве не сохраняется: не хватает памяти. Скачайте копию в файл.";
    el.className = "backup-last err";
    if (btn) btn.disabled = true;
  } else {
    el.textContent = "Копия ещё не сохранялась. Она сохранится сама, когда появятся данные.";
    el.className = "backup-last";
    if (btn) btn.disabled = true;
  }
}

function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch (_) {
    throw new Error("Файл не похож на копию MyCashᵖʳᵒ: внутри не JSON.");
  }
  if (!backup || backup.app !== "MyCashᵖʳᵒ" || typeof backup.data !== "object" || !backup.data) {
    throw new Error("Файл не похож на копию MyCashᵖʳᵒ.");
  }
  if (Number(backup.format) > FORMAT) {
    throw new Error("Копия сделана в более новой версии приложения. Обновите MyCashᵖʳᵒ.");
  }
  return backup;
}

async function clearCollection(ref) {
  const snap = await getDocs(ref);
  let refs = snap.docs.map(d => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach(r => batch.delete(r));
    await batch.commit();
  }
}

async function commitItems(items) {
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items.slice(i, i + 400).forEach(item => batch.set(item.ref, item.data));
    await batch.commit();
  }
}

/** Writes the backup data into the current account or sync space. */
export async function restoreBackup(backup, mode) {
  const cols = collections();
  const replace = mode === "replace";
  if (replace) {
    setStatus("Удаляем текущие данные…");
    for (const ref of Object.values(cols)) await clearCollection(ref);
  }

  const items = [];
  const maps = {};
  for (const key of Object.keys(cols)) {
    const colRef = cols[key];
    maps[key] = new Map();
    const docs = Array.isArray(backup.data[key]) ? backup.data[key] : [];
    docs.forEach(raw => {
      const { id, ...rest } = raw;
      const ref = replace && id ? doc(colRef, id) : doc(colRef);
      if (id) maps[key].set(id, ref.id);
      items.push({ col: key, oldId: id, ref, data: rest });
    });
  }

  const link = (item, field, source) => {
    const old = item.data[field];
    if (!old) return;
    const next = maps[source].get(old);
    item.data[field] = next || null;
  };
  items.forEach(item => {
    if (item.col === "categories") link(item, "parentId", "categories");
    if (item.col === "transactions" || item.col === "recurring" || item.col === "credits") link(item, "categoryId", "categories");
    if (item.col === "propertyBills" || item.col === "propertyMeters" || item.col === "propertyRequisites") {
      link(item, "propertyId", "properties");
    }
    if (item.col === "petEvents" || item.col === "petVisits" || item.col === "petWeights" || item.col === "petMeds") link(item, "petId", "pets");
    if (item.col === "petVisits") link(item, "opId", "transactions");
    if (item.col === "carExpenses") link(item, "carId", "cars");
  });

  setStatus("Записываем данные…");
  await commitItems(items);

  const settings = backup.settings || {};
  SETTINGS_KEYS.forEach(key => {
    if (typeof settings[key] === "string") localStorage.setItem(key, settings[key]);
  });
  return items.length;
}

let pending = null;

document.getElementById("backup-export").onclick = () => {
  try {
    const backup = downloadBackup();
    saveAutoBackup(true);
    const n = backupCount(backup);
    setStatus(n + " записей сохранены в файл.", "ok");
  } catch (e) {
    setStatus("Не удалось сделать копию: " + (e.message || e), "err");
  }
};

document.getElementById("backup-file").onchange = async (e) => {
  const input = e.target;
  const file = input.files && input.files[0];
  input.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    openRestore(parseBackup(text));
  } catch (err) {
    setStatus(err.message || "Не удалось прочитать файл.", "err");
  }
};

document.getElementById("backup-import").onclick = () => {
  setStatus("");
  document.getElementById("backup-file").click();
};

document.getElementById("backup-restore-local").onclick = () => {
  setStatus("");
  const local = readLocalBackup();
  if (!local) {
    setStatus("Копия на устройстве пока не сохранена.", "err");
    return;
  }
  openRestore(local, "Копия с этого устройства");
};

function openRestore(backup, sourceNote) {
  pending = backup;
  const n = backupCount(pending);
  const when = pending.exportedAt ? formatWhen(pending.exportedAt) : "дата неизвестна";
  const ov = document.getElementById("restore-overlay");
  document.getElementById("restore-info").textContent =
    (sourceNote ? sourceNote + ". " : "") + "Копия от " + when + ". Записей: " + n + "." + (pending.space ? " Сделана в общей базе." : " Сделана в личном кабинете.");
  document.getElementById("restore-status").textContent = "";
  document.getElementById("restore-add").disabled = false;
  document.getElementById("restore-replace").disabled = false;
  ov.style.display = "flex";
}

function closeRestore() {
  const ov = document.getElementById("restore-overlay");
  if (ov) ov.style.display = "none";
  pending = null;
}

document.getElementById("restore-close").onclick = closeRestore;

document.getElementById("restore-overlay").onclick = (e) => {
  if (e.target.id === "restore-overlay") closeRestore();
};

async function runRestore(mode, btn) {
  if (!pending) return;
  const buttons = [document.getElementById("restore-add"), document.getElementById("restore-replace")];
  buttons.forEach(b => { b.disabled = true; });
  const label = btn.textContent;
  btn.textContent = "Загружаем…";
  const status = document.getElementById("restore-status");
  restoring = true;
  try {
    const n = await restoreBackup(pending, mode);
    setStatus("Восстановлено записей: " + n + ".", "ok");
    closeRestore();
    setStatus("Данные загружены. Обновляем страницу…", "ok");
    setTimeout(() => location.reload(), 900);
  } catch (e) {
    restoring = false;
    status.className = "del-status err";
    status.textContent = "Ошибка загрузки: " + (e.message || "неизвестная ошибка") + ". Если это отказ доступа, загрузите правила базы.";
    console.error("restore backup", e);
    buttons.forEach(b => { b.disabled = false; });
    btn.textContent = label;
  }
}

document.getElementById("restore-add").onclick = (e) => runRestore("merge", e.currentTarget);
document.getElementById("restore-replace").onclick = (e) => runRestore("replace", e.currentTarget);

// Keep a fresh copy on this device automatically.
renderBackupInfo();
setTimeout(() => saveAutoBackup(), 4000);
setInterval(() => saveAutoBackup(), 30000);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveAutoBackup(); });
window.addEventListener("beforeunload", () => { saveAutoBackup(); });
