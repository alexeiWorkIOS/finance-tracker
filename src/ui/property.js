/**
 * MyCashᵖʳᵒ: ui/property.
 */
import { onSnapshot, orderBy, query } from "../config/firebase.js";
import { getPropertyBillCol, getPropertyCol, getPropertyMeterCol, getPropertyRequisiteCol } from "../services/firestore.js";
import { state } from "../state/store.js";
import { renderProperties } from "./propertyDashboard.js";
import { cancelPropertyForm, closeMeterConfig, closeMeterReading, closePhoto, closePropertyBillForm, closePropertyRequisiteForm, onMeterPhotoSelected, removeMeter, removeMeterReading, renderMeterPhotoPreview, saveMeter, saveMeterReading, saveProperty, savePropertyBill, savePropertyRequisite, startAddProperty, stopMeterTorch, toggleMeterTorch, updateMeterReadingCalc, updateMeterUnitHint, updatePropertyBillUnit } from "./propertyForms.js";
import { FIXED_CATS, propMeter, propMonthKey, propProperty } from "../utils/propertyData.js";

export function openProperty() {
  if (!state.currentUser) return;
  const ov = document.getElementById("property-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  state.propertyMonth = propMonthKey(new Date());
  state.propertyAdding = false;
  state.editingPropertyId = null;
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  if (!state.selectedPropertyId && state.propertyDocs.length) state.selectedPropertyId = state.propertyDocs[0].id;
  renderProperties();
  const sheet = ov.querySelector(".property-sheet");
  if (sheet) sheet.scrollTop = 0;
}

export function closeProperty() {
  const ov = document.getElementById("property-overlay");
  if (!ov || ov.style.display !== "flex") return;
  closeMeterReading();
  closeMeterConfig();
  closePhoto();
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  state.propertyAdding = false;
  state.editingPropertyId = null;
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
}

export function subscribeProperties() {
  if (state.unsubProperties) { state.unsubProperties(); state.unsubProperties = null; }
  if (state.unsubPropertyBills) { state.unsubPropertyBills(); state.unsubPropertyBills = null; }
  if (state.unsubPropertyMeters) { state.unsubPropertyMeters(); state.unsubPropertyMeters = null; }
  if (state.unsubPropertyRequisites) { state.unsubPropertyRequisites(); state.unsubPropertyRequisites = null; }
  state.propertyDocs = [];
  state.propertyBillDocs = [];
  state.propertyMeterDocs = [];
  state.propertyRequisiteDocs = [];
  state.selectedPropertyId = null;
  state.propertyChartMeterId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  renderProperties();
  if (!state.currentUser) return;
  state.unsubProperties = onSnapshot(query(getPropertyCol(), orderBy("createdAt", "asc")), snap => {
    state.propertyDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!state.selectedPropertyId || !propProperty(state.selectedPropertyId)) {
      state.selectedPropertyId = state.propertyDocs.length ? state.propertyDocs[0].id : null;
      state.propertyBillFormOpen = false;
      state.editingBillId = null;
      state.propertyRequisiteFormOpen = false;
      state.editingRequisiteId = null;
    }
    renderProperties();
  }, err => console.error("properties", err));
  state.unsubPropertyBills = onSnapshot(query(getPropertyBillCol(), orderBy("createdAt", "desc")), snap => {
    state.propertyBillDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyBills", err));
  state.unsubPropertyMeters = onSnapshot(query(getPropertyMeterCol(), orderBy("createdAt", "asc")), snap => {
    state.propertyMeterDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyMeters", err));
  state.unsubPropertyRequisites = onSnapshot(query(getPropertyRequisiteCol(), orderBy("createdAt", "asc")), snap => {
    state.propertyRequisiteDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyRequisites", err));
}

document.getElementById("open-property").onclick = openProperty;

document.getElementById("property-close").onclick = closeProperty;

document.getElementById("property-overlay").onclick = (e) => {
  if (e.target.id === "property-overlay") closeProperty();
};

document.getElementById("property-add-btn").onclick = startAddProperty;

document.getElementById("property-save").onclick = saveProperty;

document.getElementById("property-cancel").onclick = cancelPropertyForm;

document.getElementById("property-bill-save").onclick = savePropertyBill;

document.getElementById("property-bill-cancel").onclick = closePropertyBillForm;

document.getElementById("property-requisite-save").onclick = savePropertyRequisite;

document.getElementById("property-requisite-cancel").onclick = closePropertyRequisiteForm;

document.getElementById("property-name").addEventListener("keydown", e => { if (e.key === "Enter") saveProperty(); });

["property-address", "property-account"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("keydown", e => { if (e.key === "Enter") saveProperty(); });
});

document.getElementById("property-bill-amount").addEventListener("keydown", e => { if (e.key === "Enter") savePropertyBill(); });

document.getElementById("property-bill-name").addEventListener("keydown", e => { if (e.key === "Enter") savePropertyBill(); });

document.getElementById("property-bill-usage").addEventListener("keydown", e => { if (e.key === "Enter") savePropertyBill(); });

["property-requisite-provider", "property-requisite-account", "property-requisite-erip"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("keydown", e => { if (e.key === "Enter") savePropertyRequisite(); });
});

document.getElementById("property-bill-category").onchange = updatePropertyBillUnit;

document.getElementById("meter-close").onclick = closeMeterConfig;

document.getElementById("meter-cancel").onclick = closeMeterConfig;

document.getElementById("meter-save").onclick = saveMeter;

document.getElementById("meter-delete").onclick = () => {
  const meter = propMeter(state.editingMeterId);
  if (meter) removeMeter(meter);
};

document.getElementById("meter-category").onchange = updateMeterUnitHint;

document.getElementById("meter-overlay").onclick = (e) => {
  if (e.target.id === "meter-overlay") closeMeterConfig();
};

document.getElementById("meter-name").addEventListener("keydown", e => { if (e.key === "Enter") saveMeter(); });

["meter-tariff", "meter-start"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("keydown", e => { if (e.key === "Enter") saveMeter(); });
});

document.getElementById("reading-close").onclick = closeMeterReading;

document.getElementById("reading-cancel").onclick = closeMeterReading;

document.getElementById("reading-save").onclick = saveMeterReading;

document.getElementById("reading-delete").onclick = removeMeterReading;

document.getElementById("reading-overlay").onclick = (e) => {
  if (e.target.id === "reading-overlay") closeMeterReading();
};

["read-value", "read-tariff", "read-official"].forEach(id => {
  document.getElementById(id).addEventListener("input", updateMeterReadingCalc);
});

document.getElementById("read-value").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });

document.getElementById("read-tariff").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });

document.getElementById("read-official").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });

document.getElementById("read-torch").onclick = toggleMeterTorch;

document.getElementById("read-photo").onclick = () => {
  stopMeterTorch();
  const input = document.getElementById("read-photo-input");
  if (input) input.click();
};

document.getElementById("read-photo-input").addEventListener("change", onMeterPhotoSelected);

document.getElementById("read-photo-del").onclick = () => {
  state.meterPhotoData = "";
  renderMeterPhotoPreview();
};

document.getElementById("photo-close").onclick = closePhoto;

document.getElementById("photo-overlay").onclick = (e) => {
  if (e.target.id === "photo-overlay") closePhoto();
};

(function initPropertyBillCategories() {
  const sel = document.getElementById("property-bill-category");
  if (!sel) return;
  sel.innerHTML = FIXED_CATS.map(c => '<option value="' + c.id + '">' + c.label + (c.unit ? " (" + c.unit + ")" : "") + '</option>').join("");
  updatePropertyBillUnit();
})();
