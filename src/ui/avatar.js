/**
 * MyCashᵖʳᵒ: ui/avatar.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";
import { isPremiumDemo } from "./premium.js";
import { currentNameStyleId, renderNameStylePicker } from "./nameStyle.js";
import { currentProfileFlagId, renderFlagPicker } from "./profileFlag.js";
import { ACHIEVEMENTS } from "../config/achievements.js";

export const AVATAR_FRAMES = [
  { id: "none", name: "Без рамки", kind: "free" },
  { id: "spark", name: "Искра", kind: "streak", min: 3, ach: "streak3", need: "серия 3 дня" },
  { id: "flame", name: "Пламя", kind: "streak", min: 7, ach: "streak7", need: "серия 7 дней" },
  { id: "aurora", name: "Сияние", kind: "streak", min: 14, ach: "streak14", need: "серия 14 дней" },
  { id: "legend", name: "Легенда", kind: "streak", min: 30, ach: "streak30", need: "серия 30 дней" },
  { id: "gold", name: "Золото", kind: "premium", need: "Премиум" },
  { id: "neon", name: "Неон", kind: "premium", need: "Премиум" },
  { id: "sakura", name: "Сакура", kind: "premium", need: "Премиум" },
  { id: "cosmos", name: "Космос", kind: "premium", need: "Премиум" }
];

function frameById(id) {
  return AVATAR_FRAMES.find(f => f.id === id) || AVATAR_FRAMES[0];
}

function daysLabel(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "день";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "дня";
  return "дней";
}

// Серия дней с операциями — та же логика, что в «Финпульсе».
export function activityStreak() {
  const DAY = 86400000;
  const days = new Set();
  state.allDocs.forEach(d => {
    const ts = d.createdAt ? new Date(d.createdAt).getTime() : null;
    if (!ts) return;
    const dt = new Date(ts);
    days.add(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
  });
  const has = ts => {
    const dt = new Date(ts);
    return days.has(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = today.getTime();
  if (!has(cursor)) cursor -= DAY;
  let streak = 0;
  while (has(cursor)) { streak++; cursor -= DAY; }
  return streak;
}

export function frameUnlocked(frame) {
  if (frame.kind === "free") return true;
  if (frame.kind === "premium") return isPremiumDemo();
  if (frame.kind === "streak") {
    if (state.achievements && frame.ach && state.achievements[frame.ach]) return true;
    return activityStreak() >= frame.min;
  }
  return true;
}

export function avatarFrameKey(uid) {
  return "avatarFrame:" + uid;
}

export function currentFrameId() {
  const f = frameById(state.avatarFrame);
  return frameUnlocked(f) ? f.id : "none";
}

/* ===== Конструктор аватара ===== */

export const AVATAR_SKINS = ["#f8d3b5", "#eab38b", "#cf9166", "#a06a41", "#7a4a2b", "#fbe3cf", "#d9a07a", "#5b3520"];
export const AVATAR_HAIRS = ["#2f2235", "#5b3a29", "#8b4513", "#d4a017", "#c0c4cc", "#db2777", "#2563eb", "#111827", "#b91c1c", "#f5e1a4", "#7c3aed", "#0d9488"];
export const AVATAR_TOPS = ["#1e3a8a", "#0f766e", "#9d174d", "#334155", "#b45309", "#7c3aed", "#dc2626", "#eab308", "#0ea5e9", "#111827", "#64748b", "#ea580c"];
export const AVATAR_BGS = [["#7dd3fc", "#2563eb"], ["#5eead4", "#0f766e"], ["#f9a8d4", "#db2777"], ["#c4b5fd", "#6d28d9"], ["#fde68a", "#f59e0b"], ["#a7f3d0", "#059669"], ["#93c5fd", "#1e40af"], ["#fca5a5", "#b91c1c"], ["#fdba74", "#c2410c"], ["#e2e8f0", "#475569"], ["#f0abfc", "#7e22ce"], ["#bbf7d0", "#15803d"]];
export const AVATAR_TOP_NAMES = ["Синяя", "Зелёная", "Розовая", "Тёмная", "Охра", "Фиолетовая", "Красная", "Жёлтая", "Голубая", "Чёрная", "Серая", "Оранжевая"];
export const AVATAR_HAIR_NAMES = ["Короткие", "Чёлка", "Пучок", "Кудри", "Лысый", "Длинные", "Хвост", "Каре", "Афро"];
export const AVATAR_EYE_NAMES = ["Круглые", "Весёлые", "Очки", "Сонные", "Большие", "Сердитые", "Сердечки"];
export const AVATAR_MOUTH_NAMES = ["Улыбка", "Открытый", "Спокойный", "Грустный", "Ухмылка", "Удивлённый", "Клыки"];

const LEGACY_AVATARS = {
  m1: { skin: 0, hair: 0, hairColor: 0, eyes: 0, mouth: 0, top: 0, bg: 0 },
  m2: { skin: 1, hair: 0, hairColor: 1, eyes: 2, mouth: 2, top: 1, bg: 1 },
  f1: { skin: 0, hair: 2, hairColor: 1, eyes: 0, mouth: 0, top: 2, bg: 2 },
  f2: { skin: 1, hair: 2, hairColor: 0, eyes: 2, mouth: 0, top: 2, bg: 3 }
};

export function defaultAvatarConfig() {
  return state.gender === "female"
    ? { skin: 0, hair: 2, hairColor: 1, eyes: 0, mouth: 0, top: 2, bg: 2 }
    : { skin: 0, hair: 0, hairColor: 0, eyes: 0, mouth: 0, top: 0, bg: 0 };
}

function clampIdx(v, len, def) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n < len ? n : def;
}

export function isAvatarValue(v) {
  if (!v) return false;
  if (typeof v === "string") {
    const s = v.trim();
    if (LEGACY_AVATARS[s]) return true;
    if (s.startsWith("{")) {
      try { return isAvatarValue(JSON.parse(s)); } catch (_) { return false; }
    }
    return false;
  }
  return typeof v === "object" && Number.isFinite(Number(v.skin)) && Number.isFinite(Number(v.hair));
}

export function normalizeAvatar(v) {
  let raw = v;
  if (typeof raw === "string") {
    const s = raw.trim();
    if (LEGACY_AVATARS[s]) return { ...LEGACY_AVATARS[s] };
    if (s.startsWith("{")) {
      try { raw = JSON.parse(s); } catch (_) { raw = null; }
    }
  }
  const def = defaultAvatarConfig();
  if (!raw || typeof raw !== "object") return def;
  return {
    skin: clampIdx(raw.skin, AVATAR_SKINS.length, def.skin),
    hair: clampIdx(raw.hair, AVATAR_HAIR_NAMES.length, def.hair),
    hairColor: clampIdx(raw.hairColor, AVATAR_HAIRS.length, def.hairColor),
    eyes: clampIdx(raw.eyes, AVATAR_EYE_NAMES.length, def.eyes),
    mouth: clampIdx(raw.mouth, AVATAR_MOUTH_NAMES.length, def.mouth),
    top: clampIdx(raw.top, AVATAR_TOPS.length, def.top),
    bg: clampIdx(raw.bg, AVATAR_BGS.length, def.bg)
  };
}

let avatarUid = 0;

export function avatarStorageKey(uid) {
  return "avatar:" + uid;
}

export function currentAvatarId() {
  return normalizeAvatar(state.avatarId);
}

export function avatarSvg(v, size) {
  const st = normalizeAvatar(v);
  const skin = AVATAR_SKINS[st.skin];
  const hair = AVATAR_HAIRS[st.hairColor];
  const top = AVATAR_TOPS[st.top];
  const bg = AVATAR_BGS[st.bg];
  const s = size || 52;
  const uid = "pa" + (++avatarUid);

  const capPath = '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + hair + '"/>';

  let back = "";
  if (st.hair === 2) {
    back = '<path d="M24 43c-2 17 3 31 10 41h32c7-10 12-24 10-41 0-16-11-26-26-26S24 27 24 43z" fill="' + hair + '"/>';
  } else if (st.hair === 5) {
    back = '<path d="M22 44c-2 18 3 35 12 46h32c9-11 14-28 12-46 0-16-12-27-28-27S22 28 22 44z" fill="' + hair + '"/>';
  } else if (st.hair === 6) {
    back = '<ellipse cx="73" cy="39" rx="8" ry="17" transform="rotate(16 73 39)" fill="' + hair + '"/><circle cx="69" cy="26" r="6" fill="' + hair + '"/>';
  } else if (st.hair === 7) {
    back = '<path d="M25 44c0 14 4 24 11 29h28c7-5 11-15 11-29 0-15-11-26-25-26S25 29 25 44z" fill="' + hair + '"/>';
  } else if (st.hair === 8) {
    back = '<circle cx="50" cy="33" r="30" fill="' + hair + '"/>';
  }

  let front = "";
  if (st.hair === 0 || st.hair === 6 || st.hair === 7 || st.hair === 8) {
    front = capPath;
  } else if (st.hair === 5) {
    front = capPath + '<path d="M28 42c-2 12 0 24 4 34h6c-3-10-4-22-3-34zM72 42c2 12 0 24-4 34h-6c3-10 4-22 3-34z" fill="' + hair + '"/>';
  } else if (st.hair === 1) {
    front = capPath + '<path d="M29.5 43c-1.2 6-.4 12 1.8 16.5-3.2-2.6-4.4-9-1.8-16.5zM70.5 43c1.2 6 .4 12-1.8 16.5 3.2-2.6 4.4-9 1.8-16.5z" fill="' + hair + '"/>';
  } else if (st.hair === 2) {
    front = capPath + '<circle cx="50" cy="14" r="9" fill="' + hair + '"/>';
  } else if (st.hair === 3) {
    front = '<g fill="' + hair + '"><circle cx="34" cy="32" r="8"/><circle cx="42" cy="23" r="9"/><circle cx="50" cy="19" r="10"/><circle cx="58" cy="23" r="9"/><circle cx="66" cy="32" r="8"/><circle cx="31" cy="42" r="6"/><circle cx="69" cy="42" r="6"/></g>';
  }

  let eyes = "";
  if (st.eyes === 0) {
    eyes = '<circle cx="43" cy="45.5" r="2.2" fill="#2a211d"/><circle cx="57" cy="45.5" r="2.2" fill="#2a211d"/>';
  } else if (st.eyes === 1) {
    eyes = '<path d="M40 46.5c1.6-2.6 4.4-2.6 6 0M54 46.5c1.6-2.6 4.4-2.6 6 0" stroke="#2a211d" stroke-width="2" stroke-linecap="round" fill="none"/>';
  } else if (st.eyes === 2) {
    eyes = '<g fill="none" stroke="#1f2937" stroke-width="1.8"><circle cx="43" cy="45.5" r="5.3"/><circle cx="57" cy="45.5" r="5.3"/><path d="M48.3 45.5h3.4"/></g><circle cx="43" cy="45.5" r="1.7" fill="#2a211d"/><circle cx="57" cy="45.5" r="1.7" fill="#2a211d"/>';
  } else if (st.eyes === 3) {
    eyes = '<path d="M39.5 46h7M53.5 46h7" stroke="#2a211d" stroke-width="2" stroke-linecap="round"/>';
  } else if (st.eyes === 4) {
    eyes = '<circle cx="43" cy="45.5" r="5" fill="#fff"/><circle cx="57" cy="45.5" r="5" fill="#fff"/><circle cx="43" cy="46" r="2.6" fill="#2a211d"/><circle cx="57" cy="46" r="2.6" fill="#2a211d"/>';
  } else if (st.eyes === 5) {
    eyes = '<g stroke="#2a211d" stroke-width="2" stroke-linecap="round" fill="none"><path d="M39 41.5l8 2.5M61 41.5l-8 2.5"/><path d="M40 47.5c1.6-1.6 4.4-1.6 6 0M54 47.5c1.6-1.6 4.4-1.6 6 0"/></g>';
  } else {
    const heart = '<path d="M43 49.5c-3.8-2.6-5.5-4.6-5.5-6.8 0-1.7 1.3-2.8 2.9-2.8 1.2 0 2 .6 2.6 1.5.6-.9 1.4-1.5 2.6-1.5 1.6 0 2.9 1.1 2.9 2.8 0 2.2-1.7 4.2-5.5 6.8z" fill="#e11d48"/>';
    eyes = heart + '<g transform="translate(14 0)">' + heart + '</g>';
  }

  let mouth = "";
  if (st.mouth === 0) {
    mouth = '<path d="M44.5 52.5c1.8 1.7 3.7 2.5 5.5 2.5s3.7-.8 5.5-2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round" fill="none"/>';
  } else if (st.mouth === 1) {
    mouth = '<ellipse cx="50" cy="54.5" rx="4.2" ry="3.1" fill="#b0563b"/><ellipse cx="50" cy="55.6" rx="2.3" ry="1.4" fill="#e0716a"/>';
  } else if (st.mouth === 2) {
    mouth = '<path d="M45.5 54.5h9" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round"/>';
  } else if (st.mouth === 3) {
    mouth = '<path d="M44.5 56c1.8-1.7 3.7-2.5 5.5-2.5s3.7.8 5.5 2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round" fill="none"/>';
  } else if (st.mouth === 4) {
    mouth = '<path d="M44 53.5c3 2.4 7 2.8 11 .8" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round" fill="none"/>';
  } else if (st.mouth === 5) {
    mouth = '<ellipse cx="50" cy="54.5" rx="2.4" ry="3.2" fill="#b0563b"/>';
  } else {
    mouth = '<path d="M44.5 52.5c1.8 1.7 3.7 2.5 5.5 2.5s3.7-.8 5.5-2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M45.6 54.2l1.6 2.8h-2.6zM54.4 54.2l-1.6 2.8h2.6z" fill="#fff"/>';
  }

  return '<svg viewBox="0 0 100 100" width="' + s + '" height="' + s + '" fill="none" aria-hidden="true">' +
    '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/></linearGradient></defs>' +
    '<rect width="100" height="100" rx="50" fill="url(#' + uid + ')"/>' +
    '<circle cx="80" cy="16" r="30" fill="#fff" opacity=".12"/>' +
    back +
    '<path d="M14 100c0-17 15-28 36-28s36 11 36 28z" fill="' + top + '"/>' +
    '<path d="M43 59h14v13a7 7 0 0 1-14 0z" fill="' + skin + '"/>' +
    '<path d="M43 59h14v4c-2 2-5 3-7 3s-5-1-7-3z" fill="#000" opacity=".1"/>' +
    '<circle cx="30.5" cy="47" r="3.3" fill="' + skin + '"/><circle cx="69.5" cy="47" r="3.3" fill="' + skin + '"/>' +
    '<circle cx="50" cy="44" r="20" fill="' + skin + '"/>' +
    front + eyes + mouth +
    '</svg>';
}

let frameHint = "";
let builderStep = 0;
let builderDone = false;

function abEl(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function abRow(label, node) {
  const r = abEl("div", "ab-row");
  r.appendChild(abEl("div", "ab-label", label));
  r.appendChild(node);
  return r;
}

function abOpts(names, cur, pick) {
  const wrap = abEl("div", "ab-opts");
  names.forEach((n, i) => {
    const b = abEl("button", "ab-opt" + (i === cur ? " sel" : ""), n);
    b.type = "button";
    b.onclick = () => pick(i);
    wrap.appendChild(b);
  });
  return wrap;
}

function abSwatches(colors, cur, pick, names) {
  const wrap = abEl("div", names ? "ab-opts" : "ab-swatches");
  colors.forEach((c, i) => {
    let b;
    if (names) {
      b = abEl("button", "ab-opt" + (i === cur ? " sel" : ""));
      b.type = "button";
      const dot = abEl("i");
      dot.style.background = c;
      b.appendChild(dot);
      b.appendChild(document.createTextNode(names[i]));
    } else {
      b = abEl("button", "ab-sw" + (i === cur ? " sel" : ""));
      b.type = "button";
      b.style.background = c;
    }
    b.onclick = () => pick(i);
    wrap.appendChild(b);
  });
  return wrap;
}

function abGradients(cur, pick) {
  const wrap = abEl("div", "ab-swatches");
  AVATAR_BGS.forEach((g, i) => {
    const b = abEl("button", "ab-sw" + (i === cur ? " sel" : ""));
    b.type = "button";
    b.style.background = "linear-gradient(135deg," + g[0] + "," + g[1] + ")";
    b.onclick = () => pick(i);
    wrap.appendChild(b);
  });
  return wrap;
}

export function renderAvatar() {
  const btn = document.getElementById("profile-avatar");
  if (btn) btn.dataset.frame = currentFrameId();
  const el = document.getElementById("profile-avatar-img");
  if (el) el.innerHTML = avatarSvg(currentAvatarId(), 52);
}

export function renderAvatarPicker() {
  const grid = document.getElementById("avatar-grid");
  if (!grid) return;
  const st = normalizeAvatar(state.chosenAvatar || currentAvatarId());
  state.chosenAvatar = st;
  grid.innerHTML = "";

  const prev = abEl("div", "ab-preview");
  const ava = abEl("div", "ab-ava");
  ava.innerHTML = avatarSvg(st, 92);
  prev.appendChild(ava);
  grid.appendChild(prev);

  const titles = ["Причёска", "Лицо", "Одежда", "Фон"];
  const dots = abEl("div", "ab-steps");
  titles.forEach((_, i) => dots.appendChild(abEl("i", "ab-dot" + (i === builderStep ? " on" : ""))));
  grid.appendChild(dots);
  grid.appendChild(abEl("div", "ab-title", titles[builderStep]));

  const body = abEl("div", "ab-panel");
  const pick = (key, val) => {
    st[key] = val;
    state.chosenAvatar = st;
    builderDone = false;
    renderAvatarPicker();
  };
  if (builderStep === 0) {
    body.appendChild(abRow("Форма", abOpts(AVATAR_HAIR_NAMES, st.hair, i => pick("hair", i))));
    body.appendChild(abRow("Цвет", abSwatches(AVATAR_HAIRS, st.hairColor, i => pick("hairColor", i))));
  } else if (builderStep === 1) {
    body.appendChild(abRow("Цвет кожи", abSwatches(AVATAR_SKINS, st.skin, i => pick("skin", i))));
    body.appendChild(abRow("Глаза", abOpts(AVATAR_EYE_NAMES, st.eyes, i => pick("eyes", i))));
    body.appendChild(abRow("Рот", abOpts(AVATAR_MOUTH_NAMES, st.mouth, i => pick("mouth", i))));
  } else if (builderStep === 2) {
    body.appendChild(abRow("Цвет одежды", abSwatches(AVATAR_TOPS, st.top, i => pick("top", i), AVATAR_TOP_NAMES)));
  } else {
    body.appendChild(abRow("Фон", abGradients(st.bg, i => pick("bg", i))));
  }
  grid.appendChild(body);

  const nav = abEl("div", "ab-nav");
  const back = abEl("button", "ab-btn", "Назад");
  back.type = "button";
  back.disabled = builderStep === 0;
  back.onclick = () => { builderStep = Math.max(0, builderStep - 1); renderAvatarPicker(); };
  const next = abEl("button", "ab-btn primary", builderStep === 3 ? "Готово" : "Далее");
  next.type = "button";
  next.onclick = () => {
    if (builderStep < 3) {
      builderStep++;
      builderDone = false;
      renderAvatarPicker();
    } else {
      builderDone = true;
      renderAvatarPicker();
    }
  };
  nav.appendChild(back);
  nav.appendChild(next);
  grid.appendChild(nav);
  if (builderDone) grid.appendChild(abEl("div", "ab-done", "✓ Аватар готов"));

  renderFramePicker();
}

export function renderFramePicker() {
  const grid = document.getElementById("frame-grid");
  if (!grid) return;
  const avatarId = normalizeAvatar(state.chosenAvatar || currentAvatarId());
  const preview = avatarSvg(avatarId, 56);
  const streak = activityStreak();
  const picked = frameById(state.chosenFrame || currentFrameId());
  grid.innerHTML = AVATAR_FRAMES.map(f => {
    const unlocked = frameUnlocked(f);
    const sel = picked.id === f.id;
    return '<button class="frame-opt' + (sel ? " sel" : "") + (unlocked ? "" : " locked") + '" type="button" role="radio" aria-checked="' + sel + '" aria-disabled="' + (!unlocked) + '" data-frame="' + f.id + '" title="' + f.name + (unlocked ? "" : " · " + f.need) + '">' +
      '<span class="frame-opt-preview">' +
        '<span class="avatar-opt-wrap" data-frame="' + f.id + '"><span class="avatar-opt-img">' + preview + '</span></span>' +
        (unlocked ? '' : '<span class="frame-opt-lock" aria-hidden="true">' + svgIcon("lock", 10) + '</span>') +
      '</span>' +
      '<span class="frame-opt-label">' + f.name + '</span>' +
      '</button>';
  }).join("");
  grid.querySelectorAll(".frame-opt").forEach(btn => {
    btn.onclick = () => {
      const f = frameById(btn.dataset.frame);
      if (!frameUnlocked(f)) {
        const ach = f.ach ? ACHIEVEMENTS.find(a => a.id === f.ach) : null;
        frameHint = f.kind === "premium"
          ? "«" + f.name + "» — премиум-рамка. Включите Премиум или пробный период в разделе «Премиум»."
          : "«" + f.name + "» откроется за достижение «" + (ach ? ach.title : f.need) + "». Сейчас серия: " + streak + " " + daysLabel(streak) + ".";
        renderFramePicker();
        return;
      }
      frameHint = "";
      state.chosenFrame = f.id;
      renderFramePicker();
    };
  });
  const hint = document.getElementById("frame-hint");
  if (hint) {
    hint.textContent = frameHint || ("Серия записей: " + streak + " " + daysLabel(streak) + ". Рамки за регулярность открываются за достижения, премиум-рамки — с подпиской.");
  }
}

export function saveAvatar(v) {
  const cfg = normalizeAvatar(v);
  state.avatarId = cfg;
  if (state.currentUser) localStorage.setItem(avatarStorageKey(state.currentUser.uid), JSON.stringify(cfg));
  renderAvatar();
  try { window.dispatchEvent(new Event("avatarchange")); } catch (_) {}
}

export function saveAvatarFrame(id) {
  const f = frameById(id);
  const valid = frameUnlocked(f) ? f.id : "none";
  state.avatarFrame = valid === "none" ? "" : valid;
  if (state.currentUser) {
    const key = avatarFrameKey(state.currentUser.uid);
    if (state.avatarFrame) localStorage.setItem(key, state.avatarFrame);
    else localStorage.removeItem(key);
  }
  renderAvatar();
}

export function syncAvatarFromProfile(user) {
  if (!user) return;
  const key = avatarStorageKey(user.uid);
  const frameKey = avatarFrameKey(user.uid);
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!state.currentUser || state.currentUser.uid !== user.uid) return;
    const data = snap.exists() ? snap.data() : {};
    const remote = data.avatar;
    if (isAvatarValue(remote)) {
      const cfg = normalizeAvatar(remote);
      state.avatarId = cfg;
      localStorage.setItem(key, JSON.stringify(cfg));
    } else {
      const local = localStorage.getItem(key);
      if (local && isAvatarValue(local)) {
        updateDoc(doc(db, "profiles", user.uid), { avatar: normalizeAvatar(local) }).catch(() => {});
      }
    }
    const remoteFrame = data.avatarFrame;
    if (remoteFrame && AVATAR_FRAMES.some(f => f.id === remoteFrame)) {
      state.avatarFrame = remoteFrame === "none" ? "" : remoteFrame;
      if (state.avatarFrame) localStorage.setItem(frameKey, state.avatarFrame);
      else localStorage.removeItem(frameKey);
    } else {
      const localFrame = localStorage.getItem(frameKey);
      if (localFrame && AVATAR_FRAMES.some(f => f.id === localFrame)) {
        state.avatarFrame = localFrame;
        updateDoc(doc(db, "profiles", user.uid), { avatarFrame: localFrame }).catch(() => {});
      }
    }
    renderAvatar();
  }).catch(() => {});
}

export function setProfileEditTab(name) {
  const ov = document.getElementById("profile-edit-overlay");
  if (!ov) return;
  ov.querySelectorAll("[data-pe-tab]").forEach(btn => {
    const on = btn.dataset.peTab === name;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
  ov.querySelectorAll("[data-pe-pane]").forEach(pane => {
    pane.classList.toggle("on", pane.dataset.pePane === name);
  });
}

const profileEditOverlay = document.getElementById("profile-edit-overlay");
if (profileEditOverlay) {
  profileEditOverlay.querySelectorAll("[data-pe-tab]").forEach(btn => {
    btn.onclick = () => setProfileEditTab(btn.dataset.peTab);
  });
}

export function openProfileEdit() {
  const name = (state.currentUser && state.currentUser.displayName) || "";
  const input = document.getElementById("profile-name-input");
  if (input) input.value = name;
  const birthIn = document.getElementById("profile-birthday-input");
  if (birthIn) birthIn.value = state.birthday || "";
  state.chosenAvatar = currentAvatarId();
  state.chosenFrame = currentFrameId();
  state.chosenNameStyle = currentNameStyleId();
  state.chosenFlag = currentProfileFlagId();
  frameHint = "";
  builderStep = 0;
  builderDone = false;
  renderAvatarPicker();
  renderFlagPicker();
  renderNameStylePicker();
  setProfileEditTab("basic");
  document.getElementById("profile-edit-overlay").style.display = "flex";
}

export function closeProfileEdit() {
  const ov = document.getElementById("profile-edit-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
}

window.addEventListener("premiumchange", () => {
  renderAvatar();
  const ov = document.getElementById("profile-edit-overlay");
  if (ov && ov.style.display === "flex") renderFramePicker();
});
