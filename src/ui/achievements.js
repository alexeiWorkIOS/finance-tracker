/**
 * MyCashᵖʳᵒ: уровни, достижения и награды.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { ACHIEVEMENTS, XP_PER_OP, LEVEL_STEP } from "../config/achievements.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";

const DAY = 86400000;

/* Серия дней подряд с операциями и число активных месяцев. */
export function activityMetrics() {
  const daySet = new Set();
  const monthSet = new Set();
  state.allDocs.forEach(d => {
    const ts = d.createdAt ? new Date(d.createdAt).getTime() : null;
    if (!ts) return;
    const dt = new Date(ts);
    daySet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
    monthSet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1));
  });
  const has = ts => {
    const dt = new Date(ts);
    return daySet.has(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = today.getTime();
  if (!has(cursor)) cursor -= DAY;
  let streak = 0;
  while (has(cursor)) { streak++; cursor -= DAY; }
  return { streak, ops: state.allDocs.length, months: monthSet.size };
}

/* Какие достижения выполнены по текущим данным. */
export function earnedAchievements() {
  const m = activityMetrics();
  const earned = {};
  ACHIEVEMENTS.forEach(a => { if (m[a.metric] >= a.min) earned[a.id] = true; });
  return { earned, metrics: m };
}

export function totalXp(earnedMap) {
  const m = earnedMap || earnedAchievements().earned;
  const ach = ACHIEVEMENTS.reduce((sum, a) => sum + (m[a.id] ? a.xp : 0), 0);
  return state.allDocs.length * XP_PER_OP + ach;
}

/* Уровень по XP: 1 — старт, порог до N — (N-1)*N/2 * LEVEL_STEP. */
export function levelInfo(xp) {
  let level = 1;
  while (xp >= level * (level + 1) / 2 * LEVEL_STEP) level++;
  const prev = (level - 1) * level / 2 * LEVEL_STEP;
  const next = level * (level + 1) / 2 * LEVEL_STEP;
  const pct = next > prev ? Math.min(1, Math.max(0, (xp - prev) / (next - prev))) : 1;
  return { level, prev, next, pct, left: Math.max(0, next - xp) };
}

export function achievementById(id) {
  return ACHIEVEMENTS.find(a => a.id === id) || null;
}

let achHint = "";
let achHintOn = false;
let selectedAchId = null;
const popupQueue = [];

function showNextPopup() {
  const el = document.getElementById("ach-toast");
  if (!el) return;
  if (el.style.display === "flex") return;
  const a = popupQueue.shift();
  if (!a) return;
  const ico = document.getElementById("ach-toast-ico");
  if (ico) ico.innerHTML = svgIcon(a.icon, 22);
  const title = document.getElementById("ach-toast-title");
  if (title) title.textContent = "Достижение: " + a.title;
  const desc = document.getElementById("ach-toast-desc");
  if (desc) desc.textContent = "+" + a.xp + " XP" + (a.reward ? " · " + a.reward : "");
  const btn = document.getElementById("ach-toast-btn");
  if (btn) {
    btn.textContent = a.frame ? "Надеть рамку" : "Отлично";
    btn.onclick = () => {
      if (a.frame) {
        import("./avatar.js").then(m => m.saveAvatarFrame(a.frame)).catch(() => {});
      }
      el.style.display = "none";
      showNextPopup();
    };
  }
  el.style.display = "flex";
}

/* Сохранить новые достижения в профиль и показать окно. Тихий режим — без окна. */
export function checkAchievements(silent) {
  if (!state.currentUser || !state.achLoaded) return;
  const { earned } = earnedAchievements();
  const fresh = ACHIEVEMENTS.filter(a => earned[a.id] && !(state.achievements && state.achievements[a.id]));
  if (!fresh.length) return;
  const now = Date.now();
  const updates = {};
  fresh.forEach(a => {
    state.achievements[a.id] = now;
    updates["achievements." + a.id] = now;
  });
  if (!silent) fresh.forEach(a => popupQueue.push(a));
  updateDoc(doc(db, "profiles", state.currentUser.uid), updates).catch(e => console.error("achievements save", e));
  if (!silent) showNextPopup();
}

export function syncAchievementsFromProfile(user) {
  if (!user) {
    state.achievements = {};
    state.achLoaded = false;
    return;
  }
  state.achLoaded = false;
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!state.currentUser || state.currentUser.uid !== user.uid) return;
    const data = snap.exists() ? snap.data() : {};
    const hasField = data.achievements && typeof data.achievements === "object";
    state.achievements = hasField ? { ...data.achievements } : {};
    state.achLoaded = true;
    // Первый запуск: уже выполненные достижения проставить тихо, без окон.
    checkAchievements(!hasField);
    renderAchievements();
  }).catch(() => {
    state.achLoaded = true;
    renderAchievements();
  });
}

export function renderAchievements() {
  const levelNum = document.getElementById("level-num");
  const levelBar = document.getElementById("level-bar-fill");
  const levelNote = document.getElementById("level-note");
  const grid = document.getElementById("ach-grid");
  const count = document.getElementById("ach-count");
  const hint = document.getElementById("ach-hint");

  checkAchievements(false);

  const { earned } = earnedAchievements();
  const xp = totalXp(earned);
  const info = levelInfo(xp);
  if (levelNum) levelNum.textContent = String(info.level);
  if (levelBar) levelBar.style.width = Math.round(info.pct * 100) + "%";
  if (levelNote) levelNote.textContent = xp + " XP · до уровня " + (info.level + 1) + " ещё " + info.left + " XP";

  const unlockedCount = ACHIEVEMENTS.filter(a => earned[a.id]).length;
  if (count) count.textContent = unlockedCount + " / " + ACHIEVEMENTS.length;
  if (grid) {
    grid.innerHTML = ACHIEVEMENTS.map(a => {
      const on = !!earned[a.id];
      const got = !!(state.achievements && state.achievements[a.id]);
      return '<button class="ach-item' + (on ? " on" : " locked") + (on && got ? " got" : "") + '" type="button" data-ach="' + a.id + '" aria-pressed="' + on + '">' +
        '<span class="ach-ico">' + svgIcon(a.icon, 18) + '</span>' +
        '<span class="ach-name">' + a.title + '</span>' +
        '<span class="ach-xp">+' + a.xp + ' XP</span>' +
        '<span class="ach-desc">' + a.desc + '</span>' +
        '</button>';
    }).join("");
    grid.querySelectorAll(".ach-item").forEach(btn => {
      btn.onclick = () => {
        const a = achievementById(btn.dataset.ach);
        if (!a) return;
        const on = !!earned[a.id];
        selectedAchId = a.id;
        achHint = "«" + a.title + "» · " + a.desc + " · +" + a.xp + " XP" + (a.reward ? " · " + a.reward : "") + (on ? " · получено" : " · пока не получено");
        achHintOn = on;
        renderAchievements();
      };
    });
  }
  if (selectedAchId === null) {
    const done = ACHIEVEMENTS.filter(a => earned[a.id]);
    if (done.length) {
      achHint = done.map(a => "«" + a.title + "» · " + a.desc + " · +" + a.xp + " XP · получено").join("   ");
      achHintOn = true;
    } else {
      achHint = "10 достижений за регулярный учёт. За серии дней открываются рамки аватара.";
      achHintOn = false;
    }
  }
  if (hint) {
    hint.textContent = achHint || "10 достижений за регулярный учёт. За серии дней открываются рамки аватара.";
    hint.style.color = achHintOn ? "var(--brand)" : "var(--muted)";
  }
}
