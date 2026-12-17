/**
 * MyCash: ui/avatar.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";
import { isPremiumDemo } from "./premium.js";
import { currentNameStyleId, renderNameStylePicker } from "./nameStyle.js";
import { currentProfileFlagId, renderFlagPicker } from "./profileFlag.js";

export const AVATAR_FRAMES = [
  { id: "none", name: "Без рамки", kind: "free" },
  { id: "spark", name: "Искра", kind: "streak", min: 3, need: "серия 3 дня" },
  { id: "flame", name: "Пламя", kind: "streak", min: 7, need: "серия 7 дней" },
  { id: "aurora", name: "Сияние", kind: "streak", min: 14, need: "серия 14 дней" },
  { id: "legend", name: "Легенда", kind: "streak", min: 30, need: "серия 30 дней" },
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
  if (frame.kind === "streak") return activityStreak() >= frame.min;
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

export const AVATAR_SKINS = ["#f8d3b5", "#eab38b", "#cf9166", "#a06a41", "#7a4a2b"];
export const AVATAR_HAIRS = ["#2f2235", "#5b3a29", "#8b4513", "#d4a017", "#c0c4cc", "#db2777", "#2563eb"];
export const AVATAR_TOPS = ["#1e3a8a", "#0f766e", "#9d174d", "#334155", "#b45309"];
export const AVATAR_BGS = [["#7dd3fc", "#2563eb"], ["#5eead4", "#0f766e"], ["#f9a8d4", "#db2777"], ["#c4b5fd", "#6d28d9"], ["#fde68a", "#f59e0b"], ["#a7f3d0", "#059669"]];
export const AVATAR_TOP_NAMES = ["Синяя", "Зелёная", "Розовая", "Тёмная", "Охра"];
export const AVATAR_HAIR_NAMES = ["Короткие", "Чёлка", "Пучок", "Кудри", "Лысый"];
export const AVATAR_EYE_NAMES = ["Круглые", "Весёлые", "Очки"];
export const AVATAR_MOUTH_NAMES = ["Улыбка", "Открытый", "Спокойный"];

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

  let back = "";
  if (st.hair === 2) back = '<path d="M24 43c-2 17 3 31 10 41h32c7-10 12-24 10-41 0-16-11-26-26-26S24 27 24 43z" fill="' + hair + '"/>';

  let front = "";
  if (st.hair === 0) {
    front = '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + hair + '"/>';
  } else if (st.hair === 1) {
    front = '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + hair + '"/><path d="M29.5 43c-1.2 6-.4 12 1.8 16.5-3.2-2.6-4.4-9-1.8-16.5zM70.5 43c1.2 6 .4 12-1.8 16.5 3.2-2.6 4.4-9 1.8-16.5z" fill="' + hair + '"/>';
  } else if (st.hair === 2) {
    front = '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + hair + '"/><circle cx="50" cy="14" r="9" fill="' + hair + '"/>';
  } else if (st.hair === 3) {
    front = '<g fill="' + hair + '"><circle cx="34" cy="32" r="8"/><circle cx="42" cy="23" r="9"/><circle cx="50" cy="19" r="10"/><circle cx="58" cy="23" r="9"/><circle cx="66" cy="32" r="8"/><circle cx="31" cy="42" r="6"/><circle cx="69" cy="42" r="6"/></g>';
  }

  let eyes = "";
  if (st.eyes === 0) {
    eyes = '<circle cx="43" cy="45.5" r="2.2" fill="#2a211d"/><circle cx="57" cy="45.5" r="2.2" fill="#2a211d"/>';
  } else if (st.eyes === 1) {
    eyes = '<path d="M40 46.5c1.6-2.6 4.4-2.6 6 0M54 46.5c1.6-2.6 4.4-2.6 6 0" stroke="#2a211d" stroke-width="2" stroke-linecap="round" fill="none"/>';
  } else {
    eyes = '<g fill="none" stroke="#1f2937" stroke-width="1.8"><circle cx="43" cy="45.5" r="5.3"/><circle cx="57" cy="45.5" r="5.3"/><path d="M48.3 45.5h3.4"/></g><circle cx="43" cy="45.5" r="1.7" fill="#2a211d"/><circle cx="57" cy="45.5" r="1.7" fill="#2a211d"/>';
  }

  let mouth = "";
  if (st.mouth === 0) {
    mouth = '<path d="M44.5 52.5c1.8 1.7 3.7 2.5 5.5 2.5s3.7-.8 5.5-2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round" fill="none"/>';
  } else if (st.mouth === 1) {
    mouth = '<ellipse cx="50" cy="54.5" rx="4.2" ry="3.1" fill="#b0563b"/><ellipse cx="50" cy="55.6" rx="2.3" ry="1.4" fill="#e0716a"/>';
  } else {
    mouth = '<path d="M45.5 54.5h9" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round"/>';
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

/* ===== 3D-предпросмотр аватара (Three.js, грузится по требованию) ===== */

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
let threePromise = null;
let v3 = null;

function loadThree() {
  if (!threePromise) threePromise = import(THREE_URL).catch(err => { threePromise = null; throw err; });
  return threePromise;
}

function buildAvatar3D(THREE, st) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: AVATAR_SKINS[st.skin], roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: AVATAR_HAIRS[st.hairColor], roughness: 0.8 });
  const topMat = new THREE.MeshStandardMaterial({ color: AVATAR_TOPS[st.top], roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#2a211d", roughness: 0.5 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: "#b0563b", roughness: 0.6 });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    g.add(m);
    return m;
  };

  // Тело и шея
  const torso = add(new THREE.SphereGeometry(1, 32, 24), topMat, 0, 0.3, 0);
  torso.scale.set(1.35, 1.05, 0.82);
  add(new THREE.CylinderGeometry(0.36, 0.42, 0.6, 24), skinMat, 0, 1.18, 0);

  // Голова и уши
  add(new THREE.SphereGeometry(1, 40, 32), skinMat, 0, 2.2, 0);
  add(new THREE.SphereGeometry(0.2, 16, 12), skinMat, -0.97, 2.14, 0);
  add(new THREE.SphereGeometry(0.2, 16, 12), skinMat, 0.97, 2.14, 0);

  // Причёска
  const cap = () => {
    const m = add(new THREE.SphereGeometry(1.07, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat, 0, 2.22, -0.05);
    m.rotation.x = -0.3;
    return m;
  };
  if (st.hair === 0) {
    cap();
  } else if (st.hair === 1) {
    cap();
    const fr = add(new THREE.SphereGeometry(1, 24, 16), hairMat, 0, 2.62, 0.62);
    fr.scale.set(0.86, 0.4, 0.5);
    const sbL = add(new THREE.SphereGeometry(1, 16, 12), hairMat, -0.93, 2.2, 0.22);
    sbL.scale.set(0.18, 0.5, 0.3);
    const sbR = add(new THREE.SphereGeometry(1, 16, 12), hairMat, 0.93, 2.2, 0.22);
    sbR.scale.set(0.18, 0.5, 0.3);
  } else if (st.hair === 2) {
    cap();
    add(new THREE.SphereGeometry(0.43, 24, 18), hairMat, 0, 3.32, -0.22);
  } else if (st.hair === 3) {
    const curls = [
      [0, 3.02, -0.15, 0.48], [-0.55, 2.95, 0.05, 0.4], [0.55, 2.95, 0.05, 0.4],
      [-0.3, 2.78, 0.55, 0.36], [0.3, 2.78, 0.55, 0.36], [-0.82, 2.72, -0.35, 0.36], [0.82, 2.72, -0.35, 0.36]
    ];
    curls.forEach(c => add(new THREE.SphereGeometry(c[3], 20, 16), hairMat, c[0], c[1], c[2]));
  }

  // Глаза
  if (st.eyes === 0) {
    add(new THREE.SphereGeometry(0.11, 16, 12), darkMat, -0.36, 2.3, 0.92);
    add(new THREE.SphereGeometry(0.11, 16, 12), darkMat, 0.36, 2.3, 0.92);
  } else if (st.eyes === 1) {
    [-0.36, 0.36].forEach(x => {
      const e = add(new THREE.TorusGeometry(0.14, 0.035, 8, 20, Math.PI), darkMat, x, 2.26, 0.93);
      e.rotation.z = Math.PI;
    });
  } else {
    [-0.36, 0.36].forEach(x => {
      add(new THREE.TorusGeometry(0.22, 0.035, 8, 24), darkMat, x, 2.3, 0.95);
      add(new THREE.SphereGeometry(0.08, 16, 12), darkMat, x, 2.3, 0.95);
    });
    const bridge = add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), darkMat, 0, 2.3, 0.95);
    bridge.rotation.z = Math.PI / 2;
  }

  // Рот
  if (st.mouth === 0) {
    const m = add(new THREE.TorusGeometry(0.2, 0.042, 8, 20, Math.PI), mouthMat, 0, 1.94, 0.93);
    m.rotation.z = Math.PI;
  } else if (st.mouth === 1) {
    const m = add(new THREE.SphereGeometry(0.16, 20, 16), mouthMat, 0, 1.88, 0.93);
    m.scale.set(1, 1.1, 0.45);
    const inner = add(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: "#e0716a", roughness: 0.6 }), 0, 1.84, 0.99);
    inner.scale.set(1, 0.8, 0.35);
  } else {
    const m = add(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), mouthMat, 0, 1.9, 0.95);
    m.rotation.z = Math.PI / 2;
  }

  return g;
}

function ensureV3(THREE, host) {
  if (!v3) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 1.5));
    const dir = new THREE.DirectionalLight(0xffffff, 2.2);
    dir.position.set(2.5, 5, 4);
    scene.add(dir);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 2.05, 6.3);
    camera.lookAt(0, 1.85, 0);
    const canvas = renderer.domElement;
    v3 = { THREE, renderer, scene, camera, canvas, group: null, rotY: 0.35, rotX: 0, dragging: false, lastX: 0, lastY: 0, running: false, size: 0 };
    canvas.addEventListener("pointerdown", e => {
      v3.dragging = true;
      v3.lastX = e.clientX;
      v3.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("pointermove", e => {
      if (!v3.dragging) return;
      v3.rotY += (e.clientX - v3.lastX) * 0.012;
      v3.rotX = Math.max(-0.45, Math.min(0.45, v3.rotX + (e.clientY - v3.lastY) * 0.008));
      v3.lastX = e.clientX;
      v3.lastY = e.clientY;
    });
    const endDrag = () => { if (v3) { v3.dragging = false; v3.canvas.style.cursor = "grab"; } };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
  }
  const size = host.clientWidth || 96;
  v3.size = size;
  v3.renderer.setSize(size, size, false);
  v3.camera.aspect = 1;
  v3.camera.updateProjectionMatrix();
  host.innerHTML = "";
  host.appendChild(v3.canvas);
}

function startV3Loop() {
  if (!v3 || v3.running) return;
  v3.running = true;
  const tick = () => {
    if (!v3 || !v3.canvas.isConnected) { if (v3) v3.running = false; return; }
    if (!v3.dragging) v3.rotY += 0.006;
    if (v3.group) {
      v3.group.rotation.y = v3.rotY;
      v3.group.rotation.x = v3.rotX;
    }
    v3.renderer.render(v3.scene, v3.camera);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function mountAvatar3D(host, cfg) {
  const st = normalizeAvatar(cfg);
  const bg = AVATAR_BGS[st.bg];
  host.style.background = "linear-gradient(135deg," + bg[0] + "," + bg[1] + ")";
  host.innerHTML = avatarSvg(st, 96);
  loadThree().then(THREE => {
    if (!host.isConnected) return;
    try {
      ensureV3(THREE, host);
      if (v3.group) {
        v3.scene.remove(v3.group);
        v3.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      }
      v3.group = buildAvatar3D(THREE, st);
      v3.group.rotation.y = v3.rotY;
      v3.group.rotation.x = v3.rotX;
      v3.scene.add(v3.group);
      v3.renderer.render(v3.scene, v3.camera);
      startV3Loop();
    } catch (_) {
      host.innerHTML = avatarSvg(st, 96);
    }
  }).catch(() => {});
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
  prev.appendChild(ava);
  grid.appendChild(prev);
  mountAvatar3D(ava, st);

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
        frameHint = f.kind === "premium"
          ? "«" + f.name + "» — премиум-рамка. Включите Премиум или пробный период в разделе «Премиум»."
          : "«" + f.name + "» откроется при серии " + f.need.replace("серия ", "") + ". Сейчас серия: " + streak + " " + daysLabel(streak) + ".";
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
    hint.textContent = frameHint || ("Серия записей: " + streak + " " + daysLabel(streak) + ". Рамки за регулярность открываются автоматически, премиум-рамки — с подпиской.");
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
