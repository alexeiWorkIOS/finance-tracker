/**
 * MyCashᵖʳᵒ: ui/overlays.
 */
import { closeAdmin } from "./admin.js";
import { closeDebts } from "./debts.js";
import { closeCreditPay, closeCredits } from "./credits.js";
import { closeCars } from "./cars.js";
import { closeFaq } from "./faq.js";
import { closeGoals } from "./goals.js";
import { closePets } from "./pets.js";
import { closeProperty } from "./property.js";
import { closeMeterConfig, closeMeterReading, closePhoto } from "./propertyForms.js";
import { closeRates } from "./rates.js";
import { closeStash } from "./stash.js";
import { closeSuggestions } from "./suggestions.js";
import { closePalette } from "./theme.js";
import { closeWhatsNew } from "./whatsNew.js";
import { closeOpEdit } from "./operationEdit.js";
import { closeTransfer } from "./transfer.js";

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const opEditOv = document.getElementById("op-edit-overlay");
  if (opEditOv && opEditOv.style.display === "flex") { closeOpEdit(); return; }
  const transferOv = document.getElementById("transfer-overlay");
  if (transferOv && transferOv.style.display === "flex") { closeTransfer(); return; }
  const suggestionsOv = document.getElementById("suggestions-overlay");
  if (suggestionsOv && suggestionsOv.style.display === "flex") { closeSuggestions(); return; }
  const creditPayOv = document.getElementById("credit-pay-overlay");
  if (creditPayOv && creditPayOv.style.display === "flex") { closeCreditPay(); return; }
  const creditsOv = document.getElementById("credits-overlay");
  if (creditsOv && creditsOv.style.display === "flex") closeCredits();
  const ov = document.getElementById("whats-new-overlay");
  if (ov && ov.style.display === "flex") closeWhatsNew();
  const stashOv = document.getElementById("stash-overlay");
  if (stashOv && stashOv.style.display === "flex") closeStash();
  const debtsOv = document.getElementById("debts-overlay");
  if (debtsOv && debtsOv.style.display === "flex") closeDebts();
  const ratesOv = document.getElementById("rates-overlay");
  if (ratesOv && ratesOv.style.display === "flex") closeRates();
  const goalsOv = document.getElementById("goals-overlay");
  if (goalsOv && goalsOv.style.display === "flex") closeGoals();
  const photoOv = document.getElementById("photo-overlay");
  if (photoOv && photoOv.style.display === "flex") { closePhoto(); return; }
  const readingOv = document.getElementById("reading-overlay");
  if (readingOv && readingOv.style.display === "flex") { closeMeterReading(); return; }
  const meterOv = document.getElementById("meter-overlay");
  if (meterOv && meterOv.style.display === "flex") { closeMeterConfig(); return; }
  const propertyOv = document.getElementById("property-overlay");
  if (propertyOv && propertyOv.style.display === "flex") closeProperty();
  const petsOv = document.getElementById("pets-overlay");
  if (petsOv && petsOv.style.display === "flex") closePets();
  const carsOv = document.getElementById("cars-overlay");
  if (carsOv && carsOv.style.display === "flex") closeCars();
  const paletteOv = document.getElementById("palette-overlay");
  if (paletteOv && paletteOv.style.display === "flex") closePalette();
  const faqOv = document.getElementById("faq-overlay");
  if (faqOv && faqOv.style.display === "flex") closeFaq();
  const adminOv = document.getElementById("admin-overlay");
  if (adminOv && adminOv.style.display === "flex") closeAdmin();
});
