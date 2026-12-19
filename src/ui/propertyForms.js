/**
 * MyCashᵖʳᵒ: ui/propertyForms.
 */
import { addDoc, deleteDoc, doc, updateDoc } from "../config/firebase.js";
import { getPropertyBillCol, getPropertyCol, getPropertyMeterCol, getPropertyRequisiteCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { tintHex } from "./pets.js";
import { renderProperties, renderPropertyDashboard } from "./propertyDashboard.js";
import { HIDE_MASK, esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";
import { FIXED_CATS, METER_CATS, UTILITY_CATS, propBillKind, propCarryFixedBills, propCategory, propMeter, propMeterBaseline, propMeterBill, propMeterName, propMeterUnit, propMoney, propMonthKey, propMonthLabel, propNum, propProperty, propTariffText } from "../utils/propertyData.js";

export async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }
}

export function startAddProperty() {
  state.propertyAdding = true;
  state.editingPropertyId = null;
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  document.getElementById("property-form-title").textContent = "Новый объект";
  document.getElementById("property-name").value = "";
  document.getElementById("property-address").value = "";
  document.getElementById("property-account").value = "";
  document.getElementById("property-kind").value = "apartment";
  renderProperties();
  document.getElementById("property-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-name").focus(), 50);
}

export function startEditProperty(p) {
  state.propertyAdding = false;
  state.editingPropertyId = p.id;
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  document.getElementById("property-form-title").textContent = "Изменить объект";
  document.getElementById("property-name").value = p.name || "";
  document.getElementById("property-address").value = p.address || "";
  document.getElementById("property-account").value = p.account || "";
  document.getElementById("property-kind").value = p.kind || "apartment";
  renderProperties();
  document.getElementById("property-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

export function cancelPropertyForm() {
  state.propertyAdding = false;
  state.editingPropertyId = null;
  renderProperties();
}

export async function saveProperty() {
  if (!state.currentUser) return;
  const name = document.getElementById("property-name").value.trim().slice(0, 50);
  if (!name) return alert("Введите название объекта");
  const data = {
    name,
    address: document.getElementById("property-address").value.trim().slice(0, 120),
    account: document.getElementById("property-account").value.trim().slice(0, 40),
    kind: document.getElementById("property-kind").value
  };
  try {
    if (state.editingPropertyId) {
      await updateDoc(doc(getPropertyCol(), state.editingPropertyId), data);
    } else {
      const ref = await addDoc(getPropertyCol(), { ...data, createdAt: Date.now() });
      state.selectedPropertyId = ref.id;
    }
    state.propertyAdding = false;
    state.editingPropertyId = null;
    renderProperties();
  } catch (e) { alert("Ошибка сохранения объекта: " + e.message); }
}

export async function removeProperty(p) {
  if (!confirm("Удалить объект «" + (p.name || "Объект") + "» вместе со всеми счетами, счётчиками и реквизитами?")) return;
  try {
    closeMeterReading();
    closeMeterConfig();
    await Promise.all(state.propertyBillDocs.filter(b => b.propertyId === p.id).map(b => deleteDoc(doc(getPropertyBillCol(), b.id))));
    await Promise.all(state.propertyMeterDocs.filter(m => m.propertyId === p.id).map(m => deleteDoc(doc(getPropertyMeterCol(), m.id))));
    await Promise.all(state.propertyRequisiteDocs.filter(r => r.propertyId === p.id).map(r => deleteDoc(doc(getPropertyRequisiteCol(), r.id))));
    await deleteDoc(doc(getPropertyCol(), p.id));
    if (state.selectedPropertyId === p.id) state.selectedPropertyId = null;
    state.propertyBillFormOpen = false;
    state.editingBillId = null;
    state.propertyRequisiteFormOpen = false;
    state.editingRequisiteId = null;
    renderProperties();
  } catch (e) { alert("Ошибка удаления объекта: " + e.message); }
}

export function updatePropertyBillUnit() {
  const cat = propCategory(document.getElementById("property-bill-category").value);
  const usage = document.getElementById("property-bill-usage");
  const hint = document.getElementById("property-bill-unit");
  if (usage) {
    usage.disabled = !cat.unit;
    usage.value = cat.unit ? usage.value : "";
    usage.placeholder = cat.unit ? "Показание, " + cat.unit : "Не требуется";
  }
  if (hint) hint.textContent = cat.unit
    ? "Показание в " + cat.unit + " — поможет отличить рост расхода от повышения тарифа."
    : "Для этой категории показание не нужно.";
}

export function openPropertyBillForm(bill) {
  const p = propProperty(state.selectedPropertyId);
  if (!p) return;
  closePropertyRequisiteForm();
  state.propertyBillFormOpen = true;
  state.editingBillId = bill ? bill.id : null;
  state.propertyBillFormScope = bill ? propBillKind(bill) : "fixed";
  if (bill && bill.month) state.propertyMonth = bill.month;
  const sel = document.getElementById("property-bill-category");
  const cats = state.propertyBillFormScope === "meter" ? METER_CATS : FIXED_CATS;
  sel.innerHTML = cats.map(c => '<option value="' + c.id + '">' + c.label + (c.unit ? " (" + c.unit + ")" : "") + '</option>').join("");
  renderProperties();
  document.getElementById("property-bill-form-title").textContent = bill
    ? (state.propertyBillFormScope === "meter" ? "Изменить показание" : "Изменить платёж")
    : "Новый платёж за " + propMonthLabel(state.propertyMonth).toLowerCase();
  sel.value = bill ? bill.category : "internet";
  if (!sel.value) sel.value = cats[0].id;
  const nameInput = document.getElementById("property-bill-name");
  if (nameInput) {
    const fixedScope = state.propertyBillFormScope === "fixed";
    nameInput.style.display = fixedScope ? "" : "none";
    const origLabel = bill ? propCategory(bill.category).label : "";
    const billName = bill && String(bill.name || "").trim();
    nameInput.value = billName && billName !== origLabel ? billName : "";
  }
  document.getElementById("property-bill-amount").value = bill ? (Number(bill.amount) || "") : "";
  document.getElementById("property-bill-usage").value = bill && Number(bill.usage) > 0 ? bill.usage : "";
  document.getElementById("property-bill-paid").checked = !!(bill && bill.paid);
  updatePropertyBillUnit();
  document.getElementById("property-bill-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-bill-amount").focus(), 50);
}

export function closePropertyBillForm() {
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  const form = document.getElementById("property-bill-form");
  if (form) form.style.display = "none";
}

export async function savePropertyBill() {
  if (!state.currentUser) return;
  const p = propProperty(state.selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const catId = document.getElementById("property-bill-category").value;
  const cat = propCategory(catId);
  const amount = parseFloat(document.getElementById("property-bill-amount").value);
  if (!amount || amount <= 0) return alert("Введите сумму счёта");
  let usage = parseFloat(document.getElementById("property-bill-usage").value);
  if (!isFinite(usage) || usage < 0) usage = null;
  const paid = document.getElementById("property-bill-paid").checked;
  const editing = state.editingBillId ? state.propertyBillDocs.find(b => b.id === state.editingBillId) : null;
  const kind = editing ? propBillKind(editing) : state.propertyBillFormScope;
  const nameInput = document.getElementById("property-bill-name");
  const customName = kind === "fixed" && nameInput ? nameInput.value.trim().slice(0, 40) : "";
  const name = kind === "fixed"
    ? (customName || cat.label)
    : (editing && String(editing.name || "").trim()) || cat.label;
  const data = {
    propertyId: p.id,
    month: editing ? (editing.month || state.propertyMonth) : state.propertyMonth,
    kind,
    category: catId,
    name,
    amount,
    usage: usage == null ? null : usage,
    unit: cat.unit || "",
    reading: kind === "meter" && editing ? (editing.reading || null) : null,
    meterId: kind === "meter" && editing ? (editing.meterId || null) : null,
    estimated: kind === "meter" && editing ? !!editing.estimated : false,
    photo: editing ? (editing.photo || null) : null,
    paid,
    paidAt: paid ? (editing && editing.paid ? (editing.paidAt || Date.now()) : Date.now()) : null
  };
  try {
    if (editing) await updateDoc(doc(getPropertyBillCol(), editing.id), data);
    else await addDoc(getPropertyBillCol(), { ...data, createdAt: Date.now() });
    closePropertyBillForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения счёта: " + e.message); }
}

export async function togglePropertyBillPaid(bill) {
  try {
    await updateDoc(doc(getPropertyBillCol(), bill.id), {
      paid: !bill.paid,
      paidAt: bill.paid ? null : Date.now()
    });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function markAllPropertyBillsPaid(propertyId, month) {
  const unpaid = state.propertyBillDocs.filter(b => b.propertyId === propertyId && b.month === month && !b.paid);
  if (!unpaid.length) return;
  try {
    const now = Date.now();
    await Promise.all(unpaid.map(b => updateDoc(doc(getPropertyBillCol(), b.id), { paid: true, paidAt: now })));
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

export async function carryFixedBillsFromPrev(propertyId, month) {
  const { bills } = propCarryFixedBills(propertyId, month);
  if (!bills.length) return;
  try {
    const now = Date.now();
    await Promise.all(bills.map((b, i) => addDoc(getPropertyBillCol(), {
      propertyId,
      month,
      kind: "fixed",
      category: b.category,
      name: String(b.name || "").trim() || propCategory(b.category).label,
      amount: Number(b.amount) || 0,
      usage: null,
      unit: b.unit || "",
      reading: null,
      meterId: null,
      estimated: false,
      photo: null,
      paid: false,
      paidAt: null,
      createdAt: now + i
    })));
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка переноса платежей: " + e.message); }
}

export async function removePropertyBill(bill) {
  if (!confirm("Удалить счёт «" + propCategory(bill.category).label + "» за " + propMonthLabel(bill.month).toLowerCase() + "?")) return;
  try { await deleteDoc(doc(getPropertyBillCol(), bill.id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

export function fillRequisiteCategoryOptions() {
  const sel = document.getElementById("property-requisite-category");
  if (!sel || sel.options.length) return;
  sel.innerHTML = UTILITY_CATS.map(c => '<option value="' + c.id + '">' + esc(c.label) + (c.unit ? " (" + esc(c.unit) + ")" : "") + '</option>').join("");
}

export function startAddRequisite() {
  if (!propProperty(state.selectedPropertyId)) return;
  closePropertyBillForm();
  state.propertyRequisiteFormOpen = true;
  state.editingRequisiteId = null;
  fillRequisiteCategoryOptions();
  document.getElementById("property-requisite-form-title").textContent = "Новый реквизит";
  document.getElementById("property-requisite-category").value = "water";
  document.getElementById("property-requisite-provider").value = "";
  document.getElementById("property-requisite-account").value = "";
  document.getElementById("property-requisite-erip").value = "";
  document.getElementById("property-requisite-path").value = "";
  renderProperties();
  document.getElementById("property-requisite-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-requisite-account").focus(), 50);
}

export function startEditRequisite(req) {
  if (!req) return;
  closePropertyBillForm();
  state.propertyRequisiteFormOpen = true;
  state.editingRequisiteId = req.id;
  fillRequisiteCategoryOptions();
  document.getElementById("property-requisite-form-title").textContent = "Изменить реквизиты";
  document.getElementById("property-requisite-category").value = req.category || "water";
  document.getElementById("property-requisite-provider").value = req.provider || "";
  document.getElementById("property-requisite-account").value = req.account || "";
  document.getElementById("property-requisite-erip").value = req.erip || "";
  document.getElementById("property-requisite-path").value = req.path || "";
  renderProperties();
  document.getElementById("property-requisite-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-requisite-account").focus(), 50);
}

export function closePropertyRequisiteForm() {
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  const form = document.getElementById("property-requisite-form");
  if (form) form.style.display = "none";
}

export async function savePropertyRequisite() {
  if (!state.currentUser) return;
  const p = propProperty(state.selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const category = document.getElementById("property-requisite-category").value;
  const provider = document.getElementById("property-requisite-provider").value.trim().slice(0, 60);
  const account = document.getElementById("property-requisite-account").value.trim().slice(0, 40);
  const erip = document.getElementById("property-requisite-erip").value.trim().slice(0, 40);
  const path = document.getElementById("property-requisite-path").value.trim().slice(0, 200);
  if (!account && !erip && !path) {
    return alert("Заполните лицевой счёт или номер ЕРИП");
  }
  const data = { propertyId: p.id, category, provider, account, erip, path, updatedAt: Date.now() };
  try {
    if (state.editingRequisiteId) {
      await updateDoc(doc(getPropertyRequisiteCol(), state.editingRequisiteId), data);
    } else {
      await addDoc(getPropertyRequisiteCol(), { ...data, createdAt: Date.now() });
    }
    closePropertyRequisiteForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения реквизитов: " + e.message); }
}

export async function removePropertyRequisite(req) {
  if (!req) return;
  const label = propCategory(req.category).label;
  if (!confirm("Удалить реквизиты услуги «" + label + "»?")) return;
  try {
    await deleteDoc(doc(getPropertyRequisiteCol(), req.id));
    if (state.editingRequisiteId === req.id) closePropertyRequisiteForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления реквизитов: " + e.message); }
}

export function updateMeterUnitHint() {
  const sel = document.getElementById("meter-category");
  if (!sel) return;
  const cat = propCategory(sel.value);
  const unit = cat.unit || "ед.";
  document.getElementById("meter-tariff").placeholder = "Тариф, " + state.currency + "/" + unit;
  document.getElementById("meter-start").placeholder = "Начальное показание, " + unit;
  document.getElementById("meter-unit-hint").textContent =
    "Тариф " + (state.amountsHidden ? HIDE_MASK : state.currency) + "/" + unit + " нужен для автоматического расчёта суммы по показаниям. Показание можно оставить нулевым — тогда первым будет текущее.";
}

export function openMeterConfigShell() {
  const ov = document.getElementById("meter-overlay");
  if (!ov) return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
}

export function startAddMeter() {
  if (!propProperty(state.selectedPropertyId)) return;
  state.meterConfigOpen = true;
  state.editingMeterId = null;
  const sel = document.getElementById("meter-category");
  const cats = METER_CATS.slice();
  sel.innerHTML = cats.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join("");
  sel.value = "water";
  document.getElementById("meter-title").innerHTML = '<span class="ico-wrap">' + svgIcon("gauge", 18) + '</span>Новый счётчик';
  document.getElementById("meter-name").value = "";
  document.getElementById("meter-tariff").value = "";
  document.getElementById("meter-start").value = "";
  document.getElementById("meter-delete").style.display = "none";
  updateMeterUnitHint();
  openMeterConfigShell();
  setTimeout(() => document.getElementById("meter-tariff").focus(), 60);
}

export function startEditMeter(meter) {
  if (!meter) return;
  state.meterConfigOpen = true;
  state.editingMeterId = meter.id;
  const sel = document.getElementById("meter-category");
  sel.innerHTML = METER_CATS.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join("");
  sel.value = METER_CATS.some(c => c.id === meter.category) ? meter.category : "water";
  document.getElementById("meter-title").innerHTML = '<span class="ico-wrap">' + svgIcon(propCategory(meter.category).icon, 18) + '</span>Настройка счётчика';
  document.getElementById("meter-name").value = meter.name || "";
  document.getElementById("meter-tariff").value = Number(meter.tariff) > 0 ? meter.tariff : "";
  document.getElementById("meter-start").value = meter.startReading != null ? meter.startReading : "";
  document.getElementById("meter-delete").style.display = "block";
  updateMeterUnitHint();
  openMeterConfigShell();
}

export function propOverlayOpen() {
  const ov = document.getElementById("property-overlay");
  return !!(ov && ov.style.display === "flex");
}

export function closeMeterConfig() {
  const ov = document.getElementById("meter-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  if (!state.meterFormOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
  state.meterConfigOpen = false;
  state.editingMeterId = null;
}

export async function saveMeter() {
  if (!state.currentUser) return;
  const p = propProperty(state.selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const catId = document.getElementById("meter-category").value;
  const cat = propCategory(catId);
  if (!METER_CATS.some(c => c.id === catId)) return alert("Выберите тип счётчика");
  const name = document.getElementById("meter-name").value.trim().slice(0, 40) || cat.label;
  const tariffRaw = parseFloat(document.getElementById("meter-tariff").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const startRaw = parseFloat(document.getElementById("meter-start").value);
  const startReading = isFinite(startRaw) && startRaw >= 0 ? startRaw : 0;
  const data = {
    propertyId: p.id,
    category: catId,
    name,
    unit: cat.unit || "",
    tariff,
    startReading,
    updatedAt: Date.now()
  };
  try {
    let newMeterId = null;
    if (state.editingMeterId) {
      await updateDoc(doc(getPropertyMeterCol(), state.editingMeterId), data);
    } else {
      const payload = { ...data, createdAt: Date.now() };
      const ref = await addDoc(getPropertyMeterCol(), payload);
      newMeterId = ref.id;
      state.propertyMeterDocs.push({ id: ref.id, ...payload });
    }
    closeMeterConfig();
    renderPropertyDashboard();
    if (newMeterId) {
      state.propertyMonth = propMonthKey(new Date());
      openMeterReading(newMeterId);
    }
  } catch (e) { alert("Ошибка сохранения счётчика: " + e.message); }
}

export async function removeMeter(meter) {
  if (!meter) return;
  const bills = state.propertyBillDocs.filter(b => b.meterId === meter.id).length;
  const note = bills
    ? " Показания останутся в истории как «Показания без счётчика»."
    : "";
  if (!confirm("Удалить счётчик «" + propMeterName(meter) + "»?" + note)) return;
  try {
    await deleteDoc(doc(getPropertyMeterCol(), meter.id));
    closeMeterConfig();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления счётчика: " + e.message); }
}

export function setTorchButton(on) {
  const btn = document.getElementById("read-torch");
  if (!btn) return;
  btn.classList.toggle("active", !!on);
  btn.innerHTML = svgIcon("flashlight", 16) + (on ? "Выключить" : "Фонарик");
}

export function stopMeterTorch() {
  if (state.meterStream) {
    state.meterStream.getTracks().forEach(track => { try { track.stop(); } catch (e) {} });
    state.meterStream = null;
  }
  state.meterTorchOn = false;
  const video = document.getElementById("read-video");
  if (video) {
    if (video.srcObject) video.srcObject = null;
    video.classList.remove("on");
  }
  setTorchButton(false);
}

export async function toggleMeterTorch() {
  if (state.meterTorchOn) { stopMeterTorch(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert("Камера с фонариком недоступна в этом браузере. Включите фонарик телефона вручную.");
    return;
  }
  try {
    state.meterStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    const track = state.meterStream.getVideoTracks()[0];
    const caps = track && track.getCapabilities ? track.getCapabilities() : {};
    if (!track || !caps.torch) {
      stopMeterTorch();
      alert("На этом устройстве фонарик не управляется из приложения. Включите фонарик или вспышку камеры вручную.");
      return;
    }
    await track.applyConstraints({ advanced: [{ torch: true }] });
    state.meterTorchOn = true;
    const video = document.getElementById("read-video");
    if (video) {
      video.srcObject = state.meterStream;
      video.classList.add("on");
      const play = video.play();
      if (play && play.catch) play.catch(() => {});
    }
    setTorchButton(true);
  } catch (e) {
    stopMeterTorch();
    alert("Не удалось включить фонарик: " + (e && e.message ? e.message : "нет доступа к камере"));
  }
}

export function compressMeterPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("Файл не выбран"));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Не удалось открыть изображение"));
      img.onload = () => {
        const maxSide = 1000;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function renderMeterPhotoPreview() {
  const box = document.getElementById("read-photo-prev");
  const img = document.getElementById("read-photo-img");
  if (!box || !img) return;
  if (state.meterPhotoData) {
    img.src = state.meterPhotoData;
    box.classList.add("on");
  } else {
    img.removeAttribute("src");
    box.classList.remove("on");
  }
}

export async function onMeterPhotoSelected() {
  const input = document.getElementById("read-photo-input");
  const file = input && input.files ? input.files[0] : null;
  if (!file) return;
  stopMeterTorch();
  try {
    state.meterPhotoData = await compressMeterPhoto(file);
    renderMeterPhotoPreview();
  } catch (e) {
    alert("Не удалось прикрепить фото: " + (e && e.message ? e.message : "ошибка"));
  }
  if (input) input.value = "";
}

export function updateMeterReadingCalc() {
  const meter = propMeter(state.meterFormMeterId);
  const calc = document.getElementById("read-calc");
  const err = document.getElementById("read-error");
  if (!meter || !calc) return;
  const unit = propMeterUnit(meter);
  const baseline = propMeterBaseline(meter, state.propertyMonth, state.editingMeterBillId);
  const readingRaw = parseFloat(document.getElementById("read-value").value);
  const tariffRaw = parseFloat(document.getElementById("read-tariff").value);
  const officialRaw = parseFloat(document.getElementById("read-official").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const official = isFinite(officialRaw) && officialRaw > 0 ? officialRaw : 0;
  const hasReading = isFinite(readingRaw);
  const usage = hasReading ? readingRaw - baseline.reading : null;
  const usageValid = usage != null && usage >= 0 && isFinite(usage);
  const computed = usageValid && tariff > 0 ? usage * tariff : 0;
  const amount = official > 0 ? official : computed;
  const totalKnown = official > 0 || (usageValid && tariff > 0);
  if (err) {
    if (usage != null && usage < 0) {
      err.textContent = "Новое показание меньше предыдущего (" + propNum(baseline.reading) + " " + unit + "). Проверьте цифры.";
      err.classList.add("on");
    } else {
      err.classList.remove("on");
    }
  }
  const prevText = propNum(baseline.reading) + " " + esc(unit);
  const usageText = usageValid ? propNum(usage) + " " + esc(unit) : "—";
  const tariffText = tariff > 0 ? (state.amountsHidden ? HIDE_MASK : propNum(tariff) + " " + state.currency + "/" + esc(unit)) : "не указан";
  const tagClass = official > 0 ? " official" : "";
  const tagText = official > 0 ? "из жировки" : "расчёт по тарифу";
  calc.innerHTML =
    '<div class="read-calc-row"><span>Предыдущее</span><b>' + prevText + '</b></div>' +
    '<div class="read-calc-row"><span>Расход за месяц</span><b>' + usageText + '</b></div>' +
    '<div class="read-calc-row"><span>Тариф</span><b>' + tariffText + '</b></div>' +
    '<div class="read-calc-total"><span>К оплате <span class="read-calc-tag' + tagClass + '">' + tagText + '</span></span>' +
      '<span>' + (totalKnown ? propMoney(amount) : "—") + '</span></div>';
}

export function openMeterReading(meterId) {
  const meter = propMeter(meterId);
  if (!meter) return;
  stopMeterTorch();
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const existing = propMeterBill(meter, state.propertyMonth) ||
    state.propertyBillDocs.find(b =>
      !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category && b.month === state.propertyMonth
    ) || null;
  const baseline = propMeterBaseline(meter, state.propertyMonth, existing ? existing.id : null);
  state.meterFormOpen = true;
  state.meterFormMeterId = meter.id;
  state.editingMeterBillId = existing ? existing.id : null;
  state.meterPhotoData = existing && existing.photo ? existing.photo : "";

  document.getElementById("reading-title").innerHTML =
    '<span class="ico-wrap">' + svgIcon(cat.icon, 18) + '</span>' + esc(propMeterName(meter) + " · " + propMonthLabel(state.propertyMonth));
  const prevIco = document.getElementById("read-prev-ico");
  prevIco.innerHTML = svgIcon(cat.icon, 17);
  prevIco.style.background = tintHex(cat.color, 0.15);
  prevIco.style.color = cat.color;
  document.getElementById("read-prev-val").textContent = propNum(baseline.reading) + " " + unit;
  document.getElementById("read-prev-meta").textContent = baseline.month
    ? "за " + propMonthLabel(baseline.month).toLowerCase() + " · " + propTariffText(meter)
    : "начальное показание · " + propTariffText(meter);
  document.getElementById("read-unit").textContent = unit;
  document.getElementById("read-value").value = existing && existing.reading != null ? existing.reading : "";
  document.getElementById("read-tariff").value = existing && Number(existing.tariff) > 0
    ? existing.tariff
    : (Number(meter.tariff) > 0 ? meter.tariff : "");
  document.getElementById("read-official").value = existing && !existing.estimated && Number(existing.amount) > 0
    ? existing.amount
    : "";
  document.getElementById("read-paid").checked = !!(existing && existing.paid);
  document.getElementById("read-error").classList.remove("on");
  document.getElementById("reading-delete").style.display = existing ? "block" : "none";
  renderMeterPhotoPreview();
  const ov = document.getElementById("reading-overlay");
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  updateMeterReadingCalc();
  setTimeout(() => document.getElementById("read-value").focus(), 70);
}

export function closeMeterReading() {
  stopMeterTorch();
  const ov = document.getElementById("reading-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  if (!state.meterConfigOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
  state.meterFormOpen = false;
  state.meterFormMeterId = null;
  state.editingMeterBillId = null;
  state.meterPhotoData = "";
}

export async function saveMeterReading() {
  if (!state.currentUser) return;
  const p = propProperty(state.selectedPropertyId);
  const meter = propMeter(state.meterFormMeterId);
  if (!p || !meter) return alert("Счётчик не найден");
  const unit = propMeterUnit(meter);
  const reading = parseFloat(document.getElementById("read-value").value);
  if (!isFinite(reading) || reading < 0) return alert("Введите показание счётчика");
  const baseline = propMeterBaseline(meter, state.propertyMonth, state.editingMeterBillId);
  const usage = reading - baseline.reading;
  if (usage < 0) return alert("Новое показание не может быть меньше предыдущего (" + propNum(baseline.reading) + " " + unit + ").");
  const tariffRaw = parseFloat(document.getElementById("read-tariff").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const officialRaw = parseFloat(document.getElementById("read-official").value);
  const official = isFinite(officialRaw) && officialRaw > 0 ? officialRaw : 0;
  const computed = usage * tariff;
  const amount = official > 0 ? official : computed;
  if (!(amount > 0) && !(usage === 0 && tariff > 0)) {
    return alert("Укажите тариф или сумму из жировки, чтобы посчитать платёж.");
  }
  const estimated = !(official > 0);
  const paid = document.getElementById("read-paid").checked;
  const editing = state.editingMeterBillId ? state.propertyBillDocs.find(b => b.id === state.editingMeterBillId) : null;
  const data = {
    propertyId: p.id,
    month: editing ? (editing.month || state.propertyMonth) : state.propertyMonth,
    kind: "meter",
    category: meter.category,
    name: propMeterName(meter),
    meterId: meter.id,
    reading,
    usage: Math.max(0, Math.round(usage * 1000) / 1000),
    amount: Math.round(amount * 100) / 100,
    unit,
    tariff,
    estimated,
    photo: state.meterPhotoData || null,
    paid,
    paidAt: paid ? (editing && editing.paid ? (editing.paidAt || Date.now()) : Date.now()) : null,
    createdAt: editing && editing.createdAt ? editing.createdAt : Date.now()
  };
  try {
    const tasks = [];
    if (editing) tasks.push(updateDoc(doc(getPropertyBillCol(), editing.id), data));
    else tasks.push(addDoc(getPropertyBillCol(), data));
    if (tariff > 0 && tariff !== Number(meter.tariff)) {
      tasks.push(updateDoc(doc(getPropertyMeterCol(), meter.id), { tariff, updatedAt: Date.now() }));
    }
    await Promise.all(tasks);
    closeMeterReading();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения показания: " + e.message); }
}

export async function removeMeterReading() {
  if (!state.editingMeterBillId) return;
  const bill = state.propertyBillDocs.find(b => b.id === state.editingMeterBillId);
  const meter = propMeter(state.meterFormMeterId);
  if (!bill) return;
  if (!confirm("Удалить показание «" + (meter ? propMeterName(meter) : propCategory(bill.category).label) + "» за " + propMonthLabel(bill.month).toLowerCase() + "?")) return;
  try {
    await deleteDoc(doc(getPropertyBillCol(), bill.id));
    closeMeterReading();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления показания: " + e.message); }
}

export function openPhoto(src) {
  if (!src) return;
  const ov = document.getElementById("photo-overlay");
  const img = document.getElementById("photo-view");
  if (!ov || !img) return;
  img.src = src;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
}

export function closePhoto() {
  const ov = document.getElementById("photo-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.getElementById("photo-view").removeAttribute("src");
  if (!state.meterConfigOpen && !state.meterFormOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
}
