/**
 * MyCashᵖʳᵒ: main.
 */
import "./ui/boot.js";
import "./i18n.js";
import { UPDATES } from "./config/content.js";
import { auth, db, doc, getDoc, onAuthStateChanged, signOut } from "./config/firebase.js";
import { isEmailBanned } from "./services/bans.js";
import { hideBanScreen, showBanScreen } from "./ui/banScreen.js";
import { syncGiftPremium } from "./ui/premium.js";
import { fillProfileFields, subscribeData } from "./services/data.js";
import { publishBalance, registerUserProfile, startSessionTracking, stopSessionTracking } from "./services/profile.js";
import { NOTIF_DEFAULTS } from "./services/push.js";
import { syncStorageKey, updateSyncUI } from "./services/sync.js";
import { state } from "./state/store.js";
import { updateAdminUI } from "./ui/admin.js";
import { avatarFrameKey, avatarStorageKey, syncAvatarFromProfile } from "./ui/avatar.js";
import { syncAchievementsFromProfile } from "./ui/achievements.js";
import { applyNameStyle, nameStyleKey, syncNameStyleFromProfile } from "./ui/nameStyle.js";
import { applyProfileFlag, profileFlagKey, syncProfileFlagFromProfile } from "./ui/profileFlag.js";
import { loadNotificationSettings } from "./ui/notifications.js";
import { initRates } from "./ui/rates.js";
import { stopMeterTorch } from "./ui/propertyForms.js";
import { hideSuggestionToast, subscribeSuggestions } from "./ui/suggestions.js";
import { closeNewYearGreeting, maybeShowNewYearGreeting, subscribeNewYearThanks, unsubscribeNewYearThanks } from "./ui/newYear.js";
import { unsubscribeRecurring } from "./ui/recurring.js";
import { subscribeUpdateVotes, unsubscribeUpdateVotes } from "./ui/updateVotes.js";
import { maybeShowWhatsNew } from "./ui/whatsNew.js";
// Modules without exports that only bind their UI handlers.
import "./ui/faq.js";
import "./ui/overlays.js";
import "./ui/stash.js";
import "./ui/deleteAccount.js";
import "./ui/syncSettings.js";
import "./utils/csv.js";
import "./utils/backup.js";
import "./ui/settings.js";
import "./ui/voiceAmount.js";
import "./ui/offlineStatus.js";
import "./ui/installPrompt.js";
import { unsubscribeCustomEvents } from "./ui/eventsCalendar.js";
import "./ui/transfer.js";

onAuthStateChanged(auth, async user => {
  if (state.currentUser && (!user || user.uid !== state.currentUser.uid)) stopSessionTracking();
  state.currentUser = user;
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (state.unsubCats) { state.unsubCats(); state.unsubCats = null; }
  if (state.unsubRec) { state.unsubRec(); state.unsubRec = null; }
  if (state.unsubStash) { state.unsubStash(); state.unsubStash = null; }
  if (state.unsubDebts) { state.unsubDebts(); state.unsubDebts = null; }
  if (state.unsubCredits) { state.unsubCredits(); state.unsubCredits = null; }
  if (state.unsubPets) { state.unsubPets(); state.unsubPets = null; }
  if (state.unsubPetEvents) { state.unsubPetEvents(); state.unsubPetEvents = null; }
  if (state.unsubPetVisits) { state.unsubPetVisits(); state.unsubPetVisits = null; }
  if (state.unsubPetWeights) { state.unsubPetWeights(); state.unsubPetWeights = null; }
  if (state.unsubPetMeds) { state.unsubPetMeds(); state.unsubPetMeds = null; }
  if (state.unsubCars) { state.unsubCars(); state.unsubCars = null; }
  if (state.unsubCarExpenses) { state.unsubCarExpenses(); state.unsubCarExpenses = null; }
  if (state.unsubAdmin) { state.unsubAdmin(); state.unsubAdmin = null; }
  if (state.unsubAdminSpaces) { state.unsubAdminSpaces(); state.unsubAdminSpaces = null; }
  if (state.unsubAdminBans) { state.unsubAdminBans(); state.unsubAdminBans = null; }
  if (state.unsubAdminGifts) { state.unsubAdminGifts(); state.unsubAdminGifts = null; }
  if (state.unsubSuggestions) { state.unsubSuggestions(); state.unsubSuggestions = null; }
  if (state.unsubGoals) { state.unsubGoals(); state.unsubGoals = null; }
  if (state.unsubProperties) { state.unsubProperties(); state.unsubProperties = null; }
  if (state.unsubPropertyBills) { state.unsubPropertyBills(); state.unsubPropertyBills = null; }
  if (state.unsubPropertyMeters) { state.unsubPropertyMeters(); state.unsubPropertyMeters = null; }
  if (state.unsubPropertyRequisites) { state.unsubPropertyRequisites(); state.unsubPropertyRequisites = null; }
  state.stashDocs = [];
  state.debtDocs = [];
  state.creditDocs = [];
  state.goalDocs = [];
  state.propertyDocs = [];
  state.propertyBillDocs = [];
  state.propertyMeterDocs = [];
  state.propertyRequisiteDocs = [];
  state.selectedPropertyId = null;
  state.propertyAdding = false;
  state.editingPropertyId = null;
  state.propertyBillFormOpen = false;
  state.editingBillId = null;
  state.propertyRequisiteFormOpen = false;
  state.editingRequisiteId = null;
  state.propertyChartMeterId = null;
  stopMeterTorch();
  state.meterConfigOpen = false;
  state.editingMeterId = null;
  state.meterFormOpen = false;
  state.meterFormMeterId = null;
  state.editingMeterBillId = null;
  state.meterPhotoData = "";
  state.petDocs = [];
  state.petEventDocs = [];
  state.petVisitDocs = [];
  state.petWeightDocs = [];
  state.petMedDocs = [];
  state.petVisitFiles = [];
  state.selectedPetId = null;
  state.editingPetId = null;
  state.petAdding = false;
  state.carDocs = [];
  state.carExpenseDocs = [];
  state.selectedCarId = null;
  state.editingCarId = null;
  state.carAdding = false;
  state.adminProfiles = [];
  state.adminSpaces = {};
  state.adminOpenUser = null;
  state.adminOpsUser = null;
  state.adminTab = "active";
  state.lastPublishedBalances = "";
  state.lastPublishedOps = "";
  state.suggestionDocs = [];
  state.suggestionsLive = false;
  state.suggestionsError = "";
  state.sgEditingId = null;
  state.sgDrafts = {};
  clearTimeout(state.sgToastTimer);
  clearTimeout(state.sgToastHideTimer);
  hideSuggestionToast();
  closeNewYearGreeting();
  unsubscribeNewYearThanks();
  unsubscribeUpdateVotes();
  const stashOv = document.getElementById("stash-overlay");
  if (stashOv) stashOv.style.display = "none";
  const debtsOv = document.getElementById("debts-overlay");
  if (debtsOv) debtsOv.style.display = "none";
  const creditsOv = document.getElementById("credits-overlay");
  if (creditsOv) creditsOv.style.display = "none";
  const creditPayOv = document.getElementById("credit-pay-overlay");
  if (creditPayOv) creditPayOv.style.display = "none";
  const opEditOv = document.getElementById("op-edit-overlay");
  if (opEditOv) opEditOv.style.display = "none";
  const goalsOv = document.getElementById("goals-overlay");
  if (goalsOv) goalsOv.style.display = "none";
  const propertyOv = document.getElementById("property-overlay");
  if (propertyOv) propertyOv.style.display = "none";
  const meterOv = document.getElementById("meter-overlay");
  if (meterOv) meterOv.style.display = "none";
  const readingOv = document.getElementById("reading-overlay");
  if (readingOv) readingOv.style.display = "none";
  const photoOv = document.getElementById("photo-overlay");
  if (photoOv) photoOv.style.display = "none";
  const petsOv = document.getElementById("pets-overlay");
  if (petsOv) petsOv.style.display = "none";
  const carsOv = document.getElementById("cars-overlay");
  if (carsOv) carsOv.style.display = "none";
  const adminOv = document.getElementById("admin-overlay");
  if (adminOv) adminOv.style.display = "none";
  const paletteOv = document.getElementById("palette-overlay");
  if (paletteOv) paletteOv.style.display = "none";
  const suggestionsOv = document.getElementById("suggestions-overlay");
  if (suggestionsOv) suggestionsOv.style.display = "none";
  const ratesOv = document.getElementById("rates-overlay");
  if (ratesOv) ratesOv.style.display = "none";
  const deleteOv = document.getElementById("delete-overlay");
  if (deleteOv) deleteOv.style.display = "none";
  const restoreOv = document.getElementById("restore-overlay");
  if (restoreOv) restoreOv.style.display = "none";
  document.body.classList.remove("sheet-open");
  updateAdminUI();
  if (user) {
    const ban = await isEmailBanned(user.email);
    if (ban) {
      showBanScreen(user.email || "", ban);
      signOut(auth);
      return;
    }
    hideBanScreen();
    syncGiftPremium(user.uid);
    document.getElementById("auth-view").style.display = "none";
    document.getElementById("app-view").style.display = "block";
    state.avatarId = localStorage.getItem(avatarStorageKey(user.uid)) || "";
    state.avatarFrame = localStorage.getItem(avatarFrameKey(user.uid)) || "";
    state.nameStyle = localStorage.getItem(nameStyleKey(user.uid)) || "";
    state.profileFlag = localStorage.getItem(profileFlagKey(user.uid)) || "";
    fillProfileFields();
    applyNameStyle();
    applyProfileFlag();
    syncAvatarFromProfile(user);
    syncAchievementsFromProfile(user);
    syncNameStyleFromProfile(user);
    syncProfileFlagFromProfile(user);
    document.getElementById("cat-overlay").style.display = "none";

    state.syncCode = localStorage.getItem(syncStorageKey(user.uid)) || "";
    updateSyncUI();
    if (state.syncCode) {
      const cachedCode = state.syncCode;
      getDoc(doc(db, "spaces", cachedCode)).then(snap => {
        if (!snap.exists() && state.syncCode === cachedCode) {
          state.syncCode = "";
          localStorage.removeItem(syncStorageKey(user.uid));
          updateSyncUI();
          subscribeData();
        }
      }).catch(() => {});
    }
    subscribeData();
    initRates();
    subscribeSuggestions();
    subscribeNewYearThanks();
    loadNotificationSettings();
    UPDATES.forEach(u => subscribeUpdateVotes(u.version));
    registerUserProfile(user).then(ok => {
      if (!ok) return;
      startSessionTracking();
      publishBalance(true);
    });
    setTimeout(() => {
      maybeShowWhatsNew();
      maybeShowNewYearGreeting();
    }, 500);
  } else {
    syncGiftPremium(null);
    unsubscribeRecurring();
    unsubscribeCustomEvents();
    state.birthday = "";
    state.syncCode = "";
    state.avatarId = "";
    state.avatarFrame = "";
    state.chosenFrame = "";
    state.achievements = {};
    state.achLoaded = false;
    state.nameStyle = "";
    state.chosenNameStyle = "";
    state.profileFlag = "";
    state.chosenFlag = "";
    state.notifPrefs = NOTIF_DEFAULTS();
    document.getElementById("auth-view").style.display = "block";
    document.getElementById("app-view").style.display = "none";
    document.getElementById("profile-view").style.display = "none";
    document.getElementById("ops-view").style.display = "none";
    document.getElementById("calendar-view").style.display = "none";
    document.getElementById("events-view").style.display = "none";
    document.getElementById("updates-view").style.display = "none";
    document.getElementById("premium-view").style.display = "none";
    document.getElementById("cat-overlay").style.display = "none";
    document.getElementById("profile-edit-overlay").style.display = "none";
    document.getElementById("settings-overlay").style.display = "none";
    document.getElementById("whats-new-overlay").style.display = "none";
    document.getElementById("whats-new-overlay").classList.remove("closing");
    document.body.classList.remove("sheet-open");
    state.allDocs = [];
    state.categories = [];
    updateSyncUI();
    document.getElementById("category").innerHTML = "";
    document.getElementById("recent-list").innerHTML = "";
  }
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js")
    .then(reg => reg.update().catch(() => {}))
    .catch(() => {});
}
